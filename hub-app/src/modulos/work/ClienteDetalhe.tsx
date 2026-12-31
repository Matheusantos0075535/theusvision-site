import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Secao } from '../../components/compartilhado/ShellModulo'
import { diaDaSemana, hojeBrasiliaIso, somarDias } from '../../lib/tempo'
import { LOGO_BOHA, LOGO_ESTRELAR, MASCOTE_HOSANA } from '../../hub/carinhas'
import './cliente-detalhe.css'
import { TarefasDoCliente } from './TrabalhoTarefas'

export type PostEditorial = { dia: string; titulo: string; status: 'publicado' | 'agendado' | 'rascunho' | 'falta' }
export type ClienteInfo = {
  id: string
  nome: string
  logo: string
  fundoLogo: string
  valor: string
  resumo: string
  dentro?: string[]
  fora?: string[]
  contratoPara: string
  posts: PostEditorial[]
  faltaElaborar?: string
  /** Pendências próprias do cliente — moram aqui, não no Hoje. */
  pendencias: { titulo: string; detalhe?: string }[]
  /** Até onde tem conteúdo programado / o que falta deixar programado. */
  programacao: string
}

/**
 * Editorial hardcoded conferido em 2026-12-29 (auditoria). Fonte viva
 * (tabela no banco) ficou fora: precisa de migração — registrado.
 * Hosana: mascote, não logo — a logo oficial HM ainda falta arquivo no kit.
 */
