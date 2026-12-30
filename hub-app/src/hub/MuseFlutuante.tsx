import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { MUSE } from './carinhas'
import { Conversa } from './Conversa'
import './barra.css'

/**
 * Muse flutuante global (pedido 2026-12-29): carinha fixa em TODAS as
 * telas protegidas, sempre lá caso ele precise mandar algo. Renderizado
 * uma vez no App (Protegida), não por tela — nada duplica, nada pula.
 * Lane própria acima da barra (bottom 104–162, canto direito); o respiro
 * de fim de página e os fixos reposicionados respeitam essa lane.
 */
export function MuseFlutuante() {
  const [aberto, setAberto] = useState(false)
  const folha = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!aberto) return
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberto(false)
    }
    const fora = (e: PointerEvent) => {
      const alvo = e.target as Element
      if (folha.current && !folha.current.contains(alvo) && !alvo.closest('.muse-flutuante')) setAberto(false)
    }
    window.addEventListener('keydown', aoTeclar)
    document.addEventListener('pointerdown', fora)
    return () => {
      window.removeEventListener('keydown', aoTeclar)
      document.removeEventListener('pointerdown', fora)
    }
  }, [aberto])

  return (
    <>
      {aberto && (
        <div className="muse-folha" role="dialog" aria-label="Conversa com o Muse" ref={folha}>
          <div className="muse-folha-topo">
            <img src={MUSE} alt="" aria-hidden />
            <strong>Muse</strong>
            <button className="muse-folha-fechar" onClick={() => setAberto(false)} aria-label="Fechar conversa">
              <X aria-hidden />
            </button>
          </div>
          <Conversa />
        </div>
      )}
      <button
        className="muse-flutuante"
        data-aberto={aberto || undefined}
        onClick={() => setAberto((v) => !v)}
        aria-label={aberto ? 'Fechar conversa com o Muse' : 'Falar com o Muse'}
        aria-expanded={aberto}
      >
        <img src={MUSE} alt="" aria-hidden />
      </button>
    </>
  )
}
