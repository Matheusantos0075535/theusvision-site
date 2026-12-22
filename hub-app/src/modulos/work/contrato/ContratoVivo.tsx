import { Check, Clapperboard, FileText, Lightbulb, ListChecks, Megaphone, Plus, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Secao } from '../../../components/compartilhado/ShellModulo'
import { hojeBrasiliaIso } from '../../../lib/tempo'
import { COLABORADORES, COLABORADORES_TODAS, COR_ARTE, COR_BONUS, CORES_UNIDADES, ETIQUETAS, IDENTIDADE_BOHA, MESES, UNIDADES, normalizarMes, useContratoBoha, type MesContrato, type Pessoa, type VideoContrato } from './dados'
import { SeloSincronizacao } from './remoto'
import './contrato.css'

type Aba = 'contrato' | 'conteudo' | 'ideias' | 'trafego' | 'tarefas'

const ABAS: { id: Aba; rotulo: string; icone: typeof FileText }[] = [
  { id: 'contrato', rotulo: 'Contrato', icone: FileText },
  { id: 'conteudo', rotulo: 'Conteúdo', icone: Clapperboard },
  { id: 'ideias', rotulo: 'Ideias', icone: Lightbulb },
  { id: 'trafego', rotulo: 'Tráfego', icone: Megaphone },
  { id: 'tarefas', rotulo: 'Tarefas mensais', icone: ListChecks },
]

/** Logo oficial do cliente sobre o fundo da marca; se a imagem falhar, some e o nome ao lado segura. */
export function LogoCliente({ className = '' }: { className?: string }) {
  const [falhou, setFalhou] = useState(false)
  if (falhou) return null
  return (
    <span className={`cv-logo ${className}`} style={{ background: IDENTIDADE_BOHA.fundo }} aria-hidden>
      <img src={IDENTIDADE_BOHA.logo} alt="" onError={() => setFalhou(true)} />
    </span>
  )
}

function mesInicial() {
  const atual = hojeBrasiliaIso().slice(0, 7)
  return MESES.some((m) => m.chave === atual) ? atual : '2026-12'
}

function AbaContrato() {
  return (
    <div className="cv-pilha">
      <div className="pt-card cv-texto">
        <p className="cv-frase">
          Recebo <b>R$ 1.500/mês</b> e faço isso. Recebo pouco, mas pelo pouco que recebo eu faço conteúdo muito bom e campanha muito boa — já que o escopo é esse, é
          isso.
        </p>
        <h3>Dentro do escopo</h3>
        <ul>
          <li>1 vídeo por unidade por semana — Santa Tereza, Casa Branca e Macedônia — alternando vídeo sério e meme, com espaço para vídeo bem elaborado.</li>
          <li>Gestão de tráfego: deixar as campanhas das três unidades rodando.</li>
          <li>1 reunião mensal para alinhar as campanhas.</li>
          <li>Site: cuidado de laboratório, sem obrigação de mexer toda hora.</li>
          <li>Bônus por decisão minha, com limite de 2 por mês.</li>
          <li>Artes de cortesia, com limite de 4 por mês.</li>
        </ul>
        <h3>Fora do escopo</h3>
        <ul>
          <li>Chat Fusion / agente Ana — já configurado e vendendo; mexer de novo só com pagamento extra.</li>
          <li>Treinar ou supervisionar funcionário da Boha.</li>
        </ul>
        <p className="cv-guarda">
          <b>Pedido novo?</b> Tá dentro do escopo ou é extra? Se é extra, preço e prazo antes de fazer. Sem novo “implementa aí que a gente vê”.
        </p>
      </div>
    </div>
  )
}


const iniciaisDe = (nome: string) =>
  nome
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase())
    .join('') || '?'

/**
 * "Com quem gravar": colaboradores reais da unidade + os de todas as unidades,
 * com nome e função. Dá para adicionar parceiro novo, que fica salvo na lista.
 */
