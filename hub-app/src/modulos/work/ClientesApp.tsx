import { ClipboardList, FileText, MessageSquareText, Users } from 'lucide-react'
import { Link, Route, Routes } from 'react-router-dom'
import { Secao, ShellModulo } from '../../components/compartilhado/ShellModulo'
import { diferencaDias, formatarDataCurta, hojeBrasiliaIso } from '../../lib/tempo'
import '../dia/dia.css'
import '../prototipo/prototipo.css'
import ContratoVivo, { LogoCliente } from './contrato/ContratoVivo'
import Hosana, { LogoHosana } from './contrato/Hosana'
import Estrelar, { LogoEstrelar } from './contrato/Estrelar'
import { IDENTIDADE_ESTRELAR } from './contrato/estrelar-dados'
import { IDENTIDADE_HOSANA } from './contrato/hosana-dados'
import { IDENTIDADE_BOHA } from './contrato/dados'
import './contrato/contrato.css'
import { STATUS_ENTREGA, useWork } from './dados'
import { CLIENTES, ClienteDetalhe } from './ClienteDetalhe'

type Ctx = ReturnType<typeof useWork>

function prazoTexto(p?: string) {
  if (!p) return 'sem prazo'
  const d = diferencaDias(p, hojeBrasiliaIso())
  if (d < 0) return `atrasada ${Math.abs(d)}d`
  if (d === 0) return 'hoje'
  if (d === 1) return 'amanhã'
  return d < 7 ? `em ${d} dias` : formatarDataCurta(p)
}

/** Só clientes fixos, cada um com seu Contrato vivo e sua identidade. Dados antigos continuam salvos, só não aparecem. */
function Clientes() {
  return (
    <div className="pt-tela">
      <Secao titulo="Quem precisa de você?">
        <Link
          to="/clientes/boha"
          className="pt-card wk-cliente cv-card-cliente"
          style={{ textDecoration: 'none', ['--cor-cliente' as string]: IDENTIDADE_BOHA.cor, background: IDENTIDADE_BOHA.fundo }}
        >
          <div className="cv-cabecalho-topo">
            <LogoCliente className="cv-logo-card" />
            <b className="cv-card-nome">{IDENTIDADE_BOHA.nome}</b>
            <span className="cv-valor">R$ 1.500/mês</span>
          </div>
          <small>3 unidades · Santa Tereza, Casa Branca e Macedônia</small>
          <small>Contrato vivo: escopo por escrito, calendário editorial, tráfego e tarefas mensais.</small>
          <span className="wk-mini">
            <span className="pt-tag">1 vídeo/semana/unidade</span>
            <span className="pt-tag">Campanhas rodando</span>
            <span className="pt-tag">Fora do escopo visível</span>
          </span>
        </Link>
        <Link
          to="/clientes/hosana"
          className="pt-card wk-cliente cv-card-cliente cv-card-hosana"
          style={{ textDecoration: 'none', ['--cor-cliente' as string]: IDENTIDADE_HOSANA.cor, background: IDENTIDADE_HOSANA.fundo, marginTop: 12 }}
        >
          <div className="cv-cabecalho-topo">
            <LogoHosana className="cv-logo-card" />
            <b className="cv-card-nome">{IDENTIDADE_HOSANA.nome}</b>
            <span className="cv-valor">R$ 600/mês</span>
          </div>
          <small>Odontologia estética e harmonização facial</small>
          <small>Contrato vivo: escopo por escrito, calendário editorial e tarefas mensais.</small>
          <span className="wk-mini">
            <span className="pt-tag">4 reels + 4 carrosséis/mês</span>
            <span className="pt-tag">6 carrosséis na estreia</span>
            <span className="pt-tag">1 dia de gravação</span>
          </span>
        </Link>
        <Link
          to="/clientes/estrelar"
          className="pt-card wk-cliente cv-card-cliente cv-card-estrelar"
          style={{ textDecoration: 'none', ['--cor-cliente' as string]: IDENTIDADE_ESTRELAR.cor, marginTop: 12 }}
        >
          <div className="cv-cabecalho-topo">
            <LogoEstrelar className="cv-logo-card" />
            <b className="cv-card-nome">{IDENTIDADE_ESTRELAR.nome}</b>
            <span className="cv-valor">R$ 700/mês</span>
          </div>
          <small>Perfumaria e cosméticos · Aline na frente da câmera</small>
          <small>Contrato vivo: escopo por escrito, calendário editorial e tarefas mensais.</small>
          <span className="wk-mini">
            <span className="pt-tag">4 memes + 4 vídeos sérios/mês</span>
            <span className="pt-tag">Turbinações</span>
            <span className="pt-tag">Catálogo Stoqui: decidir</span>
          </span>
        </Link>
      </Secao>
    </div>
  )
}

