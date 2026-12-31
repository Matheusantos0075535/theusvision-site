import { ArrowRight, BedDouble, ChevronDown, BookOpen, Bookmark, CalendarClock, Check, Clapperboard, Dumbbell, HeartPulse, Home, MoreHorizontal, Sparkles, Target, Trash2, UtensilsCrossed, Wallet, X, Zap, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as EventoPonteiro } from 'react'
import { Link } from 'react-router-dom'
import { useDesfazer } from '../../components/ui/Desfazer'
import { EVENTO_EDUCATIVOS, educativosLigados } from '../../lib/preferencias'
import { rotaDestino } from '../../lib/rotaDestino'
import { tocar, tremer } from '../../lib/som'
import { supabase } from '../../lib/supabase'
import { diaDaSemana, hojeBrasiliaIso, somarDias } from '../../lib/tempo'
import { BOHA, ESTRELAR, HOSANA, MUSE } from '../carinhas'
import { IMG_CASA, IMG_CONTEUDO, IMG_FINANCAS, IMG_TREINO } from './temasImagens'
import './hoje.css'

export type ItemChecklist = { id: string; texto: string; feito: boolean }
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
  { chaves: ['cama', 'dormir'], icone: BedDouble, cor: '#3b4a8f' },
  { chaves: ['louça', 'panela', 'limpar', 'arrumar', 'organizar', 'casa', 'mesa'], icone: Sparkles, cor: '#7a4a9e', imagem: IMG_CASA },
  { chaves: ['treino', 'academia', 'musculação'], icone: Dumbbell, cor: '#b35c1e', imagem: IMG_TREINO },
  { chaves: ['estudo', 'g4', 'aula', 'ler', 'leitura'], icone: BookOpen, cor: '#2f6f8f' },
  { chaves: ['pagar', 'fatura', 'pix', 'dinheiro', 'boleto', 'aluguel'], icone: Wallet, cor: '#8f7a2f', imagem: IMG_FINANCAS },
  { chaves: ['café', 'almoço', 'jantar', 'comida', 'dieta', 'mercado', 'feira'], icone: UtensilsCrossed, cor: '#9e4a5a' },
  { chaves: ['post', 'reel', 'story', 'stories', 'gravar', 'gravação', 'vídeo', 'video', 'editar', 'arte'], icone: Clapperboard, cor: '#5a3d99', imagem: IMG_CONTEUDO },
  { chaves: ['psicóloga', 'psicologa', 'médico', 'medico', 'saúde', 'saude', 'dentista'], icone: HeartPulse, cor: '#2f8f6f' },
  { chaves: ['mãe', 'mae', 'família', 'familia'], icone: Home, cor: '#8f5a2f' },
]
// Sem assunto reconhecido NUNCA cai na cara do Muse (era o dinossauro
// repetido que o Matheus viu): tema genérico variado por título.
const TEMAS_GENERICOS: { chaves: string[]; icone: LucideIcon; cor: string; imagem?: string }[] = [
  { chaves: ['generico-alvo'], icone: Target, cor: '#8f3d5a' },
  { chaves: ['generico-raio'], icone: Zap, cor: '#b35c1e' },
  { chaves: ['generico-calendario'], icone: CalendarClock, cor: '#2f6f8f' },
  { chaves: ['generico-brilho'], icone: Sparkles, cor: '#5a3d99' },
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
/** Cada atualização do Hub vira um story de novidade com resuminho,
 *  expira em 24h. Nova atualização = nova entrada aqui no topo. */
const NOVIDADES: { id: string; titulo: string; resumo: string; publicadaEm: string }[] = [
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

/** Teste profissional de stories (pedido 29/12): exemplos de cada tipo,
 *  imagem do assunto + mini infográfico. Entendi = visto/oculto;
 *  guardar na biblioteca pelo bookmark. Expiram em 24h do lançamento. */
const TESTES_LANCADO = '2026-12-29T21:40:00-03:00'
const TESTES: Story[] = [
  { id: 'teste-boha', titulo: 'Boha: janeiro em 3 faixas', subtitulo: 'Exemplo · Campanha pronta pra aprovar. Foco nos 3 primeiros dias de cada semana.', tipo: 'acao', badge: '!', rotulo: 'Boha', rotuloCurto: 'Boha', carinha: BOHA, tema: 'treino', info: { forma: 'passos', itens: ['01–15/01 · R$ 69,99 + avaliação', '16–23/01 · R$ 49,99 recorrente', '24–31/01 · R$ 19,99 pra fechar o mês'] } },
  { id: 'teste-estrelar', titulo: 'Estrelar: confra no ar', subtitulo: 'Exemplo · Publicado 18:15 no Instagram e no Facebook, sem duplicar.', tipo: 'feito', badge: '✓', rotulo: 'Estrelar', rotuloCurto: 'Estrelar', carinha: ESTRELAR, tema: 'post', info: { forma: 'numero', grande: '18:15', legenda: 'horário de publicação · leitura de performance amanhã à tarde' } },
  { id: 'teste-hosana', titulo: 'Hosana: botox amanhã', subtitulo: 'Exemplo · Carrossel pronto, capa e assinatura no padrão dela.', tipo: 'aviso', badge: 'i', rotulo: 'Hosana', rotuloCurto: 'Hosana', carinha: HOSANA, tema: 'psicóloga', info: { forma: 'passos', itens: ['10h · publicar o carrossel', 'Legenda com naturalidade, sem promessa', 'Depois: facetas 02/01 · clareamento 05/01'] } },
  { id: 'teste-financas', titulo: 'Finanças: fatura caindo', subtitulo: 'Exemplo · Três meses de cartão, queda consistente.', tipo: 'aviso', badge: 'i', rotulo: 'Finanças', rotuloCurto: 'Finanças', carinha: MUSE, tema: 'pagar', info: { forma: 'barras', itens: [{ rotulo: 'Nov', valor: 'R$ 1.219', pct: 100 }, { rotulo: 'Dez', valor: 'R$ 1.003', pct: 82 }, { rotulo: 'Jan', valor: 'R$ 725', pct: 59 }] } },
  { id: 'teste-treino', titulo: 'Treino: semana em andamento', subtitulo: 'Exemplo · Constância vence motivação.', tipo: 'acao', badge: '!', rotulo: 'Treino', rotuloCurto: 'Treino', carinha: MUSE, tema: 'treino', info: { forma: 'barras', itens: [{ rotulo: 'Seg', valor: 'feito', pct: 100 }, { rotulo: 'Ter', valor: 'feito', pct: 100 }, { rotulo: 'Qua', valor: '6h', pct: 35 }] } },
  { id: 'teste-proxima', titulo: 'Próxima ação: lavar a louça', subtitulo: 'Exemplo · Pendente agora. Marca feito lá no plano.', tipo: 'acao', badge: '!', rotulo: 'Próxima', rotuloCurto: 'Exemplo ação', carinha: MUSE, tema: 'louça', info: { forma: 'comparacao', antes: 'Pendente', depois: 'Feito ✓', legenda: 'feito se marca no plano' } },
  { id: 'teste-novidade', titulo: 'Novidade: stories profissionais', subtitulo: 'Exemplo · Cada atualização vira um story com resuminho do que mudou.', tipo: 'aviso', badge: '★', rotulo: 'Novidade', rotuloCurto: 'Novidade', carinha: MUSE, tema: 'generico-brilho', info: { forma: 'passos', itens: ['Imagem do assunto, nunca repetida', 'Mini infográfico explicando', 'Entendi oculta · bookmark guarda'] } },
  { id: 'teste-feito', titulo: 'Feito: mais um dia resistido', subtitulo: 'Exemplo · Concluído. Pode desligar disso.', tipo: 'feito', badge: '✓', rotulo: 'DuoNoSmkg', rotuloCurto: 'Resisti ✓', carinha: MUSE, tema: 'generico-alvo', info: { forma: 'numero', grande: '+1 dia', legenda: 'sequência mantida · registrado no DuoNoSmkg' } },
  { id: 'teste-aviso', titulo: 'Aviso: Ano Novo 00:01', subtitulo: 'Exemplo · Estrelar confirmado no Instagram e Facebook. Nada no feed dia 31.', tipo: 'aviso', badge: 'i', rotulo: 'Aviso', rotuloCurto: 'Aviso', carinha: MUSE, tema: 'generico-calendario', info: { forma: 'comparacao', antes: '31/12 · silêncio', depois: '01/01 00:01 · no ar', legenda: 'agendado, sem duplicar' } },
]

/** Plano de notificações de story pra aprovar (29/12): exemplos com
 *  horário/gatilho de cada tipo. Entendi oculta, bookmark guarda. */
const PLANO_LANCADO = '2026-12-29T22:02:00-03:00'
const PLANO: Story[] = [
  { id: 'plano-bom-dia', titulo: 'Plano · Bom dia 6h', subtitulo: 'Exemplo · Seg–sex 6h: "Bom dia, mano. Treino, G4 e 3 clientes hoje."', tipo: 'aviso', badge: 'i', rotulo: 'Bom dia', rotuloCurto: 'Bom dia', carinha: MUSE, tema: 'generico-brilho', info: { forma: 'passos', itens: ['6h treino', '8h G4 Skills', '3 clientes da manhã no topo'] } },
  { id: 'plano-clientes', titulo: 'Plano · Clientes 6h21', subtitulo: 'Exemplo · 3 stories, um por cliente, ação real do dia.', tipo: 'acao', badge: '!', rotulo: 'Clientes', rotuloCurto: 'Clientes', carinha: BOHA, tema: 'treino', info: { forma: 'passos', itens: ['Boha: ação do dia', 'Estrelar: ação do dia', 'Hosana: ação do dia'] } },
  { id: 'plano-jantar', titulo: 'Plano · Jantar 19h', subtitulo: 'Exemplo · "Jantar e deixar a comida de amanhã pronta."', tipo: 'acao', badge: '!', rotulo: 'Jantar', rotuloCurto: 'Jantar', carinha: MUSE, tema: 'jantar', info: { forma: 'comparacao', antes: '19h jantar', depois: 'marmita pronta', legenda: 'amanhã sem correria' } },
  { id: 'plano-boa-noite', titulo: 'Plano · Boa noite 21h30', subtitulo: 'Exemplo · Fecha o dia: feitas, amanhã, desliga.', tipo: 'aviso', badge: 'i', rotulo: 'Boa noite', rotuloCurto: 'Boa noite', carinha: MUSE, tema: 'cama', info: { forma: 'numero', grande: '8/10', legenda: 'feitas hoje · telas fora 22h' } },
  { id: 'plano-duo', titulo: 'Plano · DuoNoSmkg 21h', subtitulo: 'Exemplo · Se não registrou: "Resistiu hoje? Registra lá."', tipo: 'acao', badge: '!', rotulo: 'DuoNoSmkg', rotuloCurto: 'Duo', carinha: MUSE, tema: 'generico-alvo', info: { forma: 'numero', grande: '+1 dia', legenda: 'sequência mantida' } },
  { id: 'plano-vencimento', titulo: 'Plano · Vencimento', subtitulo: 'Exemplo · Véspera: "Amanhã vence o aluguel, R$ 575 no Pix."', tipo: 'aviso', badge: 'i', rotulo: 'Finanças', rotuloCurto: 'Vencimento', carinha: MUSE, tema: 'pagar', info: { forma: 'numero', grande: 'R$ 575', legenda: 'aluguel · amanhã no Pix' } },
  { id: 'plano-resumo-semana', titulo: 'Plano · Resumo domingo', subtitulo: 'Exemplo · Domingo à noite: semana em infográfico.', tipo: 'aviso', badge: '★', rotulo: 'Semana', rotuloCurto: 'Semana', carinha: MUSE, tema: 'generico-calendario', info: { forma: 'barras', itens: [{ rotulo: 'Tarefas', valor: '82%', pct: 82 }, { rotulo: 'Treino', valor: '4/5', pct: 80 }, { rotulo: 'Clientes', valor: '3/3', pct: 100 }] } },
  { id: 'plano-saude', titulo: 'Plano · Compromisso', subtitulo: 'Exemplo · Véspera: "Amanhã 7h, Joelma na UBS Santa Tereza."', tipo: 'aviso', badge: 'i', rotulo: 'Saúde', rotuloCurto: 'Saúde', carinha: MUSE, tema: 'psicóloga', info: { forma: 'passos', itens: ['7h–8h sessão', 'Sair 6h30', 'Dormir cedo hoje'] } },
  { id: 'plano-rotina-manha', titulo: 'Plano · Rotina 5h45', subtitulo: 'Exemplo · "Acorda, mano. Banheiro, escova os dentes, lava a boca. Treino 6h."', tipo: 'acao', badge: '!', rotulo: 'Rotina', rotuloCurto: 'Rotina', carinha: MUSE, tema: 'cama', info: { forma: 'passos', itens: ['5h45 banheiro + dentes', '6h treino', '7h café · 8h G4'] } },
  { id: 'plano-rotina-noite', titulo: 'Plano · Rotina noite', subtitulo: 'Exemplo · Louça, comida de amanhã, jantar, telas fora, dormir.', tipo: 'aviso', badge: 'i', rotulo: 'Rotina', rotuloCurto: 'Noite', carinha: MUSE, tema: 'louça', info: { forma: 'passos', itens: ['18h30 louça', '19h comida de amanhã · 20h jantar', '22h telas fora · 22h30 dormir'] } },
]
/** Stories educativos frequentes (29/12): marketing do próprio sistema
 *  se vendendo pra ele — porquê, como funciona, incentivo a usar.
 *  Rotativos: 3 por dia, mudando a cada dia, até ele desligar na
 *  engrenagem. Viu = oculto naquele dia; amanhã volta outro trio. */
const EDUCATIVOS: Omit<Story, 'id'>[] = [
  { titulo: 'Boha: semana A e semana B', subtitulo: 'Semana A: Boha manhã seg/qua/sex, tarde ter/qui. Semana B inverte. Hosana + Aline sempre no bloco oposto.', tipo: 'aviso', badge: '★', rotulo: 'Semana A/B', rotuloCurto: 'Semana A/B', carinha: BOHA, tema: 'treino', info: { forma: 'passos', itens: ['A · manhã 8h–14h seg/qua/sex · tarde 15h–21h ter/qui', 'B · inverte: tarde seg/qua/sex · manhã ter/qui', 'Quarta gravação Aline · sábado livre · domingo planejar'] } },
  { titulo: 'Por que o Hub existe', subtitulo: 'Tua cabeça não é depósito. O Hub guarda, tu executa.', tipo: 'aviso', badge: '★', rotulo: 'Porquê', rotuloCurto: 'Porquê', carinha: MUSE, tema: 'generico-brilho', info: { forma: 'comparacao', antes: 'Tudo na cabeça', depois: 'Tudo no Hub', legenda: 'cabeça livre pra criar e vender' } },
  { titulo: 'Caixa de captura: despeja aqui', subtitulo: 'Lembrou de algo? Joga no flutuante. Eu tria e encaixo no dia.', tipo: 'aviso', badge: 'i', rotulo: 'Captura', rotuloCurto: 'Captura', carinha: MUSE, tema: 'generico-raio', info: { forma: 'passos', itens: ['Tu despeja no flutuante', 'Eu encaixo no dia certo', 'Story confirma com horário'] } },
  { titulo: 'Próxima ação, sempre uma', subtitulo: 'Sem escolher entre 20 coisas: o topo da linha diz a próxima.', tipo: 'aviso', badge: 'i', rotulo: 'Foco', rotuloCurto: 'Foco', carinha: MUSE, tema: 'generico-alvo', info: { forma: 'numero', grande: '1', legenda: 'ação por vez · o resto espera no plano' } },
  { titulo: 'Clientes sem te perder', subtitulo: 'Boha, Estrelar e Hosana: 3 stories de manhã, ação real do dia.', tipo: 'aviso', badge: 'i', rotulo: 'Clientes', rotuloCurto: 'Clientes', carinha: BOHA, tema: 'treino', info: { forma: 'passos', itens: ['6h21 os 3 clientes no topo', 'Escopo e calendário por cliente', 'Nada cai no esquecimento'] } },
  { titulo: 'Finanças sem labuta', subtitulo: 'Tu fala o gasto, eu lanço e categorizo. Pix ou crédito, sem planilha.', tipo: 'aviso', badge: 'i', rotulo: 'Finanças', rotuloCurto: 'Dinheiro', carinha: MUSE, tema: 'pagar', info: { forma: 'comparacao', antes: 'Extrato confuso', depois: 'Entendimento claro', legenda: '3 meses lidos, padrões na tela' } },
  { titulo: 'Rotina que te carrega', subtitulo: 'Treino, G4, jantar, telas fora: o dia já vem montado.', tipo: 'aviso', badge: 'i', rotulo: 'Rotina', rotuloCurto: 'Rotina', carinha: MUSE, tema: 'cama', info: { forma: 'passos', itens: ['6h treino · 8h G4', 'Trabalho até 18h', '22h telas fora · 22h30 cama'] } },
  { titulo: 'DuoNoSmkg: um dia de cada vez', subtitulo: 'Registra o resistido e vê a sequência crescer. Sem culpa, com constância.', tipo: 'aviso', badge: '★', rotulo: 'DuoNoSmkg', rotuloCurto: 'Duo', carinha: MUSE, tema: 'generico-alvo', info: { forma: 'numero', grande: '+1 dia', legenda: 'cada registro é prova pra ti mesmo' } },
  { titulo: 'Story visto some, guardado fica', subtitulo: 'Entendi oculta igual Instagram. Bookmark guarda na biblioteca.', tipo: 'aviso', badge: 'i', rotulo: 'Como funciona', rotuloCurto: 'Stories', carinha: MUSE, tema: 'post', info: { forma: 'passos', itens: ['Viu → fica oculto', 'Guardou → biblioteca', '24h → expira sozinho'] } },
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
  const carregar = useCallback(async () => {
    setAtualizando(true)
    const ini = `${hoje.slice(0, 8)}01`
    const [b, e] = await Promise.all([
      supabase.from('dia_blocos').select('id, titulo, hora, dia, ordem, feito, cor, etiquetas, checklist, criado_em').or(`dia.is.null,and(dia.gte.${somarDias(ini, -7)},dia.lte.${somarDias(ini, 62)})`).order('dia').order('ordem'),
      supabase.from('dia_etiquetas').select('id, nome'),
    ])
    if (b.error) {
      setErro(true)
      setBlocos((atual) => atual ?? [])
    } else {
      setErro(false)
      setBlocos((b.data as Bloco[]).map((x) => ({ ...x, etiquetas: x.etiquetas ?? [], checklist: Array.isArray(x.checklist) ? x.checklist : [] })))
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
  const mover = useCallback(async (id: string, dia: string): Promise<boolean> => {
    setBlocos((bs) => bs?.map((b) => (b.id === id ? { ...b, dia } : b)) ?? bs)
    const r = await supabase.from('dia_blocos').update({ dia }).eq('id', id)
    if (r.error) { tocar('erro'); void carregar(); return false }
    return true
  }, [carregar])
  /** Captura simples num dia (semana/mês): bloco novo naquele dia. */
  const adicionar = useCallback(async (titulo: string, dia: string): Promise<string | null> => {
    const id = crypto.randomUUID()
    const r = await supabase.from('dia_blocos').insert({ id, titulo, dia, ordem: 999 })
    if (r.error) { tocar('erro'); return null }
    setBlocos((bs) => [...(bs ?? []), { id, titulo, hora: null, dia, ordem: 999, feito: false, cor: 'roxo', etiquetas: [] }])
    return id
  }, [])
  /** Subtarefa do checklist dentro do bloco de trabalho. */
  const marcarSubtarefa = useCallback(async (blocoId: string, itemId: string, feito: boolean): Promise<boolean> => {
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
  return { hoje, blocos, etiquetas, erro, atualizando, ultimaAtualizacao, recarregar: carregar, marcar, marcarSubtarefa, mover, adicionar, remover }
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
  useEffect(() => {
    const mudou = (e: Event) => setEducativos(Boolean((e as CustomEvent).detail))
    window.addEventListener(EVENTO_EDUCATIVOS, mudou)
    return () => window.removeEventListener(EVENTO_EDUCATIVOS, mudou)
  }, [])
  const marcarVisto = useCallback((id: string) => {
    setVistos((v) => {
      if (v[id]) return v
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
      subtitulo: tipo === 'feito' ? 'Feito ✓' : b.cor === 'laranja' && !b.hora ? `Colocado no teu dia${horaPostado(b) ? ` · jogado às ${horaPostado(b)}` : ''}` : b.hora ? `Às ${b.hora.slice(0, 5)}` : 'Hoje',
      tipo,
      badge: badgeDe(tipo),
      rotulo,
      hora: b.hora?.slice(0, 5) ?? (b.cor === 'laranja' ? horaPostado(b) ?? undefined : undefined),
      carinha: carinhaDe(nomesEt(b), b.titulo),
      tema: temaDe(nomesEt(b), b.titulo)?.chaves[0],
      bloco: b,
    })
    const doDia = blocos.filter((b) => b.dia === hoje && naoExpirou(b) && (b.hora || b.etiquetas.length || b.cor === 'laranja'))
      .sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99') || a.ordem - b.ordem)
    // Próxima ação: primeira pendente do plano de hoje, mesmo sem
    // hora/etiqueta e mesmo se antiga — pendente não expira. Azul não é ação.
    const proximaBloco = blocos
      .filter((b) => b.dia === hoje && !b.feito && b.cor !== 'azul')
      .sort((a, b) => (a.hora ?? '99:99').localeCompare(b.hora ?? '99:99') || a.ordem - b.ordem)[0]
    const proxima: Story[] = proximaBloco ? [{
      ...deBloco(proximaBloco, 'acao', 'próxima'),
      id: `proxima-${proximaBloco.id}`,
      subtitulo: `Pendente${proximaBloco.hora ? ` · às ${proximaBloco.hora.slice(0, 5)}` : ''} — marca feito lá no plano`,
      proxima: true,
      grupo: 0,
    }] : []
    // Teto de 3 ações: excedente vira resumo +N (também TUA AÇÃO).
    const acoesBlocos = doDia.filter((b) => tipoDe(b) === 'acao' && b.id !== proximaBloco?.id)
    const acoes: Story[] = acoesBlocos.slice(0, 3).map((b) => ({ ...deBloco(b, 'acao', nomeEt(b) ?? b.hora?.slice(0, 5) ?? 'hoje'), grupo: 1 }))
    if (acoesBlocos.length > 3) {
      const agrupados = acoesBlocos.slice(3)
      acoes.push({
        ...deBloco(agrupados[0], 'acao', `+${agrupados.length}`),
        id: `agrupados-${agrupados[0].id}`,
        titulo: `Mais ${agrupados.length} pra hoje`,
        subtitulo: 'Hoje',
        rotuloCurto: `+${agrupados.length}`,
        agrupados,
        grupo: 1,
      })
    }
    // Confirmação verde suave: o que o Muse colocou num dia futuro (até
    // 7 dias). Teto de 3, excedente agrupa num +N, sem lotar a linha.
    const limite = somarDias(hoje, 7)
    const confirmBlocos = blocos
      .filter((b) => b.dia && b.dia > hoje && b.dia <= limite && b.cor === 'laranja' && !b.feito && naoExpirou(b))
      .sort((a, b) => a.dia!.localeCompare(b.dia!) || a.ordem - b.ordem)
    const deConfirmacao = (b: Bloco): Story => ({
      ...deBloco(b, 'feito', `${b.dia!.slice(8)}/${b.dia!.slice(5, 7)}`),
      subtitulo: `Colocado no teu dia · ${DIAS[diaDaSemana(b.dia!)]} ${b.dia!.slice(8)}/${b.dia!.slice(5, 7)}${b.hora ? ` às ${b.hora.slice(0, 5)}` : ''}${horaPostado(b) ? ` · jogado às ${horaPostado(b)}` : ''}`,
      hora: horaPostado(b) ?? `${b.dia!.slice(8)}/${b.dia!.slice(5, 7)}`,
      confirmacao: true,
      grupo: 2,
    })
    const confirmacoes: Story[] = confirmBlocos.slice(0, 3).map(deConfirmacao)
    if (confirmBlocos.length > 3) {
      const agrupados = confirmBlocos.slice(3)
      confirmacoes.push({
        ...deConfirmacao(agrupados[0]),
        id: `confirmacoes-${agrupados[0].id}`,
        titulo: `Mais ${agrupados.length} colocados no teu dia`,
        subtitulo: 'Colocado no teu dia',
        rotuloCurto: `+${agrupados.length}`,
        agrupados,
      })
    }
    // Resto (feito/aviso de hoje): teto de 3 + resumo +N, sem lotar.
    const restoBlocos = doDia.filter((b) => tipoDe(b) !== 'acao')
    const resto: Story[] = restoBlocos.slice(0, 3).map((b) => ({ ...deBloco(b, tipoDe(b), nomeEt(b) ?? b.hora?.slice(0, 5) ?? 'hoje'), grupo: 3 }))
    if (restoBlocos.length > 3) {
      const agrupados = restoBlocos.slice(3)
      resto.push({
        ...deBloco(agrupados[0], tipoDe(agrupados[0]), `+${agrupados.length}`),
        id: `resto-${agrupados[0].id}`,
        titulo: `Mais ${agrupados.length} de hoje`,
        subtitulo: 'Hoje',
        rotuloCurto: `+${agrupados.length}`,
        agrupados,
        grupo: 3,
      })
    }
    // ★ Ano Novo: entra quando cai nesta semana (seg–dom) e não passou.
    const segunda = somarDias(hoje, -((diaDaSemana(hoje) + 6) % 7))
    const feriado = Array.from({ length: 7 }, (_, i) => somarDias(segunda, i))
      .find((d) => ehFeriado(d) && d >= hoje)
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
    if (educativos) {
      const diaNumero = Math.floor(Date.parse(`${hoje}T12:00:00Z`) / 86400_000)
      for (let i = 0; i < 3; i++) {
        const e = EDUCATIVOS[(diaNumero * 3 + i) % EDUCATIVOS.length]
        educativosStories.push({ ...e, id: `educativo-${hoje}-${(diaNumero * 3 + i) % EDUCATIVOS.length}`, grupo: 5 })
      }
    }
    const testes: Story[] = [
      ...(dentro24(PLANO_LANCADO) ? PLANO.map((t) => ({ ...t, grupo: 6 })) : []),
      ...(dentro24(TESTES_LANCADO) ? TESTES.map((t) => ({ ...t, grupo: 6 })) : []),
    ]
    return [...proxima, ...acoes, ...confirmacoes, ...resto, ...feriados, ...novidades, ...educativosStories, ...testes]
  }, [blocos, hoje, nomeEt, nomesEt, educativos])
  const ehVisto = useCallback(
    (st: Story) => vistoValido(vistos[st.id]),
    [vistos],
  )
  const storiesOrdenados = useMemo(
    // Próxima sempre primeiro e nunca "vista"; visto válido vai pro fim;
    // no meio, grupo manda: ações → confirmações → resto → novidade…
    () => [...stories].sort((a, b) =>
      Number(ehVisto(a)) - Number(ehVisto(b))
      || (a.grupo ?? 3) - (b.grupo ?? 3)),
    [stories, ehVisto],
  )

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
  const etiquetaAtual = !atual ? '' : atual.proxima ? 'PRÓXIMA AÇÃO' : atual.confirmacao ? 'COLOCADO ✓' : atual.tipo === 'acao' ? 'TUA AÇÃO' : atual.tipo === 'feito' ? 'FEITO ✓' : 'SÓ PRA SABER'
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
            <small>{s.rotuloCurto ?? (s.proxima ? 'Próxima ação' : s.confirmacao ? 'Colocado' : s.tipo === 'acao' ? 'Tua ação' : s.tipo === 'feito' ? 'Feito ✓' : 'Aviso')}</small>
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
            <div className="flashcard-menu" role="menu" aria-label="Incluir num dia">
              <span className="flashcard-menu-titulo">Incluir num dia</span>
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
                  aria-label="Incluir num dia"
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
export type Subtarefa = { chave: string; texto: string; feito: boolean; hora?: string | null; alternar: () => void }

function ItemPlano({ b, etiquetas, marcar, mover, mostrar, subtarefas, blocoTrabalho }: {
  b: Bloco
  etiquetas: Etiqueta[]
  marcar: (id: string, f: boolean) => Promise<boolean>
  mover: (id: string, dia: string) => Promise<boolean>
  mostrar: (texto: string, desfazer: () => void) => void
  subtarefas?: Subtarefa[]
  blocoTrabalho?: { numero: number; periodo: string; duracao: string; faixa: string }
}) {
  const [aberto, setAberto] = useState(true)
  const [dx, setDx] = useState(0)
  const inicio = useRef<{ x: number; y: number; ativo: boolean; arrastou: boolean; pointerId: number; dx: number }>({ x: 0, y: 0, ativo: false, arrastou: false, pointerId: -1, dx: 0 })
  const LIMIAR = 84
  const nomes = b.etiquetas.map((id) => etiquetas.find((e) => e.id === id)?.nome).filter(Boolean) as string[]

  const alternar = async () => {
    tocar(b.feito ? 'desmarcar' : 'marcar'); tremer(b.feito ? 8 : 14)
    if (await marcar(b.id, !b.feito)) {
      mostrar(b.feito ? `Reaberto: ${b.titulo}` : `Feito: ${b.titulo}`, () => void marcar(b.id, b.feito))
    }
  }
  const adiar = async () => {
    const amanha = somarDias(hojeBrasiliaIso(), 1)
    tocar('desmarcar'); tremer([10, 30, 10])
    if (await mover(b.id, amanha)) {
      mostrar(`Pra amanhã: ${b.titulo}`, () => void mover(b.id, b.dia ?? hojeBrasiliaIso()))
    }
  }
  function down(e: EventoPonteiro<HTMLLIElement>) {
    if (inicio.current.ativo) return
    inicio.current = { x: e.clientX, y: e.clientY, ativo: true, arrastou: false, pointerId: e.pointerId, dx: 0 }
    // Captura o ponteiro: arrastar pra fora do cartão não perde o gesto.
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* navegador sem captura */ }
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
    if (Math.abs(x) > 18) inicio.current.arrastou = true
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
      <span className="plano-fundo plano-fundo-adiar" style={{ opacity: dx < 0 && !b.feito ? Math.min(1, -dx / LIMIAR) : 0 }} aria-hidden>Adiar pra amanhã</span>
      <div
        className={b.feito ? 'plano-item feito' : 'plano-item'}
        style={{ transform: `translateX(${dx}px)`, transition: dx === 0 ? 'transform 240ms ease' : 'none' }}
      >
        <span className="plano-hora">
          <i className="led" data-verde={b.feito || undefined} aria-hidden />
          <small>{b.hora ? b.hora.slice(0, 5) : '—'}</small>
        </span>
        <span className="plano-corpo">
          {blocoTrabalho && (
            <span className="plano-bloco-topo">
              <b>Bloco {blocoTrabalho.numero} de trabalho</b>
              <small>{blocoTrabalho.periodo} · {blocoTrabalho.faixa} · {blocoTrabalho.duracao}</small>
            </span>
          )}
          <Link to={rotaDestino(b.titulo, nomes)} className="plano-texto">
            <b>{b.titulo}</b>
            <small>{nomes.length ? nomes.join(' · ') : b.feito ? 'Feito ✓' : b.hora ? `Às ${b.hora.slice(0, 5)}` : 'Sem hora marcada'}</small>
          </Link>
          {(blocoTrabalho || (subtarefas && subtarefas.length > 0)) && (
            <>
              <button data-sem-som type="button" className="plano-sub-toggle" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
                <ChevronDown aria-hidden size={18} style={{ transform: aberto ? 'rotate(180deg)' : undefined }} />
                {(subtarefas ?? []).filter((x) => x.feito).length}/{(subtarefas ?? []).length} dentro do bloco
              </button>
              {aberto && (
                <ul className="plano-subs">
                  {(subtarefas ?? []).map((sub) => (
                    <li key={sub.chave}>
                      <button data-sem-som type="button" className="plano-sub" data-feito={sub.feito || undefined} aria-pressed={sub.feito} onClick={sub.alternar}>
                        <span className="plano-sub-caixa" aria-hidden>{sub.feito ? <Check size={15} /> : null}</span>
                        <span className="plano-sub-texto">{sub.texto}</span>
                        {sub.hora && <small>{sub.hora.slice(0, 5)}</small>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {aberto && (subtarefas ?? []).length === 0 && (
                <p className="plano-sub-vazio">Nada de cliente dentro ainda — foco livre do bloco. Tarefa de cliente mora aqui dentro, nunca como card solto.</p>
              )}
            </>
          )}
          <span className="plano-chips">
            <button data-sem-som className="plano-chip" data-feito={b.feito || undefined} onClick={() => void alternar()} aria-label={b.feito ? `Reabrir ${b.titulo}` : `Marcar feito: ${b.titulo}`} aria-pressed={b.feito}>
              {b.feito ? 'Feito ✓' : 'Feito'}
            </button>
            {!b.feito && (
              <button data-sem-som className="plano-chip plano-chip-adiar" onClick={() => void adiar()} aria-label={`Adiar pra amanhã: ${b.titulo}`}>
                Adiar
              </button>
            )}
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
  !!b.hora && /(boha|hosana \+ estrelar|clientes|trabalho)/i.test(b.titulo)
export const ehTarefaCliente = (b: Bloco) =>
  !ehBlocoTrabalho(b) && /(boha|estrelar|aline|hosana)/i.test(b.titulo)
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

export function PlanoDoDia({ blocos, etiquetas, hoje, marcar, marcarSubtarefa, mover }: {
  blocos: Bloco[]
  etiquetas: Etiqueta[]
  hoje: string
  marcar: (id: string, f: boolean) => Promise<boolean>
  marcarSubtarefa: (blocoId: string, itemId: string, f: boolean) => Promise<boolean>
  mover: (id: string, dia: string) => Promise<boolean>
}) {
  const { mostrar, elemento } = useDesfazer()
  const fila = blocos.filter((b) => b.dia === hoje).slice()
    .sort((a, b) => (a.hora ?? '99:99').localeCompare(b.hora ?? '99:99') || a.ordem - b.ordem)
  const trabalhos = fila.filter(ehBlocoTrabalho)
  const subsPorBloco = new Map<string, Subtarefa[]>()
  const absorvidas = new Set<string>()
  for (const t of trabalhos) {
    const [ini, fim] = janelaDe(t, fila)
    const subs: Subtarefa[] = (t.checklist ?? []).map((i) => ({
      chave: `check-${i.id}`, texto: i.texto, feito: i.feito,
      alternar: () => { tocar(i.feito ? 'desmarcar' : 'marcar'); tremer(10); void marcarSubtarefa(t.id, i.id, !i.feito) },
    }))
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
          chave: `bloco-${c.id}`, texto: c.titulo, feito: c.feito, hora: c.hora,
          alternar: () => { tocar(c.feito ? 'desmarcar' : 'marcar'); tremer(10); void marcar(c.id, !c.feito) },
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
    <section className="plano-dia" aria-label="Plano do dia">
      <h2>Plano do dia</h2>
      {visiveis.length === 0 && orfas.length === 0 ? (
        <p className="plano-vazio">Dia livre.</p>
      ) : (
        <ul>
          {visiveis.map((b) => (
            <ItemPlano key={b.id} b={b} etiquetas={etiquetas} marcar={marcar} mover={mover} mostrar={mostrar} subtarefas={subsPorBloco.get(b.id)} blocoTrabalho={infoBloco(b)} />
          ))}
          {orfas.length > 0 && (
            <li className="plano-swipe"><div className="plano-item">
              <span className="plano-hora"><i className="led" aria-hidden /><small>{orfas[0].hora ? orfas[0].hora.slice(0, 5) : '—'}</small></span>
              <span className="plano-corpo">
                <span className="plano-bloco-topo"><b>Bloco 1 de trabalho</b><small>{orfas.length} tarefa{orfas.length > 1 ? 's' : ''} de cliente dentro</small></span>
                <ul className="plano-subs">
                  {orfas.map((c) => (
                    <li key={c.id}>
                      <button data-sem-som type="button" className="plano-sub" data-feito={c.feito || undefined} aria-pressed={c.feito} onClick={() => { tocar(c.feito ? 'desmarcar' : 'marcar'); tremer(10); void marcar(c.id, !c.feito) }}>
                        <span className="plano-sub-caixa" aria-hidden>{c.feito ? <Check size={15} /> : null}</span>
                        <span className="plano-sub-texto">{c.titulo}</span>
                        {c.hora && <small>{c.hora.slice(0, 5)}</small>}
                      </button>
                    </li>
                  ))}
                </ul>
              </span>
            </div></li>
          )}
        </ul>
      )}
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
      <span className="next-icone" aria-hidden><CalendarClock /></span>
      <span className="next-txt">
        <span className="next-when">Próxima ação{bloco.hora ? ` · ${bloco.hora.slice(0, 5)}` : ''}</span>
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
  const total = blocosHoje.length
  const feitos = blocosHoje.filter((b) => b.feito).length
  const pct = total ? Math.round((feitos / total) * 100) : 0
  const texto = total === 0
    ? 'Dia livre — nada na fila.'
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
type TipoBloco = 'sono' | 'livre' | 'treino' | 'g4' | 'boha' | 'clientes' | 'casa' | 'descanso' | 'outro'
const ROTULO_TIPO: Record<TipoBloco, string> = {
  sono: 'Sono', livre: 'Livre', treino: 'Treino', g4: 'G4', boha: 'Boha', clientes: 'Clientes',
  casa: 'Casa', descanso: 'Descanso', outro: 'Outro',
}
function tipoDoBloco(titulo: string): TipoBloco {
  const t = titulo.toLowerCase()
  if (/treino|academia/.test(t)) return 'treino'
  if (/g4|estud/.test(t)) return 'g4'
  if (/boha/.test(t)) return 'boha'
  if (/hosana|estrelar|aline|cliente|trabalho|grava/.test(t)) return 'clientes'
  if (/dormir|sono/.test(t)) return 'sono'
  if (/descanso|telas fora|livre|folga/.test(t)) return 'livre'
  if (/café|cafe|almoço|almoco|jantar|comida|louça|louca|casa|deslocamento|banho/.test(t)) return 'casa'
  return 'outro'
}
const minutosDe = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5))
/** Duração: faixa explícita no título ("8h–14h") vence; senão até o próximo bloco. */
function fimDoBloco(b: Bloco, proximo: Bloco | undefined): number {
  const faixa = b.titulo.match(/(\d{1,2})h(?:(\d{2}))?\s*[–-]\s*(\d{1,2})h(?:(\d{2}))?/)
  if (faixa) return Number(faixa[3]) * 60 + Number(faixa[4] ?? 0)
  const ini = minutosDe(b.hora!)
  if (proximo?.hora) return Math.max(ini + 20, minutosDe(proximo.hora))
  return ini + 30
}
const fmtHora = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

export function LinhaDoDia({ blocosHoje }: { blocosHoje: Bloco[] }) {
  const INI = 0, FIM = 1440 // 24h: sono e livre também aparecem
  // Cartão 24h mostra bloco, não tarefa de cliente: ela vive dentro do bloco.
  const comHora = blocosHoje.filter((b) => b.hora && !ehTarefaCliente(b)).slice()
    .sort((a, b) => a.hora!.localeCompare(b.hora!) || a.ordem - b.ordem)
  const semHora = blocosHoje.length - comHora.length
  const [sel, setSel] = useState<string | null>(null)
  type Seg = { chave: string; titulo: string; ini: number; fim: number; tipo: TipoBloco; feito: boolean }
  const reais: Seg[] = comHora.map((b, i) => {
    const ini = Math.max(INI, minutosDe(b.hora!))
    let fim = Math.min(FIM, Math.max(ini + 15, fimDoBloco(b, comHora[i + 1])))
    const tipo = tipoDoBloco(b.titulo)
    if (tipo === 'sono') fim = FIM // dormir fecha o dia
    return { chave: b.id, titulo: b.titulo, ini, fim, tipo, feito: b.feito }
  }).filter((x) => x.ini < FIM)
  // Preenche os buracos: antes do primeiro bloco é sono, entre blocos é
  // livre, depois do último é livre até meia-noite. 24h sem buraco.
  const segmentos: Seg[] = []
  let cursor = INI
  for (const seg of reais) {
    if (seg.ini > cursor) {
      const tipo: TipoBloco = cursor === INI ? 'sono' : 'livre'
      segmentos.push({ chave: `gap-${cursor}`, titulo: tipo === 'sono' ? 'Sono' : 'Tempo livre', ini: cursor, fim: seg.ini, tipo, feito: false })
    }
    segmentos.push(seg)
    cursor = Math.max(cursor, seg.fim)
  }
  if (cursor < FIM) segmentos.push({ chave: `gap-${cursor}`, titulo: 'Tempo livre', ini: cursor, fim: FIM, tipo: 'livre', feito: false })
  const atual = segmentos.find((x) => x.chave === sel)
    ?? segmentos.find((x) => !x.feito && x.tipo !== 'sono' && x.tipo !== 'livre') ?? segmentos[0]
  const agora = new Date()
  const minAgora = agora.getHours() * 60 + agora.getMinutes()
  const pct = (min: number) => ((min - INI) / (FIM - INI)) * 100
  const tiposPresentes = [...new Set(segmentos.map((x) => x.tipo))]
  // Óbvio: quanto tempo de trabalho de manhã e de tarde.
  const trabalho = segmentos.filter((x) => x.tipo === 'boha' || x.tipo === 'clientes')
  const minManha = trabalho.reduce((acc, x) => acc + Math.max(0, Math.min(x.fim, 720) - x.ini), 0)
  const minTarde = trabalho.reduce((acc, x) => acc + Math.max(0, x.fim - Math.max(x.ini, 720)), 0)
  const fmtDur = (min: number) => min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}` : `${min}min`
  const faixaTrabalho = (antes: boolean) => {
    const partes = trabalho
      .map((x) => ({ ini: antes ? x.ini : Math.max(x.ini, 720), fim: antes ? Math.min(x.fim, 720) : x.fim }))
      .filter((x) => x.fim > x.ini)
    return partes.length ? partes.map((x) => `${fmtHora(x.ini)}–${fmtHora(x.fim)}`).join(' · ') : 'sem bloco'
  }
  return (
    <div className="linha-dia">
      <div className="linha-dia-topo">
        <p className="linha-dia-titulo">Seu dia em 24h</p>
        <span className="linha-dia-faixa">0h — 24h</span>
      </div>
      <div className="linha-dia-trabalho" aria-label={`Trabalho de manhã ${fmtDur(minManha)}, de tarde ${fmtDur(minTarde)}`}>
        <span><small>Trabalho · manhã</small><b>{fmtDur(minManha)}</b><small>{faixaTrabalho(true)}</small></span>
        <span><small>Trabalho · tarde</small><b>{fmtDur(minTarde)}</b><small>{faixaTrabalho(false)}</small></span>
      </div>
      <div className="linha-dia-blocos" role="group" aria-label="Blocos do dia em 24 horas">
        {segmentos.map(({ chave, titulo, ini, fim, tipo, feito }) => {
          const largura = pct(fim) - pct(ini)
          const dur = fim - ini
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
              aria-label={`${fmtHora(ini)} às ${fmtHora(fim)} ${titulo}${feito ? ', feito' : ''}`}
              aria-pressed={atual?.chave === chave}
            >
              {largura > 7 && <span className="linha-dia-bloco-nome">{ROTULO_TIPO[tipo]}{(tipo === 'boha' || tipo === 'clientes') && dur >= 60 ? ` ${fmtDur(dur)}` : dur >= 120 ? ` · ${Math.round(dur / 60)}h` : ''}</span>}
              {feito && largura > 6 && <span className="linha-dia-bloco-check" aria-hidden>✓</span>}
            </button>
          )
        })}
        <span className="linha-dia-agora" style={{ left: `${pct(minAgora)}%` }} aria-hidden><i /></span>
      </div>
      <div className="linha-dia-escala" aria-hidden><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>24h</span></div>
      {tiposPresentes.length > 1 && (
        <div className="linha-dia-legenda" aria-hidden>
          {tiposPresentes.map((t) => <span key={t}><i data-tipo={t} />{ROTULO_TIPO[t]}</span>)}
        </div>
      )}
      <p className="linha-dia-detalhe" role="status">
        {atual
          ? `${fmtHora(atual.ini)}–${fmtHora(atual.fim)} · ${atual.titulo}${atual.feito ? ' — feito ✓' : ''}`
          : 'Sem blocos com hora hoje.'}
        {semHora > 0 ? ` (+${semHora} sem hora)` : ''}
      </p>
    </div>
  )
}

export function SemanaMes({ blocos, hoje, adicionar, remover }: {
  blocos: Bloco[]
  hoje: string
  adicionar: (titulo: string, dia: string) => Promise<string | null>
  remover: (id: string) => Promise<boolean>
}) {
  const [vista, setVista] = useState<'semana' | 'mes'>('semana')
  const [diaAberto, setDiaAberto] = useState(hoje)
  const [mesRef, setMesRef] = useState(hoje.slice(0, 7))
  const [mesInteiro, setMesInteiro] = useState(false)
  const [novo, setNovo] = useState('')
  const [gravando, setGravando] = useState(false)
  const { mostrar, elemento } = useDesfazer()
  const doDia = (d: string) => blocos.filter((b) => b.dia === d).sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99') || a.ordem - b.ordem)
  const segunda = somarDias(hoje, -((diaDaSemana(hoje) + 6) % 7))
  const semana = Array.from({ length: 7 }, (_, i) => somarDias(segunda, i))
  const diasNoMes = new Date(Number(mesRef.slice(0, 4)), Number(mesRef.slice(5, 7)), 0).getDate()
  const primeiroDow = diaDaSemana(`${mesRef}-01`)
  const nomeMes = nomeMesDe(mesRef)
  const trocarMes = (n: number) => {
    const d = new Date(Date.UTC(Number(mesRef.slice(0, 4)), Number(mesRef.slice(5, 7)) - 1 + n, 1))
    const novoMes = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
    setMesRef(novoMes)
    setMesInteiro(true)
    setDiaAberto(novoMes === hoje.slice(0, 7) ? hoje : `${novoMes}-01`)
  }
  // Mês colapsado (mês atual): só 2 semanas — a de hoje e a seguinte (ou as 2 últimas).
  const totalLinhas = Math.ceil((primeiroDow + diasNoMes) / 7)
  const linhaHoje = mesRef === hoje.slice(0, 7) ? Math.floor((primeiroDow + Number(hoje.slice(8)) - 1) / 7) : 0
  const linhaIni = Math.min(linhaHoje, Math.max(totalLinhas - 2, 0))
  const celulaVisivel = (indice: number) => mesInteiro || (Math.floor(indice / 7) >= linhaIni && Math.floor(indice / 7) < linhaIni + 2)

  const capturar = async () => {
    const t = novo.trim()
    if (!t || gravando) return
    setGravando(true)
    const id = await adicionar(t.slice(0, 200), diaAberto)
    setGravando(false)
    if (!id) return
    tocar('marcar')
    setNovo('')
    mostrar(`Incluído ${diaAberto.slice(8)}/${diaAberto.slice(5, 7)}: ${t}`, () => void remover(id))
  }

  // Semana enxuta: só Bloco 1 / Bloco 2 de trabalho. Tarefa de cliente
  // mora dentro do bloco (contagem), nunca na lista do dia.
  const listaDia = (d: string) => {
    const fila = doDia(d)
    const trabalhos = fila.filter(ehBlocoTrabalho)
    const clientes = fila.filter(ehTarefaCliente)
    const dentroDe = (t: Bloco) => {
      const [ini, fim] = janelaDe(t, fila)
      return clientes.filter((c) => {
        const m = c.hora ? minutosHora(c.hora) : ini
        const alguma = trabalhos.some((x) => { const [a, z] = janelaDe(x, fila); return m >= a && m < z })
        if (m >= ini && m < fim) return true
        if (alguma) return false
        const dist = (x: Bloco) => { const [a, z] = janelaDe(x, fila); return m < a ? a - m : m >= z ? m - z : 0 }
        return trabalhos.every((x) => dist(t) <= dist(x))
      }).length + (t.checklist?.length ?? 0)
    }
    return (
    <>
      <ul className="mes-dia mes-dia-blocos">
        {ehFeriado(d) && <li className="semana-molde">★ Ano Novo</li>}
        {trabalhos.length === 0 && clientes.length === 0
          ? <li className="vazio">Sem bloco de trabalho.</li>
          : trabalhos.length === 0
            ? <li><i className="led" aria-hidden /><b>Bloco 1 de trabalho</b><small>{clientes.length} dentro</small></li>
            : trabalhos.map((b, i) => {
              const [ini, fim] = janelaDe(b, fila)
              const dur = fim - ini
              const n = dentroDe(b)
              return (
                <li key={b.id} data-feito={b.feito || undefined}>
                  <i className="led" data-verde={b.feito || undefined} aria-hidden />
                  <b>Bloco {i + 1} de trabalho</b>
                  <small>{ini < 720 ? 'manhã' : 'tarde'} · {String(Math.floor(ini / 60)).padStart(2, '0')}h–{String(Math.floor(fim / 60)).padStart(2, '0')}h · {dur >= 60 ? `${Math.floor(dur / 60)}h${dur % 60 ? String(dur % 60).padStart(2, '0') : ''}` : `${dur}min`}{n > 0 ? ` · ${n} dentro` : ''}</small>
                </li>
              )
            })}
      </ul>
      <form
        className="dia-captura"
        onSubmit={(e) => { e.preventDefault(); void capturar() }}
      >
        <input
          value={novo}
          onChange={(e) => setNovo(e.target.value)}
          maxLength={200}
          placeholder={`Incluir em ${d.slice(8)}/${d.slice(5, 7)}…`}
          aria-label={`Incluir bloco em ${d.slice(8)}/${d.slice(5, 7)}`}
        />
        <button type="submit" data-sem-som disabled={!novo.trim() || gravando}>Incluir</button>
      </form>
    </>
    )
  }
  const botaoDia = (d: string, rotulo: string) => {
    const n = doDia(d).length
    const feitos = doDia(d).filter((b) => b.feito).length
    return (
      <button
        key={d}
        data-hoje={d === hoje || undefined}
        data-aberto={d === diaAberto || undefined}
        onClick={() => setDiaAberto(d)}
        aria-label={`${rotulo}${ehFeriado(d) ? ', Ano Novo' : ''}, ${n} blocos`}
        aria-pressed={d === diaAberto}
      >
        {rotulo}{ehFeriado(d) ? '★' : ''}
        {n > 0 && <i className="led" data-verde={feitos === n || undefined} aria-hidden />}
      </button>
    )
  }

  const feriadoSemana = semana.find((d) => ehFeriado(d))
  return (
    <section className="planejamento" aria-label="Semana e mês">
      <div className="planejamento-pilulas">
        <span className="pilula-hoje">HOJE · {hoje.slice(8)}/{hoje.slice(5, 7)}</span>
        {feriadoSemana && <span className="pilula-feriado">★ {feriadoSemana.slice(8)}/{feriadoSemana.slice(5, 7)} FERIADO</span>}
      </div>
      <div className="planejamento-cabeca">
        <h2>{vista === 'semana' ? 'Semana' : `${nomeMes[0].toUpperCase() + nomeMes.slice(1)} ${mesRef.slice(0, 4)}`}</h2>
        {vista === 'mes' && (
          <span className="planejamento-mes-nav">
            <button onClick={() => trocarMes(-1)} aria-label="Mês anterior">‹</button>
            <button onClick={() => trocarMes(1)} aria-label="Próximo mês">›</button>
          </span>
        )}
        <div className="planejamento-troca" role="group" aria-label="Semana ou mês">
          <button aria-pressed={vista === 'semana'} onClick={() => { setVista('semana'); setDiaAberto(hoje) }}>Semana</button>
          <button aria-pressed={vista === 'mes'} onClick={() => { setVista('mes'); setDiaAberto(hoje); setMesRef(hoje.slice(0, 7)) }}>Mês</button>
        </div>
      </div>
      {vista === 'semana' ? (
        <>
          <div className="semana-linha" role="group" aria-label="Dias da semana">
            {semana.map((d) => (
              <span key={d} className="semana-dia">
                <small>{DIAS[diaDaSemana(d)]}</small>
                {botaoDia(d, String(Number(d.slice(8))))}
              </span>
            ))}
          </div>
          {listaDia(diaAberto)}
        </>
      ) : (
        <>
          <div className="mes-grade" role="grid" aria-label="Dias do mês">
            {DIAS.map((d) => <span key={d} className="mes-dow">{d}</span>)}
            {Array.from({ length: primeiroDow }, (_, i) => celulaVisivel(i) ? <span key={`v${i}`} /> : null)}
            {Array.from({ length: diasNoMes }, (_, i) => {
              if (!celulaVisivel(primeiroDow + i)) return null
              const d = `${mesRef}-${String(i + 1).padStart(2, '0')}`
              return botaoDia(d, String(i + 1))
            })}
          </div>
          <button className="mes-expandir" onClick={() => setMesInteiro((v) => !v)} aria-expanded={mesInteiro}>
            {mesInteiro ? 'Recolher' : `Ver ${nomeMes} inteiro`}
          </button>
          {listaDia(diaAberto)}
        </>
      )}
      {elemento}
    </section>
  )
}
