-- DuoNoSmkg: Sobriedade / Resistência.
-- Check-in rápido em 1 clique, registro "Resisti hoje", ajuste manual da data
-- de início e desfazer recaída — sempre com confirmação explícita nas ações
-- que mexem na sequência. Mesmo padrão de privacidade da 0002: cada pessoa
-- lê só os próprios registros; escrita só pelas funções security definer.

-- ---------- marco de 110 dias entra na trilha ----------

create or replace function public.dnsmk_proxima_meta(p_dias integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    (select m from unnest(array[7, 14, 21, 30, 45, 60, 72, 80, 90, 100, 110, 120, 150, 180, 270, 365]) m
      where m > p_dias order by m limit 1),
    365 + 90 * (floor((p_dias - 365) / 90.0)::integer + 1)
  )
$$;

create or replace function public.dnsmk_meta_anterior(p_dias integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when p_dias >= 365 then 365 + 90 * floor((p_dias - 365) / 90.0)::integer
    else coalesce(
      (select m from unnest(array[7, 14, 21, 30, 45, 60, 72, 80, 90, 100, 110, 120, 150, 180, 270]) m
        where m <= p_dias order by m desc limit 1), 0)
  end
$$;

create or replace function public.dnsmk_marcos_ate(p_dias integer)
returns setof integer
language sql
immutable
set search_path = ''
as $$
  select m from unnest(array[7, 14, 21, 30, 45, 60, 72, 80, 90, 100, 110, 120, 150, 180, 270, 365]) m where m <= p_dias
  union all
  select g from generate_series(455, greatest(p_dias, 0), 90) g
$$;

-- Quem já passou dos 110 ganha o selo retroativamente.
insert into public.dnsmk_conquistas (user_id, marco, conquistado_em)
select j.user_id, 110, j.inicio_sequencia + 109
from public.dnsmk_jornada j
where public.hub_hoje() - j.inicio_sequencia >= 110
on conflict do nothing;


-- Estado atualizado: dia congelado (escolha consciente) mantém a ofensiva —
-- conta como dia da sequência, igual ao congelamento do Duolingo — e o saldo
-- de congelamentos entra no retorno. Ganho: 1 congelamento a cada 30 dias
-- limpos acumulados (total); gasto: 1 por dia consciente registrado.
create or replace function public.dnsmk__estado(p_uid uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hoje         date := public.hub_hoje();
  j              public.dnsmk_jornada;
  v_checkin_hoje boolean;
  v_congelado    boolean;
  v_atual        integer;
  v_total        integer;
  v_usados       integer;
  v_dia_jornada  integer;
  v_pendentes    date[];
  v_apoio        boolean := false;
  v_ultimos      record;
  v_licao        record;
begin
  select * into j from public.dnsmk_jornada where user_id = p_uid;
  if not found then
    return jsonb_build_object('tem_jornada', false, 'hoje', v_hoje);
  end if;

  v_checkin_hoje := exists (select 1 from public.dnsmk_checkins where user_id = p_uid and dia = v_hoje);
  v_congelado := exists (select 1 from public.dnsmk_recaidas
                         where user_id = p_uid and dia = v_hoje and tipo = 'consciente');
  v_atual := greatest(0, (v_hoje - j.inicio_sequencia)
                         + case when v_checkin_hoje or v_congelado then 1 else 0 end);
  v_total := j.dias_anteriores + v_atual;
  select count(*) into v_usados from public.dnsmk_recaidas where user_id = p_uid and tipo = 'consciente';
  v_dia_jornada := greatest(1, v_hoje - j.inicio_sequencia + 1);

  select coalesce(array_agg(d::date order by d desc), '{}') into v_pendentes
  from generate_series(v_hoje - 2, v_hoje - 1, interval '1 day') d
  where d::date >= j.inicio_sequencia
    and not exists (select 1 from public.dnsmk_checkins c where c.user_id = p_uid and c.dia = d::date)
    and not exists (select 1 from public.dnsmk_recaidas r
                    where r.user_id = p_uid and r.dia = d::date and r.tipo = 'consciente');

  select count(*) as n, bool_and(humor <= 2) as baixos, max(dia) as ultimo, min(dia) as primeiro into v_ultimos
  from (select humor, dia from public.dnsmk_checkins where user_id = p_uid order by dia desc limit 3) t;
  v_apoio := v_ultimos.n = 3 and v_ultimos.baixos and v_ultimos.ultimo - v_ultimos.primeiro = 2
             and v_ultimos.ultimo >= v_hoje - 1;

  select c.id, c.unidade, c.dia, (c.dia <= v_dia_jornada) as liberada into v_licao
  from public.dnsmk_licoes_catalogo c
  where not exists (select 1 from public.dnsmk_licoes l where l.user_id = p_uid and l.licao_id = c.id)
  order by (c.dia <= v_dia_jornada) desc, c.dia
  limit 1;

  return jsonb_build_object(
    'tem_jornada', true,
    'hoje', v_hoje,
    'inicio_sequencia', j.inicio_sequencia,
    'dia_da_jornada', v_dia_jornada,
    'sequencia_atual', v_atual,
    'checkin_hoje', v_checkin_hoje,
    'congelado_hoje', v_congelado,
    'congelamentos_saldo', greatest(0, floor(v_total / 30.0)::integer - v_usados),
    'congelamentos_usados', v_usados,
    'melhor', greatest(j.melhor_anterior, v_atual),
    'total', v_total,
    'proxima_meta', public.dnsmk_proxima_meta(v_atual),
    'meta_anterior', public.dnsmk_meta_anterior(v_atual),
    'pendentes', to_jsonb(v_pendentes),
    'apoio_humor', coalesce(v_apoio, false),
    'recaida_hoje', exists (select 1 from public.dnsmk_recaidas
                            where user_id = p_uid and dia = v_hoje and tipo = 'recaida'),
    'proxima_licao', case when v_licao.id is null then null else jsonb_build_object(
      'id', v_licao.id, 'unidade', v_licao.unidade, 'dia', v_licao.dia, 'liberada', v_licao.liberada) end
  );
end
$$;

-- ---------- check-in rápido: confirma o dia sem o questionário ----------

alter table public.dnsmk_checkins
  add column rapido boolean not null default false,
  alter column humor drop not null,
  alter column fissura drop not null,
  alter column sono drop not null,
  alter column ansiedade drop not null,
  add constraint dnsmk_checkins_completo_ou_rapido check (
    rapido or (humor is not null and fissura is not null and sono is not null and ansiedade is not null)
  );

create function public.dnsmk_checkin_rapido()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.hub_uid_autorizado();
  v_hoje   date := public.hub_hoje();
  j        public.dnsmk_jornada;
  v_antes  jsonb;
  v_depois jsonb;
  v_id     bigint;
  v_atual  integer;
  v_selo   integer;
begin
  select * into j from public.dnsmk_jornada where user_id = v_uid for update;
  if not found then
    raise exception 'TV: Comece sua jornada antes do primeiro check-in.';
  end if;
  if v_hoje < j.inicio_sequencia then
    raise exception 'TV: Hoje ainda não é dia de check-in nesta sequência.';
  end if;

  v_antes := public.dnsmk__estado(v_uid);

  insert into public.dnsmk_checkins (user_id, dia, rapido)
  values (v_uid, v_hoje, true)
  on conflict (user_id, dia) do nothing
  returning id into v_id;

  v_depois := public.dnsmk__estado(v_uid);
  v_atual := (v_depois ->> 'sequencia_atual')::integer;

  if v_id is not null then
    with novos as (
      insert into public.dnsmk_conquistas (user_id, marco, conquistado_em)
      select v_uid, m, v_hoje from public.dnsmk_marcos_ate(v_atual) m
      on conflict do nothing
      returning marco
    )
    select max(marco) into v_selo from novos;
  end if;

  return jsonb_build_object(
    'novo', v_id is not null,
    'retroativo', false,
    'antes', (v_antes ->> 'sequencia_atual')::integer,
    'depois', v_atual,
    'eh_marco', v_id is not null and public.dnsmk_eh_marco(v_atual),
    'selo_novo', v_selo,
    'estado', v_depois
  );
end
$$;

-- ---------- "Resisti hoje": gatilho enfrentado sem fumar ----------

create table public.dnsmk_resistencias (
  id        bigint generated always as identity primary key,
  user_id   uuid not null references auth.users (id) on delete cascade,
  dia       date not null,
  gatilho   text check (gatilho in ('trabalho', 'cansaco', 'financeiro', 'social',
                                    'estresse', 'frustracao', 'cobranca', 'outro')),
  nota      text check (char_length(nota) <= 140),
  criado_em timestamptz not null default now()
);

create index dnsmk_resistencias_user_dia on public.dnsmk_resistencias (user_id, dia desc);

alter table public.dnsmk_resistencias enable row level security;
revoke all on public.dnsmk_resistencias from public, anon, authenticated;
grant select on public.dnsmk_resistencias to authenticated;

create policy dnsmk_resistencias_proprias on public.dnsmk_resistencias for select to authenticated
  using (user_id = (select auth.uid()) and (select public.hub_autorizado()));

create function public.dnsmk_resistir(p_gatilho text, p_nota text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := public.hub_uid_autorizado();
  v_hoje date := public.hub_hoje();
  v_id   bigint;
begin
  if not exists (select 1 from public.dnsmk_jornada where user_id = v_uid) then
    raise exception 'TV: Comece sua jornada antes de registrar uma resistência.';
  end if;
  if p_gatilho is not null and p_gatilho not in
     ('trabalho', 'cansaco', 'financeiro', 'social', 'estresse', 'frustracao', 'cobranca', 'outro') then
    raise exception 'TV: Gatilho fora da lista.';
  end if;

  insert into public.dnsmk_resistencias (user_id, dia, gatilho, nota)
  values (v_uid, v_hoje, p_gatilho, left(nullif(btrim(p_nota), ''), 140))
  returning id into v_id;

  return jsonb_build_object(
    'id', v_id,
    'dia', v_hoje,
    'hoje', (select count(*) from public.dnsmk_resistencias where user_id = v_uid and dia = v_hoje),
    'total', (select count(*) from public.dnsmk_resistencias where user_id = v_uid)
  );
end
$$;

-- ---------- ajuste manual da data de início (só com confirmação) ----------

create function public.dnsmk_ajustar_inicio(p_inicio date, p_confirmar boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := public.hub_uid_autorizado();
  v_hoje date := public.hub_hoje();
  j      public.dnsmk_jornada;
  v_dias integer;
begin
  if p_confirmar is not true then
    raise exception 'TV: Confirme o ajuste da data de início para continuar.';
  end if;
  if p_inicio is null or p_inicio > v_hoje + 1 then
    raise exception 'TV: A data de início não pode ficar depois de amanhã.';
  end if;
  if p_inicio < v_hoje - 3650 then
    raise exception 'TV: Escolha uma data dos últimos 10 anos.';
  end if;

  select * into j from public.dnsmk_jornada where user_id = v_uid for update;
  if not found then
    raise exception 'TV: Você ainda não tem uma jornada iniciada.';
  end if;

  update public.dnsmk_jornada set inicio_sequencia = p_inicio where user_id = v_uid;

  -- Marcos já vividos na nova contagem entram; selos antigos nunca são apagados.
  v_dias := greatest(0, v_hoje - p_inicio);
  insert into public.dnsmk_conquistas (user_id, marco, conquistado_em)
  select v_uid, m, p_inicio + m - 1 from public.dnsmk_marcos_ate(v_dias) m
  on conflict do nothing;

  return public.dnsmk__estado(v_uid);
end
$$;

-- ---------- recaída reversível: guarda o início anterior ----------

alter table public.dnsmk_recaidas
  add column inicio_anterior date,
  add column tipo text not null default 'recaida' check (tipo in ('recaida', 'consciente')),
  add column motivo text check (motivo in ('nostalgia', 'momento', 'lembranca', 'conviccao', 'outro'));

create or replace function public.dnsmk_recaida(p_nota text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid        uuid := public.hub_uid_autorizado();
  v_hoje       date := public.hub_hoje();
  j            public.dnsmk_jornada;
  v_encerrada  integer;
begin
  select * into j from public.dnsmk_jornada where user_id = v_uid for update;
  if not found then
    raise exception 'TV: Você ainda não tem uma jornada iniciada.';
  end if;

  if j.inicio_sequencia > v_hoje then
    if nullif(btrim(p_nota), '') is not null then
      update public.dnsmk_recaidas set nota = left(btrim(p_nota), 500)
      where id = (select max(id) from public.dnsmk_recaidas where user_id = v_uid and dia = v_hoje);
    end if;
    return jsonb_build_object('dias_da_sequencia', 0, 'estado', public.dnsmk__estado(v_uid));
  end if;

  v_encerrada := (public.dnsmk__estado(v_uid) ->> 'sequencia_atual')::integer;

  insert into public.dnsmk_recaidas (user_id, dia, nota, sequencia_encerrada, inicio_anterior)
  values (v_uid, v_hoje, left(nullif(btrim(p_nota), ''), 500), v_encerrada, j.inicio_sequencia);

  update public.dnsmk_jornada
  set dias_anteriores  = dias_anteriores + v_encerrada,
      melhor_anterior  = greatest(melhor_anterior, v_encerrada),
      inicio_sequencia = v_hoje + 1
  where user_id = v_uid;

  return jsonb_build_object('dias_da_sequencia', v_encerrada, 'estado', public.dnsmk__estado(v_uid));
end
$$;

-- Desfaz a recaída de hoje (clique acidental / registro errado), só com
-- confirmação explícita. Restaura o início anterior e o total; o histórico
-- de check-ins e selos fica intacto.
create function public.dnsmk_desfazer_recaida(p_confirmar boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := public.hub_uid_autorizado();
  v_hoje date := public.hub_hoje();
  j      public.dnsmk_jornada;
  r      public.dnsmk_recaidas;
begin
  if p_confirmar is not true then
    raise exception 'TV: Confirme para desfazer o registro de recaída.';
  end if;

  select * into j from public.dnsmk_jornada where user_id = v_uid for update;
  if not found then
    raise exception 'TV: Você ainda não tem uma jornada iniciada.';
  end if;

  select * into r from public.dnsmk_recaidas
  where user_id = v_uid and dia = v_hoje
  order by id desc limit 1;
  if not found then
    raise exception 'TV: Não há registro de hoje para desfazer.';
  end if;

  -- Dia congelado (escolha consciente): a sequência nunca quebrou;
  -- desfazer só apaga a marca e devolve o congelamento ao saldo.
  if r.tipo = 'consciente' then
    delete from public.dnsmk_recaidas where id = r.id;
    return jsonb_build_object('estado', public.dnsmk__estado(v_uid));
  end if;

  if j.inicio_sequencia <> v_hoje + 1 then
    raise exception 'TV: Não há recaída de hoje para desfazer.';
  end if;
  if r.inicio_anterior is null then
    raise exception 'TV: Essa recaída foi registrada antes do desfazer existir e não pode ser revertida por aqui.';
  end if;

  delete from public.dnsmk_recaidas where id = r.id;

  update public.dnsmk_jornada
  set inicio_sequencia = r.inicio_anterior,
      dias_anteriores  = greatest(0, dias_anteriores - r.sequencia_encerrada)
  where user_id = v_uid;

  return jsonb_build_object('estado', public.dnsmk__estado(v_uid));
end
$$;

-- "Fumei hoje — escolha consciente": congelamento de ofensiva, a matemática
-- do Duolingo. Consome 1 congelamento do saldo (ganho: 1 a cada 30 dias
-- limpos acumulados), o dia fica marcado como congelado no histórico e a
-- sequência NÃO quebra nem recomeça: continua no dia seguinte. Registro
-- distinto da recaída, sem linguagem de falha. Confirmação obrigatória e
-- reversível pelo desfazer acima (que devolve o congelamento).
create function public.dnsmk_fumei_consciente(p_motivo text, p_nota text, p_confirmar boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.hub_uid_autorizado();
  v_hoje   date := public.hub_hoje();
  j        public.dnsmk_jornada;
  v_estado jsonb;
  v_atual  integer;
begin
  if p_confirmar is not true then
    raise exception 'TV: Confirme o uso do congelamento para continuar.';
  end if;
  if p_motivo is not null and p_motivo not in ('nostalgia', 'momento', 'lembranca', 'conviccao', 'outro') then
    raise exception 'TV: Motivo fora da lista.';
  end if;

  select * into j from public.dnsmk_jornada where user_id = v_uid for update;
  if not found then
    raise exception 'TV: Você ainda não tem uma jornada iniciada.';
  end if;
  if j.inicio_sequencia > v_hoje then
    raise exception 'TV: Hoje já tem um registro de recomeço. Se foi engano, dá para desfazer no Perfil.';
  end if;
  if exists (select 1 from public.dnsmk_recaidas
             where user_id = v_uid and dia = v_hoje and tipo = 'consciente') then
    raise exception 'TV: Hoje já está congelado. A ofensiva está protegida.';
  end if;

  v_estado := public.dnsmk__estado(v_uid);
  if (v_estado ->> 'congelamentos_saldo')::integer < 1 then
    raise exception 'TV: Sem congelamentos no saldo. Você ganha 1 a cada 30 dias limpos.';
  end if;

  insert into public.dnsmk_recaidas (user_id, dia, nota, sequencia_encerrada, inicio_anterior, tipo, motivo)
  values (v_uid, v_hoje, left(nullif(btrim(p_nota), ''), 500), 0, j.inicio_sequencia, 'consciente', p_motivo);

  v_estado := public.dnsmk__estado(v_uid);
  v_atual := (v_estado ->> 'sequencia_atual')::integer;
  insert into public.dnsmk_conquistas (user_id, marco, conquistado_em)
  select v_uid, m, v_hoje from public.dnsmk_marcos_ate(v_atual) m
  on conflict do nothing;

  return jsonb_build_object('estado', public.dnsmk__estado(v_uid));
end
$$;

-- ---------- permissões das funções novas ----------

revoke all on function public.dnsmk_checkin_rapido() from public, anon;
revoke all on function public.dnsmk_resistir(text, text) from public, anon;
revoke all on function public.dnsmk_ajustar_inicio(date, boolean) from public, anon;
revoke all on function public.dnsmk_desfazer_recaida(boolean) from public, anon;
revoke all on function public.dnsmk_fumei_consciente(text, text, boolean) from public, anon;

grant execute on function public.dnsmk_checkin_rapido() to authenticated;
grant execute on function public.dnsmk_resistir(text, text) to authenticated;
grant execute on function public.dnsmk_ajustar_inicio(date, boolean) to authenticated;
grant execute on function public.dnsmk_desfazer_recaida(boolean) to authenticated;
grant execute on function public.dnsmk_fumei_consciente(text, text, boolean) to authenticated;
