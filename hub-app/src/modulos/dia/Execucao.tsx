import { ArrowRight, Check, Clock3, Inbox, MoonStar, Sunrise } from 'lucide-react'
import { useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { semAcento } from '../../lib/rotaDestino'
import { tocar } from '../../lib/som'
import { hojeBrasiliaIso, somarDias } from '../../lib/tempo'
import { itensDeHoje, useDia } from './dados'
import { corHex, useBlocos, type Bloco } from './plano/blocos'

/**
 * Caixa de Captura — modelo aprovado em 2026-12-29:
 * o Matheus captura falando com o Muse no chat; o Muse tria e mantém o
 * planejamento. Aqui é só executar: agora, próximo, fila do dia em ordem,
 * swipe → conclui, swipe ← adia para amanhã. Uma fila só, sem duplicação
 * Plano × Hoje nem Despejo × Ideias; rotina entra como bloco automático.
 * Nenhum dado antigo é apagado: blocos, prioridades, despejo e rotinas
 * existentes aparecem mapeados nesta tela.
 */

function CartaoSwipe({ children, feito, aoConcluir, aoAdiar }: { children: ReactNode; feito: boolean; aoConcluir: () => void; aoAdiar: () => void }) {
  const [dx, setDx] = useState(0)
  const inicio = useRef<{ x: number; y: number; ativo: boolean }>({ x: 0, y: 0, ativo: false })
  const LIMIAR = 84

  function down(e: PointerEvent<HTMLDivElement>) {
    inicio.current = { x: e.clientX, y: e.clientY, ativo: true }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!inicio.current.ativo) return
    const x = e.clientX - inicio.current.x
    const y = e.clientY - inicio.current.y
    if (Math.abs(y) > Math.abs(x) && Math.abs(y) > 14) {
      inicio.current.ativo = false
      setDx(0)
      return
    }
    if (Math.abs(x) > 12) setDx(x)
  }
  function up() {
    if (!inicio.current.ativo) return
    inicio.current.ativo = false
    if (dx > LIMIAR && !feito) {
      tocar('sucesso')
      navigator.vibrate?.(18)
      aoConcluir()
    } else if (dx < -LIMIAR) {
      tocar('desmarcar')
      navigator.vibrate?.([10, 30, 10])
      aoAdiar()
    }
    setDx(0)
  }

  return (
    <div className="ex-swipe" data-feito={feito || undefined}>
      <span className="ex-swipe-fundo ex-swipe-ok" aria-hidden><Check /> Concluir</span>
      <span className="ex-swipe-fundo ex-swipe-adiar" aria-hidden>Adiar <ArrowRight /></span>
      <div
        className="ex-cartao"
        style={{ transform: `translateX(${dx}px)`, transition: dx === 0 ? 'transform 240ms var(--curva)' : 'none' }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => { inicio.current.ativo = false; setDx(0) }}
      >
        {children}
      </div>
    </div>
  )
}

