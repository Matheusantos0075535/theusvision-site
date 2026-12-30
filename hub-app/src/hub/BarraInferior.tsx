import { Apple, CalendarCheck, LayoutGrid, Plus, Users, Wallet, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useDesfazer } from '../components/ui/Desfazer'
import { tocar } from '../lib/som'
import { supabase } from '../lib/supabase'
import { ICONE_TREINO_ECLIPSE } from '../modulos/treino/iconeEclipse'
import { MUSE } from './carinhas'
import { Conversa } from './Conversa'
import './barra.css'

/**
 * Barra aprovada 2026-12-29: Hoje · Treino · Dieta · + Anotar · Clientes ·
 * Finanças · Módulos, em todas as telas (Inicio e ShellModulo).
 * "Você" é a engrenagem no topo. Treino usa o ícone eclipse aprovado.
 * + Anotar grava em dia_despejo: o Muse tria no chat e encaixa no plano
 * do dia — nunca fica solto, nunca vira protagonista sem triagem.
 *
 * Muse flutuante (pedido 2026-12-29): carinha fixa acima da barra, igual
 * ele fica na tela do Muse. Clica, abre o chatzinho (Conversa, com voz).
 * A aba Conversa saiu do + pra não duplicar; + é só Anotar.
 */
export function BarraInferior() {
  const local = useLocation()
  const [aberto, setAberto] = useState(false)
  const [chatAberto, setChatAberto] = useState(false)
  const [texto, setTexto] = useState('')
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState(false)
  const [gravando, setGravando] = useState(false)
  const caixa = useRef<HTMLDivElement>(null)
  const folhaChat = useRef<HTMLDivElement>(null)
  const { mostrar, elemento } = useDesfazer()

  useEffect(() => {
    if (!aberto && !chatAberto) return
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAberto(false)
        setChatAberto(false)
      }
    }
    const fora = (e: PointerEvent) => {
      const alvo = e.target as Element
      if (aberto && caixa.current && !caixa.current.contains(alvo) && !alvo.closest('.barra-mais')) setAberto(false)
      if (chatAberto && folhaChat.current && !folhaChat.current.contains(alvo) && !alvo.closest('.muse-flutuante')) setChatAberto(false)
    }
    window.addEventListener('keydown', aoTeclar)
    document.addEventListener('pointerdown', fora)
    return () => {
      window.removeEventListener('keydown', aoTeclar)
      document.removeEventListener('pointerdown', fora)
    }
  }, [aberto, chatAberto])

  async function anotar() {
    const t = texto.trim()
    if (!t || gravando) return
    setGravando(true)
    const r = await supabase.from('dia_despejo')
      .insert({ texto: t.slice(0, 500), origem: 'manual' })
      .select('id').single()
    setGravando(false)
    if (r.error || !r.data) {
      tocar('erro')
      setErro(true)
      setAviso('Não consegui anotar agora. Tenta de novo.')
      return
    }
    tocar('marcar')
    const id = (r.data as { id: string }).id
    setErro(false)
    setTexto('')
    setAviso('')
    setAberto(false)
    mostrar(`Anotado: ${t.slice(0, 60)}`, () => {
      void supabase.from('dia_despejo').delete().eq('id', id)
    })
  }

  const ativo = (p: string) => (p === '/' ? local.pathname === '/' : local.pathname === p || local.pathname.startsWith(`${p}/`))
  const item = (para: string, rotulo: string, Icone: typeof CalendarCheck) => (
    <Link key={para} to={para} aria-current={ativo(para) ? 'page' : undefined} data-ativo={ativo(para) || undefined}>
      <Icone aria-hidden />
      <span>{rotulo}</span>
    </Link>
  )
  return (
    <>
      {chatAberto && (
        <div className="muse-folha" role="dialog" aria-label="Conversa com o Muse" ref={folhaChat}>
          <div className="muse-folha-topo">
            <img src={MUSE} alt="" aria-hidden />
            <strong>Muse</strong>
            <button className="muse-folha-fechar" onClick={() => setChatAberto(false)} aria-label="Fechar conversa">
              <X aria-hidden />
            </button>
          </div>
          <Conversa />
        </div>
      )}
      <button
        className="muse-flutuante"
        data-aberto={chatAberto || undefined}
        onClick={() => {
          setChatAberto((v) => !v)
          setAberto(false)
        }}
        aria-label={chatAberto ? 'Fechar conversa com o Muse' : 'Falar com o Muse'}
        aria-expanded={chatAberto}
      >
        <img src={MUSE} alt="" aria-hidden />
      </button>
      {aberto && (
        <div className="barra-anotar" role="dialog" aria-label="Anotar" ref={caixa}>
          <textarea aria-label="Anotar" value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} maxLength={500} autoFocus placeholder="Anota aí, do seu jeito…" />
          {aviso && (
            <p role="status" data-erro={erro || undefined}>
              {aviso}
            </p>
          )}
          <div>
            <button className="btn btn-secundario" onClick={() => setAberto(false)}>
              Fechar
            </button>
            <button data-sem-som className="btn barra-anotar-salvar" disabled={gravando || !texto.trim()} onClick={() => void anotar()}>
              Anotar
            </button>
          </div>
        </div>
      )}
      <nav className="barra-inferior" aria-label="Navegação principal">
        {item('/', 'Hoje', CalendarCheck)}
        <Link to="/treino" aria-current={ativo('/treino') ? 'page' : undefined} data-ativo={ativo('/treino') || undefined}>
          <img className="barra-icone-treino" src={ICONE_TREINO_ECLIPSE} alt="" aria-hidden />
          <span>Treino</span>
        </Link>
        {item('/dieta', 'Dieta', Apple)}
        <button
          className="barra-mais"
          onClick={() => {
            setAberto((v) => !v)
            setChatAberto(false)
          }}
          aria-label="Anotar"
          aria-expanded={aberto}
        >
          <span className="barra-mais-circulo">
            <Plus aria-hidden />
          </span>
          <span>Anotar</span>
        </button>
        {item('/clientes', 'Clientes', Users)}
        {item('/financas', 'Finanças', Wallet)}
        {item('/modulos', 'Módulos', LayoutGrid)}
      </nav>
      {elemento}
    </>
  )
}
