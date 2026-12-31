/** Rota de destino única de um bloco: etiqueta manda primeiro, título depois.
 *  Sem acento/caixa na comparação ("Café da manhã" = "cafe da manha").
 *  Tarefa de trabalho/cliente cai no módulo Trabalho, já na caixinha
 *  daquele cliente. Nada cai mais no /dia antigo (resquício): o que não
 *  tem módulo próprio volta pro Hoje, onde o Plano do dia mora. */
export const semAcento = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

const CLIENTES: [RegExp, string][] = [
  [/\bboha\b|\bantonio\b/, 'boha'],
  [/\bestrelar\b|\baline\b/, 'estrelar'],
  [/\bhosana\b/, 'hosana'],
  [/\bthais\b/, 'thais'],
  [/\bjohnny\b/, 'johnny'],
  [/\botica ema\b/, 'otica-ema'],
  [/\brestaurante do boi\b/, 'restaurante-do-boi'],
]

const REGRAS: [RegExp, string][] = [
  [/treino|musculacao|academia/, '/treino'],
  [/dieta|refeicao|cafe da manha|almoco|jantar|lanche|despensa|mercado|feira/, '/dieta'],
  [/g4|estudo|curso|aula/, '/estudos'],
  [/trabalho|cliente|post|reel|story|stories|grava|edita|edicao|campanha|roteiro|arte|site|sistema|marketing|vendas|recepcao|reuniao|coletiva/, '/trabalho'],
  [/financ|conta|pagar|fatura|pix|boleto|aluguel|dinheiro/, '/financas'],
  [/casa|limpar|arrumar|organizar|louca|pia|varrer|pano|faxina|banheiro|roupa|lixo|cama|quarto|cozinha/, '/casa'],
  [/leitura|livro|ler\b/, '/leitura'],
  [/ideia/, '/ideias'],
  [/diario|escrever/, '/diario'],
]

export function rotaDestino(titulo: string, etiquetas: string[] = []): string {
  for (const texto of [...etiquetas, titulo]) {
    const t = semAcento(texto)
    for (const [re, cliente] of CLIENTES) {
      if (re.test(t)) return `/trabalho?cliente=${cliente}`
    }
  }
  for (const texto of [...etiquetas, titulo]) {
    const t = semAcento(texto)
    for (const [re, rota] of REGRAS) if (re.test(t)) return rota
  }
  return '/'
}
