import { useEffect, useState } from 'react'
import { Secao } from '../../../components/compartilhado/ShellModulo'
import { tocar } from '../../../lib/som'
import { supabase } from '../../../lib/supabase'

/**
 * Entendimento (29/12, enxugado 30/12): padrões dos 3 meses monitorados
 * e só as perguntas ainda abertas. As respondidas viraram regra e saíram
 * da cobrança — ficam resumidas no rodapé. Comparação: março/2027.
 */
const ABERTAS = [
  { id: 'mercado-pago', pergunta: 'Mercado Pago R$ 152,05 (07/11) — o que foi?', metodo: 'Crédito' },
  { id: 'mercado-livre', pergunta: 'Mercado Livre R$ 47,54 em 6x — comprou o quê?', metodo: 'Crédito' },
]
const RESPONDIDAS = 'Já respondido e virando regra: saques = passagem de ônibus · Joyce = freelas do site da loja dela · Império Drinks = lazer · Adobe cancelado · Claro Flex é teu · Goya/Okinalar = beleza pra casa · Manual = remédio pra cabelo · Wellhub não renova.'

const CHAVE = 'tv-fin-coletor'
const lerLocal = (): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Record<string, string> } catch { return {} }
}

export function Entendimento() {
  const [respostas, setRespostas] = useState<Record<string, string>>(lerLocal)
  const [rascunho, setRascunho] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState<string | null>(null)

  useEffect(() => {
    void supabase.from('dia_despejo').select('texto').eq('categoria', 'financas')
      .like('texto', 'Coletor finanças:%').then(({ data }) => {
        if (!data?.length) return
        setRespostas((atual) => {
          const novo = { ...atual }
          for (const linha of data as { texto: string }[]) {
            const m = linha.texto.match(/^Coletor finanças: \[([^\]]+)\] (.*)$/)
            if (m && !novo[m[1]]) novo[m[1]] = m[2]
          }
          try { localStorage.setItem(CHAVE, JSON.stringify(novo)) } catch { /* sem armazenamento */ }
          return novo
        })
      })
  }, [])

  const salvar = async (id: string) => {
    const texto = (rascunho[id] ?? '').trim()
    if (!texto || salvando) return
    setSalvando(id)
    const novo = { ...respostas, [id]: texto }
    setRespostas(novo)
    try { localStorage.setItem(CHAVE, JSON.stringify(novo)) } catch { /* sem armazenamento */ }
    const r = await supabase.from('dia_despejo')
      .insert({ texto: `Coletor finanças: [${id}] ${texto}`.slice(0, 500), categoria: 'financas', origem: 'manual' })
    setSalvando(null)
    tocar(r.error ? 'erro' : 'marcar')
  }

  return (
    <Secao titulo="O que aprendemos — out a dez/2026">
      <p className="fin-ent-periodo">
        Pix + cartão cobrem <b>100%</b> da tua vida financeira. Em <b>março/2027</b> a gente
        monitora jan–mar e compara com esse período.
      </p>
      <ul className="fin-lista">
        <li><span><b>Entrada é relógio</b><small>Boha dia ~05 no Pix, Estrelar dia 11 — o problema nunca foi quando entra, é o que vaza entre uma entrada e outra</small></span><em className="fin-etiqueta">Pix</em></li>
        <li><span><b>Saldo no limite paga juros todo mês</b><small>-R$ 293,92 em 29/12 · juros de limite em out, nov e dez — sair do limite é a primeira meta, antes de guardar</small></span><em className="fin-etiqueta">Pix</em></li>
        <li><span><b>Cartão em modo quitação</b><small>sem compra grande nova parcelada além do Mercado Livre — o que segura a fatura é parcela antiga + assinatura, os dois com data pra cair</small></span><em className="fin-etiqueta">Crédito</em></li>
      </ul>

      <h3 className="fin-ent-coletor">Faltam 2 respostas</h3>
      <ul className="fin-lista">
        {ABERTAS.map((p) => {
          const feita = !!respostas[p.id]?.trim()
          return (
            <li key={p.id} className={feita ? 'fin-item feito' : 'fin-item executavel'}>
              <span>
                <b>{p.pergunta}</b>
                {feita && <small>✓ {respostas[p.id]}</small>}
              </span>
              <em className="fin-etiqueta">{p.metodo}</em>
              <span className="fin-ent-form">
                <input
                  aria-label={p.pergunta}
                  placeholder="Tua resposta…"
                  value={rascunho[p.id] ?? ''}
                  onChange={(e) => setRascunho((r) => ({ ...r, [p.id]: e.target.value }))}
                  onKeyDown={(e) => { if (e.key === 'Enter') void salvar(p.id) }}
                />
                <button data-sem-som className="fin-botao" disabled={salvando === p.id || !(rascunho[p.id] ?? '').trim()}
                  onClick={() => void salvar(p.id)}>
                  {salvando === p.id ? 'Salvando…' : feita ? 'Atualizar' : 'Salvar'}
                </button>
              </span>
            </li>
          )
        })}
      </ul>
      <p className="fin-nota-rodape">{RESPONDIDAS}</p>
    </Secao>
  )
}
