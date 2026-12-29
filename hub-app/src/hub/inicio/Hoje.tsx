import { Bookmark, Check, ChevronLeft, ChevronRight, MoreHorizontal, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDesfazer } from '../../components/ui/Desfazer'
import { supabase } from '../../lib/supabase'
import { diaDaSemana, hojeBrasiliaIso, somarDias } from '../../lib/tempo'
import { BOHA, ESTRELAR, HOSANA, MUSE } from '../carinhas'
import './hoje.css'

export type Bloco = { id: string; titulo: string; hora: string | null; dia: string | null; ordem: number; feito: boolean; cor: string; etiquetas: string[] }
type Etiqueta = { id: string; nome: string }
type TipoStory = 'acao' | 'feito' | 'aviso'
type Story = {
  id: string
  titulo: string
  subtitulo: string
  tipo: TipoStory
  badge: '!' | '✓' | '★' | 'i'
  rotulo: string
  carinha: string
  bloco?: Bloco
  agrupados?: Bloco[]
}

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const FERIADO_ANO_NOVO = '01-01'
// Carinha de quem avisa: Muse (padrão), Muse da Boha, Muse da Aline/Estrelar, mascote da Hosana.
const CARINHAS: Record<string, string> = {
  boha: BOHA,
  estrelar: ESTRELAR,
  aline: ESTRELAR,
  hosana: HOSANA,
}
const carinhaDe = (nome: string | null, titulo: string) => {
  const t = `${nome ?? ''} ${titulo}`.toLowerCase()
  return Object.entries(CARINHAS).find(([k]) => t.includes(k))?.[1] ?? MUSE
}
const ehFeriado = (d: string) => d.slice(5) === FERIADO_ANO_NOVO

/** Blocos do mês corrente + etiquetas. Fonte única: dia_blocos. */
export function useBlocos() {
  const hoje = hojeBrasiliaIso()
  const [blocos, setBlocos] = useState<Bloco[] | null>(null)
  const [etiquetas, setEtiquetas] = useState<Etiqueta[]>([])
  const carregar = useCallback(async () => {
    const ini = `${hoje.slice(0, 8)}01`
    const [b, e] = await Promise.all([
      supabase.from('dia_blocos').select('id, titulo, hora, dia, ordem, feito, cor, etiquetas').or(`dia.is.null,and(dia.gte.${somarDias(ini, -7)},dia.lte.${somarDias(ini, 62)})`).order('dia').order('ordem'),
      supabase.from('dia_etiquetas').select('id, nome'),
    ])
    if (!b.error) setBlocos((b.data as Bloco[]).map((x) => ({ ...x, etiquetas: x.etiquetas ?? [] })))
    else setBlocos([])
    if (!e.error) setEtiquetas(e.data as Etiqueta[])
  }, [hoje])
  useEffect(() => {
    void carregar()
    const t = window.setInterval(() => void carregar(), 60_000)
    window.addEventListener('focus', carregar)
    return () => { window.clearInterval(t); window.removeEventListener('focus', carregar) }
  }, [carregar])
  const marcar = useCallback(async (id: string, feito: boolean) => {
    setBlocos((bs) => bs?.map((b) => (b.id === id ? { ...b, feito } : b)) ?? bs)
    const r = await supabase.from('dia_blocos').update({ feito }).eq('id', id)
    if (r.error) void carregar()
  }, [carregar])
  /** Move o bloco pra outro dia (menu ··· do story: incluir num dia). */
  const mover = useCallback(async (id: string, dia: string) => {
    setBlocos((bs) => bs?.map((b) => (b.id === id ? { ...b, dia } : b)) ?? bs)
    const r = await supabase.from('dia_blocos').update({ dia }).eq('id', id)
    if (r.error) void carregar()
  }, [carregar])
  return { hoje, blocos, etiquetas, marcar, mover }
}

