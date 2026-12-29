import { ChevronRight, Gauge, PenLine, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ShellModulo } from '../components/compartilhado/ShellModulo'
import { GRUPOS, MODULOS, ROTULO_MODO, type Modo } from './modulos'
import './modulos-tela.css'

/**
 * Tela Módulos (/modulos): o limbo categorizado. Tudo que existe continua
 * alcançável aqui — nada apagado — sem a grade antiga protagonizando o Hoje.
 * Diário e Visão do trabalho não estão em MODULOS (não são cards do painel),
 * mas têm rota e entram na lista para não ficarem órfãos.
 */
type Item = { rota: string; nome: string; descricao: string; categoria: string; icone: LucideIcon }

const EXTRAS: Record<string, Item[]> = {
  // grupo id -> itens fora de MODULOS
  pilares: [{ rota: '/diario', nome: 'Diário', descricao: 'Escrever o dia, calendário e entradas.', categoria: 'Escrita', icone: PenLine }],
  'w-operacao': [{ rota: '/visao', nome: 'Visão do trabalho', descricao: 'Painel de entregas, pendências e caixa.', categoria: 'Painel', icone: Gauge }],
}

const MODOS: Modo[] = ['pessoal', 'work', 'creative']

export default function Modulos() {
  return (
    <ShellModulo titulo="Módulos" abas={[]}>
      {MODOS.map((modo) => (
        <section key={modo} className="modulos-modo" aria-label={ROTULO_MODO[modo]}>
          <h2>{ROTULO_MODO[modo]}</h2>
          {GRUPOS[modo].map((grupo) => {
            const itens: Item[] = [
              ...MODULOS.filter((m) => m.grupo === grupo.id && m.rota).map((m) => ({
                rota: m.rota!,
                nome: m.nome,
                descricao: m.descricao,
                categoria: m.categoria,
                icone: m.icone,
              })),
              ...(EXTRAS[grupo.id] ?? []),
            ]
            if (itens.length === 0) return null
            return (
              <div key={grupo.id} className="modulos-grupo">
                {!grupo.semCabeca && <h3>{grupo.nome}</h3>}
                <ul>
                  {itens.map(({ rota, nome, descricao, categoria, icone: Icone }) => (
                    <li key={rota}>
                      <Link to={rota} className="modulos-item">
                        <span className="modulos-icone">
                          <Icone aria-hidden size={20} />
                        </span>
                        <span className="modulos-texto">
                          <b>{nome}</b>
                          <small>{descricao}</small>
                        </span>
                        <span className="modulos-categoria">{categoria}</span>
                        <ChevronRight aria-hidden size={18} className="modulos-seta" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </section>
      ))}
    </ShellModulo>
  )
}
