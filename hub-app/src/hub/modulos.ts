import { Apple, BookOpen, Lightbulb, CalendarCheck, Dumbbell, GraduationCap, HandCoins, House, Palette, Rocket, Sprout, Users, Wallet, type LucideIcon } from 'lucide-react'

export type Modo = 'pessoal' | 'work' | 'creative'

export type Modulo = {
  id: string
  modo: Modo
  grupo: string
  nome: string
  categoria: string
  icone: LucideIcon
  rota?: string
}

export const MODULOS: Modulo[] = [
  {
    id: 'dia',
    modo: 'pessoal',
    grupo: 'pilares',
    // "Hoje" é a tela inicial (/); este módulo é o plano do dia (/dia).
    nome: 'Plano do dia',
    categoria: 'Rotina',
    icone: CalendarCheck,
    rota: '/dia',

  },
  {
    id: 'dnsmk',
    modo: 'pessoal',
    grupo: 'pilares',
    nome: 'DuoNoSmkg',
    categoria: 'Saúde',
    icone: Sprout,
    rota: '/dnsmk',

  },
  {
    id: 'studio',
    modo: 'creative',
    grupo: 'creative',
    nome: 'Creative Studio',
    categoria: 'Criação',
    icone: Palette,
    rota: '/studio',

  },
  {
    id: 'ideias',
    modo: 'creative',
    grupo: 'creative',
    nome: 'TheusVision Ideias',
    categoria: 'Criação',
    icone: Lightbulb,
    rota: '/ideias',

  },
  {
    id: 'leitura',
    modo: 'creative',
    grupo: 'creative',
    nome: 'Leitura',
    categoria: 'Hábito',
    icone: BookOpen,
    rota: '/leitura',

  },
  {
    id: 'estudos',
    modo: 'creative',
    grupo: 'creative',
    nome: 'Estudos',
    categoria: 'Aprendizado',
    icone: GraduationCap,
    rota: '/estudos',

  },
  {
    id: 'treino',
    modo: 'pessoal',
    grupo: 'pilares',
    nome: 'Treino',
    categoria: 'Corpo',
    icone: Dumbbell,
    rota: '/treino',

  },  {
    id: 'dieta',
    modo: 'pessoal',
    grupo: 'pilares',
    nome: 'Dieta',
    categoria: 'Alimentação',
    icone: Apple,
    rota: '/dieta',

  },
  {
    id: 'rotina',
    modo: 'pessoal',
    grupo: 'pilares',
    nome: 'Rotina da casa',
    categoria: 'Casa',
    icone: House,
    rota: '/casa',

  },
  {
    id: 'financas',
    modo: 'pessoal',
    grupo: 'pilares',
    nome: 'Finanças',
    categoria: 'Dinheiro',
    icone: Wallet,
    rota: '/financas',

  },
  {
    id: 'clientes',
    modo: 'work',
    grupo: 'w-operacao',
    nome: 'Clientes e entregas',
    categoria: 'Entrega',
    icone: Users,
    rota: '/clientes',

  },
  {
    id: 'receita',
    modo: 'work',
    grupo: 'w-crescimento',
    nome: 'Receita e prospecção',
    categoria: 'Receita',
    icone: HandCoins,
    rota: '/receita',

  },
  {
    id: 'construcao',
    modo: 'work',
    grupo: 'w-crescimento',
    nome: 'Construção do negócio',
    categoria: 'Estrutura',
    icone: Rocket,
    rota: '/construcao',

  },
]


export const ROTULO_MODO: Record<Modo, string> = { pessoal: 'Pessoal', work: 'Work', creative: 'Creative' }

/** semCabeca: a categoria é a única da tela e não precisa de título. */
export type Grupo = { id: string; nome: string; apoio: string; semCabeca?: boolean }

/** Categorias do painel, na ordem em que aparecem. */
export const GRUPOS: Record<Modo, Grupo[]> = {
  pessoal: [{ id: 'pilares', nome: 'Pilares', apoio: 'O que sustenta o seu dia a dia', semCabeca: true }],
  creative: [{ id: 'creative', nome: 'Creative', apoio: 'Ler, estudar e criar', semCabeca: true }],
  work: [
    { id: 'w-operacao', nome: 'Operação', apoio: 'Clientes e entregas' },
    { id: 'w-crescimento', nome: 'Crescimento', apoio: 'Receita e estrutura do negócio' },
  ],
}
