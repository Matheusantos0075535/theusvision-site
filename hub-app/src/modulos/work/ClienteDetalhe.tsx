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
    faltaElaborar: 'Calendário de janeiro — aguardando o Muse da Boha.',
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
    faltaElaborar: 'Grade de janeiro — story diário 9h só até 02/01.',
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
  const [diaRef, setDiaRef] = useState(hoje)
  const [contratoAberto, setContratoAberto] = useState(false)
  // Próxima tarefa só aqui dentro: post mais próximo ainda não publicado
  // (atrasado conta primeiro). Branco = executável.
  const proxima = [...cliente.posts]
    .filter((p) => p.status !== 'publicado')
    .sort((a, b) => a.dia.localeCompare(b.dia))[0]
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
      <Secao titulo="Próxima tarefa">
        {proxima || cliente.faltaElaborar ? (
          <ul className="editorial-lista" style={{ marginTop: 0 }}>
            {proxima && (
              <li className="editorial-item falta">
                <span><b>{proxima.titulo}</b><small>{proxima.dia.slice(8)}/{proxima.dia.slice(5, 7)} · {ROTULO[proxima.status]}</small></span>
              </li>
            )}
            {cliente.faltaElaborar && (
              <li className="editorial-item falta">
                <span><b>Falta elaborar</b><small>{cliente.faltaElaborar}</small></span>
              </li>
            )}
          </ul>
        ) : (
          <p className="vazio">Nada pendente.</p>
        )}
      </Secao>
      <Secao titulo="Contrato">
        <button
          className="btn btn-secundario cliente-contrato-btn"
          aria-expanded={contratoAberto}
          onClick={() => setContratoAberto((v) => !v)}
        >
          {contratoAberto ? 'Ocultar contrato e escopo' : 'Ver contrato e escopo'}
        </button>
        {contratoAberto && (
          <div className="cliente-contrato-aberto">
            <p className="cliente-resumo">{cliente.resumo}</p>
            <Link className="btn btn-secundario cliente-contrato-btn" to={cliente.contratoPara}>Abrir contrato completo</Link>
          </div>
        )}
      </Secao>
      <Secao titulo="Calendário editorial">
        <div className="planejamento-troca" role="group" aria-label="Dia, semana ou mês">
          {(['dia', 'semana', 'mes'] as const).map((v) => (
            <button key={v} aria-pressed={vista === v} onClick={() => setVista(v)}>{v === 'mes' ? 'Mês' : v === 'dia' ? 'Dia' : 'Semana'}</button>
          ))}
        </div>
        {vista === 'dia' && (
          <>
            <p className="editorial-dia-ref">{DIAS[diaDaSemana(diaRef)]} {diaRef.slice(8)}/{diaRef.slice(5, 7)}{diaRef === hoje ? ' · hoje' : ''}</p>
            <ul className="editorial-lista">{doDia(diaRef).length ? doDia(diaRef).map(linha) : <li className="vazio">Nada neste dia.</li>}</ul>
          </>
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
                  <button
                    key={d}
                    className="editorial-dia"
                    data-hoje={d === hoje || undefined}
                    aria-label={`Ver ${i + 1}/${mesRef.slice(5, 7)}`}
                    onClick={() => { setDiaRef(d); setVista('dia') }}
                  >
                    {i + 1}
                    {posts.length > 0 && <i className="led" data-verde={posts.every((p) => p.status === 'publicado') || undefined} aria-hidden />}
                  </button>
                )
              })}
            </div>
            {cliente.posts.some((p) => p.dia.startsWith(mesRef)) ? (
              <ul className="editorial-lista">
                {cliente.posts.filter((p) => p.dia.startsWith(mesRef)).map(linha)}
              </ul>
            ) : (
              <p className="vazio" style={{ marginTop: 16 }}>Nada neste mês.</p>
            )}
          </>
        )}
      </Secao>
    </div>
  )
}
