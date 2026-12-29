import { ArrowRight, LogOut, Settings } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { BotaoSom } from '../../components/ui/BotaoSom'
import { supabase } from '../../lib/supabase'
import { dataBrasiliaPorExtenso, horaBrasilia, primeiroNome, saudacao } from '../../lib/tempo'
import { useAuth } from '../auth'
import { Marca } from '../LayoutAcesso'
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

/** Placar DuoNoSmkg. O resto dos destaques era da grade antiga de módulos. */
function useDnsmk() {
  const [dnsmk, setDnsmk] = useState<{ numero: number | null; linha: string }>({ numero: null, linha: '' })
  useEffect(() => {
    let vivo = true
    supabase.rpc('dnsmk_estado').then((d) => {
      if (!vivo) return
      const dn = !d.error ? d.data : null
      setDnsmk(dn
        ? (dn.tem_jornada
          ? { numero: dn.sequencia_atual, linha: `próxima meta: ${dn.proxima_meta}` }
          : { numero: 0, linha: 'Comece sua jornada' })
        : { numero: null, linha: 'Dias sem fumar' })
    })
    return () => { vivo = false }
  }, [])
  return dnsmk
}

/**
 * Hoje aprovado 2026-12-29: stories no topo, saudação + placares,
 * plano do dia em cartão branco (executável), semana/mês compacta.
 * Sem texto explicativo, sem grade de módulos, sem troca de modo,
 * sem seção Você — Módulos é item da barra (precisa de rota própria)
 * e Sair mora no menu da engrenagem.
 */
export function Inicio() {
  const { acesso, sair } = useAuth()
  const agora = useAgora()
  const dnsmk = useDnsmk()
  const { hoje, blocos, etiquetas, marcar, mover } = useBlocos()
  const [menuAberto, setMenuAberto] = useState(false)
  const nome = acesso ? primeiroNome(acesso.nome) : ''
  const numeroDoDia = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', timeZone: 'America/Sao_Paulo' }).format(agora)

  const filaHoje = (blocos ?? []).filter((b) => b.dia === hoje)
  const feitosHoje = filaHoje.filter((b) => b.feito).length
  const pctDia = filaHoje.length ? Math.round((feitosHoje / filaHoje.length) * 100) : 0
  const pendentesComHora = filaHoje.filter((b) => !b.feito && b.hora)
    .sort((a, b) => a.hora!.localeCompare(b.hora!) || a.ordem - b.ordem)
  const proximo = pendentesComHora[0] ?? filaHoje.find((b) => !b.feito)
  const rotaAcao = (t: string) => /treino/i.test(t) ? '/treino' : /dieta|refei/i.test(t) ? '/dieta' : /g4|estud/i.test(t) ? '/estudos' : /boha|estrelar|hosana|aline|antônio|antonio|post|grava/i.test(t) ? '/clientes' : /finan|conta|pagar/i.test(t) ? '/financas' : '/dia'

  return (
    <div className="inicio">
      <div className="fita" />
      <header className="inicio-topo">
        <Marca />
        <span className="inicio-topo-acoes">
          <BotaoSom />
          <span className="engrenagem">
            <button
              className="btn btn-fantasma"
              onClick={() => setMenuAberto((v) => !v)}
              aria-label="Você e configurações"
              aria-haspopup="menu"
              aria-expanded={menuAberto}
            >
              <Settings aria-hidden />
            </button>
            {menuAberto && (
              <span className="engrenagem-menu" role="menu">
                <span className="engrenagem-nome">{nome}</span>
                <button role="menuitem" onClick={() => void sair()}>
                  <LogOut aria-hidden /> Sair
                </button>
              </span>
            )}
          </span>
        </span>
      </header>
      <main className="inicio-miolo">
        {blocos && <StoriesDia blocos={blocos} etiquetas={etiquetas} hoje={hoje} marcar={marcar} mover={mover} />}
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
          <div className="score"><span className="lbl">DuoNoSmkg</span><div className="big">{dnsmk.numero ?? '—'}<span className="unit"> dias</span></div><span className="sub">{dnsmk.linha}</span></div>
        </div>
        {blocos && <PlanoDoDia blocos={blocos} hoje={hoje} marcar={marcar} />}
        {blocos && <SemanaMes blocos={blocos} hoje={hoje} />}
      </main>
      <BarraInferior />
    </div>
  )
}
