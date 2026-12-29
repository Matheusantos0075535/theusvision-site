import { Apple, CalendarCheck, Dumbbell, LayoutGrid, Plus, Users, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import './barra.css'

/**
 * Barra aprovada 2026-12-29: Hoje · Treino · Dieta · + Anotar · Clientes ·
 * Finanças · Módulos. "Você" virou engrenagem no topo (Inicio).
 * + Anotar grava em dia_despejo: o Muse tria no chat e encaixa no plano
 * do dia — nunca fica solto, nunca vira protagonista sem triagem.
 */
export function BarraInferior() {
  const local = useLocation()
  const [aberto, setAberto] = useState(false)
  const [texto, setTexto] = useState('')
  const [aviso, setAviso] = useState('')

  async function anotar() {
    const t = texto.trim()
    if (!t) return
    const r = await supabase.from('dia_despejo').insert({ texto: t.slice(0, 500), origem: 'manual' })
    if (r.error) { setAviso('Não consegui anotar agora. Tenta de novo.'); return }
    setTexto('')
    setAviso('Anotado ✓')
    window.setTimeout(() => { setAberto(false); setAviso('') }, 1100)
  }

  const ativo = (p: string) => (p === '/' ? local.pathname === '/' && local.hash !== '#modulos' : local.pathname.startsWith(p))
  const item = (para: string, rotulo: string, Icone: typeof CalendarCheck) => (
    <Link to={para} aria-current={ativo(para) ? 'page' : undefined} data-ativo={ativo(para) || undefined}>
      <Icone aria-hidden /><span>{rotulo}</span>
    </Link>
  )
  return (
    <>
      {aberto && (
        <div className="barra-anotar" role="dialog" aria-label="Anotar">
          <textarea aria-label="Anotar" value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} autoFocus placeholder="Anota aí, do seu jeito…" />
          {aviso && <p role="status">{aviso}</p>}
          <div>
            <button className="btn btn-secundario" onClick={() => setAberto(false)}>Fechar</button>
            <button className="btn barra-anotar-salvar" onClick={() => void anotar()}>Anotar</button>
          </div>
        </div>
      )}
      <nav className="barra-inferior" aria-label="Navegação principal">
        {item('/', 'Hoje', CalendarCheck)}
        {item('/treino', 'Treino', Dumbbell)}
        {item('/dieta', 'Dieta', Apple)}
        <button className="barra-mais" onClick={() => setAberto((v) => !v)} aria-label="Anotar"><Plus aria-hidden /></button>
        {item('/clientes', 'Clientes', Users)}
        {item('/financas', 'Finanças', Wallet)}
        <Link to="/#modulos" data-ativo={local.hash === '#modulos' || undefined}><LayoutGrid aria-hidden /><span>Módulos</span></Link>
      </nav>
    </>
  )
}
