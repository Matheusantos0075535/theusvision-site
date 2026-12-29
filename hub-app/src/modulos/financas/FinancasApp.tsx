import { Route, Routes } from 'react-router-dom'
import { ShellModulo } from '../../components/compartilhado/ShellModulo'
import '../dia/dia.css'
import '../prototipo/prototipo.css'
import { FinProvider } from './dados'
import './financas.css'
import { Dividas } from './telas/Dividas'
import { Fixas } from './telas/Fixas'
import { Freio } from './telas/Freio'
import { Futuro } from './telas/Futuro'
import { Mes } from './telas/Mes'
import { Resumo } from './telas/Resumo'

/**
 * Finanças enxuta (aprovado 2026-12-29): o Resumo é a tela.
 * Mês/Fixas/Freio/Dívidas/Futuro são limbo — rotas e dados preservados,
 * sem aba protagonizando. Lançamento é pelo chat, sem formulário na frente.
 */
try {
  localStorage.removeItem('tv-proto-financas')
} catch {
  /* sem armazenamento */
}

export default function FinancasApp() {
  return (
    <ShellModulo titulo="Finanças" abas={[]}>
      <FinProvider>
        <Routes>
          <Route index element={<Resumo />} />
          <Route path="mes" element={<Mes />} />
          <Route path="fixas" element={<Fixas />} />
          <Route path="freio" element={<Freio />} />
          <Route path="dividas" element={<Dividas />} />
          <Route path="metas" element={<Futuro />} />
          <Route path="*" element={<Resumo />} />
        </Routes>
      </FinProvider>
    </ShellModulo>
  )
}
