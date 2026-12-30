import { Link, Route, Routes } from 'react-router-dom'
import { ShellModulo } from '../../components/compartilhado/ShellModulo'
import '../dia/dia.css'
import '../prototipo/prototipo.css'
import ContratoVivo from './contrato/ContratoVivo'
import Hosana from './contrato/Hosana'
import Estrelar from './contrato/Estrelar'
import './contrato/contrato.css'
import './cliente-detalhe.css'
import { CLIENTES, ClienteDetalhe } from './ClienteDetalhe'

/**
 * Central dos 3 fixos (protótipo aprovado 2026-12-29): kicker + H1 no
 * corpo e linhas escuras translúcidas — avatar 44px (logo/carinha sem
 * corte), nome, meta e valor laranja abaixo, chevron. Nada de cartão
 * com logo larga. Escopo, calendário e próxima tarefa moram dentro de
 * cada cliente; as telas de contrato seguem pelo botão lá dentro.
 */
function Clientes() {
  return (
    <div className="pt-tela">
      <header className="wk-cabeca">
        <p className="wk-kicker">Central · Clientes</p>
        <h1 className="wk-h1">Clientes</h1>
      </header>
      <div className="clientes-lista">
        {CLIENTES.map((c) => (
          <Link key={c.id} to={`/clientes/${c.id}`} className="cliente-linha">
            <span className="cliente-avatar" style={{ background: c.fundoLogo }}>
              <img src={c.logo} alt="" />
            </span>
            <span className="cliente-linha-texto">
              <b>{c.nome}</b>
              <small>{c.resumo}</small>
              <em>{c.valor}</em>
            </span>
            <em className="cliente-pendencias-badge">{c.pendencias.length} pendências</em>
            <span className="cliente-chevron" aria-hidden>›</span>
          </Link>
        ))}
      </div>
    </div>
  )
}

export default function ClientesApp() {
  return (
    <ShellModulo titulo="Clientes" abas={[]}>
      <Routes>
        <Route index element={<Clientes />} />
        <Route path="boha" element={<ClienteDetalhe cliente={CLIENTES[0]} />} />
        <Route path="estrelar" element={<ClienteDetalhe cliente={CLIENTES[1]} />} />
        <Route path="hosana" element={<ClienteDetalhe cliente={CLIENTES[2]} />} />
        <Route path="contrato-vivo" element={<ContratoVivo />} />
        <Route path="estrelar/contrato" element={<Estrelar />} />
        <Route path="hosana/contrato" element={<Hosana />} />
        <Route path="*" element={<Clientes />} />
      </Routes>
    </ShellModulo>
  )
}
