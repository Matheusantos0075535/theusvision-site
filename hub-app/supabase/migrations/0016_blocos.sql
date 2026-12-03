-- Caixa de Captura: blocos de planejamento (tarefas e compromissos) e o "Plano do Dia" de cada data.
-- Um bloco com dia = nulo está "solto" (no restante); com dia preenchido, está no plano daquela data,
-- na posição "ordem". Privado: só o dono lê e grava. Seguro rodar mais de uma vez.

create table if not exists public.dia_blocos (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  titulo         text not null check (char_length(btrim(titulo)) between 1 and 120),
  hora           text check (hora ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  cor            text not null default 'roxo' check (cor in ('roxo', 'laranja', 'verde', 'azul', 'rosa')),
  -- Lista interna do bloco: [{ "id", "texto", "feito" }]
  checklist      jsonb not null default '[]'::jsonb check (jsonb_typeof(checklist) = 'array' and pg_column_size(checklist) < 20000),
  dia            date,
  ordem          integer not null default 0,
  feito          boolean not null default false,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);
create index if not exists dia_blocos_usuario_dia on public.dia_blocos (user_id, dia, ordem);

alter table public.dia_blocos enable row level security;
revoke all on public.dia_blocos from public, anon, authenticated;
grant select on public.dia_blocos to authenticated;
grant insert (id, titulo, hora, cor, checklist, dia, ordem, feito),
      update (titulo, hora, cor, checklist, dia, ordem, feito, atualizado_em), delete on public.dia_blocos to authenticated;

drop policy if exists dia_blocos_ler on public.dia_blocos;
drop policy if exists dia_blocos_criar on public.dia_blocos;
drop policy if exists dia_blocos_alterar on public.dia_blocos;
drop policy if exists dia_blocos_apagar on public.dia_blocos;
create policy dia_blocos_ler on public.dia_blocos for select to authenticated
  using (user_id = (select auth.uid()) and (select public.hub_autorizado()));
create policy dia_blocos_criar on public.dia_blocos for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.hub_autorizado()));
create policy dia_blocos_alterar on public.dia_blocos for update to authenticated
  using (user_id = (select auth.uid()) and (select public.hub_autorizado()))
  with check (user_id = (select auth.uid()) and (select public.hub_autorizado()));
create policy dia_blocos_apagar on public.dia_blocos for delete to authenticated
  using (user_id = (select auth.uid()) and (select public.hub_autorizado()));

-- Grava o Plano do Dia inteiro de uma vez: os ids da lista entram no dia, na ordem dada;
-- os que estavam no dia e saíram da lista voltam para "solto" (e perdem o "feito").
create or replace function public.dia_blocos_plano(p_dia date, p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.hub_uid_autorizado();
  v_ids uuid[] := coalesce(p_ids, '{}');
begin
  if p_dia is null then
    raise exception 'TV: Escolha o dia do plano.' using errcode = '22023';
  end if;
  if cardinality(v_ids) > 60 then
    raise exception 'TV: O plano do dia aceita até 60 blocos.' using errcode = '22023';
  end if;
  update public.dia_blocos
    set dia = null, ordem = 0, feito = false, atualizado_em = now()
    where user_id = v_uid and dia = p_dia and not (id = any (v_ids));
  update public.dia_blocos b
    set dia = p_dia, ordem = t.ord, atualizado_em = now()
    from unnest(v_ids) with ordinality as t (id, ord)
    where b.id = t.id and b.user_id = v_uid;
end
$$;
revoke all on function public.dia_blocos_plano(date, uuid[]) from public, anon;
grant execute on function public.dia_blocos_plano(date, uuid[]) to authenticated;
