import { Award, HeartHandshake, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Secao } from '../../../components/compartilhado/ShellModulo'
import { definirSom, useSomLigado } from '../../../lib/som'
import { useToast } from '../../../components/ui/Toast'
import { supabase } from '../../../lib/supabase'
import { formatarDataLonga } from '../../../lib/tempo'
import { mensagemDeErroBanco } from '../../../lib/erros'
import { AJUDA, AVISO_EDUCATIVO } from '../conteudo/textosSaude'
import type { EstadoDnsmk } from '../dados'
import { marcosAte, useDnsmk } from '../dados'

function Chave({ ligado, aoMudar, rotulo, sub }: { ligado: boolean; aoMudar: (v: boolean) => void; rotulo: string; sub?: string }) {
  return (
    <div className="interruptor">
      <span>
        {rotulo}
        {sub && <small>{sub}</small>}
      </span>
      <button className="chave" role="switch" aria-checked={ligado} aria-label={rotulo} onClick={() => aoMudar(!ligado)} />
    </div>
  )
}

export function Perfil({ aoPedirAjuda }: { aoPedirAjuda: () => void }) {
  const { config, salvarConfig, estado, definirEstado } = useDnsmk()
  const somGlobal = useSomLigado()
  const { mostrar } = useToast()
  const [gasto, setGasto] = useState(config.gasto_semanal?.toString() ?? '')
  const [conquistas, setConquistas] = useState<{ marco: number; conquistado_em: string }[]>([])
  const [novoInicio, setNovoInicio] = useState('')
  const [confirmarAjuste, setConfirmarAjuste] = useState(false)
  const [confirmarDesfazer, setConfirmarDesfazer] = useState(false)
  const [mexendo, setMexendo] = useState(false)

  useEffect(() => setGasto(config.gasto_semanal?.toString() ?? ''), [config.gasto_semanal])

  useEffect(() => {
    supabase
      .from('dnsmk_conquistas')
      .select('marco, conquistado_em')
      .order('marco')
      .then(({ data }) => setConquistas(data ?? []))
  }, [])

  async function salvar(parcial: Parameters<typeof salvarConfig>[0]) {
    const erro = await salvarConfig(parcial)
    if (erro) mostrar(erro, { comNav: true })
  }

  async function salvarGasto() {
    const limpo = gasto.replace(',', '.').trim()
    const valor = limpo === '' ? null : Number(limpo)
    if (valor !== null && (Number.isNaN(valor) || valor < 0)) return mostrar('Informe um valor válido.', { comNav: true })
    await salvar({ gasto_semanal: valor })
    mostrar('Salvo.', { comNav: true })
  }

  async function ajustarInicio() {
    setMexendo(true)
    const { data, error } = await supabase.rpc('dnsmk_ajustar_inicio', { p_inicio: novoInicio, p_confirmar: true })
    setMexendo(false)
    if (error) return mostrar(mensagemDeErroBanco(error), { comNav: true })
    definirEstado(data as EstadoDnsmk)
    setConfirmarAjuste(false)
    mostrar('Data de início ajustada. Contador e marcos recalculados.', { comNav: true })
  }

  async function desfazerRegistro() {
    setMexendo(true)
    const { data, error } = await supabase.rpc('dnsmk_desfazer_recaida', { p_confirmar: true })
    setMexendo(false)
    if (error) return mostrar(mensagemDeErroBanco(error), { comNav: true })
    definirEstado((data as { estado: EstadoDnsmk }).estado)
    setConfirmarDesfazer(false)
    mostrar('Registro de hoje desfeito. Sua sequência voltou como estava.', { comNav: true })
  }

  const ganhas = new Map(conquistas.map((c) => [c.marco, c.conquistado_em]))
  const vitrine = marcosAte(estado?.melhor ?? 0).filter((m) => m <= 365 || ganhas.has(m))

  return (
    <div className="dn-perfil">
      <button className="btn btn-secundario btn-grande dn-ajuda-grande" onClick={aoPedirAjuda}>
        <HeartHandshake aria-hidden />
        {AJUDA.botao}
      </button>

      <Secao titulo="Coleção de selos">
        <ul className="selos">
          {vitrine.map((m) => {
            const data = ganhas.get(m)
            return (
              <li key={m} className="selo-item" data-ganho={data ? true : undefined}>
                <span className="selo-medalha">
                  <Award aria-hidden />
                  <b>{m}</b>
                </span>
                <span className="selo-legenda">{data ? formatarDataLonga(data) : 'a conquistar'}</span>
              </li>
            )
          })}
        </ul>
      </Secao>

      {estado?.tem_jornada && (
        <Secao titulo="Sequência">
          <div className="cartao-bloco dn-sequencia">
            <p>
              Início da sequência atual: <b>{estado.inicio_sequencia ? formatarDataLonga(estado.inicio_sequencia) : '—'}</b>
            </p>
            <label className="campo">
              <span>Ajustar data de início</span>
              <input
                className="entrada"
                type="date"
                value={novoInicio}
                max={estado.hoje}
                onChange={(e) => {
                  setNovoInicio(e.target.value)
                  setConfirmarAjuste(false)
                }}
              />
              <small>Muda o contador e os marcos. Selos já conquistados nunca são apagados.</small>
            </label>
            {!confirmarAjuste ? (
              <button className="btn btn-secundario" disabled={!novoInicio || novoInicio === estado.inicio_sequencia} onClick={() => setConfirmarAjuste(true)}>
                Ajustar início
              </button>
            ) : (
              <div className="dn-confirmar">
                <p>Confirmar? A sequência passa a contar de {formatarDataLonga(novoInicio)}.</p>
                <button className="btn btn-primario" onClick={ajustarInicio} disabled={mexendo}>
                  {mexendo ? 'Ajustando…' : 'Sim, confirmar ajuste'}
                </button>
                <button className="btn btn-fantasma" onClick={() => setConfirmarAjuste(false)} disabled={mexendo}>
                  Cancelar
                </button>
              </div>
            )}

            {(estado.recaida_hoje || estado.congelado_hoje) &&
              (!confirmarDesfazer ? (
                <button className="btn btn-fantasma dn-desfazer" onClick={() => setConfirmarDesfazer(true)}>
                  Desfazer o registro de hoje
                </button>
              ) : (
                <div className="dn-confirmar">
                  <p>{estado.congelado_hoje ? 'Desfazer o congelamento de hoje? O congelamento volta pro seu saldo.' : 'Desfazer o registro de hoje e restaurar a sequência anterior?'}</p>
                  <button className="btn btn-primario" onClick={desfazerRegistro} disabled={mexendo}>
                    {mexendo ? 'Desfazendo…' : 'Sim, desfazer'}
                  </button>
                  <button className="btn btn-fantasma" onClick={() => setConfirmarDesfazer(false)} disabled={mexendo}>
                    Manter como está
                  </button>
                </div>
              ))}
          </div>
        </Secao>
      )}

      <Secao titulo="Preferências">
        <div className="cartao-bloco">
          <Chave
            rotulo="Sons do Hub"
            sub="Vale para todos os módulos, neste aparelho."
            ligado={somGlobal}
            aoMudar={(v) => definirSom(v)}
          />
          <Chave rotulo="Vibração" sub="Vibração curta, se o aparelho permitir." ligado={config.vibracao} aoMudar={(v) => void salvar({ vibracao: v })} />
          <label className="campo dn-gasto">
            <span>Quanto você gastava por semana (R$)</span>
            <div className="dn-gasto-linha">
              <input
                className="entrada"
                inputMode="decimal"
                placeholder="Ex.: 80"
                value={gasto}
                onChange={(e) => setGasto(e.target.value)}
              />
              <button className="btn btn-secundario" onClick={salvarGasto}>
                Salvar
              </button>
            </div>
            <small>Opcional. Usado só para estimar a economia.</small>
          </label>
        </div>
      </Secao>

      <div className="dn-privacidade">
        <ShieldCheck aria-hidden />
        <p>Seus dados neste módulo são privados: só você vê. Nem administradores do Hub têm acesso.</p>
      </div>
      <p className="aviso-educativo">{AVISO_EDUCATIVO}</p>
    </div>
  )
}
