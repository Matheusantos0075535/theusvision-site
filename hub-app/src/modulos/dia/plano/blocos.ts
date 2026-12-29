import { useCallback, useEffect, useRef, useState } from 'react'
import { novoId } from '../../../diario/dados'
import { mensagemDeErroBanco } from '../../../lib/erros'
import { supabase } from '../../../lib/supabase'

export type Cor = 'roxo' | 'laranja' | 'verde' | 'azul' | 'rosa' | 'vermelho' | 'amarelo' | 'cinza'
export type ItemLista = { id: string; texto: string; feito: boolean }
export type Bloco = {
  id: string
  titulo: string
  hora: string | null
  cor: Cor
  /** Ids das etiquetas do bloco. */
  etiquetas: string[]
  checklist: ItemLista[]
  /** null = solto (no "restante"); data = está no plano daquele dia. */
  dia: string | null
  ordem: number
  feito: boolean
  criado_em: string
}

export type Etiqueta = { id: string; nome: string; cor: Cor }

export const CORES: { id: Cor; rotulo: string; hex: string }[] = [
  { id: 'roxo', rotulo: 'Roxo', hex: '#9b7bff' },
  { id: 'laranja', rotulo: 'Laranja', hex: '#ff9f11' },
  { id: 'verde', rotulo: 'Verde', hex: '#3ddc97' },
  { id: 'azul', rotulo: 'Azul', hex: '#6aa8ff' },
  { id: 'rosa', rotulo: 'Rosa', hex: '#ff8fc0' },
  { id: 'vermelho', rotulo: 'Vermelho', hex: '#ff6b6b' },
  { id: 'amarelo', rotulo: 'Amarelo', hex: '#ffd84d' },
  { id: 'cinza', rotulo: 'Cinza', hex: '#a8a3b8' },
]
export { novoId as novoIdItem }
export const corHex = (c: Cor) => CORES.find((x) => x.id === c)?.hex ?? CORES[0].hex

const COLUNAS = 'id, titulo, hora, cor, checklist, dia, ordem, feito, criado_em'
const COLUNAS_ET = `${COLUNAS}, etiquetas`

