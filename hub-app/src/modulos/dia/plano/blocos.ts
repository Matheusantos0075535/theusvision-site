import { useCallback, useEffect, useRef, useState } from 'react'
import { novoId } from '../../../diario/dados'
import { mensagemDeErroBanco } from '../../../lib/erros'
import { supabase } from '../../../lib/supabase'

export type Cor = 'roxo' | 'laranja' | 'verde' | 'azul' | 'rosa'
export type ItemLista = { id: string; texto: string; feito: boolean }
export type Bloco = {
  id: string
  titulo: string
  hora: string | null
  cor: Cor
  checklist: ItemLista[]
  /** null = solto (no "restante"); data = está no plano daquele dia. */
  dia: string | null
  ordem: number
  feito: boolean
  criado_em: string
}

export const CORES: { id: Cor; rotulo: string; hex: string }[] = [
  { id: 'roxo', rotulo: 'Roxo', hex: '#9b7bff' },
  { id: 'laranja', rotulo: 'Laranja', hex: '#ff9f11' },
  { id: 'verde', rotulo: 'Verde', hex: '#3ddc97' },
  { id: 'azul', rotulo: 'Azul', hex: '#6aa8ff' },
  { id: 'rosa', rotulo: 'Rosa', hex: '#ff8fc0' },
]
export { novoId as novoIdItem }
export const corHex = (c: Cor) => CORES.find((x) => x.id === c)?.hex ?? CORES[0].hex

const COLUNAS = 'id, titulo, hora, cor, checklist, dia, ordem, feito, criado_em'

/** Blocos soltos (ou atrasados de dias anteriores) e o plano do dia escolhido. */
export function useBlocos(dia: string, hoje: string, aoErro: (m: string) => void) {
  const [blocos, setBlocos] = useState<Bloco[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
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
    const r = await supabase
      .from('dia_blocos')
      .select(COLUNAS)
      .or(`dia.is.null,and(feito.eq.false,dia.lt.${hoje}),dia.eq.${diaRef.current}`)
      .order('criado_em')
    if (r.error) return setErro(mensagemDeErroBanco(r.error))
    aplicar(r.data as Bloco[])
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
    (titulo: string, noPlano: boolean) => {
      const t = titulo.trim().slice(0, 120)
      if (!t) return
      const id = novoId()
      const d = diaRef.current
      const ordem = noPlano ? idsDoPlano().length + 1 : 0
      const novo: Bloco = { id, titulo: t, hora: null, cor: 'roxo', checklist: [], dia: noPlano ? d : null, ordem, feito: false, criado_em: new Date().toISOString() }
      aplicar([...ref.current, novo])
      gravar(() => supabase.from('dia_blocos').insert({ id, titulo: t, dia: noPlano ? d : null, ordem }))
      return id
    },
    [aplicar, gravar, idsDoPlano],
  )

  const atualizar = useCallback(
    (id: string, campos: Partial<Pick<Bloco, 'titulo' | 'hora' | 'cor' | 'checklist' | 'feito'>>) => {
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

  return { blocos, erro, carregar, criar, atualizar, apagar, definirPlano, idsDoPlano }
}
