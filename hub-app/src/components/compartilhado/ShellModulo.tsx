import { ChevronLeft, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { BotaoSom } from '../ui/BotaoSom'
import { BarraInferior } from '../../hub/BarraInferior'
import { useRegistrarUso } from '../../lib/uso'
import './compartilhado.css'

export type Aba = { para: string; rotulo: string; icone: LucideIcon; fim?: boolean }

export function ShellModulo({
  titulo,
  direita,
  abas,
  children,
}: {
  titulo: string
  direita?: ReactNode
  abas: Aba[]
  children: ReactNode
}) {
  useRegistrarUso()
  return (
    <div className="shell">
      <div className="fita" />
      <header className="shell-topo">
        <Link to="/" className="shell-voltar" aria-label="Voltar para o Hub">
          <ChevronLeft aria-hidden />
          <span>Hub</span>
        </Link>
        <h1 className="shell-titulo">{titulo}</h1>
        <div className="shell-direita">
          <BotaoSom />
          {direita}
        </div>
      </header>
      {abas.length > 0 && (
        // Abas internas do módulo no topo, em pílulas. Antes eram uma
        // segunda barra fixa embaixo (.shell-nav), duplicando e ficando
        // atrás da BarraInferior aprovada — que é a única barra de baixo.
        // Estilos inline porque compartilhado.css está fora desta área;
        // .shell-nav/.shell-aba lá ficaram mortos e podem sair.
        <nav
          aria-label={`Navegação de ${titulo}`}
          style={{
            display: 'flex',
            gap: 8,
            maxWidth: 640,
            margin: '0 auto',
            padding: '12px var(--margem, 16px) 0',
            overflowX: 'auto',
            scrollbarWidth: 'none',
          }}
        >
          {abas.map(({ para, rotulo, icone: Icone, fim }) => (
            <NavLink
              key={para}
              to={para}
              end={fim}
              style={({ isActive }) => ({
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                minHeight: 44,
                padding: '0 14px',
                borderRadius: 999,
                border: '1px solid var(--borda, rgba(196,181,253,.35))',
                background: isActive ? '#fff' : 'transparent',
                color: isActive ? '#150240' : 'var(--texto-2, #c9c2e8)',
                fontSize: 13.5,
                fontWeight: 750,
                textDecoration: 'none',
                whiteSpace: 'nowrap',
                flex: 'none',
              })}
            >
              <Icone aria-hidden size={17} />
              <span>{rotulo}</span>
            </NavLink>
          ))}
        </nav>
      )}
      <main className="shell-miolo">{children}</main>
      <BarraInferior />
    </div>
  )
}

export function Secao({ titulo, acao, children }: { titulo?: string; acao?: ReactNode; children: ReactNode }) {
  return (
    <section className="secao">
      {(titulo || acao) && (
        <div className="secao-topo">
          {titulo && <h2>{titulo}</h2>}
          {acao}
        </div>
      )}
      {children}
    </section>
  )
}

export function Carregando() {
  return (
    <div className="bloco-carregando" role="status" aria-label="Carregando">
      <span className="giro" />
    </div>
  )
}

export function ErroCarregar({ mensagem, tentar }: { mensagem: string; tentar: () => void }) {
  return (
    <div className="bloco-erro" role="alert">
      <p>{mensagem}</p>
      <button className="btn btn-secundario" onClick={tentar}>
        Tentar de novo
      </button>
    </div>
  )
}
