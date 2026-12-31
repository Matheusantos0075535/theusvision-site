import { ArrowRight, BedDouble, ChevronDown, ChevronLeft, ChevronRight, BookOpen, Bookmark, CalendarClock, Check, Clapperboard, Dumbbell, HeartPulse, Home, MoreHorizontal, Sparkles, Target, Trash2, UtensilsCrossed, Wallet, X, Zap, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as EventoPonteiro } from 'react'
import { Link } from 'react-router-dom'
import { useDesfazer } from '../../components/ui/Desfazer'
import { EVENTO_EDUCATIVOS, educativosLigados } from '../../lib/preferencias'
import { rotaDestino } from '../../lib/rotaDestino'
import { tocar, tremer } from '../../lib/som'
import { supabase } from '../../lib/supabase'
import { diaDaSemana, hojeBrasiliaIso, horaBrasilia, somarDias } from '../../lib/tempo'
import { BOHA, ESTRELAR, HOSANA, LOGO_BOHA, LOGO_ESTRELAR, LOGO_HOSANA, MUSE } from '../carinhas'
import { IMG_CASA, IMG_CONTEUDO, IMG_DIETA, IMG_ESTUDO, IMG_FINANCAS, IMG_SONO, IMG_TREINO, IMG_TRABALHO } from './temasImagens'
import './hoje.css'

export type ItemChecklist = { id: string; texto: string; feito: boolean; tipo?: 'observacao' }
/** Observação do bloco/tarefa (decisão 2026-12-30): mora no checklist
 *  como item especial — mesma fonte que o Muse lê, sem coluna nova —
 *  e NUNCA entra na contagem de itens dentro. */
export const itensDentro = (b: Bloco): ItemChecklist[] => (b.checklist ?? []).filter((i) => i.tipo !== 'observacao')
export const observacaoDe = (b: Bloco): string => (b.checklist ?? []).find((i) => i.tipo === 'observacao')?.texto ?? ''
export type Bloco = { id: string; titulo: string; hora: string | null; dia: string | null; ordem: number; feito: boolean; cor: string; etiquetas: string[]; checklist?: ItemChecklist[]; criado_em?: string }
type Etiqueta = { id: string; nome: string }
type TipoStory = 'acao' | 'feito' | 'aviso'
type Story = {
  id: string
  titulo: string
  subtitulo: string
  tipo: TipoStory
  badge: '!' | '✓' | '★' | 'i'
  rotulo: string
  hora?: string
  carinha: string
  tema?: string
  bloco?: Bloco
  agrupados?: Bloco[]
  /** Verde de confirmação: Muse colocou no dia (futuro), só pra saber. */
  confirmacao?: boolean
  /** Laranja fixo no início: a próxima ação pendente do plano. */
  proxima?: boolean
  /** Story de teste profissional: mini infográfico no flashcard. */
  info?: Info
  rotuloCurto?: string
  /** Ordem na linha: 0 próxima, 1 ações, 2 confirmações, 3 resto, 4 novidade, 5 educativos, 6 plano/testes. */
  grupo?: number
}
type Info =
  | { forma: 'barras'; itens: { rotulo: string; valor: string; pct: number }[] }
  | { forma: 'numero'; grande: string; legenda: string }
  | { forma: 'passos'; itens: string[] }
  | { forma: 'comparacao'; antes: string; depois: string; legenda: string }

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const FERIADO_ANO_NOVO = '01-01'
// Carinha de quem avisa: Muse (padrão), Muse da Boha, Muse da Aline/Estrelar, mascote da Hosana.
/** Normaliza acento/caixa e quebra em palavras: "louca" não vira louça,
 *  "casamento" não vira casa, "musculacao" casa com musculação. */
const normalizar = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const palavrasDe = (t: string) => normalizar(t).split(/[^a-z0-9]+/).filter(Boolean)
const temPalavra = (texto: string, chave: string) => {
  const c = normalizar(chave)
  return palavrasDe(texto).some((w) => w === c || w === `${c}s` || w === `${c}es`)
}
const CLIENTES: [string, string][] = [['boha', BOHA], ['estrelar', ESTRELAR], ['aline', ESTRELAR], ['hosana', HOSANA]]
/** Etiqueta manda: cliente da etiqueta ganha do título, e qualquer
 *  etiqueta ganha do assunto citado no título. */
const carinhaDe = (nomes: string[] | string | null, titulo: string) => {
  const etiquetas = Array.isArray(nomes) ? nomes : nomes ? [nomes] : []
  for (const nome of etiquetas) {
    const achado = CLIENTES.find(([k]) => temPalavra(nome, k))
    if (achado) return achado[1]
  }
  return CLIENTES.find(([k]) => temPalavra(titulo, k))?.[1] ?? MUSE
}
/** Imagem do assunto: tarefa pessoal ganha tema próprio (ícone+cor),
 *  cliente ganha a carinha dele, aviso do Muse ganha a carinha atual. */
const TEMAS: { chaves: string[]; icone: LucideIcon; cor: string; imagem?: string }[] = [
  { chaves: ['lixo'], icone: Trash2, cor: '#2e7d5b' },
  { chaves: ['cama', 'dormir', 'sono', 'descanso'], icone: BedDouble, cor: '#3b4a8f', imagem: IMG_SONO },
  { chaves: ['louça', 'panela', 'limpar', 'arrumar', 'organizar', 'casa', 'mesa'], icone: Sparkles, cor: '#f97316', imagem: IMG_CASA },
  { chaves: ['treino', 'academia', 'musculação'], icone: Dumbbell, cor: '#0f766e', imagem: IMG_TREINO },
  { chaves: ['estudo', 'g4', 'aula', 'ler', 'leitura'], icone: BookOpen, cor: '#2f6f8f', imagem: IMG_ESTUDO },
  { chaves: ['pagar', 'fatura', 'pix', 'dinheiro', 'boleto', 'aluguel'], icone: Wallet, cor: '#8f7a2f', imagem: IMG_FINANCAS },
  { chaves: ['café', 'almoço', 'jantar', 'comida', 'dieta', 'mercado', 'feira', 'despensa', 'cuscuz', 'ovos'], icone: UtensilsCrossed, cor: '#0284c7', imagem: IMG_DIETA },
  { chaves: ['trabalho', 'cliente', 'clientes', 'campanha', 'marketing', 'reunião', 'reuniao'], icone: Target, cor: '#b35c1e', imagem: IMG_TRABALHO },
  { chaves: ['post', 'reel', 'story', 'stories', 'gravar', 'gravação', 'vídeo', 'video', 'editar', 'arte'], icone: Clapperboard, cor: '#be123c', imagem: IMG_CONTEUDO },
  { chaves: ['psicóloga', 'psicologa', 'médico', 'medico', 'saúde', 'saude', 'dentista'], icone: HeartPulse, cor: '#2f8f6f' },
  { chaves: ['mãe', 'mae', 'família', 'familia'], icone: Home, cor: '#8f5a2f' },
]
// Sem assunto reconhecido NUNCA cai na cara do Muse (era o dinossauro
// repetido que o Matheus viu): tema genérico variado por título.
const TEMAS_GENERICOS: { chaves: string[]; icone: LucideIcon; cor: string; imagem?: string }[] = [
  { chaves: ['generico-alvo'], icone: Target, cor: '#8f3d5a', imagem: IMG_TRABALHO },
  { chaves: ['generico-raio'], icone: Zap, cor: '#b35c1e', imagem: IMG_ESTUDO },
  { chaves: ['generico-calendario'], icone: CalendarClock, cor: '#2f6f8f', imagem: IMG_DIETA },
  { chaves: ['generico-brilho'], icone: Sparkles, cor: '#5a3d99', imagem: IMG_SONO },
]
const temaDe = (nomes: string[] | string | null, titulo: string) => {
  const etiquetas = Array.isArray(nomes) ? nomes : nomes ? [nomes] : []
  const temaCliente = (texto: string) =>
    temPalavra(texto, 'boha') ? TEMAS.find((x) => x.chaves[0] === 'treino')
    : temPalavra(texto, 'estrelar') || temPalavra(texto, 'aline') ? TEMAS.find((x) => x.chaves[0] === 'post')
    : temPalavra(texto, 'hosana') ? TEMAS.find((x) => x.chaves[0] === 'psicóloga')
    : undefined
  const temaAssunto = (texto: string) => TEMAS.find((x) => x.chaves.some((k) => temPalavra(texto, k)))
  for (const nome of etiquetas) {
    const achado = temaCliente(nome) ?? temaAssunto(nome)
    if (achado) return achado
  }
  const achado = temaCliente(titulo) ?? temaAssunto(titulo)
  if (achado) return achado
  let soma = 0
  for (const c of normalizar(titulo)) soma += c.charCodeAt(0)
  return TEMAS_GENERICOS[soma % TEMAS_GENERICOS.length]
}
/** Categoria visual da tarefa: emoji + nome explícito, pra alimentação
 *  não parecer tarefa de trabalho e casa não parecer cliente. Etiqueta
 *  manda; sem etiqueta reconhecida, o título decide. */
export type CategoriaTarefa = { chave: string; emoji: string; rotulo: string }
const CATEGORIAS: Record<string, CategoriaTarefa> = {
  alimentacao: { chave: 'alimentacao', emoji: '🍽️', rotulo: 'Alimentação' },
  trabalho: { chave: 'trabalho', emoji: '💼', rotulo: 'Trabalho' },
  casa: { chave: 'casa', emoji: '🏠', rotulo: 'Casa' },
  treino: { chave: 'treino', emoji: '🏋️', rotulo: 'Treino' },
  estudo: { chave: 'estudo', emoji: '📚', rotulo: 'Estudo' },
  financas: { chave: 'financas', emoji: '💸', rotulo: 'Finanças' },
  saude: { chave: 'saude', emoji: '❤️', rotulo: 'Saúde' },
  familia: { chave: 'familia', emoji: '👪', rotulo: 'Família' },
  descanso: { chave: 'descanso', emoji: '🌙', rotulo: 'Descanso' },
  deslocamento: { chave: 'deslocamento', emoji: '🚗', rotulo: 'Deslocamento' },
  pessoal: { chave: 'pessoal', emoji: '📌', rotulo: 'Pessoal' },
  livre: { chave: 'livre', emoji: '🌿', rotulo: 'Livre' },
}
const temAlguma = (texto: string, chaves: string[]) => chaves.some((k) => temPalavra(texto, k))
export type ClienteVisual = { chave: string; nome: string; logo?: string; inicial?: string }
const CLIENTES_VISUAIS: { chaves: string[]; cliente: ClienteVisual }[] = [
  { chaves: ['boha'], cliente: { chave: 'boha', nome: 'Boha', logo: LOGO_BOHA } },
  { chaves: ['estrelar', 'aline'], cliente: { chave: 'estrelar', nome: 'Estrelar', logo: LOGO_ESTRELAR } },
  { chaves: ['hosana'], cliente: { chave: 'hosana', nome: 'Dra. Hosana', logo: LOGO_HOSANA } },
  { chaves: ['thaís', 'thais'], cliente: { chave: 'thais', nome: 'Thaís', inicial: 'T' } },
]
const clienteDoTexto = (texto: string) => CLIENTES_VISUAIS.find((x) => temAlguma(texto, x.chaves))?.cliente ?? null
/** Cliente da tarefa: etiqueta manda, título confirma. É o que troca o
 *  emoji genérico de trabalho pela logo/cor daquele cliente. */
export function clienteDe(titulo: string, nomes: string[] = []): ClienteVisual | null {
  for (const nome of nomes) {
    const achado = clienteDoTexto(nome)
    if (achado) return achado
  }
  return clienteDoTexto(titulo)
}
/** Ação de casa explícita no título: ganha de café/comida citados
 *  junto e até de etiqueta errada de alimentação. */
function casaForteDoTexto(t: string): CategoriaTarefa | null {
  if (temAlguma(t, ['varrer', 'vassoura', 'pano', 'faxina'])) return { ...CATEGORIAS.casa, emoji: '🧹' }
  if (temAlguma(t, ['louça', 'louca', 'pia', 'panela'])) return { ...CATEGORIAS.casa, emoji: '🧽' }
  if (temAlguma(t, ['banheiro', 'banho'])) return { ...CATEGORIAS.casa, emoji: '🚿' }
  if (temPalavra(t, 'lixo')) return { ...CATEGORIAS.casa, emoji: '🗑️' }
  if (temAlguma(t, ['limpar', 'arrumar', 'organizar'])) return CATEGORIAS.casa
  return null
}
function categoriaDoTexto(texto: string): CategoriaTarefa | null {
  const t = texto
  if (temAlguma(t, ['livre', 'folga'])) return CATEGORIAS.livre
  if (temAlguma(t, ['descanso', 'dormir', 'sono', 'telas fora', 'desligar'])) return { ...CATEGORIAS.descanso, emoji: temPalavra(t, 'dormir') || temPalavra(t, 'sono') ? '😴' : '🌙' }
  // Faxina manda no título (correção 2026-12-30): "varrer chão, passar
  // pano e café" é Casa — o café no fim não vira Alimentação.
  const faxina = casaForteDoTexto(t)
  if (faxina) return faxina
  if (temAlguma(t, ['café', 'cafe', 'almoço', 'almoco', 'jantar', 'lanche', 'comida', 'refeição', 'refeicao', 'alimentação', 'alimentacao', 'dieta', 'comer', 'marmita'])) {
    const emoji = temAlguma(t, ['café', 'cafe']) ? '☕' : temPalavra(t, 'lanche') ? '🥪' : temAlguma(t, ['comida', 'marmita']) ? '🍲' : '🍽️'
    return { ...CATEGORIAS.alimentacao, emoji }
  }
  if (temAlguma(t, ['mercado', 'feira', 'despensa'])) return { ...CATEGORIAS.alimentacao, emoji: '🛒' }
  if (temAlguma(t, ['roupa', 'lavanderia'])) return { ...CATEGORIAS.casa, emoji: '👕' }
  if (temAlguma(t, ['casa', 'cozinha', 'limpar', 'arrumar', 'organizar', 'mesa', 'cama', 'quarto'])) return CATEGORIAS.casa
  if (temAlguma(t, ['trabalho', 'cliente', 'clientes', 'boha', 'estrelar', 'aline', 'hosana', 'thaís', 'thais', 'gravar', 'gravação', 'gravacao', 'coletiva', 'coletivas', 'editar', 'edição', 'edicao', 'post', 'reel', 'story', 'stories', 'campanha', 'roteiro', 'arte', 'artes', 'site', 'sistema', 'marketing', 'vendas', 'recepção', 'recepcao', 'reunião', 'reuniao'])) return CATEGORIAS.trabalho
  if (temAlguma(t, ['treino', 'treinar', 'academia', 'musculação', 'musculacao', 'corrida', 'bike'])) return CATEGORIAS.treino
  if (temAlguma(t, ['g4', 'estudo', 'estudar', 'aula', 'ler', 'leitura', 'livro', 'curso'])) return CATEGORIAS.estudo
  if (temAlguma(t, ['finanças', 'financas', 'pagar', 'fatura', 'pix', 'boleto', 'aluguel', 'banco', 'dinheiro', 'conta'])) return CATEGORIAS.financas
  if (temAlguma(t, ['saúde', 'saude', 'psicóloga', 'psicologa', 'joelma', 'médico', 'medico', 'dentista', 'remédio', 'remedio'])) return { ...CATEGORIAS.saude, emoji: temAlguma(t, ['remédio', 'remedio']) ? '💊' : '❤️' }
  if (temAlguma(t, ['família', 'familia', 'mãe', 'mae', 'alice', 'enzo', 'sobrinho', 'sobrinhos', 'filha'])) return CATEGORIAS.familia
  if (temAlguma(t, ['deslocamento', 'ônibus', 'onibus', 'uber'])) return CATEGORIAS.deslocamento
  return null
}
/** Sono/descanso/telas fora NÃO são tarefa (decisão 2026-12-30): cama
 *  23h, aviso 22:30 pra desligar telas. Isso é só informativo no resumo
 *  do dia — fora do plano, do progresso, da próxima ação e dos stories.
 *  Alimentação, evento, gravação etc. continuam itens normais. */
export const ehSonoInformativo = (titulo: string) =>
  /^(descanso|dormir|sono|telas fora|folga|livre)\b/i.test(titulo.trim()) || /telas fora/i.test(titulo)
export const semSono = <T extends { titulo: string }>(blocos: T[]): T[] => blocos.filter((b) => !ehSonoInformativo(b.titulo))

/** Sono editável POR DIA (decisão 2026-12-30): padrão acordar 6h, telas
 *  fora 22:30, cama 23h — mas dia de folga/feriado ele muda na mão, ex.
 *  31/12 acordar 7:30. Mora em dia_blocos como bloco informativo
 *  "Sono do dia · acordar HH:MM · telas HH:MM · cama HH:MM" (sem hora,
 *  nunca tarefa): o app funciona sem o Muse e o Muse lê o que ele pôs. */
export type SonoDia = { acordar: string; telas: string; cama: string }
export const SONO_PADRAO: SonoDia = { acordar: '06:00', telas: '22:30', cama: '23:00' }
export const tituloSono = (sono: SonoDia) => `Sono do dia · acordar ${sono.acordar} · telas ${sono.telas} · cama ${sono.cama}`
export function sonoDoDia(blocos: { titulo: string; dia: string | null }[], dia: string): SonoDia {
  const b = blocos.find((x) => x.dia === dia && /^sono do dia\b/i.test(x.titulo.trim()))
  if (!b) return SONO_PADRAO
  const pega = (rotulo: string, padrao: string) => b.titulo.match(new RegExp(`${rotulo} (\\d{2}:\\d{2})`, 'i'))?.[1] ?? padrao
  return { acordar: pega('acordar', SONO_PADRAO.acordar), telas: pega('telas', SONO_PADRAO.telas), cama: pega('cama', SONO_PADRAO.cama) }
}
const fmtSono = (hora: string) => hora.endsWith(':00') ? `${Number(hora.slice(0, 2))}h` : `${Number(hora.slice(0, 2))}h${hora.slice(3)}`

/** Calculadora de sono de 8h + reajuste da rotina (conselho de
 *  especialistas 2026-12-31): ele preenche "vou dormir às", o Hub sugere
 *  acordar +8h (telas fora 30min antes) e mostra a prévia do reajuste
 *  ANTES de aplicar. Delta é contra o acordar já planejado daquele dia,
 *  então reaplicar o mesmo horário não desloca duas vezes. Só bloco
 *  pendente com hora e flexível desloca; feito, sono informativo e
 *  compromisso da noite (ceia, jantar, coletiva, gravação/reunião com
 *  cliente) são parede e não movem. */
