import { RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { BotaoSom } from '../../components/ui/BotaoSom'
import { Engrenagem } from '../../components/ui/Engrenagem'
import { supabase } from '../../lib/supabase'
import { dataBrasiliaPorExtenso, horaBrasilia, primeiroNome, saudacao } from '../../lib/tempo'
import { useAuth } from '../auth'
import { Marca } from '../LayoutAcesso'
import { PlanoDoDia, SemanaMes, StoriesDia, useBlocos, ProximaAcaoHero, ProgressoHero, LinhaDoDia, ehTarefaCliente, semSono } from './Hoje'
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

/** Placar DuoNoSmkg. Erro é erro — nunca vira número inventado. */
function useDnsmk() {
  const [dnsmk, setDnsmk] = useState<{ numero: number | null; linha: string }>({ numero: null, linha: 'Dias sem fumar' })
  useEffect(() => {
    let vivo = true
    supabase.rpc('dnsmk_estado').then((d) => {
      if (!vivo) return
      const dn = !d.error ? d.data : null
      setDnsmk(dn
        ? (dn.tem_jornada
          ? { numero: dn.sequencia_atual, linha: `próxima meta: ${dn.proxima_meta}` }
          : { numero: 0, linha: 'Comece sua jornada' })
        : { numero: null, linha: 'Não carregou' })
    })
    return () => { vivo = false }
  }, [])
  return dnsmk
}

/**
 * Hoje aprovado 2026-12-29: stories no topo, saudação + placares,
 * plano do dia em cartão branco (executável), semana/mês compacta.
 * Sem resumo de finanças aqui (decisão 2026-12-29: finanças tem botão
 * próprio na barra; o Hoje não lota).
 */
export function Inicio() {
  const { acesso } = useAuth()
  const nome = acesso ? primeiroNome(acesso.nome) : ''
  const agora = useAgora()
  const dnsmk = useDnsmk()
  const { hoje, blocos, etiquetas, erro, atualizando, ultimaAtualizacao, recarregar, marcar, marcarSubtarefa, mover, adicionar, remover, restaurar, inserirSubtarefa, removerSubtarefa, mudarHora } = useBlocos()
  const horaAtualizado = ultimaAtualizacao
    ? new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'America/Sao_Paulo' }).format(ultimaAtualizacao)
    : null
  const numeroDoDia = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', timeZone: 'America/Sao_Paulo' }).format(agora)
  const horaAgora = horaBrasilia(agora)

  const [diaSel, setDiaSel] = useState(hoje)
  useEffect(() => { setDiaSel(hoje) }, [hoje])
  // Sono/telas fora não contam como tarefa: fora do progresso e da próxima ação.
  const filaHoje = semSono((blocos ?? []).filter((b) => b.dia === hoje))
  const filaDiaSel = (blocos ?? []).filter((b) => b.dia === diaSel)
  const feitosHoje = filaHoje.filter((b) => b.feito).length
  const pctDia = filaHoje.length ? Math.round((feitosHoje / filaHoje.length) * 100) : 0
  // Próxima ação: só pendente futuro (hora ainda não passou) e nunca
  // aviso azul. Sem hora entra depois dos com hora futura.
  // Próxima ação nunca é tarefa específica de cliente: ela mora dentro do bloco.
  const pendentes = filaHoje.filter((b) => !b.feito && b.cor !== 'azul' && !ehTarefaCliente(b))
  const futuros = pendentes.filter((b) => b.hora && b.hora.slice(0, 5) > horaAgora)
    .sort((a, b) => a.hora!.localeCompare(b.hora!) || a.ordem - b.ordem)
  const proximo = futuros[0] ?? pendentes.find((b) => !b.hora)
  const pendentesSel = semSono(filaDiaSel).filter((b) => !b.feito && b.cor !== 'azul' && !ehTarefaCliente(b))
    .sort((a, b) => (a.hora ?? '99:99').localeCompare(b.hora ?? '99:99') || a.ordem - b.ordem)
  const proximaSel = diaSel === hoje ? (proximo ?? null) : (pendentesSel[0] ?? null)
  const verPlano = () => document.getElementById('plano-do-dia')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const estadoSemProxima = !blocos || erro
    ? null
    : filaHoje.length === 0
      ? '🌿 Livre — dia livre, nada na fila.'
      : feitosHoje === filaHoje.length
        ? 'Tudo feito ✓'
        : 'Nada agora — o resto já passou ou é só aviso.'

  return (
    <div className="inicio">
      <div className="fita" />
      <header className="inicio-topo">
        <Marca />
        <span className="inicio-topo-acoes">
          <button
            type="button"
            className="btn-atualizar"
            data-girando={atualizando || undefined}
            onClick={() => void recarregar()}
            disabled={atualizando}
            aria-label={atualizando ? 'Atualizando' : 'Atualizar dados'}
            title={horaAtualizado ? `Atualizado às ${horaAtualizado}` : 'Atualizar dados'}
          >
            <RefreshCw aria-hidden />
            <span>{atualizando ? 'Atualizando…' : 'Atualizar'}</span>
            {horaAtualizado && !atualizando && <small>{horaAtualizado}</small>}
          </button>
          <BotaoSom />
          <Engrenagem />
        </span>
      </header>
      <main className="inicio-miolo">
        {blocos && !erro && <StoriesDia blocos={blocos} etiquetas={etiquetas} hoje={hoje} mover={mover} />}
        <section className="panel" aria-label="Hoje">
          <span className="eclipse-hero" aria-hidden />
          <div className="hero-top">
            <span className="hero-greet">{saudacao(agora)}{nome ? `, ${nome}` : ''}</span>
            <span className="agora-pill">agora {horaAgora}</span>
          </div>
          <div className="hero-daynum" aria-hidden>{numeroDoDia}</div>
          <p className="hero-dateline"><time dateTime={agora.toISOString()}>{dataBrasiliaPorExtenso(agora)}</time> · Brasília</p>
          {proximo && !erro ? (
            <ProximaAcaoHero bloco={proximo} etiquetas={etiquetas} marcar={marcar} />
          ) : estadoSemProxima ? (
            <p className="next-estado" data-livre={estadoSemProxima.startsWith('🌿') || undefined}>{estadoSemProxima}</p>
          ) : null}
          {blocos && !erro && <><ProgressoHero blocosHoje={filaHoje} /><LinhaDoDia blocosDia={filaDiaSel} etiquetas={etiquetas} dia={diaSel} hoje={hoje} proxima={proximaSel} onVerPlano={verPlano} /></>}
        </section>
        {erro && (
          <div className="hoje-erro" role="alert">
            <span>Não consegui carregar seu dia agora.</span>
            <button onClick={() => void recarregar()}>Tentar de novo</button>
          </div>
        )}
        <div className="scoreboard" aria-label="Placares do dia">
          <div className="score">
            <span className="lbl">Tarefas de hoje</span>
            {erro || !blocos ? (
              <><div className="big">—</div><span className="sub">{erro ? 'Não carregou' : 'Carregando…'}</span></>
            ) : filaHoje.length === 0 ? (
              <><div className="big">—</div><span className="sub">Sem blocos hoje</span></>
            ) : (
              <><div className="big">{pctDia}<span className="unit">%</span></div><span className="sub">{feitosHoje} de {filaHoje.length} feitas</span><div className="pctbar"><i style={{ width: `${pctDia}%` }} /></div></>
            )}
          </div>
          <Link className="score" to="/dnsmk" aria-label="Abrir DuoNoSmkg">
            <span className="lbl">DuoNoSmkg</span>
            <div className="big">{dnsmk.numero ?? '—'}<span className="unit"> dias</span></div>
            <span className="sub">{dnsmk.linha}</span>
          </Link>
        </div>
        {blocos && !erro && <PlanoDoDia blocos={blocos} etiquetas={etiquetas} hoje={hoje} diaSel={diaSel} setDiaSel={setDiaSel} marcar={marcar} marcarSubtarefa={marcarSubtarefa} mover={mover} mudarHora={mudarHora} remover={remover} restaurar={restaurar} inserirSubtarefa={inserirSubtarefa} removerSubtarefa={removerSubtarefa} />}
        {blocos && !erro && <SemanaMes blocos={blocos} etiquetas={etiquetas} hoje={hoje} diaSel={diaSel} adicionar={adicionar} remover={remover} restaurar={restaurar} marcar={marcar} mudarHora={mudarHora} abrirNoPlano={setDiaSel} />}
      </main>
      <BarraInferior />
    </div>
  )
}
