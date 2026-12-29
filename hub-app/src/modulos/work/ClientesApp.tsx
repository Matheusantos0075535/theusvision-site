import { Link, Route, Routes } from 'react-router-dom'
import { Secao, ShellModulo } from '../../components/compartilhado/ShellModulo'
import '../dia/dia.css'
import '../prototipo/prototipo.css'
import ContratoVivo, { LogoCliente } from './contrato/ContratoVivo'
import Hosana, { LogoHosana } from './contrato/Hosana'
import Estrelar, { LogoEstrelar } from './contrato/Estrelar'
import { IDENTIDADE_ESTRELAR } from './contrato/estrelar-dados'
import { IDENTIDADE_HOSANA } from './contrato/hosana-dados'
import { IDENTIDADE_BOHA } from './contrato/dados'
import './contrato/contrato.css'
import { CLIENTES, ClienteDetalhe } from './ClienteDetalhe'

/**
 * Central dos 3 fixos (aprovado 2026-12-29): logo oficial, nome e valor.
 * Escopo, calendário e próxima tarefa moram dentro de cada cliente —
 * nada de aba antiga (Contrato vivo/Entregas/Mensagens) protagonizando.
 * As telas de contrato seguem acessíveis pelo botão dentro do cliente;
 * dados antigos continuam salvos, só não aparecem aqui.
 */
function Clientes() {
  return (
    <div className="pt-tela">
      <Secao titulo="Clientes fixos">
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
        </Link>
      </Secao>
    </div>
  )
}

export default function ClientesApp() {
  return (
    <ShellModulo titulo="Clientes" abas={[]}>
      <div style={{ height: 12 }} />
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
