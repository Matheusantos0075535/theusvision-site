import { CalendarDays, Check, ChevronDown, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useDesfazer } from '../../components/ui/Desfazer'
import { LOGO_BOHA, LOGO_ESTRELAR, LOGO_HOSANA } from '../../hub/carinhas'
import {
  EditorDentro,
  categoriaDe,
  ehSonoInformativo,
  itensDentro,
  useBlocos,
  type Bloco,
  type ItemChecklist,
} from '../../hub/inicio/Hoje'
import { semAcento } from '../../lib/rotaDestino'
import { tocar } from '../../lib/som'
import { supabase } from '../../lib/supabase'
import './trabalho.css'

/**
 * Trabalho (31/12): fonte única dia_blocos. A mesma tarefa aparece na
 * caixinha do cliente em /trabalho e dentro do cliente — adicionar num
 * lugar reflete no outro porque não há cópia: é o mesmo registro, com
 * etiqueta Trabalho + etiqueta do cliente e o nome dele no título.
 * Tarefa sem data (dia=null) entra igual; só fica marcada "sem data".
 */
export type GrupoTrabalho = {
  id: string
  nome: string
  nomeCurto: string
  etiqueta: string
  logo?: string
  inicial: string
  fundo: string
  /** Cor de identidade do cliente (lapidação visual 31/12, igual à dispensa). */
  cor: string
  chaves: string[]
  /** Grupo que aparece mesmo vazio (clientes fixos + Thaís). */
  sempre: boolean
  /** Tem tela própria dentro de /trabalho. */
  detalhe?: string
}

export const GRUPOS_TRABALHO: GrupoTrabalho[] = [
  { id: 'boha', nome: 'Boha Fitness', nomeCurto: 'Boha', etiqueta: 'Boha', logo: LOGO_BOHA, inicial: 'B', fundo: '#111318', cor: '#f5d90a', chaves: ['boha', 'antonio'], sempre: true, detalhe: '/trabalho/boha' },
  { id: 'estrelar', nome: 'Estrelar Perfumaria', nomeCurto: 'Estrelar', etiqueta: 'Estrelar', logo: LOGO_ESTRELAR, inicial: 'E', fundo: '#0d0d0f', cor: '#f472b6', chaves: ['estrelar', 'aline'], sempre: true, detalhe: '/trabalho/estrelar' },
  { id: 'hosana', nome: 'Dra. Hosana Moura', nomeCurto: 'Dra. Hosana', etiqueta: 'Hosana', logo: LOGO_HOSANA, inicial: 'H', fundo: '#191410', cor: '#d9a94f', chaves: ['hosana'], sempre: true, detalhe: '/trabalho/hosana' },
  { id: 'thais', nome: 'Thaís', nomeCurto: 'Thaís', etiqueta: 'Thaís', inicial: 'T', fundo: '#123332', cor: '#2dd4bf', chaves: ['thais'], sempre: true },
  { id: 'johnny', nome: 'Johnny Amaral', nomeCurto: 'Johnny', etiqueta: 'Johnny', inicial: 'J', fundo: '#1d2440', cor: '#60a5fa', chaves: ['johnny'], sempre: false },
  { id: 'otica-ema', nome: 'Ótica Ema', nomeCurto: 'Ótica Ema', etiqueta: 'Ótica Ema', inicial: 'Ó', fundo: '#241735', cor: '#a78bfa', chaves: ['otica ema'], sempre: false },
  { id: 'restaurante-do-boi', nome: 'Restaurante do Boi', nomeCurto: 'Restaurante do Boi', etiqueta: 'Restaurante do Boi', inicial: 'R', fundo: '#2b1a12', cor: '#fb923c', chaves: ['restaurante do boi'], sempre: false },
  { id: 'geral', nome: 'Trabalho geral', nomeCurto: 'Trabalho', etiqueta: 'Trabalho', inicial: '💼', fundo: '#2a1230', cor: '#f87171', chaves: [], sempre: false },
]

export type TarefaTrabalho =
  | { tipo: 'bloco'; chave: string; bloco: Bloco; titulo: string; dia: string | null; hora: string | null; feito: boolean }
  | { tipo: 'dentro'; chave: string; bloco: Bloco; item: ItemChecklist; titulo: string; dia: string | null; hora: string | null; feito: boolean }

