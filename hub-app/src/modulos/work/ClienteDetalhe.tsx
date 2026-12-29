import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Secao } from '../../components/compartilhado/ShellModulo'
import { diaDaSemana, hojeBrasiliaIso, somarDias } from '../../lib/tempo'
import { LOGO_BOHA, LOGO_ESTRELAR, LOGO_HOSANA } from '../../hub/carinhas'
import './cliente-detalhe.css'

export type PostEditorial = { dia: string; titulo: string; status: 'publicado' | 'agendado' | 'rascunho' | 'falta' }
export type ClienteInfo = {
  id: string
  nome: string
  logo: string
  valor: string
  resumo: string
  contratoPara: string
  posts: PostEditorial[]
  faltaElaborar?: string
}

/**
 * Dados reais conhecidos em 2026-12-29. Nada inventado:
 * - Estrelar: Muse da Aline confirmou que NÃO há calendário editorial
 *   montado dez/jan; só registros soltos + story diário até 02/01.
 * - Boha: calendário aguardando resposta do Muse da Boha.
 * - Hosana: fila conhecida (rino 28/12, botox 30/12, facetas 02/01,
 *   clareamento 05/01, fio PDO 09/01).
 */
export const CLIENTES: ClienteInfo[] = [
  {
    id: 'boha', nome: 'Boha Fitness', logo: LOGO_BOHA, valor: 'R$ 1.500/mês → R$ 2.500 em fevereiro',
    resumo: '3 unidades · social media + tráfego · presença em janeiro',
    contratoPara: '/clientes/contrato-vivo',
    posts: [
      { dia: '2026-12-25', titulo: 'Feliz Natal (3 unidades)', status: 'publicado' },
      { dia: '2027-01-01', titulo: 'Ano Novo 00:01 (a confirmar)', status: 'falta' },
    ],
    faltaElaborar: 'Calendário editorial de janeiro: aguardando o Muse da Boha. Campanha de janeiro em faixas (01–15, 16–23, 24–31) ainda sem grade de posts fechada.',
  },
  {
    id: 'estrelar', nome: 'Estrelar Perfumaria', logo: LOGO_ESTRELAR, valor: 'R$ 700/mês · dia 11',
    resumo: '4 memes + 4 vídeos sérios/mês · turbinações · 4 artes cortesia',
    contratoPara: '/clientes/estrelar/contrato',
    posts: [
      { dia: '2026-12-28', titulo: 'Meme maquiagem/futebol 19h', status: 'publicado' },
      { dia: '2026-12-29', titulo: 'Confra antes/depois', status: 'agendado' },
      { dia: '2027-01-01', titulo: 'Ano Novo 00:01', status: 'agendado' },
    ],
    faltaElaborar: 'Sem calendário editorial montado (confirmado pelo Muse da Aline). Story diário 9h com pauta só até 02/01. Elaborar a grade de janeiro.',
  },
  {
    id: 'hosana', nome: 'Dra. Hosana Moura', logo: LOGO_HOSANA, valor: 'R$ 600/mês',
    resumo: '4 reels + 4 carrosséis/mês · 1 dia de gravação · sem tráfego',
    contratoPara: '/clientes/hosana/contrato',
    posts: [
      { dia: '2026-12-28', titulo: 'Carrossel rinomodelação', status: 'publicado' },
      { dia: '2026-12-30', titulo: 'Carrossel botox', status: 'agendado' },
      { dia: '2027-01-02', titulo: 'Carrossel facetas', status: 'falta' },
      { dia: '2027-01-05', titulo: 'Carrossel clareamento', status: 'falta' },
      { dia: '2027-01-09', titulo: 'Carrossel fio PDO', status: 'falta' },
    ],
  },
]

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const ROTULO: Record<PostEditorial['status'], string> = { publicado: 'publicado ✓', agendado: 'agendado', rascunho: 'rascunho', falta: 'falta' }