const tipoDe = (b: Bloco): TipoStory => (b.feito ? 'feito' : b.cor === 'azul' ? 'aviso' : 'acao')
const badgeDe = (t: TipoStory): Story['badge'] => (t === 'acao' ? '!' : t === 'feito' ? '✓' : 'i')

export function StoriesDia({ blocos, etiquetas, hoje, marcar, mover }: {
  blocos: Bloco[]
  etiquetas: Etiqueta[]
  hoje: string
  marcar: (id: string, f: boolean) => Promise<void>
  mover: (id: string, dia: string) => Promise<void>
}) {
  const [aberto, setAberto] = useState<number | null>(null)
  const [menuAberto, setMenuAberto] = useState(false)
  const [salvos, setSalvos] = useState<ReadonlySet<string>>(new Set())
  const [erroSalvar, setErroSalvar] = useState(false)
  const { mostrar, elemento } = useDesfazer()
  const nomeEt = useCallback(
    (b: Bloco) => b.etiquetas.map((id) => etiquetas.find((e) => e.id === id)?.nome).filter(Boolean)[0] ?? null,
    [etiquetas],
  )

  const stories = useMemo<Story[]>(() => {
    const lista: Story[] = []
    // ★ Ano Novo: entra na linha quando cai nesta semana (seg–dom) e ainda não passou.
    const segunda = somarDias(hoje, -((diaDaSemana(hoje) + 6) % 7))
    const feriado = Array.from({ length: 7 }, (_, i) => somarDias(segunda, i))
      .find((d) => ehFeriado(d) && d >= hoje)
    if (feriado) {
      lista.push({
        id: `feriado-${feriado}`,
        titulo: 'Ano Novo',
        subtitulo: `★ ${feriado.slice(8)}/${feriado.slice(5, 7)}`,
        tipo: 'aviso',
        badge: '★',
        rotulo: `${feriado.slice(8)}/${feriado.slice(5, 7)}`,
        carinha: MUSE,
      })
    }
    const doDia = blocos.filter((b) => b.dia === hoje && (b.hora || b.etiquetas.length))
      .sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99') || a.ordem - b.ordem)
    const acoes = doDia.filter((b) => tipoDe(b) === 'acao')
    const resto = doDia.filter((b) => tipoDe(b) !== 'acao')
    const deBloco = (b: Bloco, tipo: TipoStory, rotulo: string): Story => ({
      id: b.id,
      titulo: b.titulo,
      subtitulo: tipo === 'feito' ? 'Feito ✓' : b.hora ? `Às ${b.hora.slice(0, 5)}` : 'Preparado pra você aprovar',
      tipo,
      badge: badgeDe(tipo),
      rotulo,
      carinha: carinhaDe(nomeEt(b), b.titulo),
      bloco: b,
    })
    // Teto de 3 laranjas: excedente vira um resumo azul.
    for (const b of acoes.slice(0, 3)) lista.push(deBloco(b, 'acao', nomeEt(b) ?? b.hora?.slice(0, 5) ?? 'preparado'))
    if (acoes.length > 3) {
      const agrupados = acoes.slice(3)
      lista.push({
        ...deBloco(agrupados[0], 'aviso', `+${agrupados.length}`),
        id: `agrupados-${agrupados[0].id}`,
        titulo: `Mais ${agrupados.length} pra hoje`,
        agrupados,
      })
    }
    for (const b of resto) lista.push(deBloco(b, tipoDe(b), nomeEt(b) ?? b.hora?.slice(0, 5) ?? 'hoje'))
    return lista
  }, [blocos, hoje, nomeEt])

  if (!stories.length) return null
  const atual = aberto != null ? stories[Math.min(aberto, stories.length - 1)] : null

  const fechar = () => { setAberto(null); setMenuAberto(false); setErroSalvar(false) }
  const avancar = () => {
    setMenuAberto(false); setErroSalvar(false)
    setAberto((i) => (i == null || i + 1 >= stories.length ? null : i + 1))
  }
  const voltar = () => {
    setMenuAberto(false); setErroSalvar(false)
    setAberto((i) => (i && i > 0 ? i - 1 : i))
  }
  const agir = async () => {
    if (!atual) return
    if (atual.tipo === 'acao' && atual.bloco && !atual.agrupados) {
      const b = atual.bloco
      await marcar(b.id, true)
      mostrar(`Feito: ${b.titulo}`, () => void marcar(b.id, false))
    }
    avancar()
  }
  /** Bookmark discreto: guarda na Caixa de Captura (dia_despejo) pro Muse triar. */
  const salvar = async () => {
    if (!atual || salvos.has(atual.id)) return
    setErroSalvar(false)
    const r = await supabase.from('dia_despejo')
      .insert({ texto: `Salvo do story: ${atual.titulo}`.slice(0, 500), origem: 'manual' })
      .select('id').single()
    if (r.error || !r.data) { setErroSalvar(true); return }
    const salvoId = (r.data as { id: string }).id
    const storyId = atual.id
    setSalvos((s) => new Set(s).add(storyId))
    mostrar(`Salvo: ${atual.titulo}`, () => {
      void supabase.from('dia_despejo').delete().eq('id', salvoId)
      setSalvos((s) => { const n = new Set(s); n.delete(storyId); return n })
    })
  }
  /** Menu ··· → incluir num dia: move o bloco (ou os agrupados) pra amanhã. */
  const incluirNumDia = async () => {
    if (!atual?.bloco) return
    const alvos = atual.agrupados ?? [atual.bloco]
    const amanha = somarDias(hoje, 1)
    setMenuAberto(false)
    await Promise.all(alvos.map((b) => mover(b.id, amanha)))
    mostrar(
      alvos.length > 1 ? `${alvos.length} pra amanhã` : `Pra amanhã: ${alvos[0].titulo}`,
      () => { for (const b of alvos) void mover(b.id, hoje) },
    )
    // O story sai da linha de hoje: o próximo desliza pra cá; se era o último, fecha.
    if (aberto != null && aberto >= stories.length - 1) fechar()
    setErroSalvar(false)
  }

  return (
    <>
      <section className="stories-linha" aria-label="Stories do dia">
        {stories.map((s, i) => (
          <button key={s.id} className="story-circulo" data-tipo={s.tipo} onClick={() => { setAberto(i); setMenuAberto(false); setErroSalvar(false) }} aria-label={s.titulo}>
            <span className="story-anel2">
              <img src={s.carinha} alt="" />
              <em aria-hidden>{s.badge}</em>
            </span>
            <small>{s.rotulo}</small>
          </button>
        ))}
      </section>

      {atual && (
        <div className="flashcard" data-tipo={atual.tipo} role="dialog" aria-modal="true" aria-label={atual.titulo}>
          <div className="flashcard-barras" aria-hidden>
            {stories.map((s, i) => <span key={s.id} data-visto={i <= (aberto ?? 0) || undefined} />)}
          </div>
          <div className="flashcard-acoes">
            <button
              className="flashcard-icone"
              onClick={() => void salvar()}
              aria-label={salvos.has(atual.id) ? 'Salvo' : 'Salvar'}
              aria-pressed={salvos.has(atual.id)}
            >
              <Bookmark aria-hidden fill={salvos.has(atual.id) ? 'currentColor' : 'none'} />
            </button>
            {atual.bloco && (
              <button
                className="flashcard-icone"
                onClick={() => setMenuAberto((v) => !v)}
                aria-label="Mais opções"
                aria-haspopup="menu"
                aria-expanded={menuAberto}
              >
                <MoreHorizontal aria-hidden />
              </button>
            )}
            <button className="flashcard-icone" onClick={fechar} aria-label="Fechar"><X aria-hidden /></button>
          </div>
          {menuAberto && atual.bloco && (
            <div className="flashcard-menu" role="menu">
              <button role="menuitem" onClick={() => void incluirNumDia()}>
                Incluir num dia<small>amanhã</small>
              </button>
            </div>
          )}
          <button className="flashcard-lado esq" onClick={voltar} aria-label="Anterior"><ChevronLeft aria-hidden /></button>
          <button className="flashcard-lado dir" onClick={avancar} aria-label="Próximo"><ChevronRight aria-hidden /></button>
          <div className="flashcard-cena" aria-hidden>
            <img className="flashcard-carinha" src={atual.carinha} alt="" />
          </div>
          <div className="flashcard-texto">
            <span className="flashcard-etiqueta">{atual.tipo === 'acao' ? 'TUA AÇÃO' : 'SÓ PRA SABER'}</span>
            <h2>{atual.titulo}</h2>
            {atual.agrupados
              ? <ul>{atual.agrupados.map((b) => <li key={b.id}>{b.hora ? `${b.hora.slice(0, 5)} · ` : ''}{b.titulo}</li>)}</ul>
              : <p>{atual.subtitulo}</p>}
            {erroSalvar && <p className="flashcard-erro" role="status">Não consegui salvar agora.</p>}
            <button className="flashcard-botao" onClick={() => void agir()}>
              {atual.tipo === 'acao' && !atual.agrupados ? 'Feito' : 'Entendi'}
            </button>
          </div>
        </div>
      )}
      {elemento}
    </>
  )
}

