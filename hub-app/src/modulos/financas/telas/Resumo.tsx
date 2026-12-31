import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Secao } from '../../../components/compartilhado/ShellModulo'
import { useDesfazer } from '../../../components/ui/Desfazer'
import { semAcento } from '../../../lib/rotaDestino'
import { tocar } from '../../../lib/som'
import { supabase } from '../../../lib/supabase'
import { nomeMes, numero, real, rotuloPagamento, soValor, somarMeses, useFin, valeNoMes, parcelaNoMes, type Pagamento } from '../dados'
import './resumo.css'
import { Entendimento } from './Entendimento'

/**
 * Finanças refeita 2026-12-30 (ele não curtiu a anterior: não ajudava).
 * Responde em ordem: quanto sobra, o fluxo até o dinheiro entrar,
 * quanto entra por cliente, quanto sai comprometido, o cartão caindo.
 * Base real: análise Pix + cartão 29/12 (out–dez/2026) + fixas do banco.
 * Sem dupla contagem: assinatura/parcela no crédito mora dentro da fatura;
 * Tênis está incluso no Mercado Livre do cartão: conta de cartão, dentro da fatura, nunca soma duas vezes.
 */
const CLIENTES_FIXOS = [
  { nome: 'Boha Fitness', busca: 'boha', valor: (mes: string) => (mes >= '2027-02' ? 2500 : 1500), dia: (_mes: string) => 5, detalhe: (mes: string) => (mes >= '2027-02' ? 'dia 05 · valor novo' : 'dia 05 · R$ 2.500 a partir de fev/2027') },
  { nome: 'Estrelar Perfumaria', busca: 'estrelar', valor: () => 700, dia: (_mes: string) => 11, detalhe: () => 'dia 11 · os R$ 360 de tráfego entram e saem, não são renda' },
  { nome: 'Dra. Hosana Moura', busca: 'hosana', valor: () => 600, dia: (_mes: string) => 10, detalhe: () => 'dia 10' },
  { nome: 'Thaís', busca: 'thais', valor: () => 300, dia: (_mes: string) => 25, detalhe: () => 'entre dia 20 e 30 · variável, conto R$ 300' },
]

/** Fatura do cartão por mês (análise 29/12). Fev = só o já conhecido. */
const FATURA: Record<string, { valor: number; nota: string }> = {
  '2026-12': { valor: 1002.59, nota: 'paga 08/12' },
  '2027-01': { valor: 724.63, nota: 'fecha dia 09 · pagar e não gastar mais no cartão nesse ciclo' },
  '2027-02': { valor: 880.15, nota: 'R$ 480,15 já contratado + R$ 400 de comida de janeiro no cartão' },
}
/** Celular da mãe: lista de fixos dele (28/12), última em mar/2027. */
const MAE = { valor: 550, ate: '2027-03' }
const SALDO_29_12 = -293.92
/** Assinaturas que saíram: não somam de jan/2027 em diante. */
const SAIRAM = [
  { nome: 'Wellhub', nota: 'não renova em janeiro' },
  { nome: 'Claude', nota: 'cancelado e estornado' },
  { nome: 'Adobe', nota: 'cancelado · R$ 109 na fatura de janeiro foi a última' },
]

