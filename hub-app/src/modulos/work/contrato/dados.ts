import { useMemo } from 'react'
import { uid, usePersistido } from '../../prototipo/estado'

export const UNIDADES = ['Santa Tereza', 'Casa Branca', 'Macedônia'] as const
export const INICIAIS = ['T', 'C', 'M'] as const
/** Etiqueta curta e cor fixa de cada unidade, usadas em legenda, calendário e bolinhas. */
export const ETIQUETAS = ['Tereza', 'Casa Branca', 'Macedônia'] as const
export const CORES_UNIDADES = ['#ff9f11', '#0e9594', '#e84393'] as const
/** Identidade visual do cliente fixo: logo oficial do site + cor da marca.
 *  Próximos clientes fixos entram com um objeto igual a este. */
export const IDENTIDADE_BOHA = {
  nome: 'Boha Fitness',
  logo: '/midia/logo-clientes/logo-boha.png',
  cor: '#fff000',
  fundo: '#111318',
} as const

export const COR_BONUS = '#7c3aed'
export const COR_ARTE = '#3b82f6'

/** Dez/2026 até dez/2027, como combinado com o Matheus. */
export const MESES: { chave: string; rotulo: string; ano: number; mes: number }[] = [
  { chave: '2026-12', rotulo: 'Dezembro 2026', ano: 2026, mes: 11 },
  ...Array.from({ length: 12 }, (_, i) => ({
    chave: `2027-${String(i + 1).padStart(2, '0')}`,
    rotulo: `${['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'][i]} 2027`,
    ano: 2027,
    mes: i,
  })),
]

export type VideoContrato = {
  feito: boolean
  link: string
  comQuem: string
  ideia: string
  /** Data de gravação em ISO (AAAA-MM-DD), vazia se não marcada. */
  data: string
  mensagemEnviada: boolean
}

export type TrafegoUnidade = {
  campanha: string
  orcamento: string
  criativo: string
  rodando: boolean
}

export type TarefasMes = {
  calendarioEditorial: boolean
  reuniaoMensal: boolean
  recargaContas: boolean
}

export type MesContrato = {
  /** 12 vídeos: 4 por unidade, na ordem de UNIDADES. */
  videos: VideoContrato[]
  bonus: number
  artes: number
  /** Slots editáveis de bônus (2) e artes (4), mesmos campos dos vídeos. */
  bonusItens: VideoContrato[]
  artesItens: VideoContrato[]
  trafego: TrafegoUnidade[]
  tarefas: TarefasMes
}

export type IdeiaContrato = {
  id: string
  texto: string
  unidade: string
  dia: string
  comQuem: string
  mensagemEnviada: boolean
}

export type ContratoBoha = {
  meses: Record<string, MesContrato>
  ideias: IdeiaContrato[]
}

const videoVazio = (): VideoContrato => ({ feito: false, link: '', comQuem: '', ideia: '', data: '', mensagemEnviada: false })

export const mesVazio = (): MesContrato => ({
  videos: Array.from({ length: 12 }, videoVazio),
  bonus: 0,
  artes: 0,
  bonusItens: Array.from({ length: 2 }, videoVazio),
  artesItens: Array.from({ length: 4 }, videoVazio),
  trafego: UNIDADES.map(() => ({ campanha: '', orcamento: '', criativo: '', rodando: false })),
  tarefas: { calendarioEditorial: false, reuniaoMensal: false, recargaContas: false },
})

function inicial(): ContratoBoha {
  return { meses: {}, ideias: [] }
}

/** Completa meses antigos/parciais vindos do localStorage sem apagar o que já existe. */
export function normalizarMes(m?: Partial<MesContrato> | null): MesContrato {
  const base = mesVazio()
  if (!m) return base
  // Formato antigo só tinha a contagem de bônus/artes: vira slots já marcados como feitos.
  const slots = (itens: VideoContrato[] | undefined, contagem: number | undefined, total: number) =>
    Array.from({ length: total }, (_, i) => ({ ...videoVazio(), ...(itens?.[i] ?? (i < (contagem ?? 0) ? { feito: true } : {})) }))
  const bonusItens = slots(m.bonusItens, m.bonus, 2)
  const artesItens = slots(m.artesItens, m.artes, 4)
  const usados = (itens: VideoContrato[]) => itens.filter((v) => v.feito || v.data || v.ideia).length
  return {
    videos: base.videos.map((v, i) => ({ ...v, ...(m.videos?.[i] ?? {}) })),
    bonus: usados(bonusItens),
    artes: usados(artesItens),
    bonusItens,
    artesItens,
    trafego: base.trafego.map((t, i) => ({ ...t, ...(m.trafego?.[i] ?? {}) })),
    tarefas: { ...base.tarefas, ...(m.tarefas ?? {}) },
  }
}

export function useContratoBoha() {
  const [contrato, setContrato] = usePersistido<ContratoBoha>('tv-contrato-boha-v1', inicial)
  return useMemo(() => {
    const seguro: ContratoBoha = {
      meses: contrato?.meses ?? {},
      ideias: Array.isArray(contrato?.ideias) ? contrato.ideias : [],
    }
    const atualizarMes = (chave: string, mudar: (mes: MesContrato) => MesContrato) =>
      setContrato((atual) => ({
        meses: { ...(atual?.meses ?? {}), [chave]: mudar(normalizarMes(atual?.meses?.[chave])) },
        ideias: Array.isArray(atual?.ideias) ? atual.ideias : [],
      }))
    const atualizarIdeias = (mudar: (ideias: IdeiaContrato[]) => IdeiaContrato[]) =>
      setContrato((atual) => ({
        meses: atual?.meses ?? {},
        ideias: mudar(Array.isArray(atual?.ideias) ? atual.ideias : []),
      }))
    return { contrato: seguro, atualizarMes, atualizarIdeias, novaIdeiaId: uid }
  }, [contrato, setContrato])
}