export function PlanoDoDia({ blocos, hoje, marcar }: { blocos: Bloco[]; hoje: string; marcar: (id: string, f: boolean) => Promise<void> }) {
  const { mostrar, elemento } = useDesfazer()
  const fila = blocos.filter((b) => b.dia === hoje).slice()
    .sort((a, b) => (a.hora ?? '99:99').localeCompare(b.hora ?? '99:99') || a.ordem - b.ordem)
  const rota = (t: string) => /treino/i.test(t) ? '/treino' : /dieta|refei/i.test(t) ? '/dieta' : /g4|estud/i.test(t) ? '/estudos' : /boha|estrelar|hosana|aline|antônio|antonio|post|grava/i.test(t) ? '/clientes' : /finan|conta|pagar/i.test(t) ? '/financas' : '/dia'
  const alternar = async (b: Bloco) => {
    await marcar(b.id, !b.feito)
    mostrar(b.feito ? `Reaberto: ${b.titulo}` : `Feito: ${b.titulo}`, () => void marcar(b.id, b.feito))
  }
  return (
    <section className="plano-dia" aria-label="Plano do dia">
      <h2>Plano do dia</h2>
      {fila.length === 0 ? (
        <p className="plano-vazio">Dia livre.</p>
      ) : (
        <ul>
          {fila.map((b) => (
            <li key={b.id} className={b.feito ? 'plano-item feito' : 'plano-item'}>
              <button className="plano-check" onClick={() => void alternar(b)} aria-label={b.feito ? `Reabrir ${b.titulo}` : `Marcar feito: ${b.titulo}`} aria-pressed={b.feito}>
                {b.feito && <Check aria-hidden />}
              </button>
              <Link to={rota(b.titulo)} className="plano-texto">
                <b>{b.titulo}</b>
                {b.hora && <small>{b.hora.slice(0, 5)}</small>}
              </Link>
              <i className="led" data-verde={b.feito || undefined} aria-hidden />
            </li>
          ))}
        </ul>
      )}
      {elemento}
    </section>
  )
}

