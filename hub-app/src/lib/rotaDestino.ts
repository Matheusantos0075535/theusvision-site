/** Rota de destino única de um bloco: etiqueta manda primeiro, título depois.
 *  Sem acento/caixa na comparação ("Café da manhã" = "cafe da manha"). */
export const semAcento = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

const REGRAS: [RegExp, string][] = [
  [/treino|musculacao|academia/, '/treino'],
  [/dieta|refeicao|cafe da manha|almoco|jantar|lanche/, '/dieta'],
  [/g4|estudo/, '/estudos'],
  [/boha|estrelar|hosana|aline|antonio|cliente|post|grava/, '/clientes'],
  [/financ|conta|pagar/, '/financas'],
]

export function rotaDestino(titulo: string, etiquetas: string[] = []): string {
  for (const texto of [...etiquetas, titulo]) {
    const t = semAcento(texto)
    for (const [re, rota] of REGRAS) if (re.test(t)) return rota
  }
  return '/dia'
}