export type MudancaRotina = { id: string; rotulo: string; antesHora: string; antesTitulo: string; novaHora: string; novoTitulo: string; nota?: string }
const minutosDeHora = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5))
const horaDeMinutos = (min: number) => {
  const m = ((min % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
export const sono8h = (dormir: string): SonoDia => ({
  cama: dormir,
  telas: horaDeMinutos(minutosDeHora(dormir) - 30),
  acordar: horaDeMinutos(minutosDeHora(dormir) + 8 * 60),
})
const RE_FAIXA_TITULO = /(\d{1,2})(?::(\d{2})|h(\d{2})?)\s*[–-]\s*(\d{1,2})(?::(\d{2})|h(\d{2})?)/ 
function faixaDoTitulo(titulo: string, horaBloco?: string | null): { ini: number; fim: number } | null {
  const m = titulo.match(RE_FAIXA_TITULO)
  if (!m) return null
  const ini = Number(m[1]) * 60 + Number(m[2] ?? m[3] ?? 0)
  const fim = Number(m[4]) * 60 + Number(m[5] ?? m[6] ?? 0)
  // Só é faixa do bloco se bate com a hora dele e dura no máximo 8h;
  // "janela 8h–20h" no título não vira duração de 12h.
  if (fim <= ini || fim - ini > 8 * 60) return null
  if (horaBloco && Math.abs(ini - minutosDeHora(horaBloco)) > 30) return null
  return { ini, fim }
}
function reescreverFaixa(titulo: string, delta: number): string {
  return titulo.replace(RE_FAIXA_TITULO, (trecho, h1, c1, m1, h2, c2, m2) => {
    const fmt = (minBruto: number, comDoisPontos: boolean) => { const min = ((minBruto % 1440) + 1440) % 1440; return comDoisPontos
      ? horaDeMinutos(min)
      : min % 60 === 0 ? `${Math.floor(min / 60)}h` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}` }
    const ini = Number(h1) * 60 + Number(c1 ?? m1 ?? 0) + delta
    const fim = Number(h2) * 60 + Number(c2 ?? m2 ?? 0) + delta
    const separador = trecho.includes('–') ? '–' : '-'
    return `${fmt(ini, Boolean(c1))}${separador}${fmt(fim, Boolean(c2))}`
  })
}
const ehFixoRotina = (b: Bloco) =>
  minutosDeHora(b.hora!) >= 18 * 60 ||
  /(ceia|virada|compromisso|reuni[aã]o|grava[cç][aã]o com|consulta|psic[oó]loga|joelma|anivers[aá]rio|coletivas?)/i.test(b.titulo)
export function calcularReajuste(blocos: Bloco[], dia: string, deltaBruto: number, acordarNovo?: string) {
  const delta = Math.max(-180, Math.min(180, deltaBruto))
  const doDia = blocos.filter((b) => b.dia === dia && b.hora && !b.feito && !ehSonoInformativo(b.titulo))
    .sort((a, b) => a.hora!.localeCompare(b.hora!) || a.ordem - b.ordem)
  const fixos = doDia.filter(ehFixoRotina)
  const ehCliente = (b: Bloco) => /(boha|estrelar|aline|hosana|tha[ií]s)/i.test(b.titulo) && !/trabalho/i.test(b.titulo)
  const flexiveis = doDia.filter((b) => !ehFixoRotina(b) && b.cor !== 'azul' && !ehCliente(b))
  // Parede é só compromisso da noite (>=18h); fixo da manhã é obstáculo
  // local, nunca teto do dia inteiro.
  const parede = fixos.filter((b) => minutosDeHora(b.hora!) >= 18 * 60)
    .reduce((menor, b) => Math.min(menor, minutosDeHora(b.hora!)), 22 * 60 + 30)
  const piso = acordarNovo ? minutosDeHora(acordarNovo) : 0
  const mudancas: MudancaRotina[] = []
  const conflitos: string[] = []
  let cursor = -Infinity
  flexiveis.forEach((b, i) => {
    const ini = minutosDeHora(b.hora!)
    const faixa = faixaDoTitulo(b.titulo, b.hora)
    const proximo = flexiveis[i + 1]
    const duracao = faixa ? faixa.fim - faixa.ini
      : proximo ? Math.max(15, Math.min(240, minutosDeHora(proximo.hora!) - ini)) : 30
    let novoIni = Math.max(ini + delta, cursor, ini + delta < piso && ini >= piso ? piso : 0)
    let nota: string | undefined
    const teto = parede - 15 - duracao
    if (novoIni > teto) {
      if (teto <= ini || teto < cursor) { conflitos.push(`${b.hora!.slice(0, 5)} ${b.titulo} — encostado no compromisso da noite, não move`); cursor = Math.max(cursor, ini + duracao); return }
      novoIni = teto
      nota = 'respiro comprimido pra não invadir a noite'
    }
    // Não invade compromisso fixo da manhã/tarde.
    const invasao = fixos.find((f) => {
      const fi = minutosDeHora(f.hora!)
      return novoIni < fi + 30 && novoIni + duracao > fi && ini + duracao <= fi
    })
    if (invasao) {
      const cap = minutosDeHora(invasao.hora!) - 15 - duracao
      if (cap <= ini || cap < cursor) { conflitos.push(`${b.hora!.slice(0, 5)} ${b.titulo} — bateria no compromisso das ${invasao.hora!.slice(0, 5)}, não move`); cursor = Math.max(cursor, ini + duracao); return }
      novoIni = cap; nota = 'respiro comprimido antes do compromisso'
    }
    cursor = novoIni + duracao
    if (novoIni === ini) return
    mudancas.push({
      id: b.id, rotulo: b.titulo, antesHora: b.hora!.slice(0, 5), antesTitulo: b.titulo,
      novaHora: horaDeMinutos(novoIni), novoTitulo: faixa ? reescreverFaixa(b.titulo, novoIni - ini) : b.titulo, nota,
    })
  })
  // Tarefa de cliente mora dentro do bloco: desloca o mesmo delta,
  // sem entrar no cursor e sem empurrar o resto do dia.
  for (const b of doDia.filter((x) => ehCliente(x) && !ehFixoRotina(x))) {
    const ini = minutosDeHora(b.hora!)
    const novoIni = Math.max(0, Math.min(1439, ini + delta))
    if (novoIni === ini) continue
    mudancas.push({ id: b.id, rotulo: b.titulo, antesHora: b.hora!.slice(0, 5), antesTitulo: b.titulo,
      novaHora: horaDeMinutos(novoIni), novoTitulo: faixaDoTitulo(b.titulo, b.hora) ? reescreverFaixa(b.titulo, novoIni - ini) : b.titulo })
  }
  mudancas.sort((a, b) => a.antesHora.localeCompare(b.antesHora))
  return { delta, deltaBruto, mudancas, fixos, conflitos }
}

/** Botãozinho de sono: só informa e edita o sono daquele dia.
 *  Decisão do Matheus (2026-12-31): NÃO reajusta a rotina nem move
 *  bloco nenhum — o planejamento fica como estava, mesmo dormindo
 *  menos de 8h. Mostra horário de dormir, acordar planejado, quanto
 *  tempo dorme, o ideal (8h) e o acordar ideal, só como referência. */
export function BotaoSono({ blocos, dia, salvarSono }: {
  blocos: Bloco[]
  dia: string
  salvarSono: (dia: string, sono: SonoDia) => Promise<boolean>
  aplicarSonoERotina: (dia: string, sono: SonoDia, mudancas: MudancaRotina[]) => Promise<boolean>
}) {
  const sono = sonoDoDia(blocos, dia)
  const [aberto, setAberto] = useState(false)
  const [rascunho, setRascunho] = useState<SonoDia>(sono)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  useEffect(() => { setAberto(false) }, [dia])
  const abrir = () => {
    tocar('abrir')
    setRascunho(sonoDoDia(blocos, dia)); setErro(''); setAberto((a) => !a)
  }
  const dormirMin = rascunho.cama ? minutosDeHora(rascunho.cama) : 0
  const acordarMin = rascunho.acordar ? minutosDeHora(rascunho.acordar) : 0
  const dormeMin = rascunho.cama && rascunho.acordar
    ? (acordarMin - dormirMin + 1440) % 1440 || 1440 : 0
  const acordarIdeal = rascunho.cama ? horaDeMinutos(dormirMin + 8 * 60) : ''
  const fmtDur = (min: number) => `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`
  const salvar = async () => {
    if (salvando || !rascunho.acordar || !rascunho.telas || !rascunho.cama) return
    setSalvando(true); setErro('')
    const ok = await salvarSono(dia, rascunho)
    setSalvando(false)
    if (!ok) { setErro('Não consegui salvar agora. Nada foi aplicado — tenta de novo.'); return }
    tocar('marcar'); setAberto(false)
  }
  return (
    <span className="sono-botao-wrap">
      <button data-sem-som type="button" className="sono-botao" onClick={abrir} aria-expanded={aberto}
        aria-label={`Sono de ${dia.slice(8)}/${dia.slice(5, 7)}: dormir ${fmtSono(sono.cama)}, acordar ${fmtSono(sono.acordar)}. Tocar pra mudar`}>
        🌙 dormir {fmtSono(sono.cama)} · acordar {fmtSono(sono.acordar)} <small>✎</small>
      </button>
      {aberto && (
        <span className="sono-editor" role="group" aria-label={`Sono de ${dia.slice(8)}/${dia.slice(5, 7)}`}>
          <span className="sono-calc">
            <label>Vou dormir às
              <input type="time" value={rascunho.cama} onChange={(e) => setRascunho((r) => ({ ...r, cama: e.target.value }))} aria-label="Hora que vou dormir" />
            </label>
            <button data-sem-som type="button" className="sono-padrao" onClick={() => setRascunho((r) => ({ ...r, cama: horaBrasilia() }))}>Dormir agora</button>
            <label>Acordar
              <input type="time" value={rascunho.acordar} onChange={(e) => setRascunho((r) => ({ ...r, acordar: e.target.value }))} aria-label="Hora de acordar neste dia" />
            </label>
            <strong>Tu dorme {fmtDur(dormeMin)} · ideal 8h → acordar ideal {fmtSono(acordarIdeal)}</strong>
            <small>Sem problema dormir menos de 8h. O planejamento fica como está — nada é reajustado.</small>
          </span>
          <label>Telas fora
            <input type="time" value={rascunho.telas} onChange={(e) => setRascunho((r) => ({ ...r, telas: e.target.value }))} aria-label="Hora de desligar as telas neste dia" />
          </label>
          <span className="sono-editor-acoes">
            <button data-sem-som type="button" className="sono-salvar" disabled={salvando} onClick={() => void salvar()}>
              {salvando ? 'Salvando…' : 'Salvar sono'}
            </button>
            <button data-sem-som type="button" className="sono-padrao" disabled={salvando} onClick={() => setAberto(false)}>Cancelar</button>
          </span>
          {erro && <small role="alert">{erro}</small>}
          <small>Só neste dia ({dia.slice(8)}/{dia.slice(5, 7)}). Informativo, não vira tarefa e não move nenhum bloco.</small>
        </span>
      )}
    </span>
  )
}

export function categoriaDe(titulo: string, nomes: string[] = []): CategoriaTarefa {
  const faxina = casaForteDoTexto(titulo)
  if (faxina) return faxina
  for (const nome of nomes) {
    const achada = categoriaDoTexto(nome)
    if (achada) {
      // Etiqueta diz a categoria; o título ainda escolhe o emoji fino
      // (louça dentro de Casa vira 🧽, café dentro de Alimentação vira ☕).
      const doTitulo = categoriaDoTexto(titulo)
      return doTitulo && doTitulo.chave === achada.chave ? doTitulo : achada
    }
  }
  return categoriaDoTexto(titulo) ?? CATEGORIAS.pessoal
}
/** Selo emoji + nome da categoria. Compacto = só o emoji (prévias e
 *  subtarefas), com o nome no aria-label. */
export function SeloCategoria({ titulo, nomes, compacto }: { titulo: string; nomes?: string[]; compacto?: boolean }) {
  const cat = categoriaDe(titulo, nomes)
  const cliente = cat.chave === 'trabalho' ? clienteDe(titulo, nomes) : null
  if (cliente) {
    return (
      <span className="categoria-selo categoria-cliente" data-categoria="trabalho" data-cliente={cliente.chave} data-compacto={compacto || undefined} role="img" aria-label={`Cliente: ${cliente.nome}`} title={cliente.nome}>
        {cliente.logo
          ? <img className="cliente-logo" src={cliente.logo} alt="" aria-hidden />
          : <span className="cliente-inicial" aria-hidden>{cliente.inicial}</span>}
        {!compacto && <span>{cliente.nome}</span>}
      </span>
    )
  }
  return (
    <span className="categoria-selo" data-categoria={cat.chave} data-compacto={compacto || undefined} role="img" aria-label={`Categoria: ${cat.rotulo}`} title={cat.rotulo}>
      <span aria-hidden>{cat.emoji}</span>
      {!compacto && <span>{cat.rotulo}</span>}
    </span>
  )
}
/** Ícone grande da próxima ação: logo do cliente quando é cliente. */
export function IconeCategoria({ titulo, nomes }: { titulo: string; nomes?: string[] }) {
  const cat = categoriaDe(titulo, nomes)
  const cliente = cat.chave === 'trabalho' ? clienteDe(titulo, nomes) : null
  if (cliente?.logo) return <img className="next-logo-cliente" data-cliente={cliente.chave} src={cliente.logo} alt="" aria-hidden />
  if (cliente) return <span aria-hidden>{cliente.inicial}</span>
  return <span aria-hidden>{cat.emoji}</span>
}

/** Cada atualização do Hub vira um story de novidade com resuminho,
 *  expira em 24h. Nova atualização = nova entrada aqui no topo. */
const NOVIDADES: { id: string; titulo: string; resumo: string; publicadaEm: string }[] = [
  {
    id: 'novidade-2026-12-31-stories-traco-chernobyl',
    titulo: 'Novidade no Hub',
    resumo: 'Os stories agora usam o traço do vídeo de Chernobyl que tu curtiu: ilustração desenhada à mão, tinta escura, azul de noite com luz laranja de brasa. Os oito temas refeitos nesse estilo — treino, finanças, casa, conteúdo, dieta, trabalho, sono e estudo. Story expira em 24h, imagem não acumula no banco.',
    publicadaEm: '2026-12-31T02:25:00-03:00',
  },
  {
    id: 'novidade-2026-12-31-trabalho-lapidado',
    titulo: 'Novidade no Hub',
    resumo: 'Trabalho lapidado no mesmo capricho da dispensa: cada cliente com sua cor de identidade tingindo a caixinha (Boha amarelo, Estrelar rosa, Hosana dourado, Thaís verde-azulado), chip de pendentes, barrinha de progresso do cliente, emoji pelo tipo de tarefa — gravar, postar, campanha, arte — e chip de data colorido: hoje laranja, atrasada vermelha, sem data amarela. Feita fica branco-esverdeada igual à Dieta. Funcional igual, só mais bonito de olhar e mais rápido de ler.',
    publicadaEm: '2026-12-31T02:10:00-03:00',
  },
  {
    id: 'novidade-2026-12-31-despensa-stories-visuais',
    titulo: 'Novidade no Hub',
    resumo: 'Despensa e pratos ganharam cara: cada alimento com seu emoji e cor, refeição com o prato reconhecível de relance. E os stories ficaram personalizados de verdade: imagem real por assunto — dieta, trabalho, sono e estudo entraram no banco, além de treino, finanças, casa e conteúdo. Story expira em 24h, então a imagem não acumula no banco.',
    publicadaEm: '2026-12-31T01:55:00-03:00',
  },
  {
    id: 'novidade-2026-12-31-trabalho-responsividade',
    titulo: 'Novidade no Hub',
    resumo: 'Módulo novo: Trabalho, no lugar de Clientes na barra. Abrir já mostra as tarefas pendentes de todos os clientes, rolando a tela, cada cliente na sua caixinha recolhível — inclusive tarefa sem data. Entrar no cliente mostra as mesmas tarefas: adicionar lá reflete fora e vice-versa, já categorizado. Abrir módulo numa tarefa de cliente cai direto na caixinha dele, nunca mais no Plano do dia antigo. E a auditoria completa de responsividade: Ano e Mês não rolam mais de lado, Ano com um mês por linha e dias tocáveis, Semana centrando sem depender do zoom. Tamanho menor continua.',
    publicadaEm: '2026-12-31T01:45:00-03:00',
  },
  {
    id: 'novidade-2026-12-31-tamanho-da-tela-engrenagem',
    titulo: 'Novidade no Hub',
    resumo: 'Agora tu escolhe o tamanho da visualização na engrenagem ⚙️: Menor, Normal ou Maior. Já vem no Menor, daquele jeito compacto que tu curtiu, e fica salvo no aparelho. Mudou, vale pra tela inteira na hora.',
    publicadaEm: '2026-12-31T01:20:00-03:00',
  },
  {
    id: 'novidade-2026-12-31-responsividade-calendario-grafico',
    titulo: 'Novidade no Hub',
    resumo: 'Responsividade corrigida no celular, mantendo o visual menor que tu curtiu: o calendário do mês não corta mais na direita (as 7 colunas agora cabem na tela), o gráfico do ano nas Finanças não sobrepõe mais janeiro e fevereiro — o valor do mês virou uma etiquetinha por cima da barra — e a barra de cima não fica mais pela metade. Tudo compacto e agradável, do jeito que apareceu pra ti.',
    publicadaEm: '2026-12-31T01:15:00-03:00',
  },
  {
    id: 'novidade-2026-12-31-sono-sem-reajustar-tempo-livre-verde',
    titulo: 'Novidade no Hub',
    resumo: 'Sono simplificado do teu jeito: tirei o reajustar. Agora o botão 🌙 só mostra horário de dormir, acordar, quanto tempo tu dorme, o ideal de 8h e o acordar ideal — sem mover nenhum bloco e sem problema dormir menos de 8h. Amanhã segue acordar 7:30 e o planejamento fica como estava. E o tempo livre do Resumo saiu do vermelho: agora é verde bonito, combinando com o livre.',
    publicadaEm: '2026-12-31T00:20:00-03:00',
  },
  {
    id: 'novidade-2026-12-31-sono-8h-resumo-6h',
    titulo: 'Novidade no Hub',
    resumo: 'Sono com calculadora de 8h: no botão 🌙 tu preenche "vou dormir às" (ou toca Dormir agora), o Hub sugere acordar 8h depois e mostra a prévia do reajuste da rotina antes de aplicar — bloco flexível desloca, feito e compromisso da noite não movem, e dá pra desfazer. E todo dia às 6h da manhã entra o story Resumo do dia, o primeiro da linha, com o que tem no teu dia.',
    publicadaEm: '2026-12-31T00:02:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-sono-sem-duplicar-plano',
    titulo: 'Novidade no Hub',
    resumo: 'O botão de sono saiu do Plano do dia — ele ficava duplicado. Agora o sono mora só no espacinho próprio logo abaixo do Resumo do dia, onde tu muda acordar, telas fora e cama daquele dia. E amanhã, 31/12, corrigi o horário que tinha ido errado: acordar 7:30, telas fora 22:30 e cama 23h.',
    publicadaEm: '2026-12-30T23:59:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-financas-saldo-atual',
    titulo: 'Novidade no Hub',
    resumo: 'Finanças ganhou o quadradinho próprio do Saldo atual, bem exposto na Visão geral: os -R$ 293,92 são o teu saldo de hoje, não um "saldo anterior" escondido. Tu corrige ali mesmo quando mudar, e é esse número que abre a conta de janeiro, sem contar duas vezes.',
    publicadaEm: '2026-12-30T23:50:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-sono-espaco-proprio-tempo-livre',
    titulo: 'Novidade no Hub',
    resumo: 'O botão de sono saiu do meio do Resumo do dia e ganhou um espacinho próprio logo abaixo do cartão, pra tu mudar acordar, telas fora e cama daquele dia sem estranheza. E o Resumo agora mostra também o tempo livre do dia, resumido igual ao trabalho: total livre e as faixas, sem contar sono e telas fora como livre.',
    publicadaEm: '2026-12-30T23:45:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-financas-grafico-anual-principal',
    titulo: 'Novidade no Hub',
    resumo: 'Finanças redesenhada pra entender de relance: todos os meses do ano no topo com o mês marcado, entra no mês, saiu no Pix e cartão separados, contas pagas e quanto falta pagar. O gráfico do ano virou o principal e atualiza conforme tu me fala os gastos — Pix desconta no mês, cartão no mês seguinte. Embaixo, contas fixas com total e o que entra dos clientes. O estudo ganhou botão próprio e tela separada, e o Fluxo de janeiro virou botão e tela separada e detalhada, inspirada no Plano do dia: próxima ação no topo, linha do tempo por dia com saldo depois de cada evento e trilha marcável.',
    publicadaEm: '2026-12-30T23:42:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-ano-inteiro-carrossel-leve',
    titulo: 'Novidade no Hub',
    resumo: 'Planejamento ganhou a visão Ano: os 12 meses de uma vez, cada um com resuminho e mini calendário — toca num dia e abre ele no Mês, toca no nome do mês e entra nele. Os dados agora carregam o ano inteiro, não só três meses. O carrossel da Semana ficou leve no celular, sem travar nem rolar por dentro do cartão, e o editor do que vai dentro do bloco ficou sutil, sem pesar no card.',
    publicadaEm: '2026-12-30T23:35:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-dentro-do-bloco-observacao',
    titulo: 'Novidade no Hub',
    resumo: 'Agora tu clica em qualquer bloco ou tarefa — no Plano do dia, na Semana ou no Mês — e coloca o que vai ter dentro dele e uma observação, na mão, sem depender de mim. Sobe pro Plano do dia na hora, porque é a mesma fonte que eu leio. E varrer chão, passar pano e café virou Casa, não Alimentação.',
    publicadaEm: '2026-12-30T23:20:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-sono-editavel-por-dia',
    titulo: 'Novidade no Hub',
    resumo: 'Sono agora tu muda por dia, na mão: o botãozinho 🌙 no Resumo do dia, no Plano do dia e no dia aberto da Semana/Mês abre acordar, telas fora e cama daquele dia. Amanhã, 31/12, já deixei acordar 7:30 em vez de 6h. O padrão segue 6h · telas 22:30 · cama 23h, e continua informativo, sem virar tarefa.',
    publicadaEm: '2026-12-30T23:14:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-duonosmkg-botao-calendario',
    titulo: 'Novidade no Hub',
    resumo: 'DuoNoSmkg na tela inicial com botão pra marcar hoje sem fumar, e calendário da ofensiva no Progresso: 🔥 confirmado, verde limpo, ❄️ congelado. Dia congelado não avança nem quebra: 27, 28 e 29/12 descontados, 119 vira 116 dias reais.',
    publicadaEm: '2026-12-30T23:12:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-cores-categorias-clientes',
    titulo: 'Novidade no Hub',
    resumo: 'Cores por categoria do teu jeito: momento livre verdinho e explícito, alimentação azulzinha, casa laranja e trabalho vermelho, sem tudo roxo. Tarefa de cliente agora se identifica pela logo oficial e pela cor dele — Boha amarelo e preto, Estrelar rosa e preto, Dra. Hosana dourado — no Plano, na Semana, no Mês e no Resumo do dia.',
    publicadaEm: '2026-12-30T23:09:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-sono-informativo',
    titulo: 'Novidade no Hub',
    resumo: 'Dormir e telas fora saíram das tarefas: isso tu já sabe, não precisa marcar feito. Agora é só informativo no Resumo do dia — 🌙 22:30 telas fora, cama 23h até 6h — e o resto da noite aparece livre. Alimentação, evento e gravação continuam itens normais do plano.',
    publicadaEm: '2026-12-30T23:02:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-categoria-visual-tarefas',
    titulo: 'Novidade no Hub',
    resumo: 'Tarefa agora tem identificação visual por categoria: 🍽️ Alimentação, 💼 Trabalho, 🏠 Casa, 🏋️ Treino, 📚 Estudo e o resto, com emoji e nome no Plano do dia, na Semana, no Mês e no Resumo do dia. Almoço não parece mais tarefa de trampo, e louça aparece como casa.',
    publicadaEm: '2026-12-30T22:53:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-carrossel-dia-centrado',
    titulo: 'Novidade no Hub',
    resumo: 'Carrossel da Semana corrigido: o dia escolhido fica sempre no meio, com o anterior e o próximo dos lados. As setas andam um dia por vez, sem pular, arrastar com o dedo muda o dia e os dias que já passaram ficam mais apagados. Mudar o horário ali atualiza na hora o Plano do dia e o Resumo do dia.',
    publicadaEm: '2026-12-30T22:49:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-mes-sutil-mudar-hora',
    titulo: 'Novidade no Hub',
    resumo: 'Visão do Mês mais sutil: a célula mostra só um resuminho (pontinhos e quantos itens tem), sem título apertado — clicando no dia, abre tudo embaixo. E tarefa que já existe agora muda de horário na mão: toca na hora dela no Plano do dia, na Semana ou no Mês e escolhe a nova, com desfazer no aviso.',
    publicadaEm: '2026-12-30T22:52:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-semana-mes-autonomia',
    titulo: 'Novidade no Hub',
    resumo: 'Semana virou carrossel de retângulos: cada dia já mostra o que tem dentro, tu arrasta entre os dias e mexe direto no cartão — marca feito, remove com desfazer e acrescenta com hora se quiser. No Mês, cada dia mostra um resumo do que tem e, clicando, abre o dia inteiro pra acrescentar ou remover. O Hub funciona sem mim; eu leio o que tu coloca lá.',
    publicadaEm: '2026-12-30T22:47:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-plano-desfazer-remover-manual',
    titulo: 'Novidade no Hub',
    resumo: 'Plano do dia agora tem Desfazer no que tu marcou feito e Remover pra tirar a tarefa daquele dia, com desfazer no aviso se foi sem querer. E dentro do Bloco 1 e do Bloco 2 de trabalho tu escreve manualmente o que vai fazer, direto no bloco.',
    publicadaEm: '2026-12-30T22:43:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-dieta-manual',
    titulo: 'Novidade no Hub',
    resumo: 'Dieta agora tem adição manual: tu mesmo coloca item na despensa e refeição de hoje (com hora, se quiser) direto na tela, sem precisar falar no chat. Falar comigo continua funcionando do mesmo jeito.',
    publicadaEm: '2026-12-30T22:40:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-stories-adicionado-ao-plano',
    titulo: 'Novidade no Hub',
    resumo: 'Story de confirmação sem jargão: saiu o "Colocado" que não explicava nada. Agora o círculo diz "No plano", a etiqueta diz "Adicionado ao teu plano" e o texto explica o dia e a hora em que a tarefa entrou, deixando claro que é só confirmação.',
    publicadaEm: '2026-12-30T22:36:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-trabalho-padrao-resumo',
    titulo: 'Novidade no Hub',
    resumo: 'Trabalho de janeiro padronizado enquanto a escala não decide: Bloco 1 das 9h às 12h, almoço ao meio-dia e Bloco 2 das 14h às 18h, sem fragmentos. O cartão virou Resumo do dia, com próxima tarefa, botão Ver plano e gráfico que acompanha o dia escolhido no Plano do dia.',
    publicadaEm: '2026-12-30T22:35:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-plano-navegavel',
    titulo: 'Novidade no Hub',
    resumo: 'Plano do dia navegável: setas pra avançar e voltar de dia, toque na data pra pular direto pro dia que tu quer, e botão Hoje pra voltar. Adiar agora empurra um dia a partir do dia do bloco.',
    publicadaEm: '2026-12-30T22:17:30-03:00',
  },
  {
    id: 'novidade-2026-12-30-financas-planilha',
    titulo: 'Novidade no Hub',
    resumo: 'Finanças no estilo da tua planilha: aba Fluxo de janeiro dia a dia, aba Contas fixas e dívidas (Pix separado do cartão, tênis dentro do cartão sem contar duas vezes) e aba Ano com os meses lado a lado, sobra depois das fixas e SOBRA final. Guardar metade continua.',
    publicadaEm: '2026-12-30T22:16:17-03:00',
  },
  {
    id: 'novidade-2026-12-30-24h-stories-enxutos',
    titulo: 'Novidade no Hub',
    resumo: 'Reunião de especialistas aplicada: cartão 24h enxuto, sem legenda nem texto cortado, trabalho manhã/tarde numa linha só. Stories com teto total: próxima + ações, confirmações e avisos sem lotar, educativo 1 por dia. Bloco 14h–15h sem sentido saiu de janeiro inteiro.',
    publicadaEm: '2026-12-30T22:15:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-clientes-pendencias',
    titulo: 'Novidade no Hub',
    resumo: 'Clientes agora tem pendências próprias em cada um: Boha criar campanha e checar os próximos posts, Estrelar e Hosana com até onde tem programado e o que falta deixar programado. Tarefa de cliente mora lá dentro, não no Hoje.',
    publicadaEm: '2026-12-30T03:56:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-bloco-trabalho-obvio',
    titulo: 'Novidade no Hub',
    resumo: 'Hoje agora é bloco de trabalho: Bloco 1, Bloco 2, com as tarefas dos clientes dentro como subtarefas — nenhuma tarefa de cliente vira card solto. No cartão 24h fica óbvio quanto tempo de trabalho tu tem de manhã e de tarde, e a semana ficou enxuta: só Bloco 1 e Bloco 2 de trabalho.',
    publicadaEm: '2026-12-30T03:53:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-financas-trilha-guardar',
    titulo: 'Novidade no Hub',
    resumo: 'Finanças ganhou trilha do mês dia a dia marcável (dia 05 Boha entra e paga a mãe, sequência até o fim), aba Custos Pix do que tu vai falando, aba Guardar com metade da sobra e saldo anterior que tu preenche. Tênis corrigido no cartão.',
    publicadaEm: '2026-12-30T03:45:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-financas-layout',
    titulo: 'Novidade no Hub',
    resumo: 'Finanças no teu design: recebimentos em cima com a data certinha (05 Boha, 10 Hosana, 11 Aline), gastos no Pix com as fixas descontando no dia, e cartão diferenciado — fatura fecha dia 09 e depois não gasta mais naquele ciclo.',
    publicadaEm: '2026-12-30T03:36:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-financas-panorama',
    titulo: 'Novidade no Hub',
    resumo: 'Finanças com panorama e nomes: hábitos de consumo, fixas no Pix R$ 1.464, janeiro sem Adobe nem Claude daqui pra frente e cartão no tempo até parcela zerar em junho.',
    publicadaEm: '2026-12-30T02:54:02-03:00',
  },
  {
    id: 'novidade-2026-12-30-financas-refeitas',
    titulo: 'Novidade no Hub',
    resumo: 'Finanças refeita pra ajudar de verdade: sobra prevista de janeiro na frente, fluxo dia a dia com o aperto antes do Boha entrar, entra por cliente, sai comprometido sem dupla contagem e cartão caindo. Wellhub e Claude fora da conta.',
    publicadaEm: '2026-12-30T02:40:25-03:00',
  },
  {
    id: 'novidade-2026-12-30-dia-24h-subtarefas',
    titulo: 'Novidade no Hub',
    resumo: 'O cartão do dia agora é 24h: sono, livre, treino, G4, Boha e outros clientes preenchendo o quanto gastam no dia. E no plano, bloco de trabalho abre com as tarefas dos clientes como subtarefas pra marcar feito.',
    publicadaEm: '2026-12-30T02:42:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-bloco-subtarefas',
    titulo: 'Novidade no Hub',
    resumo: 'No plano do dia, bloco de trabalho de manhã e à tarde agora abre: dentro dele ficam as tarefas dos clientes daquele período como subtarefas, com caixinha pra marcar feito sem sair do bloco.',
    publicadaEm: '2026-12-30T02:40:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-linha-blocos',
    titulo: 'Novidade no Hub',
    resumo: 'A linha do dia virou blocos proporcionais: Boha 6h, clientes 4h/2h, G4, treino, casa e descanso, cada um com sua cor e largura pelo tempo real. Toca num bloco pra ver o detalhe.',
    publicadaEm: '2026-12-30T02:35:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-semana-a-b',
    titulo: 'Novidade no Hub',
    resumo: 'Regra semana A/B resgatada e visível nos stories educativos: semana A Boha manhã seg/qua/sex e tarde ter/qui, semana B inverte. Janeiro conferido bloco a bloco, tudo batendo.',
    publicadaEm: '2026-12-30T01:34:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-barrinhas-imagens-proxima',
    titulo: 'Novidade no Hub',
    resumo: 'Barrinhas só dos stories que faltam ver, imagem sem corte nem emenda, e próxima ação vista fica oculta até a pendente mudar.',
    publicadaEm: '2026-12-30T01:16:00-03:00',
  },
  {
    id: 'novidade-2026-12-30-hero-saudacao-hora',
    titulo: 'Novidade no Hub',
    resumo: 'Saudação e hora encaixadas no topo do eclipse, sem apertar. E as instruções antigas de stories saíram do teu plano: eram pra mim, já cumpridas.',
    publicadaEm: '2026-12-30T01:12:00-03:00',
  },
  {
    id: 'novidade-2026-12-29-correcoes-stories-conversa',
    titulo: 'Novidade no Hub',
    resumo: 'Correções: stories na ordem certa (próxima, ações, confirmações, novidade por último), confirmação em verde suave, flashcard rola texto longo, swipe e desfazer arrumados, e a conversa não congela mais.',
    publicadaEm: '2026-12-29T22:54:00-03:00',
  },
  {
    id: 'novidade-2026-12-29-foto-story-travada',
    titulo: 'Novidade no Hub',
    resumo: 'Foto travada no círculo sem gota, vetor do flashcard menor atrás do título, navegação igual Instagram tocando pro próximo, e visto apagado mas reconhecível.',
    publicadaEm: '2026-12-29T22:45:00-03:00',
  },
  {
    id: 'novidade-2026-12-29-stories-educativos',
    titulo: 'Novidade no Hub',
    resumo: 'Stories educativos frequentes: o sistema se vendendo pra tu, por que criamos, como funciona e incentivo a usar. Desliga quando quiser na engrenagem.',
    publicadaEm: '2026-12-29T22:16:00-03:00',
  },
  {
    id: 'novidade-2026-12-29-stories-corrigidos',
    titulo: 'Novidade no Hub',
    resumo: 'Stories corrigidos: avatarzinho no canto sem saltar por cima da foto, etiqueta sem sobrepor, badge reto e linha sem lotação. Só a novidade mais recente aparece.',
    publicadaEm: '2026-12-29T22:13:00-03:00',
  },
  {
    id: 'novidade-2026-12-29-plano-stories',
    titulo: 'Novidade no Hub',
    resumo: 'Plano de notificações de story na linha pra tu aprovar: bom dia, clientes, treino, jantar, boa noite, resumo da semana e mais. Cada um com horário e exemplo.',
    publicadaEm: '2026-12-29T22:02:00-03:00',
  },
  {
    id: 'novidade-2026-12-29-story-so-entendi',
    titulo: 'Novidade no Hub',
    resumo: 'Story agora só avisa, botão sempre Entendi. Marcar feito é lá no plano. E feito ficou discreto, sem verdinho aceso.',
    publicadaEm: '2026-12-29T21:56:00-03:00',
  },
  {
    id: 'novidade-2026-12-29-feito-discreto',
    titulo: 'Novidade no Hub',
    resumo: 'Feito agora fica discreto, apagado igual visto, sem verdinho aceso chamando atenção. Check pequeno, só pra confirmar que pode desligar disso.',
    publicadaEm: '2026-12-29T21:54:00-03:00',
  },
  {
    id: 'novidade-2026-12-29-visto-oculto-imagem-gerada',
    titulo: 'Novidade no Hub',
    resumo: 'Story visto agora fica bem oculto, igual Instagram. E os temas ganharam imagem gerada de verdade: treino, finanças, casa e conteúdo.',
    publicadaEm: '2026-12-29T21:52:00-03:00',
  },
  {
    id: 'novidade-2026-12-29-stories-personalizados',
    titulo: 'Novidade no Hub',
    resumo: 'Módulos voltaram a entrar, stories com imagem do assunto, próxima ação pendente no topo e story de novidade a cada atualização.',
    publicadaEm: '2026-12-29T21:36:00-03:00',
  },
]

/** Stories educativos frequentes (29/12): marketing do próprio sistema
 *  se vendendo pra ele — porquê, como funciona, incentivo a usar.
 *  Rotativos: 3 por dia, mudando a cada dia, até ele desligar na
 *  engrenagem. Viu = oculto naquele dia; amanhã volta outro trio. */
const EDUCATIVOS: Omit<Story, 'id'>[] = [
  { titulo: 'Por que o Hub existe', subtitulo: 'Tua cabeça não é depósito. O Hub guarda, tu executa.', tipo: 'aviso', badge: '★', rotulo: 'Porquê', rotuloCurto: 'Porquê', carinha: MUSE, tema: 'generico-brilho', info: { forma: 'comparacao', antes: 'Tudo na cabeça', depois: 'Tudo no Hub', legenda: 'cabeça livre pra criar e vender' } },
  { titulo: 'Caixa de captura: despeja aqui', subtitulo: 'Lembrou de algo? Joga no flutuante. Eu tria e encaixo no dia.', tipo: 'aviso', badge: 'i', rotulo: 'Captura', rotuloCurto: 'Captura', carinha: MUSE, tema: 'generico-raio', info: { forma: 'passos', itens: ['Tu despeja no flutuante', 'Eu encaixo no dia certo', 'Story confirma com horário'] } },
  { titulo: 'Próxima ação, sempre uma', subtitulo: 'Sem escolher entre 20 coisas: o topo da linha diz a próxima.', tipo: 'aviso', badge: 'i', rotulo: 'Foco', rotuloCurto: 'Foco', carinha: MUSE, tema: 'generico-alvo', info: { forma: 'numero', grande: '1', legenda: 'ação por vez · o resto espera no plano' } },
  { titulo: 'Clientes sem te perder', subtitulo: 'Boha, Estrelar e Hosana: ação real de cada cliente no dia.', tipo: 'aviso', badge: 'i', rotulo: 'Clientes', rotuloCurto: 'Clientes', carinha: BOHA, tema: 'treino', info: { forma: 'passos', itens: ['Resumo do dia às 6h no topo', 'Escopo e calendário por cliente', 'Nada cai no esquecimento'] } },
  { titulo: 'Finanças sem labuta', subtitulo: 'Tu fala o gasto, eu lanço e categorizo. Pix ou crédito, sem planilha.', tipo: 'aviso', badge: 'i', rotulo: 'Finanças', rotuloCurto: 'Dinheiro', carinha: MUSE, tema: 'pagar', info: { forma: 'comparacao', antes: 'Extrato confuso', depois: 'Entendimento claro', legenda: '3 meses lidos, padrões na tela' } },
  { titulo: 'Rotina que te carrega', subtitulo: 'Treino, G4, jantar, telas fora: o dia já vem montado.', tipo: 'aviso', badge: 'i', rotulo: 'Rotina', rotuloCurto: 'Rotina', carinha: MUSE, tema: 'cama', info: { forma: 'passos', itens: ['6h treino · 8h G4', 'Trabalho até 18h', '22:30 telas fora · 23h cama'] } },
  { titulo: 'DuoNoSmkg: um dia de cada vez', subtitulo: 'Registra o resistido e vê a sequência crescer. Sem culpa, com constância.', tipo: 'aviso', badge: '★', rotulo: 'DuoNoSmkg', rotuloCurto: 'Duo', carinha: MUSE, tema: 'generico-alvo', info: { forma: 'numero', grande: '+1 dia', legenda: 'cada registro é prova pra ti mesmo' } },
  { titulo: 'Story visto some, guardado fica', subtitulo: 'Entendi oculta igual Instagram. Bookmark guarda na captura pro Muse triar.', tipo: 'aviso', badge: 'i', rotulo: 'Como funciona', rotuloCurto: 'Stories', carinha: MUSE, tema: 'post', info: { forma: 'passos', itens: ['Viu → fica oculto', 'Guardou → captura', '24h → expira sozinho'] } },
  { titulo: 'Tu captura falando, eu organizo', subtitulo: 'Nunca 100% dependente: a estrutura é tua, eu executo o chato.', tipo: 'aviso', badge: '★', rotulo: 'Porquê', rotuloCurto: 'Sistema', carinha: MUSE, tema: 'generico-calendario', info: { forma: 'comparacao', antes: 'Apagar incêndio', depois: 'Dia planejado', legenda: 'janeiro excepcional, por merecimento' } },
]
const CHAVE_VISTOS = 'hub-stories-vistos'
/** Visto vale 24h da idade real: carimbo futuro (relógio trocado) não vale. */
const vistoValido = (ts: unknown): ts is number =>
  typeof ts === 'number' && Number.isFinite(ts) && ts <= Date.now() && Date.now() - ts < 24 * 3600_000
const lerVistos = (): Record<string, number> => {
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE_VISTOS) ?? '{}') as Record<string, number>
    const limpo = Object.fromEntries(Object.entries(bruto).filter(([, ts]) => vistoValido(ts)))
    if (Object.keys(limpo).length !== Object.keys(bruto).length) {
      try { localStorage.setItem(CHAVE_VISTOS, JSON.stringify(limpo)) } catch { /* sem storage */ }
    }
    return limpo
  } catch { return {} }
}
/** Hora em que o bloco foi jogado/postado (criado_em), no fuso dele. */
const horaPostado = (b: Bloco) => b.criado_em
  ? new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Sao_Paulo' }).format(new Date(b.criado_em))
  : null
const ehFeriado = (d: string) => d.slice(5) === FERIADO_ANO_NOVO
const nomeMesDe = (anoMes: string) =>
  new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' })
    .format(new Date(Date.UTC(Number(anoMes.slice(0, 4)), Number(anoMes.slice(5, 7)) - 1, 1)))

/** Blocos do mês corrente + etiquetas. Fonte única: dia_blocos.
 *  Erro de carregamento é erro (nunca vira "dia livre"); marcar/mover
 *  devolvem sucesso pra toast só aparecer se gravou. */
export function useBlocos() {
  const hoje = hojeBrasiliaIso()
  const [blocos, setBlocos] = useState<Bloco[] | null>(null)
  const [etiquetas, setEtiquetas] = useState<Etiqueta[]>([])
  const [erro, setErro] = useState(false)
  const [atualizando, setAtualizando] = useState(false)
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState<Date | null>(null)
  const blocosRef = useRef<Bloco[] | null>(null)
  const cargaSeqRef = useRef(0)
  useEffect(() => { blocosRef.current = blocos }, [blocos])
  const carregar = useCallback(async () => {
    const seq = ++cargaSeqRef.current
    setAtualizando(true)
    // Ano inteiro (decisão 2026-12-30): do 1º de janeiro deste ano ao
    // 31 de dezembro do ano que vem — a visão Ano é a mais importante
    // do planejamento. Paginado de 1000 em 1000 pra não truncar.
    const ano = Number(hoje.slice(0, 4))
    const de = `${ano}-01-01`
    const ate = `${ano + 1}-12-31`
    const buscarAno = async (): Promise<{ dados: Bloco[]; erro: boolean }> => {
      const todos: Bloco[] = []
      for (let pagina = 0; ; pagina++) {
        const b = await supabase.from('dia_blocos')
          .select('id, titulo, hora, dia, ordem, feito, cor, etiquetas, checklist, criado_em')
          .or(`dia.is.null,and(dia.gte.${de},dia.lte.${ate})`)
          .order('dia').order('ordem')
          .range(pagina * 1000, pagina * 1000 + 999)
        if (b.error) return { dados: todos, erro: true }
        todos.push(...(b.data as Bloco[]))
        if ((b.data as Bloco[]).length < 1000) return { dados: todos, erro: false }
      }
    }
    const [b, e] = await Promise.all([buscarAno(), supabase.from('dia_etiquetas').select('id, nome')])
    if (seq !== cargaSeqRef.current) return // resposta velha não sobrescreve edição nova
    if (b.erro) {
      setErro(true)
      setBlocos((atual) => atual ?? [])
    } else {
      setErro(false)
      setBlocos(b.dados.map((x) => ({ ...x, etiquetas: x.etiquetas ?? [], checklist: Array.isArray(x.checklist) ? x.checklist : [] })))
      setUltimaAtualizacao(new Date())
    }
    if (!e.error) setEtiquetas(e.data as Etiqueta[])
    setAtualizando(false)
  }, [hoje])
  useEffect(() => {
    void carregar()
    // Auto-refresh leve: a cada 60s com a aba visível, ao voltar o foco
    // e ao reabrir a aba/app (visibilitychange) — Muse alimenta pelo
    // chat e o Hoje acompanha sem ele precisar recarregar a página.
    const t = window.setInterval(() => { if (!document.hidden) void carregar() }, 60_000)
    const aoVoltar = () => { if (!document.hidden) void carregar() }
    window.addEventListener('focus', aoVoltar)
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      window.clearInterval(t)
      window.removeEventListener('focus', aoVoltar)
      document.removeEventListener('visibilitychange', aoVoltar)
    }
  }, [carregar])
  const marcar = useCallback(async (id: string, feito: boolean): Promise<boolean> => {
    setBlocos((bs) => bs?.map((b) => (b.id === id ? { ...b, feito } : b)) ?? bs)
    const r = await supabase.from('dia_blocos').update({ feito }).eq('id', id)
    if (r.error) { tocar('erro'); void carregar(); return false }
    return true
  }, [carregar])
  /** Move o bloco pra outro dia (menu ··· do story / swipe ← do plano). */
  const mover = useCallback(async (id: string, dia: string | null): Promise<boolean> => {
    setBlocos((bs) => bs?.map((b) => (b.id === id ? { ...b, dia } : b)) ?? bs)
    const r = await supabase.from('dia_blocos').update({ dia }).eq('id', id)
    if (r.error) { tocar('erro'); void carregar(); return false }
    return true
  }, [carregar])
  /** Ele muda o horário de uma tarefa que já existe, na mão. */
  const mudarHora = useCallback(async (id: string, hora: string | null): Promise<boolean> => {
    setBlocos((bs) => bs?.map((b) => (b.id === id ? { ...b, hora } : b)) ?? bs)
    const r = await supabase.from('dia_blocos').update({ hora }).eq('id', id)
    if (r.error) { tocar('erro'); void carregar(); return false }
    return true
  }, [carregar])
  /** Ele corrige o título de uma tarefa na mão. */
  const mudarTitulo = useCallback(async (id: string, titulo: string): Promise<boolean> => {
    if (!titulo.trim()) return false
    setBlocos((bs) => bs?.map((b) => (b.id === id ? { ...b, titulo: titulo.trim() } : b)) ?? bs)
    const r = await supabase.from('dia_blocos').update({ titulo: titulo.trim() }).eq('id', id)
    if (r.error) { tocar('erro'); void carregar(); return false }
    return true
  }, [carregar])
  /** Captura simples num dia (semana/mês): bloco novo naquele dia. */
  const adicionar = useCallback(async (titulo: string, dia: string | null, hora?: string | null, etiquetasNovas: string[] = []): Promise<string | null> => {
    const id = crypto.randomUUID()
    const r = await supabase.from('dia_blocos').insert({ id, titulo, dia, hora: hora || null, ordem: 999, etiquetas: etiquetasNovas })
    if (r.error) { tocar('erro'); return null }
    setBlocos((bs) => [...(bs ?? []), { id, titulo, hora: hora || null, dia, ordem: 999, feito: false, cor: 'roxo', etiquetas: etiquetasNovas }])
    return id
  }, [])
  /** Subtarefa do checklist dentro do bloco de trabalho. */
  const marcarSubtarefa = useCallback(async (blocoId: string, itemId: string, feito: boolean): Promise<boolean> => {
    if (!blocosRef.current?.some((b) => b.id === blocoId)) return false
    let novoChecklist: ItemChecklist[] = []
    setBlocos((bs) => bs?.map((b) => {
      if (b.id !== blocoId) return b
      novoChecklist = (b.checklist ?? []).map((i) => (i.id === itemId ? { ...i, feito } : i))
      return { ...b, checklist: novoChecklist }
    }) ?? bs)
    const r = await supabase.from('dia_blocos').update({ checklist: novoChecklist }).eq('id', blocoId)
    if (r.error) { tocar('erro'); void carregar(); return false }
    return true
  }, [carregar])
  const remover = useCallback(async (id: string): Promise<boolean> => {
    setBlocos((bs) => bs?.filter((b) => b.id !== id) ?? bs)
    const r = await supabase.from('dia_blocos').delete().eq('id', id)
    if (r.error) { tocar('erro'); void carregar(); return false }
    return true
  }, [carregar])
  /** Desfazer a remoção: reinsere o bloco do jeito que estava. */
  const restaurar = useCallback(async (b: Bloco): Promise<boolean> => {
    const copia: Bloco = { ...b, checklist: b.checklist ?? [] }
    setBlocos((bs) => (bs?.some((x) => x.id === b.id) ? bs : [...(bs ?? []), copia]))
    const r = await supabase.from('dia_blocos').insert({
      id: b.id, titulo: b.titulo, hora: b.hora, dia: b.dia, ordem: b.ordem,
      feito: b.feito, cor: b.cor, etiquetas: b.etiquetas, checklist: copia.checklist,
    })
    if (r.error) { tocar('erro'); void carregar(); return false }
    return true
  }, [carregar])
  /** Ele coloca manualmente o que vai fazer dentro do bloco de trabalho. */
  const inserirSubtarefa = useCallback(async (blocoId: string, item: ItemChecklist): Promise<boolean> => {
    if (!blocosRef.current?.some((b) => b.id === blocoId)) return false
    let novoChecklist: ItemChecklist[] = []
    setBlocos((bs) => bs?.map((b) => {
      if (b.id !== blocoId) return b
      novoChecklist = [...(b.checklist ?? []).filter((i) => i.id !== item.id), item]
      return { ...b, checklist: novoChecklist }
    }) ?? bs)
    const r = await supabase.from('dia_blocos').update({ checklist: novoChecklist }).eq('id', blocoId)
    if (r.error) { tocar('erro'); void carregar(); return false }
    return true
  }, [carregar])
  /** Sono daquele dia, editado na mão: upsert do bloco informativo. */
  const salvarSono = useCallback(async (dia: string, sono: SonoDia): Promise<boolean> => {
    const titulo = tituloSono(sono)
    const existente = blocosRef.current?.find((b) => b.dia === dia && /^sono do dia\b/i.test(b.titulo.trim()))
    setBlocos((bs) => {
      if (!bs) return bs
      if (existente) return bs.map((b) => (b.id === existente!.id ? { ...b, titulo } : b))
      return [...bs, { id: crypto.randomUUID(), titulo, hora: null, dia, ordem: 5, feito: false, cor: 'azul', etiquetas: [], checklist: [] }]
    })
    // O id otimista precisa ser o mesmo do banco: relê do estado via ref simples
    const r = existente
      ? await supabase.from('dia_blocos').update({ titulo }).eq('id', existente.id)
      : await supabase.from('dia_blocos').insert({ titulo, dia, hora: null, ordem: 5, feito: false, cor: 'azul', etiquetas: [], checklist: [] }).select('id').single()
    if (r.error) { tocar('erro'); void carregar(); return false }
    if (!existente) void carregar()
    return true
  }, [carregar])
  /** Sono + reajuste da rotina numa operação só: otimista na tela,
   *  grava sono e blocos deslocados; se qualquer gravação falhar,
   *  tenta voltar tudo ao original e relê do banco (nunca metade
   *  aplicada em silêncio). */
  const aplicarSonoERotina = useCallback(async (dia: string, sono: SonoDia, mudancas: MudancaRotina[]): Promise<boolean> => {
    const titulo = tituloSono(sono)
    const existente = blocosRef.current?.find((b) => b.dia === dia && /^sono do dia\b/i.test(b.titulo.trim()))
    const originais = (blocosRef.current ?? []).filter((b) => mudancas.some((m) => m.id === b.id))
    setBlocos((bs) => {
      if (!bs) return bs
      const porId = new Map(mudancas.map((m) => [m.id, m]))
      const comRotina = bs.map((b) => {
        const m = porId.get(b.id)
        return m ? { ...b, hora: m.novaHora, titulo: m.novoTitulo } : b
      })
      if (existente) return comRotina.map((b) => (b.id === existente!.id ? { ...b, titulo } : b))
      return [...comRotina, { id: crypto.randomUUID(), titulo, hora: null, dia, ordem: 5, feito: false, cor: 'azul', etiquetas: [], checklist: [] }]
    })
    const gravacoes = [
      existente
        ? supabase.from('dia_blocos').update({ titulo }).eq('id', existente.id)
        : supabase.from('dia_blocos').insert({ titulo, dia, hora: null, ordem: 5, feito: false, cor: 'azul', etiquetas: [], checklist: [] }).select('id').single(),
      ...mudancas.map((m) => supabase.from('dia_blocos').update({ hora: m.novaHora, titulo: m.novoTitulo }).eq('id', m.id)),
    ]
    const resultados = await Promise.all(gravacoes)
    if (resultados.some((r) => r.error)) {
      tocar('erro')
      // Rollback de melhor esforço: volta sono e blocos ao original.
      const sonoInserido = !existente && !resultados[0].error
        ? (resultados[0] as { data?: { id: string } }).data?.id : undefined
      await Promise.all([
        ...(existente ? [supabase.from('dia_blocos').update({ titulo: existente.titulo }).eq('id', existente.id)] : []),
        ...(sonoInserido ? [supabase.from('dia_blocos').delete().eq('id', sonoInserido)] : []),
        ...originais.map((b) => supabase.from('dia_blocos').update({ hora: b.hora, titulo: b.titulo }).eq('id', b.id)),
      ]).catch(() => undefined)
      void carregar()
      return false
    }
    void carregar()
    return true
  }, [carregar])
  /** Observação do bloco/tarefa: item especial do checklist, uma por
   *  bloco; texto vazio apaga. */
  const salvarObservacao = useCallback(async (blocoId: string, texto: string): Promise<boolean> => {
    if (!blocosRef.current?.some((b) => b.id === blocoId)) return false
    let novoChecklist: ItemChecklist[] = []
    setBlocos((bs) => bs?.map((b) => {
      if (b.id !== blocoId) return b
      const semObs = (b.checklist ?? []).filter((i) => i.tipo !== 'observacao')
      novoChecklist = texto.trim()
        ? [...semObs, { id: 'observacao', texto: texto.trim(), feito: false, tipo: 'observacao' as const }]
        : semObs
      return { ...b, checklist: novoChecklist }
    }) ?? bs)
    const r = await supabase.from('dia_blocos').update({ checklist: novoChecklist }).eq('id', blocoId)
    if (r.error) { tocar('erro'); void carregar(); return false }
    return true
  }, [carregar])
  const removerSubtarefa = useCallback(async (blocoId: string, itemId: string): Promise<boolean> => {
    if (!blocosRef.current?.some((b) => b.id === blocoId)) return false
    let novoChecklist: ItemChecklist[] = []
    setBlocos((bs) => bs?.map((b) => {
      if (b.id !== blocoId) return b
      novoChecklist = (b.checklist ?? []).filter((i) => i.id !== itemId)
      return { ...b, checklist: novoChecklist }
    }) ?? bs)
    const r = await supabase.from('dia_blocos').update({ checklist: novoChecklist }).eq('id', blocoId)
    if (r.error) { tocar('erro'); void carregar(); return false }
    return true
  }, [carregar])
  return { hoje, blocos, etiquetas, erro, atualizando, ultimaAtualizacao, recarregar: carregar, marcar, marcarSubtarefa, mover, adicionar, remover, restaurar, inserirSubtarefa, removerSubtarefa, mudarHora, mudarTitulo, salvarSono, aplicarSonoERotina, salvarObservacao }
}

const tipoDe = (b: Bloco): TipoStory => (b.feito ? 'feito' : b.cor === 'azul' ? 'aviso' : 'acao')
const badgeDe = (t: TipoStory): Story['badge'] => (t === 'acao' ? '!' : t === 'feito' ? '✓' : 'i')


function InfoGrafico({ info }: { info: Info }) {
  if (info.forma === 'barras') return (
    <div className="info-barras">{info.itens.map((i) => (
      <div key={i.rotulo} className="info-barra"><span>{i.rotulo}</span><i><b style={{ width: `${i.pct}%` }} /></i><strong>{i.valor}</strong></div>
    ))}</div>
  )
  if (info.forma === 'numero') return (
    <div className="info-numero"><strong>{info.grande}</strong><span>{info.legenda}</span></div>
  )
  if (info.forma === 'passos') return (
    <ol className="info-passos">{info.itens.map((t, i) => <li key={t}><em>{i + 1}</em>{t}</li>)}</ol>
  )
  return (
    <div className="info-comparacao"><div><span>Antes</span><strong>{info.antes}</strong></div><ArrowRight aria-hidden /><div><span>Depois</span><strong>{info.depois}</strong></div><small>{info.legenda}</small></div>
  )
}

export function StoriesDia({ blocos, etiquetas, hoje, mover }: {
  blocos: Bloco[]
  etiquetas: Etiqueta[]
  hoje: string
  mover: (id: string, dia: string) => Promise<boolean>
}) {
  const [aberto, setAberto] = useState<number | null>(null)
  // Ordem congelada ao abrir: marcar visto não reordena no meio da
  // sequência, toca e vai pro próximo não visto igual Instagram.
  const [ordemAberta, setOrdemAberta] = useState<string[]>([])
  const [menuAberto, setMenuAberto] = useState(false)
  const [salvos, setSalvos] = useState<ReadonlySet<string>>(new Set())
  const salvandoRef = useRef<Set<string>>(new Set())
  const [erroSalvar, setErroSalvar] = useState(false)
  const [vistos, setVistos] = useState<Record<string, number>>(lerVistos)
  const [educativos, setEducativos] = useState(educativosLigados)
  const [tickMinuto, setTickMinuto] = useState(0)
  useEffect(() => {
    const t = window.setInterval(() => setTickMinuto((x) => x + 1), 60_000)
    return () => window.clearInterval(t)
  }, [])
  useEffect(() => {
    const mudou = (e: Event) => setEducativos(Boolean((e as CustomEvent).detail))
    window.addEventListener(EVENTO_EDUCATIVOS, mudou)
    return () => window.removeEventListener(EVENTO_EDUCATIVOS, mudou)
  }, [])
  const marcarVisto = useCallback((id: string) => {
    setVistos((v) => {
      if (vistoValido(v[id])) return v
      const novo = { ...Object.fromEntries(Object.entries(v).filter(([, ts]) => vistoValido(ts))), [id]: Date.now() }
      try { localStorage.setItem(CHAVE_VISTOS, JSON.stringify(novo)) } catch { /* sem storage, vale na sessão */ }
      return novo
    })
  }, [])
  const { mostrar, elemento } = useDesfazer()
  const nomesEt = useCallback(
    (b: Bloco) => b.etiquetas.map((id) => etiquetas.find((e) => e.id === id)?.nome).filter(Boolean) as string[],
    [etiquetas],
  )
  const nomeEt = useCallback((b: Bloco) => nomesEt(b)[0] ?? null, [nomesEt])

  const stories = useMemo<Story[]>(() => {
    const agora = Date.now()
    // Novidade/teste com data futura ainda não aparece; expira em 24h.
    const dentro24 = (iso: string) => { const idade = agora - new Date(iso).getTime(); return idade >= 0 && idade < 24 * 3600_000 }
    // Bloco recém-criado com relógio adiantado não some da linha.
    const naoExpirou = (b: Bloco) => !b.criado_em || dentro24(b.criado_em) || new Date(b.criado_em).getTime() > agora
    const deBloco = (b: Bloco, tipo: TipoStory, rotulo: string): Story => ({
      id: b.id,
      titulo: b.titulo,
      // Neutro: nada de inventar "preparado pra aprovar".
      subtitulo: tipo === 'feito' ? 'Feito ✓' : b.cor === 'laranja' && !b.hora ? `Adicionado ao teu plano de hoje${horaPostado(b) ? ` · entrou às ${horaPostado(b)}` : ''}` : b.hora ? `Às ${b.hora.slice(0, 5)}` : 'Hoje',
      tipo,
      badge: badgeDe(tipo),
      rotulo,
      hora: b.hora?.slice(0, 5) ?? (b.cor === 'laranja' ? horaPostado(b) ?? undefined : undefined),
      carinha: carinhaDe(nomesEt(b), b.titulo),
      tema: temaDe(nomesEt(b), b.titulo)?.chaves[0],
      bloco: b,
    })
    const doDia = blocos.filter((b) => b.dia === hoje && !ehSonoInformativo(b.titulo) && naoExpirou(b) && (b.hora || b.etiquetas.length || b.cor === 'laranja'))
      .sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99') || a.ordem - b.ordem)
    // Próxima ação: primeira pendente do plano de hoje, mesmo sem
    // hora/etiqueta e mesmo se antiga — pendente não expira. Azul não é ação.
    const candidatas = blocos
      .filter((b) => b.dia === hoje && !b.feito && b.cor !== 'azul' && !ehSonoInformativo(b.titulo) && !ehTarefaCliente(b))
      .sort((a, b) => (a.hora ?? '99:99').localeCompare(b.hora ?? '99:99') || a.ordem - b.ordem)
    const proximaBloco = candidatas.find((b) => b.hora && b.hora.slice(0, 5) > horaBrasilia()) ?? candidatas.find((b) => !b.hora)
    const proxima: Story[] = proximaBloco ? [{
      ...deBloco(proximaBloco, 'acao', 'próxima'),
      subtitulo: `Pendente${proximaBloco.hora ? ` · às ${proximaBloco.hora.slice(0, 5)}` : ''} — marca feito lá no plano`,
      proxima: true,
      grupo: 0,
    }] : []
    // Teto de 3 ações: excedente vira resumo +N (também TUA AÇÃO).
    const acoesBlocos = doDia.filter((b) => tipoDe(b) === 'acao' && b.id !== proximaBloco?.id)
    const acoes: Story[] = acoesBlocos.slice(0, 2).map((b) => ({ ...deBloco(b, 'acao', nomeEt(b) ?? b.hora?.slice(0, 5) ?? 'hoje'), grupo: 1 }))
    // Sem +N: excedente mora no plano, story é exceção.
    // Confirmação verde suave: o que o Muse colocou num dia futuro (até
    // 7 dias). Teto de 3, excedente agrupa num +N, sem lotar a linha.
    const limite = somarDias(hoje, 7)
    const confirmBlocos = blocos
      .filter((b) => b.dia && b.dia > hoje && b.dia <= limite && b.cor === 'laranja' && !b.feito && !ehSonoInformativo(b.titulo) && naoExpirou(b))
      .sort((a, b) => a.dia!.localeCompare(b.dia!) || a.ordem - b.ordem)
    const deConfirmacao = (b: Bloco): Story => ({
      ...deBloco(b, 'feito', `${b.dia!.slice(8)}/${b.dia!.slice(5, 7)}`),
      subtitulo: `Adicionado ao teu plano: ${DIAS[diaDaSemana(b.dia!)]} ${b.dia!.slice(8)}/${b.dia!.slice(5, 7)}${b.hora ? ` às ${b.hora.slice(0, 5)}` : ''}. Só confirmação — nada pra fazer agora.${horaPostado(b) ? ` Entrou às ${horaPostado(b)}.` : ''}`,
      hora: horaPostado(b) ?? `${b.dia!.slice(8)}/${b.dia!.slice(5, 7)}`,
      id: `confirmacao-${b.id}`,
      confirmacao: true,
      grupo: 2,
    })
    const confirmacoes: Story[] = confirmBlocos.slice(0, 2).map(deConfirmacao)
    // Resto (feito/aviso de hoje): teto de 3 + resumo +N, sem lotar.
    const restoBlocos = doDia.filter((b) => tipoDe(b) !== 'acao')
    const resto: Story[] = restoBlocos.slice(0, 2).map((b) => ({ ...deBloco(b, tipoDe(b), nomeEt(b) ?? b.hora?.slice(0, 5) ?? 'hoje'), grupo: 3 }))
    // ★ Ano Novo: entra quando cai nesta semana (seg–dom) e não passou.
    const segunda = somarDias(hoje, -((diaDaSemana(hoje) + 6) % 7))
    const feriado = Array.from({ length: 7 }, (_, i) => somarDias(segunda, i))
      .find((d) => ehFeriado(d) && d >= hoje && d <= somarDias(hoje, 1))
    const feriados: Story[] = feriado ? [{
      id: `feriado-${feriado}`,
      titulo: 'Ano Novo',
      subtitulo: `★ ${feriado.slice(8)}/${feriado.slice(5, 7)}`,
      tipo: 'aviso',
      badge: '★',
      rotulo: `${feriado.slice(8)}/${feriado.slice(5, 7)}`,
      rotuloCurto: 'Ano Novo',
      hora: `${feriado.slice(8)}/${feriado.slice(5, 7)}`,
      carinha: MUSE,
      grupo: 3,
    }] : []
    // Só depois do que importa: novidade, educativos, plano/testes.
    const ultimaNovidade = NOVIDADES.find((n) => dentro24(n.publicadaEm))
    const novidades: Story[] = ultimaNovidade ? [{
      id: ultimaNovidade.id,
      titulo: ultimaNovidade.titulo,
      subtitulo: ultimaNovidade.resumo,
      tipo: 'aviso',
      badge: '★',
      rotulo: 'Novidade',
      rotuloCurto: 'Novidade',
      carinha: MUSE,
      tema: 'generico-brilho',
      grupo: 4,
    }] : []
    const educativosStories: Story[] = []
    if (educativos && !novidades.length) {
      const diaNumero = Math.floor(Date.parse(`${hoje}T12:00:00Z`) / 86400_000)
      for (let i = 0; i < 1; i++) {
        const e = EDUCATIVOS[(diaNumero + i) % EDUCATIVOS.length]
        educativosStories.push({ ...e, id: `educativo-${hoje}-${(diaNumero + i) % EDUCATIVOS.length}`, grupo: 5 })
      }
    }
    // Resumo do dia às 6h da manhã (decisão 2026-12-31, importante):
    // sempre o primeiro story a partir das 6h, com o dia de relance.
    // Antes das 6h não entra; visto, apaga como os outros; amanhã volta.
    const resumo6h: Story[] = horaBrasilia() >= '06:00' ? (() => {
      const pendentesDia = semSono(blocos.filter((b) => b.dia === hoje && !b.feito))
        .sort((a, b) => (a.hora ?? '99:99').localeCompare(b.hora ?? '99:99') || a.ordem - b.ordem)
      const trabalhos = pendentesDia.filter((b) => /trabalho/i.test(b.titulo) && b.hora)
      const primeira = pendentesDia.find((b) => b.hora) ?? pendentesDia[0]
      return [{
        id: `resumo-dia-6h-${hoje}`,
        titulo: 'Resumo do dia',
        subtitulo: pendentesDia.length
          ? `${pendentesDia.length} pendente${pendentesDia.length > 1 ? 's' : ''} hoje${trabalhos.length ? ` · trabalho ${trabalhos.map((b) => b.hora!.slice(0, 5)).join(' e ')}` : ''}${primeira ? ` · primeira: ${primeira.hora ? `${primeira.hora.slice(0, 5)} ` : ''}${primeira.titulo}` : ''}`
          : '🌿 Dia livre — nada pendente. Aproveita.',
        tipo: 'aviso' as const,
        badge: 'i' as const,
        rotulo: 'Resumo 6h',
        rotuloCurto: 'Resumo do dia',
        hora: '06:00',
        carinha: MUSE,
        tema: 'generico-calendario',
        grupo: -1,
        info: pendentesDia.length
          ? { forma: 'passos' as const, itens: pendentesDia.slice(0, 4).map((b) => `${b.hora ? `${b.hora.slice(0, 5)} · ` : ''}${b.titulo}`) }
          : { forma: 'numero' as const, grande: 'Livre', legenda: 'nenhum bloco pendente hoje' },
      }]
    })() : []
    return [...resumo6h, ...proxima, ...acoes, ...confirmacoes, ...resto, ...feriados, ...novidades, ...educativosStories]
  }, [blocos, hoje, nomeEt, nomesEt, educativos, tickMinuto])
  const ehVisto = useCallback(
    (st: Story) => vistoValido(vistos[st.id]),
    [vistos],
  )
  const storiesOrdenados = useMemo(() => {
    // Resumo das 6h é o primeiro enquanto não visto; depois a próxima.
    const resumo = stories.filter((x) => x.id.startsWith('resumo-dia-6h-') && !ehVisto(x))
    const proxima = stories.filter((x) => x.proxima)
    const restoStories = stories.filter((x) => !x.proxima && !resumo.includes(x))
    const naoVistos = restoStories.filter((x) => !ehVisto(x)).sort((a, b) => (a.grupo ?? 3) - (b.grupo ?? 3))
    const vistos = restoStories.filter((x) => ehVisto(x)).slice(0, 3)
    return [...resumo, ...proxima, ...naoVistos, ...vistos]
  }, [stories, ehVisto])

  const navegacao = useMemo(() => {
    if (!ordemAberta.length) return storiesOrdenados
    const porId = new Map(storiesOrdenados.map((s) => [s.id, s]))
    const lista = ordemAberta.map((id) => porId.get(id)).filter(Boolean) as typeof storiesOrdenados
    return lista.length ? lista : storiesOrdenados
  }, [ordemAberta, storiesOrdenados])
  const indiceAtual = aberto == null || !navegacao.length ? null : Math.min(aberto, navegacao.length - 1)
  const atual = indiceAtual != null ? navegacao[indiceAtual] : null
  // Lista encolheu com o flashcard aberto (moveu/agrupou/expirou):
  // o índice volta pro último válido em vez de travar fora da lista.
  useEffect(() => {
    if (aberto != null && aberto >= navegacao.length) {
      setAberto(navegacao.length ? navegacao.length - 1 : null)
    }
  }, [aberto, navegacao.length])

  const fechar = useCallback(() => {
    tocar('fechar')
    setAberto(null); setMenuAberto(false); setErroSalvar(false)
  }, [])
  useEffect(() => {
    if (aberto == null) return
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar() }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aberto, fechar])

  // Lista vazia não mata o toast Desfazer que acabou de aparecer.
  if (!storiesOrdenados.length) return <>{elemento}</>
  const avancar = () => {
    if (atual) marcarVisto(atual.id)
    tocar('abrir')
    setMenuAberto(false); setErroSalvar(false)
    setAberto(indiceAtual == null || indiceAtual + 1 >= navegacao.length ? null : indiceAtual + 1)
  }
  const voltar = () => {
    tocar('abrir')
    setMenuAberto(false); setErroSalvar(false)
    if (indiceAtual != null && indiceAtual > 0) setAberto(indiceAtual - 1)
  }
  const agir = () => {
    // Story só avisa: botão é sempre Entendi. Marcar feito é no plano.
    if (!atual) return
    tocar('fechar')
    marcarVisto(atual.id)
    setMenuAberto(false); setErroSalvar(false)
    setAberto(indiceAtual == null || indiceAtual + 1 >= navegacao.length ? null : indiceAtual + 1)
  }
  /** Bookmark discreto: guarda na Caixa de Captura (dia_despejo) pro Muse triar.
   *  Não duplica; escondido em feriado e no resumo +N. */
  const salvar = async () => {
    if (!atual || atual.agrupados || (!atual.bloco && !atual.info)) return
    const storyId = atual.id
    const titulo = atual.titulo
    // Guarda síncrona: toque duplo não insere duas vezes esperando o banco.
    if (salvos.has(storyId) || salvandoRef.current.has(storyId)) return
    salvandoRef.current.add(storyId)
    setErroSalvar(false)
    const r = await supabase.from('dia_despejo')
      .insert({ texto: `Salvo do story: ${titulo}`.slice(0, 500), origem: 'manual' })
      .select('id').single()
    if (r.error || !r.data) { salvandoRef.current.delete(storyId); tocar('erro'); setErroSalvar(true); return }
    tocar('marcar')
    const salvoId = (r.data as { id: string }).id
    setSalvos((s) => new Set(s).add(storyId))
    mostrar(`Salvo: ${titulo}`, () => {
      void supabase.from('dia_despejo').delete().eq('id', salvoId)
      salvandoRef.current.delete(storyId)
      setSalvos((s) => { const n = new Set(s); n.delete(storyId); return n })
    })
  }
  /** Menu ··· → incluir num dia: escolher entre os próximos 7 dias. */
  const incluirNumDia = async (dia: string) => {
    if (!atual?.bloco) return
    const alvos = atual.agrupados ?? [atual.bloco]
    // Dia original de cada um (confirmação já estava num dia futuro):
    // desfazer volta pra lá, não pra hoje.
    const origens = alvos.map((b) => ({ id: b.id, dia: b.dia ?? hoje }))
    const rotulo = dia === somarDias(hoje, 1) ? 'amanhã' : `${DIAS[diaDaSemana(dia)]} ${dia.slice(8)}/${dia.slice(5, 7)}`
    setMenuAberto(false)
    const oks = await Promise.all(alvos.map((b) => mover(b.id, dia)))
    if (oks.every(Boolean)) {
      tocar('marcar')
      mostrar(
        alvos.length > 1 ? `${alvos.length} pra ${rotulo}` : `Pra ${rotulo}: ${alvos[0].titulo}`,
        () => { for (const o of origens) void mover(o.id, o.dia) },
      )
    }
    setErroSalvar(false)
  }
  const podeSalvar = Boolean(atual && !atual.agrupados && (atual.bloco || atual.info))
  const etiquetaAtual = !atual ? '' : atual.proxima ? 'PRÓXIMA AÇÃO' : atual.confirmacao ? 'ADICIONADO AO TEU PLANO ✓' : atual.tipo === 'acao' ? 'TUA AÇÃO' : atual.tipo === 'feito' ? 'FEITO ✓' : 'SÓ PRA SABER'
  // Caixa só entra com conteúdo próprio (infográfico, lista ou frase
  // diferente do subtítulo). Aviso/novidade/confirmação sem infográfico
  // repetia o subtítulo palavra por palavra — nesses, sem caixa.
  const textoCaixa = !atual ? '' : atual.proxima ? `Próxima ação pendente: ${atual.titulo}. Marca feito lá no plano.` : atual.tipo === 'acao' ? `Pendente no plano: ${atual.titulo}` : atual.tipo === 'feito' && !atual.confirmacao ? 'Concluído. Pode desligar disso.' : ''
  const mostraCaixa = Boolean(atual && (atual.info || atual.agrupados || textoCaixa))

  return (
    <>
      <section className="stories-linha" aria-label="Stories do dia">
        {storiesOrdenados.map((s, i) => (
          <button key={s.id} data-sem-som className="story-circulo" data-tipo={s.tipo} data-visto={ehVisto(s) ? true : undefined} data-confirmacao={s.confirmacao ? true : undefined} data-concluido={s.tipo === 'feito' && !s.confirmacao ? true : undefined} onClick={() => { tocar('abrir'); const sequencia = storiesOrdenados.slice(i).filter((x, j) => j === 0 || !ehVisto(x)); setOrdemAberta(sequencia.map((x) => x.id)); marcarVisto(s.id); setAberto(0); setMenuAberto(false); setErroSalvar(false) }} aria-label={s.proxima ? `Próxima ação pendente: ${s.titulo}` : s.titulo}>
            <span className="story-anel2">
              {(() => { const tema = [...TEMAS, ...TEMAS_GENERICOS].find((x) => x.chaves[0] === s.tema); const Icone = tema?.icone; return tema?.imagem
                ? <img className="story-foto" src={tema.imagem} alt="" />
                : Icone
                ? <span className="story-tema" style={{ background: `radial-gradient(circle at 35% 30%, ${tema.cor}, #150b3d 130%)` }}><Icone aria-hidden /></span>
                : <img className="story-foto" src={s.carinha} alt="" /> })()}
              <img className="story-avatar" src={s.carinha} alt="" aria-hidden />
              <em aria-hidden data-forma={s.tipo}>{s.badge}</em>
              {s.hora && <span className="story-hora">{s.hora}</span>}
            </span>
            <small>{s.rotuloCurto ?? (s.proxima ? 'Próxima ação' : s.confirmacao ? 'No plano' : s.tipo === 'acao' ? 'Tua ação' : s.tipo === 'feito' ? 'Feito ✓' : 'Aviso')}</small>
          </button>
        ))}
      </section>

      {atual && (
        <div className="flashcard" data-tipo={atual.tipo} data-confirmacao={atual.confirmacao ? true : undefined} data-concluido={atual.tipo === 'feito' && !atual.confirmacao ? true : undefined} role="dialog" aria-modal="true" aria-label={atual.titulo}>
          {(() => { const tema = [...TEMAS, ...TEMAS_GENERICOS].find((x) => x.chaves[0] === atual.tema); const Icone = tema?.icone; return tema?.imagem
            ? <img className="flashcard-arte" src={tema.imagem} alt="" aria-hidden />
            : Icone
            ? <div className="flashcard-tema" style={{ background: `radial-gradient(circle at 50% 32%, ${tema.cor}, transparent 78%)` }} aria-hidden><Icone /></div>
            : <img className="flashcard-arte" src={atual.carinha} alt="" aria-hidden /> })()}
          {atual.tipo === 'feito' && !atual.confirmacao && (
            <div className="flashcard-concluido" aria-hidden><span><Check /></span><b>FEITO</b></div>
          )}
          <div className="flashcard-veu" aria-hidden />
          <div className="flashcard-barras" aria-hidden>
            {navegacao.map((s, i) => <span key={s.id} data-visto={i <= (indiceAtual ?? 0) || undefined} />)}
          </div>
          <span className="flashcard-perfil"><img src={atual.carinha} alt="" aria-hidden /><b>{atual.rotulo}</b></span>
          <span className="flashcard-etiqueta">{etiquetaAtual}</span>
          <div className="flashcard-acoes">
            {podeSalvar && (
              <button
                data-sem-som
                className="flashcard-icone"
                onClick={() => void salvar()}
                aria-label={salvos.has(atual.id) ? 'Salvo' : 'Salvar'}
                aria-pressed={salvos.has(atual.id)}
              >
                <Bookmark aria-hidden fill={salvos.has(atual.id) ? 'currentColor' : 'none'} />
              </button>
            )}
            <button data-sem-som className="flashcard-icone" onClick={fechar} aria-label="Fechar"><X aria-hidden /></button>
          </div>
          {menuAberto && atual.bloco && (
            <div className="flashcard-menu" role="menu" aria-label="Mover pra outro dia">
              <span className="flashcard-menu-titulo">Mover pra outro dia</span>
              <div className="flashcard-chips">
              {Array.from({ length: 7 }, (_, i) => somarDias(hoje, i + 1)).map((d) => (
                <button key={d} data-sem-som role="menuitem" onClick={() => void incluirNumDia(d)}>
                  {d === somarDias(hoje, 1) ? 'Amanhã' : `${DIAS[diaDaSemana(d)]}`}
                  <small>{d.slice(8)}/{d.slice(5, 7)}</small>
                </button>
              ))}
              </div>
            </div>
          )}
          {/* Zonas laterais largas e discretas, sem chevron permanente. */}
          <button data-sem-som className="flashcard-lado esq" onClick={voltar} aria-label="Anterior" />
          <button data-sem-som className="flashcard-lado dir" onClick={avancar} aria-label="Próximo" />
          <div className="flashcard-texto">
            <h2>{atual.titulo}</h2>
            <p className="flashcard-frase">{atual.subtitulo}</p>
            {mostraCaixa && (
              <div className="flashcard-caixa">
                <span>{etiquetaAtual}</span>
                {atual.info && <InfoGrafico info={atual.info} />}
                {!atual.info && (atual.agrupados
                  ? <ul>{atual.agrupados.map((b) => <li key={b.id}>{b.hora ? `${b.hora.slice(0, 5)} · ` : ''}{b.titulo}</li>)}</ul>
                  : <p>{textoCaixa}</p>)}
              </div>
            )}
            {erroSalvar && <p className="flashcard-erro" role="status">Não consegui salvar agora.</p>}
            <div className="flashcard-cta">
              <button data-sem-som className="flashcard-botao" onClick={agir}>
                Entendi
              </button>
              {atual.bloco && (
                <button
                  data-sem-som
                  className="flashcard-mais"
                  onClick={() => { tocar(menuAberto ? 'fechar' : 'abrir'); setMenuAberto((v) => !v) }}
                  aria-label="Mover pra outro dia"
                  aria-haspopup="menu"
                  aria-expanded={menuAberto}
                >
                  <MoreHorizontal aria-hidden />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {elemento}
    </>
  )
}

/** Item do plano com swipe: → feito (verde), ← adia pra amanhã (laranja).
 *  Segue o dedo, não captura o scroll vertical (touch-action: pan-y). */
export type Subtarefa = { chave: string; texto: string; feito: boolean; hora?: string | null; nomes?: string[]; alternar: () => void; remover?: () => void; mudarHora?: (hora: string | null) => void }

/** Hora tocável: toca e escolhe a nova no seletor do aparelho.
 *  Sem hora, mostra "sem hora" e dá pra marcar uma. */
function HoraEditavel({ hora, titulo, onMudar, prefixo }: {
  hora?: string | null
  titulo: string
  onMudar: (hora: string | null) => void
  prefixo?: string
}) {
  return (
    <label className="hora-editavel" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      <span>{prefixo ?? ''}{hora ? hora.slice(0, 5) : 'sem hora'}</span>
      <input
        type="time"
        value={hora ? hora.slice(0, 5) : ''}
        aria-label={`Mudar horário de ${titulo}`}
        onChange={(e) => {
          const v = e.target.value
          if (v === '') { if (hora) onMudar(null); return }
          if (/^\d{2}:\d{2}$/.test(v) && v !== hora?.slice(0, 5)) onMudar(v)
        }}
      />
    </label>
  )
}

/** Editor do que vai ter dentro de QUALQUER bloco/tarefa + observação
 *  (decisão 2026-12-30): clicar no bloco abre isto no Plano do dia, na
 *  Semana e no Mês. Grava no checklist do bloco — mesma fonte que o
 *  Muse lê — então sobe pro Plano do dia automaticamente. */
export function EditorDentro({ b, subsExtra, inserirSubtarefa, marcarSubtarefa, removerSubtarefa, salvarObservacao, mostrar, mudarTitulo }: {
  b: Bloco
  /** Tarefas de cliente absorvidas no bloco de trabalho (Plano do dia). */
  subsExtra?: Subtarefa[]
  inserirSubtarefa: (blocoId: string, item: ItemChecklist) => Promise<boolean>
  marcarSubtarefa: (blocoId: string, itemId: string, f: boolean) => Promise<boolean>
  removerSubtarefa: (blocoId: string, itemId: string) => Promise<boolean>
  salvarObservacao: (blocoId: string, texto: string) => Promise<boolean>
  mostrar?: (texto: string, desfazer: () => void) => void
  mudarTitulo?: (id: string, titulo: string) => Promise<boolean>
}) {
  const [novoTexto, setNovoTexto] = useState('')
  const [tituloNovo, setTituloNovo] = useState(b.titulo)
  useEffect(() => { setTituloNovo(b.titulo) }, [b.titulo])
  const [enviando, setEnviando] = useState(false)
  const obsSalva = observacaoDe(b)
  const [obs, setObs] = useState(obsSalva)
  const [salvandoObs, setSalvandoObs] = useState(false)
  useEffect(() => { setObs(obsSalva) }, [obsSalva])
  const dentro = itensDentro(b)
  const adicionar = async () => {
    const texto = novoTexto.trim()
    if (!texto || enviando) return
    setEnviando(true)
    if (await inserirSubtarefa(b.id, { id: crypto.randomUUID(), texto, feito: false })) { tocar('marcar'); setNovoTexto('') }
    setEnviando(false)
  }
  const gravarObs = async () => {
    if (salvandoObs || obs.trim() === obsSalva) return
    setSalvandoObs(true)
    const antes = obsSalva
    if (await salvarObservacao(b.id, obs)) {
      tocar('marcar')
      mostrar?.(obs.trim() ? `Observação salva: ${b.titulo}` : `Observação apagada: ${b.titulo}`, () => void salvarObservacao(b.id, antes))
    }
    setSalvandoObs(false)
  }
  const linhaSub = (sub: Subtarefa) => (
    <li key={sub.chave} className="plano-sub-linha">
      <button data-sem-som type="button" className="plano-sub" data-feito={sub.feito || undefined} aria-pressed={sub.feito} onClick={sub.alternar}>
        <span className="plano-sub-caixa" aria-hidden>{sub.feito ? <Check size={15} /> : null}</span>
        <SeloCategoria titulo={sub.texto} nomes={sub.nomes} compacto />
        <span className="plano-sub-texto">{sub.texto}</span>
        {sub.mudarHora
          ? <HoraEditavel hora={sub.hora} titulo={sub.texto} onMudar={sub.mudarHora} />
          : sub.hora && <small>{sub.hora.slice(0, 5)}</small>}
      </button>
      {sub.remover && (
        <button data-sem-som type="button" className="plano-sub-remover" aria-label={`Remover de dentro: ${sub.texto}`} onClick={sub.remover}>
          <X aria-hidden size={18} />
        </button>
      )}
    </li>
  )
  return (
    <span className="editor-dentro" onPointerDown={(e) => e.stopPropagation()}>
      {mudarTitulo && (
        <span className="plano-sub-add">
          <input value={tituloNovo} onChange={(e) => setTituloNovo(e.target.value)}
            aria-label={`Editar título de: ${b.titulo}`} enterKeyHint="done"
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (tituloNovo.trim() && tituloNovo !== b.titulo) void mudarTitulo(b.id, tituloNovo) } }} />
          <button data-sem-som type="button" disabled={!tituloNovo.trim() || tituloNovo === b.titulo}
            onClick={() => void mudarTitulo(b.id, tituloNovo)}>✎</button>
        </span>
      )}
      {(dentro.length > 0 || (subsExtra?.length ?? 0) > 0) ? (
        <ul className="plano-subs">
          {dentro.map((i) => linhaSub({
            chave: `check-${i.id}`, texto: i.texto, feito: i.feito,
            alternar: () => { tocar(i.feito ? 'desmarcar' : 'marcar'); tremer(10); void marcarSubtarefa(b.id, i.id, !i.feito) },
            remover: () => {
              tocar('desmarcar'); tremer(10)
              void removerSubtarefa(b.id, i.id).then((ok) => {
                if (ok) mostrar?.(`Removido de dentro: ${i.texto}`, () => void inserirSubtarefa(b.id, i))
              })
            },
          }))}
          {(subsExtra ?? []).map(linhaSub)}
        </ul>
      ) : (
        <p className="plano-sub-vazio">Nada dentro ainda.</p>
      )}
      <span className="plano-sub-add">
        <input
          value={novoTexto}
          onChange={(e) => setNovoTexto(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void adicionar() } }}
          placeholder="+ adicionar dentro…"
          aria-label={`Adicionar o que vai ter dentro de: ${b.titulo}`}
          enterKeyHint="done"
        />
        <button data-sem-som type="button" disabled={!novoTexto.trim() || enviando} onClick={() => void adicionar()}>
          +
        </button>
      </span>
      <span className="editor-obs">
        <label htmlFor={`obs-${b.id}`}>observação</label>
        <textarea
          id={`obs-${b.id}`}
          value={obs}
          onChange={(e) => setObs(e.target.value)}
          placeholder="observação…"
          aria-label={`Observação de: ${b.titulo}`}
          rows={1}
        />
        <button data-sem-som type="button" disabled={salvandoObs || obs.trim() === obsSalva} onClick={() => void gravarObs()}>
          {salvandoObs ? 'salvando…' : obsSalva && !obs.trim() ? 'apagar' : 'salvar'}
        </button>
      </span>
    </span>
  )
}

