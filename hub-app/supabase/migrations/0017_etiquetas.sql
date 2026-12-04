-- Caixa de Captura: etiquetas com texto e cor, que podem ser colocadas nos blocos.
-- Seguro rodar mais de uma vez.

create table if not exists public.dia_etiquetas (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome       text not null check (char_length(btrim(nome)) between 1 and 24),
  cor        text not null default 'roxo' check (cor in ('roxo', 'laranja', 'verde', 'azul', 'rosa', 'vermelho', 'amarelo', 'cinza')),
  criado_em  timestamptz not null default now()
);
create index if not exists dia_etiquetas_usuario on public.dia_etiquetas (user_id, criado_em);

alter table public.dia_etiquetas enable row level security;
revoke all on public.dia_etiquetas from public, anon, authenticated;
grant select on public.dia_etiquetas to authenticated;
grant insert (id, nome, cor), update (nome, cor), delete on public.dia_etiquetas to authenticated;

drop policy if exists dia_etiquetas_ler on public.dia_etiquetas;
drop policy if exists dia_etiquetas_criar on public.dia_etiquetas;
drop policy if exists dia_etiquetas_alterar on public.dia_etiquetas;
drop policy if exists dia_etiquetas_apagar on public.dia_etiquetas;
create policy dia_etiquetas_ler on public.dia_etiquetas for select to authenticated
  using (user_id = (select auth.uid()) and (select public.hub_autorizado()));
create policy dia_etiquetas_criar on public.dia_etiquetas for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.hub_autorizado()));
create policy dia_etiquetas_alterar on public.dia_etiquetas for update to authenticated
  using (user_id = (select auth.uid()) and (select public.hub_autorizado()))
  with check (user_id = (select auth.uid()) and (select public.hub_autorizado()));
create policy dia_etiquetas_apagar on public.dia_etiquetas for delete to authenticated
  using (user_id = (select auth.uid()) and (select public.hub_autorizado()));

-- Cada bloco guarda os ids das suas etiquetas (até 6).
alter table public.dia_blocos add column if not exists etiquetas uuid[] not null default '{}';
alter table public.dia_blocos drop constraint if exists dia_blocos_etiquetas_check;
alter table public.dia_blocos add constraint dia_blocos_etiquetas_check check (cardinality(etiquetas) <= 6);
grant insert (etiquetas), update (etiquetas) on public.dia_blocos to authenticated;

-- Apagar uma etiqueta tira ela de todos os blocos.
create or replace function public.dia__etiqueta_apagada()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.dia_blocos set etiquetas = array_remove(etiquetas, old.id) where user_id = old.user_id and old.id = any (etiquetas);
  return old;
end
$$;
drop trigger if exists dia_etiquetas_apagada on public.dia_etiquetas;
create trigger dia_etiquetas_apagada after delete on public.dia_etiquetas for each row execute function public.dia__etiqueta_apagada();
revoke all on function public.dia__etiqueta_apagada() from public, anon, authenticated;
