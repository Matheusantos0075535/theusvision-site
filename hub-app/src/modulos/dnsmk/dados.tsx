import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { mensagemDeErroBanco } from '../../lib/erros'
import { supabase } from '../../lib/supabase'
import { corrigirEstado } from './ofensiva'

export type EstadoDnsmk = {
  tem_jornada: boolean
  hoje: string
  inicio_sequencia?: string
  dia_da_jornada?: number
  sequencia_atual?: number
  checkin_hoje?: boolean
  melhor?: number
  total?: number
  proxima_meta?: number
  meta_anterior?: number
  pendentes?: string[]
  apoio_humor?: boolean
  recaida_hoje?: boolean
  congelado_hoje?: boolean
  congelamentos_saldo?: number
  congelamentos_usados?: number
  /** Dias congelados da sequência atual (uso consciente: não avança, não quebra). */
  congelados_datas?: string[]
  /** Contagem de calendário antes de descontar os congelados (backend pré-0020). */
  sequencia_calendario?: number
  /** Backend já desconta os congelados da sequência (migration 0020). */
  regra_congelado_nao_avanca?: boolean
  proxima_licao?: { id: string; unidade: number; dia: number; liberada: boolean } | null
}

export type EstadoComJornada = Required<Omit<EstadoDnsmk, 'proxima_licao'>> & Pick<EstadoDnsmk, 'proxima_licao'>

export type ConfigDnsmk = { som: boolean; vibracao: boolean; gasto_semanal: number | null }

const PADRAO: ConfigDnsmk = { som: false, vibracao: true, gasto_semanal: null }

type Ctx = {
  estado: EstadoDnsmk | null
  erro: string | null
  recarregar: () => Promise<void>
  definirEstado: (e: EstadoDnsmk) => void
  config: ConfigDnsmk
  salvarConfig: (c: Partial<ConfigDnsmk>) => Promise<string | null>
}

const DnsmkCtx = createContext<Ctx | null>(null)

export function DnsmkProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoDnsmk | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [config, setConfig] = useState<ConfigDnsmk>(PADRAO)
  const congeladosRef = useRef<string[]>([])

  // Toda entrada de estado passa pela regra: dia congelado não avança a ofensiva.
  const definirEstado = useCallback((e: EstadoDnsmk) => {
    setEstado(corrigirEstado(e, congeladosRef.current))
  }, [])

  const recarregar = useCallback(async () => {
    setErro(null)
    const [e, c, r] = await Promise.all([
      supabase.rpc('dnsmk_estado'),
      supabase.from('dnsmk_config').select('som, vibracao, gasto_semanal').maybeSingle(),
      supabase.from('dnsmk_recaidas').select('dia').eq('tipo', 'consciente'),
    ])
    if (e.error) {
      setErro(mensagemDeErroBanco(e.error))
      return
    }
    if (!r.error && r.data) congeladosRef.current = r.data.map((x: { dia: string }) => x.dia)
    definirEstado(e.data as EstadoDnsmk)
    if (c.data) setConfig({ ...c.data, gasto_semanal: c.data.gasto_semanal === null ? null : Number(c.data.gasto_semanal) })
  }, [definirEstado])

  useEffect(() => {
    void recarregar()
  }, [recarregar])

  const salvarConfig = useCallback(
    async (parcial: Partial<ConfigDnsmk>) => {
      const novo = { ...config, ...parcial }
      setConfig(novo)
      const { data } = await supabase.auth.getUser()
      const { error } = await supabase.from('dnsmk_config').upsert({ user_id: data.user?.id, ...novo })
      return error ? mensagemDeErroBanco(error) : null
    },
    [config],
  )

  return (
    <DnsmkCtx.Provider value={{ estado, erro, recarregar, definirEstado, config, salvarConfig }}>
      {children}
    </DnsmkCtx.Provider>
  )
}

export function useDnsmk() {
  const v = useContext(DnsmkCtx)
  if (!v) throw new Error('useDnsmk fora do DnsmkProvider')
  return v
}

export const MARCOS_BASE = [7, 14, 21, 30, 45, 60, 72, 80, 90, 100, 110, 120, 150, 180, 270, 365]

/** Tags curtas do registro "Resisti hoje" (mesma lista da migration 0019). */
export const GATILHOS_RESISTENCIA = [
  { valor: 'trabalho', rotulo: 'Trabalho' },
  { valor: 'cansaco', rotulo: 'Cansaço' },
  { valor: 'financeiro', rotulo: 'Financeiro' },
  { valor: 'social', rotulo: 'Social' },
  { valor: 'estresse', rotulo: 'Estresse' },
  { valor: 'frustracao', rotulo: 'Frustração' },
  { valor: 'cobranca', rotulo: 'Cobrança externa' },
  { valor: 'outro', rotulo: 'Outro' },
] as const

export type Resistencia = { id: number; dia: string; gatilho: string | null; nota: string | null; criado_em: string }

/** Meses completos entre o início da sequência e hoje (para o selo "110 dias · 3 meses"). */
export function mesesCompletos(inicio: string, hoje: string) {
  const [ai, mi, di] = inicio.split('-').map(Number)
  const [ah, mh, dh] = hoje.split('-').map(Number)
  let meses = (ah - ai) * 12 + (mh - mi)
  if (dh < di) meses -= 1
  return Math.max(0, meses)
}

/** Marcos até um pouco depois do valor atual (depois de 365, de 90 em 90). */
export function marcosAte(valor: number) {
  const lista = [...MARCOS_BASE]
  let m = 455
  while (m <= Math.max(valor, 365) + 180) {
    lista.push(m)
    m += 90
  }
  return lista
}