export function Execucao() {
  const hoje = hojeBrasiliaIso()
  const amanha = somarDias(hoje, 1)
  const { blocos, etiquetas, atualizar, moverParaDia, erro, carregar } = useBlocos(hoje, hoje, () => {})
  const dia = useDia()
  const [aviso, setAviso] = useState('')

  const fila = useMemo(() => {
    const todos = blocos ?? []
    const doDia = todos.filter((b) => b.dia === hoje).sort((a, b) => a.ordem - b.ordem)
    const atrasados = todos.filter((b) => b.dia && b.dia < hoje && !b.feito)
    // Pendências antigas já entram encaixadas no começo da fila de hoje.
    return [...atrasados, ...doDia]
  }, [blocos, hoje])
  // Despensa (etiqueta) não vaza pra triagem: é estoque da Dieta, não captura.
  const ehDespensa = (b: Bloco) => b.etiquetas.some((id) => semAcento(etiquetas.find((e) => e.id === id)?.nome ?? '') === 'despensa')
  const soltos = (blocos ?? []).filter((b) => !b.dia && !b.feito && !ehDespensa(b))
  const pendentes = fila.filter((b) => !b.feito)
  const agora = pendentes[0]
  const proximo = pendentes[1]
  const feitos = fila.filter((b) => b.feito).length
  const despejoAberto = dia.despejo.filter((d) => !d.resolvido)
  const rotinas = [
    ...itensDeHoje(dia.itens, 'manha', dia.fimDeSemana).map((i) => ({ ...i, quando: 'Manhã' })),
    ...itensDeHoje(dia.itens, 'essencial', dia.fimDeSemana).map((i) => ({ ...i, quando: 'Essencial' })),
    ...itensDeHoje(dia.itens, 'noite', dia.fimDeSemana).map((i) => ({ ...i, quando: 'Noite' })),
  ]

  const nomeEtiquetas = (b: Bloco) => b.etiquetas.map((id) => etiquetas.find((e) => e.id === id)?.nome).filter(Boolean).join(' · ')

  function concluir(b: Bloco) {
    atualizar(b.id, { feito: !b.feito })
    setAviso(b.feito ? 'Bloco reaberto.' : 'Concluído. Próximo da fila.')
  }
  function adiar(b: Bloco) {
    moverParaDia(b.id, amanha)
    setAviso('Adiado e já encaixado em amanhã.')
  }

  if (erro) return <div className="bloco-erro" role="alert"><p>{erro}</p><button className="btn btn-secundario" onClick={() => void carregar()}>Tentar de novo</button></div>
  if (!blocos) return <div className="carregando" role="status" aria-label="Carregando"><span className="giro" /></div>

  return (
    <div className="ex-tela">
      <section className="ex-agora" aria-label="Agora">
        <span className="olho">Agora</span>
        {agora ? (
          <>
            <h2>{agora.titulo}</h2>
            {[agora.hora, nomeEtiquetas(agora)].filter(Boolean).length > 0 && <p>{[agora.hora, nomeEtiquetas(agora)].filter(Boolean).join(' · ')}</p>}
            <div className="ex-agora-acoes">
              <button className="btn ex-btn-feito" onClick={() => concluir(agora)}><Check aria-hidden /> Fiz</button>
              <button className="btn btn-secundario" onClick={() => adiar(agora)}>Adiar pra amanhã</button>
            </div>
            {proximo && <p className="ex-proximo">Depois: <b>{proximo.titulo}</b>{proximo.hora ? ` · ${proximo.hora}` : ''}</p>}
          </>
        ) : (
          <>
            <h2>{fila.length ? 'Dia fechado. Bora respirar?' : 'Nada na fila ainda'}</h2>
            {fila.length > 0 && <p>{feitos} de {fila.length} blocos feitos.</p>}
          </>
        )}
        {fila.length > 0 && (
          <span className="ex-progresso" aria-label={`${feitos} de ${fila.length} feitos`}><i style={{ width: `${(feitos / fila.length) * 100}%` }} /></span>
        )}
      </section>

      {aviso && <p className="ex-aviso" role="status">{aviso}</p>}

      <section aria-label="Fila do dia">
        <h3 className="ex-titulo">Sua fila de hoje</h3>
        {fila.length === 0 ? <p className="vazio">Sem blocos hoje.</p> : (
          <ol className="ex-fila">
            {fila.map((b) => (
              <li key={b.id}>
                <CartaoSwipe feito={b.feito} aoConcluir={() => concluir(b)} aoAdiar={() => adiar(b)}>
                  <span className="ex-ponto" data-feito={b.feito || undefined} style={b.feito ? undefined : { background: corHex(b.cor) }} aria-hidden />
                  <span className="ex-textos">
                    <b>{b.titulo}</b>
                    <small>{[b.dia && b.dia < hoje ? 'veio de ontem · encaixado hoje' : null, b.hora, nomeEtiquetas(b)].filter(Boolean).join(' · ') || 'sem hora marcada'}</small>
                  </span>
                  <button className="ex-check" aria-label={b.feito ? `Reabrir ${b.titulo}` : `Concluir ${b.titulo}`} aria-pressed={b.feito} onClick={() => concluir(b)}>
                    {b.feito && <Check aria-hidden />}
                  </button>
                </CartaoSwipe>
              </li>
            ))}
          </ol>
        )}
      </section>

      {dia.prioridades.length > 0 && (
        <section aria-label="Prioridades">
          <h3 className="ex-titulo">Prioridades do dia</h3>
          <ol className="ex-fila">
            {dia.prioridades.map((p) => (
              <li key={p.id}>
                <div className="ex-cartao ex-cartao-fixo" data-feito={p.feita || undefined}>
                  <span className="ex-numero" aria-hidden>{p.ordem}</span>
                  <span className="ex-textos"><b>{p.titulo}</b>{p.primeira_acao && <small>{p.primeira_acao}</small>}</span>
                  <button className="ex-check" aria-label={p.feita ? `Reabrir ${p.titulo}` : `Concluir ${p.titulo}`} aria-pressed={p.feita} onClick={() => void dia.alternarPrioridade(p)}>
                    {p.feita && <Check aria-hidden />}
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {dia.atrasadas.length > 0 && (
        <section aria-label="Pendências encaixadas">
          <h3 className="ex-titulo">Ficou pra trás — encaixo pra você</h3>
          <ol className="ex-fila">
            {dia.atrasadas.map((p) => (
              <li key={p.id}>
                <div className="ex-cartao ex-cartao-fixo">
                  <Clock3 aria-hidden />
                  <span className="ex-textos"><b>{p.titulo}</b><small>{p.primeira_acao ?? 'prioridade de outro dia'}</small></span>
                  <button className="btn btn-secundario" onClick={() => void dia.trazerParaHoje(p)}>Encaixar hoje</button>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {rotinas.length > 0 && (
        <section aria-label="Rotina automática">
          <h3 className="ex-titulo">Rotina automática</h3>
          <ol className="ex-fila">
            {rotinas.map((i) => (
              <li key={i.id}>
                <div className="ex-cartao ex-cartao-fixo" data-feito={dia.feitos.has(i.id) || undefined}>
                  {i.quando === 'Noite' ? <MoonStar aria-hidden /> : <Sunrise aria-hidden />}
                  <span className="ex-textos"><b>{i.titulo}</b><small>{i.quando}{i.detalhe ? ` · ${i.detalhe}` : ''}</small></span>
                  <button className="ex-check" aria-label={dia.feitos.has(i.id) ? `Reabrir ${i.titulo}` : `Concluir ${i.titulo}`} aria-pressed={dia.feitos.has(i.id)} onClick={() => void dia.alternarFeito(i.id)}>
                    {dia.feitos.has(i.id) && <Check aria-hidden />}
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {(soltos.length > 0 || despejoAberto.length > 0) && (
        <section className="ex-capturado" aria-label="Capturado, aguardando triagem">
          <Inbox aria-hidden />
          <div>
            <b>{soltos.length + despejoAberto.length} capturado{soltos.length + despejoAberto.length === 1 ? '' : 's'} aguardando triagem</b>
            <ul>
              {[...soltos.map((b) => b.titulo), ...despejoAberto.map((d) => d.texto)].slice(0, 6).map((t, i) => <li key={i}>{t}</li>)}
            </ul>
          </div>
        </section>
      )}
    </div>
  )
}
