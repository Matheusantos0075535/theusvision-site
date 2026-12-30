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
