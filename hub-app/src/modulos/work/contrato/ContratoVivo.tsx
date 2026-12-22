import { Check, Clapperboard, FileText, Lightbulb, ListChecks, Megaphone, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Secao } from '../../../components/compartilhado/ShellModulo'
import { hojeBrasiliaIso } from '../../../lib/tempo'
import { INICIAIS, MESES, UNIDADES, normalizarMes, useContratoBoha, type MesContrato, type VideoContrato } from './dados'
import './contrato.css'

type Aba = 'contrato' | 'conteudo' | 'ideias' | 'trafego' | 'tarefas'

const ABAS: { id: Aba; rotulo: string; icone: typeof FileText }[] = [
  { id: 'contrato', rotulo: 'Contrato', icone: FileText },
  { id: 'conteudo', rotulo: 'Conteúdo', icone: Clapperboard },
  { id: 'ideias', rotulo: 'Ideias', icone: Lightbulb },
  { id: 'trafego', rotulo: 'Tráfego', icone: Megaphone },
  { id: 'tarefas', rotulo: 'Tarefas mensais', icone: ListChecks },
]

function mesInicial() {
  const atual = hojeBrasiliaIso().slice(0, 7)
  return MESES.some((m) => m.chave === atual) ? atual : '2026-12'
}

function BolinhasLimite({
  titulo,
  apoio,
  valor,
  maximo,
  aoMudar,
}: {
  titulo: string
  apoio: string
  valor: number
  maximo: number
  aoMudar: (v: number) => void
}) {
  return (
    <div className="cv-linha">
      <div>
        <b>{titulo}</b>
        <small>{apoio}</small>
      </div>
      <div className="cv-bolinhas cv-bolinhas-menores" role="group" aria-label={titulo}>
        {Array.from({ length: maximo }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            className="cv-bolinha"
            data-acesa={valor >= n || undefined}
            aria-pressed={valor >= n}
            aria-label={`${titulo}: ${n} de ${maximo}`}
            onClick={() => aoMudar(valor === n ? n - 1 : n)}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  )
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

function CalendarioMes({
  chave,
  mes,
  selecionado,
  aoSelecionar,
  aoMarcarDia,
}: {
  chave: string
  mes: MesContrato
  selecionado: number
  aoSelecionar: (i: number) => void
  aoMarcarDia: (iso: string) => void
}) {
  const info = MESES.find((m) => m.chave === chave) ?? MESES[0]
  const primeiroDiaSemana = new Date(info.ano, info.mes, 1).getDay()
  const totalDias = new Date(info.ano, info.mes + 1, 0).getDate()
  const hoje = hojeBrasiliaIso()
  return (
    <div>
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
          const marcados = mes.videos
            .map((v, indice) => (v.data === iso ? { indice, rotulo: `${INICIAIS[Math.floor(indice / 4)]}${v.feito ? '✓' : ''}` } : null))
            .filter((x): x is { indice: number; rotulo: string } => x !== null)
          return (
            <button
              key={iso}
              type="button"
              className="cv-cal-dia"
              data-hoje={iso === hoje || undefined}
              data-selecionado={mes.videos[selecionado]?.data === iso || undefined}
              aria-label={`${dia} de ${info.rotulo}${marcados.length ? `, gravação marcada: ${marcados.map((m) => m.rotulo).join(', ')}` : ''}`}
              onClick={() => {
                if (marcados.length) aoSelecionar(marcados[0].indice)
                else aoMarcarDia(iso)
              }}
            >
              <span>{dia}</span>
              {marcados.length > 0 && <small>{marcados.map((m) => m.rotulo).join(' ')}</small>}
            </button>
          )
        })}
      </div>
      <p className="cv-apoio">Toca num dia para marcar a gravação do vídeo selecionado. T = Tereza, C = Casa Branca, M = Macedônia; ✓ = postado.</p>
    </div>
  )
}

