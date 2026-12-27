-- Sobriedade / Resistência (0019): check-in rápido, "Resisti hoje",
-- ajuste de início e desfazer recaída — confirmação obrigatória e privacidade.
-- Ana entra com 73 dias e check-in de hoje feito (teste_02); Bruno, em recomeço.

begin;
select public.teste_logar('11111111-1111-1111-1111-111111111111');
do $$
declare r jsonb; e jsonb;
begin
  -- Resistência: registra com tag e nota, conta hoje e total.
  r := public.dnsmk_resistir('trabalho', 'cobrança no fim do dia');
  assert (r ->> 'hoje')::int = 1 and (r ->> 'total')::int = 1, 'FALHA: primeira resistência deveria contar 1';
  r := public.dnsmk_resistir(null, null);
  assert (r ->> 'hoje')::int = 2, 'FALHA: segunda resistência do dia deveria contar 2';
  begin
    perform public.dnsmk_resistir('inventado', null);
    raise exception 'FALHA: gatilho fora da lista deveria ser recusado';
  exception when raise_exception then
    if sqlerrm not like 'TV:%' then raise; end if;
  end;
  begin
    insert into public.dnsmk_resistencias (user_id, dia) values (auth.uid(), public.hub_hoje());
    raise exception 'FALHA: insert direto em resistências deveria ser bloqueado';
  exception when insufficient_privilege then null; end;

  -- Check-in rápido no dia já confirmado: idempotente, não soma de novo.
  r := public.dnsmk_checkin_rapido();
  assert not (r ->> 'novo')::boolean, 'FALHA: rápido repetido não pode ser novo';
  assert (r ->> 'depois')::int = 73, 'FALHA: rápido repetido não pode somar';

  -- Ajuste de início exige confirmação explícita.
  begin
    perform public.dnsmk_ajustar_inicio(public.hub_hoje() - 109, false);
    raise exception 'FALHA: ajuste sem confirmação deveria ser recusado';
  exception when raise_exception then
    if sqlerrm not like 'TV:%' then raise; end if;
  end;
  e := public.dnsmk_ajustar_inicio(public.hub_hoje() - 109, true);
  assert (e ->> 'sequencia_atual')::int = 110, 'FALHA: ajuste deveria levar a 110 dias, veio ' || (e ->> 'sequencia_atual');
  assert (e ->> 'meta_anterior')::int = 110, 'FALHA: 110 deveria ser o marco atual';
  assert exists (select 1 from public.dnsmk_conquistas where marco = 110), 'FALHA: selo de 110 deveria existir';

  -- Recaída + desfazer: sem confirmação não desfaz; com, restaura tudo.
  r := public.dnsmk_recaida('clique errado');
  assert (r -> 'estado' ->> 'sequencia_atual')::int = 0, 'FALHA: recaída deveria zerar a sequência';
  begin
    perform public.dnsmk_desfazer_recaida(false);
    raise exception 'FALHA: desfazer sem confirmação deveria ser recusado';
  exception when raise_exception then
    if sqlerrm not like 'TV:%' then raise; end if;
  end;
  e := public.dnsmk_desfazer_recaida(true) -> 'estado';
  assert (e ->> 'sequencia_atual')::int = 110, 'FALHA: desfazer deveria restaurar os 110 dias';
  assert (e ->> 'total')::int = 110, 'FALHA: desfazer deveria restaurar o total';
  assert not (e ->> 'recaida_hoje')::boolean, 'FALHA: recaída desfeita não pode constar hoje';
  assert (select count(*) from public.dnsmk_recaidas) = 0, 'FALHA: registro desfeito deveria sair do histórico';
end $$;
rollback;

-- Bruno: check-in rápido novo soma 1 e não repete; não vê resistências da Ana.
begin;
select public.teste_logar('22222222-2222-2222-2222-222222222222');
do $$
declare r jsonb;
begin
  assert (select count(*) from public.dnsmk_resistencias) = 0, 'FALHA: Bruno viu resistência de outra pessoa';
  perform public.dnsmk_ajustar_inicio(public.hub_hoje() - 5, true);
  r := public.dnsmk_checkin_rapido();
  assert (r ->> 'novo')::boolean and (r ->> 'depois')::int = 6, 'FALHA: rápido deveria confirmar o 6º dia';
  r := public.dnsmk_checkin_rapido();
  assert not (r ->> 'novo')::boolean and (r ->> 'depois')::int = 6, 'FALHA: rápido repetido não pode somar';
  assert (select rapido from public.dnsmk_checkins where dia = public.hub_hoje()), 'FALHA: check-in rápido deveria estar marcado';
end $$;
rollback;

-- Congelamento de ofensiva (escolha consciente): saldo 1 a cada 30 dias,
-- sequência não quebra, dia marcado congelado, desfazer devolve o saldo.
begin;
select public.teste_logar('11111111-1111-1111-1111-111111111111');
do $$
declare r jsonb; e jsonb;
begin
  e := public.dnsmk_estado();
  assert (e ->> 'congelamentos_saldo')::int = 2, 'FALHA: 73 dias deveriam render 2 congelamentos';
  begin
    perform public.dnsmk_fumei_consciente('nostalgia', null, false);
    raise exception 'FALHA: congelar sem confirmação deveria ser recusado';
  exception when raise_exception then
    if sqlerrm not like 'TV:%' then raise; end if;
  end;
  e := public.dnsmk_fumei_consciente('nostalgia', 'um momento meu', true) -> 'estado';
  assert (e ->> 'sequencia_atual')::int = 73, 'FALHA: congelamento não pode quebrar a sequência';
  assert (e ->> 'congelado_hoje')::boolean, 'FALHA: hoje deveria constar congelado';
  assert not (e ->> 'recaida_hoje')::boolean, 'FALHA: dia congelado não é recaída';
  assert (e ->> 'congelamentos_saldo')::int = 1, 'FALHA: congelar deveria consumir 1 do saldo';
  assert exists (select 1 from public.dnsmk_recaidas where tipo = 'consciente' and motivo = 'nostalgia'),
    'FALHA: tipo consciente deveria ficar gravado';
  begin
    perform public.dnsmk_fumei_consciente('momento', null, true);
    raise exception 'FALHA: congelar duas vezes no mesmo dia deveria ser recusado';
  exception when raise_exception then
    if sqlerrm not like 'TV:%' then raise; end if;
  end;
  e := public.dnsmk_desfazer_recaida(true) -> 'estado';
  assert (e ->> 'sequencia_atual')::int = 73 and not (e ->> 'congelado_hoje')::boolean,
    'FALHA: desfazer deveria tirar a marca de congelado mantendo a sequência';
  assert (e ->> 'congelamentos_saldo')::int = 2, 'FALHA: desfazer deveria devolver o congelamento';
end $$;
rollback;

-- Marco de 110 na trilha de metas.
do $$ begin
  assert public.dnsmk_proxima_meta(100) = 110 and public.dnsmk_proxima_meta(110) = 120, 'FALHA: meta de 110 dias';
  assert public.dnsmk_eh_marco(110) and not public.dnsmk_eh_marco(111), 'FALHA: 110 é marco, 111 não';
end $$;