function ItemPlano({ b, etiquetas, marcar, mover, mudarHora, removerBloco, mostrar, subtarefas, blocoTrabalho, inserirSubtarefa, marcarSubtarefa, removerSubtarefa, salvarObservacao, mudarTitulo }: {
  b: Bloco
  etiquetas: Etiqueta[]
  marcar: (id: string, f: boolean) => Promise<boolean>
  mover: (id: string, dia: string) => Promise<boolean>
  mudarHora: (id: string, hora: string | null) => Promise<boolean>
  removerBloco: (b: Bloco) => void
  mostrar: (texto: string, desfazer: () => void) => void
  /** Só as tarefas de cliente absorvidas; o checklist o editor lê do bloco. */
  subtarefas?: Subtarefa[]
  blocoTrabalho?: { numero: number; periodo: string; duracao: string; faixa: string }
  inserirSubtarefa: (blocoId: string, item: ItemChecklist) => Promise<boolean>
  marcarSubtarefa: (blocoId: string, itemId: string, f: boolean) => Promise<boolean>
  removerSubtarefa: (blocoId: string, itemId: string) => Promise<boolean>
  salvarObservacao: (blocoId: string, texto: string) => Promise<boolean>
  mudarTitulo?: (id: string, titulo: string) => Promise<boolean>
}) {
  const [aberto, setAberto] = useState(!!blocoTrabalho)
  const [dx, setDx] = useState(0)
  const inicio = useRef<{ x: number; y: number; ativo: boolean; arrastou: boolean; pointerId: number; dx: number }>({ x: 0, y: 0, ativo: false, arrastou: false, pointerId: -1, dx: 0 })
  const LIMIAR = 84 // ← adia um dia a partir do dia do bloco
  const nomes = b.etiquetas.map((id) => etiquetas.find((e) => e.id === id)?.nome).filter(Boolean) as string[]

  const alternar = async () => {
    tocar(b.feito ? 'desmarcar' : 'marcar'); tremer(b.feito ? 8 : 14)
    if (await marcar(b.id, !b.feito)) {
      mostrar(b.feito ? `Reaberto: ${b.titulo}` : `Feito: ${b.titulo}`, () => void marcar(b.id, b.feito))
    }
  }
  const adiar = async () => {
    const destino = somarDias(b.dia ?? hojeBrasiliaIso(), 1)
    tocar('desmarcar'); tremer([10, 30, 10])
    if (await mover(b.id, destino)) {
      mostrar(`Pra ${destino.slice(8)}/${destino.slice(5, 7)}: ${b.titulo}`, () => void mover(b.id, b.dia ?? hojeBrasiliaIso()))
    }
  }
  function down(e: EventoPonteiro<HTMLLIElement>) {
    if (inicio.current.ativo) return
    inicio.current = { x: e.clientX, y: e.clientY, ativo: true, arrastou: false, pointerId: e.pointerId, dx: 0 }
    // Sem captura no tap: capturar aqui rouba o clique dos chips.
  }
  function move(e: EventoPonteiro<HTMLLIElement>) {
    if (!inicio.current.ativo || e.pointerId !== inicio.current.pointerId) return
    const x = e.clientX - inicio.current.x
    const y = e.clientY - inicio.current.y
    if (!inicio.current.arrastou && Math.abs(y) > Math.abs(x) && Math.abs(y) > 14) {
      inicio.current.ativo = false
      inicio.current.dx = 0
      setDx(0)
      return
    }
    // Só vira arrasto depois de 18px: tap com tremida de 11px continua tap.
    if (Math.abs(x) > 18 && !inicio.current.arrastou) {
      inicio.current.arrastou = true
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* sem captura */ }
    }
    if (inicio.current.arrastou) {
      const limitado = Math.max(-160, Math.min(160, x))
      inicio.current.dx = limitado
      setDx(limitado)
    }
  }
  function up(e: EventoPonteiro<HTMLLIElement>) {
    if (!inicio.current.ativo || e.pointerId !== inicio.current.pointerId) return
    inicio.current.ativo = false
    const final = inicio.current.dx
    inicio.current.dx = 0
    // Voltou pra perto da origem: foi tap, não engole o clique.
    if (Math.abs(final) <= 11) inicio.current.arrastou = false
    // → alterna (pendente vira feito, feito reabre); ← adia só pendente,
    // igual aos chips — swipe e botão contam a mesma história.
    if (final > LIMIAR) void alternar()
    else if (final < -LIMIAR && !b.feito) void adiar()
    setDx(0)
  }
  function cancel(e: EventoPonteiro<HTMLLIElement>) {
    if (e.pointerId !== inicio.current.pointerId) return
    inicio.current.ativo = false
    inicio.current.arrastou = false
    inicio.current.dx = 0
    setDx(0)
  }
  return (
    <li
      className="plano-swipe"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      onClickCapture={(e) => { if (inicio.current.arrastou) { e.preventDefault(); e.stopPropagation(); inicio.current.arrastou = false } }}
    >
      <span className="plano-fundo plano-fundo-feito" style={{ opacity: dx > 0 ? Math.min(1, dx / LIMIAR) : 0 }} aria-hidden><Check /> {b.feito ? 'Reabrir' : 'Feito'}</span>
      <span className="plano-fundo plano-fundo-adiar" style={{ opacity: dx < 0 && !b.feito ? Math.min(1, -dx / LIMIAR) : 0 }} aria-hidden>Adiar um dia</span>
      <div
        className={b.feito ? 'plano-item feito' : 'plano-item'}
        data-categoria={categoriaDe(b.titulo, nomes).chave}
        data-cliente={clienteDe(b.titulo, nomes)?.chave}
        style={{ transform: `translateX(${dx}px)`, transition: dx === 0 ? 'transform 240ms ease' : 'none' }}
      >
        <span className="plano-hora">
          <i className="led" data-verde={b.feito || undefined} aria-hidden />
          <HoraEditavel hora={b.hora} titulo={b.titulo} onMudar={(h) => {
            const antes = b.hora
            void mudarHora(b.id, h).then((ok) => {
              if (ok) mostrar(h ? `Horário novo ${h}: ${b.titulo}` : `Sem hora: ${b.titulo}`, () => void mudarHora(b.id, antes))
            })
          }} />
        </span>
        <span className="plano-corpo">
          {blocoTrabalho && (
            <span className="plano-bloco-topo">
              <b>Bloco {blocoTrabalho.numero} de trabalho</b>
              <small>{blocoTrabalho.periodo} · {blocoTrabalho.faixa} · {blocoTrabalho.duracao}</small>
            </span>
          )}
          <button data-sem-som type="button" className="plano-texto plano-texto-botao" aria-expanded={aberto}
            aria-label={`${aberto ? 'Fechar' : 'Abrir'} o que tem dentro de: ${b.titulo}`}
            onClick={() => { tocar('abrir'); setAberto((v) => !v) }}>
            <span className="plano-titulo-linha">
              <SeloCategoria titulo={b.titulo} nomes={nomes} />
              <b>{b.titulo}</b>
            </span>
            <small>{nomes.length ? nomes.join(' · ') : b.feito ? 'Feito ✓' : b.hora ? `Às ${b.hora.slice(0, 5)}` : 'Sem hora marcada'}</small>
            {!aberto && observacaoDe(b) && <small className="plano-obs-resumo">📝 {observacaoDe(b)}</small>}
          </button>
          {(() => {
            const dentro = itensDentro(b)
            const total = dentro.length + (subtarefas?.length ?? 0)
            const feitosDentro = dentro.filter((i) => i.feito).length + (subtarefas ?? []).filter((x) => x.feito).length
            return (
              <>
                <button data-sem-som type="button" className="plano-sub-toggle" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
                  <ChevronDown aria-hidden size={15} style={{ transform: aberto ? 'rotate(180deg)' : undefined }} />
                  {total > 0 ? `${feitosDentro}/${total} dentro` : '+ dentro'}
                  {observacaoDe(b) ? ' · 📝' : ''}
                </button>
                {aberto && (
                  <>
                    <EditorDentro b={b} subsExtra={subtarefas} inserirSubtarefa={inserirSubtarefa} marcarSubtarefa={marcarSubtarefa} removerSubtarefa={removerSubtarefa} salvarObservacao={salvarObservacao} mostrar={mostrar} mudarTitulo={mudarTitulo} />
                    <Link to={rotaDestino(b.titulo, nomes)} className="plano-abrir-modulo">Abrir módulo <ArrowRight aria-hidden size={15} /></Link>
                  </>
                )}
              </>
            )
          })()}
          <span className="plano-chips">
            {!ehSonoInformativo(b.titulo) && (
            <button data-sem-som className="plano-chip" data-feito={b.feito || undefined} onClick={() => void alternar()} aria-label={b.feito ? `Desfazer feito: ${b.titulo}` : `Marcar feito: ${b.titulo}`} aria-pressed={b.feito}>
              {b.feito ? 'Desfazer' : 'Feito'}
            </button>
            )}
            {!b.feito && !ehSonoInformativo(b.titulo) && (
              <button data-sem-som className="plano-chip plano-chip-adiar" onClick={() => void adiar()} aria-label={`Adiar um dia: ${b.titulo}`}>
                Adiar
              </button>
            )}
            <button data-sem-som className="plano-chip plano-chip-remover" onClick={() => removerBloco(b)} aria-label={`Remover do dia: ${b.titulo}`}>
              <Trash2 aria-hidden size={17} /> Remover
            </button>
          </span>
        </span>
      </div>
    </li>
  )
}

