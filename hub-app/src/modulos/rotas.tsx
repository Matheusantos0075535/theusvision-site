import { Component, lazy, Suspense, type ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { recarregarUmaVez } from '../lib/chunk'

/** Chunk antigo (deploy novo) não pode travar o módulo: recarrega uma
 *  vez pra pegar o mapa novo; se já recarregou, mostra saída manual. */
class LimiteModulo extends Component<{ children: ReactNode }, { falhou: boolean }> {
  state = { falhou: false }
  static getDerivedStateFromError() { return { falhou: true } }
  componentDidCatch() { recarregarUmaVez() }
  render() {
    if (!this.state.falhou) return this.props.children
    return (
      <div className="carregando" role="alert">
        <p>Atualizei o Hub e esta tela ficou na versão antiga.</p>
        <button type="button" onClick={() => window.location.reload()}>Recarregar</button>
      </div>
    )
  }
}

const TreinoApp = lazy(() => import('./treino/TreinoApp'))
const DietaApp = lazy(() => import('./dieta/DietaApp'))
const IdeiasApp = lazy(() => import('./ideias/IdeiasApp'))
const FinancasApp = lazy(() => import('./financas/FinancasApp'))
const CasaApp = lazy(() => import('./casa/CasaApp'))
const EstudosApp = lazy(() => import('./estudos/EstudosApp'))
const ClientesApp = lazy(() => import('./work/ClientesApp'))
const ReceitaApp = lazy(() => import('./work/ReceitaApp'))
const ProcessosApp = lazy(() => import('./work/ProcessosApp'))
const DnsmkApp = lazy(() => import('./dnsmk/DnsmkApp'))
const LeituraApp = lazy(() => import('./leitura/LeituraApp'))
const StudioApp = lazy(() => import('./studio/StudioApp'))
const DiarioApp = lazy(() => import('../diario/DiarioApp'))
const Modulos = lazy(() => import('../hub/Modulos'))
const VisaoApp = lazy(() => import('./work/VisaoApp'))

function Lento({ children }: { children: ReactNode }) {
  return (
    <LimiteModulo>
      <Suspense
        fallback={
          <div className="carregando" role="status" aria-label="Carregando">
            <span className="giro" />
          </div>
        }
      >
        {children}
      </Suspense>
    </LimiteModulo>
  )
}

export const ROTAS_MODULOS: { caminho: string; elemento: ReactNode }[] = [
  { caminho: '/dia/*', elemento: <Navigate to="/" replace /> },
  { caminho: '/treino/*', elemento: <Lento><TreinoApp /></Lento> },
  { caminho: '/dieta', elemento: <Lento><DietaApp /></Lento> },
  { caminho: '/ideias/*', elemento: <Lento><IdeiasApp /></Lento> },
  { caminho: '/financas/*', elemento: <Lento><FinancasApp /></Lento> },
  { caminho: '/casa/*', elemento: <Lento><CasaApp /></Lento> },
  { caminho: '/estudos/*', elemento: <Lento><EstudosApp /></Lento> },
  { caminho: '/trabalho/*', elemento: <Lento><ClientesApp /></Lento> },
  { caminho: '/clientes/*', elemento: <Lento><ClientesApp /></Lento> },
  { caminho: '/receita/*', elemento: <Lento><ReceitaApp /></Lento> },
  { caminho: '/construcao/*', elemento: <Lento><ProcessosApp /></Lento> },
  { caminho: '/dnsmk/*', elemento: <Lento><DnsmkApp /></Lento> },
  { caminho: '/leitura/*', elemento: <Lento><LeituraApp /></Lento> },
  { caminho: '/studio/*', elemento: <Lento><StudioApp /></Lento> },
  // O diário não é um módulo (não aparece na grade): é uma função do Hub.
  { caminho: '/diario/*', elemento: <Lento><DiarioApp /></Lento> },
  // Tela própria de Módulos (limbo categorizado); a barra aponta para cá,
  // não mais para a grade antiga em /#modulos.
  { caminho: '/modulos', elemento: <Lento><Modulos /></Lento> },
  // Visão do trabalho existia sem rota (órfã); volta pelo limbo /modulos.
  { caminho: '/visao/*', elemento: <Lento><VisaoApp /></Lento> },
]
