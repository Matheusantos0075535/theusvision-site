import { Route, Routes } from 'react-router-dom'
import { ShellModulo } from '../../components/compartilhado/ShellModulo'
import '../dia/dia.css'
import '../prototipo/prototipo.css'
import ContratoVivo from './contrato/ContratoVivo'
import Hosana from './contrato/Hosana'
import Estrelar from './contrato/Estrelar'
import './contrato/contrato.css'
import './cliente-detalhe.css'
import { CLIENTES, ClienteDetalhe } from './ClienteDetalhe'
import TrabalhoApp from './TrabalhoApp'

/**
 * Módulo Trabalho (31/12): abrir já mostra as pendentes de todos os
 * clientes em caixinhas recolhíveis separadas (inclusive sem data).
 * Entrar no cliente mostra as mesmas tarefas + pendências, editorial
 * e contrato. /clientes/* continua valendo como endereço antigo.
 */
export default function ClientesApp() {
  return (
    <ShellModulo titulo="Trabalho" abas={[]}>
      <Routes>
        <Route index element={<TrabalhoApp />} />
        <Route path="boha" element={<ClienteDetalhe cliente={CLIENTES[0]} />} />
        <Route path="estrelar" element={<ClienteDetalhe cliente={CLIENTES[1]} />} />
        <Route path="hosana" element={<ClienteDetalhe cliente={CLIENTES[2]} />} />
        <Route path="contrato-vivo" element={<ContratoVivo />} />
        <Route path="estrelar/contrato" element={<Estrelar />} />
        <Route path="hosana/contrato" element={<Hosana />} />
        <Route path="*" element={<TrabalhoApp />} />
      </Routes>
    </ShellModulo>
  )
}