export function SemanaMes({ blocos, hoje }: { blocos: Bloco[]; hoje: string }) {
  const [vista, setVista] = useState<'semana' | 'mes'>('semana')
  const [diaAberto, setDiaAberto] = useState(hoje)
  const [mesInteiro, setMesInteiro] = useState(false)
  const doDia = (d: string) => blocos.filter((b) => b.dia === d).sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99') || a.ordem - b.ordem)
  const segunda = somarDias(hoje, -((diaDaSemana(hoje) + 6) % 7))
  const semana = Array.from({ length: 7 }, (_, i) => somarDias(segunda, i))
  const anoMes = hoje.slice(0, 7)
  const diasNoMes = new Date(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)), 0).getDate()
  const primeiroDow = diaDaSemana(`${anoMes}-01`)
  const nomeMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' })
    .format(new Date(Date.UTC(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)) - 1, 1)))
  // Mês colapsado: só 2 semanas — a de hoje e a seguinte (ou as 2 últimas).
  const totalLinhas = Math.ceil((primeiroDow + diasNoMes) / 7)
  const linhaHoje = Math.floor((primeiroDow + Number(hoje.slice(8)) - 1) / 7)
  const linhaIni = Math.min(linhaHoje, Math.max(totalLinhas - 2, 0))
  const celulaVisivel = (indice: number) => mesInteiro || (Math.floor(indice / 7) >= linhaIni && Math.floor(indice / 7) < linhaIni + 2)

  const listaDia = (d: string) => (
    <ul className="mes-dia">
      {ehFeriado(d) && <li className="semana-molde">★ Ano Novo</li>}
      {doDia(d).length === 0
        ? <li className="vazio">Dia livre.</li>
        : doDia(d).map((b) => (
          <li key={b.id} data-feito={b.feito || undefined}><i className="led" data-verde={b.feito || undefined} aria-hidden />{b.hora ? `${b.hora.slice(0, 5)} ` : ''}{b.titulo}</li>
        ))}
    </ul>
  )
  const botaoDia = (d: string, rotulo: string) => {
    const n = doDia(d).length
    const feitos = doDia(d).filter((b) => b.feito).length
    return (
      <button
        key={d}
        data-hoje={d === hoje || undefined}
        data-aberto={d === diaAberto || undefined}
        onClick={() => setDiaAberto(d)}
        aria-label={`${rotulo}${ehFeriado(d) ? ', Ano Novo' : ''}, ${n} blocos`}
        aria-pressed={d === diaAberto}
      >
        {rotulo}{ehFeriado(d) ? '★' : ''}
        {n > 0 && <i className="led" data-verde={feitos === n || undefined} aria-hidden />}
      </button>
    )
  }

  return (
    <section className="planejamento" aria-label="Semana e mês">
      <div className="planejamento-cabeca">
        <h2>{vista === 'semana' ? 'Semana' : nomeMes[0].toUpperCase() + nomeMes.slice(1)}</h2>
        <div className="planejamento-troca" role="group" aria-label="Semana ou mês">
          <button aria-pressed={vista === 'semana'} onClick={() => { setVista('semana'); setDiaAberto(hoje) }}>Semana</button>
          <button aria-pressed={vista === 'mes'} onClick={() => { setVista('mes'); setDiaAberto(hoje) }}>Mês</button>
        </div>
      </div>
      {vista === 'semana' ? (
        <>
          <div className="semana-linha" role="group" aria-label="Dias da semana">
            {semana.map((d) => (
              <span key={d} className="semana-dia">
                <small>{DIAS[diaDaSemana(d)]}</small>
                {botaoDia(d, String(Number(d.slice(8))))}
              </span>
            ))}
          </div>
          {listaDia(diaAberto)}
        </>
      ) : (
        <>
          <div className="mes-grade" role="grid" aria-label="Dias do mês">
            {DIAS.map((d) => <span key={d} className="mes-dow">{d}</span>)}
            {Array.from({ length: primeiroDow }, (_, i) => celulaVisivel(i) ? <span key={`v${i}`} /> : null)}
            {Array.from({ length: diasNoMes }, (_, i) => {
              if (!celulaVisivel(primeiroDow + i)) return null
              const d = `${anoMes}-${String(i + 1).padStart(2, '0')}`
              return botaoDia(d, String(i + 1))
            })}
          </div>
          <button className="mes-expandir" onClick={() => setMesInteiro((v) => !v)} aria-expanded={mesInteiro}>
            {mesInteiro ? 'Recolher' : `Ver ${nomeMes} inteiro`}
          </button>
          {listaDia(diaAberto)}
        </>
      )}
    </section>
  )
}
