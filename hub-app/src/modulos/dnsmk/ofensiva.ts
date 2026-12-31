import type { EstadoDnsmk } from './dados'

/**
 * Regra DuoNoSmkg definida pelo Matheus em 2026-12-30:
 * dia de uso consciente consome 1 congelamento, NÃO quebra a ofensiva
 * e NÃO avança a contagem. Ex.: 119 dias de calendário − 3 congelados
 * (27, 28 e 29/12/2026) = 116 dias reais sem fumar.
 *
 * O backend antigo (migration 0019) contava o dia congelado como dia da
 * sequência. A migration 0020 corrige isso no banco e passa a mandar
 * `regra_congelado_nao_avanca: true`; enquanto ela não roda, esta correção
 * no front garante o número real na tela, sem descontar duas vezes depois.
 */

/** Dias de uso consciente relatados pelo Matheus que podem ainda não estar no banco. */
export const DIAS_CONGELADOS_CONHECIDOS = ['2026-12-27', '2026-12-28', '2026-12-29']

const MARCOS = [7, 14, 21, 30, 45, 60, 72, 80, 90, 100, 110, 120, 150, 180, 270, 365]

function proximaMeta(dias: number) {
  return MARCOS.find((m) => m > dias) ?? 365 + 90 * (Math.floor((dias - 365) / 90) + 1)
}

function metaAnterior(dias: number) {
  if (dias >= 365) return 365 + 90 * Math.floor((dias - 365) / 90)
  return [...MARCOS].reverse().find((m) => m <= dias) ?? 0
}

/** União das datas congeladas do banco com as conhecidas, dentro da sequência atual. */
export function datasCongeladas(estado: EstadoDnsmk, doBanco: string[] = []): string[] {
  const inicio = estado.inicio_sequencia ?? ''
  const hoje = estado.hoje ?? ''
  const todas = new Set([...doBanco, ...DIAS_CONGELADOS_CONHECIDOS])
  if (estado.congelado_hoje && hoje) todas.add(hoje)
  return [...todas].filter((d) => (!inicio || d >= inicio) && (!hoje || d <= hoje)).sort()
}

/**
 * Devolve o estado com a ofensiva real (sem os dias congelados).
 * Se o backend já aplica a regra (0020), não desconta de novo.
 */
export function corrigirEstado(estado: EstadoDnsmk, doBanco: string[] = []): EstadoDnsmk {
  if (!estado.tem_jornada || estado.sequencia_atual === undefined) return estado
  const congelados = datasCongeladas(estado, doBanco)
  if (estado.regra_congelado_nao_avanca) {
    return { ...estado, congelados_datas: congelados }
  }
  const calendario = estado.sequencia_atual
  const real = Math.max(0, calendario - congelados.length)
  const total = estado.total === undefined ? undefined : Math.max(0, estado.total - congelados.length)
  const melhor =
    estado.melhor === undefined ? undefined : estado.melhor >= calendario ? Math.max(real, estado.melhor - congelados.length) : estado.melhor
  return {
    ...estado,
    sequencia_atual: real,
    sequencia_calendario: calendario,
    congelados_datas: congelados,
    congelamentos_usados: Math.max(estado.congelamentos_usados ?? 0, congelados.length),
    congelamentos_saldo:
      total === undefined
        ? estado.congelamentos_saldo
        : Math.max(0, Math.floor(total / 30) - Math.max(estado.congelamentos_usados ?? 0, congelados.length)),
    total,
    melhor,
    proxima_meta: proximaMeta(real),
    meta_anterior: metaAnterior(real),
  }
}
