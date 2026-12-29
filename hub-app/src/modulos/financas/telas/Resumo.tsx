import { useState } from 'react'
import { Secao } from '../../../components/compartilhado/ShellModulo'
import { useDesfazer } from '../../../components/ui/Desfazer'
import { supabase } from '../../../lib/supabase'
import { real, rotuloPagamento, useFin, useResumoDoMes, valeNoMes, parcelaNoMes, type Pagamento } from '../dados'
import './resumo.css'

/**
 * Finanças enxuta aprovada 2026-12-29: só pra ver.
 * Entra por cliente · sai no mês · dívidas com parcelas restantes.
 * Lançamento é falando com o Muse no chat (ele categoriza e grava em
 * fin_lancamentos com etiqueta Pix/Crédito). Telas antigas são limbo
 * (rota direta, sem aba), nada apagado.
 */
const CLIENTES_FIXOS = [
  { nome: 'Boha Fitness', valor: 1500, detalhe: '7º dia útil · R$ 2.500 em fevereiro' },
  { nome: 'Estrelar Perfumaria', valor: 700, detalhe: 'dia 11' },
  { nome: 'Dra. Hosana Moura', valor: 600, detalhe: '~dia 16' },
  { nome: 'Thaís', valor: 300, detalhe: 'fim do mês' },
]

export function Resumo() {
  const { hoje, lancamentos, fixas, pagas, dividas, categorias, escrever } = useFin()
  const mes = hoje.slice(0, 7)
  const r = useResumoDoMes(mes)
  const [filtro, setFiltro] = useState<'todos' | Pagamento>('todos')
  const { mostrar, elemento } = useDesfazer()
  const entraClientes = CLIENTES_FIXOS.reduce((t, c) => t + c.valor, 0)
  const saiMes = r.totalFixas + r.totalGastos
  const dividasAbertas = dividas.filter((d) => d.saldo > 0)
  const dividasRestantes = dividasAbertas.reduce((t, d) => t + d.saldo, 0)
  const gastosMes = lancamentos.filter((l) => l.tipo === 'gasto' && l.dia.startsWith(mes) && (filtro === 'todos' || l.pagamento === filtro))
  const fixasMes = fixas.filter((f) => valeNoMes(f, mes))
  const pagasMes = new Set(pagas.filter((p) => p.mes === mes).map((p) => p.fixa_id))
  const nomeCat = (id: string | null) => categorias.find((c) => c.id === id)?.nome ?? ''

  const alternarFixa = async (id: string, nome: string, paga: boolean) => {
    const e = await escrever(paga
      ? supabase.from('fin_fixas_pagas').delete().eq('fixa_id', id).eq('mes', mes)
      : supabase.from('fin_fixas_pagas').insert({ fixa_id: id, mes }))
    if (!e) mostrar(paga ? `Reaberto: ${nome}` : `Paguei: ${nome}`, () => {
      void escrever(paga
        ? supabase.from('fin_fixas_pagas').insert({ fixa_id: id, mes })
        : supabase.from('fin_fixas_pagas').delete().eq('fixa_id', id).eq('mes', mes))
    })
  }

  return (
    <div className="pt-tela">
      <div className="fin-tres">
        <span><small>Entra dos clientes</small><b>{real(entraClientes)}</b></span>
        <span><small>Sai no mês</small><b>{real(saiMes)}</b></span>
        <span><small>Dívidas restantes</small><b>{real(dividasRestantes)}</b></span>
      </div>

      <Secao titulo="Recebimentos">
        <ul className="fin-lista">
          {CLIENTES_FIXOS.map((c) => (
            <li key={c.nome}><span><b>{c.nome}</b><small>{c.detalhe}</small></span><strong>{real(c.valor)}</strong></li>
          ))}
        </ul>
      </Secao>

      <Secao titulo="Contas fixas">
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
                  {f.pagamento && <em className="fin-etiqueta">{rotuloPagamento(f.pagamento)}</em>}
                  <strong>{real(f.valor)}</strong>
                  <button className="fin-botao" onClick={() => void alternarFixa(f.id, f.nome, paga)}>{paga ? 'Pago ✓' : 'Paguei'}</button>
                </li>
              )
            })}
          </ul>
        )}
      </Secao>

      <Secao titulo="Gastos do mês">
        <div className="planejamento-troca" role="group" aria-label="Filtrar por pagamento">
          {(['todos', 'pix', 'credito'] as const).map((f) => (
            <button key={f} aria-pressed={filtro === f} onClick={() => setFiltro(f)}>{f === 'todos' ? 'Todos' : rotuloPagamento(f)}</button>
          ))}
        </div>
        {gastosMes.length === 0 ? <p className="vazio">{filtro === 'todos' ? 'Nenhum gasto lançado esse mês.' : `Nenhum gasto no ${rotuloPagamento(filtro)} esse mês.`}</p> : (
          <ul className="fin-lista">
            {gastosMes.map((g) => (
              <li key={g.id}>
                <span><b>{g.descricao || nomeCat(g.categoria_id) || 'Gasto'}</b><small>{g.dia.slice(8)}/{g.dia.slice(5, 7)}{nomeCat(g.categoria_id) ? ` · ${nomeCat(g.categoria_id)}` : ''} · via chat</small></span>
                {g.pagamento && <em className="fin-etiqueta">{rotuloPagamento(g.pagamento)}</em>}
                <strong>{real(g.valor)}</strong>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao titulo="Dívidas">
        {dividasAbertas.length === 0 ? <p className="vazio">Nenhuma dívida em aberto.</p> : (
          <ul className="fin-lista">
            {dividasAbertas.map((d) => {
              const faltam = d.parcela > 0 ? Math.ceil(Math.max(0, d.saldo) / d.parcela) : null
              const pct = d.original > 0 ? Math.min(100, Math.max(0, ((d.original - d.saldo) / d.original) * 100)) : 0
              return (
                <li key={d.id} className="fin-divida">
                  <span><b>{d.nome}</b><small>{faltam != null ? `faltam ${faltam} parcelas de ${real(d.parcela)}` : `parcela ${real(d.parcela)}`}</small></span>
                  <strong>{real(Math.max(0, d.saldo))}</strong>
                  <span className="fin-barra" aria-hidden><i style={{ width: `${pct}%` }} /></span>
                </li>
              )
            })}
          </ul>
        )}
      </Secao>
      {elemento}
    </div>
  )
}
