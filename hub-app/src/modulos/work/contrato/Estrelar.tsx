import { Check, Clapperboard, FileText, Lightbulb, ListChecks, Plus, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Secao } from '../../../components/compartilhado/ShellModulo'
import { hojeBrasiliaIso } from '../../../lib/tempo'
import { MESES } from './dados'
import { SeloSincronizacao } from './remoto'
import {
  COR_ARTE,
  COR_VIDEO,
  COR_MEME,
  IDENTIDADE_ESTRELAR,
  TETO_ARTES,
  TETO_MEMES,
  normalizarMesEstrelar,
  TETO_VIDEOS,
  useContratoEstrelar,
  type ItemEstrelar,
  type MesEstrelar,
} from './estrelar-dados'
import './contrato.css'

type Aba = 'contrato' | 'conteudo' | 'ideias' | 'tarefas'

const ABAS: { id: Aba; rotulo: string; icone: typeof FileText }[] = [
  { id: 'contrato', rotulo: 'Contrato', icone: FileText },
  { id: 'conteudo', rotulo: 'Conteúdo', icone: Clapperboard },
  { id: 'ideias', rotulo: 'Ideias', icone: Lightbulb },
  { id: 'tarefas', rotulo: 'Tarefas mensais', icone: ListChecks },
]

export function LogoEstrelar({ className = '' }: { className?: string }) {
  const [falhou, setFalhou] = useState(false)
  if (falhou) return null
  return (
    <span className={`cv-logo cv-logo-estrelar ${className}`} style={{ background: IDENTIDADE_ESTRELAR.fundo }} aria-hidden>
      <img src={IDENTIDADE_ESTRELAR.logo} alt="" onError={() => setFalhou(true)} />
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
          Recebo <b>R$ 700/mês</b> e faço isso: conteúdo que funciona no perfil da loja — meme e vídeo sério gravado com a Aline, edição e postagem por
          minha conta.
        </p>
        <h3>Dentro do escopo</h3>
        <ul>
          <li>4 memes + 4 vídeos sérios gravados por mês — ritmo de 2 conteúdos por semana, 8 no mês.</li>
          <li>Artes de cortesia, com limite de 4 por mês. Passou de 4, é extra.</li>
          <li>Carrossel não entra — não funciona no perfil dela.</li>
          <li>Gravação com a Aline na loja, edição e postagem.</li>
          <li>Cuido das turbinações dela.</li>
        </ul>
        <h3>Fora do escopo / pendente</h3>
        <ul>
          <li>
            Catálogo de produtos Stoqui: <b>decisão pendente com a Aline</b> — manter ou não. Não é manutenção infinita dentro dos R$ 700.
          </li>
          <li>Extra é pago por fora, como já funciona com ela.</li>
        </ul>
        <p className="cv-guarda">
          <b>Pedido novo?</b> Tá dentro do escopo ou é extra? Se é extra, preço e prazo antes de fazer. Sem novo “implementa aí que a gente vê”.
        </p>
      </div>
    </div>
  )
}

type ItemRef = { tipo: 'meme' | 'video' | 'arte'; indice: number }

const rotuloItem = (ref: ItemRef) => (ref.tipo === 'meme' ? 'Meme' : ref.tipo === 'video' ? 'Vídeo sério' : 'Arte')
const corItem = (ref: ItemRef) => (ref.tipo === 'meme' ? COR_MEME : ref.tipo === 'video' ? COR_VIDEO : COR_ARTE)
const tetoItem = (ref: ItemRef) => (ref.tipo === 'meme' ? TETO_MEMES : ref.tipo === 'video' ? TETO_VIDEOS : TETO_ARTES)

