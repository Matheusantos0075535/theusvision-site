import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Secao } from '../../../components/compartilhado/ShellModulo'
import { useDesfazer } from '../../../components/ui/Desfazer'
import { semAcento } from '../../../lib/rotaDestino'
import { tocar } from '../../../lib/som'
import { supabase } from '../../../lib/supabase'
import { nomeMes, real, rotuloPagamento, somarMeses, useFin, valeNoMes, parcelaNoMes, type Pagamento } from '../dados'
import './resumo.css'
import { Entendimento } from './Entendimento'

/**
 * Finanças refeita 2026-12-30 (ele não curtiu a anterior: não ajudava).
 * Responde em ordem: quanto sobra, o fluxo até o dinheiro entrar,
 * quanto entra por cliente, quanto sai comprometido, o cartão caindo.
 * Base real: análise Pix + cartão 29/12 (out–dez/2026) + fixas do banco.
 * Sem dupla contagem: assinatura/parcela no crédito mora dentro da fatura;
 * só o Tênis Mizuno (fora da fatura Itaú) soma separado.
 */
const CLIENTES_FIXOS = [
  { nome: 'Boha Fitness', busca: 'boha', valor: (mes: string) => (mes >= '2027-02' ? 2500 : 1500), dia: (mes: string) => (mes === '2027-01' ? 12 : mes === '2027-02' ? 9 : 5), detalhe: (mes: string) => (mes >= '2027-02' ? '7º dia útil · valor novo' : '7º dia útil · R$ 2.500 a partir de fev/2027') },
  { nome: 'Estrelar Perfumaria', busca: 'estrelar', valor: () => 700, dia: () => 11, detalhe: () => 'dia 11 · os R$ 360 de tráfego entram e saem, não são renda' },
  { nome: 'Dra. Hosana Moura', busca: 'hosana', valor: () => 600, dia: () => 16, detalhe: () => '~dia 16 (confirmar)' },
  { nome: 'Thaís', busca: 'thais', valor: () => 300, dia: (mes: string) => (mes.endsWith('-02') ? 26 : 29), detalhe: () => 'fim do mês · variável, conto R$ 300' },
]

