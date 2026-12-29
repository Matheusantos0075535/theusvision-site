import { ArrowDown, ArrowLeftToLine, ArrowRight, ArrowUp, CalendarDays, Check, ChevronLeft, ChevronRight, Clock, Eye, EyeOff, GripVertical, ListChecks, NotebookPen, Plus, ShieldCheck, Tag, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as PE } from 'react'
import { useToast } from '../../../components/ui/Toast'
import { mensagemDeErroBanco } from '../../../lib/erros'
import { tocar } from '../../../lib/som'
import { supabase } from '../../../lib/supabase'
import { dataPorExtensoDoBanco, diferencaDias, somarDias } from '../../../lib/tempo'
import { useDia } from '../dados'
import { CORES, corHex, novoIdItem, useBlocos, type Bloco, type Cor, type Etiqueta } from './blocos'
import './plano.css'

const CHAVE_FOCO = 'tv-plano-foco'
const lerFoco = () => {
  try {
    return localStorage.getItem(CHAVE_FOCO) === '1'
  } catch {
    return false
  }
}

function progresso(b: Bloco) {
  const n = b.checklist.length
  return { n, feitos: b.checklist.filter((i) => i.feito).length }
}

type Acoes = {
  abrir: (id: string) => void
  iniciar: (e: PE, b: Bloco, el: HTMLElement) => void
  alternarFeito: (b: Bloco) => void
  mover: (id: string, delta: -1 | 1) => void
  paraPlano: (id: string) => void
  devolver: (id: string) => void
}

/** Etiquetas do bloco, na ordem em que foram colocadas (some a que foi apagada). */
const etiquetasDo = (b: Bloco, todas: Etiqueta[]) => b.etiquetas.map((id) => todas.find((e) => e.id === id)).filter(Boolean) as Etiqueta[]

function Cartao({ b, noPlano, indice, total, hoje, acoes, arrastando, todas, naArea }: { b: Bloco; noPlano: boolean; indice: number; total: number; hoje: string; acoes: Acoes; arrastando: boolean; todas: Etiqueta[]; naArea?: boolean }) {
  const p = progresso(b)
  const ets = etiquetasDo(b, todas)
  // Dentro da área da etiqueta, a primeira etiqueta já está no título da área.
  const visiveis = naArea ? ets.slice(1) : ets
  const atrasado = !noPlano && b.dia && b.dia < hoje
  return (
    <div
      className="pl-bloco"
      data-plano-id={noPlano ? b.id : undefined}
      data-feito={b.feito || undefined}
      data-arrastando={arrastando || undefined}
      data-plano={noPlano || undefined}
      style={{ ['--cor' as string]: ets[0] ? corHex(ets[0].cor) : '#5b3d99' }}
      role="button"
      tabIndex={0}
      aria-label={`${b.titulo}. Abrir detalhes`}
      onClick={() => acoes.abrir(b.id)}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          acoes.abrir(b.id)
        }
      }}
      onPointerDown={(e) => acoes.iniciar(e, b, e.currentTarget)}
    >
      {noPlano && (
        <button
          className="pl-check"
          aria-pressed={b.feito}
          aria-label={b.feito ? `Desmarcar: ${b.titulo}` : `Concluir: ${b.titulo}`}
          onClick={(e) => {
            e.stopPropagation()
            acoes.alternarFeito(b)
          }}
        >
          <span aria-hidden>
            <Check />
          </span>
        </button>
      )}
      <div className="pl-bloco-corpo">
        <b>{b.titulo}</b>
        <span className="pl-meta">
          {visiveis.slice(0, 3).map((e) => (
            <i key={e.id} className="pl-etiqueta" style={{ ['--cor' as string]: corHex(e.cor) }}>
              {e.nome}
            </i>
          ))}
          {visiveis.length > 3 && <i className="pl-chip">+{visiveis.length - 3}</i>}
          {b.hora && (
            <i className="pl-chip">
              <Clock aria-hidden /> {b.hora}
            </i>
          )}
          {p.n > 0 && (
            <i className="pl-chip">
              <ListChecks aria-hidden /> {p.feitos}/{p.n}
            </i>
          )}
          {atrasado && <i className="pl-chip pl-chip-atraso">de {b.dia!.slice(8)}/{b.dia!.slice(5, 7)}</i>}
        </span>
      </div>
      <div className="pl-bloco-acoes">
        {noPlano ? (
          <>
            <button className="pl-mini" aria-label={`Subir ${b.titulo}`} disabled={indice === 0} onClick={(e) => (e.stopPropagation(), acoes.mover(b.id, -1))}>
              <ArrowUp aria-hidden />
            </button>
            <button className="pl-mini" aria-label={`Descer ${b.titulo}`} disabled={indice === total - 1} onClick={(e) => (e.stopPropagation(), acoes.mover(b.id, 1))}>
              <ArrowDown aria-hidden />
            </button>
            <button className="pl-mini" aria-label={`Devolver ${b.titulo} para o restante`} onClick={(e) => (e.stopPropagation(), acoes.devolver(b.id))}>
              <ArrowLeftToLine aria-hidden />
            </button>
          </>
        ) : (
          <button className="pl-mini pl-mini-ir" aria-label={`Colocar ${b.titulo} no plano do dia`} onClick={(e) => (e.stopPropagation(), acoes.paraPlano(b.id))}>
            <ArrowRight aria-hidden />
          </button>
        )}
        <span className="pl-alca" data-alca aria-hidden title="Arraste">
          <GripVertical />
        </span>
      </div>
    </div>
  )
}