const palavras = (s: string) => semAcento(s).split(/[^a-z0-9]+/).filter(Boolean)
const temChave = (texto: string, chave: string) => {
  const t = ` ${palavras(texto).join(' ')} `
  return t.includes(` ${semAcento(chave)} `) || t.includes(` ${semAcento(chave)}s `)
}
const grupoDoTexto = (texto: string) =>
  GRUPOS_TRABALHO.find((g) => g.chaves.some((c) => temChave(texto, c))) ?? null

/** Etiqueta manda, título confirma — igual ao resto do Hub. */
export function grupoDaTarefa(titulo: string, nomesEtiquetas: string[] = []): GrupoTrabalho | null {
  for (const nome of nomesEtiquetas) {
    const achado = grupoDoTexto(nome)
    if (achado) return achado
  }
  const doTitulo = grupoDoTexto(titulo)
  if (doTitulo) return doTitulo
  const etiquetadoTrabalho = nomesEtiquetas.some((n) => ['trabalho', 'cliente', 'clientes'].includes(semAcento(n)))
  if (etiquetadoTrabalho || categoriaDe(titulo, nomesEtiquetas).chave === 'trabalho') {
    return GRUPOS_TRABALHO[GRUPOS_TRABALHO.length - 1]
  }
  return null
}

/** Bloco-container de trabalho (manhã/tarde) não é tarefa: o que ele
 *  tem dentro é que entra, categorizado item a item. */
const ehBlocoContainer = (b: Bloco) =>
  !!b.hora && /^(trabalho\b|clientes\b|hosana \+ estrelar\b|boha .*· 6h\b)/i.test(b.titulo.trim())

export function agruparTrabalho(
  blocos: Bloco[],
  etiquetas: { id: string; nome: string }[],
): Map<string, TarefaTrabalho[]> {
  const nomesDe = (b: Bloco) =>
    b.etiquetas.map((id) => etiquetas.find((e) => e.id === id)?.nome).filter(Boolean) as string[]
  const mapa = new Map<string, TarefaTrabalho[]>(GRUPOS_TRABALHO.map((g) => [g.id, []]))
  const por = (grupo: GrupoTrabalho, tarefa: TarefaTrabalho) => mapa.get(grupo.id)!.push(tarefa)

  for (const b of blocos) {
    if (ehSonoInformativo(b.titulo)) continue
    const nomes = nomesDe(b)
    if (nomes.some((n) => ['despensa', 'dieta'].includes(semAcento(n)))) continue
    const grupo = grupoDaTarefa(b.titulo, nomes)
    const container = ehBlocoContainer(b)
    if (grupo && !container) {
      por(grupo, { tipo: 'bloco', chave: `bloco-${b.id}`, bloco: b, titulo: b.titulo, dia: b.dia, hora: b.hora, feito: b.feito })
      continue
    }
    // Dentro do bloco: item de checklist de container de trabalho (ou
    // item que cita cliente/trabalho) vira tarefa categorizada aqui.
    // Item dentro de tarefa de cliente já aparece no editor dela.
    if (container || !grupo) {
      for (const item of itensDentro(b)) {
        const grupoItem = grupoDaTarefa(item.texto, container ? ['Trabalho'] : [])
        if (!grupoItem) continue
        por(grupoItem, {
          tipo: 'dentro', chave: `dentro-${b.id}-${item.id}`, bloco: b, item,
          titulo: item.texto, dia: b.dia, hora: b.hora, feito: item.feito,
        })
      }
    }
  }
  return mapa
}

const ordemPendente = (hoje: string) => (a: TarefaTrabalho, b: TarefaTrabalho) => {
  const faixa = (t: TarefaTrabalho) => (!t.dia ? 2 : t.dia < hoje ? 0 : t.dia === hoje ? 1 : 3)
  return faixa(a) - faixa(b)
    || (a.dia ?? '9999').localeCompare(b.dia ?? '9999')
    || (a.hora ?? '99:99').localeCompare(b.hora ?? '99:99')
    || a.bloco.ordem - b.bloco.ordem
    || a.titulo.localeCompare(b.titulo)
}

export type DadosTrabalho = ReturnType<typeof useBlocos>

