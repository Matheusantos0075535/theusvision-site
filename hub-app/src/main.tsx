import './lib/inicioDaUrl'
import { instalarRecuperacaoChunk } from './lib/chunk'
import { instalarSomGlobal } from './lib/som'
import { aplicarTamanho } from './lib/preferencias'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App } from './App'
import { ToastProvider } from './components/ui/Toast'
import { AuthProvider } from './hub/auth'
import './styles/tokens.css'
import './styles/base.css'

aplicarTamanho()
instalarSomGlobal()
instalarRecuperacaoChunk()

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <AuthProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
