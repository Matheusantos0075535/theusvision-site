import { useState } from 'react'
import { PassoAPasso } from '../../components/compartilhado/PassoAPasso'
import { mensagemDeErroBanco } from '../../lib/erros'
import { supabase } from '../../lib/supabase'
import type { EstadoDnsmk } from './dados'

const MOTIVOS = [
  { valor: 'nostalgia', rotulo: 'Nostalgia' },
  { valor: 'momento', rotulo: 'O momento' },
  { valor: 'lembranca', rotulo: 'Uma lembrança' },
  { valor: 'conviccao', rotulo: 'Convicção' },
  { valor: 'outro', rotulo: 'Outro' },
] as const

/**
 * "Fumei hoje — escolha consciente": congelamento de ofensiva, a matemática
 * do Duolingo. Consome 1 congelamento do saldo (ganho: 1 a cada 30 dias
 * limpos), o dia fica marcado como congelado e a sequência não quebra:
 * continua no dia seguinte. Sem linguagem de falha, punição ou vergonha.
 * Reversível no Perfil, que devolve o congelamento.
 */
export function Consciente({
  estado,
  aoConcluir,
  aoFechar,
}: {
  estado: EstadoDnsmk
  aoConcluir: (e: EstadoDnsmk) => void
  aoFechar: () => void
}) {
  const [passo, setPasso] = useState(0)
  const [motivo, setMotivo] = useState<string | null>(null)
  const [nota, setNota] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const dias = estado.sequencia_atual ?? 0
  const saldo = estado.congelamentos_saldo ?? 0

  async function registrar() {
    setEnviando(true)
    setErro(null)
    const { data, error } = await supabase.rpc('dnsmk_fumei_consciente', {
      p_motivo: motivo,
      p_nota: nota.trim() || null,
      p_confirmar: true,
    })
    setEnviando(false)
    if (error) return setErro(mensagemDeErroBanco(error))
    aoConcluir((data as { estado: EstadoDnsmk }).estado)
  }

  const telas = [
    {
      titulo: 'Fumei hoje — escolha consciente',
      apoio:
        'A gente é humano. Se foi uma escolha sua, por convicção, momento ou nostalgia, você usa um congelamento de ofensiva: o dia fica marcado como congelado e a sequência não quebra.',
      conteudo: (
        <div className="dn-consciente">
          <div className="dn-resisti-tags" role="group" aria-label="Motivo (opcional)">
            {MOTIVOS.map((m) => (
              <button
                key={m.valor}
                className="dn-resisti-tag"
                aria-pressed={motivo === m.valor}
                onClick={() => setMotivo(motivo === m.valor ? null : m.valor)}
              >
                {m.rotulo}
              </button>
            ))}
          </div>
          <input
            className="entrada"
            maxLength={140}
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            placeholder="Nota de 1 linha (opcional) — só você vê"
            aria-label="Nota de uma linha (opcional)"
          />
        </div>
      ),
      rodape: (
        <>
          <button className="btn btn-primario btn-grande" onClick={() => setPasso(1)}>
            Continuar
          </button>
          <button className="btn btn-fantasma" onClick={aoFechar}>
            Voltar, foi engano
          </button>
        </>
      ),
    },
    {
      titulo: 'Congelar a ofensiva de hoje',
      apoio:
        saldo > 0
          ? `Isso usa 1 dos seus ${saldo} ${saldo === 1 ? 'congelamento' : 'congelamentos'} (você ganha 1 a cada 30 dias limpos). Os ${dias} dias da sequência, o total e os marcos ficam intactos, e amanhã a contagem continua de onde estava. Se mudar de ideia, dá para desfazer no Perfil e o congelamento volta.`
          : 'Você está sem congelamentos no saldo — ganha 1 a cada 30 dias limpos. Sem congelamento, não dá para proteger a ofensiva hoje.',
      conteudo: <p className="recaida-depois">Hoje fica marcado como dia congelado{motivo ? ` · ${MOTIVOS.find((m) => m.valor === motivo)?.rotulo.toLowerCase()}` : ''}.</p>,
      rodape: (
        <>
          {erro && (
            <div className="aviso aviso-erro" role="alert">
              {erro}
            </div>
          )}
          <button className="btn btn-primario btn-grande" onClick={registrar} disabled={enviando || saldo < 1}>
            {enviando ? 'Congelando…' : 'Usar congelamento'}
          </button>
          <button className="btn btn-fantasma" onClick={aoFechar} disabled={enviando}>
            Agora não
          </button>
        </>
      ),
    },
  ]

  const t = telas[passo]
  return (
    <PassoAPasso
      passo={passo}
      total={telas.length}
      titulo={t.titulo}
      apoio={t.apoio}
      aoVoltar={() => setPasso((p) => Math.max(0, p - 1))}
      aoFechar={aoFechar}
      rotuloFechar="Fechar"
      rodape={t.rodape}
    >
      {t.conteudo}
    </PassoAPasso>
  )
}