function rotuloQuando(t: TarefaTrabalho, hoje: string): string {
  if (!t.dia) return t.hora ? `sem data · ${t.hora.slice(0, 5)}` : 'sem data'
  const data = `${t.dia.slice(8)}/${t.dia.slice(5, 7)}`
  const quando = t.dia === hoje ? `hoje ${data}` : t.dia < hoje ? `atrasada · ${data}` : data
  return t.hora ? `${quando} · ${t.hora.slice(0, 5)}` : `${quando} · sem hora`
}

/** Emoji do tipo de tarefa — reconhecível de relance, igual ao prato da Dieta. */
function emojiTarefa(titulo: string): string {
  const t = semAcento(titulo)
  if (/grava|filma|coletiva|bastidor/.test(t)) return '🎥'
  if (/campanha|anuncio|trafego|impulsion/.test(t)) return '📣'
  if (/post|publica|agend|subir|repost/.test(t)) return '📲'
  if (/story|stories/.test(t)) return '📱'
  if (/carrossel|arte|design|criativo|banner|flyer/.test(t)) return '🎨'
  if (/edit|corte|monta/.test(t)) return '✂️'
  if (/roteiro|legenda|texto|bio|copy/.test(t)) return '✍️'
  if (/reuniao|alinhamento|conversa|ligar|chamar/.test(t)) return '🤝'
  if (/confer|revis|checa|verifica|olhar/.test(t)) return '🔎'
  if (/calendario|grade|planeja|pauta|mapa/.test(t)) return '🗓️'
  if (/paga|receb|pix|fatura|orcamento|preco|valor/.test(t)) return '💰'
  if (/site|sistema|pagina|hub/.test(t)) return '🌐'
  if (/video|reel|meme/.test(t)) return '🎬'
  return '💼'
}

function estadoData(t: TarefaTrabalho, hoje: string): string {
  if (t.feito) return 'feito'
  if (!t.dia) return 'sem-data'
  if (t.dia < hoje) return 'atrasada'
  if (t.dia === hoje) return 'hoje'
  return 'futura'
}

