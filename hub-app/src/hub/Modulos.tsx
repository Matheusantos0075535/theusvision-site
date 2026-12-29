import { Bookmark, ChevronRight, Gauge, PenLine, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Link } from 'react-router-dom'
import { ShellModulo } from '../components/compartilhado/ShellModulo'
import { GRUPOS, MODULOS, ROTULO_MODO, type Modo } from './modulos'
import { ICONE_TREINO_ECLIPSE } from '../modulos/treino/iconeEclipse'
import './modulos-tela.css'

/**
 * Tela Módulos (/modulos): o limbo categorizado. Tudo que existe continua
 * alcançável aqui — nada apagado — sem a grade antiga protagonizando o Hoje.
 * Diário e Visão do trabalho não estão em MODULOS (não são cards do painel),
 * mas têm rota e entram na lista para não ficarem órfãos.
 */
type Item = { rota: string; nome: string; categoria: string; icone: LucideIcon }

const EXTRAS: Record<string, Item[]> = {
  // grupo id -> itens fora de MODULOS
  pilares: [{ rota: '/diario', nome: 'Diário', categoria: 'Escrita', icone: PenLine }],
  'w-operacao': [{ rota: '/visao', nome: 'Visão do trabalho', categoria: 'Painel', icone: Gauge }],
}

const MODOS: Modo[] = ['pessoal', 'work', 'creative']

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
    <section className="modulos-modo" aria-label="Biblioteca de lembranças">
      <h2>Biblioteca de lembranças</h2>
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
                  {itens.map(({ rota, nome, categoria, icone: Icone }) => (
                    <li key={rota}>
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
                  ))}
                </ul>
              </div>
            )
          })}
        </section>
      ))}
      <Biblioteca />
    </ShellModulo>
  )
}
