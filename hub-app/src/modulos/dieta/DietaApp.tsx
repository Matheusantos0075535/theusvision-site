import { Apple, Check } from 'lucide-react'
import { ShellModulo, Secao } from '../../components/compartilhado/ShellModulo'
import { useDesfazer } from '../../components/ui/Desfazer'
import { useBlocos } from '../../hub/inicio/Hoje'
import '../dia/dia.css'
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
  const { hoje, blocos, etiquetas, marcar } = useBlocos()
  const { mostrar, elemento } = useDesfazer()
  const nomeEt = (ids: string[]) => ids.map((id) => etiquetas.find((e) => e.id === id)?.nome.toLowerCase()).filter(Boolean)
  const refeicoes = (blocos ?? []).filter((b) => b.dia === hoje && (nomeEt(b.etiquetas).includes('dieta') || /café da manhã|almoço|jantar|lanche|refei/i.test(b.titulo)))
    .sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99') || a.ordem - b.ordem)
  const despensa = (blocos ?? []).filter((b) => !b.dia && nomeEt(b.etiquetas).includes('despensa'))
  const alternar = async (id: string, titulo: string, feito: boolean) => {
    await marcar(id, !feito)
    mostrar(feito ? `Reaberto: ${titulo}` : `Feito: ${titulo}`, () => void marcar(id, feito))
  }
  return (
    <ShellModulo titulo="Dieta" abas={[{ para: '/dieta', rotulo: 'Hoje', icone: Apple, fim: true }]}>
      <div className="pt-tela">
        <Secao titulo="Refeições de hoje">
          {refeicoes.length === 0 ? (
            <p className="vazio">Despensa vazia por aqui. Me fala no chat o que tem em casa que eu monto as refeições.</p>
          ) : (
            <ul className="dieta-lista">
              {refeicoes.map((b) => (
                <li key={b.id} className={b.feito ? 'plano-item feito' : 'plano-item'}>
                  <button className="plano-check" onClick={() => void alternar(b.id, b.titulo, b.feito)} aria-label={b.feito ? `Reabrir ${b.titulo}` : `Marcar feito: ${b.titulo}`} aria-pressed={b.feito}>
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
            ? <p className="vazio">Nada registrado ainda.</p>
            : <ul className="dieta-despensa">{despensa.map((b) => <li key={b.id}>{b.titulo}</li>)}</ul>}
        </Secao>
      </div>
      {elemento}
    </ShellModulo>
  )
}