function AbaConteudo({
  chave,
  mes,
  atualizar,
}: {
  chave: string
  mes: MesEstrelar
  atualizar: (mudar: (m: MesEstrelar) => MesEstrelar) => void
}) {
  const info = MESES.find((m) => m.chave === chave) ?? MESES[0]
  const hoje = hojeBrasiliaIso()
  const tetoC = TETO_VIDEOS
  const [diaSel, setDiaSel] = useState(() => (hoje.startsWith(chave) ? hoje : `${chave}-01`))
  const [itemSel, setItemSel] = useState<ItemRef | null>(null)
  const [aviso, setAviso] = useState('')
  const editorRef = useRef<HTMLDivElement>(null)

  const [chaveAnterior, setChaveAnterior] = useState(chave)
  if (chave !== chaveAnterior) {
    setChaveAnterior(chave)
    setDiaSel(hoje.startsWith(chave) ? hoje : `${chave}-01`)
    setItemSel(null)
    setAviso('')
  }

  const itemDe = (ref: ItemRef): ItemEstrelar => (ref.tipo === 'meme' ? mes.memes[ref.indice] : ref.tipo === 'video' ? mes.videos[ref.indice] : mes.artes[ref.indice])
  const tituloItem = (ref: ItemRef) => `${ref.tipo === 'arte' ? 'Arte de cortesia' : rotuloItem(ref)} ${ref.indice + 1} de ${tetoItem(ref)}`
  const todosItens = (): ItemRef[] => [
    ...Array.from({ length: TETO_MEMES }, (_, indice) => ({ tipo: 'meme' as const, indice })),
    ...Array.from({ length: tetoC }, (_, indice) => ({ tipo: 'video' as const, indice })),
    ...Array.from({ length: TETO_ARTES }, (_, indice) => ({ tipo: 'arte' as const, indice })),
  ]

  const mudarItem = (ref: ItemRef, campos: Partial<ItemEstrelar>) =>
    atualizar((m) => {
      const aplicar = (lista: ItemEstrelar[]) => lista.map((v, i) => (i === ref.indice ? { ...v, ...campos } : v))
      return ref.tipo === 'meme' ? { ...m, memes: aplicar(m.memes) } : ref.tipo === 'video' ? { ...m, videos: aplicar(m.videos) } : { ...m, artes: aplicar(m.artes) }
    })

  const adicionar = (tipo: ItemRef['tipo']) => {
    const candidatos = todosItens().filter((ref) => ref.tipo === tipo)
    const livres = candidatos.filter((ref) => !itemDe(ref).data && !itemDe(ref).feito)
    const ref = livres.find((r) => itemDe(r).ideia) ?? livres[0]
    if (!ref) {
      setAviso(
        tipo === 'arte'
          ? `Cortesia do mês completa: ${TETO_ARTES} artes. Passou de ${TETO_ARTES}, é extra — ou tira uma já marcada.`
          : `Limite do mês atingido para ${tipo === 'meme' ? 'memes' : 'vídeos sérios'}. Para colocar mais, é extra — ou tira um já marcado.`,
      )
      return
    }
    setAviso('')
    mudarItem(ref, { data: diaSel })
    setItemSel(ref)
  }

  const abrirItem = (ref: ItemRef) => {
    const v = itemDe(ref)
    if (!v.data) {
      setItemSel(null)
      setAviso(
        v.feito ? `${tituloItem(ref)} já foi usado neste mês.` : `${tituloItem(ref)} ainda está livre. Escolhe o dia no calendário e usa o botão de adicionar.`,
      )
      requestAnimationFrame(() => editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
      return
    }
    setDiaSel(v.data)
    setItemSel(ref)
    setAviso('')
    requestAnimationFrame(() => editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const itensDoDia = todosItens().filter((ref) => itemDe(ref).data === diaSel)
  const item = itemSel ? itemDe(itemSel) : null
  const memesPostados = mes.memes.filter((v) => v.feito).length
  const videosPostados = mes.videos.slice(0, tetoC).filter((v) => v.feito).length
  const artesFeitas = mes.artes.filter((v) => v.feito).length
  const diaNumero = Number(diaSel.slice(8, 10))
  const primeiroDiaSemana = new Date(info.ano, info.mes, 1).getDay()
  const totalDias = new Date(info.ano, info.mes + 1, 0).getDate()

  const agendados = todosItens()
    .map((ref) => ({ ref, v: itemDe(ref) }))
    .filter((x) => x.v.data && !x.v.feito)
    .sort((a, b) => a.v.data.localeCompare(b.v.data))
  const proximo = agendados.find((x) => x.v.data >= hoje)
  const emDias = (iso: string) => Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${hoje}T12:00:00Z`)) / 86400000)
  const daSemana = agendados.filter((x) => emDias(x.v.data) >= 0 && emDias(x.v.data) <= 6)
  const pendencias: { ref: ItemRef; texto: string }[] = []
  for (const { ref, v } of agendados) {
    const d = emDias(v.data)
    if (d < 0) pendencias.push({ ref, texto: `${rotuloItem(ref)} de ${v.data.slice(8, 10)}/${v.data.slice(5, 7)} passou e não foi ${ref.tipo === 'arte' ? 'entregue' : 'postado'}` })
    else if (d <= 1 && !v.mensagemEnviada)
      pendencias.push({ ref, texto: `${rotuloItem(ref)} ${d === 0 ? 'hoje' : 'amanhã'} e a mensagem ainda não foi enviada` })
    else if (d === 0) pendencias.push({ ref, texto: `${rotuloItem(ref)} é hoje e ainda não foi ${ref.tipo === 'arte' ? 'entregue' : 'postado'}` })
  }
  const rotuloDia = (iso: string) => {
    const d = emDias(iso)
    if (d === 0) return 'hoje'
    if (d === 1) return 'amanhã'
    return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
  }

  const bolinha = (ref: ItemRef) => {
    const v = itemDe(ref)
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
        {v.feito ? <Check aria-hidden /> : ref.indice + 1}
      </button>
    )
  }

  return (
    <div className="cv-pilha">
      <div className="pt-card cv-resumo">
        <b>O que eu tenho que fazer</b>
        <p className="cv-apoio">Ritmo do mês: 2 conteúdos por semana — 4 memes + 4 vídeos sérios. Artes de cortesia à parte, até {TETO_ARTES}.</p>
        {agendados.length === 0 ? (
          <p className="cv-apoio">
            Nada agendado neste mês ainda. Toca num dia do calendário abaixo e monta o mês: {TETO_MEMES} memes e {tetoC} vídeos sérios, 2 por semana.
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
                  <small>{proximo.v.ideia || 'sem ideia escrita ainda'}</small>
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
            {memesPostados}/{TETO_MEMES} memes · {videosPostados}/{tetoC} vídeos sérios postados · {artesFeitas}/{TETO_ARTES} artes de cortesia
          </span>
        </div>
        <div className="cv-legenda" aria-label="Cores dos formatos">
          <span>
            <i style={{ background: COR_MEME }} aria-hidden /> Meme
          </span>
          <span>
            <i style={{ background: COR_VIDEO }} aria-hidden /> Vídeo sério
          </span>
          <span>
            <i style={{ background: COR_ARTE }} aria-hidden /> Arte de cortesia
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
            const marcados = todosItens().filter((ref) => itemDe(ref).data === iso)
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
                    data-feito={itemDe(ref).feito || undefined}
                  >
                    {rotuloItem(ref)}
                    {itemDe(ref).feito ? ' ✓' : ''}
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
        {itensDoDia.length === 0 ? (
          <p className="cv-apoio">Nada marcado neste dia ainda. Adiciona abaixo o meme, o vídeo ou a arte dele.</p>
        ) : (
          <ul className="cv-itens-dia">
            {itensDoDia.map((ref) => {
              const v = itemDe(ref)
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
                <span>{itemSel.tipo === 'meme' ? 'Referência do meme' : itemSel.tipo === 'video' ? 'Ideia / roteiro do vídeo' : 'Ideia da arte'}</span>
                <input
                  className="entrada"
                  value={item.ideia}
                  onChange={(e) => mudarItem(itemSel, { ideia: e.target.value })}
                  placeholder={itemSel.tipo === 'meme' ? 'Link ou descrição da referência' : itemSel.tipo === 'video' ? 'O que a Aline vai falar' : 'O que a arte anuncia'}
                />
              </label>
              <label className="cv-campo">
                <span>{itemSel.tipo === 'arte' ? 'Para quem / ocasião' : 'Com quem gravar'}</span>
                <input
                  className="entrada"
                  value={item.comQuem}
                  onChange={(e) => mudarItem(itemSel, { comQuem: e.target.value })}
                  placeholder="Aline"
                />
              </label>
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
              <button
                type="button"
                className="btn btn-secundario"
                aria-pressed={item.mensagemEnviada}
                data-ativo={item.mensagemEnviada || undefined}
                onClick={() => mudarItem(itemSel, { mensagemEnviada: !item.mensagemEnviada })}
              >
                {item.mensagemEnviada ? 'Mensagem enviada' : 'Já mandei mensagem?'}
              </button>
              <button type="button" className="btn btn-primario" aria-pressed={item.feito} onClick={() => mudarItem(itemSel, { feito: !item.feito })}>
                {item.feito ? (itemSel.tipo === 'arte' ? 'Entregue ✓' : 'Postado ✓') : itemSel.tipo === 'arte' ? 'Marcar entregue' : 'Marcar postado'}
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
            <button type="button" className="cv-botao-tipo" style={{ ['--cor-item' as string]: COR_MEME }} onClick={() => adicionar('meme')}>
              <Plus aria-hidden /> Meme
            </button>
            <button type="button" className="cv-botao-tipo" style={{ ['--cor-item' as string]: COR_VIDEO }} onClick={() => adicionar('video')}>
              <Plus aria-hidden /> Vídeo sério
            </button>
            <button type="button" className="cv-botao-tipo" style={{ ['--cor-item' as string]: COR_ARTE }} onClick={() => adicionar('arte')}>
              <Plus aria-hidden /> Arte de cortesia
            </button>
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
        <div className="cv-unidade">
          <div>
            <b>
              <i className="cv-ponto" style={{ background: COR_MEME }} aria-hidden /> Memes
            </b>
            <small>
              {memesPostados}/{TETO_MEMES} postados
            </small>
          </div>
          <div className="cv-bolinhas" role="group" aria-label="Memes do mês">
            {Array.from({ length: TETO_MEMES }, (_, i) => bolinha({ tipo: 'meme', indice: i }))}
          </div>
        </div>
        <div className="cv-unidade">
          <div>
            <b>
              <i className="cv-ponto" style={{ background: COR_VIDEO }} aria-hidden /> Vídeos sérios
            </b>
            <small>
              {videosPostados}/{tetoC} postados
            </small>
          </div>
          <div className="cv-bolinhas" role="group" aria-label="Vídeos sérios do mês">
            {Array.from({ length: tetoC }, (_, i) => bolinha({ tipo: 'video', indice: i }))}
          </div>
        </div>
        <div className="cv-unidade">
          <div>
            <b>
              <i className="cv-ponto" style={{ background: COR_ARTE }} aria-hidden /> Artes de cortesia
            </b>
            <small>
              {artesFeitas}/{TETO_ARTES} entregues · passou de {TETO_ARTES}, é extra
            </small>
          </div>
          <div className="cv-bolinhas" role="group" aria-label="Artes de cortesia do mês">
            {Array.from({ length: TETO_ARTES }, (_, i) => bolinha({ tipo: 'arte', indice: i }))}
          </div>
        </div>
      </div>

    </div>
  )
}

function AbaIdeias({
  ideias,
  atualizarIdeias,
  novaIdeiaId,
}: {
  ideias: ReturnType<typeof useContratoEstrelar>['contrato']['ideias']
  atualizarIdeias: ReturnType<typeof useContratoEstrelar>['atualizarIdeias']
  novaIdeiaId: () => string
}) {
  const [form, setForm] = useState({ texto: '', nota: '' })
  return (
    <div className="cv-pilha">
      <div className="pt-card">
        <b>Salvar referência</b>
        <small>Memes são referências prontas do nicho que você escolhe, filmáveis com a Aline na loja. Achou um bom, joga aqui.</small>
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
          <label className="cv-campo cv-campo-largo">
            <span>Nota</span>
            <input className="entrada" value={form.nota} onChange={(e) => setForm({ ...form, nota: e.target.value })} placeholder="Ex.: gravar com a Aline na loja" />
          </label>
        </div>
        <button
          type="button"
          className="btn btn-primario"
          disabled={!form.texto.trim()}
          onClick={() => {
            atualizarIdeias((lista) => [{ id: novaIdeiaId(), texto: form.texto.trim(), nota: form.nota.trim() }, ...lista])
            setForm({ texto: '', nota: '' })
          }}
        >
          <Plus aria-hidden /> Salvar ideia
        </button>
      </div>

      {ideias.length === 0 ? (
        <p className="vazio">Nenhuma referência salva ainda. Quando pegar um meme bom do nicho, joga aqui.</p>
      ) : (
        <ul className="pt-cards">
          {ideias.map((ideia) => (
            <li key={ideia.id} className="pt-card">
              <b className="cv-ideia-texto">{ideia.texto}</b>
              {ideia.nota && <small>{ideia.nota}</small>}
              <div className="cv-acoes">
                <button type="button" className="btn btn-fantasma" onClick={() => atualizarIdeias((lista) => lista.filter((x) => x.id !== ideia.id))}>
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

function AbaTarefas({ mes, atualizar }: { mes: MesEstrelar; atualizar: (mudar: (m: MesEstrelar) => MesEstrelar) => void }) {
  const tarefas: { id: keyof MesEstrelar['tarefas']; titulo: string; apoio: string }[] = [
    { id: 'memes', titulo: 'Escolher os memes do mês', apoio: 'Referências prontas do nicho, filmáveis com a Aline na loja' },
    { id: 'gravacao', titulo: 'Dia de gravação com a Aline', apoio: 'Gravar memes e vídeos sérios na loja' },
    { id: 'postagens', titulo: 'Postagens do mês', apoio: 'Postar no perfil dela conforme o calendário' },
    { id: 'turbinacoes', titulo: 'Turbinações', apoio: 'Cuidar das turbinações dela no mês' },
    { id: 'catalogo', titulo: 'Decidir o catálogo Stoqui com a Aline', apoio: 'Manter ou não — decisão pendente, não é manutenção infinita' },
  ]
  return (
    <div className="cv-pilha">
      <p className="dia-apoio">Só o que precisa acontecer todo mês, sem depender da memória. Os dias vivem no calendário da aba Conteúdo.</p>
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

export default function Estrelar() {
  const { contrato, atualizarMes, atualizarIdeias, novaIdeiaId, sincronizacao } = useContratoEstrelar()
  const [aba, setAba] = useState<Aba>('conteudo')
  const [chaveMes, setChaveMes] = useState(mesInicial)
  const mes = useMemo(() => normalizarMesEstrelar(contrato.meses[chaveMes]), [contrato.meses, chaveMes])
  const atualizar = (mudar: (m: MesEstrelar) => MesEstrelar) => atualizarMes(chaveMes, mudar)
  const precisaMes = aba !== 'contrato' && aba !== 'ideias'

  return (
    <div className="pt-tela cv-tela">
      <div className="pt-card cv-cabecalho cv-cabecalho-estrelar" style={{ ['--cor-cliente' as string]: IDENTIDADE_ESTRELAR.cor }}>
        <div className="cv-cabecalho-topo">
          <LogoEstrelar className="cv-logo-cabecalho" />
          <div className="cv-cabecalho-nome">
            <span className="cv-kicker">Contrato vivo</span>
            <b className="cv-cliente">{IDENTIDADE_ESTRELAR.nome}</b>
          </div>
          <span className="cv-valor">R$ 700/mês</span>
          <SeloSincronizacao estado={sincronizacao} />
        </div>
        <small>Perfumaria e cosméticos · Jardim Santa Tereza, Embu das Artes</small>
        <small>
          <b>Objetivo:</b> 2 conteúdos por semana — 4 memes + 4 vídeos sérios por mês gravados com a Aline, postagem e turbinações por minha conta. Artes de cortesia até 4/mês.
        </small>
      </div>

      <nav className="cv-abas" aria-label="Abas do Contrato vivo da Estrelar">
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
        {aba === 'conteudo' && <AbaConteudo chave={chaveMes} mes={mes} atualizar={atualizar} />}
        {aba === 'ideias' && <AbaIdeias ideias={contrato.ideias} atualizarIdeias={atualizarIdeias} novaIdeiaId={novaIdeiaId} />}
        {aba === 'tarefas' && <AbaTarefas mes={mes} atualizar={atualizar} />}
      </Secao>
    </div>
  )
}
