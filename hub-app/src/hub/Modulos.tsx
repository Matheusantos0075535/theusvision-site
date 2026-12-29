import { Bookmark, ChevronRight, Gauge, PenLine, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Link } from 'react-router-dom'
import { ShellModulo } from '../components/compartilhado/ShellModulo'
import { GRUPOS, MODULOS, ROTULO_MODO, type Modo } from './modulos'
import { ICONE_TREINO_ECLIPSE } from '../modulos/treino/iconeEclipse'
import { Resisti } from '../modulos/dnsmk/Resisti'
import type { EstadoDnsmk } from '../modulos/dnsmk/dados'
import './modulos-tela.css'

/**
 * Tela Módulos (/modulos), igual ao protótipo aprovado: kicker + H1 no corpo,
 * Biblioteca de lembranças primeiro, cartão DuoNoSmkg com "Resisti hoje",
 * módulos em linhas escuras translúcidas (branco só executável) e limbo
 * recolhido "Ideias anteriores" no fim. Tudo que existe continua alcançável
 * aqui — nada apagado.
 * Diário e Visão do trabalho não estão em MODULOS (não são cards do painel),
 * mas têm rota: moram no limbo para não ficarem órfãos.
 * DuoNoSmkg sai da lista porque o cartão acima já leva ao módulo (/dnsmk).
 */
type Item = { rota: string; nome: string; categoria: string; icone: LucideIcon }

const LIMBO: Item[] = [
  { rota: '/diario', nome: 'Diário', categoria: 'Escrita', icone: PenLine },
  { rota: '/visao', nome: 'Visão do trabalho', categoria: 'Painel', icone: Gauge },
]

const MODOS: Modo[] = ['pessoal', 'work', 'creative']

function LinhaModulo({ rota, nome, categoria, icone: Icone }: Item) {
  return (
    <li>
      <Link to={rota} className="modulos-item">
        <span className="modulos-icone">
          {rota === '/treino'
            ? <img className="modulos-icone-treino" src={ICONE_TREINO_ECLIPSE} alt="" aria-hidden />
            : <Icone aria-hidden size={20} />}
        </span>
        <span className="modulos-texto">
          <b>{nome}</b>
        </span>
        <span className="modulos-categoria">{categoria}</span>
        <ChevronRight aria-hidden size={18} className="modulos-seta" />
      </Link>
    </li>
  )
}

/** Biblioteca de lembranças (protótipo): stories salvos pelo bookmark. */
function Biblioteca() {
  const [salvos, setSalvos] = useState<string[] | null>(null)
  useEffect(() => {
    let vivo = true
    supabase.from('dia_despejo').select('texto, criado_em')
      .ilike('texto', 'Salvo do story:%').order('criado_em', { ascending: false }).limit(30)
      .then((r) => {
        if (!vivo) return
        setSalvos(r.error ? [] : (r.data as { texto: string }[]).map((x) => x.texto.replace(/^Salvo do story:\s*/, '')))
      })
    return () => { vivo = false }
  }, [])
  return (
    <section className="modulos-secao" aria-label="Biblioteca de lembranças">
      <h2 className="modulos-titulo-secao">Biblioteca de lembranças</h2>
      {salvos === null ? null : salvos.length === 0 ? (
        <p className="modulos-vazio">Nada salvo ainda. O bookmark do story guarda aqui.</p>
      ) : (
        <ul className="modulos-lembrancas">
          {salvos.map((s, i) => (
            <li key={i}><Bookmark aria-hidden size={16} /><span>{s}</span></li>
          ))}
        </ul>
      )}
    </section>
  )
}

/**
 * Cartão DuoNoSmkg (protótipo): placar real + "Resisti hoje" reusando o
 * componente Resisti do módulo dnsmk — mesma RPC (dnsmk_resistir), mesmas
 * tags opcionais, nenhuma regra de freeze duplicada aqui. Em dia de
 * recaída/congelamento o registro some, igual à tela Hoje do dnsmk.
 * Sem jornada ou sem carregar, o cartão só navega pro módulo.
 */
function CartaoDuo() {
  const [estado, setEstado] = useState<EstadoDnsmk | null>(null)
  const [falhou, setFalhou] = useState(false)
  useEffect(() => {
    let vivo = true
    supabase.rpc('dnsmk_estado').then((r) => {
      if (!vivo) return
      if (r.error) setFalhou(true)
      else setEstado(r.data as EstadoDnsmk)
    })
    return () => { vivo = false }
  }, [])
  const comJornada = estado?.tem_jornada === true
  const desde = comJornada && estado.inicio_sequencia
    ? `desde ${estado.inicio_sequencia.slice(8, 10)}/${estado.inicio_sequencia.slice(5, 7)}`
    : null
  return (
    <section className="modulos-secao" aria-label="DuoNoSmkg">
      <h2 className="modulos-titulo-secao">DuoNoSmkg</h2>
      <div className="modulos-duo">
        <span className="modulos-duo-rotulo">Placar</span>
        <span className="modulos-duo-numero">
          {comJornada ? estado.sequencia_atual : '—'}<span className="modulos-duo-unidade"> dias</span>
        </span>
        <span className="modulos-duo-sub">
          {falhou ? 'Não carregou' : !estado ? 'Carregando…' : comJornada ? (desde ?? 'Dias sem fumar') : 'Comece sua jornada'}
        </span>
        {comJornada && !estado.recaida_hoje && !estado.congelado_hoje && <Resisti hoje={estado.hoje} />}
        {comJornada && estado.congelado_hoje && (
          <p className="modulos-duo-nota">Ofensiva congelada hoje — escolha consciente. A sequência não quebrou.</p>
        )}
        {comJornada && estado.recaida_hoje && (
          <p className="modulos-duo-nota">Hoje é dia de recomeço.</p>
        )}
        <Link to="/dnsmk" className="modulos-duo-abrir">Abrir DuoNoSmkg <ChevronRight aria-hidden size={16} /></Link>
      </div>
    </section>
  )
}

export default function Modulos() {
  return (
    <ShellModulo titulo="Módulos" abas={[]}>
      <div className="modulos-cabeca">
        <p className="modulos-kicker">Seu painel · Módulos</p>
        <h1 className="modulos-h1">Módulos</h1>
      </div>
      <Biblioteca />
      <CartaoDuo />
      {MODOS.map((modo) => (
        <section key={modo} className="modulos-modo" aria-label={ROTULO_MODO[modo]}>
          <h2>{ROTULO_MODO[modo]}</h2>
          {GRUPOS[modo].map((grupo) => {
            const itens: Item[] = MODULOS
              .filter((m) => m.grupo === grupo.id && m.rota && m.rota !== '/dnsmk')
              .map((m) => ({
                rota: m.rota!,
                nome: m.nome,
                categoria: m.categoria,
                icone: m.icone,
              }))
            if (itens.length === 0) return null
            return (
              <div key={grupo.id} className="modulos-grupo">
                {!grupo.semCabeca && <h3>{grupo.nome}</h3>}
                <ul>
                  {itens.map((item) => <LinhaModulo key={item.rota} {...item} />)}
                </ul>
              </div>
            )
          })}
        </section>
      ))}
      <details className="modulos-limbo">
        <summary><span className="modulos-limbo-tag">No limbo</span> Ideias anteriores</summary>
        <ul>
          {LIMBO.map((item) => <LinhaModulo key={item.rota} {...item} />)}
        </ul>
      </details>
    </ShellModulo>
  )
}
