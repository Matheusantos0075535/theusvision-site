import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Secao } from '../../../components/compartilhado/ShellModulo'
import { useDesfazer } from '../../../components/ui/Desfazer'
import { semAcento } from '../../../lib/rotaDestino'
import { tocar } from '../../../lib/som'
import { supabase } from '../../../lib/supabase'
import { real, rotuloPagamento, useFin, valeNoMes, parcelaNoMes, type Pagamento } from '../dados'
import './resumo.css'
import { Entendimento } from './Entendimento'

/**
 * Finanças enxuta aprovada 2026-12-29: só pra ver.
 * Entra por cliente · sai previsto no mês · dívidas com parcelas restantes.
 * Sem selo de origem inventado (não há coluna origem; migração ficou fora).
 * Telas antigas são limbo: um link discreto no rodapé, nada apagado.
 */
const CLIENTES_FIXOS = [
  { nome: 'Boha Fitness', busca: 'boha', valor: (mes: string) => (mes >= '2027-02' ? 2500 : 1500), detalhe: (mes: string) => (mes >= '2027-02' ? '7º dia útil · vigência nova' : '7º dia útil · R$ 2.500 a partir de fev/2027') },
  { nome: 'Estrelar Perfumaria', busca: 'estrelar', valor: () => 700, detalhe: () => 'dia 11' },
  { nome: 'Dra. Hosana Moura', busca: 'hosana', valor: () => 600, detalhe: () => '~dia 16' },
  { nome: 'Thaís', busca: 'thais', valor: () => 300, detalhe: () => 'fim do mês' },
]

