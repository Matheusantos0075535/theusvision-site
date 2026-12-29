import { LOGO_BOHA } from '../../../hub/carinhas'
import { useMemo } from 'react'
import { uid } from '../../prototipo/estado'
import { useContratoSincronizado } from './remoto'

export const UNIDADES = ['Santa Tereza', 'Casa Branca', 'Macedônia'] as const
export const INICIAIS = ['T', 'C', 'M'] as const
/** Etiqueta curta e cor fixa de cada unidade, usadas em legenda, calendário e bolinhas. */
export const ETIQUETAS = ['Tereza', 'Casa Branca', 'Macedônia'] as const
export const CORES_UNIDADES = ['#ff9f11', '#0e9594', '#e84393'] as const
/** Identidade visual do cliente fixo: logo oficial do site + cor da marca.
 *  Próximos clientes fixos entram com um objeto igual a este. */
export const IDENTIDADE_BOHA = {
  nome: 'Boha Fitness',
  logo: LOGO_BOHA,
  cor: '#fff000',
  fundo: '#111318',
} as const


export type Pessoa = { nome: string; funcao: string }
/** Colaboradores reais por unidade (sistema da equipe, leitura 22/12/2026), na ordem de UNIDADES. */
export const COLABORADORES: Pessoa[][] = [
  [
      { nome: "Alana Araujo", funcao: "Recepcionista" },
      { nome: "Bianca Vitoria", funcao: "Recepcionista" },
      { nome: "Caio Castro", funcao: "Gerente" },
      { nome: "Carolyne Freita Vieira", funcao: "Pilates" },
      { nome: "Debora Karine Camargo", funcao: "Auxiliar de Limpeza" },
      { nome: "Elisangela Cristiele", funcao: "Sertanejo" },
      { nome: "Erica Nascimento", funcao: "G.A.P/Estagiário" },
      { nome: "Esther Lara Muniz Brunorio Sattler", funcao: "Estagiário" },
      { nome: "Fabiana Nascimento", funcao: "Zumba" },
      { nome: "Fernanda Assis", funcao: "Fit Dance" },
      { nome: "Guilherme Barros", funcao: "Estagiário" },
      { nome: "Guilherme Santos", funcao: "Sertanejo" },
      { nome: "Karina Keller", funcao: "Cross/Estagiário" },
      { nome: "Maria Clara", funcao: "Recepcionista" },
      { nome: "Maria de Fatima", funcao: "Auxiliar de Limpeza" },
      { nome: "Paulo Eduardo", funcao: "Estagiário" },
      { nome: "Paulo Nicolas", funcao: "Estagiário" },
      { nome: "Paulo Roberto Cruz da Silva", funcao: "Jump" },
      { nome: "Rebeca Barboza Gama", funcao: "Recepcionista" },
      { nome: "Renato Gomes Pereira", funcao: "Estagiário" },
      { nome: "Ruan Alves", funcao: "Boxe" },
      { nome: "Sheldon França", funcao: "Estagiário" },
      { nome: "Vilmar Souza", funcao: "Professor" },
    ],
  [
      { nome: "Aline Oliveira", funcao: "Estagiário" },
      { nome: "Carolyne Freita Vieira", funcao: "Pilates" },
      { nome: "Elisangela Cristiele", funcao: "Sertanejo" },
      { nome: "Elton dos Santos", funcao: "Estagiário" },
      { nome: "Erika Silva Arruda", funcao: "Fit Dance" },
      { nome: "Fabiana Nascimento", funcao: "Zumba" },
      { nome: "Fernanda de Assis", funcao: "Fit Dance" },
      { nome: "Francyneide de Souza", funcao: "Auxiliar de Limpeza" },
      { nome: "Gabriel Cirino", funcao: "Estagiário" },
      { nome: "Gildo Pereira", funcao: "Professor de Sala" },
      { nome: "Guilherme dos Santos", funcao: "Sertanejo" },
      { nome: "Gustavo Rodrigues", funcao: "Estagiário" },
      { nome: "Gustavo Silva", funcao: "Estagiário" },
      { nome: "Henrique de Jesus", funcao: "Estagiário" },
      { nome: "Iago Pereira Sacramento", funcao: "Jiu-Jitsu" },
      { nome: "Joao Henrique", funcao: "Estagiário" },
      { nome: "Lara Leticia", funcao: "Recepcionista" },
      { nome: "Maria Eduarda", funcao: "Recepcionista" },
      { nome: "Matheus Alves", funcao: "Estagiário" },
      { nome: "Michael David", funcao: "Estagiário" },
      { nome: "Miguel Cruz", funcao: "Recepcionista" },
      { nome: "Paloma Viana", funcao: "Auxiliar de Limpeza" },
      { nome: "Paulo Roberto Cruz da Silva", funcao: "Jump" },
      { nome: "Raele Bernardo", funcao: "Professor de Sala" },
      { nome: "Sarah de Jesus", funcao: "Recepcionista" },
      { nome: "Thiago Henrique", funcao: "Estagiário" },
      { nome: "Wellington Cecilio", funcao: "Muay-Thai/Estagiário" },
    ],
  [
      { nome: "Abraão Monteiro", funcao: "Professor de Sala" },
      { nome: "Ana Carollina", funcao: "Recepcionista" },
      { nome: "Celso dos Santos", funcao: "Professor de Sala" },
      { nome: "Deivid Diniz", funcao: "Estagiário" },
      { nome: "Edinalva Tokoro", funcao: "Auxiliar de Limpeza" },
      { nome: "Erique Silva", funcao: "Estagiário" },
      { nome: "Evelyn Vitoria", funcao: "Auxiliar de Limpeza" },
      { nome: "Giovanni Vitoriano", funcao: "Estagiário" },
      { nome: "Guilherme Leal", funcao: "" },
      { nome: "Gustavo Andrade", funcao: "Recepcionista/Estagiário" },
      { nome: "Lorrana Rodrigues", funcao: "Estagiário" },
      { nome: "Rafael Rios", funcao: "Estagiário" },
      { nome: "Sheldon França", funcao: "Estagiário" },
      { nome: "Sophia Viana", funcao: "Recepcionista" },
    ],
]
export const COLABORADORES_TODAS: Pessoa[] = [
    { nome: "Antonio Daladie", funcao: "Gerente" },
    { nome: "Antonio Gomes", funcao: "Manutenção" },
    { nome: "Jorge Fernandes", funcao: "Manutenção" },
    { nome: "Matheus do Nascimento Santos", funcao: "Marketing" },
    { nome: "Vanessa Barbosa", funcao: "Gerente" },
    { nome: "Victória Antunes", funcao: "Marketing" },
  ]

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
  /** Parceiros adicionados por ele, por unidade (ou 'Todas'). */
  pessoasExtras: Record<string, string[]>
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
  return { meses: {}, ideias: [], pessoasExtras: {} }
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