/** Bloco de trabalho (manhã/tarde): Boha 6h, clientes 4h/2h, trabalho.
 *  Dentro dele, as tarefas dos clientes daquele período viram subtarefas:
 *  o checklist do bloco + tarefas de cliente com hora dentro da janela. */
const ehBlocoTrabalho = (b: Bloco) =>
  !!b.hora && /^(trabalho\b|clientes\b|hosana \+ estrelar\b|boha .*· 6h\b)/i.test(b.titulo)
export const ehTarefaCliente = (b: Bloco) =>
  !ehBlocoTrabalho(b) && /(boha|estrelar|aline|hosana|tha[ií]s)/i.test(b.titulo)
const minutosHora = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5))
/** Janela do bloco: faixa explícita no título ("8h–14h") ou até o próximo bloco. */
const janelaDe = (b: Bloco, fila: Bloco[]): [number, number] => {
  const faixa = b.titulo.match(/(\d{1,2})h\s*[–-]\s*(\d{1,2})h/)
  const ini = b.hora ? minutosHora(b.hora) : 0
  if (faixa) return [ini, Number(faixa[2]) * 60]
  // Janela vai até o próximo bloco que NÃO é tarefa de cliente:
  // tarefa de cliente dentro da janela é subtarefa, não corta o bloco.
  const proximo = fila.find((x) => x.hora && minutosHora(x.hora) > ini && !ehTarefaCliente(x))
  return [ini, proximo?.hora ? minutosHora(proximo.hora) : ini + 120]
}