function LinhaTarefa({ tarefa, dados }: { tarefa: TarefaTrabalho; dados: DadosTrabalho }) {
  const { hoje, marcar, mover, mudarHora, remover, restaurar, inserirSubtarefa, marcarSubtarefa, removerSubtarefa, salvarObservacao, mudarTitulo } = dados
  const { mostrar, elemento } = useDesfazer()
  const [aberta, setAberta] = useState(false)
  const alternar = async () => {
    tocar(tarefa.feito ? 'desmarcar' : 'marcar')
    const ok = tarefa.tipo === 'bloco'
      ? await marcar(tarefa.bloco.id, !tarefa.feito)
      : await marcarSubtarefa(tarefa.bloco.id, tarefa.item.id, !tarefa.feito)
    if (ok) {
      mostrar(tarefa.feito ? `Reaberto: ${tarefa.titulo}` : `Feito: ${tarefa.titulo}`, () => {
        if (tarefa.tipo === 'bloco') void marcar(tarefa.bloco.id, tarefa.feito)
        else void marcarSubtarefa(tarefa.bloco.id, tarefa.item.id, tarefa.feito)
      })
    }
  }
  const removerTarefa = async () => {
    tocar('desmarcar')
    if (tarefa.tipo === 'bloco') {
      const copia = tarefa.bloco
      if (await remover(copia.id)) mostrar(`Removido: ${tarefa.titulo}`, () => void restaurar(copia))
    } else {
      const item = tarefa.item
      if (await removerSubtarefa(tarefa.bloco.id, item.id)) {
        mostrar(`Removido: ${tarefa.titulo}`, () => void inserirSubtarefa(tarefa.bloco.id, item))
      }
    }
  }
  return (
    <li className="trabalho-tarefa" data-feito={tarefa.feito || undefined} data-sem-data={!tarefa.dia || undefined}>
      <div className="trabalho-tarefa-linha">
        <button
          data-sem-som type="button" className="trabalho-check" aria-pressed={tarefa.feito}
          aria-label={tarefa.feito ? `Reabrir: ${tarefa.titulo}` : `Marcar feito: ${tarefa.titulo}`}
          onClick={() => void alternar()}
        >
          {tarefa.feito ? <Check aria-hidden size={16} /> : null}
        </button>
        <span className="trabalho-emoji" aria-hidden>{emojiTarefa(tarefa.titulo)}</span>
        <button
          data-sem-som type="button" className="trabalho-tarefa-texto" aria-expanded={aberta}
          onClick={() => setAberta((v) => !v)}
        >
          <b>{tarefa.titulo}</b>
          <small>
            <span className="trabalho-chip-data" data-estado={estadoData(tarefa, hoje)}>{rotuloQuando(tarefa, hoje)}</span>
            {tarefa.tipo === 'dentro' ? ` · dentro de “${tarefa.bloco.titulo}”` : ''}
            {tarefa.tipo === 'bloco' && itensDentro(tarefa.bloco).length > 0
              ? ` · ${itensDentro(tarefa.bloco).filter((i) => i.feito).length}/${itensDentro(tarefa.bloco).length} dentro`
              : ''}
          </small>
        </button>
        <ChevronDown aria-hidden size={18} className="trabalho-tarefa-seta" data-aberta={aberta || undefined} />
      </div>
      {aberta && (
        <div className="trabalho-tarefa-editor">
          {tarefa.tipo === 'bloco' ? (
            <>
              <div className="trabalho-quando">
                <label>
                  <span>Data</span>
                  <input
                    type="date" value={tarefa.dia ?? ''} aria-label={`Data de: ${tarefa.titulo}`}
                    onChange={(e) => void mover(tarefa.bloco.id, e.target.value || null)}
                  />
                </label>
                <label>
                  <span>Hora</span>
                  <input
                    type="time" value={tarefa.hora ? tarefa.hora.slice(0, 5) : ''} aria-label={`Hora de: ${tarefa.titulo}`}
                    onChange={(e) => void mudarHora(tarefa.bloco.id, e.target.value || null)}
                  />
                </label>
                {tarefa.dia && (
                  <button data-sem-som type="button" className="trabalho-sem-data" onClick={() => void mover(tarefa.bloco.id, null)}>
                    Tirar data
                  </button>
                )}
              </div>
              <EditorDentro
                b={tarefa.bloco}
                inserirSubtarefa={inserirSubtarefa}
                marcarSubtarefa={marcarSubtarefa}
                removerSubtarefa={removerSubtarefa}
                salvarObservacao={salvarObservacao}
                mostrar={mostrar}
                mudarTitulo={mudarTitulo}
              />
            </>
          ) : (
            <p className="trabalho-dentro-nota">
              Mora dentro de “{tarefa.bloco.titulo}”{tarefa.dia ? ` (${tarefa.dia.slice(8)}/${tarefa.dia.slice(5, 7)})` : ' (sem data)'} — marcar aqui marca lá.
            </p>
          )}
          <button data-sem-som type="button" className="trabalho-remover" onClick={() => void removerTarefa()}>
            <Trash2 aria-hidden size={16} /> Remover tarefa
          </button>
        </div>
      )}
      {elemento}
    </li>
  )
}