export function ClienteDetalhe({ cliente }: { cliente: ClienteInfo }) {
  const hoje = hojeBrasiliaIso()
  const [vista, setVista] = useState<'dia' | 'semana' | 'mes'>('mes')
  const [mesRef, setMesRef] = useState(hoje.slice(0, 7))
  const doDia = (d: string) => cliente.posts.filter((p) => p.dia === d)
  const segunda = somarDias(hoje, -((diaDaSemana(hoje) + 6) % 7))
  const semana = Array.from({ length: 7 }, (_, i) => somarDias(segunda, i))
  const diasNoMes = new Date(Number(mesRef.slice(0, 4)), Number(mesRef.slice(5, 7)), 0).getDate()
  const primeiroDow = diaDaSemana(`${mesRef}-01`)
  const trocarMes = (n: number) => {
    const d = new Date(Date.UTC(Number(mesRef.slice(0, 4)), Number(mesRef.slice(5, 7)) - 1 + n, 1))
    setMesRef(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`)
  }
  const linha = (p: PostEditorial) => (
    <li key={`${p.dia}-${p.titulo}`} className={p.status === 'falta' ? 'editorial-item falta' : 'editorial-item'}>
      <span><b>{p.titulo}</b><small>{p.dia.slice(8)}/{p.dia.slice(5, 7)} · {ROTULO[p.status]}</small></span>
      <i className="led" data-verde={p.status === 'publicado' || undefined} aria-hidden />
    </li>
  )
  return (
    <div className="pt-tela">
      <header className="cliente-cabeca">
        <img src={cliente.logo} alt="" />
        <div><h2>{cliente.nome}</h2><p>{cliente.valor}</p></div>
      </header>
      <Secao titulo="Contrato">
        <p className="cliente-resumo">{cliente.resumo}</p>
        <Link className="btn btn-secundario cliente-contrato-btn" to={cliente.contratoPara}>Ver contrato e escopo</Link>
      </Secao>
      <Secao titulo="Calendário editorial">
        <div className="planejamento-troca" role="group" aria-label="Dia, semana ou mês">
          {(['dia', 'semana', 'mes'] as const).map((v) => (
            <button key={v} aria-pressed={vista === v} onClick={() => setVista(v)}>{v === 'mes' ? 'Mês' : v === 'dia' ? 'Dia' : 'Semana'}</button>
          ))}
        </div>
        {vista === 'dia' && (
          <ul className="editorial-lista">{doDia(hoje).length ? doDia(hoje).map(linha) : <li className="vazio">Nada hoje.</li>}</ul>
        )}
        {vista === 'semana' && (
          <ol className="semana-grade">
            {semana.map((d) => (
              <li key={d} data-hoje={d === hoje || undefined}>
                <header><b>{DIAS[diaDaSemana(d)]}</b><span>{Number(d.slice(8))}</span></header>
                <ul>{doDia(d).map((p) => <li key={p.titulo} data-feito={p.status === 'publicado' || undefined}><i className="led" data-verde={p.status === 'publicado' || undefined} aria-hidden />{p.titulo}</li>)}</ul>
              </li>
            ))}
          </ol>
        )}
        {vista === 'mes' && (
          <>
            <div className="editorial-mes-troca">
              <button onClick={() => trocarMes(-1)} aria-label="Mês anterior">‹</button>
              <b>{mesRef.slice(5)}/{mesRef.slice(0, 4)}</b>
              <button onClick={() => trocarMes(1)} aria-label="Próximo mês">›</button>
            </div>
            <div className="mes-grade" role="grid" aria-label="Dias do mês">
              {DIAS.map((d) => <span key={d} className="mes-dow">{d}</span>)}
              {Array.from({ length: primeiroDow }, (_, i) => <span key={`v${i}`} />)}
              {Array.from({ length: diasNoMes }, (_, i) => {
                const d = `${mesRef}-${String(i + 1).padStart(2, '0')}`
                const posts = doDia(d)
                return (
                  <span key={d} className="editorial-dia" data-hoje={d === hoje || undefined}>
                    {i + 1}
                    {posts.length > 0 && <i className="led" data-verde={posts.every((p) => p.status === 'publicado') || undefined} aria-hidden />}
                  </span>
                )
              })}
            </div>
            <ul className="editorial-lista">
              {cliente.posts.filter((p) => p.dia.startsWith(mesRef)).map(linha)}
            </ul>
          </>
        )}
        {cliente.faltaElaborar && <p className="editorial-falta">Falta elaborar: {cliente.faltaElaborar}</p>}
      </Secao>
    </div>
  )
}