export const CLIENTES: ClienteInfo[] = [
  {
    id: 'boha', nome: 'Boha Fitness', logo: LOGO_BOHA, fundoLogo: '#111318', valor: 'R$ 1.500/mês → R$ 2.500 em fevereiro',
    resumo: '3 unidades · social media + tráfego · presença em janeiro',
    dentro: [
      '1 vídeo por unidade por semana (Santa Tereza, Casa Branca, Macedônia)',
      'Tráfego pago das três unidades rodando',
      '1 reunião mensal de alinhamento',
      'Bônus por decisão minha, até 2 por mês',
      'Artes de cortesia, até 4 por mês',
    ],
    fora: ['Chat Fusion / agente Ana (mexer de novo é extra)', 'Treinar ou supervisionar funcionário'],
    contratoPara: '/trabalho/contrato-vivo',
    posts: [
      { dia: '2026-12-25', titulo: 'Feliz Natal (3 unidades)', status: 'publicado' },
      { dia: '2026-12-30', titulo: 'Story diário motivacional 7h30', status: 'rascunho' },
      { dia: '2026-12-31', titulo: 'Story diário motivacional 7h30', status: 'rascunho' },
      { dia: '2027-01-01', titulo: 'Story diário motivacional 7h30', status: 'rascunho' },
      { dia: '2027-01-01', titulo: 'Ano Novo 00:01 (a confirmar)', status: 'falta' },
    ],
    faltaElaborar: 'Calendário de janeiro — aguardando o Muse da Boha.',
    pendencias: [
      { titulo: 'Criar a campanha de janeiro', detalhe: 'Faixas 01–15 R$ 69,99 · 16–23 R$ 49,99 · 24–31 R$ 19,99 — artes prontas, falta aprovação e subir' },
      { titulo: 'Checar publicação dos próximos posts', detalhe: 'Story de 29/12 enviado, confirmação nas 3 contas ainda não chegou' },
      { titulo: 'Confirmar Ano Novo 01/01 00:01', detalhe: 'Recebido pelo Muse da Boha, agendamento ainda não confirmado — checar hoje de manhã' },
      { titulo: 'Stories diários 30/12, 31/12 e 01/01', detalhe: 'Pauta pronta 7h30, artes com logo oficial e endereço por unidade' },
      { titulo: 'Calendário editorial de janeiro', detalhe: 'Aguardando resposta do Muse da Boha — deixar programado' },
    ],
    programacao: 'Programado até 01/01 (stories diários em rascunho, Ano Novo a confirmar). Janeiro ainda sem grade — falta deixar programado.',
  },
  {
    id: 'estrelar', nome: 'Estrelar Perfumaria', logo: LOGO_ESTRELAR, fundoLogo: '#0d0d0f', valor: 'R$ 700/mês · dia 11',
    resumo: '4 memes + 4 vídeos sérios/mês · turbinações · 4 artes cortesia',
    contratoPara: '/trabalho/estrelar/contrato',
    posts: [
      { dia: '2026-12-28', titulo: 'Meme maquiagem/futebol 19h', status: 'publicado' },
      { dia: '2026-12-29', titulo: 'Confra antes/depois 18h15', status: 'publicado' },
      { dia: '2026-12-30', titulo: 'Story diário 9h', status: 'agendado' },
      { dia: '2026-12-31', titulo: 'Story diário 9h', status: 'agendado' },
      { dia: '2027-01-01', titulo: 'Story diário 9h', status: 'agendado' },
      { dia: '2027-01-01', titulo: 'Ano Novo 00:01', status: 'agendado' },
      { dia: '2027-01-02', titulo: 'Story diário 9h', status: 'agendado' },
    ],
    faltaElaborar: 'Grade de janeiro — story diário 9h só até 02/01.',
    pendencias: [
      { titulo: 'Grade de janeiro', detalhe: '4 memes + 4 vídeos sérios — elaborar e deixar programado' },
      { titulo: 'Story diário 9h depois de 02/01', detalhe: 'Pauta atual acaba em 02/01 — estender' },
      { titulo: 'Meme em rascunho (vendedoras)', detalhe: 'Parado desde 23/12, faltam dois vídeos substitutos' },
      { titulo: 'Decisão do catálogo Stoqui', detalhe: 'Manter ou largar — decidir com a Aline' },
    ],
    programacao: 'Programado até 02/01 (story diário 9h + Ano Novo 01/01 00:01 confirmado). Depois disso, nada — falta a grade de janeiro.',
  },
  {
    id: 'hosana', nome: 'Dra. Hosana Moura', logo: MASCOTE_HOSANA, fundoLogo: '#191410', valor: 'R$ 600/mês',
    resumo: '4 reels + 4 carrosséis/mês · 1 dia de gravação · sem tráfego',
    contratoPara: '/trabalho/hosana/contrato',
    posts: [
      { dia: '2026-12-28', titulo: 'Carrossel rinomodelação', status: 'publicado' },
      { dia: '2026-12-30', titulo: 'Carrossel botox', status: 'agendado' },
      { dia: '2027-01-02', titulo: 'Carrossel facetas (proposto)', status: 'falta' },
      { dia: '2027-01-05', titulo: 'Carrossel clareamento (proposto)', status: 'falta' },
      { dia: '2027-01-09', titulo: 'Carrossel fio PDO (proposto)', status: 'falta' },
    ],
    pendencias: [
      { titulo: 'Postar carrossel botox hoje (30/12)', detalhe: 'Pacote pronto — tu posta' },
      { titulo: 'Confirmar fila de janeiro', detalhe: 'Facetas 02/01 · clareamento 05/01 · fio PDO 09/01 — proposto, sem resposta ainda' },
      { titulo: 'Bio nova', detalhe: 'Escolha pendente — voz dela: sorriso, naturalidade, sem exagero' },
      { titulo: 'Reembolso do domínio', detalhe: 'drahosanamoura.com.br — valor a acertar' },
    ],
    programacao: 'Programado até hoje, 30/12 (botox). Facetas, clareamento e fio PDO estão propostos — falta confirmar pra deixar programado.',
  },
]

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const ROTULO: Record<PostEditorial['status'], string> = { publicado: 'publicado ✓', agendado: 'agendado', rascunho: 'rascunho', falta: 'falta elaborar' }
const nomeMesDe = (anoMes: string) =>
  new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' })
    .format(new Date(Date.UTC(Number(anoMes.slice(0, 4)), Number(anoMes.slice(5, 7)) - 1, 1)))

