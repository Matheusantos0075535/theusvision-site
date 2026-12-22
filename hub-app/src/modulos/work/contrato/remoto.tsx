import { useCallback, useEffect, useRef, useState, type SetStateAction } from 'react'
import { supabase } from '../../../lib/supabase'

export type ClienteContrato = 'boha' | 'hosana' | 'estrelar'
export type EstadoSync = 'local' | 'salvando' | 'sincronizado'

/**
 * Contrato vivo sincronizado: o aparelho é a fonte imediata (localStorage, sem tela em
 * branco) e o Supabase é a fonte entre aparelhos. Ao abrir logado, busca a linha do
 * cliente; se existir, ela manda; se não existir e houver dado local com conteúdo,
 * sobe o local (migração do aparelho atual). Toda mudança salva local na hora e faz
 * upsert com debounce curto. Sem login, sem tabela ou com erro de rede, continua
 * funcionando só neste aparelho e tenta de novo na próxima mudança/abertura.
 */
export function useContratoSincronizado<T>(
  cliente: ClienteContrato,
  chaveLocal: string,
  inicial: () => T,
  normalizar: (bruto: unknown) => T,
) {
  const [valor, setValorBruto] = useState<T>(() => {
    try {
      const s = localStorage.getItem(chaveLocal)
      if (s) return normalizar(JSON.parse(s))
    } catch {
      /* sem armazenamento ou JSON quebrado: começa do vazio */
    }
    return normalizar(inicial())
  })
  const [estado, setEstado] = useState<EstadoSync>('local')
  const valorRef = useRef(valor)
  const editouRef = useRef(false)
  const versaoRef = useRef(0)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const vazioRef = useRef<string | null>(null)
  if (vazioRef.current === null) vazioRef.current = JSON.stringify(normalizar(inicial()))

  // Local na hora, sempre.
  useEffect(() => {
    valorRef.current = valor
    try {
      localStorage.setItem(chaveLocal, JSON.stringify(valor))
    } catch {
      /* sem armazenamento: fica só na sessão */
    }
  }, [chaveLocal, valor])

  const subir = useCallback(async () => {
    const versao = versaoRef.current
    try {
      const { data: sessao } = await supabase.auth.getSession()
      if (!sessao.session) {
        setEstado('local')
        return
      }
      setEstado('salvando')
      const { error } = await supabase
        .from('contrato_vivo')
        .upsert(
          { cliente, dados: valorRef.current, atualizado_em: new Date().toISOString() },
          { onConflict: 'user_id,cliente' },
        )
      if (error) throw error
      // Se editou de novo enquanto subia, o debounce da edição nova resolve o estado.
      if (versaoRef.current === versao) setEstado('sincronizado')
    } catch {
      setEstado('local')
    }
  }, [cliente])

  const agendarSubida = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => void subir(), 800)
  }, [subir])

  const setValor = useCallback(
    (acao: SetStateAction<T>) => {
      editouRef.current = true
      versaoRef.current += 1
      setValorBruto(acao)
      setEstado((atual) => (atual === 'local' ? atual : 'salvando'))
      agendarSubida()
    },
    [agendarSubida],
  )

  // Busca inicial: remoto manda, exceto se já houve edição nesta abertura.
  useEffect(() => {
    let vivo = true
    ;(async () => {
      try {
        const { data: sessao } = await supabase.auth.getSession()
        if (!vivo || !sessao.session) return
        const { data, error } = await supabase
          .from('contrato_vivo')
          .select('dados')
          .eq('cliente', cliente)
          .maybeSingle()
        if (!vivo) return
        if (error) {
          setEstado('local')
          return
        }
        if (data) {
          if (editouRef.current) {
            // Editou antes da resposta: não sobrescreve a edição com o remoto velho.
            agendarSubida()
          } else {
            setValorBruto(normalizar(data.dados))
            setEstado('sincronizado')
          }
        } else if (JSON.stringify(valorRef.current) !== vazioRef.current) {
          // Primeira vez no banco com dado neste aparelho: migra subindo o local.
          void subir()
        } else {
          setEstado('sincronizado')
        }
      } catch {
        if (vivo) setEstado('local')
      }
    })()
    return () => {
      vivo = false
      if (timerRef.current) clearTimeout(timerRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cliente])

  return [valor, setValor, estado] as const
}

const ROTULO_SYNC: Record<EstadoSync, string> = {
  sincronizado: 'Sincronizado',
  salvando: 'Salvando…',
  local: 'Só neste aparelho',
}

export function SeloSincronizacao({ estado }: { estado: EstadoSync }) {
  return (
    <span className="cv-sync" data-estado={estado} role="status">
      <i aria-hidden />
      {ROTULO_SYNC[estado]}
    </span>
  )
}
