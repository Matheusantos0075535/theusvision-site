import { useCallback, useEffect, useMemo, useState } from 'react'
import { BarrasHorizontais, GraficoColunas, GraficoLinhas, Numeros } from '../../../components/compartilhado/Graficos'
import { Carregando, ErroCarregar, Secao } from '../../../components/compartilhado/ShellModulo'
import { TrilhaMetas } from '../../../components/compartilhado/TrilhaMetas'
import { mensagemDeErroBanco } from '../../../lib/erros'
import { supabase } from '../../../lib/supabase'
import { diaDaSemana, somarDias } from '../../../lib/tempo'
import { AVISO_EDUCATIVO, CHECKIN } from '../conteudo/textosSaude'
import { CalendarioOfensiva } from '../CalendarioOfensiva'
import { GATILHOS_RESISTENCIA, marcosAte, useDnsmk, type Resistencia } from '../dados'
import { DIAS_CONGELADOS_CONHECIDOS } from '../ofensiva'

type Checkin = { dia: string; humor: number | null; fissura: number | null; sono: string | null; ansiedade: string | null; gatilhos: string[]; rapido: boolean }
type RecaidaLinha = { dia: string; sequencia_encerrada: number; tipo: string; motivo: string | null }

const DIAS_SEMANA = ['domingos', 'segundas', 'terças', 'quartas', 'quintas', 'sextas', 'sábados']
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const real = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