function FormAdicionar({ grupo, dados }: { grupo: GrupoTrabalho; dados: DadosTrabalho }) {
  const { etiquetas, adicionar, remover, recarregar } = dados
  const { mostrar, elemento } = useDesfazer()
  const [texto, setTexto] = useState('')
  const [dia, setDia] = useState('')
  const [hora, setHora] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  const idEtiqueta = async (nome: string): Promise<string | null> => {
    const achada = etiquetas.find((e) => semAcento(e.nome) === semAcento(nome))
    if (achada) return achada.id
    const id = crypto.randomUUID()
    const r = await supabase.from('dia_etiquetas').insert({ id, nome })
    return r.error ? null : id
  }

  const adicionarTarefa = async () => {
    const bruto = texto.trim()
    if (!bruto || salvando) return
    setSalvando(true)
    setErro('')
    const titulo = grupo.id === 'geral' || grupo.chaves.some((c) => temChave(bruto, c))
      ? bruto
      : `${grupo.nomeCurto} — ${bruto}`
    const ids = (await Promise.all([idEtiqueta('Trabalho'), idEtiqueta(grupo.etiqueta)]))
      .filter(Boolean) as string[]
    const id = await adicionar(titulo, dia || null, hora || null, [...new Set(ids)])
    setSalvando(false)
    if (!id) {
      tocar('erro')
      setErro('Não consegui salvar agora. Tenta de novo.')
      return
    }
    tocar('marcar')
    setTexto('')
    setDia('')
    setHora('')
    void recarregar()
    mostrar(`Adicionado em ${grupo.nome}: ${titulo}`, () => void remover(id).then(() => recarregar()))
  }

  return (
    <form
      className="trabalho-add"
      onSubmit={(e) => { e.preventDefault(); void adicionarTarefa() }}
    >
      <input
        className="trabalho-add-texto" value={texto} maxLength={160}
        onChange={(e) => setTexto(e.target.value)}
        placeholder={grupo.id === 'geral' ? 'Nova tarefa de trabalho…' : `Nova tarefa · ${grupo.nomeCurto}…`}
        aria-label={`Nova tarefa de ${grupo.nome}`} enterKeyHint="done"
      />
      <div className="trabalho-add-quando">
        <label>
          <span><CalendarDays aria-hidden size={14} /> Data</span>
          <input type="date" value={dia} onChange={(e) => setDia(e.target.value)} aria-label="Data da tarefa nova (opcional)" />
        </label>
        <label>
          <span>Hora</span>
          <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} aria-label="Hora da tarefa nova (opcional)" />
        </label>
        <button type="submit" disabled={!texto.trim() || salvando}>
          <Plus aria-hidden size={16} /> {salvando ? 'Salvando…' : 'Adicionar'}
        </button>
      </div>
      <small>Sem data é válido: entra como “sem data” na caixinha do cliente.</small>
      {erro && <p role="alert">{erro}</p>}
      {elemento}
    </form>
  )
}

/** Pendentes primeiro (atrasadas, hoje, sem data, futuras), feitas
 *  recolhidas no fim e formulário de adicionar do próprio cliente. */
export function PainelTarefasCliente({ grupo, tarefas, dados }: {
  grupo: GrupoTrabalho
  tarefas: TarefaTrabalho[]
  dados: DadosTrabalho
}) {
  const pendentes = tarefas.filter((t) => !t.feito).sort(ordemPendente(dados.hoje))
  const feitas = tarefas.filter((t) => t.feito)
    .sort((a, b) => (b.dia ?? '').localeCompare(a.dia ?? '') || a.titulo.localeCompare(b.titulo))
  return (
    <div className="trabalho-painel" style={{ ['--cor-cliente' as string]: grupo.cor }}>
      {pendentes.length === 0 ? (
        <p className="trabalho-vazio">🌿 Nada pendente aqui — tudo em dia.</p>
      ) : (
        <ul className="trabalho-lista">
          {pendentes.map((t) => <LinhaTarefa key={t.chave} tarefa={t} dados={dados} />)}
        </ul>
      )}
      <FormAdicionar grupo={grupo} dados={dados} />
      {feitas.length > 0 && (
        <details className="trabalho-feitas">
          <summary>{feitas.length} feita{feitas.length > 1 ? 's' : ''}</summary>
          <ul className="trabalho-lista">
            {feitas.map((t) => <LinhaTarefa key={t.chave} tarefa={t} dados={dados} />)}
          </ul>
        </details>
      )}
    </div>
  )
}

/** Dentro do cliente: mesmas tarefas da caixinha de fora, mesma fonte. */
export function TarefasDoCliente({ clienteId }: { clienteId: string }) {
  const dados = useBlocos()
  const grupo = GRUPOS_TRABALHO.find((g) => g.id === clienteId) ?? GRUPOS_TRABALHO[GRUPOS_TRABALHO.length - 1]
  const tarefas = useMemo(
    () => (dados.blocos ? agruparTrabalho(dados.blocos, dados.etiquetas).get(grupo.id) ?? [] : []),
    [dados.blocos, dados.etiquetas, grupo.id],
  )
  if (dados.erro) {
    return (
      <div className="trabalho-estado" role="alert">
        <p>Não consegui carregar as tarefas agora.</p>
        <button type="button" onClick={() => void dados.recarregar()}>Tentar de novo</button>
      </div>
    )
  }
  if (dados.blocos === null) return <p className="trabalho-vazio">Carregando tarefas…</p>
  return <PainelTarefasCliente grupo={grupo} tarefas={tarefas} dados={dados} />
}
