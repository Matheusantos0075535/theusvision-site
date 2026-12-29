import { LOGO_HOSANA } from '../../../hub/carinhas'
import { useMemo } from 'react'
import { uid } from '../../prototipo/estado'
import { useContratoSincronizado } from './remoto'

export const IDENTIDADE_HOSANA = {
  nome: 'Dra. Hosana Moura',
  // Logo oficial servida pelo site dela (o arquivo também está em midia/logo-clientes/logo-hosana.png no clone local).
  logo: LOGO_HOSANA,
  cor: '#cfbda4',
  fundo: '#191410',
} as const

export const COR_REEL = '#8a6d4f'
export const COR_CARROSSEL = '#191410'

/** Pacote padrão 4 carrosséis; janeiro/2027 (estreia) são 6. */
export const tetoCarrosseis = (chave: string) => (chave === '2027-01' ? 6 : 4)
export const TETO_REELS = 4

export type ItemHosana = {
  feito: boolean
  link: string
  ideia: string
  data: string
  mensagemEnviada: boolean
}

export type MesHosana = {
  reels: ItemHosana[]
  /** Sempre 6 slots guardados; o teto do mês decide quantos valem. */
  carrosseis: ItemHosana[]
  tarefas: { roteiros: boolean; gravacao: boolean; postagens: boolean }
}

export type IdeiaHosana = { id: string; texto: string; nota: string }

export type ContratoHosana = {
  meses: Record<string, MesHosana>
  ideias: IdeiaHosana[]
}

const itemVazio = (): ItemHosana => ({ feito: false, link: '', ideia: '', data: '', mensagemEnviada: false })

export const mesHosanaVazio = (): MesHosana => ({
  reels: Array.from({ length: TETO_REELS }, itemVazio),
  carrosseis: Array.from({ length: 6 }, itemVazio),
  tarefas: { roteiros: false, gravacao: false, postagens: false },
})

export function normalizarMesHosana(m?: Partial<MesHosana> | null): MesHosana {
  const base = mesHosanaVazio()
  if (!m) return base
  return {
    reels: base.reels.map((v, i) => ({ ...v, ...(m.reels?.[i] ?? {}) })),
    carrosseis: base.carrosseis.map((v, i) => ({ ...v, ...(m.carrosseis?.[i] ?? {}) })),
    tarefas: { ...base.tarefas, ...(m.tarefas ?? {}) },
  }
}

export function normalizarContratoHosana(bruto: unknown): ContratoHosana {
  const c = (bruto && typeof bruto === 'object' ? bruto : {}) as Partial<ContratoHosana>
  const meses: Record<string, MesHosana> = {}
  if (c.meses && typeof c.meses === 'object')
    for (const [chave, mes] of Object.entries(c.meses)) meses[chave] = normalizarMesHosana(mes)
  return { meses, ideias: Array.isArray(c.ideias) ? c.ideias : [] }
}

export function useContratoHosana() {
  const [contrato, setContrato, sincronizacao] = useContratoSincronizado<ContratoHosana>(
    'hosana',
    'tv-contrato-hosana-v1',
    () => ({ meses: {}, ideias: [] }),
    normalizarContratoHosana,
  )
  return useMemo(() => {
    const seguro: ContratoHosana = {
      meses: contrato?.meses ?? {},
      ideias: Array.isArray(contrato?.ideias) ? contrato.ideias : [],
    }
    const atualizarMes = (chave: string, mudar: (mes: MesHosana) => MesHosana) =>
      setContrato((atual) => ({
        meses: { ...(atual?.meses ?? {}), [chave]: mudar(normalizarMesHosana(atual?.meses?.[chave])) },
        ideias: Array.isArray(atual?.ideias) ? atual.ideias : [],
      }))
    const atualizarIdeias = (mudar: (ideias: IdeiaHosana[]) => IdeiaHosana[]) =>
      setContrato((atual) => ({
        meses: atual?.meses ?? {},
        ideias: mudar(Array.isArray(atual?.ideias) ? atual.ideias : []),
      }))
    return { contrato: seguro, atualizarMes, atualizarIdeias, novaIdeiaId: uid, sincronizacao }
  }, [contrato, setContrato, sincronizacao])
}
