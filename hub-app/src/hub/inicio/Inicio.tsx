import { ArrowRight, Lightbulb, LogOut, Palette, Settings } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import { resumoDoDia } from '../../modulos/dia/resumo'
import { resumoDoTreino } from '../../modulos/treino/resumo'
import { BotaoSom } from '../../components/ui/BotaoSom'
import { supabase } from '../../lib/supabase'
import { dataBrasiliaPorExtenso, horaBrasilia, primeiroNome, saudacao } from '../../lib/tempo'
import { useAuth } from '../auth'
import { Marca } from '../LayoutAcesso'
import { useModo } from '../modo'
import { GRUPOS, MODULOS, ROTULO_MODO, type Modo } from '../modulos'
import type { DestaqueCard } from './CardModulo'
import { GradeModulos } from './GradeModulos'
import { PlanoDoDia, SemanaMes, StoriesDia, useBlocos } from './Hoje'
import { BarraInferior } from '../BarraInferior'
import './inicio.css'

function useAgora() {
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    let intervalo: number | undefined
    const espera = window.setTimeout(() => {
      setAgora(new Date())
      intervalo = window.setInterval(() => setAgora(new Date()), 60_000)
    }, 60_000 - (Date.now() % 60_000) + 50)
    return () => { window.clearTimeout(espera); window.clearInterval(intervalo) }
  }, [])
  return agora
}

function useDestaques() {
  const [destaques, setDestaques] = useState<Record<string, DestaqueCard | null>>({
    dia: { numero: null, linha: 'Carregando…', de: 0 },
    treino: { numero: null, linha: 'Carregando…', de: 0 },
    ideias: { numero: null, linha: 'Carregando…' },
    dnsmk: { numero: null, linha: 'Carregando…' },
    leitura: { numero: null, linha: 'Carregando…' },
    studio: { numero: null, linha: 'Carregando…' },
  })
  useEffect(() => {
    let vivo = true
    Promise.allSettled([supabase.rpc('dnsmk_estado'), supabase.rpc('leit_estado'), resumoDoDia(), resumoDoTreino(), supabase.from('ideias').select('status, executar_em'), supabase.from('studio_projetos').select('id', { count: 'exact', head: true })]).then(([d, l, md, tr, id, st]) => {
      if (!vivo) return
      const novo: Record<string, DestaqueCard | null> = {}
      novo.dia = md.status === 'fulfilled' ? { numero: md.value.feitos, de: md.value.total, linha: md.value.total ? 'tarefas feitas hoje' : 'Monte seu dia' } : { numero: null, linha: 'Prioridades e rotina de hoje' }
      const nSt = st.status === 'fulfilled' && !st.value.error ? (st.value.count ?? 0) : null
      novo.studio = nSt == null ? { numero: null, linha: 'Quadros criativos' } : { numero: nSt, icone: Palette, linha: nSt ? (nSt === 1 ? 'projeto no quadro' : 'projetos nos quadros') : 'Crie o primeiro quadro' }
      const ids = id.status === 'fulfilled' && !id.value.error ? (id.value.data as { status: string; executar_em: string | null }[]) : null
      const vivas = ids?.filter((x) => x.status !== 'feita' && x.status !== 'arquivada') ?? []
      novo.ideias = ids ? { numero: vivas.length, icone: Lightbulb, linha: vivas.length ? `${vivas.filter((x) => x.executar_em).length} com data marcada` : 'Guarde a primeira ideia' } : { numero: null, linha: 'Banco de ideias' }
      novo.treino = tr.status === 'fulfilled' ? { numero: tr.value.feitos, de: tr.value.meta, linha: tr.value.linha } : { numero: null, linha: 'Treinos da semana' }
      const dn = d.status === 'fulfilled' && !d.value.error ? d.value.data : null
      novo.dnsmk = dn ? (dn.tem_jornada ? { numero: dn.sequencia_atual, linha: `próxima meta: ${dn.proxima_meta}` } : { numero: 0, linha: 'Comece sua jornada' }) : { numero: null, linha: 'Dias sem fumar' }
      const le = l.status === 'fulfilled' && !l.value.error ? l.value.data : null
      novo.leitura = le ? { numero: le.ofensiva, linha: le.livro_atual ? `${le.livro_atual.titulo} · ${le.livro_atual.pct}%` : 'Adicione um livro' } : { numero: null, linha: 'Ofensiva de leitura' }
      setDestaques(novo)
    })
    return () => { vivo = false }
  }, [])
  return destaques
}

/**
 * Hoje aprovado 2026-12-29: stories no topo, saudação + placares,
 * plano do dia em cartão branco (executável), semana/mês compacta.
 * Sem texto explicativo, sem "na sequência", sem curva torta.
 */