export function Resumo() {
  const { hoje, lancamentos, fixas, pagas, dividas, categorias, metas, aportes, escrever } = useFin()
  const mesAtual = hoje.slice(0, 7)
  // No fim do mês, o que importa é o mês que vem.
  const [mes, setMes] = useState(() => (Number(hoje.slice(8)) >= 25 ? somarMeses(mesAtual, 1) : mesAtual))
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [erroAcao, setErroAcao] = useState('')
  const [aba, setAba] = useState<'principal' | 'fluxo' | 'fixas' | 'ano' | 'guardar' | 'estudo'>('principal')
  const [saldoTexto, setSaldoTexto] = useState('')
  const [saldoAnterior, setSaldoAnterior] = useState(0)
  const [trilhaFeita, setTrilhaFeita] = useState<Record<string, boolean>>({})
  const [custoValor, setCustoValor] = useState('')
  const [custoDesc, setCustoDesc] = useState('')
  const [custoForma, setCustoForma] = useState<'pix' | 'credito'>('pix')
  useEffect(() => {
    try {
      const bruto = localStorage.getItem(`fin-saldo-anterior-${mes}`)
      const padrao = mes === '2027-01' ? SALDO_29_12 : 0
      const v = bruto == null ? padrao : Number(bruto)
      setSaldoAnterior(Number.isFinite(v) ? v : padrao)
      setSaldoTexto(String(Number.isFinite(v) ? v : padrao).replace('.', ','))
      setTrilhaFeita(JSON.parse(localStorage.getItem(`fin-trilha-${mes}`) ?? '{}') as Record<string, boolean>)
    } catch { setSaldoAnterior(mes === '2027-01' ? SALDO_29_12 : 0); setTrilhaFeita({}) }
  }, [mes])
  const { mostrar, elemento } = useDesfazer()

  const entraClientes = CLIENTES_FIXOS.reduce((t, c) => t + c.valor(mes), 0)
  const entradasMes = lancamentos.filter((l) => l.tipo === 'entrada' && l.dia.startsWith(mes))
  const recebidoDe = (busca: string) =>
    entradasMes.filter((l) => semAcento(l.descricao ?? '').includes(busca)).reduce((t, l) => t + l.valor, 0)
  const entradasExtras = entradasMes
    .filter((l) => !CLIENTES_FIXOS.some((c) => semAcento(l.descricao ?? '').includes(c.busca)))
    .reduce((t, l) => t + l.valor, 0)

  const fixasMes = fixas.filter((f) => valeNoMes(f, mes))
  const pagasMes = new Set(pagas.filter((p) => p.mes === mes).map((p) => p.fixa_id))
  const fatura = FATURA[mes]
  const saiu = (nome: string) => mes >= '2027-01' && SAIRAM.some((s) => semAcento(nome).includes(semAcento(s.nome)))
  // Sai da conta: fixas no Pix + fatura + mãe + Vinícius. Fixos do cartão (assinaturas, parcelas, tênis no Mercado Livre) moram dentro da fatura.
  const fixasPix = fixasMes.filter((f) => f.pagamento === 'pix' && !/mae|vinicius/.test(semAcento(f.nome))) // mãe/Vinícius já entram abaixo, nunca duas vezes
  const creditoForaFatura = fixasMes.filter(() => false)
  const creditoNaFatura = fixasMes.filter((f) => f.pagamento === 'credito' && !saiu(f.nome))
  const totalPix = fixasPix.reduce((t, f) => t + f.valor, 0)
  const totalCreditoFora = creditoForaFatura.reduce((t, f) => t + f.valor, 0)
  const mae = mes === '2027-01' ? 810 : mes <= MAE.ate ? MAE.valor : 0
  const vinicius = mes === '2027-01' ? 100 : 0

  const duplicado = (g: (typeof lancamentos)[number]) =>
    fixasMes.some((f) => pagasMes.has(f.id) && f.valor === g.valor &&
      (semAcento(g.descricao ?? '').includes(semAcento(f.nome)) || semAcento(f.nome).includes(semAcento(g.descricao ?? '§'))))
  const gastosMes = lancamentos.filter((l) => l.tipo === 'gasto' && l.dia.startsWith(mes))
  // Custos que ele vai falando: Pix/débito descontam da sobra. Crédito não
  // desconta agora — cai na fatura do mês que vem, senão conta duas vezes.
  const custosPix = gastosMes.filter((g) => !duplicado(g) && g.pagamento !== 'credito')
  const custosCredito = gastosMes.filter((g) => !duplicado(g) && g.pagamento === 'credito')
  const totalGastos = custosPix.reduce((t, g) => t + g.valor, 0)
  const totalCreditoFalado = custosCredito.reduce((t, g) => t + g.valor, 0)
  // Tênis é conta de cartão (Mercado Livre), nunca Pix. A parcela de janeiro
  // não estava na fatura de janeiro, então entra uma vez no bloco do cartão;
  // de fevereiro em diante já mora dentro da fatura prevista.
  const tenisCartao = mes === '2027-01' ? 48.33 : 0

  const saiComprometido = totalPix + (fatura?.valor ?? 0) + mae + vinicius + totalCreditoFora + tenisCartao
  const sobraDoMes = entraClientes + entradasExtras - saiComprometido - totalGastos
  const sobra = saldoAnterior + sobraDoMes
  const guardarMetade = sobra > 0 ? Math.round((sobra / 2) * 100) / 100 : 0
  const livreMetade = sobra > 0 ? Math.round((sobra - guardarMetade) * 100) / 100 : sobra
  const guardadoMes = aportes.filter((a) => a.dia.startsWith(mes)).reduce((t, a) => t + a.valor, 0)
  const pctSai = entraClientes > 0 ? Math.min(100, (saiComprometido / entraClientes) * 100) : 0
  // Leitura de relance (pedido 30/12): entra, saiu Pix, saiu cartão,
  // contas pagas x falta pagar. Sem dupla contagem.
  const totalContasPix = totalPix + mae + vinicius
  const pagasValor = fixasPix.filter((f) => pagasMes.has(f.id)).reduce((t, f) => t + f.valor, 0)
  const contasPagasQtd = fixasPix.filter((f) => pagasMes.has(f.id)).length
  const contasQtd = fixasPix.length + (mae > 0 ? 1 : 0) + (vinicius > 0 ? 1 : 0)
  const faltaPagar = Math.max(0, totalContasPix - pagasValor)
  const saiuPix = pagasValor + totalGastos
  const saiuCartao = (fatura?.valor ?? 0) + tenisCartao
  const recebidoTotal = CLIENTES_FIXOS.reduce((t, c) => t + Math.min(recebidoDe(c.busca), c.valor(mes)), 0) + entradasExtras // Estrelar 1.060 = 700 teus + 360 tráfego
  const anoGrafico = mesAtual <= '2026-12' ? 2027 : Number(mesAtual.slice(0, 4))
  const mesesAno = Array.from({ length: 12 }, (_, i) => `${anoGrafico}-${String(i + 1).padStart(2, '0')}`)

  // Fluxo do mês: entra e sai por dia, acumulado a partir do saldo conhecido.
  type Evento = { dia: number; rotulo: string; valor: number }
  const eventos: Evento[] = [
    ...CLIENTES_FIXOS.map((c) => ({ dia: c.dia(mes), rotulo: `${c.nome} entra`, valor: c.valor(mes) })),
    ...fixasPix.filter((f) => f.dia_vencimento).map((f) => ({ dia: f.dia_vencimento as number, rotulo: f.nome, valor: -f.valor })),
    ...(fatura && mes !== '2026-12' ? [{ dia: 9, rotulo: 'Fatura do cartão (fecha dia 09)', valor: -fatura.valor }] : []),
    ...(mes === '2027-01' ? [{ dia: 9, rotulo: 'Tênis no cartão, fora da fatura de janeiro', valor: -48.33 }] : []),
    ...(mes === '2027-01' ? [
      { dia: 5, rotulo: 'Mãe · metade (550 celular + 260 Natal)', valor: -405 },
      { dia: 12, rotulo: 'Vinícius', valor: -100 },
      { dia: 30, rotulo: 'Mãe · outra metade', valor: -405 },
    ] : mae > 0 ? [{ dia: 5, rotulo: 'Celular da mãe · metade', valor: -mae / 2 }, { dia: 28, rotulo: 'Celular da mãe · metade', valor: -mae / 2 }] : []),
  ].sort((a, b) => a.dia - b.dia || b.valor - a.valor)
  let acumulado = saldoAnterior
  const fluxo = eventos.map((e) => { acumulado += e.valor; return { ...e, acumulado } })
  const aperto = mes === '2027-01' && fluxo.length ? fluxo.reduce((pior, e) => (e.acumulado < pior.acumulado ? e : pior), fluxo[0]) : null

  const dividasAbertas = dividas.filter((d) => d.saldo > 0)
  const nomeCat = (id: string | null) => categorias.find((c) => c.id === id)?.nome ?? ''
  const etiqueta = (p: Pagamento | null) => <em className="fin-etiqueta">{p ? rotuloPagamento(p) : 'sem etiqueta'}</em>

  const alternarFixa = async (id: string, nome: string, paga: boolean) => {
    if (ocupado) return
    setOcupado(id); setErroAcao('')
    const e = await escrever(paga
      ? supabase.from('fin_fixas_pagas').delete().eq('fixa_id', id).eq('mes', mes)
      : supabase.from('fin_fixas_pagas').insert({ fixa_id: id, mes }))
    setOcupado(null)
    if (e) { tocar('erro'); setErroAcao(`Não consegui marcar ${nome}. Tenta de novo.`); return }
    tocar(paga ? 'desmarcar' : 'marcar')
    mostrar(paga ? `Reaberto: ${nome}` : `Paguei: ${nome}`, () => {
      void escrever(paga
        ? supabase.from('fin_fixas_pagas').insert({ fixa_id: id, mes })
        : supabase.from('fin_fixas_pagas').delete().eq('fixa_id', id).eq('mes', mes))
    })
  }

  const linhaFixa = (f: (typeof fixasMes)[number], nota: string) => {
    const paga = pagasMes.has(f.id)
    const parc = parcelaNoMes(f, mes)
    return (
      <li key={f.id} className={paga ? 'fin-item feito' : 'fin-item executavel'}>
        <span>
          <b>{f.nome}</b>
          <small>{nota}{parc ? ` · parcela ${parc.n} de ${parc.total}` : ''}</small>
        </span>
        {etiqueta(f.pagamento)}
        <strong>{real(f.valor)}</strong>
        <button data-sem-som className="fin-botao" disabled={ocupado === f.id} onClick={() => void alternarFixa(f.id, f.nome, paga)}>{paga ? 'Pago ✓' : 'Paguei'}</button>
      </li>
    )
  }

  const salvarSaldoAnterior = () => {
    const bruto = saldoTexto.trim()
    const negativo = bruto.startsWith('-')
    const v = numero(bruto.replace('-', '')) * (negativo ? -1 : 1)
    setSaldoAnterior(v)
    try { localStorage.setItem(`fin-saldo-anterior-${mes}`, String(v)) } catch { /* aparelho sem armazenamento */ }
    tocar('marcar')
    mostrar(mes === '2027-01' ? `Saldo atual salvo: ${real(v)}` : `Saldo de partida de ${nomeMes(mes)}: ${real(v)}`, () => {})
  }
  const alternarTrilha = (id: string) => {
    setTrilhaFeita((atual) => {
      const novo = { ...atual, [id]: !atual[id] }
      try { localStorage.setItem(`fin-trilha-${mes}`, JSON.stringify(novo)) } catch { /* idem */ }
      return novo
    })
    tocar(trilhaFeita[id] ? 'desmarcar' : 'marcar')
  }
  const lancarCustoPix = async () => {
    const v = numero(custoValor)
    if (v <= 0 || ocupado) return
    setOcupado('custo-pix'); setErroAcao('')
    const e = await escrever(supabase.from('fin_lancamentos').insert({
      tipo: 'gasto', valor: v, dia: mes === mesAtual ? hoje : `${mes}-01`,
      categoria_id: categorias[0]?.id ?? null, descricao: custoDesc.trim() || (custoForma === 'pix' ? 'Custo no Pix' : 'Custo no cartão'),
      pagamento: custoForma, impulso: false,
    }))
    setOcupado(null)
    if (e) { tocar('erro'); setErroAcao('Não consegui lançar o custo. Tenta de novo.'); return }
    tocar('marcar'); setCustoValor(''); setCustoDesc('')
    mostrar(custoForma === 'pix' ? `Custo no Pix lançado: ${real(v)} · gráfico atualizado` : `Custo no cartão lançado: ${real(v)} · cai na fatura do mês que vem`, () => {})
  }
  const guardarAgora = async () => {
    const restante = Math.round((guardarMetade - guardadoMes) * 100) / 100
    if (restante <= 0 || ocupado || metas.length === 0) return
    setOcupado('guardar'); setErroAcao('')
    const diaAporte = mes === mesAtual ? hoje : `${mes}-28`
    const { data, error } = await supabase.from('fin_aportes')
      .insert({ meta_id: metas[0].id, valor: restante, dia: diaAporte }).select('id').single()
    setOcupado(null)
    if (error) { tocar('erro'); setErroAcao('Não consegui registrar o guardado. Tenta de novo.'); return }
    tocar('sucesso')
    mostrar(`Guardado: ${real(restante)} · metade da sobra`, () => {
      if (data?.id) void escrever(supabase.from('fin_aportes').delete().eq('id', data.id))
    })
  }

  // Plano tático: trilha do mês dia a dia, marcável, na ordem do dinheiro.
  type Passo = { id: string; dia: string; titulo: string; detalhe: string }
  const trilha: Passo[] = mes === '2027-01' ? [
    { id: 'saldo', dia: 'antes', titulo: 'Confere o saldo atual', detalhe: `É o que tu tem hoje, antes de janeiro começar. Está ${real(saldoAnterior)} — se mudou, corrige no quadradinho Saldo atual da Visão geral.` },
    { id: 'boha-mae', dia: '05', titulo: 'Boha entra R$ 1.500 · paga a mãe metade', detalhe: 'Mãe metade: R$ 405 (celular + Natal). Pagou, não mexe no resto ainda.' },
    { id: 'separa-09', dia: '05', titulo: 'Separa R$ 834 pras contas do dia 09', detalhe: 'Fatura R$ 724,63 + wifi R$ 109. Esse dinheiro já tem dono, não é sobra.' },
    { id: 'fatura', dia: '09', titulo: 'Paga a fatura R$ 724,63 e o wifi R$ 109', detalhe: 'Pagou a fatura, libera o limite. Nesse ciclo não gasta mais no cartão depois do fechamento.' },
    { id: 'hosana', dia: '10', titulo: 'Hosana entra R$ 600 · paga Enel e Sabesp', detalhe: 'Enel R$ 145 + Sabesp R$ 85. Dia 10 respira de novo.' },
    { id: 'aline', dia: '11', titulo: 'Aline cai R$ 1.060 · paga o aluguel R$ 575', detalhe: 'Dos 1.060, R$ 360 é tráfego e sai; teu é R$ 700. Aluguel pago, maior conta do mês resolvida.' },
    { id: 'vinicius', dia: '12', titulo: 'Vinícius R$ 100', detalhe: 'Tênis R$ 48,33 já está no cartão (Mercado Livre), não paga no Pix.' },
    { id: 'comida', dia: 'semana', titulo: 'Comida no cartão: até R$ 100/semana', detalhe: 'Até R$ 400 no mês, cai na fatura de fevereiro. Pix fica pras contas.' },
    { id: 'thais-mae', dia: '20–30', titulo: 'Thaís entra R$ 300 · paga a mãe outra metade', detalhe: 'Mãe outra metade: R$ 405. Fecha as contas do mês.' },
    { id: 'guardar', dia: 'fim', titulo: `Guarda metade da sobra: ${real(guardarMetade)}`, detalhe: `Sobra depois das contas: ${real(sobra)}. Metade guarda, metade é tua livre: ${real(livreMetade)}.` },
  ] : [
    { id: 'saldo', dia: 'antes', titulo: 'Confere o saldo de partida', detalhe: 'Quanto tu tinha antes do mês começar. Sem isso a sobra mente.' },
    { id: 'boha', dia: '05', titulo: `Boha entra ${real(CLIENTES_FIXOS[0].valor(mes))}`, detalhe: mae > 0 ? `Paga a mãe metade: ${real(mae / 2)}. Separa o dinheiro da fatura do dia 09.` : 'Separa o dinheiro da fatura do dia 09.' },
    { id: 'fatura', dia: '09', titulo: fatura ? `Paga a fatura ${real(fatura.valor)}` : 'Fatura do cartão', detalhe: 'Fecha dia 09. Pagou, libera o limite; nesse ciclo não gasta mais no cartão.' },
    { id: 'hosana', dia: '10', titulo: 'Hosana entra R$ 600', detalhe: 'Paga Enel e Sabesp.' },
    { id: 'aline', dia: '11', titulo: 'Aline entra R$ 700 teus', detalhe: 'Cai R$ 1.060, R$ 360 de tráfego sai. Paga o aluguel R$ 575.' },
    { id: 'thais-mae', dia: '20–30', titulo: 'Thaís entra R$ 300', detalhe: mae > 0 ? `Paga a mãe outra metade: ${real(mae / 2)}.` : 'Fecha as contas do mês.' },
    { id: 'guardar', dia: 'fim', titulo: `Guarda metade da sobra: ${real(guardarMetade)}`, detalhe: `Sobra depois das contas: ${real(sobra)}. Metade guarda, metade livre: ${real(livreMetade)}.` },
  ]
  const trilhaCount = trilha.filter((x) => trilhaFeita[x.id]).length
  const proximoPasso = trilha.find((x) => !trilhaFeita[x.id])


  // Grade anual estilo planilha dele (protótipo aprovado 30/12): meses lado a
  // lado, blocos sempre na mesma ordem, total embaixo de cada bloco, SOBRA
  // depois das fixas e SOBRA final. Estimativa do já conhecido, marcada.
  // Tênis: só janeiro fora da fatura (R$ 48,33, cartão); de fevereiro em
  // diante já mora dentro da fatura prevista — nunca Pix, nunca duas vezes.
  // Comida de janeiro (R$ 400) já está na fatura de fevereiro; a reserva de
  // R$ 500/mês de fevereiro em diante é comida/transporte variável fora da
  // fatura, pra não contar duas vezes.
  const anoMeses = Array.from({ length: 12 }, (_, i) => {
    const chave = `2027-${String(i + 1).padStart(2, '0')}`
    const boha = i === 0 ? 1500 : 2500
    const entra = boha + 600 + 700 + 300
    const maeAno = i === 0 ? 810 : i <= 2 ? 550 : 0
    const viniciusAno = i === 0 ? 100 : 0
    const fixasAno = 575 + 145 + 85 + 109 + maeAno + viniciusAno
    const faturaAno = [724.63, 880.15, 250.65, 250.65, 202.32][i] ?? 154.83
    const tenisAno = i === 0 ? 48.33 : 0
    const reservaAno = i === 0 ? 0 : 500
    const cartaoAno = faturaAno + tenisAno + reservaAno
    const sobraAno = (i === 0 ? SALDO_29_12 : 0) + entra - fixasAno - cartaoAno
    return { chave, rotulo: ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'][i],
      boha, entra, maeAno, viniciusAno, fixasAno, faturaAno, tenisAno, reservaAno, cartaoAno,
      sobraAposFixas: entra - fixasAno, sobraAno, guardarAno: Math.round((sobraAno / 2) * 100) / 100 }
  })
  let guardadoAcumulado = 0
  const anoComAcumulado = anoMeses.map((m) => { guardadoAcumulado += m.guardarAno; return { ...m, acumulado: guardadoAcumulado } })
  // Gráfico anual principal: sobra de cada mês atualizada pelo que ele
  // vai falando. Pix desconta no mês; cartão desconta no mês seguinte
  // (cai na fatura); entrada extra soma. Estimativa base = grade acima.
  const ajusteAno = (chave: string) => {
    const anterior = somarMeses(chave, -1)
    let ajuste = 0
    for (const l of lancamentos) {
      const ehCliente = CLIENTES_FIXOS.some((c) => semAcento(l.descricao ?? '').includes(c.busca))
      const ehFixa = fixas.some((f) => f.valor === l.valor && semAcento(l.descricao ?? '').includes(semAcento(f.nome)))
      if (ehFixa) continue
      if (l.tipo === 'entrada' && !ehCliente && l.dia.startsWith(chave)) ajuste += l.valor
      if (l.tipo === 'gasto' && l.pagamento !== 'credito' && l.dia.startsWith(chave)) ajuste -= l.valor
      if (l.tipo === 'gasto' && l.pagamento === 'credito' && anterior > '2027-01' && l.dia.startsWith(anterior)) ajuste -= l.valor
    }
    return ajuste
  }
  const graficoAno = anoMeses.map((m) => {
    const ajuste = ajusteAno(m.chave)
    const sobraAtual = m.sobraAno + ajuste
    return { ...m, ajuste, sobraAtual, guardarAtual: sobraAtual > 0 ? Math.round((sobraAtual / 2) * 100) / 100 : 0 }
  })
  const maiorBarra = Math.max(1, ...graficoAno.map((m) => Math.abs(m.sobraAtual)))
  const mesGrafico = graficoAno.find((m) => m.chave === mes)
  type LinhaAno = { rotulo: string; bloco?: boolean; total?: boolean; destaque?: boolean; valor: (m: (typeof anoComAcumulado)[number]) => number | null }
  const linhasAno: LinhaAno[] = [
    { rotulo: 'Recebimentos', bloco: true, valor: () => null },
    { rotulo: 'Boha (dia 05)', valor: (m) => m.boha },
    { rotulo: 'Hosana (dia 10)', valor: () => 600 },
    { rotulo: 'Estrelar/Aline (dia 11)', valor: () => 700 },
    { rotulo: 'Thaís (20–30)', valor: () => 300 },
    { rotulo: 'Total que entra', total: true, valor: (m) => m.entra },
    { rotulo: 'Contas fixas · Pix', bloco: true, valor: () => null },
    { rotulo: 'Aluguel (dia 11)', valor: () => 575 },
    { rotulo: 'Enel', valor: () => 145 },
    { rotulo: 'Sabesp', valor: () => 85 },
    { rotulo: 'Internet/wifi (dia 09)', valor: () => 109 },
    { rotulo: 'Mãe', valor: (m) => m.maeAno || null },
    { rotulo: 'Vinícius', valor: (m) => m.viniciusAno || null },
    { rotulo: 'Total fixas Pix', total: true, valor: (m) => m.fixasAno },
    { rotulo: 'Sobra depois das fixas', total: true, valor: (m) => m.sobraAposFixas },
    { rotulo: 'Cartão · fecha dia 09', bloco: true, valor: () => null },
    { rotulo: 'Fatura do cartão', valor: (m) => m.faturaAno },
    { rotulo: 'Tênis · cartão (fora da fatura de jan)', valor: (m) => m.tenisAno || null },
    { rotulo: 'Reserva comida/transporte', valor: (m) => m.reservaAno || null },
    { rotulo: 'Total cartão + reserva', total: true, valor: (m) => m.cartaoAno },
    { rotulo: 'SOBRA do mês', destaque: true, valor: (m) => m.sobraAno },
    { rotulo: 'Guardar metade', valor: (m) => m.guardarAno },
    { rotulo: 'Guardado acumulado', total: true, valor: (m) => m.acumulado },
  ]


  // Quadradinho próprio do saldo atual (pedido 30/12): os -R$ 293,92 não são
  // "saldo anterior" escondido num recolhido — são o saldo de hoje, bem exposto
  // e editável. É o mesmo número que abre a conta de janeiro, sem contar duas vezes.
  const saldoAtualBox = (
    <section className="fin-saldo-atual" aria-label={mes === '2027-01' ? 'Saldo atual' : `Saldo de partida de ${nomeMes(mes)}`}>
      <div className="fin-saldo-atual-info">
        <small>{mes === '2027-01' ? '💰 Saldo atual' : `Saldo de partida · ${nomeMes(mes).replace(/ \d{4}$/, '')}`}</small>
        <b data-negativo={saldoAnterior < 0 || undefined}>{real(saldoAnterior)}</b>
        <span>{mes === '2027-01'
          ? 'É o que tu tem hoje, antes de janeiro começar. É esse número que fecha a conta do mês.'
          : `Quanto tu tinha antes de ${nomeMes(mes).replace(/ \d{4}$/, '')} começar. É esse número que fecha a conta.`}</span>
      </div>
      <div className="fin-saldo-atual-form">
        <label htmlFor="fin-saldo">{mes === '2027-01' ? 'Corrigir saldo atual' : 'Corrigir saldo de partida'}</label>
        <div>
          <input id="fin-saldo" inputMode="decimal" value={saldoTexto} onChange={(e) => setSaldoTexto(e.target.value.replace(/[^\d,.-]/g, ''))} aria-label={mes === '2027-01' ? 'Saldo atual' : 'Saldo de partida'} />
          <button type="button" className="fin-botao" onClick={salvarSaldoAnterior}>Salvar</button>
        </div>
      </div>
    </section>
  )

  if (aba === 'estudo') {
    return (
      <div className="pt-tela">
        <header className="fin-cabeca">
          <p className="fin-kicker">Central · Finanças</p>
          <h1 className="fin-h1">Estudo</h1>
        </header>
        <button type="button" className="fin-botao fin-voltar" onClick={() => setAba('principal')}>← Voltar pras Finanças</button>
        <Entendimento />
        {elemento}
      </div>
    )
  }

  if (aba === 'fluxo') {
    const maePartes = [trilhaFeita['boha-mae'], trilhaFeita['thais-mae']].filter(Boolean).length
    const comidaCartao = Math.min(400, totalCreditoFalado)
    return (
      <div className="pt-tela">
        <header className="fin-cabeca">
          <p className="fin-kicker">Central · Finanças</p>
          <h1 className="fin-h1">Fluxo de {nomeMes(mes).replace(/ \d{4}$/, '')}</h1>
        </header>
        <button type="button" className="fin-botao fin-voltar" onClick={() => setAba('principal')}>← Voltar pras Finanças</button>
        {erroAcao && <p className="fin-erro" role="alert">{erroAcao}</p>}
        <section className="fin-proxima" aria-label="Próxima ação">
          <small>Próxima ação · {trilhaCount} de {trilha.length} feitos</small>
          <b>{proximoPasso ? `Dia ${proximoPasso.dia} — ${proximoPasso.titulo}` : 'Mês fechado ✓'}</b>
          {proximoPasso && <p>{proximoPasso.detalhe}</p>}
          <span className="fin-sobra-barra" aria-hidden><i style={{ width: `${trilha.length ? (trilhaCount / trilha.length) * 100 : 0}%` }} /></span>
        </section>
        <section className="fin-cards fin-cards-3" aria-label="Números do fluxo">
          <div className="fin-card" data-tipo="saldo"><small>{mes === '2027-01' ? 'Saldo atual' : 'Saldo de partida'}</small><b data-negativo={saldoAnterior < 0 || undefined}>{real(saldoAnterior)}</b><em>{mes === '2027-01' ? 'o que tu tem hoje' : 'ponto de partida do mês'}</em></div>
          <div className="fin-card" data-tipo="entra"><small>Sobra projetada</small><b>{real(sobra)}</b><em>depois de todas as contas</em></div>
          <div className="fin-card" data-tipo="cartao"><small>Guardar no fim</small><b>{real(guardarMetade)}</b><em>metade da sobra · livre {real(livreMetade)}</em></div>
        </section>
        <p className="fin-sobra-linha">Contas pagas: <b>{contasPagasQtd} de {contasQtd}</b>{faltaPagar > 0 ? <> · falta pagar <b>{real(faltaPagar)}</b></> : ' · tudo pago ✓'}{mae > 0 ? <> · mãe <b>{maePartes}/2</b> partes</> : null}</p>
        {mes === '2027-01' && (
          <div className="fin-cartao-faixa">
            <b>💳 Cartão separado do Pix</b>
            <span>Comida no cartão: {real(comidaCartao)} de {real(400)} do teto — cai na fatura de fevereiro, não sai do Pix de janeiro. Gasto conta uma vez, na compra; fatura é só pagamento.</span>
            <span className="fin-sobra-barra" aria-hidden><i style={{ width: `${(comidaCartao / 400) * 100}%` }} /></span>
          </div>
        )}
        <Secao titulo="Linha do tempo — entra e sai por dia">
          <p className="fin-nota-rodape">Branco é ação tua, escuro é informação. O número da direita é o saldo depois daquele evento — é assim que tu vê se aguenta até a próxima entrada.</p>
          <ul className="fin-fluxo">
            {fluxo.map((e, i) => (
              <li key={i} data-entra={e.valor > 0 || undefined} data-acao={e.valor < 0 || undefined}>
                <span className="fin-fluxo-dia">{String(e.dia).padStart(2, '0')}</span>
                <span className="fin-fluxo-rotulo">{e.rotulo}<small>{e.valor > 0 ? 'entrada prevista' : 'sai do Pix'}</small></span>
                <strong>{e.valor > 0 ? '+' : '−'}{real(Math.abs(e.valor))}</strong>
                <em data-negativo={e.acumulado < 0 || undefined}>{real(e.acumulado)}</em>
              </li>
            ))}
          </ul>
          {aperto && <p className="fin-alerta">Aperto do mês: dia <b>{aperto.dia}</b>, saldo projetado <b>{real(aperto.acumulado)}</b> depois da fatura do dia 09. Dia 10 a Hosana entra e respira.</p>}
        </Secao>
        <Secao titulo="Trilha — faz, marca, próximo">
          <ol className="fin-trilha">
            {trilha.map((passo) => {
              const feito = !!trilhaFeita[passo.id]
              const proximo = proximoPasso?.id === passo.id
              return (
                <li key={passo.id} data-feito={feito || undefined} data-proximo={proximo || undefined}>
                  <button type="button" className="fin-trilha-check" aria-pressed={feito} aria-label={`${feito ? 'Desmarcar' : 'Marcar feito'}: ${passo.titulo}`} onClick={() => alternarTrilha(passo.id)}>{feito ? '✓' : ''}</button>
                  <span className="fin-fluxo-dia">{passo.dia}</span>
                  <span><b>{passo.titulo}</b><small>{passo.detalhe}</small></span>
                </li>
              )
            })}
          </ol>
        </Secao>
        {mes === '2027-01' && (
          <Secao titulo="Fechamento e ponte pra fevereiro">
            <ul className="fin-lista">
              <li><span><b>Guardar {real(guardarMetade)}</b><small>metade da sobra de {real(sobra)} · só marca guardado quando transferir de verdade, na aba Guardar</small></span><button type="button" className="fin-botao" onClick={() => setAba('guardar')}>Guardar</button></li>
              <li><span><b>Fevereiro: renda {real(4100)}</b><small>Boha sobe pra {real(2500)} · fatura do cartão {real(880.15)} já com a comida de janeiro · a travessia tem fim</small></span></li>
            </ul>
          </Secao>
        )}
        {elemento}
      </div>
    )
  }

  return (
    <div className="pt-tela">
      <header className="fin-cabeca fin-cabeca-linha">
        <div>
          <p className="fin-kicker">Central · Finanças</p>
          <h1 className="fin-h1">Finanças</h1>
        </div>
        <button type="button" className="fin-estudo-btn" onClick={() => setAba('estudo')}>📚 Estudo</button>
      </header>

      <div className="planejamento-troca fin-meses" role="group" aria-label="Mês do ano">
        {mesesAno.map((m) => (
          <button key={m} aria-pressed={mes === m} data-atual={m === mesAtual || undefined} onClick={() => setMes(m)}>
            {nomeMes(m).replace(/ \d{4}$/, '')}{m === mesAtual ? ' · atual' : ''}
          </button>
        ))}
      </div>

      {aba !== 'principal' && (
      <section className="fin-sobra" aria-label={`Sobra prevista em ${nomeMes(mes)}`}>
        <small>Sobra depois das contas · {nomeMes(mes)}</small>
        <b data-negativo={sobra < 0 || undefined}>{real(sobra)}</b>
        <p>
          {mes === '2027-01' ? 'Saldo atual' : 'Saldo de partida'} <strong>{real(saldoAnterior)}</strong> + entra <strong>{real(entraClientes + entradasExtras)}</strong> ·
          contas <strong>{real(saiComprometido)}</strong>
          {totalGastos > 0 ? <> · custos Pix falados <strong>{real(totalGastos)}</strong></> : null}
          {' '}= sobra. Guardar metade: <strong>{real(guardarMetade)}</strong> · tua livre: <strong>{real(livreMetade)}</strong>.
        </p>
        <span className="fin-sobra-barra" aria-hidden><i style={{ width: `${pctSai}%` }} /></span>
        <em>{Math.round(pctSai)}% do que entra já tem destino</em>
      </section>
      )}
      {erroAcao && <p className="fin-erro" role="alert">{erroAcao}</p>}

      <div className="planejamento-troca fin-abas" role="group" aria-label="Parte das finanças">
        {([['principal', 'Visão geral'], ['fixas', 'Dívidas e detalhes'], ['ano', 'Planilha do ano'], ['guardar', 'Guardar']] as const).map(([id, rotulo]) => (
          <button key={id} aria-pressed={aba === id} onClick={() => setAba(id)}>{rotulo}</button>
        ))}
      </div>

      {aba === 'principal' && (<>
      {saldoAtualBox}
      <section className="fin-cards" aria-label={`Resumo de ${nomeMes(mes)}`}>
        <div className="fin-card" data-tipo="entra"><small>Entra no mês</small><b>{real(entraClientes + entradasExtras)}</b><em>{recebidoTotal > 0 ? `já recebido ${real(recebidoTotal)}` : 'previsto dos clientes'}</em></div>
        <div className="fin-card" data-tipo="pix"><small>Saiu no Pix</small><b>{real(saiuPix)}</b><em>contas pagas + custos falados</em></div>
        <div className="fin-card" data-tipo="cartao"><small>Cartão do mês</small><b>{real(saiuCartao)}</b><em>fatura fecha dia 09{totalCreditoFalado > 0 ? ` · falado ${real(totalCreditoFalado)} cai na próxima` : ''}</em></div>
        <div className="fin-card" data-tipo="contas"><small>Contas pagas</small><b>{contasPagasQtd} de {contasQtd}</b><em>{faltaPagar > 0 ? `falta pagar ${real(faltaPagar)} no Pix` : 'tudo pago ✓'}</em></div>
      </section>
      <p className="fin-sobra-linha">Sobra prevista em {nomeMes(mes).replace(/ \d{4}$/, '')}: <b data-negativo={sobra < 0 || undefined}>{real(sobra)}</b> · guardar metade <b>{real(guardarMetade)}</b> · tua livre <b>{real(livreMetade)}</b></p>
      <button type="button" className="fin-fluxo-btn" onClick={() => setAba('fluxo')}>Fluxo de {nomeMes(mes).replace(/ \d{4}$/, '')} — dia a dia, detalhado →</button>
      <Secao titulo={`Gráfico do ano ${anoGrafico} — sobra de cada mês`}>
        <p className="fin-nota-rodape">É o principal: cada barra é a sobra daquele mês depois de tudo. Me falou um gasto, ele entra aqui — Pix desconta no mês, cartão desconta no mês seguinte, na fatura. Toca numa barra pra ver aquele mês.</p>
        <div className="fin-grafico" role="group" aria-label="Sobra prevista por mês">
          {graficoAno.map((m) => (
            <button key={m.chave} type="button" className="fin-barra-mes" aria-pressed={mes === m.chave} data-atual={m.chave === mesAtual || undefined} onClick={() => setMes(m.chave)} aria-label={`${m.rotulo}: sobra ${real(m.sobraAtual)}`}>
              <span className="fin-barra-valor">{m.chave === mes ? real(m.sobraAtual) : ''}</span>
              <span className="fin-barra-trilho"><i data-negativo={m.sobraAtual < 0 || undefined} style={{ height: `${Math.max(4, (Math.abs(m.sobraAtual) / maiorBarra) * 100)}%` }} /></span>
              <span className="fin-barra-rotulo">{m.rotulo}</span>
            </button>
          ))}
        </div>
        {mesGrafico && <p className="fin-grafico-detalhe"><b>{nomeMes(mesGrafico.chave)}</b>: entra {real(mesGrafico.entra)} · fixas Pix {real(mesGrafico.fixasAno)} · cartão {real(mesGrafico.cartaoAno)}{mesGrafico.ajuste !== 0 ? <> · ajustes falados <b>{mesGrafico.ajuste > 0 ? '+' : '−'}{real(Math.abs(mesGrafico.ajuste))}</b></> : null} · sobra <b>{real(mesGrafico.sobraAtual)}</b> · guardar metade <b>{real(mesGrafico.guardarAtual)}</b></p>}
        <div className="fin-custo-form">
          <input inputMode="decimal" placeholder="R$ 0" value={custoValor} onChange={(e) => setCustoValor(soValor(e.target.value))} aria-label="Valor do gasto" />
          <input placeholder="Gastei com o quê?" value={custoDesc} onChange={(e) => setCustoDesc(e.target.value)} aria-label="Descrição do gasto" />
          <span className="fin-forma" role="group" aria-label="Forma de pagamento">
            <button type="button" aria-pressed={custoForma === 'pix'} onClick={() => setCustoForma('pix')}>Pix</button>
            <button type="button" aria-pressed={custoForma === 'credito'} onClick={() => setCustoForma('credito')}>Cartão</button>
          </span>
          <button type="button" className="fin-botao" disabled={ocupado === 'custo-pix' || numero(custoValor) <= 0} onClick={() => void lancarCustoPix()}>Lançar</button>
        </div>
        <p className="fin-nota-rodape">Ou só me fala no chat: “gastei tanto no Pix / no cartão” que eu lanço e o gráfico atualiza.</p>
      </Secao>

      <Secao titulo="Contas fixas">
        <ul className="fin-lista">
          {fixasPix.map((f) => linhaFixa(f, f.dia_vencimento ? `desconta dia ${f.dia_vencimento} · Pix` : 'Pix'))}
          {mae > 0 && (<li><span><b>Mãe</b><small>{mes === '2027-01' ? 'R$ 550 celular + R$ 260 Natal · metade dia 05, metade no fim do mês' : 'celular · metade dia 05, metade no fim do mês · última em mar/2027'}</small></span>{etiqueta('pix')}<strong>{real(mae)}</strong></li>)}
          {vinicius > 0 && (<li><span><b>Vinícius</b><small>dia 12 · dívida de janeiro</small></span>{etiqueta('pix')}<strong>{real(vinicius)}</strong></li>)}
        </ul>
        <div className="fin-total"><span><small>Total contas fixas · Pix</small><b>{real(totalContasPix)}</b></span><span><small>{faltaPagar > 0 ? 'Falta pagar' : 'Situação'}</small><b>{faltaPagar > 0 ? real(faltaPagar) : 'Tudo pago ✓'}</b></span></div>
        <p className="fin-nota-rodape">Cartão separado: fatura {fatura ? real(fatura.valor) : '—'} fecha dia 09{tenisCartao > 0 ? ` + tênis ${real(tenisCartao)} no cartão` : ''}. Assinatura e parcela do crédito moram dentro da fatura, não somam de novo.</p>
      </Secao>

      <Secao titulo="Entra dos clientes">
        <ul className="fin-lista">
          {CLIENTES_FIXOS.map((c) => {
            const valor = c.valor(mes)
            const recebido = recebidoDe(c.busca)
            return (<li key={c.nome}><span><b>{c.nome}</b><small>{c.detalhe(mes)} · {recebido > 0 ? `recebido ${real(recebido)} ✓` : 'previsto'}</small></span><span className="fin-dia">dia {String(c.dia(mes)).padStart(2, '0')}</span><strong className="fin-positivo">{real(valor)}</strong></li>)
          })}
          {entradasExtras > 0 && (<li><span><b>Extras lançados</b><small>fora dos fixos</small></span><strong className="fin-positivo">{real(entradasExtras)}</strong></li>)}
        </ul>
        <div className="fin-total"><span><small>Total que entra</small><b>{real(entraClientes + entradasExtras)}</b></span><span><small>Sequência</small><b>05 Boha · 10 Hosana · 11 Aline</b></span></div>
      </Secao>
      </>)}
      {false && (<>

      <Secao titulo={`Fluxo de ${nomeMes(mes).replace(/ \d{4}$/, '')} — dia a dia`}>
        {mes === '2027-01' && (
          <p className="fin-alerta">
            Começa do {mes === '2027-01' ? 'saldo atual' : 'saldo de partida'} que tu preencheu: <b>{real(saldoAnterior)}</b>.
            {aperto && <> O aperto é dia <b>{aperto?.dia}</b> ({aperto?.rotulo.toLowerCase()}): acumulado <b>{real(aperto?.acumulado ?? 0)}</b> depois de pagar a fatura que fecha dia 09. É o único aperto: dia 10 a Hosana entra e respira.</>}
          </p>
        )}
        <ul className="fin-fluxo">
          {fluxo.map((e, i) => (
            <li key={i} data-entra={e.valor > 0 || undefined}>
              <span className="fin-fluxo-dia">{String(e.dia).padStart(2, '0')}</span>
              <span className="fin-fluxo-rotulo">{e.rotulo}</span>
              <strong>{e.valor > 0 ? '+' : '−'}{real(Math.abs(e.valor))}</strong>
              <em data-negativo={e.acumulado < 0 || undefined}>{real(e.acumulado)}</em>
            </li>
          ))}
        </ul>
        <p className="fin-nota-rodape">Mãe metade dia 05, metade no fim do mês depois da Thaís. Comida de janeiro (R$ 400) vai no cartão e cai na fatura de fevereiro, sem descontar duas vezes.</p>
      </Secao>

      <Secao titulo="Recebimentos">
        <ul className="fin-lista">
          {CLIENTES_FIXOS.map((c) => {
            const valor = c.valor(mes)
            const recebido = recebidoDe(c.busca)
            const falta = Math.max(0, valor - recebido)
            return (
              <li key={c.nome}>
                <span>
                  <b>{c.nome}</b>
                  <small>{c.detalhe(mes)} · {recebido > 0 ? `recebido ${real(recebido)}${falta > 0 ? ` · falta ${real(falta)}` : ' ✓'}` : 'previsto'}</small>
                </span>
                <span className="fin-dia">dia {String(c.dia(mes)).padStart(2,'0')}</span><strong className="fin-positivo">{real(valor)}</strong>
              </li>
            )
          })}
          {entradasExtras > 0 && (
            <li><span><b>Extras lançados</b><small>fora dos fixos, pelo chat</small></span><strong className="fin-positivo">{real(entradasExtras)}</strong></li>
          )}
        </ul>
        <div className="fin-total"><span><small>Total que entra</small><b>{real(entraClientes + entradasExtras)}</b></span><span><small>Sequência</small><b>05 Boha · 10 Hosana · 11 Aline</b></span></div>
      </Secao>

      </>)}
      {aba === 'fixas' && (<>

      <Secao titulo="Contas fixas · Pix">
        <p className="fin-nota-rodape">Contas fixas e Pix descontando no dia de cada uma. É o Pix que paga as contas; comida vai no cartão.</p>
        <ul className="fin-lista">
          {fixasPix.map((f) => linhaFixa(f, f.dia_vencimento ? `desconta dia ${f.dia_vencimento}` : 'sem vencimento'))}
          {mae > 0 && (
            <li>
              <span><b>Mãe</b><small>{mes === '2027-01' ? 'R$ 550 celular + R$ 260 Natal/investimento · metade dia 05, metade no fim do mês' : 'celular · metade dia 05, metade no fim do mês · última em mar/2027'}</small></span>
              {etiqueta('pix')}<strong>{real(mae)}</strong>
            </li>
          )}
          {vinicius > 0 && (
            <li><span><b>Vinícius</b><small>dia 12 · dívida de janeiro</small></span>{etiqueta('pix')}<strong>{real(vinicius)}</strong></li>
          )}
        </ul>
        <div className="fin-total"><span><small>Total no Pix</small><b>{real(totalPix + mae + vinicius)}</b></span><span><small>Sobra depois do Pix</small><b>{real(entraClientes + entradasExtras - totalPix - mae - vinicius)}</b></span></div>
      </Secao>

      <Secao titulo="Cartão · diferenciado">
        <div className="fin-cartao-regra">
          <b>A fatura fecha dia 09.</b>
          <span>Pagou a fatura, libera o limite — mas nesse ciclo não gasta mais no cartão depois do fechamento (dia 09/10). Comida entra no ciclo seguinte e cai na fatura do mês que vem.</span>
        </div>
        <ul className="fin-lista">
          {fatura && (
            <li>
              <span><b>Fatura do cartão</b><small>{fatura.nota} · já inclui assinaturas e parcelas do crédito</small></span>
              {etiqueta('credito')}<strong>{real(fatura.valor)}</strong>
            </li>
          )}
          {mes === '2027-01' && (
            <li><span><b>Comida no cartão</b><small>R$ 100/semana · usa o limite liberado e cai na fatura de fevereiro (R$ 880,15), sem descontar duas vezes</small></span>{etiqueta('credito')}<strong>{real(400)}</strong></li>
          )}
          {creditoForaFatura.map((f) => linhaFixa(f, 'no crédito'))}
          {tenisCartao > 0 && (
            <li><span><b>Tênis · Mercado Livre</b><small>conta de cartão, já embutido no cartão — não desconta no Pix nem conta duas vezes. Parcela de janeiro fora da fatura de janeiro; de fevereiro em diante já dentro da fatura prevista</small></span>{etiqueta('credito')}<strong>{real(tenisCartao)}</strong></li>
          )}
          <li><span><b>Datas do cartão</b><small>dia 09 fecha e paga a fatura · pagou, libera {fatura ? real(fatura.valor) : 'o limite'} · depois do fechamento não gasta mais nesse ciclo · compra nova cai na fatura do mês seguinte</small></span><span className="fin-dia">dia 09</span></li>
          <li><span><b>Próximas faturas previstas</b><small>fev R$ 880,15 (contratado + comida de janeiro) · mar–abr R$ 250,65 · mai R$ 202,32 · jun R$ 154,83, parcela zero</small></span>{etiqueta('credito')}</li>
        </ul>
        <div className="fin-total"><span><small>Cartão do mês</small><b>{real((fatura?.valor ?? 0) + totalCreditoFora + tenisCartao)}</b></span><span><small>Fecha e paga</small><b>dia 09</b></span></div>
        {mes >= '2027-01' && (
          <p className="fin-nota-rodape">
            Saíram da conta: {SAIRAM.map((x) => `${x.nome} (${x.nota})`).join(' · ')}.
            {creditoNaFatura.length > 0 && <> Dentro da fatura: {creditoNaFatura.map((f) => f.nome).join(', ')}.</>}
          </p>
        )}
      </Secao>

      <Secao titulo="Dívidas e parcelas">
        <p className="fin-nota-rodape">O que ainda deve e quando acaba. Parcela de cartão mora dentro da fatura — aqui é pra enxergar o fim, não soma de novo na sobra.</p>
        <ul className="fin-lista">
          {vinicius > 0 && (
            <li><span><b>Vinícius · {real(100)}</b><small>dia 12 de janeiro · no Pix, conta uma vez só nas fixas</small></span>{etiqueta('pix')}<strong>{real(100)}</strong></li>
          )}
          <li><span><b>Celular da mãe · {real(550)}/mês</b><small>metade dia 05, metade no fim do mês · última em março/2027 · janeiro soma R$ 260 do Natal, total R$ 810</small></span>{etiqueta('pix')}</li>
          <li><span><b>Refinanciamento · {real(154.5)}/mês</b><small>dentro da fatura do cartão · termina em fevereiro/2027</small></span>{etiqueta('credito')}</li>
          <li><span><b>Manual (cabelo) · {real(75)}/mês</b><small>dentro da fatura do cartão · termina em fevereiro/2027</small></span>{etiqueta('credito')}</li>
          <li><span><b>Mercado Livre · {real(47.49)}/mês</b><small>dentro da fatura · última parcela em maio/2027 · o tênis ({real(48.33)}) está embutido aqui, conta de cartão, nunca no Pix nem duas vezes</small></span>{etiqueta('credito')}</li>
          <li><span><b>Assinaturas limpas · {real(154.83)}/mês</b><small>dentro da fatura · Stoqui 59 (decisão com a Aline) · Claro Flex 39,99 · Google 23,99 · Spotify 23,90 · iFood Club 7,95 · junho, parcela zero</small></span>{etiqueta('credito')}</li>
          {dividasAbertas.map((d) => (
            <li key={d.id}><span><b>{d.nome}</b><small>registrada no Hub{d.parcela > 0 ? ` · parcela ${real(d.parcela)}` : ''}</small></span><strong>{real(d.saldo)}</strong></li>
          ))}
        </ul>
      </Secao>

      <Secao titulo="Panorama · hábitos com nomes">
        <ul className="fin-lista">
          <li><span><b>Delivery picado é o vazamento nº 1</b><small>iFood / Recanto Nordestino R$ 13–19 quase todo dia, Pix e cartão · só novembro no cartão: R$ 244,45 em comida</small></span></li>
          <li><span><b>Transporte e mercado pingando</b><small>Uber/99 R$ 116,21 em novembro · Lopes, Kacula, Assaí picado · saques = passagem de ônibus</small></span></li>
          <li><span><b>Fixas no Pix: R$ 1.464/mês</b><small>aluguel 575 · celular da mãe 550 (acaba em março) · Enel 145 · wifi 109 · Sabesp 85</small></span></li>
          <li><span><b>Consenso de como deve ser</b><small>fixo + cartão primeiro · delivery com teto · nada de assinatura nova · metade da sobra guardada a partir de fevereiro</small></span></li>
        </ul>
      </Secao>

      <Secao titulo="Cartão caindo">
        <div className="fin-ent-meses" role="img" aria-label="Fatura do cartão: novembro 1.218, dezembro 1.002, janeiro 724 reais">
          {[
            { rotulo: 'Nov', total: 1218.66, nota: 'paga 06/11' },
            { rotulo: 'Dez', total: 1002.59, nota: 'paga 08/12' },
            { rotulo: 'Jan', total: 724.63, nota: 'vence 09/01' },
          ].map((m) => (
            <span key={m.rotulo}>
              <small>{m.rotulo} · Crédito</small>
              <b>{real(m.total)}</b>
              <i style={{ height: `${Math.max(18, (m.total / 1218.66) * 72)}px` }} aria-hidden />
              <em>{m.nota}</em>
            </span>
          ))}
        </div>
        <ul className="fin-lista">
          <li><span><b>Parcelas acabando</b><small>refinanciamento {real(154.5)} (4/4) e Manual {real(75)} (3/3) terminam em fevereiro · Mercado Livre {real(47.49)} última em maio (6/6) · junho, parcela zero</small></span></li>
          <li><span><b>Assinaturas limpas: {real(154.83)}/mês</b><small>Stoqui 59 (decisão com a Aline) · Claro Flex 39,99 · Google 23,99 · Spotify 23,90 · iFood Club 7,95 — Adobe e Wellhub fora</small></span></li>
          <li><span><b>Cartão no tempo, só o já contratado</b><small>fev R$ 480,15 (últimas do refinanciamento e Manual) · mar–abr R$ 250,65 · mai R$ 202,32 (última do ML) · jun R$ 154,83, parcela zero</small></span></li>
          <li><span><b>O vazamento é o delivery picado</b><small>R$ 13–19 quase todo dia, Pix e cartão. Não é um gasto grande: é o picado invisível comendo a sobra</small></span></li>
        </ul>
      </Secao>

      </>)}
      {false && (
      <Secao titulo={`Trilha de ${nomeMes(mes).replace(/ \d{4}$/, '')} — dia a dia`}>
        <p className="fin-nota-rodape">Plano tático na ordem do dinheiro: faz, marca, próximo. {trilhaCount} de {trilha.length} feitos{proximoPasso ? <> · próximo: <b>{proximoPasso?.titulo}</b></> : ' · mês fechado ✓'}.</p>
        <ol className="fin-trilha">
          {trilha.map((passo) => {
            const feito = !!trilhaFeita[passo.id]
            const proximo = proximoPasso?.id === passo.id
            return (
              <li key={passo.id} data-feito={feito || undefined} data-proximo={proximo || undefined}>
                <button type="button" className="fin-trilha-check" aria-pressed={feito} aria-label={`${feito ? 'Desmarcar' : 'Marcar feito'}: ${passo.titulo}`} onClick={() => alternarTrilha(passo.id)}>{feito ? '✓' : ''}</button>
                <span className="fin-fluxo-dia">{passo.dia}</span>
                <span><b>{passo.titulo}</b><small>{passo.detalhe}</small></span>
              </li>
            )
          })}
        </ol>
      </Secao>
      )}
      {aba === 'fixas' && (
      <Secao titulo="Custos Pix — o que tu vai falando">
        <p className="fin-lancar-chat">Gastou no Pix, me fala no chat ou lança aqui: entra nesta aba e desconta da sobra na hora. Gasto no crédito não desconta agora, cai na fatura do mês que vem.</p>
        <div className="fin-custo-form">
          <input inputMode="decimal" placeholder="R$ 0" value={custoValor} onChange={(e) => setCustoValor(soValor(e.target.value))} aria-label="Valor do custo no Pix" />
          <input placeholder="Com o quê? ex.: mercado, ônibus" value={custoDesc} onChange={(e) => setCustoDesc(e.target.value)} aria-label="Descrição do custo" />
          <button type="button" className="fin-botao" disabled={ocupado === 'custo-pix' || numero(custoValor) <= 0} onClick={() => void lancarCustoPix()}>Lançar</button>
        </div>
        <div className="fin-total"><span><small>Custos Pix do mês</small><b>{real(totalGastos)}</b></span><span><small>Sobra depois deles</small><b>{real(sobra)}</b></span></div>
        {custosPix.length === 0 ? <p className="vazio">Nenhum custo Pix lançado em {nomeMes(mes)} ainda.</p> : (
          <ul className="fin-lista">
            {custosPix.map((g) => (
              <li key={g.id}>
                <span><b>{g.descricao || nomeCat(g.categoria_id) || 'Gasto'}</b><small>{g.dia.slice(8)}/{g.dia.slice(5, 7)}{nomeCat(g.categoria_id) ? ` · ${nomeCat(g.categoria_id)}` : ''}{duplicado(g) ? ' · fixa já contada' : ''}</small></span>
                {etiqueta(g.pagamento)}
                <strong>{real(g.valor)}</strong>
              </li>
            ))}
          </ul>
        )}
        {custosCredito.length > 0 && (
          <p className="fin-nota-rodape">No crédito este mês: {real(totalCreditoFalado)} — não desconta da sobra agora, cai na fatura seguinte.</p>
        )}
        {dividasAbertas.length > 0 && (
          <p className="fin-nota-rodape">Dívidas registradas: {dividasAbertas.map((d) => `${d.nome} ${real(d.saldo)}`).join(' · ')}.</p>
        )}
      </Secao>
      )}
      {aba === 'guardar' && (
      <Secao titulo="Guardar — metade da sobra">
        <div className="fin-guardar">
          <small>Regra: sempre metade do que sobrou depois das contas</small>
          <b>{real(guardarMetade)}</b>
          <p>Sobra depois das contas em {nomeMes(mes)}: <strong>{real(sobra)}</strong>. Metade guarda ({real(guardarMetade)}), metade é tua livre ({real(livreMetade)}).{mes === '2027-01' ? ' Janeiro: metade de R$ 209,12.' : ''}</p>
          {guardadoMes > 0 && <p>Já registrado como guardado neste mês: <strong>{real(guardadoMes)}</strong>.</p>}
          <button type="button" className="fin-botao" disabled={ocupado === 'guardar' || guardarMetade <= 0 || metas.length === 0 || guardadoMes >= guardarMetade} onClick={() => void guardarAgora()}>
            {guardadoMes >= guardarMetade && guardarMetade > 0 ? 'Metade guardada ✓' : 'Guardar metade agora'}
          </button>
          {metas.length === 0 && <p className="fin-nota-rodape">Sem meta cadastrada pra registrar o aporte — o valor pra guardar é esse aí de cima.</p>}
        </div>
        <ul className="fin-lista">
          <li><span><b>Como a conta fecha</b><small>{mes === '2027-01' ? 'saldo atual' : 'saldo de partida'} {real(saldoAnterior)} + entra {real(entraClientes + entradasExtras)} − contas {real(saiComprometido)} − custos Pix {real(totalGastos)} = sobra {real(sobra)}</small></span></li>
          <li><span><b>Quando guardar</b><small>no fim do mês, depois da última conta — ou separa metade de cada sobra que aparecer. O que não pode é gastar a metade guardada.</small></span></li>
        </ul>
      </Secao>
      )}
      {aba === 'ano' && (
      <Secao titulo="Ano 2027 · meses lado a lado">
        <p className="fin-nota-rodape">Do jeito da tua planilha: blocos sempre na mesma ordem, total embaixo de cada bloco, sobra depois das fixas e SOBRA final. Rola pro lado pra ver o ano. Meses futuros são estimativa do já conhecido. Janeiro parte do saldo atual de {real(SALDO_29_12)}: sobra {real(anoComAcumulado[0].sobraAno)}, guardar metade {real(anoComAcumulado[0].guardarAno)}. Fevereiro entra {real(4100)} com a Boha a {real(2500)}.</p>
        <div className="fin-grade-wrap">
          <table className="fin-grade" aria-label="Grade anual de 2027, meses lado a lado">
            <thead>
              <tr>
                <th scope="col" className="fin-grade-rotulo">2027</th>
                {anoComAcumulado.map((m) => (
                  <th key={m.chave} scope="col" data-atual={m.chave === mes || undefined}>{m.rotulo}{m.chave === '2027-01' ? ' · travessia' : ''}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {linhasAno.map((linha) => linha.bloco ? (
                <tr key={linha.rotulo} className="fin-grade-bloco"><th scope="row" colSpan={13}>{linha.rotulo}</th></tr>
              ) : (
                <tr key={linha.rotulo} data-total={linha.total || undefined} data-destaque={linha.destaque || undefined}>
                  <th scope="row" className="fin-grade-rotulo">{linha.rotulo}</th>
                  {anoComAcumulado.map((m) => {
                    const v = linha.valor(m)
                    return <td key={m.chave} data-atual={m.chave === mes || undefined}>{v == null ? '—' : real(v)}</td>
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="fin-nota-rodape">Tênis é cartão: em janeiro a parcela de {real(48.33)} está fora da fatura e entra uma vez na linha dele; de fevereiro em diante já está dentro da fatura prevista. Comida de janeiro ({real(400)}) já está na fatura de fevereiro ({real(880.15)}); a reserva de {real(500)}/mês de fevereiro em diante é comida/transporte variável fora da fatura. Guardando metade todo mês, o acumulado fecha o ano em {real(anoComAcumulado[11].acumulado)} (estimativa, sem extras nem Johnny).</p>
      </Secao>
      )}

      <details className="fin-antigas">
        <summary>Telas antigas</summary>
        <nav aria-label="Telas antigas de finanças">
          <Link to="/financas/mes">Mês</Link>
          <Link to="/financas/fixas">Fixas</Link>
          <Link to="/financas/freio">Freio</Link>
          <Link to="/financas/dividas">Dívidas</Link>
          <Link to="/financas/metas">Metas</Link>
        </nav>
      </details>
      {elemento}
    </div>
  )
}
