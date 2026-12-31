/** Preferências do aparelho (localStorage). Stories educativos: o sistema
 *  se vendendo pra ele — ligados por padrão, desliga na engrenagem. */
const CHAVE_EDUCATIVOS = 'hub-stories-educativos'
export const EVENTO_EDUCATIVOS = 'hub-stories-educativos-mudou'

export const educativosLigados = (): boolean => {
  try { return localStorage.getItem(CHAVE_EDUCATIVOS) !== '0' } catch { return true }
}

export const definirEducativos = (ligado: boolean) => {
  try { localStorage.setItem(CHAVE_EDUCATIVOS, ligado ? '1' : '0') } catch { /* vale na sessão */ }
  window.dispatchEvent(new CustomEvent(EVENTO_EDUCATIVOS, { detail: ligado }))
}

/** Tamanho da visualização (31/12): ele curtiu o layout menor que o bug de
 *  responsividade produziu. Padrão = menor; muda na engrenagem e fica salvo
 *  no aparelho. Aplica como zoom da página inteira (igual afastar o zoom),
 *  pra barra inferior e flutuante acompanharem sem quebrar posição. */
export type TamanhoVisualizacao = 'menor' | 'normal' | 'maior'
const CHAVE_TAMANHO = 'hub-tamanho-visualizacao'
const ZOOM: Record<TamanhoVisualizacao, string> = { menor: '0.9', normal: '1', maior: '1.1' }

export const tamanhoAtual = (): TamanhoVisualizacao => {
  try {
    const v = localStorage.getItem(CHAVE_TAMANHO)
    return v === 'normal' || v === 'maior' || v === 'menor' ? v : 'menor'
  } catch { return 'menor' }
}

export const aplicarTamanho = (t: TamanhoVisualizacao = tamanhoAtual()) => {
  document.documentElement.style.setProperty('zoom', ZOOM[t])
  document.documentElement.dataset.tamanho = t
}

export const definirTamanho = (t: TamanhoVisualizacao) => {
  try { localStorage.setItem(CHAVE_TAMANHO, t) } catch { /* vale na sessão */ }
  aplicarTamanho(t)
}
