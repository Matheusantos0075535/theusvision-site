import { Check } from 'lucide-react'
import { Carregando, ErroCarregar, ShellModulo, Secao } from '../../components/compartilhado/ShellModulo'
import { useDesfazer } from '../../components/ui/Desfazer'
import { useBlocos } from '../../hub/inicio/Hoje'
import '../dia/dia.css'
import '../prototipo/prototipo.css'
import { semAcento } from '../../lib/rotaDestino'
import { tocar } from '../../lib/som'
import './dieta.css'

/**
 * Dieta pela despensa (aprovado 2026-12-29), sem tabela nova:
 * - Refeições prováveis do dia = dia_blocos de hoje com etiqueta "Dieta"
 *   (ou título de refeição), que o Muse estipula pelo chat a partir do
 *   que o Matheus fala que tem em casa. Ele só marca feito.
 * - Despensa = dia_blocos sem dia (dia=null) com etiqueta "Despensa",
 *   atualizada pelo chat. Sem inventar dieta fechada: vazio é vazio.
 */
export default function DietaApp() {
  const { hoje, blocos, etiquetas, erro, recarregar, marcar } = useBlocos()
  const { mostrar, elemento } = useDesfazer()
  // Etiqueta manda primeiro; título só sem etiqueta conflitante.
  // Comparação sem acento e com trim (" Café da Manhã " = cafe da manha).
  const nomeEt = (ids: string[]) => ids.map((id) => etiquetas.find((e) => e.id === id)?.nome).filter(Boolean).map((n) => semAcento(n as string))
  const refeicoes = (blocos ?? []).filter((b) => {
    if (b.dia !== hoje) return false
    const ets = nomeEt(b.etiquetas)
    if (ets.includes('despensa')) return false
    if (ets.includes('dieta')) return true
    return /cafe da manha|almoco|jantar|lanche|refeicao/.test(semAcento(b.titulo))
  })
    .sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99') || a.ordem - b.ordem)
  const despensa = (blocos ?? []).filter((b) => !b.dia && nomeEt(b.etiquetas).includes('despensa'))
  const alternar = async (id: string, titulo: string, feito: boolean) => {
    tocar(feito ? 'desmarcar' : 'marcar')
    if (await marcar(id, !feito)) {
      mostrar(feito ? `Reaberto: ${titulo}` : `Feito: ${titulo}`, () => void marcar(id, feito))
    }
  }
  return (
    <ShellModulo titulo="Dieta" abas={[]}>
      <div className="pt-tela">
        {erro ? <ErroCarregar mensagem="Não consegui carregar a dieta agora." tentar={() => void recarregar()} /> : blocos === null ? <Carregando /> : (<>
        <Secao titulo="Refeições de hoje">
          {refeicoes.length === 0 ? (
            <p className="vazio">Nenhuma refeição pra hoje.</p>
          ) : (
            <ul className="dieta-lista">
              {refeicoes.map((b) => (
                <li key={b.id} className={b.feito ? 'plano-item feito' : 'plano-item'}>
                  <button data-sem-som className="plano-check" onClick={() => void alternar(b.id, b.titulo, b.feito)} aria-label={b.feito ? `Reabrir ${b.titulo}` : `Marcar feito: ${b.titulo}`} aria-pressed={b.feito}>
                    {b.feito && <Check aria-hidden />}
                  </button>
                  <span className="plano-texto"><b>{b.titulo}</b>{b.hora && <small>{b.hora.slice(0, 5)}</small>}</span>
                  <i className="led" data-verde={b.feito || undefined} aria-hidden />
                </li>
              ))}
            </ul>
          )}
        </Secao>
        <Secao titulo="Despensa">
          {despensa.length === 0
            ? <p className="vazio">Nada na despensa.</p>
            : <ul className="dieta-despensa">{despensa.map((b) => <li key={b.id}>{b.titulo}</li>)}</ul>}
        </Secao>
        </>)}
      </div>
      {elemento}
    </ShellModulo>
  )
}
