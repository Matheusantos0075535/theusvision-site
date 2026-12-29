import { LOGO_ESTRELAR } from '../../../hub/carinhas'
import { useMemo } from 'react'
import { uid } from '../../prototipo/estado'
import { useContratoSincronizado } from './remoto'

export const IDENTIDADE_ESTRELAR = {
  nome: 'Estrelar Perfumaria',
  logo: LOGO_ESTRELAR,
  cor: '#ff1493',
  fundo: '#0d0d0f',
} as const

export const COR_MEME = '#ff1493'
export const COR_VIDEO = '#191410'
export const COR_ARTE = '#3b82f6'

export const TETO_MEMES = 4
export const TETO_VIDEOS = 4
export const TETO_ARTES = 4

export type ItemEstrelar = {
  feito: boolean
  link: string
  ideia: string
  data: string
  comQuem: string
  mensagemEnviada: boolean
}

export type MesEstrelar = {
  memes: ItemEstrelar[]
  videos: ItemEstrelar[]
  artes: ItemEstrelar[]
  tarefas: { memes: boolean; gravacao: boolean; postagens: boolean; turbinacoes: boolean; catalogo: boolean }
}

export type IdeiaEstrelar = { id: string; texto: string; nota: string }

export type ContratoEstrelar = {
  meses: Record<string, MesEstrelar>
  ideias: IdeiaEstrelar[]
}

const itemVazio = (): ItemEstrelar => ({ feito: false, link: '', ideia: '', data: '', comQuem: 'Aline', mensagemEnviada: false })

export const mesEstrelarVazio = (): MesEstrelar => ({
  memes: Array.from({ length: TETO_MEMES }, itemVazio),
  videos: Array.from({ length: TETO_VIDEOS }, itemVazio),
  artes: Array.from({ length: TETO_ARTES }, itemVazio),
  tarefas: { memes: false, gravacao: false, postagens: false, turbinacoes: false, catalogo: false },
})

export function normalizarMesEstrelar(m?: Partial<MesEstrelar> | null): MesEstrelar {
  const base = mesEstrelarVazio()
  if (!m) return base
  return {
    memes: base.memes.map((v, i) => ({ ...v, ...(m.memes?.[i] ?? {}) })),
    videos: base.videos.map((v, i) => ({ ...v, ...(m.videos?.[i] ?? {}) })),
    artes: base.artes.map((v, i) => ({ ...v, ...(m.artes?.[i] ?? {}) })),
    tarefas: { ...base.tarefas, ...(m.tarefas ?? {}) },
  }
}

export function normalizarContratoEstrelar(bruto: unknown): ContratoEstrelar {
  const c = (bruto && typeof bruto === 'object' ? bruto : {}) as Partial<ContratoEstrelar>
  const meses: Record<string, MesEstrelar> = {}
  if (c.meses && typeof c.meses === 'object')
    for (const [chave, mes] of Object.entries(c.meses)) meses[chave] = normalizarMesEstrelar(mes)
  return { meses, ideias: Array.isArray(c.ideias) ? c.ideias : [] }
}

export function useContratoEstrelar() {
  const [contrato, setContrato, sincronizacao] = useContratoSincronizado<ContratoEstrelar>(
    'estrelar',
    'tv-contrato-estrelar-v1',
    () => ({ meses: {}, ideias: [] }),
    normalizarContratoEstrelar,
  )
  return useMemo(() => {
    const seguro: ContratoEstrelar = {
      meses: contrato?.meses ?? {},
      ideias: Array.isArray(contrato?.ideias) ? contrato.ideias : [],
    }
    const atualizarMes = (chave: string, mudar: (mes: MesEstrelar) => MesEstrelar) =>
      setContrato((atual) => ({
        meses: { ...(atual?.meses ?? {}), [chave]: mudar(normalizarMesEstrelar(atual?.meses?.[chave])) },
        ideias: Array.isArray(atual?.ideias) ? atual.ideias : [],
      }))
    const atualizarIdeias = (mudar: (ideias: IdeiaEstrelar[]) => IdeiaEstrelar[]) =>
      setContrato((atual) => ({
        meses: atual?.meses ?? {},
        ideias: mudar(Array.isArray(atual?.ideias) ? atual.ideias : []),
      }))
    return { contrato: seguro, atualizarMes, atualizarIdeias, novaIdeiaId: uid, sincronizacao }
  }, [contrato, setContrato, sincronizacao])
}
