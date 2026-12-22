-- Contrato vivo dos clientes fixos (Boha, Hosana, Estrelar): o estado inteiro de cada
-- cliente num jsonb por usuário, para sincronizar entre celular e PC.
-- Privado: só o dono lê e grava. Seguro rodar mais de uma vez.

create table if not exists public.contrato_vivo (
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cliente       text not null check (cliente in ('boha', 'hosana', 'estrelar')),
  dados         jsonb not null default '{}'::jsonb
                check (jsonb_typeof(dados) = 'object' and pg_column_size(dados) < 500000),
  atualizado_em timestamptz not null default now(),
  primary key (user_id, cliente)
);

alter table public.contrato_vivo enable row level security;
revoke all on public.contrato_vivo from public, anon, authenticated;
grant select on public.contrato_vivo to authenticated;
grant insert (cliente, dados, atualizado_em), update (dados, atualizado_em) on public.contrato_vivo to authenticated;

drop policy if exists contrato_vivo_ler on public.contrato_vivo;
drop policy if exists contrato_vivo_criar on public.contrato_vivo;
drop policy if exists contrato_vivo_alterar on public.contrato_vivo;
create policy contrato_vivo_ler on public.contrato_vivo for select to authenticated
  using (user_id = (select auth.uid()) and (select public.hub_autorizado()));
create policy contrato_vivo_criar on public.contrato_vivo for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.hub_autorizado()));
create policy contrato_vivo_alterar on public.contrato_vivo for update to authenticated
  using (user_id = (select auth.uid()) and (select public.hub_autorizado()))
  with check (user_id = (select auth.uid()) and (select public.hub_autorizado()));
