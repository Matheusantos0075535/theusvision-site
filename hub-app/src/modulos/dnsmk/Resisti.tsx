import { ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useToast } from '../../components/ui/Toast'
import { mensagemDeErroBanco } from '../../lib/erros'
import { supabase } from '../../lib/supabase'
import { GATILHOS_RESISTENCIA, type Resistencia } from './dados'

const rotuloGatilho = (v: string | null) => GATILHOS_RESISTENCIA.find((g) => g.valor === v)?.rotulo ?? null

/**
 * Registro rápido de crise/resistência: houve gatilho, a decisão foi manter.
 * Tag e nota são opcionais — salvar é um toque depois de abrir.
 */
export function Resisti({ hoje }: { hoje: string }) {
  const { mostrar } = useToast()
  const [aberto, setAberto] = useState(false)
  const [gatilho, setGatilho] = useState<string | null>(null)
  const [nota, setNota] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [recentes, setRecentes] = useState<Resistencia[]>([])
  const [total, setTotal] = useState<number | null>(null)
  const [indisponivel, setIndisponivel] = useState(false)

  const carregar = useCallback(async () => {
    const [lista, conta] = await Promise.all([
      supabase.from('dnsmk_resistencias').select('id, dia, gatilho, nota, criado_em').order('criado_em', { ascending: false }).limit(3),
      supabase.from('dnsmk_resistencias').select('id', { count: 'exact', head: true }),
    ])
    if (lista.error || conta.error) return setIndisponivel(true)
    setRecentes((lista.data ?? []) as Resistencia[])
    setTotal(conta.count ?? 0)
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const hojeQtd = recentes.filter((r) => r.dia === hoje).length

  async function salvar() {
    setEnviando(true)
    const { data, error } = await supabase.rpc('dnsmk_resistir', { p_gatilho: gatilho, p_nota: nota.trim() || null })
    setEnviando(false)
    if (error) return mostrar(mensagemDeErroBanco(error), { comNav: true })
    const r = data as { total: number }
    setTotal(r.total)
    setGatilho(null)
    setNota('')
    setAberto(false)
    mostrar('Registrado. Você resistiu — isso conta.', { comNav: true })
    void carregar()
  }

  return (
    <section className="dn-resisti" aria-label="Registro de resistência">
      <div className="dn-resisti-cab">
        <span className="dn-resisti-titulo">
          <ShieldCheck aria-hidden />
          <b>Resisti hoje</b>
        </span>
        {total !== null && total > 0 && (
          <small>
            {hojeQtd > 0 ? `${hojeQtd} hoje · ` : ''}
            {total} {total === 1 ? 'registro' : 'registros'}
          </small>
        )}
      </div>

      {indisponivel ? (
        <p className="dn-resisti-nota">Registro de resistência aguardando a atualização do banco (migration 0019).</p>
      ) : !aberto ? (
        <>
          <p className="dn-resisti-nota">Veio o gatilho e você segurou? Marca aqui, sem fricção.</p>
          <button className="btn btn-secundario dn-resisti-btn" onClick={() => setAberto(true)}>
            Registrar resistência
          </button>
        </>
      ) : (
        <div className="dn-resisti-form">
          <div className="dn-resisti-tags" role="group" aria-label="Gatilho (opcional)">
            {GATILHOS_RESISTENCIA.map((g) => (
              <button
                key={g.valor}
                className="dn-resisti-tag"
                aria-pressed={gatilho === g.valor}
                onClick={() => setGatilho(gatilho === g.valor ? null : g.valor)}
              >
                {g.rotulo}
              </button>
            ))}
          </div>
          <input
            className="entrada"
            maxLength={140}
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            placeholder="Nota de 1 linha (opcional) — só você vê"
            aria-label="Nota de uma linha (opcional)"
          />
          <div className="dn-resisti-acoes">
            <button className="btn btn-verde" onClick={salvar} disabled={enviando}>
              {enviando ? 'Salvando…' : 'Resisti — salvar'}
            </button>
            <button className="btn btn-fantasma" onClick={() => setAberto(false)} disabled={enviando}>
              Agora não
            </button>
          </div>
        </div>
      )}

      {recentes.length > 0 && (
        <ul className="dn-resisti-lista">
          {recentes.map((r) => (
            <li key={r.id}>
              <span>
                {r.dia.slice(8)}/{r.dia.slice(5, 7)}
              </span>
              {rotuloGatilho(r.gatilho) && <b>{rotuloGatilho(r.gatilho)}</b>}
              {r.nota && <small>{r.nota}</small>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