export function PlanoDoDia({ blocos, etiquetas, hoje, diaSel, setDiaSel, marcar, marcarSubtarefa, mover, mudarHora, remover, restaurar, inserirSubtarefa, removerSubtarefa, salvarObservacao, adicionar, mudarTitulo }: {
  blocos: Bloco[]
  etiquetas: Etiqueta[]
  hoje: string
  diaSel: string
  setDiaSel: (dia: string | ((atual: string) => string)) => void
  marcar: (id: string, f: boolean) => Promise<boolean>
  marcarSubtarefa: (blocoId: string, itemId: string, f: boolean) => Promise<boolean>
  mover: (id: string, dia: string) => Promise<boolean>
  mudarHora: (id: string, hora: string | null) => Promise<boolean>
  remover: (id: string) => Promise<boolean>
  restaurar: (b: Bloco) => Promise<boolean>
  inserirSubtarefa: (blocoId: string, item: ItemChecklist) => Promise<boolean>
  removerSubtarefa: (blocoId: string, itemId: string) => Promise<boolean>
  salvarObservacao: (blocoId: string, texto: string) => Promise<boolean>
  adicionar?: (titulo: string, dia: string, hora?: string | null) => Promise<string | null>
  mudarTitulo?: (id: string, titulo: string) => Promise<boolean>
}) {
  const { mostrar, elemento } = useDesfazer()
  const [novoPlano, setNovoPlano] = useState('')
  const [novaHoraPlano, setNovaHoraPlano] = useState('')
  const [erroPlano, setErroPlano] = useState('')
  const adicionarNoPlano = async () => {
    if (!adicionar || !novoPlano.trim()) return
    setErroPlano('')
    if (await adicionar(novoPlano.trim(), diaSel, novaHoraPlano || null)) { tocar('marcar'); setNovoPlano(''); setNovaHoraPlano('') }
    else setErroPlano('Não consegui adicionar. Tenta de novo.')
  }
  /** Remover do dia com desfazer no toast: volta do jeito que estava. */
  const removerComDesfazer = (b: Bloco) => {
    tocar('desmarcar'); tremer([10, 30, 10])
    void remover(b.id).then((ok) => {
      if (ok) mostrar(`Removido do dia: ${b.titulo}`, () => void restaurar(b))
    })
  }
  const mudarHoraComDesfazer = (b: Bloco, h: string | null) => {
    const antes = b.hora
    void mudarHora(b.id, h).then((ok) => {
      if (ok) mostrar(h ? `Horário novo ${h}: ${b.titulo}` : `Sem hora: ${b.titulo}`, () => void mudarHora(b.id, antes))
    })
  }
  // Navegação do plano: avança/volta de dia e pula direto pra data que
  // ele quer. Virada do dia volta pra hoje.
  const irDia = (n: number) => { tocar('abrir'); setDiaSel((d) => somarDias(d, n)) }
  const rotuloDia = diaSel === hoje ? 'Hoje'
    : diaSel === somarDias(hoje, 1) ? 'Amanhã'
    : diaSel === somarDias(hoje, -1) ? 'Ontem'
    : DIAS[diaDaSemana(diaSel)]
  const fila = semSono(blocos.filter((b) => b.dia === diaSel)).slice()
    .sort((a, b) => (a.hora ?? '99:99').localeCompare(b.hora ?? '99:99') || a.ordem - b.ordem)
  const nomesDe = (b: Bloco) => b.etiquetas.map((id) => etiquetas.find((e) => e.id === id)?.nome).filter(Boolean) as string[]
  const trabalhos = fila.filter(ehBlocoTrabalho)
  const subsPorBloco = new Map<string, Subtarefa[]>()
  const absorvidas = new Set<string>()
  for (const t of trabalhos) {
    const [ini, fim] = janelaDe(t, fila)
    const subs: Subtarefa[] = []
    for (const c of fila) {
      if (!ehTarefaCliente(c) || absorvidas.has(c.id)) continue
      // Tarefa de cliente NUNCA vira card: entra no bloco da janela;
      // fora de janela, no bloco de trabalho mais próximo (antes/depois).
      const m = c.hora ? minutosHora(c.hora) : ini
      const dentro = m >= ini && m < fim
      const janelas = trabalhos.map((x) => janelaDe(x, fila))
      const algumaJanela = janelas.some(([a, z]) => m >= a && m < z)
      const maisProximo = trabalhos.reduce((melhor, x) => {
        const [a, z] = janelaDe(x, fila)
        const dist = m < a ? a - m : m >= z ? m - z : 0
        const [ba, bz] = janelaDe(melhor, fila)
        const distMelhor = m < ba ? ba - m : m >= bz ? m - bz : 0
        return dist < distMelhor ? x : melhor
      }, trabalhos[0])
      if (dentro || (!algumaJanela && maisProximo.id === t.id)) {
        absorvidas.add(c.id)
        subs.push({
          chave: `bloco-${c.id}`, texto: c.titulo, feito: c.feito, hora: c.hora, nomes: nomesDe(c),
          alternar: () => { tocar(c.feito ? 'desmarcar' : 'marcar'); tremer(10); void marcar(c.id, !c.feito) },
          remover: () => removerComDesfazer(c),
          mudarHora: (h) => mudarHoraComDesfazer(c, h),
        })
      }
    }
    subsPorBloco.set(t.id, subs)
  }
  // Sem bloco de trabalho no dia: tarefa de cliente ainda não vira card,
  // agrupa num Bloco 1 de trabalho derivado.
  const orfas = trabalhos.length === 0 ? fila.filter(ehTarefaCliente) : []
  const visiveis = fila.filter((b) => !absorvidas.has(b.id) && !orfas.includes(b))
  const infoBloco = (b: Bloco) => {
    const idx = trabalhos.findIndex((x) => x.id === b.id)
    if (idx < 0) return undefined
    const [ini, fim] = janelaDe(b, fila)
    const dur = Math.max(0, fim - ini)
    const duracao = dur >= 60 ? `${Math.floor(dur / 60)}h${dur % 60 ? `${String(dur % 60).padStart(2, '0')}` : ''}` : `${dur}min`
    return {
      numero: idx + 1,
      periodo: ini < 720 ? 'manhã' : 'tarde',
      duracao,
      faixa: `${String(Math.floor(ini / 60)).padStart(2, '0')}h–${String(Math.floor(fim / 60)).padStart(2, '0')}h`,
    }
  }
  return (
    <section id="plano-do-dia" className="plano-dia" aria-label={`Plano do dia: ${rotuloDia} ${diaSel.slice(8)}/${diaSel.slice(5, 7)}`}>
      <div className="plano-cabeca">
        <h2>Plano do dia</h2>
        <div className="plano-nav" role="group" aria-label="Navegar pelos dias do plano">
          <button data-sem-som type="button" className="plano-nav-seta" onClick={() => irDia(-1)} aria-label="Dia anterior">
            <ChevronLeft aria-hidden size={22} />
          </button>
          <label className="plano-nav-data">
            <span>{rotuloDia} · {diaSel.slice(8)}/{diaSel.slice(5, 7)}</span>
            <input
              type="date"
              value={diaSel}
              aria-label="Escolher o dia do plano"
              onChange={(e) => { if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) { tocar('abrir'); setDiaSel(e.target.value) } }}
            />
          </label>
          <button data-sem-som type="button" className="plano-nav-seta" onClick={() => irDia(1)} aria-label="Próximo dia">
            <ChevronRight aria-hidden size={22} />
          </button>
          {diaSel !== hoje && (
            <button data-sem-som type="button" className="plano-nav-hoje" onClick={() => { tocar('abrir'); setDiaSel(hoje) }}>
              Hoje
            </button>
          )}
        </div>
      </div>
      {visiveis.length === 0 && orfas.length === 0 ? (
        <p className="plano-vazio plano-livre">🌿 <b>Livre</b> — {diaSel === hoje ? 'dia livre, nada na fila.' : `nada planejado em ${diaSel.slice(8)}/${diaSel.slice(5, 7)}.`}</p>
      ) : (
        <ul>
          {visiveis.map((b) => (
            <ItemPlano key={b.id} b={b} etiquetas={etiquetas} marcar={marcar} mover={mover} mudarHora={mudarHora} removerBloco={removerComDesfazer} mostrar={mostrar} subtarefas={subsPorBloco.get(b.id)} blocoTrabalho={infoBloco(b)} inserirSubtarefa={inserirSubtarefa} marcarSubtarefa={marcarSubtarefa} removerSubtarefa={removerSubtarefa} salvarObservacao={salvarObservacao} mudarTitulo={mudarTitulo} />
          ))}
          {orfas.length > 0 && (
            <li className="plano-swipe"><div className="plano-item">
              <span className="plano-hora"><i className="led" aria-hidden /><small>{orfas[0].hora ? orfas[0].hora.slice(0, 5) : '—'}</small></span>
              <span className="plano-corpo">
                <span className="plano-bloco-topo"><b>Bloco 1 de trabalho</b><small>{orfas.length} tarefa{orfas.length > 1 ? 's' : ''} de cliente dentro</small></span>
                <ul className="plano-subs">
                  {orfas.map((c) => (
                    <li key={c.id} className="plano-sub-linha">
                      <button data-sem-som type="button" className="plano-sub" data-feito={c.feito || undefined} aria-pressed={c.feito} onClick={() => { tocar(c.feito ? 'desmarcar' : 'marcar'); tremer(10); void marcar(c.id, !c.feito) }}>
                        <span className="plano-sub-caixa" aria-hidden>{c.feito ? <Check size={15} /> : null}</span>
                        <SeloCategoria titulo={c.titulo} nomes={nomesDe(c)} compacto />
                        <span className="plano-sub-texto">{c.titulo}</span>
                        <HoraEditavel hora={c.hora} titulo={c.titulo} onMudar={(h) => mudarHoraComDesfazer(c, h)} />
                      </button>
                      <button data-sem-som type="button" className="plano-sub-remover" aria-label={`Remover do dia: ${c.titulo}`} onClick={() => removerComDesfazer(c)}>
                        <X aria-hidden size={18} />
                      </button>
                    </li>
                  ))}
                </ul>
              </span>
            </div></li>
          )}
        </ul>
      )}
      {adicionar && (
        <span className="plano-sub-add plano-add-dia">
          <input value={novoPlano} onChange={(e) => setNovoPlano(e.target.value)}
            placeholder={`+ adicionar em ${diaSel.slice(8)}/${diaSel.slice(5, 7)}…`}
            aria-label={`Adicionar tarefa em ${diaSel.slice(8)}/${diaSel.slice(5, 7)}`} enterKeyHint="done"
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void adicionarNoPlano() } }} />
          <input type="time" value={novaHoraPlano} onChange={(e) => setNovaHoraPlano(e.target.value)} aria-label="Hora da tarefa nova (opcional)" />
          <button data-sem-som type="button" disabled={!novoPlano.trim()} onClick={() => void adicionarNoPlano()}>+</button>
        </span>
      )}
      {erroPlano && <p role="alert">{erroPlano}</p>}
      <p className="planejamento-legenda">
        <span><i className="led" aria-hidden /> pendente</span>
        <span><i className="led" data-verde aria-hidden /> feito</span>
        <span>★ feriado</span>
      </p>
      {elemento}
    </section>
  )
}

