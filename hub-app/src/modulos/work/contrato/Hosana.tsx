import { Check, Clapperboard, FileText, Lightbulb, ListChecks, Plus, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Secao } from '../../../components/compartilhado/ShellModulo'
import { hojeBrasiliaIso } from '../../../lib/tempo'
import { MESES } from './dados'
import { SeloSincronizacao } from './remoto'
import {
  COR_CARROSSEL,
  COR_REEL,
  IDENTIDADE_HOSANA,
  TETO_REELS,
  normalizarMesHosana,
  tetoCarrosseis,
  useContratoHosana,
  type ItemHosana,
  type MesHosana,
} from './hosana-dados'
import './contrato.css'

type Aba = 'contrato' | 'conteudo' | 'ideias' | 'tarefas'

const ABAS: { id: Aba; rotulo: string; icone: typeof FileText }[] = [
  { id: 'contrato', rotulo: 'Contrato', icone: FileText },
  { id: 'conteudo', rotulo: 'Conteúdo', icone: Clapperboard },
  { id: 'ideias', rotulo: 'Ideias', icone: Lightbulb },
  { id: 'tarefas', rotulo: 'Tarefas mensais', icone: ListChecks },
]

export function LogoHosana({ className = '' }: { className?: string }) {
  const [falhou, setFalhou] = useState(false)
  if (falhou) return null
  return (
    <span className={`cv-logo cv-logo-hosana ${className}`} style={{ background: IDENTIDADE_HOSANA.fundo }} aria-hidden>
      <img src={IDENTIDADE_HOSANA.logo} alt="" onError={() => setFalhou(true)} />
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
          Recebo <b>R$ 600/mês</b> e faço isso: conteúdo com sorriso, naturalidade e sem exagero — roteiro, gravação, edição e postagem por minha conta.
        </p>
        <h3>Dentro do escopo</h3>
        <ul>
          <li>4 reels + 4 carrosséis por mês, com roteiro incluído.</li>
          <li>
            <b>Bônus de estreia:</b> em janeiro/2027 são 6 carrosséis; dos meses seguintes em diante, o pacote padrão é 4 carrosséis.
          </li>
          <li>1 dia de gravação no mês para gravar tudo de uma vez.</li>
          <li>Edição e postagem no perfil dela.</li>
        </ul>
        <h3>Fora do escopo</h3>
        <ul>
          <li>Tráfego pago — não envolve.</li>
          <li>Alterações no site: cobradas à parte, depois da última rodada de alterações que eu vou aplicar.</li>
        </ul>
        <p className="cv-guarda">
          <b>Pedido novo?</b> Tá dentro do escopo ou é extra? Se é extra, preço e prazo antes de fazer. Sem novo “implementa aí que a gente vê”.
        </p>
      </div>
    </div>
  )
}

type ItemRef = { tipo: 'reel' | 'carrossel'; indice: number }

const rotuloItem = (ref: ItemRef) => (ref.tipo === 'reel' ? 'Reel' : 'Carrossel')
const corItem = (ref: ItemRef) => (ref.tipo === 'reel' ? COR_REEL : COR_CARROSSEL)

