import { Route, Routes } from 'react-router-dom'
import { ShellModulo } from '../../components/compartilhado/ShellModulo'
import { DiaProvider } from './dados'
import './dia.css'
import { Execucao } from './Execucao'

/**
 * Caixa de Captura — modelo aprovado em 2026-12-29:
 * captura e planejamento acontecem no chat com o Muse; aqui é só executar.
 * Uma tela só, sem abas duplicadas. Rotas antigas caem na mesma execução
 * e nenhum dado existente é apagado.
 */
export default function DiaApp() {
  return (
    <ShellModulo titulo="Plano do dia" abas={[]}>
      <DiaProvider>
        <Routes>
          <Route path="*" element={<Execucao />} />
        </Routes>
      </DiaProvider>
    </ShellModulo>
  )
}
