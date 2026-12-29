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
 * - Despensa atual = dia_blocos sem dia (dia=null) com etiqueta "Despensa",
 *   atualizada pelo chat. Vem primeiro, como no protótipo aprovado.
 * - Prováveis refeições de hoje = dia_blocos de hoje com etiqueta "Dieta"
 *   (ou título de refeição), que o Muse estipula pelo chat a partir do
 *   que o Matheus fala que tem em casa. Ele só marca feito.
 * Sem inventar dieta fechada: vazio é vazio.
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
  const feitas = refeicoes.filter((b) => b.feito).length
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
        <Secao titulo="Despensa atual">
          <div className="dieta-cartao">
            {despensa.length === 0
              ? <p className="vazio">Nada na despensa.</p>
              : <ul className="dieta-despensa">{despensa.map((b) => <li key={b.id}>{b.titulo}</li>)}</ul>}
          </div>
        </Secao>
        <Secao titulo="Prováveis refeições de hoje">
          <div className="dieta-cartao">
            {refeicoes.length === 0 ? (
              <p className="vazio">Nenhuma refeição pra hoje.</p>
            ) : (<>
              <ul className="dieta-lista">
                {refeicoes.map((b) => (
                  <li key={b.id} className={b.feito ? 'dieta-item feito' : 'dieta-item'}>
                    <i className="dieta-led" data-verde={b.feito || undefined} aria-hidden />
                    <span className="dieta-texto"><b>{b.titulo}</b>{b.hora && <small>{b.hora.slice(0, 5)}</small>}</span>
                    <button data-sem-som className="dieta-concluir" onClick={() => void alternar(b.id, b.titulo, b.feito)} aria-label={b.feito ? `Reabrir ${b.titulo}` : `Marcar feito: ${b.titulo}`} aria-pressed={b.feito}>
                      {b.feito ? <>Comi <Check aria-hidden size={16} /></> : 'Marcar'}
                    </button>
                  </li>
                ))}
              </ul>
              <p className="dieta-progresso">
                <span>{feitas} de {refeicoes.length} {refeicoes.length === 1 ? 'refeição feita' : 'refeições feitas'}</span>
                <span className="dieta-barra" aria-hidden><i style={{ width: `${Math.round((feitas / refeicoes.length) * 100)}%` }} /></span>
              </p>
            </>)}
          </div>
        </Secao>
        </>)}
      </div>
      {elemento}
    </ShellModulo>
  )
}