function AbaConteudo({
  chave,
  mes,
  atualizar,
}: {
  chave: string
  mes: MesHosana
  atualizar: (mudar: (m: MesHosana) => MesHosana) => void
}) {
  const info = MESES.find((m) => m.chave === chave) ?? MESES[0]
  const hoje = hojeBrasiliaIso()
  const tetoC = tetoCarrosseis(chave)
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

  const itemDe = (ref: ItemRef): ItemHosana => (ref.tipo === 'reel' ? mes.reels[ref.indice] : mes.carrosseis[ref.indice])
  const tituloItem = (ref: ItemRef) => `${rotuloItem(ref)} ${ref.indice + 1} de ${ref.tipo === 'reel' ? TETO_REELS : tetoC}`
  const todosItens = (): ItemRef[] => [
    ...Array.from({ length: TETO_REELS }, (_, indice) => ({ tipo: 'reel' as const, indice })),
    ...Array.from({ length: tetoC }, (_, indice) => ({ tipo: 'carrossel' as const, indice })),
  ]

  const mudarItem = (ref: ItemRef, campos: Partial<ItemHosana>) =>
    atualizar((m) => {
      const aplicar = (lista: ItemHosana[]) => lista.map((v, i) => (i === ref.indice ? { ...v, ...campos } : v))
      return ref.tipo === 'reel' ? { ...m, reels: aplicar(m.reels) } : { ...m, carrosseis: aplicar(m.carrosseis) }
    })

  const adicionar = (tipo: ItemRef['tipo']) => {
    const candidatos = todosItens().filter((ref) => ref.tipo === tipo)
    const livres = candidatos.filter((ref) => !itemDe(ref).data && !itemDe(ref).feito)
    const ref = livres.find((r) => itemDe(r).ideia) ?? livres[0]
    if (!ref) {
      setAviso(`Limite do mês atingido para ${tipo === 'reel' ? 'reels' : 'carrosséis'}. Para colocar mais, é extra — ou tira um já marcado.`)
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
  const reelsPostados = mes.reels.filter((v) => v.feito).length
  const carrosseisPostados = mes.carrosseis.slice(0, tetoC).filter((v) => v.feito).length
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
    if (d < 0) pendencias.push({ ref, texto: `${rotuloItem(ref)} de ${v.data.slice(8, 10)}/${v.data.slice(5, 7)} passou e não foi postado` })
    else if (d <= 1 && !v.mensagemEnviada)
      pendencias.push({ ref, texto: `${rotuloItem(ref)} ${d === 0 ? 'hoje' : 'amanhã'} e a mensagem ainda não foi enviada` })
    else if (d === 0) pendencias.push({ ref, texto: `${rotuloItem(ref)} é hoje e ainda não foi postado` })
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
        {agendados.length === 0 ? (
          <p className="cv-apoio">
            Nada agendado neste mês ainda. Toca num dia do calendário abaixo e monta o mês: {TETO_REELS} reels e {tetoC} carrosséis
            {chave === '2027-01' ? ' (estreia com 6 carrosséis)' : ''}.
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
            {reelsPostados}/{TETO_REELS} reels · {carrosseisPostados}/{tetoC} carrosséis postados
          </span>
        </div>
        <div className="cv-legenda" aria-label="Cores dos formatos">
          <span>
            <i style={{ background: COR_REEL }} aria-hidden /> Reel
          </span>
          <span>
            <i style={{ background: COR_CARROSSEL }} aria-hidden /> Carrossel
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
          <p className="cv-apoio">Nada marcado neste dia ainda. Adiciona abaixo o reel ou carrossel dele.</p>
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
                <span>{itemSel.tipo === 'reel' ? 'Ideia / roteiro' : 'Tema do carrossel'}</span>
                <input
                  className="entrada"
                  value={item.ideia}
                  onChange={(e) => mudarItem(itemSel, { ideia: e.target.value })}
                  placeholder={itemSel.tipo === 'reel' ? 'O que ela vai falar' : 'Assunto dos cards'}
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
            <button type="button" className="cv-botao-tipo" style={{ ['--cor-item' as string]: COR_REEL }} onClick={() => adicionar('reel')}>
              <Plus aria-hidden /> Reel
            </button>
            <button type="button" className="cv-botao-tipo" style={{ ['--cor-item' as string]: COR_CARROSSEL }} onClick={() => adicionar('carrossel')}>
              <Plus aria-hidden /> Carrossel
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
              <i className="cv-ponto" style={{ background: COR_REEL }} aria-hidden /> Reels
            </b>
            <small>
              {reelsPostados}/{TETO_REELS} postados
            </small>
          </div>
          <div className="cv-bolinhas" role="group" aria-label="Reels do mês">
            {Array.from({ length: TETO_REELS }, (_, i) => bolinha({ tipo: 'reel', indice: i }))}
          </div>
        </div>
        <div className="cv-unidade">
          <div>
            <b>
              <i className="cv-ponto" style={{ background: COR_CARROSSEL }} aria-hidden /> Carrosséis
            </b>
            <small>
              {carrosseisPostados}/{tetoC} postados{chave === '2027-01' ? ' · estreia com 6' : ''}
            </small>
          </div>
          <div className="cv-bolinhas" role="group" aria-label="Carrosséis do mês">
            {Array.from({ length: tetoC }, (_, i) => bolinha({ tipo: 'carrossel', indice: i }))}
          </div>
        </div>
      </div>

      {chave === '2026-12' && (
        <p className="cv-nota">
          <b>Dezembro:</b> o mês não rolou. Começa pra valer em janeiro/2027, já com o bônus de estreia de 6 carrosséis.
        </p>
      )}
    </div>
  )
}

function AbaIdeias({
  ideias,
  atualizarIdeias,
  novaIdeiaId,
}: {
  ideias: ReturnType<typeof useContratoHosana>['contrato']['ideias']
  atualizarIdeias: ReturnType<typeof useContratoHosana>['atualizarIdeias']
  novaIdeiaId: () => string
}) {
  const [form, setForm] = useState({ texto: '', nota: '' })
  return (
    <div className="cv-pilha">
      <div className="pt-card">
        <b>Salvar referência</b>
        <small>Referência boa pra ela: sorriso, naturalidade, sem exagero.</small>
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
            <input className="entrada" value={form.nota} onChange={(e) => setForm({ ...form, nota: e.target.value })} placeholder="Ex.: vira reel ou carrossel?" />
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
        <p className="vazio">Nenhuma ideia salva ainda. Quando pegar uma referência boa, joga aqui.</p>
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

function AbaTarefas({ mes, atualizar }: { mes: MesHosana; atualizar: (mudar: (m: MesHosana) => MesHosana) => void }) {
  const tarefas: { id: keyof MesHosana['tarefas']; titulo: string; apoio: string }[] = [
    { id: 'roteiros', titulo: 'Roteiros do mês', apoio: 'Reels e carrosséis decididos antes de gravar' },
    { id: 'gravacao', titulo: 'Dia de gravação', apoio: 'Um dia só, gravar tudo de uma vez' },
    { id: 'postagens', titulo: 'Postagens do mês', apoio: 'Postar no perfil dela conforme o calendário' },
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

export default function Hosana() {
  const { contrato, atualizarMes, atualizarIdeias, novaIdeiaId, sincronizacao } = useContratoHosana()
  const [aba, setAba] = useState<Aba>('conteudo')
  const [chaveMes, setChaveMes] = useState(mesInicial)
  const mes = useMemo(() => normalizarMesHosana(contrato.meses[chaveMes]), [contrato.meses, chaveMes])
  const atualizar = (mudar: (m: MesHosana) => MesHosana) => atualizarMes(chaveMes, mudar)
  const precisaMes = aba !== 'contrato' && aba !== 'ideias'

  return (
    <div className="pt-tela cv-tela">
      <div className="pt-card cv-cabecalho cv-cabecalho-hosana" style={{ ['--cor-cliente' as string]: IDENTIDADE_HOSANA.cor }}>
        <div className="cv-cabecalho-topo">
          <LogoHosana className="cv-logo-cabecalho" />
          <div className="cv-cabecalho-nome">
            <span className="cv-kicker">Contrato vivo</span>
            <b className="cv-cliente">{IDENTIDADE_HOSANA.nome}</b>
          </div>
          <span className="cv-valor">R$ 600/mês</span>
          <SeloSincronizacao estado={sincronizacao} />
        </div>
        <small>Odontologia estética e harmonização facial · São Paulo</small>
        <small>
          <b>Objetivo:</b> 4 reels + 4 carrosséis por mês (6 carrosséis na estreia, janeiro/2027), um dia de gravação e postagem por minha conta.
        </small>
      </div>

      <nav className="cv-abas" aria-label="Abas do Contrato vivo da Hosana">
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
