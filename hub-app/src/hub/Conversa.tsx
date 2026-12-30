import { Mic, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { MUSE } from './carinhas'
import { tocar } from '../lib/som'
import { supabase } from '../lib/supabase'
import './conversa.css'

/**
 * Caixa de conversa com o Muse dentro do Hub (teste aprovado 2026-12-29).
 * Ele escreve aqui → grava na Caixa de Captura (dia_despejo, prefixo
 * "Conversa:") → o Muse lê com muse_ler_captura e responde na própria
 * caixa com muse_responder_captura (resposta em proxima_acao, resolvido).
 * Não é tempo real: estado honesto "aguardando o Muse processar".
 * Histórico recarrega ao abrir e a cada 15s com a caixa aberta.
 */
type Mensagem = {
  id: string
  texto: string
  proxima_acao: string | null
  resolvido: boolean
  criado_em: string
}

const PREFIXO = 'Conversa: '

export function Conversa() {
  const [mensagens, setMensagens] = useState<Mensagem[]>([])
  const [carregando, setCarregando] = useState(true)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [ouvindo, setOuvindo] = useState(false)
  const lista = useRef<HTMLDivElement>(null)
  const reconhecimento = useRef<{ stop: () => void } | null>(null)
  const baseVoz = useRef('')
  // Ditado por voz (Web Speech API). No iPhone/Safari recente existe como
  // webkitSpeechRecognition; se não houver, o botão fica honesto, desligado.
  const Reconhecimento =
    typeof window !== 'undefined'
      ? ((window as unknown as Record<string, unknown>).SpeechRecognition ??
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition)
      : undefined
  const temVoz = typeof Reconhecimento === 'function'

  function alternarVoz() {
    if (ouvindo) {
      reconhecimento.current?.stop()
      return
    }
    if (!temVoz) return
    type EventoVoz = { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }
    const rec = new (Reconhecimento as new () => {
      lang: string
      interimResults: boolean
      continuous: boolean
      onresult: ((e: EventoVoz) => void) | null
      onend: (() => void) | null
      onerror: (() => void) | null
      start: () => void
      stop: () => void
    })()
    rec.lang = 'pt-BR'
    rec.interimResults = true
    rec.continuous = true
    baseVoz.current = texto ? `${texto.trimEnd()} ` : ''
    rec.onresult = (e) => {
      let ditado = ''
      for (let i = 0; i < e.results.length; i++) ditado += e.results[i][0].transcript
      setTexto((baseVoz.current + ditado).slice(0, 480))
    }
    rec.onend = () => setOuvindo(false)
    rec.onerror = () => {
      setOuvindo(false)
      setErro('Não consegui ouvir agora. Confere a permissão do microfone ou escreve aí.')
    }
    reconhecimento.current = rec
    setErro('')
    setOuvindo(true)
    try {
      rec.start()
    } catch {
      setOuvindo(false)
    }
  }

  useEffect(() => () => reconhecimento.current?.stop(), [])

  const carregandoRef = useRef(false)
  async function carregar() {
    if (carregandoRef.current) return
    carregandoRef.current = true
    // Últimas 50 (desc + reverse): ascending+limit congelava a caixa
    // nas 50 mais antigas e mensagem/resposta nova nunca aparecia.
    const r = await supabase
      .from('dia_despejo')
      .select('id, texto, proxima_acao, resolvido, criado_em')
      .like('texto', `${PREFIXO}%`)
      .order('criado_em', { ascending: false })
      .limit(50)
    carregandoRef.current = false
    setCarregando(false)
    if (!r.error && r.data) setMensagens((r.data as Mensagem[]).slice().reverse())
  }

  useEffect(() => {
    void carregar()
    const t = window.setInterval(() => void carregar(), 15000)
    return () => window.clearInterval(t)
  }, [])

  const ultima = mensagens[mensagens.length - 1]
  const chaveUltima = ultima ? `${ultima.id}:${ultima.proxima_acao ?? ''}:${mensagens.length}` : ''
  useEffect(() => {
    lista.current?.scrollTo({ top: lista.current.scrollHeight })
  }, [chaveUltima])

  async function enviar() {
    const t = texto.trim()
    if (!t || enviando) return
    setEnviando(true)
    setErro('')
    const r = await supabase
      .from('dia_despejo')
      .insert({ texto: `${PREFIXO}${t}`.slice(0, 500), origem: 'manual' })
      .select('id, texto, proxima_acao, resolvido, criado_em')
      .single()
    setEnviando(false)
    if (r.error || !r.data) {
      tocar('erro')
      setErro('Não consegui enviar agora. Tenta de novo.')
      return
    }
    tocar('marcar')
    setTexto('')
    setMensagens((atual) => [...atual, r.data as Mensagem])
  }

  return (
    <div className="conversa">
      <div className="conversa-lista" ref={lista} aria-live="polite">
        {carregando && <p className="conversa-vazio">Carregando…</p>}
        {!carregando && mensagens.length === 0 && (
          <p className="conversa-vazio">
            Fala comigo por aqui, mano. Escreve e me avisa no chat que eu respondo nesta caixa.
          </p>
        )}
        {mensagens.map((m) => (
          <div key={m.id} className="conversa-par">
            <p className="conversa-dele">{m.texto.slice(PREFIXO.length)}</p>
            {m.proxima_acao ? (
              <p className="conversa-muse">
                <img src={MUSE} alt="" aria-hidden />
                <span>{m.proxima_acao}</span>
              </p>
            ) : (
              <p className="conversa-aguardando">
                <img src={MUSE} alt="" aria-hidden />
                <span>Aguardando o Muse processar…</span>
              </p>
            )}
          </div>
        ))}
      </div>
      {erro && (
        <p className="conversa-erro" role="status">
          {erro}
        </p>
      )}
      <div className="conversa-enviar">
        <textarea
          aria-label="Mensagem pro Muse"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={2}
          maxLength={480}
          placeholder="Fala aí, mano…"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              void enviar()
            }
          }}
        />
        <button
          type="button"
          className="conversa-voz"
          data-ouvindo={ouvindo || undefined}
          disabled={!temVoz}
          onClick={alternarVoz}
          aria-label={temVoz ? (ouvindo ? 'Parar de ditar' : 'Ditar por voz') : 'Voz não suportada neste navegador'}
          title={temVoz ? (ouvindo ? 'Parar' : 'Ditar por voz') : 'Voz não suportada aqui — usa o microfone do teclado'}
        >
          {ouvindo ? <Square aria-hidden /> : <Mic aria-hidden />}
        </button>
        <button
          data-sem-som
          className="btn conversa-botao"
          disabled={enviando || !texto.trim()}
          onClick={() => void enviar()}
        >
          Enviar
        </button>
      </div>
    </div>
  )
}