function SeletorPessoa({
  unidade,
  valor,
  aoMudar,
  extras,
  aoAdicionarExtra,
}: {
  /** Índice da unidade do item; null = bônus/ideia geral, mostra todas. */
  unidade: number | null
  valor: string
  aoMudar: (nome: string) => void
  extras: Record<string, string[]>
  aoAdicionarExtra: (unidade: string, nome: string) => void
}) {
  const [adicionando, setAdicionando] = useState(false)
  const [novoNome, setNovoNome] = useState('')
  const chaveExtra = unidade === null ? 'Todas' : UNIDADES[unidade]
  const grupos: { rotulo: string; pessoas: Pessoa[] }[] = [
    ...(unidade === null
      ? UNIDADES.map((nome, ui) => ({ rotulo: nome, pessoas: COLABORADORES[ui] }))
      : [{ rotulo: UNIDADES[unidade], pessoas: COLABORADORES[unidade] }]),
    { rotulo: 'Todas as unidades', pessoas: COLABORADORES_TODAS },
  ]
  const extrasVisiveis = [...new Set([...(extras[chaveExtra] ?? []), ...(extras['Todas'] ?? [])])]
  const conhecidos = new Set([...grupos.flatMap((g) => g.pessoas.map((pessoa) => pessoa.nome)), ...extrasVisiveis])
  const cor = unidade === null ? '#5a3d93' : CORES_UNIDADES[unidade]
  return (
    <span className="cv-seletor-pessoa">
      <span className="cv-avatar" style={{ background: valor ? cor : '#d9cdef' }} aria-hidden>
        {valor ? iniciaisDe(valor) : '?'}
      </span>
      <select
        className="entrada"
        value={valor}
        aria-label="Gravar com quem"
        onChange={(e) => {
          if (e.target.value === '__nova__') setAdicionando(true)
          else aoMudar(e.target.value)
        }}
      >
        <option value="">Escolher pessoa…</option>
        {valor && !conhecidos.has(valor) && <option value={valor}>{valor} (já estava marcado)</option>}
        {grupos.map((grupo) => (
          <optgroup key={grupo.rotulo} label={grupo.rotulo}>
            {grupo.pessoas.map((pessoa) => (
              <option key={`${grupo.rotulo}-${pessoa.nome}`} value={pessoa.nome}>
                {pessoa.nome}
                {pessoa.funcao ? ` — ${pessoa.funcao}` : ''}
              </option>
            ))}
          </optgroup>
        ))}
        {extrasVisiveis.length > 0 && (
          <optgroup label="Parceiros adicionados">
            {extrasVisiveis.map((nome) => (
              <option key={nome} value={nome}>
                {nome} — parceiro
              </option>
            ))}
          </optgroup>
        )}
        <option value="__nova__">+ Adicionar pessoa / parceiro…</option>
      </select>
      {adicionando && (
        <span className="cv-nova-pessoa">
          <input
            className="entrada"
            value={novoNome}
            onChange={(e) => setNovoNome(e.target.value)}
            placeholder="Nome do parceiro"
            aria-label="Nome da pessoa nova"
            autoFocus
          />
          <button
            type="button"
            className="btn btn-primario"
            disabled={!novoNome.trim()}
            onClick={() => {
              const nome = novoNome.trim()
              aoAdicionarExtra(chaveExtra, nome)
              aoMudar(nome)
              setNovoNome('')
              setAdicionando(false)
            }}
          >
            Adicionar
          </button>
          <button type="button" className="btn btn-fantasma" onClick={() => setAdicionando(false)}>
            Cancelar
          </button>
        </span>
      )}
    </span>
  )
}

type ItemRef = { tipo: 'video' | 'bonus' | 'arte'; indice: number }

const itemDe = (mes: MesContrato, ref: ItemRef): VideoContrato =>
  ref.tipo === 'video' ? mes.videos[ref.indice] : ref.tipo === 'bonus' ? mes.bonusItens[ref.indice] : mes.artesItens[ref.indice]

const rotuloItem = (ref: ItemRef) =>
  ref.tipo === 'video' ? ETIQUETAS[Math.floor(ref.indice / 4)] : ref.tipo === 'bonus' ? 'Bônus' : 'Arte'

const tituloItem = (ref: ItemRef) =>
  ref.tipo === 'video'
    ? `Vídeo ${UNIDADES[Math.floor(ref.indice / 4)]}`
    : ref.tipo === 'bonus'
      ? `Bônus ${ref.indice + 1} de 2`
      : `Arte de cortesia ${ref.indice + 1} de 4`

const corItem = (ref: ItemRef) =>
  ref.tipo === 'video' ? CORES_UNIDADES[Math.floor(ref.indice / 4)] : ref.tipo === 'bonus' ? COR_BONUS : COR_ARTE

const todosItens = (): ItemRef[] => [
  ...Array.from({ length: 12 }, (_, indice) => ({ tipo: 'video' as const, indice })),
  ...Array.from({ length: 2 }, (_, indice) => ({ tipo: 'bonus' as const, indice })),
  ...Array.from({ length: 4 }, (_, indice) => ({ tipo: 'arte' as const, indice })),
]