/** Blocos soltos (ou atrasados de dias anteriores) e o plano do dia escolhido. */
export function useBlocos(dia: string, hoje: string, aoErro: (m: string) => void) {
  const [blocos, setBlocos] = useState<Bloco[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [etiquetas, setEtiquetas] = useState<Etiqueta[]>([])
  const etRef = useRef<Etiqueta[]>([])
  const ref = useRef<Bloco[]>([])
  const fila = useRef<Promise<void>>(Promise.resolve())
  const diaRef = useRef(dia)
  diaRef.current = dia

  const aplicar = useCallback((l: Bloco[]) => {
    ref.current = l
    setBlocos(l)
  }, [])

  const carregar = useCallback(async () => {
    setErro(null)
    const filtro = `dia.is.null,and(feito.eq.false,dia.lt.${hoje}),dia.eq.${diaRef.current}`
    let r = await supabase.from('dia_blocos').select(COLUNAS_ET).or(filtro).order('criado_em')
    // Sem a migração das etiquetas, lê sem a coluna nova em vez de quebrar a tela.
    if (r.error) r = (await supabase.from('dia_blocos').select(COLUNAS).or(filtro).order('criado_em')) as typeof r
    if (r.error) return setErro(mensagemDeErroBanco(r.error))
    aplicar((r.data as unknown as Bloco[]).map((b) => ({ ...b, etiquetas: b.etiquetas ?? [] })))
    const et = await supabase.from('dia_etiquetas').select('id, nome, cor').order('criado_em')
    etRef.current = et.error ? [] : (et.data as Etiqueta[])
    setEtiquetas(etRef.current)
  }, [hoje, aplicar])

  useEffect(() => {
    setBlocos(null)
    void carregar()
  }, [dia, carregar])

  /** Grava em fila (na ordem). Se falhar, avisa e recarrega do banco. */
  const gravar = useCallback(
    (op: () => PromiseLike<{ error: unknown }>) => {
      fila.current = fila.current
        .then(async () => {
          const { error } = await op()
          if (error) throw error
        })
        .catch((e) => {
          aoErro(mensagemDeErroBanco(e as Parameters<typeof mensagemDeErroBanco>[0]))
          void carregar()
        })
    },
    [aoErro, carregar],
  )

  const idsDoPlano = useCallback(() => ref.current.filter((b) => b.dia === diaRef.current).sort((a, b) => a.ordem - b.ordem).map((b) => b.id), [])

  const criar = useCallback(
    (titulo: string, noPlano: boolean, etiquetasNovas: string[] = []) => {
      const t = titulo.trim().slice(0, 120)
      if (!t) return
      const id = novoId()
      const d = diaRef.current
      const ordem = noPlano ? idsDoPlano().length + 1 : 0
      const novo: Bloco = { id, titulo: t, hora: null, cor: 'roxo', etiquetas: etiquetasNovas, checklist: [], dia: noPlano ? d : null, ordem, feito: false, criado_em: new Date().toISOString() }
      aplicar([...ref.current, novo])
      gravar(() => supabase.from('dia_blocos').insert({ id, titulo: t, dia: noPlano ? d : null, ordem, ...(etiquetasNovas.length ? { etiquetas: etiquetasNovas } : {}) }))
      return id
    },
    [aplicar, gravar, idsDoPlano],
  )

  const atualizar = useCallback(
    (id: string, campos: Partial<Pick<Bloco, 'titulo' | 'hora' | 'cor' | 'checklist' | 'feito' | 'etiquetas'>>) => {
      aplicar(ref.current.map((b) => (b.id === id ? { ...b, ...campos } : b)))
      gravar(() => supabase.from('dia_blocos').update({ ...campos, atualizado_em: new Date().toISOString() }).eq('id', id))
    },
    [aplicar, gravar],
  )

  const apagar = useCallback(
    (id: string) => {
      aplicar(ref.current.filter((b) => b.id !== id))
      gravar(() => supabase.from('dia_blocos').delete().eq('id', id))
    },
    [aplicar, gravar],
  )

  /** Define o plano do dia escolhido: a lista (na ordem) entra; quem estava e saiu volta a ficar solto. */
  const definirPlano = useCallback(
    (ids: string[]) => {
      const d = diaRef.current
      const pos = new Map(ids.map((id, i) => [id, i + 1]))
      aplicar(
        ref.current.map((b) => {
          if (pos.has(b.id)) return { ...b, dia: d, ordem: pos.get(b.id)! }
          if (b.dia === d) return { ...b, dia: null, ordem: 0, feito: false }
          return b
        }),
      )
      gravar(() => supabase.rpc('dia_blocos_plano', { p_dia: d, p_ids: ids }))
    },
    [aplicar, gravar],
  )

  const criarEtiqueta = useCallback(
    (nome: string, cor: Cor) => {
      const n = nome.trim().slice(0, 24)
      if (!n) return null
      const id = novoId()
      etRef.current = [...etRef.current, { id, nome: n, cor }]
      setEtiquetas(etRef.current)
      gravar(() => supabase.from('dia_etiquetas').insert({ id, nome: n, cor }))
      return id
    },
    [gravar],
  )
  const atualizarEtiqueta = useCallback(
    (id: string, campos: Partial<Pick<Etiqueta, 'nome' | 'cor'>>) => {
      etRef.current = etRef.current.map((e) => (e.id === id ? { ...e, ...campos } : e))
      setEtiquetas(etRef.current)
      gravar(() => supabase.from('dia_etiquetas').update(campos).eq('id', id))
    },
    [gravar],
  )
  const apagarEtiqueta = useCallback(
    (id: string) => {
      etRef.current = etRef.current.filter((e) => e.id !== id)
      setEtiquetas(etRef.current)
      aplicar(ref.current.map((b) => (b.etiquetas.includes(id) ? { ...b, etiquetas: b.etiquetas.filter((x) => x !== id) } : b)))
      gravar(() => supabase.from('dia_etiquetas').delete().eq('id', id))
    },
    [aplicar, gravar],
  )

  /** Move um bloco para outro dia (adiar = amanhã), no fim da fila daquele dia. Não apaga nada. */
  const moverParaDia = useCallback(
    (id: string, novoDia: string) => {
      const ordem = ref.current.filter((b) => b.dia === novoDia).length + 1
      aplicar(ref.current.map((b) => (b.id === id ? { ...b, dia: novoDia, ordem, feito: false } : b)))
      gravar(() => supabase.from('dia_blocos').update({ dia: novoDia, ordem, feito: false, atualizado_em: new Date().toISOString() }).eq('id', id))
    },
    [aplicar, gravar],
  )

  return { blocos, etiquetas, criarEtiqueta, atualizarEtiqueta, apagarEtiqueta, erro, carregar, criar, atualizar, apagar, definirPlano, idsDoPlano, moverParaDia }
}