export function Progresso() {
  const { estado, config } = useDnsmk()
  const [checkins, setCheckins] = useState<Checkin[] | null>(null)
  const [recaidas, setRecaidas] = useState<RecaidaLinha[]>([])
  const [resistencias, setResistencias] = useState<Resistencia[]>([])
  const [erro, setErro] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    setErro(null)
    const [c, r, res] = await Promise.all([
      supabase.from('dnsmk_checkins').select('dia, humor, fissura, sono, ansiedade, gatilhos, rapido').order('dia'),
      supabase.from('dnsmk_recaidas').select('dia, sequencia_encerrada, tipo, motivo').order('dia'),
      supabase.from('dnsmk_resistencias').select('id, dia, gatilho, nota, criado_em').order('criado_em', { ascending: false }),
    ])
    if (c.error || r.error) return setErro(mensagemDeErroBanco(c.error ?? r.error))
    setCheckins(c.data as Checkin[])
    setRecaidas(r.data as RecaidaLinha[])
    // Resistências dependem da migration 0019; sem ela, a seção só não aparece.
    if (!res.error) setResistencias((res.data ?? []) as Resistencia[])
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const analise = useMemo(() => {
    if (!checkins || !estado?.tem_jornada) return null
    const detalhados = checkins.filter((c) => c.humor !== null && c.fissura !== null)
    const ultimos = detalhados.slice(-30)
    const sono = CHECKIN.sono.map((s) => ({ rotulo: s.rotulo, valor: checkins.filter((c) => c.sono === s.valor).length }))
    const gatilhos = CHECKIN.gatilhos
      .map((g) => ({ rotulo: g.rotulo, valor: checkins.filter((c) => c.gatilhos.includes(g.valor)).length }))
      .filter((g) => g.valor > 0)
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 5)

    // Padrão por dia da semana: só com dados suficientes e diferença clara.
    let padrao: string | null = null
    if (detalhados.length >= 14) {
      const soma = Array(7).fill(0)
      const qtd = Array(7).fill(0)
      detalhados.forEach((c) => {
        const d = diaDaSemana(c.dia)
        soma[d] += c.fissura ?? 0
        qtd[d] += 1
      })
      const media = detalhados.reduce((a, c) => a + (c.fissura ?? 0), 0) / detalhados.length
      let pior = -1
      let piorMedia = -1
      soma.forEach((s, d) => {
        if (qtd[d] >= 2 && s / qtd[d] > piorMedia) {
          piorMedia = s / qtd[d]
          pior = d
        }
      })
      if (pior >= 0 && piorMedia - media >= 1) {
        padrao = `Seus dias de fissura mais forte costumam ser às ${DIAS_SEMANA[pior]}. Vale ter um plano pronto para esse dia.`
      }
    }

    // Linha do tempo do ano: dias sem fumar por mês, a partir das sequências.
    const ano = estado.hoje!.slice(0, 4)
    const limpos = new Set<string>()
    const marcar = (de: string, ate: string) => {
      for (let d = de; d <= ate; d = somarDias(d, 1)) if (d.startsWith(ano)) limpos.add(d)
    }
    recaidas.forEach((r) => r.tipo === 'recaida' && r.sequencia_encerrada > 0 && marcar(somarDias(r.dia, -r.sequencia_encerrada), somarDias(r.dia, -1)))
    if (estado.inicio_sequencia! <= estado.hoje!) {
      marcar(estado.inicio_sequencia!, estado.checkin_hoje ? estado.hoje! : somarDias(estado.hoje!, -1))
    }
    // Dia congelado (uso consciente) não é dia limpo: sai da contagem.
    recaidas.forEach((r) => r.tipo === 'consciente' && limpos.delete(r.dia))
    DIAS_CONGELADOS_CONHECIDOS.forEach((d) => limpos.delete(d))
    const porMes = Array(12).fill(0)
    limpos.forEach((d) => (porMes[Number(d.slice(5, 7)) - 1] += 1))

    return { ultimos, sono, gatilhos, padrao, porMes, ano, mesAtual: Number(estado.hoje!.slice(5, 7)) - 1 }
  }, [checkins, recaidas, estado])

  if (erro) return <ErroCarregar mensagem={erro} tentar={carregar} />
  if (!estado || !checkins) return <Carregando />
  if (!estado.tem_jornada || !analise) return <p className="vazio">Comece sua jornada na aba Hoje para ver seu progresso.</p>

  const total = estado.total ?? 0
  const economia = config.gasto_semanal ? (total / 7) * config.gasto_semanal : null

  return (
    <div className="dn-progresso">
      <Secao titulo="Metas">
        <div className="cartao-bloco">
          <TrilhaMetas valor={estado.sequencia_atual ?? 0} marcos={marcosAte(estado.sequencia_atual ?? 0)} />
        </div>
      </Secao>

      <Secao titulo="Calendário da ofensiva">
        <div className="cartao-bloco">
          <CalendarioOfensiva
            hoje={estado.hoje}
            inicio={estado.inicio_sequencia}
            checkins={checkins.map((c) => c.dia)}
            congelados={recaidas.filter((r) => r.tipo === 'consciente').map((r) => r.dia)}
            recaidas={recaidas.filter((r) => r.tipo === 'recaida').map((r) => r.dia)}
          />
          <p className="dica">
            Dia congelado é uso consciente: consome 1 congelamento, a ofensiva não avança naquele dia e não quebra.
          </p>
        </div>
      </Secao>

      <Secao titulo="Números">
        <Numeros
          itens={[
            { rotulo: 'Dias sem fumar', valor: total, destaque: true },
            { rotulo: 'Melhor sequência', valor: estado.melhor ?? 0 },
            { rotulo: 'Check-ins', valor: checkins.length },
            { rotulo: 'Economia estimada', valor: economia === null ? '—' : real(economia) },
          ]}
        />
        {economia === null && <p className="dica">Informe quanto gastava por semana no Perfil para ver a economia estimada.</p>}
      </Secao>

      <Secao titulo={`Linha do tempo de ${analise.ano}`}>
        <div className="cartao-bloco">
          <GraficoColunas
            rotulos={MESES}
            valores={analise.porMes}
            destaque={analise.mesAtual}
            mostrarValores
            rotuloAria={`Dias sem fumar por mês em ${analise.ano}`}
            explicacao={`Cada coluna é um mês de ${analise.ano}. O número em cima é quantos dias você ficou sem fumar naquele mês. A coluna laranja é o mês atual.`}
          />
        </div>
      </Secao>

      <Secao titulo="Humor e fissura">
        <div className="cartao-bloco">
          {analise.ultimos.length < 2 ? (
            <p className="vazio">O gráfico aparece depois de alguns check-ins.</p>
          ) : (
            <GraficoLinhas
              rotulos={analise.ultimos.map((c) => `${c.dia.slice(8)}/${c.dia.slice(5, 7)}`)}
              explicacao="Cada ponto é um check-in. Quanto mais alto, melhor o humor. A fissura aparece na outra linha (0 a 10)."
              series={[
                { nome: 'Humor (1 a 5)', cor: '#FF9F11', valores: analise.ultimos.map((c) => c.humor ?? 0), min: 1, max: 5 },
                { nome: 'Fissura (0 a 10)', cor: '#A98BEA', valores: analise.ultimos.map((c) => c.fissura ?? 0), max: 10 },
              ]}
            />
          )}
          {analise.padrao && <p className="dn-padrao">{analise.padrao}</p>}
        </div>
      </Secao>

      <Secao titulo="Sono">
        <div className="cartao-bloco">
          <BarrasHorizontais itens={analise.sono} />
        </div>
      </Secao>

      <Secao titulo="Gatilhos mais frequentes">
        <div className="cartao-bloco">
          {analise.gatilhos.length ? <BarrasHorizontais itens={analise.gatilhos} /> : <p className="vazio">Nenhum gatilho marcado ainda.</p>}
        </div>
      </Secao>

      {resistencias.length > 0 && (
        <Secao titulo="Resistências">
          <div className="cartao-bloco">
            <p className="dn-resistencias-total">
              <b>{resistencias.length}</b> {resistencias.length === 1 ? 'vez que você resistiu' : 'vezes que você resistiu'} ao gatilho.
            </p>
            <BarrasHorizontais
              itens={GATILHOS_RESISTENCIA.map((g) => ({
                rotulo: g.rotulo,
                valor: resistencias.filter((r) => r.gatilho === g.valor).length,
              })).filter((i) => i.valor > 0)}
            />
            <ul className="dn-resisti-lista">
              {resistencias.slice(0, 5).map((r) => (
                <li key={r.id}>
                  <span>
                    {r.dia.slice(8)}/{r.dia.slice(5, 7)}
                  </span>
                  {r.gatilho && <b>{GATILHOS_RESISTENCIA.find((g) => g.valor === r.gatilho)?.rotulo}</b>}
                  {r.nota && <small>{r.nota}</small>}
                </li>
              ))}
            </ul>
          </div>
        </Secao>
      )}

      {(recaidas.some((r) => r.tipo === 'consciente') || DIAS_CONGELADOS_CONHECIDOS.length > 0) && (
        <Secao titulo="Dias congelados">
          <div className="cartao-bloco">
            <ul className="dn-resisti-lista">
              {[...new Map([
                  ...DIAS_CONGELADOS_CONHECIDOS.map((dia) => ({ dia, motivo: null as string | null })),
                  ...recaidas.filter((r) => r.tipo === 'consciente'),
                ].map((r) => [r.dia, r])).values()]
                .sort((a, b) => a.dia.localeCompare(b.dia))
                .map((r) => (
                  <li key={r.dia}>
                    <span>
                      {r.dia.slice(8)}/{r.dia.slice(5, 7)}
                    </span>
                    <b>Ofensiva congelada — escolha consciente</b>
                    {r.motivo && <small>{r.motivo}</small>}
                  </li>
                ))}
            </ul>
            <p className="dica">Congelamento de ofensiva: nesses dias a contagem não avançou nem quebrou — continuou de onde estava no dia seguinte.</p>
          </div>
        </Secao>
      )}

      <p className="aviso-educativo">{AVISO_EDUCATIVO}</p>
    </div>
  )
}