function AbaConteudo({
  chave,
  mes,
  atualizar,
  extras,
  aoAdicionarExtra,
}: {
  chave: string
  mes: MesContrato
  atualizar: (mudar: (m: MesContrato) => MesContrato) => void
  extras: Record<string, string[]>
  aoAdicionarExtra: (unidade: string, nome: string) => void
}) {
  const info = MESES.find((m) => m.chave === chave) ?? MESES[0]
  const hoje = hojeBrasiliaIso()
  const [diaSel, setDiaSel] = useState(() => (hoje.startsWith(chave) ? hoje : `${chave}-01`))
  const [itemSel, setItemSel] = useState<ItemRef | null>(null)
  /** Visão separada: null = todas as unidades; número = só aquela unidade. */
  const [filtroUnidade, setFiltroUnidade] = useState<number | null>(null)
  const [aviso, setAviso] = useState('')
  const editorRef = useRef<HTMLDivElement>(null)

  // Ao trocar de mês, o dia selecionado acompanha.
  const [chaveAnterior, setChaveAnterior] = useState(chave)
  if (chave !== chaveAnterior) {
    setChaveAnterior(chave)
    setDiaSel(hoje.startsWith(chave) ? hoje : `${chave}-01`)
    setItemSel(null)
    setAviso('')
  }

  const mudarItem = (ref: ItemRef, campos: Partial<VideoContrato>) =>
    atualizar((m) => {
      const aplicar = (lista: VideoContrato[]) => lista.map((v, i) => (i === ref.indice ? { ...v, ...campos } : v))
      if (ref.tipo === 'video') return { ...m, videos: aplicar(m.videos) }
      const bonusItens = ref.tipo === 'bonus' ? aplicar(m.bonusItens) : m.bonusItens
      const artesItens = ref.tipo === 'arte' ? aplicar(m.artesItens) : m.artesItens
      const usados = (itens: VideoContrato[]) => itens.filter((v) => v.feito || v.data || v.ideia).length
      return { ...m, bonusItens, artesItens, bonus: usados(bonusItens), artes: usados(artesItens) }
    })

  /** Próximo slot livre do tipo/unidade: reaproveita planejado sem dia antes de abrir um novo. */
  const slotLivre = (candidatos: ItemRef[]): ItemRef | null => {
    const livres = candidatos.filter((ref) => {
      const v = itemDe(mes, ref)
      return !v.data && !v.feito
    })
    return livres.find((ref) => itemDe(mes, ref).ideia) ?? livres[0] ?? null
  }

  const adicionar = (rotulo: string, candidatos: ItemRef[]) => {
    const ref = slotLivre(candidatos)
    if (!ref) {
      setAviso(`Limite do mês atingido para ${rotulo}. Para colocar mais, é extra — ou tira um já marcado.`)
      return
    }
    setAviso('')
    mudarItem(ref, { data: diaSel })
    setItemSel(ref)
  }

  const abrirItem = (ref: ItemRef) => {
    const v = itemDe(mes, ref)
    if (!v.data) {
      setItemSel(null)
      setAviso(
        v.feito
          ? `${tituloItem(ref)} já foi usado neste mês.`
          : `${tituloItem(ref)} ainda está livre. Escolhe o dia no calendário e usa o botão de adicionar.`,
      )
      requestAnimationFrame(() => editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
      return
    }
    setDiaSel(v.data)
    setItemSel(ref)
    setAviso('')
    requestAnimationFrame(() => editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const noFiltro = (ref: ItemRef) => filtroUnidade === null || (ref.tipo === 'video' && Math.floor(ref.indice / 4) === filtroUnidade)
  const itensDoDiaTodos = todosItens().filter((ref) => itemDe(mes, ref).data === diaSel)
  const itensDoDia = itensDoDiaTodos.filter(noFiltro)
  const ocultosNoDia = itensDoDiaTodos.length - itensDoDia.length
  const item = itemSel ? itemDe(mes, itemSel) : null
  const videosDoFiltro = filtroUnidade === null ? mes.videos : mes.videos.slice(filtroUnidade * 4, filtroUnidade * 4 + 4)
  const postados = videosDoFiltro.filter((v) => v.feito).length
  const totalVideos = videosDoFiltro.length
  const diaNumero = Number(diaSel.slice(8, 10))
  const primeiroDiaSemana = new Date(info.ano, info.mes, 1).getDay()
  const totalDias = new Date(info.ano, info.mes + 1, 0).getDate()


  // Resumo de rotina: o que fazer agora, só a partir do que está marcado.
  const agendados = todosItens()
    .filter(noFiltro)
    .map((ref) => ({ ref, v: itemDe(mes, ref) }))
    .filter((x) => x.v.data && !x.v.feito)
    .sort((a, b) => a.v.data.localeCompare(b.v.data))
  const proximo = agendados.find((x) => x.v.data >= hoje)
  const emDias = (iso: string) => Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${hoje}T12:00:00Z`)) / 86400000)
  const daSemana = agendados.filter((x) => emDias(x.v.data) >= 0 && emDias(x.v.data) <= 6)
  const pendencias: { ref: ItemRef; texto: string }[] = []
  for (const { ref, v } of agendados) {
    const d = emDias(v.data)
    if (d < 0) pendencias.push({ ref, texto: `${rotuloItem(ref)} de ${v.data.slice(8, 10)}/${v.data.slice(5, 7)} passou e não foi postado` })
    else if (d <= 1 && ref.tipo !== 'arte' && !v.mensagemEnviada)
      pendencias.push({ ref, texto: `${rotuloItem(ref)} ${d === 0 ? 'hoje' : 'amanhã'} e a mensagem ainda não foi enviada` })
    else if (d === 0) pendencias.push({ ref, texto: `${rotuloItem(ref)} é hoje e ainda não foi postado` })
  }
  const rotuloDia = (iso: string) => {
    const d = emDias(iso)
    if (d === 0) return 'hoje'
    if (d === 1) return 'amanhã'
    return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
  }

  const bolinha = (ref: ItemRef, numero: number) => {
    const v = itemDe(mes, ref)
    const estado = v.feito ? 'postado' : v.data ? `agendado para ${v.data.slice(8, 10)}/${v.data.slice(5, 7)}` : 'livre'
    return (
      <button
        key={`${ref.tipo}-${ref.indice}`}
        type="button"
        className="cv-bolinha cv-bolinha-item"
        style={{ ['--cor-item' as string]: corItem(ref) }}
        data-feito={v.feito || undefined}
        data-agendado={(!v.feito && Boolean(v.data)) || undefined}
        aria-label={`${tituloItem(ref)}, ${estado}`}
        onClick={() => abrirItem(ref)}
      >
        {v.feito ? <Check aria-hidden /> : numero}
      </button>
    )
  }

  return (
    <div className="cv-pilha">
      <div className="cv-filtro" role="group" aria-label="Visão por unidade">
        <button
          type="button"
          className="cv-filtro-chip"
          data-ativo={filtroUnidade === null || undefined}
          aria-pressed={filtroUnidade === null}
          onClick={() => {
            setFiltroUnidade(null)
            setAviso('')
          }}
        >
          Todas
        </button>
        {UNIDADES.map((unidade, ui) => (
          <button
            key={unidade}
            type="button"
            className="cv-filtro-chip"
            style={{ ['--cor-item' as string]: CORES_UNIDADES[ui] }}
            data-ativo={filtroUnidade === ui || undefined}
            aria-pressed={filtroUnidade === ui}
            onClick={() => {
              setFiltroUnidade(ui)
              setItemSel((atual) => (atual && atual.tipo === 'video' && Math.floor(atual.indice / 4) === ui ? atual : null))
              setAviso('')
            }}
          >
            <i style={{ background: CORES_UNIDADES[ui] }} aria-hidden /> {ETIQUETAS[ui]}
          </button>
        ))}
      </div>

      <div className="pt-card cv-resumo">
        <b>O que eu tenho que fazer{filtroUnidade !== null ? ` · ${UNIDADES[filtroUnidade]}` : ''}</b>
        {agendados.length === 0 ? (
          <p className="cv-apoio">
            {filtroUnidade !== null
              ? `Nada agendado para ${UNIDADES[filtroUnidade]} neste mês ainda. Toca num dia do calendário abaixo e marca o vídeo dela.`
              : 'Nada agendado neste mês ainda. Toca num dia do calendário abaixo e monta a semana: vídeo de cada unidade, com quem gravar e mensagem enviada.'}
          </p>
        ) : (
          <>
            {proximo && (
              <button type="button" className="cv-resumo-proximo" onClick={() => abrirItem(proximo.ref)}>
                <span className="cv-etiqueta" style={{ background: corItem(proximo.ref) }}>
                  {rotuloItem(proximo.ref)}
                </span>
                <span>
                  <b>
                    Próximo: {rotuloDia(proximo.v.data)} · {tituloItem(proximo.ref)}
                  </b>
                  <small>
                    {proximo.v.ideia || 'sem ideia escrita ainda'}
                    {proximo.v.comQuem ? ` · com ${proximo.v.comQuem}` : ''}
                  </small>
                </span>
              </button>
            )}
            <p className="cv-apoio">
              {daSemana.length === 0
                ? 'Nada agendado para os próximos 7 dias.'
                : `Próximos 7 dias: ${daSemana.length} ${daSemana.length === 1 ? 'item' : 'itens'} — ${daSemana
                    .map((x) => `${rotuloItem(x.ref)} ${rotuloDia(x.v.data)}`)
                    .join(' · ')}`}
            </p>
            {pendencias.length > 0 && (
              <ul className="cv-resumo-pendencias">
                {pendencias.slice(0, 4).map((p, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => abrirItem(p.ref)}>
                      {p.texto}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      <div className="pt-card">
        <div className="cv-progresso-topo">
          <b>Calendário editorial</b>
          <span>
            {postados}/{totalVideos} vídeos postados{filtroUnidade !== null ? ` · ${ETIQUETAS[filtroUnidade]}` : ''}
          </span>
        </div>
        <div className="cv-legenda" aria-label="Cores das unidades">
          {UNIDADES.map((unidade, ui) => (
            <span key={unidade} data-esmaecido={(filtroUnidade !== null && filtroUnidade !== ui) || undefined}>
              <i style={{ background: CORES_UNIDADES[ui] }} aria-hidden /> {unidade}
            </span>
          ))}
          <span data-esmaecido={filtroUnidade !== null || undefined}>
            <i style={{ background: COR_BONUS }} aria-hidden /> Bônus
          </span>
          <span data-esmaecido={filtroUnidade !== null || undefined}>
            <i style={{ background: COR_ARTE }} aria-hidden /> Arte
          </span>
        </div>

        <div className="cv-calendario" role="grid" aria-label={`Calendário de ${info.rotulo}`}>
          {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => (
            <span key={i} className="cv-cal-cabeca" aria-hidden>
              {d}
            </span>
          ))}
          {Array.from({ length: primeiroDiaSemana }, (_, i) => (
            <span key={`vazio-${i}`} />
          ))}
          {Array.from({ length: totalDias }, (_, i) => i + 1).map((dia) => {
            const iso = `${info.ano}-${String(info.mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
            const marcados = todosItens().filter((ref) => noFiltro(ref) && itemDe(mes, ref).data === iso)
            return (
              <button
                key={iso}
                type="button"
                className="cv-cal-dia"
                data-hoje={iso === hoje || undefined}
                data-selecionado={iso === diaSel || undefined}
                aria-pressed={iso === diaSel}
                aria-label={`${dia} de ${info.rotulo}${marcados.length ? `: ${marcados.map(rotuloItem).join(', ')}` : ', nada marcado'}`}
                onClick={() => {
                  setDiaSel(iso)
                  setItemSel(null)
                  setAviso('')
                }}
              >
                <span className="cv-cal-numero">{dia}</span>
                {marcados.map((ref) => (
                  <span
                    key={`${ref.tipo}-${ref.indice}`}
                    className="cv-etiqueta"
                    style={{ background: corItem(ref) }}
                    data-feito={itemDe(mes, ref).feito || undefined}
                  >
                    {rotuloItem(ref)}
                    {itemDe(mes, ref).feito ? ' ✓' : ''}
                  </span>
                ))}
              </button>
            )
          })}
        </div>
        <p className="cv-apoio">Toca num dia para montar o que acontece nele. ✓ = já postado.</p>
      </div>

      <div className="pt-card cv-editor-dia" ref={editorRef}>
        <b>
          Dia {diaNumero} de {info.rotulo.split(' ')[0].toLowerCase()}
        </b>
        {ocultosNoDia > 0 && (
          <p className="cv-apoio">
            Visão só de {UNIDADES[filtroUnidade ?? 0]}: {ocultosNoDia} {ocultosNoDia === 1 ? 'item deste dia fica' : 'itens deste dia ficam'} na visão Todas.
          </p>
        )}
        {itensDoDia.length === 0 ? (
          <p className="cv-apoio">
            {filtroUnidade !== null
              ? `Nada de ${UNIDADES[filtroUnidade]} neste dia ainda. Adiciona abaixo o vídeo dela.`
              : 'Nada marcado neste dia ainda. Adiciona abaixo o que vai gravar ou postar.'}
          </p>
        ) : (
          <ul className="cv-itens-dia">
            {itensDoDia.map((ref) => {
              const v = itemDe(mes, ref)
              const ativo = itemSel?.tipo === ref.tipo && itemSel?.indice === ref.indice
              return (
                <li key={`${ref.tipo}-${ref.indice}`}>
                  <button
                    type="button"
                    className="cv-item-dia"
                    data-ativo={ativo || undefined}
                    aria-pressed={ativo}
                    onClick={() => setItemSel(ativo ? null : ref)}
                  >
                    <span className="cv-etiqueta" style={{ background: corItem(ref) }} data-feito={v.feito || undefined}>
                      {rotuloItem(ref)}
                      {v.feito ? ' ✓' : ''}
                    </span>
                    <span className="cv-item-dia-texto">{v.ideia || tituloItem(ref)}</span>
                    {v.comQuem && <small>com {v.comQuem}</small>}
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {itemSel && item && item.data === diaSel && (
          <div className="cv-planejamento">
            <b>{tituloItem(itemSel)}</b>
            <div className="cv-campos">
              <label className="cv-campo cv-campo-largo">
                <span>{itemSel.tipo === 'arte' ? 'Arte de quê' : 'Ideia'}</span>
                <input
                  className="entrada"
                  value={item.ideia}
                  onChange={(e) => mudarItem(itemSel, { ideia: e.target.value })}
                  placeholder={itemSel.tipo === 'arte' ? 'Ex.: Feliz Natal' : 'O que vai gravar'}
                />
              </label>
              {itemSel.tipo !== 'arte' && (
                <label className="cv-campo">
                  <span>Gravar com quem</span>
                  <SeletorPessoa
                    unidade={itemSel.tipo === 'video' ? Math.floor(itemSel.indice / 4) : null}
                    valor={item.comQuem}
                    aoMudar={(nome) => mudarItem(itemSel, { comQuem: nome })}
                    extras={extras}
                    aoAdicionarExtra={aoAdicionarExtra}
                  />
                </label>
              )}
              <label className="cv-campo">
                <span>Link postado</span>
                <input
                  className="entrada"
                  value={item.link}
                  onChange={(e) => mudarItem(itemSel, { link: e.target.value })}
                  placeholder="Cola o link do Instagram"
                  inputMode="url"
                />
              </label>
            </div>
            <div className="cv-acoes">
              {itemSel.tipo !== 'arte' && (
                <button
                  type="button"
                  className="btn btn-secundario"
                  aria-pressed={item.mensagemEnviada}
                  data-ativo={item.mensagemEnviada || undefined}
                  onClick={() => mudarItem(itemSel, { mensagemEnviada: !item.mensagemEnviada })}
                >
                  {item.mensagemEnviada ? 'Mensagem enviada' : 'Já mandei mensagem?'}
                </button>
              )}
              <button type="button" className="btn btn-primario" aria-pressed={item.feito} onClick={() => mudarItem(itemSel, { feito: !item.feito })}>
                {item.feito ? 'Postado ✓' : 'Marcar postado'}
              </button>
              {item.link.trim() && (
                <a className="btn btn-fantasma" href={item.link.trim()} target="_blank" rel="noreferrer">
                  Abrir
                </a>
              )}
              <button
                type="button"
                className="btn btn-fantasma"
                onClick={() => {
                  mudarItem(itemSel, { data: '', feito: false })
                  setItemSel(null)
                }}
              >
                <Trash2 aria-hidden /> Tirar do dia
              </button>
            </div>
          </div>
        )}

        <div className="cv-adicionar">
          <span>Adicionar neste dia</span>
          <div className="cv-adicionar-botoes">
            {UNIDADES.map((unidade, ui) =>
              filtroUnidade !== null && filtroUnidade !== ui ? null : (
              <button
                key={unidade}
                type="button"
                className="cv-botao-tipo"
                style={{ ['--cor-item' as string]: CORES_UNIDADES[ui] }}
                onClick={() =>
                  adicionar(
                    `vídeo da ${unidade}`,
                    [0, 1, 2, 3].map((semana) => ({ tipo: 'video' as const, indice: ui * 4 + semana })),
                  )
                }
              >
                <Plus aria-hidden /> Vídeo {ETIQUETAS[ui]}
              </button>
              ),
            )}
            {filtroUnidade === null && (
              <>
            <button
              type="button"
              className="cv-botao-tipo"
              style={{ ['--cor-item' as string]: COR_BONUS }}
              onClick={() => adicionar('bônus', [0, 1].map((indice) => ({ tipo: 'bonus' as const, indice })))}
            >
              <Plus aria-hidden /> Bônus
            </button>
            <button
              type="button"
              className="cv-botao-tipo"
              style={{ ['--cor-item' as string]: COR_ARTE }}
              onClick={() => adicionar('arte de cortesia', [0, 1, 2, 3].map((indice) => ({ tipo: 'arte' as const, indice })))}
            >
              <Plus aria-hidden /> Arte
            </button>
              </>
            )}
          </div>
          {aviso && (
            <p className="cv-aviso-limite" role="alert">
              {aviso}
            </p>
          )}
        </div>
      </div>

      <div className="pt-card">
        <div className="cv-progresso-topo">
          <b>Fluxo do mês</b>
          <span>preenchida = postado · anel = agendado</span>
        </div>
        <span className="pt-barra cv-barra" aria-hidden>
          <i style={{ width: `${Math.round((postados / totalVideos) * 100)}%` }} />
        </span>
        {UNIDADES.map((unidade, ui) => (
          <div key={unidade} className="cv-unidade" data-esmaecido={(filtroUnidade !== null && filtroUnidade !== ui) || undefined}>
            <div>
              <b>
                <i className="cv-ponto" style={{ background: CORES_UNIDADES[ui] }} aria-hidden /> {unidade}
              </b>
              <small>1 vídeo por semana</small>
            </div>
            <div className="cv-bolinhas" role="group" aria-label={`Vídeos de ${unidade}`}>
              {[0, 1, 2, 3].map((semana) => bolinha({ tipo: 'video', indice: ui * 4 + semana }, semana + 1))}
            </div>
          </div>
        ))}
        <div className="cv-unidade" data-esmaecido={filtroUnidade !== null || undefined}>
          <div>
            <b>
              <i className="cv-ponto" style={{ background: COR_BONUS }} aria-hidden /> Bônus
            </b>
            <small>limite de 2 · decisão minha</small>
          </div>
          <div className="cv-bolinhas" role="group" aria-label="Bônus do mês">
            {[0, 1].map((i) => bolinha({ tipo: 'bonus', indice: i }, i + 1))}
          </div>
        </div>
        <div className="cv-unidade" data-esmaecido={filtroUnidade !== null || undefined}>
          <div>
            <b>
              <i className="cv-ponto" style={{ background: COR_ARTE }} aria-hidden /> Artes de cortesia
            </b>
            <small>limite de 4 · passou, é extra</small>
          </div>
          <div className="cv-bolinhas" role="group" aria-label="Artes de cortesia do mês">
            {[0, 1, 2, 3].map((i) => bolinha({ tipo: 'arte', indice: i }, i + 1))}
          </div>
        </div>
      </div>

      {chave === '2026-12' && (
        <p className="cv-nota">
          <b>Dezembro até aqui:</b> mês de arrumação. Calendário validado, Papai Noel e retrospectiva produzidos, campanhas de dezembro não montadas e janeiro sendo
          planejado. Nenhuma entrega vem marcada daqui — quem sabe o que realmente saiu é você.
        </p>
      )}
    </div>
  )
}

function AbaIdeias({
  ideias,
  atualizarIdeias,
  novaIdeiaId,
  extras,
  aoAdicionarExtra,
}: {
  ideias: ReturnType<typeof useContratoBoha>['contrato']['ideias']
  atualizarIdeias: ReturnType<typeof useContratoBoha>['atualizarIdeias']
  novaIdeiaId: () => string
  extras: Record<string, string[]>
  aoAdicionarExtra: (unidade: string, nome: string) => void
}) {
  const [form, setForm] = useState({ texto: '', unidade: 'Todas', dia: '', comQuem: '' })
  return (
    <div className="cv-pilha">
      <div className="pt-card">
        <b>Salvar referência</b>
        <small>Pega no Instagram, salva aqui e já planeja onde gravar.</small>
        <div className="cv-campos">
          <label className="cv-campo cv-campo-largo">
            <span>Ideia ou link</span>
            <input
              className="entrada"
              value={form.texto}
              onChange={(e) => setForm({ ...form, texto: e.target.value })}
              placeholder="Cola o link ou escreve a ideia"
            />
          </label>
          <label className="cv-campo">
            <span>Unidade</span>
            <select className="entrada" value={form.unidade} onChange={(e) => setForm({ ...form, unidade: e.target.value })}>
              <option>Todas</option>
              {UNIDADES.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </label>
          <label className="cv-campo">
            <span>Dia de gravar</span>
            <input className="entrada" value={form.dia} onChange={(e) => setForm({ ...form, dia: e.target.value })} placeholder="Ex.: quinta 18h" />
          </label>
          <label className="cv-campo cv-campo-largo">
            <span>Gravar com quem</span>
            <SeletorPessoa
              unidade={form.unidade === 'Todas' ? null : UNIDADES.indexOf(form.unidade as (typeof UNIDADES)[number])}
              valor={form.comQuem}
              aoMudar={(nome) => setForm({ ...form, comQuem: nome })}
              extras={extras}
              aoAdicionarExtra={aoAdicionarExtra}
            />
          </label>
        </div>
        <button
          type="button"
          className="btn btn-primario"
          disabled={!form.texto.trim()}
          onClick={() => {
            atualizarIdeias((lista) => [
              { id: novaIdeiaId(), texto: form.texto.trim(), unidade: form.unidade, dia: form.dia.trim(), comQuem: form.comQuem.trim(), mensagemEnviada: false },
              ...lista,
            ])
            setForm({ texto: '', unidade: 'Todas', dia: '', comQuem: '' })
          }}
        >
          <Plus aria-hidden /> Salvar ideia
        </button>
      </div>

      {ideias.length === 0 ? (
        <p className="vazio">Nenhuma ideia salva ainda. Quando pegar uma referência boa no Instagram, joga aqui.</p>
      ) : (
        <ul className="pt-cards">
          {ideias.map((ideia) => (
            <li key={ideia.id} className="pt-card">
              <b className="cv-ideia-texto">{ideia.texto}</b>
              <small>
                Gravar em: {ideia.unidade}
                {ideia.dia && ` · Dia: ${ideia.dia}`}
                {ideia.comQuem && ` · Com: ${ideia.comQuem}`}
              </small>
              <div className="cv-acoes">
                <button
                  type="button"
                  className="btn btn-secundario"
                  aria-pressed={ideia.mensagemEnviada}
                  data-ativo={ideia.mensagemEnviada || undefined}
                  onClick={() =>
                    atualizarIdeias((lista) => lista.map((x) => (x.id === ideia.id ? { ...x, mensagemEnviada: !x.mensagemEnviada } : x)))
                  }
                >
                  {ideia.mensagemEnviada ? 'Mensagem enviada' : 'Já mandei mensagem?'}
                </button>
                <button
                  type="button"
                  className="btn btn-fantasma"
                  onClick={() => atualizarIdeias((lista) => lista.filter((x) => x.id !== ideia.id))}
                >
                  <Trash2 aria-hidden /> Usada
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function AbaTrafego({ mes, atualizar }: { mes: MesContrato; atualizar: (mudar: (m: MesContrato) => MesContrato) => void }) {
  const mudar = (unidade: number, campos: Partial<MesContrato['trafego'][number]>) =>
    atualizar((m) => ({ ...m, trafego: m.trafego.map((t, i) => (i === unidade ? { ...t, ...campos } : t)) }))
  return (
    <div className="cv-pilha">
      <p className="dia-apoio">Campanha do mês, orçamento de cada unidade e qual é o criativo. Campanha boa também é escopo bem feito.</p>
      {UNIDADES.map((unidade, ui) => {
        const t = mes.trafego[ui]
        return (
          <div key={unidade} className="pt-card">
            <div className="pt-card-topo">
              <b>
                <i className="cv-ponto" style={{ background: CORES_UNIDADES[ui] }} aria-hidden /> {unidade}
              </b>
              <span className="pt-tag" data-cor={t.rodando ? 'verde' : undefined}>
                {t.rodando ? 'Rodando' : 'Parada'}
              </span>
            </div>
            <div className="cv-campos">
              <label className="cv-campo cv-campo-largo">
                <span>Campanha do mês</span>
                <input className="entrada" value={t.campanha} onChange={(e) => mudar(ui, { campanha: e.target.value })} placeholder="Ex.: VIP Anual de janeiro" />
              </label>
              <label className="cv-campo">
                <span>Orçamento</span>
                <input className="entrada" value={t.orcamento} onChange={(e) => mudar(ui, { orcamento: e.target.value })} placeholder="R$ / mês" />
              </label>
              <label className="cv-campo">
                <span>Criativo</span>
                <input className="entrada" value={t.criativo} onChange={(e) => mudar(ui, { criativo: e.target.value })} placeholder="Vídeo ou arte" />
              </label>
            </div>
            <button type="button" className="btn btn-secundario" aria-pressed={t.rodando} data-ativo={t.rodando || undefined} onClick={() => mudar(ui, { rodando: !t.rodando })}>
              {t.rodando ? 'Campanha rodando' : 'Marcar rodando'}
            </button>
          </div>
        )
      })}
    </div>
  )
}

function AbaTarefas({ mes, atualizar }: { mes: MesContrato; atualizar: (mudar: (m: MesContrato) => MesContrato) => void }) {
  const tarefas: { id: keyof MesContrato['tarefas']; titulo: string; apoio: string }[] = [
    { id: 'calendarioEditorial', titulo: 'Criar o calendário editorial', apoio: 'Ideias, dias e quem grava — o mês nasce decidido' },
    { id: 'reuniaoMensal', titulo: 'Reunião mensal', apoio: 'Alinhar campanhas e conteúdo' },
    { id: 'recargaContas', titulo: 'Recarga das contas', apoio: 'Pedir no fim do mês anterior' },
  ]
  return (
    <div className="cv-pilha">
      <p className="dia-apoio">Só o que precisa acontecer todo mês, sem depender da memória. As gravações vivem no calendário da aba Conteúdo.</p>
      <div className="pt-card">
        {tarefas.map((tarefa) => {
          const feita = mes.tarefas[tarefa.id]
          return (
            <div key={tarefa.id} className="cv-linha" data-feita={feita || undefined}>
              <div>
                <b>{tarefa.titulo}</b>
                <small>{tarefa.apoio}</small>
              </div>
              <button
                type="button"
                className="btn btn-secundario"
                aria-pressed={feita}
                data-ativo={feita || undefined}
                onClick={() => atualizar((m) => ({ ...m, tarefas: { ...m.tarefas, [tarefa.id]: !m.tarefas[tarefa.id] } }))}
              >
                {feita ? 'Feito' : 'Marcar'}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function ContratoVivo() {
  const { contrato, atualizarMes, atualizarIdeias, adicionarPessoaExtra, novaIdeiaId, sincronizacao } = useContratoBoha()
  const [aba, setAba] = useState<Aba>('conteudo')
  const [chaveMes, setChaveMes] = useState(mesInicial)
  const mes = useMemo(() => normalizarMes(contrato.meses[chaveMes]), [contrato.meses, chaveMes])
  const atualizar = (mudar: (m: MesContrato) => MesContrato) => atualizarMes(chaveMes, mudar)
  const precisaMes = aba !== 'contrato' && aba !== 'ideias'

  return (
    <div className="pt-tela cv-tela">
      <div className="pt-card cv-cabecalho" style={{ ['--cor-cliente' as string]: IDENTIDADE_BOHA.cor, background: IDENTIDADE_BOHA.fundo }}>
        <div className="cv-cabecalho-topo">
          <LogoCliente className="cv-logo-cabecalho" />
          <div className="cv-cabecalho-nome">
            <span className="cv-kicker">Contrato vivo</span>
            <b className="cv-cliente">{IDENTIDADE_BOHA.nome}</b>
          </div>
          <span className="cv-valor">R$ 1.500/mês</span>
          <SeloSincronizacao estado={sincronizacao} />
        </div>
        <small>3 unidades · Santa Tereza, Casa Branca e Macedônia</small>
        <small>
          <b>Objetivo:</b> redes bombando com vídeo bem feito e campanha muito boa, sem ficar preso fazendo de tudo.
        </small>
      </div>

      <nav className="cv-abas" aria-label="Abas do Contrato vivo">
        {ABAS.map(({ id, rotulo, icone: Icone }) => (
          <button key={id} type="button" className="cv-aba" data-ativa={aba === id || undefined} aria-pressed={aba === id} onClick={() => setAba(id)}>
            <Icone aria-hidden />
            <span>{rotulo}</span>
          </button>
        ))}
      </nav>

      {precisaMes && (
        <label className="cv-campo cv-seletor-mes">
          <span>Mês</span>
          <select className="entrada" value={chaveMes} onChange={(e) => setChaveMes(e.target.value)}>
            {MESES.map((m) => (
              <option key={m.chave} value={m.chave}>
                {m.rotulo}
              </option>
            ))}
          </select>
        </label>
      )}

      <Secao>
        {aba === 'contrato' && <AbaContrato />}
        {aba === 'conteudo' && <AbaConteudo chave={chaveMes} mes={mes} atualizar={atualizar} extras={contrato.pessoasExtras} aoAdicionarExtra={adicionarPessoaExtra} />}
        {aba === 'ideias' && <AbaIdeias ideias={contrato.ideias} atualizarIdeias={atualizarIdeias} novaIdeiaId={novaIdeiaId} extras={contrato.pessoasExtras} aoAdicionarExtra={adicionarPessoaExtra} />}
        {aba === 'trafego' && <AbaTrafego mes={mes} atualizar={atualizar} />}
        {aba === 'tarefas' && <AbaTarefas mes={mes} atualizar={atualizar} />}
      </Secao>
    </div>
  )
}