/** Fatura do cartão por mês (análise 29/12). Fev = só o já conhecido. */
const FATURA: Record<string, { valor: number; nota: string }> = {
  '2026-12': { valor: 1002.59, nota: 'paga 08/12' },
  '2027-01': { valor: 724.63, nota: 'vence 09/01 · parcial, fecha 02/01' },
  '2027-02': { valor: 431.82, nota: 'conhecido: últimas parcelas (refinanciamento 154,50 + Manual 75) + ML 47,49 + assinaturas limpas 154,83' },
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
  const { hoje, lancamentos, fixas, pagas, dividas, categorias, escrever } = useFin()
  const mesAtual = hoje.slice(0, 7)
  // No fim do mês, o que importa é o mês que vem.
  const [mes, setMes] = useState(() => (Number(hoje.slice(8)) >= 25 ? somarMeses(mesAtual, 1) : mesAtual))
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [erroAcao, setErroAcao] = useState('')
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
  // Sai da conta: fixas no Pix + fatura + mãe + crédito fora da fatura (Tênis).
  const fixasPix = fixasMes.filter((f) => f.pagamento === 'pix')
  const creditoForaFatura = fixasMes.filter((f) => f.pagamento === 'credito' && !saiu(f.nome) && semAcento(f.nome).includes('tenis'))
  const creditoNaFatura = fixasMes.filter((f) => f.pagamento === 'credito' && !saiu(f.nome) && !semAcento(f.nome).includes('tenis'))
  const totalPix = fixasPix.reduce((t, f) => t + f.valor, 0)
  const totalCreditoFora = creditoForaFatura.reduce((t, f) => t + f.valor, 0)
  const mae = mes <= MAE.ate ? MAE.valor : 0

  const duplicado = (g: (typeof lancamentos)[number]) =>
    fixasMes.some((f) => pagasMes.has(f.id) && f.valor === g.valor &&
      (semAcento(g.descricao ?? '').includes(semAcento(f.nome)) || semAcento(f.nome).includes(semAcento(g.descricao ?? '§'))))
  const gastosMes = lancamentos.filter((l) => l.tipo === 'gasto' && l.dia.startsWith(mes))
  const totalGastos = gastosMes.filter((g) => !duplicado(g)).reduce((t, g) => t + g.valor, 0)

  const saiComprometido = totalPix + (fatura?.valor ?? 0) + mae + totalCreditoFora
  const sobra = entraClientes + entradasExtras - saiComprometido - totalGastos
  const pctSai = entraClientes > 0 ? Math.min(100, (saiComprometido / entraClientes) * 100) : 0

  // Fluxo do mês: entra e sai por dia, acumulado a partir do saldo conhecido.
  type Evento = { dia: number; rotulo: string; valor: number }
  const eventos: Evento[] = [
    ...CLIENTES_FIXOS.map((c) => ({ dia: c.dia(mes), rotulo: `${c.nome} entra`, valor: c.valor(mes) })),
    ...fixasPix.filter((f) => f.dia_vencimento).map((f) => ({ dia: f.dia_vencimento as number, rotulo: f.nome, valor: -f.valor })),
    ...(fatura && mes !== '2026-12' ? [{ dia: 9, rotulo: 'Fatura do cartão', valor: -fatura.valor }] : []),
  ].sort((a, b) => a.dia - b.dia || b.valor - a.valor)
  let acumulado = mes === '2027-01' ? SALDO_29_12 : 0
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

  return (
    <div className="pt-tela">
      <header className="fin-cabeca">
        <p className="fin-kicker">Central · Finanças</p>
        <h1 className="fin-h1">Finanças</h1>
      </header>

      <div className="planejamento-troca fin-meses" role="group" aria-label="Mês">
        {[mesAtual, somarMeses(mesAtual, 1), somarMeses(mesAtual, 2)].map((m) => (
          <button key={m} aria-pressed={mes === m} onClick={() => setMes(m)}>{nomeMes(m).replace(/ \d{4}$/, '')}</button>
        ))}
      </div>

      <section className="fin-sobra" aria-label={`Sobra prevista em ${nomeMes(mes)}`}>
        <small>Sobra prevista · {nomeMes(mes)}</small>
        <b data-negativo={sobra < 0 || undefined}>{real(sobra)}</b>
        <p>
          Entra <strong>{real(entraClientes + entradasExtras)}</strong> dos clientes ·
          sai <strong>{real(saiComprometido)}</strong> comprometido
          {totalGastos > 0 ? <> · <strong>{real(totalGastos)}</strong> já lançado</> : null}.
          Antes de comida, transporte e delivery — é aí que a sobra mora ou vaza.
        </p>
        <span className="fin-sobra-barra" aria-hidden><i style={{ width: `${pctSai}%` }} /></span>
        <em>{Math.round(pctSai)}% do que entra já tem destino</em>
      </section>
      {erroAcao && <p className="fin-erro" role="alert">{erroAcao}</p>}

      <Secao titulo="Panorama · hábitos com nomes">
        <ul className="fin-lista">
          <li><span><b>Delivery picado é o vazamento nº 1</b><small>iFood / Recanto Nordestino R$ 13–19 quase todo dia, Pix e cartão · só novembro no cartão: R$ 244,45 em comida</small></span></li>
          <li><span><b>Transporte e mercado pingando</b><small>Uber/99 R$ 116,21 em novembro · Lopes, Kacula, Assaí picado · saques = passagem de ônibus</small></span></li>
          <li><span><b>Fixas no Pix: R$ 1.464/mês</b><small>aluguel 575 · celular da mãe 550 (acaba em março) · Enel 145 · wifi 109 · Sabesp 85</small></span></li>
          <li><span><b>Consenso de como deve ser</b><small>fixo + cartão primeiro · delivery com teto · nada de assinatura nova · metade da sobra guardada a partir de fevereiro</small></span></li>
        </ul>
      </Secao>

      <Secao titulo={`Fluxo de ${nomeMes(mes).replace(/ \d{4}$/, '')} — dia a dia`}>
        {mes === '2027-01' && (
          <p className="fin-alerta">
            Começa do saldo de 29/12: <b>{real(SALDO_29_12)}</b> no limite.
            {aperto && <> O aperto é dia <b>{aperto.dia}</b> ({aperto.rotulo.toLowerCase()}): acumulado <b>{real(aperto.acumulado)}</b> antes do Boha entrar dia 12. Segura o Pix até lá.</>}
          </p>
        )}
        <ul className="fin-fluxo">
          {fluxo.map((e, i) => (
            <li key={i} data-entra={e.valor > 0 || undefined}>
              <span className="fin-fluxo-dia">{String(e.dia).padStart(2, '0')}</span>
              <span className="fin-fluxo-rotulo">{e.rotulo}</span>
              <strong>{e.valor > 0 ? '+' : '−'}{real(Math.abs(e.valor))}</strong>
              {mes === '2027-01' && <em data-negativo={e.acumulado < 0 || undefined}>{real(e.acumulado)}</em>}
            </li>
          ))}
        </ul>
        <p className="fin-nota-rodape">Celular da mãe ({real(MAE.valor)}) entra no comprometido, mas sem dia certo não entra no fluxo. Tênis e assinaturas moram no cartão.</p>
      </Secao>

      <Secao titulo="Quanto entra">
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
                <strong className="fin-positivo">{real(valor)}</strong>
              </li>
            )
          })}
          {entradasExtras > 0 && (
            <li><span><b>Extras lançados</b><small>fora dos fixos, pelo chat</small></span><strong className="fin-positivo">{real(entradasExtras)}</strong></li>
          )}
        </ul>
      </Secao>

      <Secao titulo="Quanto sai comprometido">
        <ul className="fin-lista">
          {fixasPix.map((f) => linhaFixa(f, f.dia_vencimento ? `vence dia ${f.dia_vencimento}` : 'sem vencimento'))}
          {mae > 0 && (
            <li>
              <span><b>Celular da mãe</b><small>tua lista de fixos · última em mar/2027, depois some</small></span>
              {etiqueta('pix')}<strong>{real(mae)}</strong>
            </li>
          )}
          {fatura && (
            <li>
              <span>
                <b>Fatura do cartão</b>
                <small>{fatura.nota} · já inclui assinaturas e parcelas do crédito</small>
              </span>
              {etiqueta('credito')}<strong>{real(fatura.valor)}</strong>
            </li>
          )}
          {creditoForaFatura.map((f) => linhaFixa(f, 'no crédito, fora da fatura Itaú'))}
        </ul>
        <div className="fin-total">
          <span><small>Comprometido no Pix</small><b>{real(totalPix + mae)}</b></span>
          <span><small>Comprometido no cartão</small><b>{real((fatura?.valor ?? 0) + totalCreditoFora)}</b></span>
        </div>
        {mes >= '2027-01' && (
          <p className="fin-nota-rodape">
            Saíram da conta: {SAIRAM.map((s) => `${s.nome} (${s.nota})`).join(' · ')}.
            {creditoNaFatura.length > 0 && <> Dentro da fatura: {creditoNaFatura.map((f) => f.nome).join(', ')}.</>}
          </p>
        )}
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

      <Secao titulo="Lançado pelo chat">
        <p className="fin-lancar-chat">Me fala o gasto no chat que eu registro aqui e a sobra recalcula na hora.</p>
        {gastosMes.length === 0 ? <p className="vazio">Nenhum gasto lançado em {nomeMes(mes)} ainda.</p> : (
          <ul className="fin-lista">
            {gastosMes.map((g) => (
              <li key={g.id}>
                <span><b>{g.descricao || nomeCat(g.categoria_id) || 'Gasto'}</b><small>{g.dia.slice(8)}/{g.dia.slice(5, 7)}{nomeCat(g.categoria_id) ? ` · ${nomeCat(g.categoria_id)}` : ''}{duplicado(g) ? ' · fixa já contada' : ''}</small></span>
                {etiqueta(g.pagamento)}
                <strong>{real(g.valor)}</strong>
              </li>
            ))}
          </ul>
        )}
        {dividasAbertas.length > 0 && (
          <p className="fin-nota-rodape">Dívidas registradas: {dividasAbertas.map((d) => `${d.nome} ${real(d.saldo)}`).join(' · ')}.</p>
        )}
      </Secao>

      <Entendimento />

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
