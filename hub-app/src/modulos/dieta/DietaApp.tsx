import { useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { Carregando, ErroCarregar, ShellModulo, Secao } from '../../components/compartilhado/ShellModulo'
import { useDesfazer } from '../../components/ui/Desfazer'
import { useBlocos } from '../../hub/inicio/Hoje'
import '../dia/dia.css'
import '../prototipo/prototipo.css'
import { semAcento } from '../../lib/rotaDestino'
import { tocar } from '../../lib/som'
import { supabase } from '../../lib/supabase'
import './dieta.css'

/**
 * Dieta pela despensa (aprovado 2026-12-29), sem tabela nova:
 * - Despensa atual = dia_blocos sem dia (dia=null) com etiqueta "Despensa",
 *   atualizada pelo chat. Vem primeiro, como no protótipo aprovado.
 * - Prováveis refeições de hoje = dia_blocos de hoje com etiqueta "Dieta"
 *   (ou título de refeição), que o Muse estipula pelo chat a partir do
 *   que o Matheus fala que tem em casa. Ele só marca feito.
 * - Manual (pedido 2026-12-30): ele também adiciona item na despensa
 *   e refeição de hoje direto aqui, sem depender de falar no chat.
 * Sem inventar dieta fechada: vazio é vazio.
 */
export default function DietaApp() {
  const { hoje, blocos, etiquetas, erro, recarregar, marcar, remover } = useBlocos()
  const [itemDespensa, setItemDespensa] = useState('')
  const [nomeRefeicao, setNomeRefeicao] = useState('')
  const [horaRefeicao, setHoraRefeicao] = useState('')
  const [salvando, setSalvando] = useState<'despensa' | 'refeicao' | null>(null)
  const [erroForm, setErroForm] = useState('')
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
  const idEtiqueta = async (nome: string): Promise<string | null> => {
    const achada = etiquetas.find((e) => semAcento(e.nome) === semAcento(nome))
    if (achada) return achada.id
    const id = crypto.randomUUID()
    const r = await supabase.from('dia_etiquetas').insert({ id, nome })
    return r.error ? null : id
  }
  const adicionarManual = async (tipo: 'despensa' | 'refeicao') => {
    const titulo = (tipo === 'despensa' ? itemDespensa : nomeRefeicao).trim()
    if (!titulo || salvando) return
    setSalvando(tipo)
    setErroForm('')
    const etiqueta = await idEtiqueta(tipo === 'despensa' ? 'Despensa' : 'Dieta')
    const id = crypto.randomUUID()
    const r = etiqueta
      ? await supabase.from('dia_blocos').insert({
          id,
          titulo,
          dia: tipo === 'despensa' ? null : hoje,
          hora: tipo === 'refeicao' && horaRefeicao ? horaRefeicao : null,
          ordem: 900 + (tipo === 'despensa' ? despensa.length : refeicoes.length),
          etiquetas: [etiqueta],
        })
      : { error: true }
    setSalvando(null)
    if (r.error) {
      tocar('erro')
      setErroForm('Não consegui salvar agora. Tenta de novo.')
      return
    }
    tocar('marcar')
    if (tipo === 'despensa') setItemDespensa('')
    else { setNomeRefeicao(''); setHoraRefeicao('') }
    await recarregar()
    mostrar(`Adicionado: ${titulo}`, () => void remover(id).then(() => recarregar()))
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
            <form className="dieta-form" onSubmit={(e) => { e.preventDefault(); void adicionarManual('despensa') }}>
              <input value={itemDespensa} onChange={(e) => setItemDespensa(e.target.value)} placeholder="Adicionar item: ex. ovos, frango…" aria-label="Item da despensa" maxLength={80} />
              <button type="submit" disabled={!itemDespensa.trim() || salvando !== null}><Plus aria-hidden size={16} /> {salvando === 'despensa' ? 'Salvando…' : 'Adicionar'}</button>
            </form>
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
            <form className="dieta-form dieta-form-refeicao" onSubmit={(e) => { e.preventDefault(); void adicionarManual('refeicao') }}>
              <input value={nomeRefeicao} onChange={(e) => setNomeRefeicao(e.target.value)} placeholder="Adicionar refeição: ex. Jantar — omelete" aria-label="Refeição de hoje" maxLength={80} />
              <input type="time" value={horaRefeicao} onChange={(e) => setHoraRefeicao(e.target.value)} aria-label="Hora da refeição (opcional)" />
              <button type="submit" disabled={!nomeRefeicao.trim() || salvando !== null}><Plus aria-hidden size={16} /> {salvando === 'refeicao' ? 'Salvando…' : 'Adicionar'}</button>
            </form>
            {erroForm && <p className="dieta-erro" role="alert">{erroForm}</p>}
          </div>
        </Secao>
        </>)}
      </div>
      {elemento}
    </ShellModulo>
  )
}