function AbaConteudo({
  chave,
  mes,
  atualizar,
}: {
  chave: string
  mes: MesContrato
  atualizar: (mudar: (m: MesContrato) => MesContrato) => void
}) {
  const [selecionado, setSelecionado] = useState(0)
  const video = mes.videos[selecionado]
  const postados = mes.videos.filter((v) => v.feito).length
  const mudarVideo = (campos: Partial<VideoContrato>) =>
    atualizar((m) => ({ ...m, videos: m.videos.map((v, i) => (i === selecionado ? { ...v, ...campos } : v)) }))

  return (
    <div className="cv-pilha">
      <div className="pt-card">
        <div className="cv-progresso-topo">
          <b>Fluxo do mês</b>
          <span>
            {postados}/12 vídeos postados
          </span>
        </div>
        <span className="pt-barra cv-barra" aria-hidden>
          <i style={{ width: `${Math.round((postados / 12) * 100)}%` }} />
        </span>
        {UNIDADES.map((unidade, ui) => (
          <div key={unidade} className="cv-unidade">
            <div>
              <b>{unidade}</b>
              <small>1 vídeo por semana</small>
            </div>
            <div className="cv-bolinhas" role="group" aria-label={`Vídeos de ${unidade}`}>
              {[0, 1, 2, 3].map((semana) => {
                const indice = ui * 4 + semana
                const v = mes.videos[indice]
                return (
                  <button
                    key={indice}
                    type="button"
                    className="cv-bolinha cv-bolinha-video"
                    data-feito={v.feito || undefined}
                    data-planejado={(!v.feito && Boolean(v.ideia || v.data)) || undefined}
                    data-selecionado={selecionado === indice || undefined}
                    aria-pressed={selecionado === indice}
                    aria-label={`${unidade}, semana ${semana + 1}${v.feito ? ', postado' : v.ideia || v.data ? ', planejado' : ''}`}
                    onClick={() => setSelecionado(indice)}
                  >
                    {v.feito ? <Check aria-hidden /> : semana + 1}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
        <CalendarioMes
          chave={chave}
          mes={mes}
          selecionado={selecionado}
          aoSelecionar={setSelecionado}
          aoMarcarDia={(iso) => mudarVideo({ data: iso })}
        />
      </div>

      <div className="pt-card cv-planejamento">
        <b>
          {UNIDADES[Math.floor(selecionado / 4)]} · semana {(selecionado % 4) + 1}
        </b>
        <div className="cv-campos">
          <label className="cv-campo cv-campo-largo">
            <span>Ideia do vídeo</span>
            <input className="entrada" value={video.ideia} onChange={(e) => mudarVideo({ ideia: e.target.value })} placeholder="O que vai gravar" />
          </label>
          <label className="cv-campo">
            <span>Dia de gravar</span>
            <input className="entrada" type="date" value={video.data} onChange={(e) => mudarVideo({ data: e.target.value })} />
          </label>
          <label className="cv-campo">
            <span>Gravar com quem</span>
            <input className="entrada" value={video.comQuem} onChange={(e) => mudarVideo({ comQuem: e.target.value })} placeholder="Nome da pessoa" />
          </label>
          <label className="cv-campo cv-campo-largo">
            <span>Link do vídeo postado</span>
            <input className="entrada" value={video.link} onChange={(e) => mudarVideo({ link: e.target.value })} placeholder="Cola o link do Instagram" inputMode="url" />
          </label>
        </div>
        <div className="cv-acoes">
          <button
            type="button"
            className="btn btn-secundario"
            aria-pressed={video.mensagemEnviada}
            data-ativo={video.mensagemEnviada || undefined}
            onClick={() => mudarVideo({ mensagemEnviada: !video.mensagemEnviada })}
          >
            {video.mensagemEnviada ? 'Mensagem enviada' : 'Já mandei mensagem?'}
          </button>
          <button
            type="button"
            className="btn btn-primario"
            aria-pressed={video.feito}
            onClick={() => mudarVideo({ feito: !video.feito })}
          >
            {video.feito ? 'Postado' : 'Marcar postado'}
          </button>
          {video.link.trim() && (
            <a className="btn btn-fantasma" href={video.link.trim()} target="_blank" rel="noreferrer">
              Abrir vídeo
            </a>
          )}
        </div>
      </div>

      <div className="pt-card">
        <BolinhasLimite
          titulo="Bônus do Matheus"
          apoio="Limite de 2 por mês · decisão dele"
          valor={mes.bonus}
          maximo={2}
          aoMudar={(bonus) => atualizar((m) => ({ ...m, bonus }))}
        />
        <BolinhasLimite
          titulo="Artes de cortesia"
          apoio="Limite de 4 por mês · passou disso, é extra"
          valor={mes.artes}
          maximo={4}
          aoMudar={(artes) => atualizar((m) => ({ ...m, artes }))}
        />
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
}: {
  ideias: ReturnType<typeof useContratoBoha>['contrato']['ideias']
  atualizarIdeias: ReturnType<typeof useContratoBoha>['atualizarIdeias']
  novaIdeiaId: () => string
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
            <input className="entrada" value={form.comQuem} onChange={(e) => setForm({ ...form, comQuem: e.target.value })} placeholder="Nome da pessoa" />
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
              <b>{unidade}</b>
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
  const { contrato, atualizarMes, atualizarIdeias, novaIdeiaId } = useContratoBoha()
  const [aba, setAba] = useState<Aba>('conteudo')
  const [chaveMes, setChaveMes] = useState(mesInicial)
  const mes = useMemo(() => normalizarMes(contrato.meses[chaveMes]), [contrato.meses, chaveMes])
  const atualizar = (mudar: (m: MesContrato) => MesContrato) => atualizarMes(chaveMes, mudar)
  const precisaMes = aba !== 'contrato' && aba !== 'ideias'

  return (
    <div className="pt-tela cv-tela">
      <div className="pt-card cv-cabecalho">
        <div className="pt-card-topo">
          <div>
            <span className="cv-kicker">Contrato vivo</span>
            <b className="cv-cliente">Boha Fitness</b>
          </div>
          <span className="cv-valor">R$ 1.500/mês</span>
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
        {aba === 'conteudo' && <AbaConteudo chave={chaveMes} mes={mes} atualizar={atualizar} />}
        {aba === 'ideias' && <AbaIdeias ideias={contrato.ideias} atualizarIdeias={atualizarIdeias} novaIdeiaId={novaIdeiaId} />}
        {aba === 'trafego' && <AbaTrafego mes={mes} atualizar={atualizar} />}
        {aba === 'tarefas' && <AbaTarefas mes={mes} atualizar={atualizar} />}
      </Secao>
    </div>
  )
}
