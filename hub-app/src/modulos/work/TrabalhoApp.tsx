import { ChevronDown } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Carregando, ErroCarregar } from '../../components/compartilhado/ShellModulo'
import { useBlocos } from '../../hub/inicio/Hoje'
import {
  GRUPOS_TRABALHO,
  PainelTarefasCliente,
  agruparTrabalho,
  type GrupoTrabalho,
} from './TrabalhoTarefas'
import './trabalho.css'

/**
 * Módulo Trabalho (31/12): abrir já mostra as tarefas pendentes de
 * todos os clientes, rolando a tela. Cada cliente é uma caixinha
 * recolhível separada — inclusive tarefas sem data. Entrar no cliente
 * mostra as mesmas tarefas (mesma fonte dia_blocos): adicionar lá
 * reflete aqui e vice-versa, já categorizado.
 */
export default function TrabalhoApp() {
  const dados = useBlocos()
  const [params] = useSearchParams()
  const clientePedido = params.get('cliente')
  const [abertas, setAbertas] = useState<Record<string, boolean>>({})
  const inicializou = useRef(false)
  const caixaRefs = useRef<Record<string, HTMLElement | null>>({})

  const agrupadas = useMemo(
    () => (dados.blocos ? agruparTrabalho(dados.blocos, dados.etiquetas) : null),
    [dados.blocos, dados.etiquetas],
  )
  const grupos = useMemo(
    () => GRUPOS_TRABALHO.filter((g) => g.sempre || (agrupadas?.get(g.id)?.length ?? 0) > 0),
    [agrupadas],
  )

  useEffect(() => {
    if (!agrupadas || inicializou.current) return
    inicializou.current = true
    const iniciais: Record<string, boolean> = {}
    for (const g of GRUPOS_TRABALHO) {
      const tarefas = agrupadas.get(g.id) ?? []
      iniciais[g.id] = g.id === clientePedido || tarefas.some((t) => !t.feito)
    }
    setAbertas(iniciais)
  }, [agrupadas, clientePedido])

  useEffect(() => {
    if (!clientePedido || !agrupadas) return
    setAbertas((a) => ({ ...a, [clientePedido]: true }))
    const t = window.setTimeout(() => {
      caixaRefs.current[clientePedido]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 80)
    return () => window.clearTimeout(t)
  }, [clientePedido, agrupadas])

  const todas = grupos.flatMap((g) => agrupadas?.get(g.id) ?? [])
  const pendentes = todas.filter((t) => !t.feito)
  const semData = pendentes.filter((t) => !t.dia).length
  const atrasadas = pendentes.filter((t) => t.dia && t.dia < dados.hoje).length

  const caixa = (grupo: GrupoTrabalho) => {
    const tarefas = agrupadas?.get(grupo.id) ?? []
    const pend = tarefas.filter((t) => !t.feito)
    const pendSemData = pend.filter((t) => !t.dia).length
    const aberta = abertas[grupo.id] ?? pend.length > 0
    return (
      <section
        key={grupo.id}
        ref={(el) => { caixaRefs.current[grupo.id] = el }}
        className="trabalho-caixa"
        style={{ ['--cor-cliente' as string]: grupo.cor }}
        data-destaque={grupo.id === clientePedido || undefined}
        aria-label={`Tarefas de ${grupo.nome}`}
      >
        <div className="trabalho-caixa-topo">
          <button
            data-sem-som type="button" className="trabalho-caixa-toggle" aria-expanded={aberta}
            onClick={() => setAbertas((a) => ({ ...a, [grupo.id]: !aberta }))}
          >
            <span className="trabalho-avatar" style={{ background: grupo.fundo }} aria-hidden>
              {grupo.logo ? <img src={grupo.logo} alt="" /> : grupo.inicial}
            </span>
            <span className="trabalho-caixa-nome">
              <b>{grupo.nome}</b>
              <small className="trabalho-caixa-status">
                {pend.length === 0
                  ? <span className="trabalho-chip tudo-ok">🌿 tudo em dia</span>
                  : <>
                      <span className="trabalho-chip">{pend.length} pendente{pend.length > 1 ? 's' : ''}</span>
                      {pendSemData > 0 && <span className="trabalho-chip sem-data">{pendSemData} sem data</span>}
                    </>}
              </small>
            </span>
            <ChevronDown aria-hidden size={20} className="trabalho-caixa-seta" data-aberta={aberta || undefined} />
          </button>
          {grupo.detalhe && <Link className="trabalho-entrar" to={grupo.detalhe}>Entrar</Link>}
        </div>
        {tarefas.length > 0 && (
          <span className="trabalho-progresso" aria-hidden>
            <i style={{ width: `${Math.round(((tarefas.length - pend.length) / tarefas.length) * 100)}%` }} />
          </span>
        )}
        {aberta && <PainelTarefasCliente grupo={grupo} tarefas={tarefas} dados={dados} />}
      </section>
    )
  }

  return (
    <div className="pt-tela trabalho-tela">
      <header className="wk-cabeca">
        <p className="wk-kicker">Central · Trabalho</p>
        <h1 className="wk-h1">Trabalho</h1>
      </header>
      {dados.erro ? (
        <ErroCarregar mensagem="Não consegui carregar as tarefas de trabalho agora." tentar={() => void dados.recarregar()} />
      ) : dados.blocos === null || !agrupadas ? (
        <Carregando />
      ) : (
        <>
          <p className="trabalho-resumo" role="status">
            <span className="trabalho-chip grande">💼 {pendentes.length} pendente{pendentes.length === 1 ? '' : 's'}</span>
            {atrasadas > 0 && <span className="trabalho-chip grande atrasada">⏰ {atrasadas} atrasada{atrasadas > 1 ? 's' : ''}</span>}
            {semData > 0 && <span className="trabalho-chip grande sem-data">📌 {semData} sem data</span>}
          </p>
          <div className="trabalho-caixas">{grupos.map(caixa)}</div>
        </>
      )}
    </div>
  )
}