/** Próxima ação do hero (protótipo): ícone 52×46, subtítulo, "Feito ✓"
 *  laranja largura total no mobile conclui de verdade; Abrir é secundário.
 *  Fiar no Inicio.tsx no lugar do Link .next-action. */
export function ProximaAcaoHero({ bloco, etiquetas, marcar }: {
  bloco: Bloco
  etiquetas: Etiqueta[]
  marcar: (id: string, f: boolean) => Promise<boolean>
}) {
  const { mostrar, elemento } = useDesfazer()
  const nomes = bloco.etiquetas.map((id) => etiquetas.find((e) => e.id === id)?.nome).filter(Boolean) as string[]
  const concluir = async () => {
    tocar('marcar'); tremer(14)
    if (await marcar(bloco.id, true)) mostrar(`Feito: ${bloco.titulo}`, () => void marcar(bloco.id, false))
  }
  return (
    <div className="next-action">
      <span className="next-icone" data-categoria={categoriaDe(bloco.titulo, nomes).chave} data-cliente={clienteDe(bloco.titulo, nomes)?.chave} aria-hidden><IconeCategoria titulo={bloco.titulo} nomes={nomes} /></span>
      <span className="next-txt">
        <span className="next-when">Próxima ação{bloco.hora ? ` · ${bloco.hora.slice(0, 5)}` : ''} <SeloCategoria titulo={bloco.titulo} nomes={nomes} /></span>
        <span className="next-title">{bloco.titulo}</span>
        <span className="next-sub">{nomes.length ? nomes.join(' · ') : bloco.hora ? `Às ${bloco.hora.slice(0, 5)} de hoje` : 'Sem hora marcada — quando der'}</span>
      </span>
      <Link className="next-abrir" to={rotaDestino(bloco.titulo, nomes)}>Abrir <ArrowRight aria-hidden size={16} /></Link>
      <button data-sem-som className="done-btn" onClick={() => void concluir()}>Feito ✓</button>
      {elemento}
    </div>
  )
}

