const CHAVE = 'hub-recarregou-chunk'

/** Deploy troca os hashes dos chunks: aparelho com o mapa antigo pede
 *  arquivo que não existe mais e o módulo não entra. Recarrega uma vez
 *  pra pegar o mapa novo; trava anti-loop de 60s via sessionStorage. */
export function recarregarUmaVez(): boolean {
  try {
    const ultimo = Number(sessionStorage.getItem(CHAVE) ?? 0)
    if (Date.now() - ultimo < 60_000) return false
    sessionStorage.setItem(CHAVE, String(Date.now()))
  } catch { /* sem storage, recarrega mesmo assim */ }
  window.location.reload()
  return true
}

export function instalarRecuperacaoChunk() {
  window.addEventListener('vite:preloadError', (e) => {
    e.preventDefault()
    recarregarUmaVez()
  })
}