export function ClienteDetalhe({ cliente }: { cliente: ClienteInfo }) {
  const hoje = hojeBrasiliaIso()
  const [vista, setVista] = useState<'dia' | 'semana' | 'mes'>('mes')
  const [mesRef, setMesRef] = useState(hoje.slice(0, 7))
  const [diaRef, setDiaRef] = useState(hoje)
  const [semanaRef, setSemanaRef] = useState(hoje)
  const [contratoAberto, setContratoAberto] = useState(false)
  const [feitas, setFeitas] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('hub-pendencias-feitas') ?? '[]') } catch { return [] }
  })
  useEffect(() => { localStorage.setItem('hub-pendencias-feitas', JSON.stringify(feitas)) }, [feitas])
  const alternar = (chave: string) =>
    setFeitas((f) => (f.includes(chave) ? f.filter((x) => x !== chave) : [...f, chave]))
  // Próxima tarefa: UM só item, cartão branco grande (protótipo aprovado).
  // O que depende dele (falta/rascunho) vem primeiro, com ação; agendado
  // só protagoniza quando não há nada dependendo dele.
  const ordenados = [...cliente.posts].sort((a, b) => a.dia.localeCompare(b.dia))
  const dependeDele = ordenados.find((p) => p.status === 'falta' || p.status === 'rascunho')
  const agendado = ordenados.find((p) => p.status === 'agendado' && p.dia >= hoje)
  const doDia = (d: string) => cliente.posts.filter((p) => p.dia === d)
  const segundaDe = (d: string) => somarDias(d, -((diaDaSemana(d) + 6) % 7))
  const semana = Array.from({ length: 7 }, (_, i) => somarDias(segundaDe(semanaRef), i))
  const diasNoMes = new Date(Number(mesRef.slice(0, 4)), Number(mesRef.slice(5, 7)), 0).getDate()
  const primeiroDow = diaDaSemana(`${mesRef}-01`)
  const trocarMes = (n: number) => {
    const d = new Date(Date.UTC(Number(mesRef.slice(0, 4)), Number(mesRef.slice(5, 7)) - 1 + n, 1))
    setMesRef(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`)
  }
  const led = (status: PostEditorial['status']) => <i className="led" data-status={status} aria-hidden />
  const pilula = (status: PostEditorial['status']) => (
    <em className="status-pilula" data-status={status}>{ROTULO[status]}</em>
  )
  const linha = (p: PostEditorial) => (
    <li key={`${p.dia}-${p.titulo}`} className={p.status === 'falta' || p.status === 'rascunho' ? 'editorial-item falta' : 'editorial-item'}>
      <span><b>{p.titulo}</b><small>{p.dia.slice(8)}/{p.dia.slice(5, 7)}</small></span>
      {pilula(p.status)}
    </li>
  )
  const postsDoMes = ordenados.filter((p) => p.dia.startsWith(mesRef))
  return (
    <div className="pt-tela">
      <Link to="/trabalho" className="cliente-voltar">← Trabalho · todos os clientes</Link>
      <header className="cliente-cabeca">
        <span className="cliente-logo" style={{ background: cliente.fundoLogo }}>
          <img src={cliente.logo} alt="" />
        </span>
        <div><h2>{cliente.nome}</h2><p>{cliente.valor}</p></div>
      </header>
      <Secao titulo="Tarefas">
        <TarefasDoCliente clienteId={cliente.id} />
      </Secao>
      <Secao titulo="Próxima tarefa">
        {dependeDele ? (
          <Link to={cliente.contratoPara} className="proxima-tarefa editorial-acao">
            <span><b>{dependeDele.titulo}</b><small>{dependeDele.dia.slice(8)}/{dependeDele.dia.slice(5, 7)}</small></span>
            {pilula(dependeDele.status)}
            <span className="editorial-abrir">Abrir →</span>
          </Link>
        ) : cliente.faltaElaborar ? (
          <div className="proxima-tarefa">
            <span><b>Falta elaborar</b><small>{cliente.faltaElaborar}</small></span>
            {pilula('falta')}
          </div>
        ) : agendado ? (
          <div className="proxima-tarefa">
            <span><b>{agendado.titulo}</b><small>{agendado.dia.slice(8)}/{agendado.dia.slice(5, 7)}</small></span>
            {pilula('agendado')}
          </div>
        ) : (
          <div className="proxima-tarefa"><span><b>Nada pendente.</b></span></div>
        )}
      </Secao>
      <Secao titulo="Pendências">
        <p className="cliente-programacao">{cliente.programacao}</p>
        <ul className="pendencias-lista">
          {cliente.pendencias.map((p) => {
            const chave = `${cliente.id}:${p.titulo}`
            const feita = feitas.includes(chave)
            return (
              <li key={chave} data-feita={feita || undefined}>
                <button className="pendencia-check" aria-pressed={feita} aria-label={`Marcar ${p.titulo}`} onClick={() => alternar(chave)}>{feita ? '✓' : ''}</button>
                <span><b>{p.titulo}</b>{p.detalhe && <small>{p.detalhe}</small>}</span>
              </li>
            )
          })}
        </ul>
        <h3 className="cliente-escopo-titulo">Próximos posts</h3>
        <ul className="editorial-lista">
          {ordenados.filter((p) => p.dia >= hoje).length
            ? ordenados.filter((p) => p.dia >= hoje).map(linha)
            : <li className="vazio">Nada programado daqui pra frente.</li>}
        </ul>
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
            {cliente.dentro && (
              <>
                <h3 className="cliente-escopo-titulo">Dentro</h3>
                <ul className="cliente-escopo">{cliente.dentro.map((i) => <li key={i}>{i}</li>)}</ul>
              </>
            )}
            {cliente.fora && (
              <>
                <h3 className="cliente-escopo-titulo">Fora</h3>
                <ul className="cliente-escopo">{cliente.fora.map((i) => <li key={i}>{i}</li>)}</ul>
              </>
            )}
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
            <div className="editorial-nav">
              <button onClick={() => setDiaRef(somarDias(diaRef, -1))} aria-label="Dia anterior">‹</button>
              <p className="editorial-dia-ref">{DIAS[diaDaSemana(diaRef)]} {diaRef.slice(8)}/{diaRef.slice(5, 7)}{diaRef === hoje ? ' · hoje' : ''}</p>
              <button onClick={() => setDiaRef(somarDias(diaRef, 1))} aria-label="Próximo dia">›</button>
            </div>
            <ul className="editorial-lista">{doDia(diaRef).length ? doDia(diaRef).map(linha) : <li className="vazio">Nada neste dia.</li>}</ul>
          </>
        )}
        {vista === 'semana' && (
          <>
            <div className="editorial-nav">
              <button onClick={() => setSemanaRef(somarDias(semanaRef, -7))} aria-label="Semana anterior">‹</button>
              <p className="editorial-dia-ref">{semana[0].slice(8)}/{semana[0].slice(5, 7)} – {semana[6].slice(8)}/{semana[6].slice(5, 7)}</p>
              <button onClick={() => setSemanaRef(somarDias(semanaRef, 7))} aria-label="Próxima semana">›</button>
            </div>
            <ol className="semana-grade">
              {semana.map((d) => (
                <li key={d} data-hoje={d === hoje || undefined}>
                  <button className="semana-dia-btn" onClick={() => { setDiaRef(d); setVista('dia') }} aria-label={`Ver ${DIAS[diaDaSemana(d)]} ${d.slice(8)}/${d.slice(5, 7)}`}>
                    <b>{DIAS[diaDaSemana(d)]}</b><span>{Number(d.slice(8))}</span>
                  </button>
                  <ul>{doDia(d).map((p) => <li key={p.titulo} data-feito={p.status === 'publicado' || undefined}>{led(p.status)}{p.titulo}</li>)}</ul>
                </li>
              ))}
            </ol>
          </>
        )}
        {vista === 'mes' && (
          <>
            <div className="editorial-mes-troca">
              <button onClick={() => trocarMes(-1)} aria-label="Mês anterior">‹</button>
              <b>{nomeMesDe(mesRef)} {mesRef.slice(0, 4)}</b>
              <button onClick={() => trocarMes(1)} aria-label="Próximo mês">›</button>
            </div>
            <div className="mes-grade" role="grid" aria-label="Dias do mês">
              {DIAS.map((d) => <span key={d} className="mes-dow">{d}</span>)}
              {Array.from({ length: primeiroDow }, (_, i) => <span key={`v${i}`} />)}
              {Array.from({ length: diasNoMes }, (_, i) => {
                const d = `${mesRef}-${String(i + 1).padStart(2, '0')}`
                const posts = doDia(d)
                const status = posts.some((p) => p.status === 'falta' || p.status === 'rascunho')
                  ? 'falta'
                  : posts.some((p) => p.status === 'agendado')
                    ? 'agendado'
                    : posts.length ? 'publicado' : null
                return (
                  <button
                    key={d}
                    className="editorial-dia"
                    data-hoje={d === hoje || undefined}
                    aria-label={`Ver ${i + 1}/${mesRef.slice(5, 7)}`}
                    onClick={() => { setDiaRef(d); setVista('dia') }}
                  >
                    {i + 1}
                    {status && led(status)}
                  </button>
                )
              })}
            </div>
            <ul className="editorial-lista">
              {postsDoMes.length ? postsDoMes.map(linha) : <li className="vazio">Nada neste mês.</li>}
            </ul>
          </>
        )}
      </Secao>
    </div>
  )
}
