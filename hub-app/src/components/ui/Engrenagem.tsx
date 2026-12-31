import { LogOut, Settings, Sparkles, Type } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../hub/auth'
import { definirEducativos, definirTamanho, educativosLigados, tamanhoAtual, type TamanhoVisualizacao } from '../../lib/preferencias'
import { primeiroNome } from '../../lib/tempo'

/** Engrenagem "Você": no Hoje e em todos os módulos (Shell), ao lado do som.
 *  Fecha clicando fora ou com Esc. Sair mora aqui. */
export function Engrenagem() {
  const { acesso, sair } = useAuth()
  const [aberto, setAberto] = useState(false)
  const [educativos, setEducativos] = useState(educativosLigados)
  const [tamanho, setTamanho] = useState<TamanhoVisualizacao>(tamanhoAtual)
  const caixa = useRef<HTMLSpanElement>(null)
  const nome = acesso ? primeiroNome(acesso.nome) : ''

  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false)
    }
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberto(false)
    }
    document.addEventListener('pointerdown', fora)
    window.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('pointerdown', fora)
      window.removeEventListener('keydown', tecla)
    }
  }, [aberto])

  return (
    <span className="engrenagem" ref={caixa}>
      <button
        type="button"
        className="btn-icone"
        onClick={() => setAberto((v) => !v)}
        aria-label="Você e configurações"
        aria-haspopup="menu"
        aria-expanded={aberto}
      >
        <Settings aria-hidden />
      </button>
      {aberto && (
        <span className="engrenagem-menu" role="menu">
          <span className="engrenagem-nome">{nome}</span>
          <span className="engrenagem-rotina">Treino 6h–7h · G4 8h–9h · trabalho até 18h · telas off 22h · cama 22h30</span>
          <button
            role="menuitemcheckbox"
            aria-checked={educativos}
            onClick={() => { const v = !educativos; setEducativos(v); definirEducativos(v) }}
          >
            <Sparkles aria-hidden /> Stories educativos
            <span className="engrenagem-toggle" data-ligado={educativos || undefined} aria-hidden><i /></span>
          </button>
          <span className="engrenagem-tamanho">
            <span className="engrenagem-tamanho-rotulo"><Type aria-hidden /> Tamanho da tela</span>
            <span className="engrenagem-tamanho-opcoes" role="radiogroup" aria-label="Tamanho da visualização">
              {(['menor', 'normal', 'maior'] as TamanhoVisualizacao[]).map((t) => (
                <button
                  key={t}
                  role="radio"
                  aria-checked={tamanho === t}
                  data-ativo={tamanho === t || undefined}
                  onClick={() => { setTamanho(t); definirTamanho(t) }}
                >
                  {t === 'menor' ? 'Menor' : t === 'normal' ? 'Normal' : 'Maior'}
                </button>
              ))}
            </span>
          </span>
          <button role="menuitem" onClick={() => void sair()}>
            <LogOut aria-hidden /> Sair
          </button>
        </span>
      )}
    </span>
  )
}