/** Progresso dentro do painel do hero. */
export function ProgressoHero({ blocosHoje }: { blocosHoje: Bloco[] }) {
  const tarefas = blocosHoje.filter((b) => !ehSonoInformativo(b.titulo) && b.cor !== 'azul')
  const total = tarefas.length
  const feitos = tarefas.filter((b) => b.feito).length
  const pct = total ? Math.round((feitos / total) * 100) : 0
  const texto = total === 0
    ? '🌿 Livre — nada na fila.'
    : feitos === total
      ? `Tudo feito ✓ ${feitos}/${total} ${pct}%`
      : feitos === 0
        ? `Bora começar o primeiro? ${feitos}/${total} ${pct}%`
        : `Já foi ${feitos} de ${total} — segue o baile. ${feitos}/${total} ${pct}%`
  return (
    <div className="hero-progresso">
      <p>{texto}</p>
      <div className="pctbar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso do dia">
        <i style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

/** Linha do dia em blocos proporcionais: trabalho aparece como bloco,
    não tarefa solta. Cor por tipo, largura = duração real. */
type TipoBloco = 'sono' | 'livre' | 'treino' | 'g4' | 'trabalho' | 'boha' | 'estrelar' | 'hosana' | 'thais' | 'alimentacao' | 'casa' | 'descanso' | 'outro'
const ROTULO_TIPO: Record<TipoBloco, string> = {
  sono: 'Sono', livre: 'Livre', treino: 'Treino', g4: 'G4', trabalho: 'Trabalho', boha: 'Boha',
  estrelar: 'Estrelar', hosana: 'Dra. Hosana', thais: 'Thaís',
  alimentacao: 'Alimentação', casa: 'Casa', descanso: 'Descanso', outro: 'Outro',
}
function tipoDoBloco(titulo: string, nomes: string[] = []): TipoBloco {
  const cat = categoriaDe(titulo, nomes).chave
  if (cat === 'livre') return 'livre'
  if (cat === 'alimentacao') return 'alimentacao'
  if (cat === 'casa' || cat === 'familia' || cat === 'deslocamento') return 'casa'
  if (cat === 'treino') return 'treino'
  if (cat === 'estudo') return 'g4'
  if (cat === 'trabalho') return (clienteDe(titulo, nomes)?.chave as TipoBloco | undefined) ?? 'trabalho'
  if (cat === 'descanso') return /dormir|sono/i.test(titulo) ? 'sono' : 'livre'
  return 'outro'
}
const minutosDe = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5))
/** Duração: faixa explícita no título ("8h–14h") vence; senão até o próximo bloco. */
function fimDoBloco(b: Bloco, proximo: Bloco | undefined): number {
  const faixa = faixaDoTitulo(b.titulo, b.hora)
  if (faixa) return faixa.fim
  const ini = minutosDe(b.hora!)
  // Sem faixa, duração inferida tem teto: almoço não vira 2h de comida.
  const teto = /almoço|jantar|café/i.test(b.titulo) ? 60 : /treino|g4|estud/i.test(b.titulo) ? 90 : 60
  if (proximo?.hora) return Math.min(Math.max(ini + 20, minutosDe(proximo.hora)), ini + teto)
  return ini + 30
}
const fmtHora = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