export function Resumo() {
  const { hoje, lancamentos, fixas, pagas, dividas, categorias, escrever } = useFin()
  const mes = hoje.slice(0, 7)
  const [filtro, setFiltro] = useState<'todos' | Pagamento>('todos')
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [erroAcao, setErroAcao] = useState('')
  const { mostrar, elemento } = useDesfazer()

  const entraClientes = CLIENTES_FIXOS.reduce((t, c) => t + c.valor(mes), 0)
  const entradasMes = lancamentos.filter((l) => l.tipo === 'entrada' && l.dia.startsWith(mes))
  const recebidoDe = (busca: string) =>
    entradasMes.filter((l) => semAcento(l.descricao ?? '').includes(busca)).reduce((t, l) => t + l.valor, 0)

  const fixasMes = fixas.filter((f) => valeNoMes(f, mes))
  const pagasMes = new Set(pagas.filter((p) => p.mes === mes).map((p) => p.fixa_id))
  const totalFixas = fixasMes.reduce((t, f) => t + f.valor, 0)
  // Dupla contagem identificável: gasto lançado com nome+valor de fixa já
  // paga não entra de novo no "sai" (a fixa já contou).
  const duplicado = (g: (typeof lancamentos)[number]) =>
    fixasMes.some((f) => pagasMes.has(f.id) && f.valor === g.valor &&
      (semAcento(g.descricao ?? '').includes(semAcento(f.nome)) || semAcento(f.nome).includes(semAcento(g.descricao ?? '§'))))
  const gastosTodosMes = lancamentos.filter((l) => l.tipo === 'gasto' && l.dia.startsWith(mes))
  const totalGastos = gastosTodosMes.filter((g) => !duplicado(g)).reduce((t, g) => t + g.valor, 0)
  const saiMes = totalFixas + totalGastos

  // Cartão do mês: gastos no crédito já lançados (fixa paga não conta 2x).
  const totalCartao = gastosTodosMes.filter((g) => g.pagamento === 'credito' && !duplicado(g)).reduce((t, g) => t + g.valor, 0)
  const totalPorForma = (p: Pagamento) =>
    gastosTodosMes.filter((g) => g.pagamento === p && !duplicado(g)).reduce((t, g) => t + g.valor, 0)

  const dividasAbertas = dividas.filter((d) => d.saldo > 0)
  const dividasRestantes = dividasAbertas.reduce((t, d) => t + d.saldo, 0)
  const parcelasFaltam = dividasAbertas.reduce((t, d) => t + (d.parcela > 0 ? Math.ceil(Math.max(0, d.saldo) / d.parcela) : 0), 0)
  const gastosMes = gastosTodosMes.filter((l) => filtro === 'todos' || l.pagamento === filtro)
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

  const pagarParcela = async (d: (typeof dividas)[number]) => {
    if (ocupado || d.parcela <= 0) return
    setOcupado(d.id); setErroAcao('')
    const novoSaldo = Math.max(0, Math.round((d.saldo - d.parcela) * 100) / 100)
    const e = await escrever(supabase.from('fin_dividas').update({ saldo: novoSaldo }).eq('id', d.id))
    setOcupado(null)
    if (e) { tocar('erro'); setErroAcao(`Não consegui baixar a parcela de ${d.nome}. Tenta de novo.`); return }
    tocar(novoSaldo === 0 ? 'recorde' : 'marcar')
    mostrar(`Parcela paga: ${d.nome}`, () => {
      void escrever(supabase.from('fin_dividas').update({ saldo: d.saldo }).eq('id', d.id))
    })
  }

  return (
    <div className="pt-tela">
      <header className="fin-cabeca">
        <p className="fin-kicker">Central · Finanças</p>
        <h1 className="fin-h1">Finanças</h1>
      </header>
      <div className="fin-resumo">
        <span><small>Entra dos clientes</small><b>{real(entraClientes)}</b><em>clientes fixos</em></span>
        <span><small>Sai no mês (previsto)</small><b>{real(saiMes)}</b><em>fixas {real(totalFixas)} + cartão {real(totalCartao)}</em></span>
        <span><small>Dívidas restantes</small><b>{real(dividasRestantes)}</b><em>{parcelasFaltam} parcelas que faltam</em></span>
      </div>
      {erroAcao && <p className="fin-erro" role="alert">{erroAcao}</p>}

      <Secao titulo="1 · Recebimentos">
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
                <strong>{real(valor)}</strong>
              </li>
            )
          })}
        </ul>
      </Secao>

      <Secao titulo="2 · Contas fixas">
        {fixasMes.length === 0 ? <p className="vazio">Nenhuma conta fixa registrada ainda.</p> : (
          <ul className="fin-lista">
            {fixasMes.map((f) => {
              const paga = pagasMes.has(f.id)
              const parc = parcelaNoMes(f, mes)
              return (
                <li key={f.id} className={paga ? 'fin-item feito' : 'fin-item executavel'}>
                  <span>
                    <b>{f.nome}</b>
                    <small>{f.dia_vencimento ? `vence dia ${f.dia_vencimento}` : 'sem vencimento'}{parc ? ` · parcela ${parc.n} de ${parc.total}` : ''}</small>
                  </span>
                  {etiqueta(f.pagamento)}
                  <strong>{real(f.valor)}</strong>
                  <button data-sem-som className="fin-botao" disabled={ocupado === f.id} onClick={() => void alternarFixa(f.id, f.nome, paga)}>{paga ? 'Pago ✓' : 'Paguei'}</button>
                </li>
              )
            })}
          </ul>
        )}
        <div className="fin-total">
          <span><small>Total fixas</small><b>{real(totalFixas)}</b></span>
          <span><small>Fixas + cartão</small><b>{real(totalFixas + totalCartao)}</b></span>
        </div>
      </Secao>

      <Secao titulo="3 · Gastos Pix ou crédito">
        <div className="planejamento-troca" role="group" aria-label="Filtrar por pagamento">
          {(['todos', 'pix', 'credito', 'debito'] as const).map((f) => (
            <button key={f} aria-pressed={filtro === f} onClick={() => setFiltro(f)}>{f === 'todos' ? 'Todos' : rotuloPagamento(f)}</button>
          ))}
        </div>
        <p className="fin-totais-forma">
          {(['pix', 'credito', 'debito'] as const).map((p) => (
            <span key={p}>{rotuloPagamento(p)} <b>{real(totalPorForma(p))}</b></span>
          ))}
        </p>
        <p className="fin-lancar-chat">Lançamento é pelo chat — me fala o gasto que eu registro.</p>
        {gastosMes.length === 0 ? <p className="vazio">{filtro === 'todos' ? 'Nenhum gasto lançado esse mês.' : `Nenhum gasto no ${rotuloPagamento(filtro)} esse mês.`}</p> : (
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
      </Secao>

      <Secao titulo="4 · Dívidas">
        {dividasAbertas.length === 0 ? <p className="vazio">Nenhuma dívida em aberto.</p> : (
          <ul className="fin-lista">
            {dividasAbertas.map((d) => {
              const faltam = d.parcela > 0 ? Math.ceil(Math.max(0, d.saldo) / d.parcela) : null
              const pct = d.original > 0 ? Math.min(100, Math.max(0, ((d.original - d.saldo) / d.original) * 100)) : 0
              return (
                <li key={d.id} className="fin-divida executavel">
                  <span>
                    <small>{d.nome}</small>
                    <b className="fin-divida-faltam">{faltam != null ? `faltam ${faltam} parcelas` : real(Math.max(0, d.saldo))}</b>
                    <small>{real(Math.max(0, d.saldo))} restantes{faltam != null ? ` · parcela de ${real(d.parcela)}` : ''}</small>
                  </span>
                  {d.parcela > 0 && (
                    <button data-sem-som className="fin-botao" disabled={ocupado === d.id} onClick={() => void pagarParcela(d)}>Paguei parcela</button>
                  )}
                  <span className="fin-barra" aria-hidden><i style={{ width: `${pct}%` }} /></span>
                </li>
              )
            })}
          </ul>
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
