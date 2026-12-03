import { CalendarCheck, Columns3, ListChecks, NotebookPen } from 'lucide-react'
import { Route, Routes } from 'react-router-dom'
import { ShellModulo } from '../../components/compartilhado/ShellModulo'
import { DiaProvider } from './dados'
import { PomodoroProvider } from './Pomodoro'
import './dia.css'
import { Despejo } from './telas/Despejo'
import { Plano } from './plano/Plano'
import { Hoje } from './telas/Hoje'
import { Rotinas } from './telas/Rotinas'

const ABAS = [
  { para: '/dia', rotulo: 'Plano', icone: Columns3, fim: true },
  { para: '/dia/hoje', rotulo: 'Hoje', icone: CalendarCheck },
  { para: '/dia/despejo', rotulo: 'Despejo', icone: NotebookPen },
  { para: '/dia/rotinas', rotulo: 'Rotinas', icone: ListChecks },
]

export default function DiaApp() {
  return (
    <ShellModulo titulo="Caixa de Captura" abas={ABAS}>
      <DiaProvider>
        <PomodoroProvider>
        <Routes>
          <Route index element={<Plano />} />
          <Route path="hoje" element={<Hoje />} />
          <Route path="despejo" element={<Despejo />} />
          <Route path="rotinas" element={<Rotinas />} />
          <Route path="*" element={<Plano />} />
        </Routes>
        </PomodoroProvider>
      </DiaProvider>
    </ShellModulo>
  )
}
