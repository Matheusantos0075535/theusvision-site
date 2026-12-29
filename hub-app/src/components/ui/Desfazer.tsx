import { useCallback, useRef, useState } from 'react'
import './desfazer.css'

/** Toast com Desfazer (~5s), ao alcance do polegar. Toda marcação usa. */
export function useDesfazer() {
  const [atual, setAtual] = useState<{ texto: string; desfazer: () => void } | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const mostrar = useCallback((texto: string, desfazer: () => void) => {
    window.clearTimeout(timer.current)
    setAtual({ texto, desfazer })
    timer.current = window.setTimeout(() => setAtual(null), 5000)
  }, [])
  const elemento = atual ? (
    <div className="desfazer-toast" role="status">
      <span>{atual.texto}</span>
      <button
        onClick={() => {
          window.clearTimeout(timer.current)
          atual.desfazer()
          setAtual(null)
        }}
      >
        Desfazer
      </button>
    </div>
  ) : null
  return { mostrar, elemento }
}