export function normalizarContratoBoha(bruto: unknown): ContratoBoha {
  const c = (bruto && typeof bruto === 'object' ? bruto : {}) as Partial<ContratoBoha>
  const meses: Record<string, MesContrato> = {}
  if (c.meses && typeof c.meses === 'object')
    for (const [chave, mes] of Object.entries(c.meses)) meses[chave] = normalizarMes(mes)
  return {
    meses,
    ideias: Array.isArray(c.ideias) ? c.ideias : [],
    pessoasExtras: c.pessoasExtras && typeof c.pessoasExtras === 'object' ? c.pessoasExtras : {},
  }
}

export function useContratoBoha() {
  const [contrato, setContrato, sincronizacao] = useContratoSincronizado<ContratoBoha>(
    'boha',
    'tv-contrato-boha-v1',
    inicial,
    normalizarContratoBoha,
  )
  return useMemo(() => {
    const extrasSeguros = contrato?.pessoasExtras && typeof contrato.pessoasExtras === 'object' ? contrato.pessoasExtras : {}
    const seguro: ContratoBoha = {
      meses: contrato?.meses ?? {},
      ideias: Array.isArray(contrato?.ideias) ? contrato.ideias : [],
      pessoasExtras: extrasSeguros,
    }
    const atualizarMes = (chave: string, mudar: (mes: MesContrato) => MesContrato) =>
      setContrato((atual) => ({
        meses: { ...(atual?.meses ?? {}), [chave]: mudar(normalizarMes(atual?.meses?.[chave])) },
        ideias: Array.isArray(atual?.ideias) ? atual.ideias : [],
        pessoasExtras: atual?.pessoasExtras ?? {},
      }))
    const atualizarIdeias = (mudar: (ideias: IdeiaContrato[]) => IdeiaContrato[]) =>
      setContrato((atual) => ({
        meses: atual?.meses ?? {},
        ideias: mudar(Array.isArray(atual?.ideias) ? atual.ideias : []),
        pessoasExtras: atual?.pessoasExtras ?? {},
      }))
    const adicionarPessoaExtra = (unidade: string, nome: string) =>
      setContrato((atual) => {
        const extras = atual?.pessoasExtras ?? {}
        const lista = extras[unidade] ?? []
        return {
          meses: atual?.meses ?? {},
          ideias: Array.isArray(atual?.ideias) ? atual.ideias : [],
          pessoasExtras: lista.includes(nome) ? extras : { ...extras, [unidade]: [...lista, nome] },
        }
      })
    return { contrato: seguro, atualizarMes, atualizarIdeias, adicionarPessoaExtra, novaIdeiaId: uid, sincronizacao }
  }, [contrato, setContrato, sincronizacao])
}
