-- DuoNoSmkg: dia congelado não avança a ofensiva (regra do Matheus, 2026-12-30).
-- Uso consciente consome 1 congelamento, não quebra a sequência e não conta
-- como dia sem fumar. Ex.: 27, 28 e 29/12/2026 congelados => 119 - 3 = 116.
-- Rodar uma vez no Supabase. O front já aplica a mesma regra enquanto esta
-- migration não roda, e não desconta duas vezes depois (flag no estado).

-- Registra os dias de uso consciente relatados, se ainda não estiverem no banco.
insert into public.dnsmk_recaidas (user_id, dia, nota, sequencia_encerrada, inicio_anterior, tipo, motivo)
select j.user_id, d::date, 'Uso consciente relatado pelo Matheus em 2026-12-30', 0, j.inicio_sequencia, 'consciente', 'momento'
from public.dnsmk_jornada j
cross join unnest(array['2026-12-27','2026-12-28','2026-12-29']::date[]) d
where d::date >= j.inicio_sequencia
  and not exists (select 1 from public.dnsmk_recaidas r
                  where r.user_id = j.user_id and r.dia = d::date and r.tipo = 'consciente');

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
  v_congelados_seq integer;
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
  -- Regra 2026-12-30: dia congelado (uso consciente) NÃO avança a ofensiva
  -- e NÃO quebra. 119 de calendário - 3 congelados = 116 reais.
  select count(*) into v_congelados_seq from public.dnsmk_recaidas
   where user_id = p_uid and tipo = 'consciente'
     and dia >= j.inicio_sequencia and dia <= v_hoje;
  v_atual := greatest(0, (v_hoje - j.inicio_sequencia)
                         + case when v_checkin_hoje or v_congelado then 1 else 0 end
                         - v_congelados_seq);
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
    'congelados_datas', coalesce((select jsonb_agg(dia order by dia) from public.dnsmk_recaidas where user_id = p_uid and tipo = 'consciente' and dia >= j.inicio_sequencia and dia <= v_hoje), '[]'::jsonb),
    'regra_congelado_nao_avanca', true,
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