export function Inicio() {
  const { acesso, sair } = useAuth()
  const agora = useAgora()
  const destaques = useDestaques()
  const { hoje, blocos, etiquetas, marcar } = useBlocos()
  const nome = acesso ? primeiroNome(acesso.nome) : ''
  const { modo, trocar } = useModo()
  const grupos = GRUPOS[modo]
  const modulos = useMemo(() => GRUPOS[modo].flatMap((g) => MODULOS.filter((m) => m.grupo === g.id)), [modo])
  const numeroDoDia = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', timeZone: 'America/Sao_Paulo' }).format(agora)

  const filaHoje = (blocos ?? []).filter((b) => b.dia === hoje)
  const feitosHoje = filaHoje.filter((b) => b.feito).length
  const pctDia = filaHoje.length ? Math.round((feitosHoje / filaHoje.length) * 100) : 0
  const pendentesComHora = filaHoje.filter((b) => !b.feito && b.hora)
    .sort((a, b) => a.hora!.localeCompare(b.hora!) || a.ordem - b.ordem)
  const proximo = pendentesComHora[0] ?? filaHoje.find((b) => !b.feito)
  const rotaAcao = (t: string) => /treino/i.test(t) ? '/treino' : /dieta|refei/i.test(t) ? '/dieta' : /g4|estud/i.test(t) ? '/estudos' : /boha|estrelar|hosana|aline|antônio|antonio|post|grava/i.test(t) ? '/clientes' : /finan|conta|pagar/i.test(t) ? '/financas' : '/dia'

  return (
    <div className="inicio" data-modo={modo}>
      <div className="fita" />
      <header className="inicio-topo">
        <Marca />
        <span className="inicio-topo-acoes">
          <BotaoSom />
          <a className="btn btn-fantasma" href="#voce" aria-label="Você e configurações"><Settings aria-hidden /></a>
          <button className="btn btn-fantasma" onClick={() => void sair()} aria-label="Sair">
            <LogOut aria-hidden />
            <span className="sair-texto">Sair</span>
          </button>
        </span>
      </header>
      <main className="inicio-miolo">
        {blocos && <StoriesDia blocos={blocos} etiquetas={etiquetas} hoje={hoje} marcar={marcar} />}
        <section className="panel" aria-label="Hoje">
          <span className="eclipse-hero" aria-hidden />
          <div className="hero-top">
            <span className="hero-greet">{saudacao(agora)}, {nome}</span>
            <span className="agora-pill">agora {horaBrasilia(agora)}</span>
          </div>
          <div className="hero-daynum" aria-hidden>{numeroDoDia}</div>
          <p className="hero-dateline"><time dateTime={agora.toISOString()}>{dataBrasiliaPorExtenso(agora)}</time> · Brasília</p>
          {proximo && (
            <Link className="next-action" to={rotaAcao(proximo.titulo)}>
              <span className="next-txt">
                <span className="next-when">Próxima ação{proximo.hora ? ` · ${proximo.hora.slice(0, 5)}` : ''}</span>
                <span className="next-title">{proximo.titulo}</span>
              </span>
              <span className="done-btn">Abrir <ArrowRight aria-hidden size={18} /></span>
            </Link>
          )}
        </section>
        <div className="scoreboard" aria-label="Placares do dia">
          <div className="score"><span className="lbl">Tarefas de hoje</span><div className="big">{pctDia}<span className="unit">%</span></div><span className="sub">{feitosHoje} de {filaHoje.length} feitas</span><div className="pctbar"><i style={{ width: `${pctDia}%` }} /></div></div>
          <div className="score"><span className="lbl">DuoNoSmkg</span><div className="big">{destaques.dnsmk?.numero ?? '—'}<span className="unit"> dias</span></div><span className="sub">{destaques.dnsmk?.linha ?? ''}</span></div>
        </div>
        {blocos && <PlanoDoDia blocos={blocos} hoje={hoje} marcar={marcar} />}
        {blocos && <SemanaMes blocos={blocos} hoje={hoje} />}
        <section id="modulos" aria-labelledby="titulo-modulos">
          <div className="modo-troca" role="group" aria-label="Modo do painel">
            {(['pessoal', 'work', 'creative'] as Modo[]).map((m) => (
              <button key={m} className="modo-opcao" aria-pressed={modo === m} onClick={() => trocar(m)}>{ROTULO_MODO[m]}</button>
            ))}
          </div>
          <div className="secao-cabeca">
            <h2 id="titulo-modulos">Módulos</h2>
            <span className="rotulo">{modulos.filter((m) => m.status === 'disponivel').length} de {modulos.length} disponíveis</span>
          </div>
          <GradeModulos modulos={modulos} grupos={grupos} destaques={destaques} />
        </section>
        <section id="voce" aria-label="Você">
          <div className="secao-cabeca"><h2>Você</h2><span className="rotulo">{nome} · {dataBrasiliaPorExtenso(agora)}</span></div>
        </section>
      </main>
      <BarraInferior />
    </div>
  )
}
