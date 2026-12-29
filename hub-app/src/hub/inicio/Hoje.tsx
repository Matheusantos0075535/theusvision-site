import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react'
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
type Story = { bloco: Bloco; tipo: TipoStory; rotulo: string; agrupados?: Bloco[] }

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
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
  return { hoje, blocos, etiquetas, marcar }
}

const tipoDe = (b: Bloco): TipoStory => (b.feito ? 'feito' : b.cor === 'azul' ? 'aviso' : 'acao')

export function StoriesDia({ blocos, etiquetas, hoje, marcar }: { blocos: Bloco[]; etiquetas: Etiqueta[]; hoje: string; marcar: (id: string, f: boolean) => Promise<void> }) {
  const [aberto, setAberto] = useState<number | null>(null)
  const { mostrar, elemento } = useDesfazer()
  const nomeEt = (b: Bloco) => b.etiquetas.map((id) => etiquetas.find((e) => e.id === id)?.nome).filter(Boolean)[0] ?? null

  const stories = useMemo<Story[]>(() => {
    const doDia = blocos.filter((b) => b.dia === hoje && (b.hora || b.etiquetas.length))
      .sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99') || a.ordem - b.ordem)
    const acoes = doDia.filter((b) => tipoDe(b) === 'acao')
    const resto = doDia.filter((b) => tipoDe(b) !== 'acao')
    // Teto de 3 laranjas: excedente vira um resumo azul.
    const lista: Story[] = acoes.slice(0, 3).map((b) => ({ bloco: b, tipo: 'acao', rotulo: nomeEt(b) ?? b.hora?.slice(0, 5) ?? 'preparado' }))
    if (acoes.length > 3) lista.push({ bloco: acoes[3], tipo: 'aviso', rotulo: `+${acoes.length - 3}`, agrupados: acoes.slice(3) })
    for (const b of resto) lista.push({ bloco: b, tipo: tipoDe(b), rotulo: nomeEt(b) ?? b.hora?.slice(0, 5) ?? 'hoje' })
    return lista
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocos, hoje, etiquetas])

  if (!stories.length) return null
  const atual = aberto != null ? stories[Math.min(aberto, stories.length - 1)] : null

  const avancar = () => setAberto((i) => (i == null || i + 1 >= stories.length ? null : i + 1))
  const agir = async () => {
    if (!atual) return
    if (atual.tipo === 'acao' && !atual.agrupados) {
      const b = atual.bloco
      await marcar(b.id, true)
      mostrar(`Feito: ${b.titulo}`, () => void marcar(b.id, false))
    }
    avancar()
  }

  return (
    <>
      <section className="stories-linha" aria-label="Stories do dia">
        {stories.map((s, i) => (
          <button key={`${s.bloco.id}-${i}`} className="story-circulo" data-tipo={s.tipo} onClick={() => setAberto(i)} aria-label={s.bloco.titulo}>
            <span className="story-anel2">
              <img src={carinhaDe(nomeEt(s.bloco), s.bloco.titulo)} alt="" />
              <em aria-hidden>{s.tipo === 'acao' ? '!' : s.tipo === 'feito' ? '✓' : 'i'}</em>
            </span>
            <small>{s.rotulo}</small>
          </button>
        ))}
      </section>

      {atual && (
        <div className="flashcard" data-tipo={atual.tipo} role="dialog" aria-label={atual.bloco.titulo}>
          <div className="flashcard-barras" aria-hidden>
            {stories.map((_, i) => <span key={i} data-visto={i <= (aberto ?? 0) || undefined} />)}
          </div>
          <button className="flashcard-fechar" onClick={() => setAberto(null)} aria-label="Fechar"><X aria-hidden /></button>
          <button className="flashcard-lado esq" onClick={() => setAberto((i) => (i && i > 0 ? i - 1 : i))} aria-label="Anterior"><ChevronLeft aria-hidden /></button>
          <button className="flashcard-lado dir" onClick={avancar} aria-label="Próximo"><ChevronRight aria-hidden /></button>
          <div className="flashcard-cena" aria-hidden>
            <img className="flashcard-carinha" src={carinhaDe(nomeEt(atual.bloco), atual.bloco.titulo)} alt="" />
          </div>
          <div className="flashcard-texto">
            <span className="flashcard-etiqueta">{atual.tipo === 'acao' ? 'TUA AÇÃO' : 'SÓ PRA SABER'}</span>
            <h2>{atual.agrupados ? `Mais ${atual.agrupados.length} pra hoje` : atual.bloco.titulo}</h2>
            {atual.agrupados
              ? <ul>{atual.agrupados.map((b) => <li key={b.id}>{b.hora ? `${b.hora.slice(0, 5)} · ` : ''}{b.titulo}</li>)}</ul>
              : <p>{atual.tipo === 'feito' ? 'Feito ✓' : atual.bloco.hora ? `Às ${atual.bloco.hora.slice(0, 5)}` : 'Preparado pra você aprovar'}</p>}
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
  const doDia = (d: string) => blocos.filter((b) => b.dia === d).sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99') || a.ordem - b.ordem)
  const segunda = somarDias(hoje, -((diaDaSemana(hoje) + 6) % 7))
  const semana = Array.from({ length: 7 }, (_, i) => somarDias(segunda, i))
  const anoMes = hoje.slice(0, 7)
  const diasNoMes = new Date(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)), 0).getDate()
  const primeiroDow = diaDaSemana(`${anoMes}-01`)
  const feriado = (d: string) => d.slice(5) === '01-01'
  return (
    <section className="planejamento" aria-label="Semana e mês">
      <div className="planejamento-cabeca">
        <h2>{vista === 'semana' ? 'Semana' : 'Mês'}</h2>
        <div className="planejamento-troca" role="group" aria-label="Semana ou mês">
          <button aria-pressed={vista === 'semana'} onClick={() => setVista('semana')}>Semana</button>
          <button aria-pressed={vista === 'mes'} onClick={() => setVista('mes')}>Mês</button>
        </div>
      </div>
      {vista === 'semana' ? (
        <ol className="semana-grade">
          {semana.map((d) => (
            <li key={d} data-hoje={d === hoje || undefined}>
              <header><b>{DIAS[diaDaSemana(d)]}</b><span>{Number(d.slice(8))}</span></header>
              {feriado(d) && <p className="semana-molde">★ Ano Novo</p>}
              <ul>
                {doDia(d).map((b) => (
                  <li key={b.id} data-feito={b.feito || undefined}>
                    <i className="led" data-verde={b.feito || undefined} aria-hidden />{b.hora ? `${b.hora.slice(0, 5)} ` : ''}{b.titulo}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      ) : (
        <>
          <div className="mes-grade" role="grid" aria-label="Dias do mês">
            {DIAS.map((d) => <span key={d} className="mes-dow">{d}</span>)}
            {Array.from({ length: primeiroDow }, (_, i) => <span key={`v${i}`} />)}
            {Array.from({ length: diasNoMes }, (_, i) => {
              const d = `${anoMes}-${String(i + 1).padStart(2, '0')}`
              const n = doDia(d).length
              const feitos = doDia(d).filter((b) => b.feito).length
              return (
                <button key={d} data-hoje={d === hoje || undefined} data-aberto={d === diaAberto || undefined} onClick={() => setDiaAberto(d)} aria-label={`${i + 1}${feriado(d) ? ', Ano Novo' : ''}, ${n} blocos`}>
                  {i + 1}{feriado(d) ? '★' : ''}
                  {n > 0 && <i className="led" data-verde={feitos === n || undefined} aria-hidden />}
                </button>
              )
            })}
          </div>
          <ul className="mes-dia">
            {doDia(diaAberto).length === 0
              ? <li className="vazio">Dia livre.</li>
              : doDia(diaAberto).map((b) => (
                <li key={b.id} data-feito={b.feito || undefined}><i className="led" data-verde={b.feito || undefined} aria-hidden />{b.hora ? `${b.hora.slice(0, 5)} ` : ''}{b.titulo}</li>
              ))}
          </ul>
        </>
      )}
    </section>
  )
}
