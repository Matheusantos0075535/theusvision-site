import { useEffect, useState } from 'react'
import { Secao } from '../../../components/compartilhado/ShellModulo'
import { tocar } from '../../../lib/som'
import { supabase } from '../../../lib/supabase'
import { real } from '../dados'

/**
 * Entendimento (pedido 2026-12-29): últimos 3 meses Pix + cartão em dados,
 * método identificado, padrões, e o coletor de informações — perguntas de
 * categorização que ele pesquisa e preenche aqui. Resposta salva no aparelho
 * e na Caixa (dia_despejo, categoria financas) pro Muse triar no chat.
 * Período monitorado: out–dez/2026 (até 29/12). Comparação: março/2027.
 */
const PERGUNTAS = [
  { id: 'mercado-pago', pergunta: 'Mercado Pago R$ 152,05 (07/11) — o que foi?', metodo: 'Crédito' },
  { id: 'wellhub', pergunta: 'Wellhub R$ 99,99 — é teu ou repasse? Não renovou em janeiro.', metodo: 'Crédito' },
  { id: 'manual', pergunta: 'Manual R$ 75 em 3x — o que é? Continua depois da 3ª?', metodo: 'Crédito' },
  { id: 'mercado-livre', pergunta: 'Mercado Livre R$ 47,54 em 6x — comprou o quê?', metodo: 'Crédito' },
  { id: 'goya-okinalar', pergunta: 'Goya e Okinalar parcelados — compra de quê?', metodo: 'Crédito' },
  { id: 'claro-flex', pergunta: 'Claro Flex R$ 39,99 — teu celular ou da tua mãe?', metodo: 'Crédito' },
  { id: 'adobe', pergunta: 'Adobe R$ 109 em janeiro — cancela no corte de software ou fica?', metodo: 'Crédito' },
  { id: 'imperio-drinks', pergunta: 'Império Drinks / adega recorrente — categoria lazer mesmo?', metodo: 'Crédito' },
  { id: 'joyce', pergunta: 'Joyce R$ 200 + R$ 200 em outubro — é a Hosana?', metodo: 'Pix' },
  { id: 'saques', pergunta: 'Saques pequenos de R$ 20–30 — dinheiro pra quê, geralmente?', metodo: 'Pix' },
]

const CHAVE = 'tv-fin-coletor'
const lerLocal = (): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Record<string, string> } catch { return {} }
}

const MESES = [
  { rotulo: 'Nov', total: 1218.66, parcelas: 413.40, assinaturas: 332.62, nota: 'assinatura inflada por ciclo + Apple' },
  { rotulo: 'Dez', total: 1002.59, parcelas: 394.08, assinaturas: 230.92, nota: 'Goya e Okinalar acabaram' },
  { rotulo: 'Jan', total: 724.63, parcelas: 276.99, assinaturas: 263.87, nota: 'parcial, vence 09/01' },
]

export function Entendimento() {
  const [respostas, setRespostas] = useState<Record<string, string>>(lerLocal)
  const [rascunho, setRascunho] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState<string | null>(null)
  const respondidas = PERGUNTAS.filter((p) => respostas[p.id]?.trim()).length

  useEffect(() => {
    // Recupera respostas já salvas na Caixa (outro aparelho, por exemplo).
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

  const salvar = async (id: string, pergunta: string) => {
    const texto = (rascunho[id] ?? respostas[id] ?? '').trim()
    if (!texto || salvando) return
    setSalvando(id)
    const novo = { ...respostas, [id]: texto }
    setRespostas(novo)
    try { localStorage.setItem(CHAVE, JSON.stringify(novo)) } catch { /* sem armazenamento */ }
    const r = await supabase.from('dia_despejo')
      .insert({ texto: `Coletor finanças: [${id}] ${texto}`.slice(0, 500), categoria: 'financas', origem: 'manual' })
    setSalvando(null)
    tocar(r.error ? 'erro' : 'marcar')
    void pergunta
  }

  return (
    <Secao titulo="5 · Entendimento — últimos 3 meses">
      <p className="fin-ent-periodo">
        Período monitorado: <b>out–dez/2026</b> · Pix + cartão, teus dois únicos meios.
        Em <b>março/2027</b> a gente monitora os 3 meses seguintes e compara.
      </p>

      <div className="fin-ent-meses" role="img" aria-label="Fatura do cartão: novembro 1.218, dezembro 1.002, janeiro 724 reais">
        {MESES.map((m) => (
          <span key={m.rotulo}>
            <small>{m.rotulo} · Crédito</small>
            <b>{real(m.total)}</b>
            <i style={{ height: `${Math.max(18, (m.total / 1218.66) * 72)}px` }} aria-hidden />
            <em>parcelas {real(m.parcelas)}<br />assinaturas {real(m.assinaturas)}</em>
          </span>
        ))}
      </div>
      <p className="fin-ent-leitura">
        Cartão caindo <b>41%</b> em dois meses (média {real(981.96)}). Parcelas em quitação:
        refinanciamento e Manual acabam em fevereiro, sobra o Mercado Livre até abril.
        Assinatura é o bloco que não cai sozinho: base de R$ 230–330 conforme Wellhub, Adobe e Spotify renovam juntos.
      </p>

      <ul className="fin-lista">
        <li><span><b>Boha R$ 1.500</b><small>dia ~05, todo mês, relógio</small></span><em className="fin-etiqueta">Pix</em></li>
        <li><span><b>Estrelar R$ 1.060</b><small>700 teus + 360 de tráfego que sai pro Facebook no mesmo dia</small></span><em className="fin-etiqueta">Pix</em></li>
        <li><span><b>Aluguel ~R$ 575</b><small>maior fixa, dia 11–13 · cabo ~110 · Enel 103–143 · Sabesp ~82</small></span><em className="fin-etiqueta">Pix</em></li>
        <li><span><b>Delivery picado</b><small>iFood/Recanto de R$ 13–19 quase todo dia, nos dois meios — o vazamento invisível</small></span><em className="fin-etiqueta">Pix + Crédito</em></li>
        <li><span><b>Saldo no limite</b><small>-R$ 293,92 em 29/12, juros de limite todo mês</small></span><em className="fin-etiqueta">Pix</em></li>
      </ul>

      <h3 className="fin-ent-coletor">Coletor de informações · {respondidas}/{PERGUNTAS.length}</h3>
      <p className="fin-ent-leitura">Pesquisa com calma e preenche aqui. Cada resposta personaliza a categorização.</p>
      <ul className="fin-lista">
        {PERGUNTAS.map((p) => {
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
                  onKeyDown={(e) => { if (e.key === 'Enter') void salvar(p.id, p.pergunta) }}
                />
                <button data-sem-som className="fin-botao" disabled={salvando === p.id || !(rascunho[p.id] ?? '').trim()}
                  onClick={() => void salvar(p.id, p.pergunta)}>
                  {salvando === p.id ? 'Salvando…' : feita ? 'Atualizar' : 'Salvar'}
                </button>
              </span>
            </li>
          )
        })}
      </ul>
    </Secao>
  )
}
