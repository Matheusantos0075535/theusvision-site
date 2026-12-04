-- Caixa de Captura: blocos, plano do dia e privacidade.
begin;
select public.teste_logar('11111111-1111-1111-1111-111111111111');
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid(); d date := public.hub_hoje() + 1;
begin
  insert into public.dia_blocos (id, titulo, hora, cor, checklist) values (a, 'Reunião', '14:30', 'azul', '[{"id":"1","texto":"preparar","feito":false}]');
  insert into public.dia_blocos (id, titulo) values (b, 'Treino'), (c, 'Mercado');
  begin insert into public.dia_blocos (titulo, hora) values ('x', '25:99'); raise exception 'FALHA: aceitou hora inválida';
  exception when check_violation then null; end;
  begin insert into public.dia_blocos (titulo, cor) values ('x', 'vermelho'); raise exception 'FALHA: aceitou cor inválida';
  exception when check_violation then null; end;
  begin insert into public.dia_blocos (titulo, checklist) values ('x', '{"a":1}'); raise exception 'FALHA: aceitou checklist que não é lista';
  exception when check_violation then null; end;
  begin update public.dia_blocos set user_id = '22222222-2222-2222-2222-222222222222' where id = a; raise exception 'FALHA: deixou trocar o dono';
  exception when insufficient_privilege then null; end;

  perform public.dia_blocos_plano(d, array[c, a, b]);
  assert (select ordem from public.dia_blocos where id = c) = 1 and (select ordem from public.dia_blocos where id = a) = 2 and (select ordem from public.dia_blocos where id = b) = 3, 'FALHA: ordem do plano';
  assert (select count(*) from public.dia_blocos where dia = d) = 3, 'FALHA: blocos não entraram no dia';
  update public.dia_blocos set feito = true where id = a;
  perform public.dia_blocos_plano(d, array[c, b]);
  assert (select dia from public.dia_blocos where id = a) is null, 'FALHA: bloco devolvido deveria ficar solto';
  assert (select feito from public.dia_blocos where id = a) = false, 'FALHA: bloco devolvido deveria perder o feito';
  assert (select ordem from public.dia_blocos where id = b) = 2, 'FALHA: reordenação após devolver';
  perform public.dia_blocos_plano(d, '{}');
  assert (select count(*) from public.dia_blocos where dia is not null) = 0, 'FALHA: plano vazio deveria soltar tudo';
end $$;

select public.teste_logar('22222222-2222-2222-2222-222222222222');
do $$
declare v uuid;
begin
  assert (select count(*) from public.dia_blocos) = 0, 'FALHA: vê blocos de outro usuário';
  insert into public.dia_blocos (titulo) values ('meu') returning id into v;
  select id into v from public.dia_blocos where titulo = 'meu';
  perform public.dia_blocos_plano(public.hub_hoje(), array[gen_random_uuid()]);
  assert (select count(*) from public.dia_blocos where dia is not null) = 0, 'FALHA: id desconhecido não deveria mexer em nada';
end $$;
rollback;

begin;
select public.teste_logar('11111111-1111-1111-1111-111111111111');
do $$
declare e1 uuid := gen_random_uuid(); e2 uuid := gen_random_uuid(); b uuid := gen_random_uuid();
begin
  insert into public.dia_etiquetas (id, nome, cor) values (e1, 'Trabalho', 'azul'), (e2, 'Casa', 'verde');
  begin insert into public.dia_etiquetas (nome, cor) values ('x', 'dourado'); raise exception 'FALHA: aceitou cor inválida';
  exception when check_violation then null; end;
  begin insert into public.dia_etiquetas (nome) values ('   '); raise exception 'FALHA: aceitou nome vazio';
  exception when check_violation then null; end;
  insert into public.dia_blocos (id, titulo, etiquetas) values (b, 'Relatório', array[e1, e2]);
  update public.dia_blocos set etiquetas = array[e1] where id = b;
  begin update public.dia_blocos set etiquetas = array[e1,e1,e1,e1,e1,e1,e1] where id = b; raise exception 'FALHA: aceitou mais de 6 etiquetas';
  exception when check_violation then null; end;
  delete from public.dia_etiquetas where id = e1;
  assert (select etiquetas from public.dia_blocos where id = b) = '{}', 'FALHA: etiqueta apagada deveria sair do bloco';
end $$;
select public.teste_logar('22222222-2222-2222-2222-222222222222');
do $$ begin assert (select count(*) from public.dia_etiquetas) = 0, 'FALHA: vê etiquetas de outro usuário'; end $$;
rollback;
