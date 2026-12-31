import { useMemo, useState } from 'react'
import { DIAS_CONGELADOS_CONHECIDOS } from './ofensiva'

type Props = {
  hoje: string
  inicio?: string
  checkins: string[]
  congelados: string[]
  recaidas: string[]
}

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]
const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

const iso = (ano: number, mes: number, dia: number) =>
  `${ano}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`

/**
 * Calendário da ofensiva: dia limpo confirmado, dia congelado (uso
 * consciente — não avança, não quebra) e recaída, mês a mês.
 * Dia dentro da sequência sem check-in conta como limpo pelo calendário,
 * mas só o check-in ganha a chama.
 */
export function CalendarioOfensiva({ hoje, inicio, checkins, congelados, recaidas }: Props) {
  const [ano, mes] = hoje.split('-').map(Number)
  const [cursor, setCursor] = useState({ ano, mes: mes - 1 })

  const sets = useMemo(
    () => ({
      checkin: new Set(checkins),
      congelado: new Set([...congelados, ...DIAS_CONGELADOS_CONHECIDOS]),
      recaida: new Set(recaidas),
    }),
    [checkins, congelados, recaidas],
  )

  const primeiro = new Date(Date.UTC(cursor.ano, cursor.mes, 1))
  const diasNoMes = new Date(Date.UTC(cursor.ano, cursor.mes + 1, 0)).getUTCDate()
  const vazios = primeiro.getUTCDay()

  const mover = (passo: number) => {
    const d = new Date(Date.UTC(cursor.ano, cursor.mes + passo, 1))
    setCursor({ ano: d.getUTCFullYear(), mes: d.getUTCMonth() })
  }
  const ehMesAtual = cursor.ano === ano && cursor.mes === mes - 1

  const estadoDoDia = (data: string) => {
    if (sets.congelado.has(data)) return 'congelado'
    if (sets.recaida.has(data)) return 'recaida'
    if (sets.checkin.has(data)) return 'confirmado'
    if (inicio && data >= inicio && data < hoje) return 'limpo'
    if (data === hoje) return 'hoje'
    if (data > hoje) return 'futuro'
    return 'fora'
  }

  const rotulo = (data: string, estado: string) => {
    const [a, m, d] = data.split('-')
    const base = `${d}/${m}/${a}`
    if (estado === 'congelado') return `${base} — dia congelado, uso consciente: ofensiva não avançou nem quebrou`
    if (estado === 'recaida') return `${base} — recaída registrada`
    if (estado === 'confirmado') return `${base} — sem fumar, confirmado`
    if (estado === 'limpo') return `${base} — sem fumar`
    if (estado === 'hoje') return `${base} — hoje, ainda sem marcar`
    return base
  }

  return (
    <div className="dn-calendario">
      <div className="dn-cal-topo">
        <button type="button" className="dn-cal-seta" onClick={() => mover(-1)} aria-label="Mês anterior">‹</button>
        <b>{MESES[cursor.mes]} de {cursor.ano}</b>
        <button
          type="button"
          className="dn-cal-seta"
          onClick={() => mover(1)}
          disabled={ehMesAtual}
          aria-label="Próximo mês"
        >
          ›
        </button>
      </div>
      <div className="dn-cal-grade" role="grid" aria-label={`Calendário de ${MESES[cursor.mes]} de ${cursor.ano}`}>
        {SEMANA.map((d, i) => (
          <span key={i} className="dn-cal-semana" aria-hidden>{d}</span>
        ))}
        {Array.from({ length: vazios }, (_, i) => (
          <span key={`v${i}`} className="dn-cal-dia dn-cal-vazio" aria-hidden />
        ))}
        {Array.from({ length: diasNoMes }, (_, i) => {
          const dia = i + 1
          const data = iso(cursor.ano, cursor.mes, dia)
          const estado = estadoDoDia(data)
          return (
            <span
              key={data}
              role="gridcell"
              className={`dn-cal-dia dn-cal-${estado}${data === hoje ? ' dn-cal-hoje' : ''}`}
              title={rotulo(data, estado)}
              aria-label={rotulo(data, estado)}
            >
              <small>{dia}</small>
              <span aria-hidden>
                {estado === 'congelado' ? '❄️' : estado === 'confirmado' ? '🔥' : estado === 'recaida' ? '↺' : ''}
              </span>
            </span>
          )
        })}
      </div>
      <ul className="dn-cal-legenda">
        <li><span className="dn-cal-amostra dn-cal-confirmado">🔥</span> sem fumar, confirmado</li>
        <li><span className="dn-cal-amostra dn-cal-limpo" /> sem fumar</li>
        <li><span className="dn-cal-amostra dn-cal-congelado">❄️</span> congelado — uso consciente, ofensiva não avança nem quebra</li>
        <li><span className="dn-cal-amostra dn-cal-recaida">↺</span> recaída</li>
      </ul>
    </div>
  )
}
