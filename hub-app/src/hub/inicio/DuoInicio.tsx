import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { corrigirEstado } from '../../modulos/dnsmk/ofensiva'
import type { EstadoDnsmk } from '../../modulos/dnsmk/dados'
import './duo-inicio.css'

type Placar = {
  numero: number | null
  linha: string
  podeMarcar: boolean
  marcado: boolean
}

/** Placar DuoNoSmkg na tela inicial, com botão pra marcar o dia sem fumar. */
export function DuoInicio() {
  const [placar, setPlacar] = useState<Placar>({ numero: null, linha: 'Dias sem fumar', podeMarcar: false, marcado: false })
  const [marcando, setMarcando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    const [e, r] = await Promise.all([
      supabase.rpc('dnsmk_estado'),
      supabase.from('dnsmk_recaidas').select('dia').eq('tipo', 'consciente'),
    ])
    if (e.error || !e.data) {
      setPlacar({ numero: null, linha: 'Não carregou', podeMarcar: false, marcado: false })
      return
    }
    const congelados = !r.error && r.data ? r.data.map((x: { dia: string }) => x.dia) : []
    const dn = corrigirEstado(e.data as EstadoDnsmk, congelados)
    if (!dn.tem_jornada) {
      setPlacar({ numero: 0, linha: 'Comece sua jornada', podeMarcar: false, marcado: false })
      return
    }
    const marcado = Boolean(dn.checkin_hoje)
    const congelado = Boolean(dn.congelado_hoje)
    setPlacar({
      numero: dn.sequencia_atual ?? null,
      linha: congelado
        ? '❄️ hoje congelado — não avança nem quebra'
        : marcado
          ? `próxima meta: ${dn.proxima_meta}`
          : 'toque pra marcar hoje',
      podeMarcar: !marcado && !congelado && !dn.recaida_hoje,
      marcado,
    })
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  async function marcarHoje() {
    setMarcando(true)
    setAviso(null)
    const { error } = await supabase.rpc('dnsmk_checkin_rapido')
    setMarcando(false)
    if (error) {
      setAviso('Não consegui marcar agora. Tenta de novo.')
      return
    }
    setAviso('Marcado ✓ mais um dia na ofensiva.')
    void carregar()
  }

  return (
    <div className="score duo-inicio">
      <Link className="duo-inicio-link" to="/dnsmk" aria-label="Abrir DuoNoSmkg">
        <span className="lbl">DuoNoSmkg 🔥</span>
        <div className="big">
          {placar.numero ?? '—'}
          <span className="unit"> dias</span>
        </div>
        <span className="sub">{placar.linha}</span>
      </Link>
      {placar.podeMarcar ? (
        <button type="button" className="duo-inicio-botao" onClick={marcarHoje} disabled={marcando}>
          {marcando ? 'Marcando…' : 'Marcar hoje sem fumar'}
        </button>
      ) : placar.marcado ? (
        <span className="duo-inicio-feito">Hoje marcado ✓</span>
      ) : null}
      {aviso && <span className="duo-inicio-aviso" role="status">{aviso}</span>}
    </div>
  )
}