function Detalhe({ b, noPlano, aoFechar, atualizar, apagar, paraPlano, devolver, todas, criarEtiqueta }: { b: Bloco; noPlano: boolean; aoFechar: () => void; atualizar: (id: string, c: Partial<Bloco>) => void; apagar: (id: string) => void; paraPlano: (id: string) => void; devolver: (id: string) => void; todas: Etiqueta[]; criarEtiqueta: (nome: string, cor: Cor) => string | null }) {
  const [titulo, setTitulo] = useState(b.titulo)
  const [novaEt, setNovaEt] = useState('')
  const [corEt, setCorEt] = useState<Cor>('azul')
  const [novo, setNovo] = useState('')
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && aoFechar()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [aoFechar])
  const salvarTitulo = () => {
    const t = titulo.trim()
    if (!t) return setTitulo(b.titulo)
    if (t !== b.titulo) atualizar(b.id, { titulo: t.slice(0, 120) })
  }
  const p = progresso(b)
  return (
    <div className="folha-fundo" onClick={aoFechar}>
      <div className="folha pl-folha" role="dialog" aria-modal="true" aria-labelledby="pl-titulo-detalhe" style={{ ['--cor' as string]: etiquetasDo(b, todas)[0] ? corHex(etiquetasDo(b, todas)[0].cor) : '#5b3d99' }} onClick={(e) => e.stopPropagation()}>
        <div className="folha-alca" aria-hidden />
        <input
          id="pl-titulo-detalhe"
          className="pl-detalhe-titulo"
          value={titulo}
          maxLength={120}
          aria-label="Título do bloco"
          onChange={(e) => setTitulo(e.target.value)}
          onBlur={salvarTitulo}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
        <div className="pl-detalhe-linha">
          <label className="pl-hora">
            <Clock aria-hidden />
            <span className="sr-only">Horário (opcional)</span>
            <input type="time" value={b.hora ?? ''} onChange={(e) => atualizar(b.id, { hora: e.target.value || null })} />
          </label>
        </div>

        <h3 className="pl-sec">
          <Tag aria-hidden /> Etiquetas
        </h3>
        <div className="pl-et-lista" role="group" aria-label="Etiquetas do bloco">
          {todas.map((e) => {
            const on = b.etiquetas.includes(e.id)
            return (
              <button
                key={e.id}
                className="pl-etiqueta pl-etiqueta-botao"
                aria-pressed={on}
                style={{ ['--cor' as string]: corHex(e.cor) }}
                onClick={() => atualizar(b.id, { etiquetas: on ? b.etiquetas.filter((x) => x !== e.id) : [...b.etiquetas, e.id].slice(0, 6) })}
              >
                {on && <Check aria-hidden />}
                {e.nome}
              </button>
            )
          })}
          {todas.length === 0 && <small className="pl-dica">Crie a primeira etiqueta abaixo.</small>}
        </div>
        <form
          className="pl-nova-et"
          onSubmit={(ev) => {
            ev.preventDefault()
            const id = criarEtiqueta(novaEt, corEt)
            if (id) {
              atualizar(b.id, { etiquetas: [...b.etiquetas, id].slice(0, 6) })
              setNovaEt('')
            }
          }}
        >
          <input className="entrada" value={novaEt} maxLength={24} onChange={(ev) => setNovaEt(ev.target.value)} placeholder="Nova etiqueta (ex.: Trabalho)" aria-label="Nome da nova etiqueta" />
          <div className="pl-cores" role="group" aria-label="Cor da nova etiqueta">
            {CORES.map((c) => (
              <button type="button" key={c.id} className="pl-cor" style={{ background: c.hex }} aria-label={c.rotulo} aria-pressed={corEt === c.id} onClick={() => setCorEt(c.id)} />
            ))}
          </div>
          <button className="btn btn-secundario" disabled={!novaEt.trim()}>
            <Plus aria-hidden /> Criar e colocar
          </button>
        </form>

        <h3 className="pl-sec">
          Checklist {p.n > 0 && <small>{p.feitos}/{p.n}</small>}
        </h3>
        <ul className="pl-lista">
          {b.checklist.map((i) => (
            <li key={i.id} data-feito={i.feito || undefined}>
              <button
                className="pl-check pl-check-p"
                aria-pressed={i.feito}
                aria-label={i.feito ? `Desmarcar ${i.texto}` : `Marcar ${i.texto}`}
                onClick={() => {
                  atualizar(b.id, { checklist: b.checklist.map((x) => (x.id === i.id ? { ...x, feito: !x.feito } : x)) })
                  if (!i.feito) tocar('marcar')
                }}
              >
                <span aria-hidden>
                  <Check />
                </span>
              </button>
              <span>{i.texto}</span>
              <button className="pl-mini" aria-label={`Remover ${i.texto}`} onClick={() => atualizar(b.id, { checklist: b.checklist.filter((x) => x.id !== i.id) })}>
                <X aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <form
          className="pl-novo-item"
          onSubmit={(e) => {
            e.preventDefault()
            const t = novo.trim()
            if (!t || b.checklist.length >= 50) return
            atualizar(b.id, { checklist: [...b.checklist, { id: novoIdItem(), texto: t.slice(0, 160), feito: false }] })
            setNovo('')
          }}
        >
          <input className="entrada" value={novo} maxLength={160} onChange={(e) => setNovo(e.target.value)} placeholder="Adicionar item" aria-label="Novo item do checklist" enterKeyHint="send" />
          <button className="btn btn-primario" disabled={!novo.trim()} aria-label="Adicionar item">
            <Plus aria-hidden />
          </button>
        </form>

        <div className="pl-detalhe-botoes">
          <button className="btn btn-fantasma pl-apagar" onClick={() => window.confirm(`Apagar o bloco "${b.titulo}"?`) && (apagar(b.id), aoFechar())}>
            <Trash2 aria-hidden /> Apagar
          </button>
          {noPlano ? (
            <button className="btn btn-secundario" onClick={() => (devolver(b.id), aoFechar())}>
              <ArrowLeftToLine aria-hidden /> Devolver
            </button>
          ) : (
            <button className="btn btn-secundario" onClick={() => (paraPlano(b.id), aoFechar())}>
              <ArrowRight aria-hidden /> Colocar no plano
            </button>
          )}
          <button className="btn btn-primario" onClick={aoFechar}>
            Pronto
          </button>
        </div>
      </div>
    </div>
  )
}

function DoDespejo({ aoFechar, aoCriar }: { aoFechar: () => void; aoCriar: (texto: string, id: string) => Promise<void> }) {
  const { despejo } = useDia()
  const abertos = despejo.filter((d) => !d.resolvido)
  const [ocupado, setOcupado] = useState<string | null>(null)
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && aoFechar()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [aoFechar])
  return (
    <div className="folha-fundo" onClick={aoFechar}>
      <div className="folha" role="dialog" aria-modal="true" aria-labelledby="pl-despejo" onClick={(e) => e.stopPropagation()}>
        <div className="folha-alca" aria-hidden />
        <h2 id="pl-despejo" className="dia-folha-titulo">
          Trazer do Despejo
        </h2>
        <p className="dia-folha-apoio">Cada item vira um bloco solto no restante e sai dos pendentes do Despejo.</p>
        {abertos.length === 0 ? (
          <p className="vazio">Nada pendente no Despejo.</p>
        ) : (
          <ul className="dia-puxar-lista">
            {abertos.map((d) => (
              <li key={d.id}>
                <div>
                  <b>{d.texto}</b>
                </div>
                <button
                  className="btn btn-secundario"
                  disabled={ocupado === d.id}
                  onClick={async () => {
                    setOcupado(d.id)
                    await aoCriar(d.texto, d.id)
                    setOcupado(null)
                  }}
                >
                  <Plus aria-hidden /> Bloco
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="dia-prio-botoes">
          <button className="btn btn-fantasma" onClick={aoFechar}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

function GerenciarEtiquetas({ etiquetas, aoFechar, criar, atualizar, apagar }: { etiquetas: Etiqueta[]; aoFechar: () => void; criar: (n: string, c: Cor) => string | null; atualizar: (id: string, c: Partial<Etiqueta>) => void; apagar: (id: string) => void }) {
  const [nome, setNome] = useState('')
  const [cor, setCor] = useState<Cor>('azul')
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && aoFechar()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [aoFechar])
  return (
    <div className="folha-fundo" onClick={aoFechar}>
      <div className="folha" role="dialog" aria-modal="true" aria-labelledby="pl-et-titulo" onClick={(e) => e.stopPropagation()}>
        <div className="folha-alca" aria-hidden />
        <h2 id="pl-et-titulo" className="dia-folha-titulo">
          Etiquetas
        </h2>
        <p className="dia-folha-apoio">Dê um nome e uma cor. Depois é só colocar nos blocos e filtrar o restante por elas.</p>
        <ul className="pl-et-gerir">
          {etiquetas.map((e) => (
            <li key={e.id}>
              <span className="pl-et-ponto" style={{ background: corHex(e.cor) }} aria-hidden />
              <input className="entrada" defaultValue={e.nome} maxLength={24} aria-label={`Nome da etiqueta ${e.nome}`} onBlur={(ev) => ev.target.value.trim() && ev.target.value.trim() !== e.nome && atualizar(e.id, { nome: ev.target.value.trim() })} />
              <div className="pl-cores" role="group" aria-label={`Cor de ${e.nome}`}>
                {CORES.map((c) => (
                  <button key={c.id} className="pl-cor pl-cor-p" style={{ background: c.hex }} aria-label={c.rotulo} aria-pressed={e.cor === c.id} onClick={() => atualizar(e.id, { cor: c.id })} />
                ))}
              </div>
              <button className="pl-mini" aria-label={`Apagar etiqueta ${e.nome}`} onClick={() => window.confirm(`Apagar a etiqueta "${e.nome}"? Ela sai de todos os blocos.`) && apagar(e.id)}>
                <Trash2 aria-hidden />
              </button>
            </li>
          ))}
          {etiquetas.length === 0 && <li className="pl-dica">Nenhuma etiqueta ainda.</li>}
        </ul>
        <form
          className="pl-nova-et pl-nova-et-folha"
          onSubmit={(ev) => {
            ev.preventDefault()
            if (criar(nome, cor)) setNome('')
          }}
        >
          <input className="entrada" value={nome} maxLength={24} onChange={(ev) => setNome(ev.target.value)} placeholder="Nova etiqueta" aria-label="Nome da nova etiqueta" />
          <div className="pl-cores" role="group" aria-label="Cor da nova etiqueta">
            {CORES.map((c) => (
              <button type="button" key={c.id} className="pl-cor pl-cor-p" style={{ background: c.hex }} aria-label={c.rotulo} aria-pressed={cor === c.id} onClick={() => setCor(c.id)} />
            ))}
          </div>
          <button className="btn btn-primario" disabled={!nome.trim()}>
            <Plus aria-hidden /> Criar
          </button>
        </form>
        <div className="dia-prio-botoes">
          <button className="btn btn-fantasma" onClick={aoFechar}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

export function Plano() {
  const { hojeReal, despejo, recarregar } = useDia()
  const { mostrar } = useToast()
  const hoje = hojeReal
  const [dia, setDia] = useState(hoje)
  const [foco, setFocoEstado] = useState(lerFoco)
  const [aberto, setAberto] = useState<string | null>(null)
  const [despejoAberto, setDespejoAberto] = useState(false)
  const [rapido, setRapido] = useState('')
  const [rapidoPlano, setRapidoPlano] = useState('')
  const aoErro = useCallback((m: string) => mostrar(m, { comNav: true }), [mostrar])
  const { blocos, etiquetas, criarEtiqueta, atualizarEtiqueta, apagarEtiqueta, erro, carregar, criar, atualizar, apagar, definirPlano } = useBlocos(dia, hoje, aoErro)
  const [destino, setDestino] = useState<string | null>(null)
  const [etAberto, setEtAberto] = useState(false)

  const setFoco = (f: boolean) => {
    setFocoEstado(f)
    try {
      localStorage.setItem(CHAVE_FOCO, f ? '1' : '0')
    } catch {
      /* sem armazenamento: só nesta sessão */
    }
  }

  const plano = useMemo(() => (blocos ?? []).filter((b) => b.dia === dia).sort((a, b) => a.ordem - b.ordem), [blocos, dia])
  // O restante: blocos soltos e os atrasados de dias anteriores (que não são do plano do dia escolhido).
  const livres = useMemo(
    () =>
      (blocos ?? [])
        .filter((b) => b.dia === null || (b.dia !== dia && b.dia < hoje && !b.feito))
        .sort((a, b) => Number(b.dia !== null) - Number(a.dia !== null) || (a.dia ?? '').localeCompare(b.dia ?? '') || a.criado_em.localeCompare(b.criado_em)),
    [blocos, dia, hoje],
  )
  useEffect(() => {
    if (destino && !etiquetas.some((e) => e.id === destino)) setDestino(null)
  }, [etiquetas, destino])
  // Cada etiqueta tem a sua área; o bloco vai para a área da primeira etiqueta dele.
  const idsEt = new Set(etiquetas.map((e) => e.id))
  const primeira = (b: Bloco) => b.etiquetas.find((id) => idsEt.has(id)) ?? null
  const areas = [
    { id: null as string | null, nome: 'Sem etiqueta', cor: null as Cor | null, blocos: livres.filter((b) => primeira(b) === null) },
    ...etiquetas.map((e) => ({ id: e.id as string | null, nome: e.nome, cor: e.cor as Cor | null, blocos: livres.filter((b) => primeira(b) === e.id) })),
  ]
  const [fechadas, setFechadas] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem('tv-plano-areas-fechadas') ?? '{}')
    } catch {
      return {}
    }
  })
  const alternarArea = (chave: string) =>
    setFechadas((f) => {
      const n = { ...f, [chave]: !f[chave] }
      try {
        localStorage.setItem('tv-plano-areas-fechadas', JSON.stringify(n))
      } catch {
        /* só nesta sessão */
      }
      return n
    })
  const [rapidosArea, setRapidosArea] = useState<Record<string, string>>({})
  const planoRef = useRef(plano)
  planoRef.current = plano
  const blocosRef = useRef(blocos)
  blocosRef.current = blocos
  const feitos = plano.filter((b) => b.feito).length

  // ---------- arrastar e soltar (ponteiro: funciona com mouse e toque) ----------
  const colRef = useRef<HTMLDivElement>(null)
  const pendente = useRef<{ id: string; sx: number; sy: number; rect: DOMRect } | null>(null)
  const emArrasto = useRef(false)
  const alvoRef = useRef<number | null>(null)
  const ultimo = useRef({ x: 0, y: 0 })
  const suprimir = useRef(false)
  const [fantasma, setFantasma] = useState<{ id: string; x: number; y: number; dx: number; dy: number; w: number } | null>(null)
  const [alvo, setAlvo] = useState<number | null>(null)

  const iniciar = useCallback((e: PE, b: Bloco, el: HTMLElement) => {
    if (e.button !== 0) return
    const t = e.target as HTMLElement
    if (t.closest('button, input, a')) return
    const alca = !!t.closest('[data-alca]')
    // No toque, só a alça arrasta (o resto continua rolando a tela).
    if (e.pointerType !== 'mouse' && !alca) return
    if (alca) e.preventDefault()
    pendente.current = { id: b.id, sx: e.clientX, sy: e.clientY, rect: el.getBoundingClientRect() }
  }, [])

  const posicaoNoPlano = (x: number, y: number, ignorar: string): number | null => {
    const col = colRef.current
    if (!col) return null
    const r = col.getBoundingClientRect()
    if (x < r.left - 16 || x > r.right + 16 || y < r.top - 16 || y > r.bottom + 16) return null
    const itens = [...col.querySelectorAll<HTMLElement>('[data-plano-id]')].filter((el) => el.dataset.planoId !== ignorar)
    for (let i = 0; i < itens.length; i++) {
      const ir = itens[i].getBoundingClientRect()
      if (y < ir.top + ir.height / 2) return i
    }
    return itens.length
  }

  useEffect(() => {
    const mover = (e: PointerEvent) => {
      const p = pendente.current
      if (!p) return
      if (!emArrasto.current) {
        if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 6) return
        emArrasto.current = true
        document.body.classList.add('pl-arrastando')
      }
      e.preventDefault()
      ultimo.current = { x: e.clientX, y: e.clientY }
      setFantasma({ id: p.id, x: e.clientX, y: e.clientY, dx: p.sx - p.rect.left, dy: p.sy - p.rect.top, w: p.rect.width })
      const a = posicaoNoPlano(e.clientX, e.clientY, p.id)
      alvoRef.current = a
      setAlvo(a)
    }
    const soltar = () => {
      const p = pendente.current
      if (p && emArrasto.current) {
        const ids = planoRef.current.map((b) => b.id).filter((id) => id !== p.id)
        const estavaNoPlano = planoRef.current.some((b) => b.id === p.id)
        const a = alvoRef.current
        if (a !== null) {
          ids.splice(a, 0, p.id)
          definirPlano(ids)
          tocar('plantar')
        } else if (estavaNoPlano) {
          definirPlano(ids)
          tocar('desmarcar')
        }
        // O clique que o navegador dispara logo depois do soltar não deve abrir o bloco.
        suprimir.current = true
        window.setTimeout(() => (suprimir.current = false), 0)
      }
      pendente.current = null
      emArrasto.current = false
      alvoRef.current = null
      document.body.classList.remove('pl-arrastando')
      setFantasma(null)
      setAlvo(null)
    }
    window.addEventListener('pointermove', mover, { passive: false })
    window.addEventListener('pointerup', soltar)
    window.addEventListener('pointercancel', soltar)
    return () => {
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', soltar)
      window.removeEventListener('pointercancel', soltar)
      document.body.classList.remove('pl-arrastando')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [definirPlano])

  // Rola a tela (e a coluna) quando o bloco chega perto da borda durante o arrasto.
  useEffect(() => {
    if (!fantasma) return
    const t = window.setInterval(() => {
      const { x, y } = ultimo.current
      if (y < 90) window.scrollBy(0, -16)
      else if (y > window.innerHeight - 90) window.scrollBy(0, 16)
      const col = colRef.current
      if (col) {
        const r = col.getBoundingClientRect()
        if (x >= r.left && x <= r.right) {
          if (y < r.top + 40) col.scrollTop -= 12
          else if (y > r.bottom - 40) col.scrollTop += 12
        }
      }
    }, 30)
    return () => window.clearInterval(t)
  }, [fantasma])

  const mover = useCallback(
    (id: string, delta: -1 | 1) => {
      const ids = planoRef.current.map((b) => b.id)
      const i = ids.indexOf(id)
      const j = i + delta
      if (i < 0 || j < 0 || j >= ids.length) return
      ;[ids[i], ids[j]] = [ids[j], ids[i]]
      definirPlano(ids)
    },
    [definirPlano],
  )
  const paraPlano = useCallback(
    (id: string) => {
      definirPlano([...planoRef.current.map((b) => b.id), id])
      tocar('plantar')
    },
    [definirPlano],
  )
  const devolver = useCallback(
    (id: string) => {
      definirPlano(planoRef.current.map((b) => b.id).filter((x) => x !== id))
      tocar('desmarcar')
    },
    [definirPlano],
  )
  const alternarFeito = useCallback(
    (b: Bloco) => {
      atualizar(b.id, { feito: !b.feito })
      tocar(b.feito ? 'desmarcar' : 'sucesso')
    },
    [atualizar],
  )
  const abrir = useCallback((id: string) => {
    if (!suprimir.current) setAberto(id)
  }, [])

  const acoes: Acoes = { abrir, iniciar, alternarFeito, mover, paraPlano, devolver }
  const bloco = aberto ? (blocos ?? []).find((b) => b.id === aberto) : null

  async function doDespejo(texto: string, id: string) {
    const novo = criar(texto, false, destino ? [destino] : [])
    if (!novo) return
    const r = await supabase.from('dia_despejo').update({ resolvido: true }).eq('id', id)
    if (r.error) return mostrar(mensagemDeErroBanco(r.error), { comNav: true })
    await recarregar()
    tocar('plantar')
  }

  const diff = diferencaDias(dia, hoje)
  const rotuloDia = diff === 0 ? 'Hoje' : diff === 1 ? 'Amanhã' : diff === -1 ? 'Ontem' : dataPorExtensoDoBanco(dia).split(', ')[0]
  const pendentesDespejo = despejo.filter((d) => !d.resolvido).length

  const listaArea = (bl: Bloco[]) => bl.map((b) => <Cartao key={b.id} b={b} noPlano={false} indice={0} total={0} hoje={hoje} acoes={acoes} arrastando={fantasma?.id === b.id} todas={etiquetas} naArea />)

  return (
    <div className="pl">
      <header className="pl-barra">
        <div className="pl-data">
          <button className="btn-icone" aria-label="Dia anterior" onClick={() => setDia(somarDias(dia, -1))}>
            <ChevronLeft aria-hidden />
          </button>
          <label className="pl-data-meio">
            <CalendarDays aria-hidden />
            <span>
              <b>{rotuloDia}</b>
              <small>{dataPorExtensoDoBanco(dia)}</small>
            </span>
            <input type="date" value={dia} aria-label="Escolher a data do plano" onChange={(e) => e.target.value && setDia(e.target.value)} />
          </label>
          <button className="btn-icone" aria-label="Próximo dia" onClick={() => setDia(somarDias(dia, 1))}>
            <ChevronRight aria-hidden />
          </button>
        </div>
        <div className="pl-atalhos">
          <button className="pl-chip-botao" aria-pressed={dia === hoje} onClick={() => setDia(hoje)}>
            Hoje
          </button>
          <button className="pl-chip-botao" aria-pressed={dia === somarDias(hoje, 1)} onClick={() => setDia(somarDias(hoje, 1))}>
            Amanhã
          </button>
          <button className="btn pl-foco" aria-pressed={foco} onClick={() => setFoco(!foco)} title={foco ? 'Mostrar o restante' : 'Esconder o restante'}>
            {foco ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
            <span>{foco ? 'Mostrar restante' : 'Modo foco'}</span>
          </button>
        </div>
      </header>

      {erro && (
        <div className="bloco-erro" role="alert">
          <p>{erro}</p>
          <button className="btn btn-secundario" onClick={() => void carregar()}>
            Tentar de novo
          </button>
        </div>
      )}
      {!blocos && !erro && (
        <div className="carregando" role="status" aria-label="Carregando">
          <span className="giro" />
        </div>
      )}

      {blocos && (
        <div className="pl-quadro" data-foco={foco || undefined} data-arrastando={fantasma ? true : undefined}>
          <section className="pl-plano" data-alvo={alvo !== null || undefined} aria-label="Plano do dia">
            <div className="pl-plano-cab">
              <h2>O que manda no seu dia?</h2>
              <span className="pl-conta">
                {feitos}/{plano.length}
              </span>
            </div>
            {foco && (
              <p className="pl-selo-protecao">
                <ShieldCheck aria-hidden />
                Manter foco + limite de escopo
              </p>
            )}
            {plano.length > 0 && (
              <span className="pl-barra-prog" aria-hidden>
                <i style={{ width: `${(feitos / plano.length) * 100}%` }} />
              </span>
            )}
            <div className="pl-plano-lista" ref={colRef}>
              {plano.length === 0 && (
                <div className="pl-plano-vazio" data-alvo={alvo !== null || undefined}>
                  <b>Seu dia começa aqui</b>
                  <small>ou toque em → num bloco do restante</small>
                </div>
              )}
              {(() => {
                // O índice do alvo conta só os blocos que não estão sendo arrastados.
                let k = 0
                const itens = plano.map((b, i) => {
                  const fora = fantasma?.id === b.id
                  const marca = !fora && alvo === k
                  if (!fora) k++
                  return (
                    <div key={b.id} className="pl-slot">
                      {marca && <div className="pl-marca" aria-hidden />}
                      <Cartao b={b} noPlano indice={i} total={plano.length} hoje={hoje} acoes={acoes} arrastando={fora} todas={etiquetas} />
                    </div>
                  )
                })
                return (
                  <>
                    {itens}
                    {alvo !== null && alvo === k && plano.length > 0 && <div className="pl-marca" aria-hidden />}
                  </>
                )
              })()}
            </div>
            <form
              className="pl-rapido pl-rapido-plano"
              onSubmit={(e) => {
                e.preventDefault()
                criar(rapidoPlano, true, destino ? [destino] : [])
                setRapidoPlano('')
              }}
            >
              <input className="entrada" value={rapidoPlano} maxLength={120} onChange={(e) => setRapidoPlano(e.target.value)} placeholder="Adicionar direto ao plano" aria-label="Adicionar bloco direto ao plano" enterKeyHint="send" />
              <button className="btn btn-primario" disabled={!rapidoPlano.trim()} aria-label="Adicionar ao plano">
                <Plus aria-hidden />
              </button>
            </form>
          </section>


          <section className="pl-captura" aria-label="Capturar">
            <div className="pl-captura-topo">
              <h2>
                Tira da cabeça <small>{livres.length} soltos</small>
              </h2>
              <form
                className="pl-rapido"
                onSubmit={(e) => {
                  e.preventDefault()
                  criar(rapido, false, destino ? [destino] : [])
                  setRapido('')
                }}
              >
                <input
                  className="entrada"
                  value={rapido}
                  maxLength={120}
                  onChange={(e) => setRapido(e.target.value)}
                  placeholder={destino ? `Capturar em ${etiquetas.find((x) => x.id === destino)?.nome ?? ''}` : 'O que você quer capturar?'}
                  aria-label="Capturar um bloco"
                  enterKeyHint="send"
                />
                <button className="btn btn-primario" disabled={!rapido.trim()} aria-label="Criar bloco">
                  <Plus aria-hidden />
                </button>
              </form>
              {pendentesDespejo > 0 && (
                <button className="btn btn-fantasma pl-despejo" onClick={() => setDespejoAberto(true)}>
                  <NotebookPen aria-hidden /> Despejo ({pendentesDespejo})
                </button>
              )}
            </div>
            <div className="pl-filtros" role="group" aria-label="Etiqueta da captura">
              <span className="pl-filtros-rotulo">Vai para:</span>
              <button className="pl-filtro" aria-pressed={destino === null} onClick={() => setDestino(null)}>
                Sem etiqueta
              </button>
              {etiquetas.map((e) => (
                <button key={e.id} className="pl-filtro" aria-pressed={destino === e.id} style={{ ['--cor' as string]: corHex(e.cor) }} onClick={() => setDestino(destino === e.id ? null : e.id)}>
                  <i aria-hidden />
                  {e.nome}
                </button>
              ))}
              <button className="pl-filtro pl-filtro-gerir" onClick={() => setEtAberto(true)}>
                <Tag aria-hidden /> Etiquetas
              </button>
            </div>
          </section>

          <div className="pl-areas" data-devolver={fantasma && plano.some((b) => b.id === fantasma.id) ? true : undefined}>
            {areas.map((a) => {
              const chave = a.id ?? 'sem'
              const fechada = !!fechadas[chave]
              return (
                <section key={chave} className="pl-area" data-fechada={fechada || undefined} style={{ ['--cor' as string]: a.cor ? corHex(a.cor) : '#5b3d99' }} aria-label={`Área ${a.nome}`}>
                  <button className="pl-area-cab" aria-expanded={!fechada} onClick={() => alternarArea(chave)}>
                    <span className="pl-area-ponto" aria-hidden />
                    <b>{a.nome}</b>
                    <small>{a.blocos.length}</small>
                    <ChevronRight className="pl-area-seta" aria-hidden />
                  </button>
                  {!fechada && (
                    <>
                      <div className="pl-livres">{listaArea(a.blocos)}</div>
                      {a.blocos.length === 0 && <p className="pl-vazio">{a.id ? 'Nada aqui. Capture abaixo ou arraste um bloco de volta.' : 'Nada solto. Capture o que está na cabeça.'}</p>}
                      <form
                        className="pl-area-novo"
                        onSubmit={(e) => {
                          e.preventDefault()
                          criar(rapidosArea[chave] ?? '', false, a.id ? [a.id] : [])
                          setRapidosArea((r) => ({ ...r, [chave]: '' }))
                        }}
                      >
                        <input className="entrada" value={rapidosArea[chave] ?? ''} maxLength={120} onChange={(e) => setRapidosArea((r) => ({ ...r, [chave]: e.target.value }))} placeholder={`Adicionar em ${a.nome}`} aria-label={`Adicionar bloco em ${a.nome}`} enterKeyHint="send" />
                        <button className="pl-mini pl-mini-ir" disabled={!(rapidosArea[chave] ?? '').trim()} aria-label={`Adicionar em ${a.nome}`}>
                          <Plus aria-hidden />
                        </button>
                      </form>
                    </>
                  )}
                </section>
              )
            })}
          </div>
        </div>
      )}

      {fantasma &&
        (() => {
          const b = (blocosRef.current ?? []).find((x) => x.id === fantasma.id)
          if (!b) return null
          return (
            <div className="pl-fantasma" style={{ left: fantasma.x - fantasma.dx, top: fantasma.y - fantasma.dy, width: fantasma.w, ['--cor' as string]: corHex(b.cor) }} aria-hidden>
              <b>{b.titulo}</b>
            </div>
          )
        })()}

      {bloco && <Detalhe b={bloco} noPlano={bloco.dia === dia} aoFechar={() => setAberto(null)} atualizar={atualizar} apagar={apagar} paraPlano={paraPlano} devolver={devolver} todas={etiquetas} criarEtiqueta={criarEtiqueta} />}
      {etAberto && <GerenciarEtiquetas etiquetas={etiquetas} aoFechar={() => setEtAberto(false)} criar={criarEtiqueta} atualizar={atualizarEtiqueta} apagar={apagarEtiqueta} />}
      {despejoAberto && <DoDespejo aoFechar={() => setDespejoAberto(false)} aoCriar={doDespejo} />}
    </div>
  )
}