export function LinhaDoDia({ blocosDia, blocosTodos, etiquetas, dia, hoje, proxima, onVerPlano, salvarSono, aplicarSonoERotina }: {
  blocosDia: Bloco[]
  blocosTodos?: Bloco[]
  etiquetas: Etiqueta[]
  dia: string
  hoje: string
  proxima: Bloco | null
  onVerPlano: () => void
  salvarSono: (dia: string, sono: SonoDia) => Promise<boolean>
  aplicarSonoERotina: (dia: string, sono: SonoDia, mudancas: MudancaRotina[]) => Promise<boolean>
}) {
  const nomesDe = (b: Bloco) => b.etiquetas.map((id) => etiquetas.find((e) => e.id === id)?.nome).filter(Boolean) as string[]
  const INI = 0, FIM = 1440
  // Resumo mostra bloco, nunca tarefa específica de cliente: ela mora dentro.
  const comHora = semSono(blocosDia).filter((b) => b.hora && !ehTarefaCliente(b)).slice()
    .sort((a, b) => a.hora!.localeCompare(b.hora!) || a.ordem - b.ordem)
  const [sel, setSel] = useState<string | null>(null)
  useEffect(() => { setSel(null) }, [dia])
  type Seg = { chave: string; titulo: string; ini: number; fim: number; tipo: TipoBloco; feito: boolean; nomes?: string[] }
  const reais: Seg[] = comHora.map((b, i) => {
    const ini = Math.max(INI, minutosDe(b.hora!))
    let fim = Math.min(FIM, Math.max(ini + 15, fimDoBloco(b, comHora[i + 1])))
    const tipo: TipoBloco = ehBlocoTrabalho(b) || /fechar o trabalho/i.test(b.titulo) ? 'trabalho' : tipoDoBloco(b.titulo, nomesDe(b))
    if (tipo === 'sono') fim = FIM
    return { chave: b.id, titulo: b.titulo, ini, fim, tipo, feito: b.feito, nomes: nomesDe(b) }
  }).filter((x) => x.ini < FIM)
  // Informativo da noite (não é tarefa), editável por dia no botãozinho
  // 🌙: padrão telas 22:30, cama 23h, acordar 6h. Só entra se nenhum
  // bloco real ocupa esse horário.
  const sono = sonoDoDia(blocosDia, dia)
  const acordarMin = minutosDe(sono.acordar)
  const telasMin = minutosDe(sono.telas)
  const camaMin = Math.max(minutosDe(sono.cama), telasMin + 15)
  const tituloSonoSeg = `Sono · cama ${fmtSono(sono.cama)}–${fmtSono(sono.acordar)}`
  // Sono ancorado sempre: bloco da noite é truncado em telas fora.
  for (const seg of reais) if (seg.ini < telasMin && seg.fim > telasMin && seg.tipo !== 'sono') seg.fim = telasMin
  const noiteLivre = true
  if (noiteLivre) {
    reais.push({ chave: 'info-telas-fora', titulo: `Telas fora · cama ${fmtSono(sono.cama)}`, ini: telasMin, fim: camaMin, tipo: 'descanso', feito: false })
    reais.push({ chave: 'info-sono-noite', titulo: tituloSonoSeg, ini: camaMin, fim: FIM, tipo: 'sono', feito: false })
    reais.sort((a, b) => a.ini - b.ini)
  }
  const segmentos: Seg[] = []
  let cursor = INI
  for (const seg of reais) {
    if (seg.ini > cursor) {
      // Madrugada é sono só até a hora de acordar daquele dia; depois é livre.
      if (cursor === INI && seg.ini > acordarMin) {
        segmentos.push({ chave: 'info-sono-madrugada', titulo: tituloSonoSeg, ini: INI, fim: acordarMin, tipo: 'sono', feito: false })
        segmentos.push({ chave: `gap-${acordarMin}`, titulo: 'Livre', ini: acordarMin, fim: seg.ini, tipo: 'livre', feito: false })
      } else {
        const tipo: TipoBloco = cursor === INI ? 'sono' : 'livre'
        segmentos.push({ chave: `gap-${cursor}`, titulo: tipo === 'sono' ? tituloSonoSeg : 'Livre', ini: cursor, fim: seg.ini, tipo, feito: false })
      }
    }
    if (seg.fim > cursor) segmentos.push({ ...seg, ini: Math.max(seg.ini, cursor) })
    cursor = Math.max(cursor, seg.fim)
  }
  if (cursor < FIM) segmentos.push({ chave: `gap-${cursor}`, titulo: 'Livre', ini: cursor, fim: FIM, tipo: 'livre', feito: false })
  for (let i = segmentos.length - 1; i > 0; i--) {
    if (segmentos[i].tipo === segmentos[i - 1].tipo && segmentos[i].feito === segmentos[i - 1].feito && segmentos[i].ini <= segmentos[i - 1].fim) {
      segmentos[i - 1].fim = Math.max(segmentos[i - 1].fim, segmentos[i].fim)
      segmentos.splice(i, 1)
    }
  }
  const minAgora = minutosDe(horaBrasilia())
  const ehHoje = dia === hoje
  const atual = segmentos.find((x) => x.chave === sel)
    ?? (ehHoje ? segmentos.find((x) => minAgora >= x.ini && minAgora < x.fim) : undefined)
    ?? segmentos.find((x) => ['trabalho', 'boha', 'estrelar', 'hosana', 'thais'].includes(x.tipo))
    ?? segmentos[0]
  const pct = (min: number) => ((min - INI) / (FIM - INI)) * 100
  // Uma faixa por bloco contínuo: 9h–12h, nunca 9h–11h · 11h–12h.
  const faixas: { ini: number; fim: number }[] = []
  for (const x of segmentos.filter((x) => ['trabalho', 'boha', 'estrelar', 'hosana', 'thais'].includes(x.tipo))) {
    const ultima = faixas[faixas.length - 1]
    if (ultima && x.ini <= ultima.fim) ultima.fim = Math.max(ultima.fim, x.fim)
    else faixas.push({ ini: x.ini, fim: x.fim })
  }
  const fmtFaixa = (min: number) => min % 60 === 0 ? `${Math.floor(min / 60)}h` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`
  // Tempo livre resumido, mesma regra do trabalho: faixas contínuas dos
  // segmentos da barra. Sono e telas fora NÃO contam como livre.
  const faixasLivre: { ini: number; fim: number }[] = []
  for (const x of segmentos.filter((x) => x.tipo === 'livre')) {
    const ultima = faixasLivre[faixasLivre.length - 1]
    if (ultima && x.ini <= ultima.fim) ultima.fim = Math.max(ultima.fim, x.fim)
    else faixasLivre.push({ ini: x.ini, fim: x.fim })
  }
  const livreMin = faixasLivre.reduce((soma, x) => soma + (x.fim - x.ini), 0)
  const fmtDuracao = (min: number) => min % 60 === 0 ? `${min / 60}h` : min < 60 ? `${min}min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`
  // Faixas curtinhas (<30min) entram no total, mas não poluem a linha.
  const faixasLivreVisiveis = faixasLivre.filter((x) => x.fim - x.ini >= 30)
  const rotuloDia = ehHoje ? 'Hoje'
    : dia === somarDias(hoje, 1) ? 'Amanhã'
    : dia === somarDias(hoje, -1) ? 'Ontem'
    : DIAS[diaDaSemana(dia)]
  return (
    <>
    <div className="linha-dia">
      <div className="linha-dia-topo">
        <p className="linha-dia-titulo">Resumo do dia · {rotuloDia} {dia.slice(8)}/{dia.slice(5, 7)}</p>
        <button data-sem-som type="button" className="linha-dia-ver-plano" onClick={onVerPlano}>Ver plano</button>
      </div>
      <p className="linha-dia-resumo">
        {faixas.length
          ? <>💼 Trabalho <b>{faixas.map((x) => `${fmtFaixa(x.ini)}–${fmtFaixa(x.fim)}`).join(' · ')}</b></>
          : 'Sem bloco de trabalho neste dia.'}
      </p>
      <p className="linha-dia-resumo linha-dia-livre">
        {livreMin > 0
          ? <>🌿 Livre <b>{fmtDuracao(livreMin)}</b>{faixasLivreVisiveis.length ? <> · {faixasLivreVisiveis.map((x) => `${fmtFaixa(x.ini)}–${fmtFaixa(x.fim)}`).join(' · ')}</> : null}</>
          : '🌿 Sem tempo livre neste dia.'}
      </p>
      <p className="linha-dia-proxima">
        {proxima
          ? <>Próxima: <SeloCategoria titulo={proxima.titulo} nomes={nomesDe(proxima)} /> <b>{proxima.hora ? `${proxima.hora.slice(0, 5)} · ` : ''}{proxima.titulo}</b></>
          : semSono(blocosDia).length && semSono(blocosDia).every((b) => b.feito) ? 'Tudo feito ✓' : 'Nada pendente neste dia.'}
      </p>
      <div className="linha-dia-blocos" role="group" aria-label={`Resumo de ${rotuloDia} ${dia.slice(8)}/${dia.slice(5, 7)} em 24 horas`}>
        {segmentos.map(({ chave, titulo, ini, fim, tipo, feito, nomes }) => {
          const largura = pct(fim) - pct(ini)
          const cat = chave.startsWith('gap-') || chave.startsWith('info-') ? null : categoriaDe(titulo, nomes)
          const clienteSeg = clienteDe(titulo, nomes)
          const nome = tipo === 'trabalho' ? '💼 Trabalho'
            : clienteSeg ? clienteSeg.nome
            : tipo === 'livre' ? '🌿 Livre'
            : tipo === 'descanso' ? '🌙 Telas fora'
            : `${cat?.emoji ?? (tipo === 'sono' ? '😴' : '✨')} ${ROTULO_TIPO[tipo]}`
          return (
            <button
              key={chave}
              data-sem-som
              className="linha-dia-bloco"
              data-tipo={tipo}
              data-feito={feito || undefined}
              data-sel={atual?.chave === chave || undefined}
              style={{ left: `${pct(ini)}%`, width: `calc(${largura}% - 3px)` }}
              onClick={() => { tocar('abrir'); setSel(chave) }}
              aria-label={`${fmtHora(ini)} às ${fmtHora(fim)} ${titulo}, categoria ${cat?.rotulo ?? ROTULO_TIPO[tipo]}${feito ? ', feito' : ''}`}
              aria-pressed={atual?.chave === chave}
            >
              {largura > 15 && (
                <span className="linha-dia-bloco-nome">
                  {clienteSeg?.logo && largura > 24 ? <img className="linha-dia-logo-cliente" src={clienteSeg.logo} alt="" aria-hidden /> : nome}
                  {feito ? ' ✓' : ''}
                </span>
              )}
            </button>
          )
        })}
        {ehHoje && <span className="linha-dia-agora" style={{ left: `${pct(minAgora)}%` }} aria-hidden><i /></span>}
      </div>
      <div className="linha-dia-escala" aria-hidden><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>24h</span></div>
      <p className="linha-dia-detalhe" role="status">
        {atual ? <>{fmtHora(atual.ini)}–{fmtHora(atual.fim)} · {(!atual.chave.startsWith('gap-') || atual.tipo === 'livre') && !atual.chave.startsWith('info-') && <SeloCategoria titulo={atual.titulo} nomes={atual.nomes} />} {atual.titulo}{atual.feito ? ' — feito ✓' : ''}</> : 'Sem blocos com hora neste dia.'}
      </p>
    </div>
    {/* Sono tem espaço próprio logo abaixo do Resumo (30/12): não fica
        estranho no meio do cartão. Continua informativo, não é tarefa. */}
    <div className="sono-espaco">
      <span className="sono-espaco-rotulo">🌙 Sono</span>
      <BotaoSono blocos={blocosTodos ?? blocosDia} dia={dia} salvarSono={salvarSono} aplicarSonoERotina={aplicarSonoERotina} />
      <span className="sono-espaco-nota">informativo, não é tarefa</span>
    </div>
    </>
  )
}

/** Ano inteiro (30/12, a vista mais importante): 12 meses de uma vez,
 *  cada um com resuminho e mini calendário. Toca no nome do mês pra
 *  entrar nele; toca num dia pra abrir o dia no Mês. Intensidade do
 *  dia = quanta coisa tem; verdinho = livre; laranja = hoje. */
function AnoInteiro({ ano, hoje, diaSel, doDia, rotulo, abrirMes, abrirDia }: {
  ano: number
  hoje: string
  diaSel: string
  doDia: (d: string) => Bloco[]
  rotulo: (d: string) => string
  abrirMes: (mes: string) => void
  abrirDia: (d: string) => void
}) {
  const meses = Array.from({ length: 12 }, (_, m) => {
    const mes = `${ano}-${String(m + 1).padStart(2, '0')}`
    const totalDias = new Date(ano, m + 1, 0).getDate()
    const dias = Array.from({ length: totalDias }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`)
    const itens = dias.reduce((soma, d) => soma + doDia(d).length, 0)
    const feitos = dias.reduce((soma, d) => soma + doDia(d).filter((b) => b.feito).length, 0)
    const diasComAlgo = dias.filter((d) => doDia(d).length > 0).length
    return { mes, nome: nomeMesDe(mes), primeiroDow: diaDaSemana(`${mes}-01`), dias, itens, feitos, diasComAlgo }
  })
  const totalItens = meses.reduce((soma, m) => soma + m.itens, 0)
  const totalFeitos = meses.reduce((soma, m) => soma + m.feitos, 0)
  const pct = totalItens ? Math.round((totalFeitos / totalItens) * 100) : 0
  const mesMaisCheio = meses.reduce((a, b) => (b.itens > a.itens ? b : a), meses[0])
  return (
    <div className="ano-inteiro">
      <p className="ano-resumo">
        <span><b>{totalItens}</b> itens no ano</span>
        <span><b>{pct}%</b> feitos</span>
        {mesMaisCheio.itens > 0 && <span>mês mais cheio: <b>{mesMaisCheio.nome}</b> ({mesMaisCheio.itens})</span>}
        <span className="ano-legenda"><i data-nivel="0" /> livre <i data-nivel="2" /> com coisa <i data-hoje /> hoje</span>
      </p>
      <div className="ano-grade">
        {meses.map((m) => (
          <article key={m.mes} className="ano-mes" data-atual={m.mes === hoje.slice(0, 7) || undefined} data-selecionado={m.mes === diaSel.slice(0, 7) || undefined}>
            <button type="button" className="ano-mes-cabeca" data-sem-som onClick={() => abrirMes(m.mes)} aria-label={`Abrir ${m.nome} de ${ano}`}>
              <strong>{m.nome}</strong>
              <small>{m.itens === 0 ? '🌿 livre' : `${m.itens} itens · ${m.diasComAlgo} dias`}</small>
            </button>
            <div className="ano-dias" role="grid" aria-label={`Dias de ${m.nome}`}>
              {DIAS.map((d) => <span key={d} className="ano-dow" aria-hidden>{d[0]}</span>)}
              {Array.from({ length: m.primeiroDow }, (_, i) => <span key={`v${i}`} />)}
              {m.dias.map((d) => {
                const fila = doDia(d)
                const nivel = fila.length === 0 ? 0 : fila.length <= 2 ? 1 : fila.length <= 5 ? 2 : 3
                return (
                  <button
                    key={d}
                    type="button"
                    className="ano-dia"
                    data-sem-som
                    data-nivel={nivel}
                    data-hoje={d === hoje || undefined}
                    data-aberto={d === diaSel || undefined}
                    data-passado={d < hoje || undefined}
                    data-tudo-feito={fila.length > 0 && fila.every((b) => b.feito) || undefined}
                    onClick={() => abrirDia(d)}
                    aria-label={`${rotulo(d)}, ${fila.length === 0 ? 'livre' : `${fila.length} itens`}`}
                  >{Number(d.slice(8))}</button>
                )
              })}
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}

export function SemanaMes({ blocos, etiquetas, hoje, diaSel, adicionar, remover, restaurar, marcar, mudarHora, abrirNoPlano, salvarSono, aplicarSonoERotina, inserirSubtarefa, marcarSubtarefa, removerSubtarefa, salvarObservacao }: {
  blocos: Bloco[]
  etiquetas: Etiqueta[]
  hoje: string
  diaSel: string
  adicionar: (titulo: string, dia: string, hora?: string | null) => Promise<string | null>
  remover: (id: string) => Promise<boolean>
  restaurar: (b: Bloco) => Promise<boolean>
  marcar: (id: string, feito: boolean) => Promise<boolean>
  mudarHora: (id: string, hora: string | null) => Promise<boolean>
  abrirNoPlano: (dia: string) => void
  salvarSono: (dia: string, sono: SonoDia) => Promise<boolean>
  aplicarSonoERotina: (dia: string, sono: SonoDia, mudancas: MudancaRotina[]) => Promise<boolean>
  inserirSubtarefa: (blocoId: string, item: ItemChecklist) => Promise<boolean>
  marcarSubtarefa: (blocoId: string, itemId: string, f: boolean) => Promise<boolean>
  removerSubtarefa: (blocoId: string, itemId: string) => Promise<boolean>
  salvarObservacao: (blocoId: string, texto: string) => Promise<boolean>
}) {
  const [vista, setVista] = useState<'semana' | 'mes' | 'ano'>('semana')
  // Ano é a vista mais importante (30/12): em dezembro já abre no ano que vem.
  const [anoRef, setAnoRef] = useState(() => Number(hoje.slice(0, 4)) + (hoje.slice(5, 7) === '12' ? 1 : 0))
  const [mesRef, setMesRef] = useState(hoje.slice(0, 7))
  const [novo, setNovo] = useState('')
  const [novaHora, setNovaHora] = useState('')
  const [gravando, setGravando] = useState(false)
  const [blocoAberto, setBlocoAberto] = useState<string | null>(null)
  const carrosselRef = useRef<HTMLDivElement>(null)
  const alvoCentroRef = useRef<string | null>(null)
  const diaCentradoRef = useRef<string | null>(null)
  const selecaoPorRolagemRef = useRef(false)
  const centroInstantaneoRef = useRef(true)
  const quadroRolagemRef = useRef<number | null>(null)
  const esperaRolagemRef = useRef<number | null>(null)
  const ancoraAnteriorRef = useRef<string | null>(null)
  const { mostrar, elemento } = useDesfazer()
  // Fonte única do dia: o mesmo diaSel do Plano do dia e do Resumo.
  // Mexer aqui (seta, arrasto, horário) reflete lá na hora, e vice-versa.
  const diaAberto = diaSel
  const nomesDe = (b: Bloco) => b.etiquetas.map((id) => etiquetas.find((e) => e.id === id)?.nome).filter(Boolean) as string[]
  // Mapa dia -> blocos uma vez por carga: sem filtrar o ano inteiro a
  // cada cartão/render (era o que pesava no celular).
  const porDia = useMemo(() => {
    const mapa = new Map<string, Bloco[]>()
    for (const b of semSono(blocos)) {
      if (!b.dia) continue
      const lista = mapa.get(b.dia)
      if (lista) lista.push(b)
      else mapa.set(b.dia, [b])
    }
    for (const lista of mapa.values()) lista.sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99') || a.ordem - b.ordem)
    return mapa
  }, [blocos])
  const doDia = (d: string) => porDia.get(d) ?? []
  // Faixa carregada = ano inteiro + ano que vem. O carrossel renderiza
  // só uma janela móvel de 43 dias em volta do dia escolhido (âncora em
  // blocos de 28): leve no celular, arrasto contínuo dentro da janela.
  const janelaInicio = `${hoje.slice(0, 4)}-01-01`
  const janelaFim = `${Number(hoje.slice(0, 4)) + 1}-12-31`
  const ancora = useMemo(() => {
    const diff = Math.round((Date.parse(diaSel) - Date.parse(janelaInicio)) / 86_400_000)
    return somarDias(janelaInicio, Math.floor(diff / 28) * 28 + 14)
  }, [diaSel, janelaInicio])
  const diasCarrossel = useMemo(
    () => Array.from({ length: 43 }, (_, i) => somarDias(ancora, i - 21))
      .filter((d) => d >= janelaInicio && d <= janelaFim),
    [ancora, janelaInicio, janelaFim],
  )
  const diasNoMes = new Date(Number(mesRef.slice(0, 4)), Number(mesRef.slice(5, 7)), 0).getDate()
  const primeiroDow = diaDaSemana(`${mesRef}-01`)
  const nomeMes = nomeMesDe(mesRef)
  const rotulo = (d: string) => `${DIAS[diaDaSemana(d)]} ${d.slice(8)}/${d.slice(5, 7)}`

  const selecionar = useCallback((d: string) => { abrirNoPlano(d) }, [abrirNoPlano])

  const centrarDia = useCallback((d: string, comportamento: ScrollBehavior = 'smooth') => {
    const caixa = carrosselRef.current
    const cartao = caixa?.querySelector<HTMLElement>(`[data-dia="${d}"]`)
    if (!caixa || !cartao) return
    const esquerda = cartao.offsetLeft - (caixa.clientWidth - cartao.clientWidth) / 2
    caixa.scrollTo({ left: Math.max(0, esquerda), behavior: comportamento })
    diaCentradoRef.current = d
  }, [])

  // Dia selecionado sempre no meio: vale pra seta, clique, Plano do dia
  // e volta pra hoje. Se a seleção veio do arrasto, o cartão já está no
  // meio — não rola de novo pra não brigar com o dedo.
  useLayoutEffect(() => {
    if (vista !== 'semana') return
    if (selecaoPorRolagemRef.current && diaCentradoRef.current === diaSel) {
      selecaoPorRolagemRef.current = false
      return
    }
    if (diaSel < janelaInicio || diaSel > janelaFim) {
      // Dia escolhido no Mês fora da janela carregada: centra na borda
      // mais perto e libera o arrasto, sem travar a seleção.
      alvoCentroRef.current = null
      centroInstantaneoRef.current = false
      const borda = diaSel < janelaInicio ? janelaInicio : janelaFim
      const quadro = requestAnimationFrame(() => centrarDia(borda, 'auto'))
      return () => cancelAnimationFrame(quadro)
    }
    alvoCentroRef.current = diaSel
    const trocouJanela = ancoraAnteriorRef.current !== null && ancoraAnteriorRef.current !== ancora
    ancoraAnteriorRef.current = ancora
    const comportamento: ScrollBehavior = centroInstantaneoRef.current || trocouJanela ? 'auto' : 'smooth'
    centroInstantaneoRef.current = false
    const quadro = requestAnimationFrame(() => centrarDia(diaSel, comportamento))
    return () => cancelAnimationFrame(quadro)
  }, [vista, diaSel, centrarDia, janelaInicio, janelaFim, ancora])

  // Mês acompanha o dia selecionado quando ele muda por fora (Plano/setas).
  useEffect(() => {
    if (vista === 'mes' && mesRef !== diaSel.slice(0, 7)) setMesRef(diaSel.slice(0, 7))
  }, [vista, diaSel, mesRef])

  useEffect(() => () => {
    if (quadroRolagemRef.current !== null) cancelAnimationFrame(quadroRolagemRef.current)
    if (esperaRolagemRef.current !== null) window.clearTimeout(esperaRolagemRef.current)
  }, [])

  /** Arrasto: o cartão mais perto do centro vira o dia selecionado —
   *  só quando a rolagem assenta (debounce), pra seleção não brigar
   *  com o dedo nem re-renderizar a cada quadro no celular. */
  const aoRolar = () => {
    if (esperaRolagemRef.current !== null) window.clearTimeout(esperaRolagemRef.current)
    esperaRolagemRef.current = window.setTimeout(() => {
      esperaRolagemRef.current = null
      const caixa = carrosselRef.current
      const primeiro = caixa?.querySelector<HTMLElement>('[data-dia]')
      if (!caixa || !primeiro) return
      const passo = primeiro.clientWidth + 10
      const centro = caixa.scrollLeft + caixa.clientWidth / 2
      const indice = Math.min(
        diasCarrossel.length - 1,
        Math.max(0, Math.round((centro - primeiro.offsetLeft - primeiro.clientWidth / 2) / passo)),
      )
      const diaNoCentro = diasCarrossel[indice]
      // Rolagem programada (seta/clique): só solta quando chega no alvo,
      // senão os dias do caminho roubariam a seleção e pulariam dias.
      if (alvoCentroRef.current) {
        if (diaNoCentro === alvoCentroRef.current) alvoCentroRef.current = null
        return
      }
      if (diaNoCentro !== diaSel) {
        selecaoPorRolagemRef.current = true
        diaCentradoRef.current = diaNoCentro
        selecionar(diaNoCentro)
      }
    }, 90)
  }

  const trocarMes = (n: number) => {
    const d = new Date(Date.UTC(Number(mesRef.slice(0, 4)), Number(mesRef.slice(5, 7)) - 1 + n, 1))
    const novoMes = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
    setMesRef(novoMes)
    selecionar(novoMes === hoje.slice(0, 7) ? hoje : `${novoMes}-01`)
  }
  /** Seta da Semana anda UM dia por vez (antes pulava a semana inteira). */
  const moverDia = (n: number) => {
    const alvo = somarDias(diaSel, n)
    if (alvo < janelaInicio || alvo > janelaFim) return
    alvoCentroRef.current = alvo
    selecionar(alvo)
  }
  const trocarAno = (n: number) => {
    // Só anos com dado carregado: este ano e o que vem.
    const novoAno = Math.min(Number(hoje.slice(0, 4)) + 1, Math.max(Number(hoje.slice(0, 4)), anoRef + n))
    if (novoAno === anoRef) return
    setAnoRef(novoAno)
    selecionar(novoAno === Number(hoje.slice(0, 4)) ? hoje : `${novoAno}-01-01`)
  }
  const abrirMesDoAno = (mes: string) => {
    setMesRef(mes)
    setVista('mes')
    selecionar(mes === hoje.slice(0, 7) ? hoje : `${mes}-01`)
  }
  const abrirDiaDoAno = (d: string) => {
    setMesRef(d.slice(0, 7))
    setVista('mes')
    selecionar(d)
  }
  const voltarHoje = () => {
    setMesRef(hoje.slice(0, 7))
    if (diaSel === hoje) {
      alvoCentroRef.current = hoje
      centrarDia(hoje)
    } else {
      alvoCentroRef.current = hoje
      selecionar(hoje)
    }
  }

  const capturar = async (d: string) => {
    const t = novo.trim()
    if (!t || gravando) return
    setGravando(true)
    const id = await adicionar(t.slice(0, 200), d, novaHora || null)
    setGravando(false)
    if (!id) return
    tocar('marcar')
    setNovo('')
    setNovaHora('')
    mostrar(`Adicionado ${rotulo(d)}: ${t}`, () => void remover(id))
  }
  const apagar = async (b: Bloco) => {
    if (await remover(b.id)) mostrar(`Removido: ${b.titulo}`, () => void restaurar(b))
  }

  /** Conteúdo do dia, editável na mão: marcar, remover, acrescentar.
   *  O Hub funciona sem o Muse — ele só lê o que foi colocado aqui. */
  const conteudoDia = (d: string, compacto = false) => {
    const fila = doDia(d)
    const abertos = fila.filter((b) => !b.feito).length
    return (
      <div className="dia-conteudo">
        {ehFeriado(d) && <p className="semana-molde">★ Ano Novo</p>}
        <p className="dia-sono"><BotaoSono blocos={blocos} dia={d} salvarSono={salvarSono} aplicarSonoERotina={aplicarSonoERotina} /></p>
        {fila.length === 0
          ? <p className="dia-vazio dia-livre">🌿 <b>Livre</b> — nada neste dia. Acrescenta aqui embaixo se quiser.</p>
          : (
            <ul className="dia-itens">
              {fila.map((b) => (
                <li key={b.id} data-feito={b.feito || undefined} data-categoria={categoriaDe(b.titulo, nomesDe(b)).chave} data-cliente={clienteDe(b.titulo, nomesDe(b))?.chave}>
                  <button
                    type="button"
                    className="dia-item-check"
                    data-sem-som
                    aria-pressed={b.feito}
                    aria-label={b.feito ? `Desfazer feito: ${b.titulo}` : `Marcar feito: ${b.titulo}`}
                    onClick={() => { tocar(b.feito ? 'abrir' : 'marcar'); void marcar(b.id, !b.feito) }}
                  >{b.feito ? '✓' : ''}</button>
                  <span className="dia-item-texto">
                    <button data-sem-som type="button" className="dia-item-titulo-linha dia-item-abrir" aria-expanded={blocoAberto === b.id}
                      aria-label={`${blocoAberto === b.id ? 'Fechar' : 'Abrir'} o que tem dentro de: ${b.titulo}`}
                      onClick={() => { tocar('abrir'); setBlocoAberto((a) => (a === b.id ? null : b.id)) }}>
                      <SeloCategoria titulo={b.titulo} nomes={nomesDe(b)} />
                      <b>{b.titulo}</b>
                      <ChevronDown aria-hidden size={16} style={{ transform: blocoAberto === b.id ? 'rotate(180deg)' : undefined }} />
                    </button>
                    <small className="dia-item-hora">
                      <HoraEditavel hora={b.hora} titulo={b.titulo} prefixo={b.hora ? 'Às ' : ''} onMudar={(h) => {
                        const antes = b.hora
                        void mudarHora(b.id, h).then((ok) => {
                          if (ok) mostrar(h ? `Horário novo ${h}: ${b.titulo}` : `Sem hora: ${b.titulo}`, () => void mudarHora(b.id, antes))
                        })
                      }} />
                      {itensDentro(b).length > 0 ? <span>· {itensDentro(b).filter((i) => i.feito).length}/{itensDentro(b).length} dentro</span> : null}
                      {observacaoDe(b) && blocoAberto !== b.id ? <span>· 📝 {observacaoDe(b)}</span> : null}
                    </small>
                  </span>
                  <button
                    type="button"
                    className="dia-item-remover"
                    data-sem-som
                    aria-label={`Remover ${b.titulo} de ${rotulo(d)}`}
                    onClick={() => void apagar(b)}
                  >×</button>
                  {blocoAberto === b.id && (
                    <span className="dia-item-editor">
                      <EditorDentro b={b} inserirSubtarefa={inserirSubtarefa} marcarSubtarefa={marcarSubtarefa} removerSubtarefa={removerSubtarefa} salvarObservacao={salvarObservacao} mostrar={mostrar} />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        {!compacto && fila.length > 0 && <p className="dia-resumo">{abertos === 0 ? 'Tudo feito ✓' : `${abertos} em aberto`}</p>}
        <form className="dia-captura" onSubmit={(e) => { e.preventDefault(); void capturar(d) }}>
          <input
            value={diaAberto === d ? novo : ''}
            onFocus={() => selecionar(d)}
            onChange={(e) => { selecionar(d); setNovo(e.target.value) }}
            maxLength={200}
            placeholder={`Acrescentar em ${d.slice(8)}/${d.slice(5, 7)}…`}
            aria-label={`Acrescentar em ${rotulo(d)}`}
          />
          <input
            type="time"
            className="dia-captura-hora"
            value={diaAberto === d ? novaHora : ''}
            onFocus={() => selecionar(d)}
            onChange={(e) => { selecionar(d); setNovaHora(e.target.value) }}
            aria-label={`Hora do item em ${rotulo(d)} (opcional)`}
          />
          <button type="submit" data-sem-som disabled={diaAberto !== d || !novo.trim() || gravando}>+</button>
        </form>
      </div>
    )
  }

  /** Vizinho do carrossel: prévia leve. Toca/arrasta pra trazer pro meio
   *  e aí sim editar — o dia do meio é o dia do Plano e do Resumo. */
  const previaDia = (d: string) => {
    const fila = doDia(d)
    return (
      <button type="button" className="semana-previa" data-sem-som onClick={() => { alvoCentroRef.current = d; selecionar(d) }} aria-label={`Abrir ${rotulo(d)}`}>
        {fila.length === 0
          ? <span className="dia-vazio dia-livre">🌿 <b>Livre</b> — nada neste dia.</span>
          : fila.slice(0, 4).map((b) => (
            <span key={b.id} className="semana-previa-item" data-feito={b.feito || undefined} data-categoria={categoriaDe(b.titulo, nomesDe(b)).chave} data-cliente={clienteDe(b.titulo, nomesDe(b))?.chave}>
              <small>{b.hora ? b.hora.slice(0, 5) : 'sem hora'}</small>
              <SeloCategoria titulo={b.titulo} nomes={nomesDe(b)} compacto />
              <b>{b.titulo}</b>
            </span>
          ))}
        {fila.length > 4 && <span className="semana-previa-mais">+{fila.length - 4} itens</span>}
      </button>
    )
  }

  return (
    <section className="planejamento" aria-label="Semana, mês e ano">
      <div className="planejamento-pilulas">
        <button type="button" className="pilula-hoje pilula-botao" data-sem-som onClick={voltarHoje}>HOJE · {hoje.slice(8)}/{hoje.slice(5, 7)}</button>
        {ehFeriado(diaSel) && <span className="pilula-feriado">★ {diaSel.slice(8)}/{diaSel.slice(5, 7)} FERIADO</span>}
      </div>
      <div className="planejamento-cabeca">
        <h2>{vista === 'semana' ? `Semana · ${rotulo(diaSel)}` : vista === 'mes' ? `${nomeMes[0].toUpperCase() + nomeMes.slice(1)} ${mesRef.slice(0, 4)}` : `Ano · ${anoRef}`}</h2>
        <span className="planejamento-mes-nav">
          <button data-sem-som onClick={() => (vista === 'semana' ? moverDia(-1) : vista === 'mes' ? trocarMes(-1) : trocarAno(-1))} aria-label={vista === 'semana' ? 'Dia anterior' : vista === 'mes' ? 'Mês anterior' : 'Ano anterior'}>‹</button>
          <button data-sem-som onClick={() => (vista === 'semana' ? moverDia(1) : vista === 'mes' ? trocarMes(1) : trocarAno(1))} aria-label={vista === 'semana' ? 'Próximo dia' : vista === 'mes' ? 'Próximo mês' : 'Próximo ano'}>›</button>
        </span>
        <div className="planejamento-troca" role="group" aria-label="Semana, mês ou ano">
          <button aria-pressed={vista === 'semana'} onClick={() => { centroInstantaneoRef.current = true; setVista('semana') }}>Semana</button>
          <button aria-pressed={vista === 'mes'} onClick={() => { setVista('mes'); setMesRef(diaSel.slice(0, 7)) }}>Mês</button>
          <button aria-pressed={vista === 'ano'} onClick={() => setVista('ano')}>Ano</button>
        </div>
      </div>
      {vista === 'semana' ? (
        <div
          className="semana-carrossel"
          ref={carrosselRef}
          role="group"
          aria-label="Dias, arrasta pro lado: o dia do meio é o dia do plano"
          onScroll={aoRolar}
          onPointerDown={() => { alvoCentroRef.current = null }}
          onWheel={() => { alvoCentroRef.current = null }}
        >
          {diasCarrossel.map((d) => (
            <article
              key={d}
              data-dia={d}
              className="semana-cartao"
              data-hoje={d === hoje || undefined}
              data-aberto={d === diaAberto || undefined}
              data-passado={d < hoje || undefined}
              aria-label={`${rotulo(d)}${d === hoje ? ', hoje' : ''}${d < hoje ? ', dia passado' : ''}`}
              aria-current={d === diaAberto ? 'date' : undefined}
            >
              <button type="button" className="semana-cartao-cabeca" data-sem-som onClick={() => { alvoCentroRef.current = d; selecionar(d) }} aria-pressed={d === diaAberto}>
                <small>{DIAS[diaDaSemana(d)]}</small>
                <strong>{Number(d.slice(8))}</strong>
                <span>{d === hoje ? 'hoje' : `${d.slice(8)}/${d.slice(5, 7)}`}</span>
              </button>
              {d === diaAberto ? conteudoDia(d, true) : previaDia(d)}
            </article>
          ))}
        </div>
      ) : vista === 'ano' ? (
        <AnoInteiro ano={anoRef} hoje={hoje} diaSel={diaSel} doDia={doDia} rotulo={rotulo} abrirMes={abrirMesDoAno} abrirDia={abrirDiaDoAno} />
      ) : (
        <>
          <div className="mes-grade" role="grid" aria-label="Dias do mês">
            {DIAS.map((d) => <span key={d} className="mes-dow">{d}</span>)}
            {Array.from({ length: primeiroDow }, (_, i) => <span key={`v${i}`} />)}
            {Array.from({ length: diasNoMes }, (_, i) => {
              const d = `${mesRef}-${String(i + 1).padStart(2, '0')}`
              const fila = doDia(d)
              return (
                <button
                  key={d}
                  type="button"
                  className="mes-celula"
                  data-sem-som
                  data-hoje={d === hoje || undefined}
                  data-aberto={d === diaAberto || undefined}
                  data-livre={fila.length === 0 || undefined}
                  onClick={() => selecionar(d)}
                  aria-pressed={d === diaAberto}
                  aria-label={`${rotulo(d)}${ehFeriado(d) ? ', Ano Novo' : ''}, ${fila.length} itens`}
                >
                  <strong>{i + 1}{ehFeriado(d) ? '★' : ''}</strong>
                  {fila.length > 0 ? (
                    <span className="mes-resumo" aria-hidden>
                      <span className="mes-categorias">
                        {[...new Map(fila.map((b) => {
                          const cliente = clienteDe(b.titulo, nomesDe(b))
                          const chave = cliente ? `cliente-${cliente.chave}` : categoriaDe(b.titulo, nomesDe(b)).chave
                          return [chave, b] as const
                        })).entries()].slice(0, 4).map(([chave, b]) => (
                          <SeloCategoria key={chave} titulo={b.titulo} nomes={nomesDe(b)} compacto />
                        ))}
                      </span>
                      <small>{fila.length} {fila.length === 1 ? 'item' : 'itens'}{fila.every((b) => b.feito) ? ' ✓' : ''}</small>
                    </span>
                  ) : (
                    <span className="mes-livre" aria-hidden>🌿 livre</span>
                  )}
                </button>
              )
            })}
          </div>
          <div className="mes-dia-aberto">
            <h3>{rotulo(diaAberto)}{diaAberto === hoje ? ' · hoje' : ''}</h3>
            {conteudoDia(diaAberto)}
          </div>
        </>
      )}
      {elemento}
    </section>
  )
}