function Semana({ ctx }: { ctx: Ctx }) {
  const { w } = ctx
  const hoje = hojeBrasiliaIso()
  const todas = w.clientes.flatMap((c) => c.entregas.filter((e) => e.status !== 'entregue').map((e) => ({ c, e })))
  const grupos: [string, typeof todas][] = [
    ['Atrasadas', todas.filter((x) => x.e.prazo && x.e.prazo < hoje)],
    ['Hoje e amanhã', todas.filter((x) => x.e.prazo && diferencaDias(x.e.prazo, hoje) >= 0 && diferencaDias(x.e.prazo, hoje) <= 1)],
    ['Esta semana', todas.filter((x) => x.e.prazo && diferencaDias(x.e.prazo, hoje) >= 2 && diferencaDias(x.e.prazo, hoje) <= 7)],
    ['Depois', todas.filter((x) => x.e.prazo && diferencaDias(x.e.prazo, hoje) > 7)],
    ['Sem prazo', todas.filter((x) => !x.e.prazo)],
  ]
  return (
    <div className="pt-tela">
      <p className="dia-apoio">Todas as entregas abertas de todos os clientes, pela urgência. Tipo 2 (entrega de cliente) vai no Bloco 2 do dia, com o prazo visível.</p>
      {grupos.map(([t, l]) =>
        l.length ? (
          <Secao key={t} titulo={`${t} · ${l.length}`}>
            <div className="pt-card">
              <ul className="pt-linhas">
                {l
                  .sort((a, b) => (a.e.prazo ?? '9').localeCompare(b.e.prazo ?? '9'))
                  .map(({ c, e }) => (
                    <li key={e.id} className="pt-linha">
                      <span>
                        <b>{e.titulo}</b>
                        <small>
                          {c.nome} · {prazoTexto(e.prazo)} · {STATUS_ENTREGA.find((s) => s.id === e.status)?.rotulo}
                        </small>
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          </Secao>
        ) : null,
      )}
      {todas.length === 0 && <p className="vazio">Nenhuma entrega aberta. Aproveite para prospectar.</p>}
    </div>
  )
}

const MENSAGENS = [
  { t: 'Confirmação de recebimento', x: 'Oi! Recebi aqui, obrigado. Já vou olhar e te confirmo o prazo ainda hoje.' },
  { t: 'Prazo', x: 'Consigo te entregar até [dia] às [hora]. Se algo mudar, aviso antes.' },
  { t: 'Envio para aprovação', x: 'Segue o material para você aprovar: [link]. Qualquer ajuste, me fala por aqui e eu corrijo.' },
  { t: 'Cobrança gentil', x: 'Oi! Passando para lembrar do pagamento de [referência], com vencimento em [data]. Se já fez, pode desconsiderar. Obrigado!' },
]

function Mensagens() {
  return (
    <div className="pt-tela">
      <p className="dia-apoio">Mensagens-padrão economizam decisão: responder um cliente vira uma tarefa de 2 minutos, não algo que você adia por dois dias. Toque para copiar.</p>
      <ul className="pt-cards">
        {MENSAGENS.map((m) => (
          <li key={m.t} className="pt-card">
            <b>{m.t}</b>
            <small>{m.x}</small>
            <button className="btn btn-secundario" onClick={() => void navigator.clipboard?.writeText(m.x)}>
              Copiar
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

const ABAS = [
  { para: '/clientes', rotulo: 'Clientes', icone: Users, fim: true },
  { para: '/clientes/contrato-vivo', rotulo: 'Contrato vivo', icone: FileText },
  { para: '/clientes/entregas', rotulo: 'Entregas', icone: ClipboardList },
  { para: '/clientes/mensagens', rotulo: 'Mensagens', icone: MessageSquareText },
]

export default function ClientesApp() {
  const ctx = useWork()
  return (
    <ShellModulo titulo="Clientes e entregas" abas={ABAS}>
      <div style={{ height: 12 }} />
      <Routes>
        <Route index element={<Clientes />} />
        <Route path="boha" element={<ClienteDetalhe cliente={CLIENTES[0]} />} />
        <Route path="hosana" element={<ClienteDetalhe cliente={CLIENTES[2]} />} />
        <Route path="estrelar" element={<ClienteDetalhe cliente={CLIENTES[1]} />} />
        <Route path="contrato-vivo" element={<ContratoVivo />} />
        <Route path="hosana/contrato" element={<Hosana />} />
        <Route path="estrelar/contrato" element={<Estrelar />} />
        <Route path="entregas" element={<Semana ctx={ctx} />} />
        <Route path="mensagens" element={<Mensagens />} />
        <Route path="*" element={<Clientes />} />
      </Routes>
    </ShellModulo>
  )
}
