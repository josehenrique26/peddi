create or replace function public.confirmar_entrega(
  p_order_id uuid,
  p_codigo text,
  p_courier_id uuid default auth.uid()
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_order public.orders%rowtype;
  v_entregador_id uuid;
  v_novas_tentativas integer;
  v_pendentes integer;
begin
  if v_uid is null
    or (p_courier_id is not null and p_courier_id <> v_uid)
    or coalesce((select public.meu_papel())::text, '') <> 'entregador' then
    raise exception 'Sessão de entregador inválida.' using errcode = '42501';
  end if;

  select *
    into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Pedido não encontrado.';
  end if;

  if v_order.delivery_id is null then
    raise exception 'Este pedido não pertence a uma viagem ativa.';
  end if;

  select d.entregador_id
    into v_entregador_id
  from public.deliveries d
  where d.id = v_order.delivery_id
  for update;

  if not found or v_entregador_id is distinct from v_uid then
    raise exception 'Esta entrega não pertence à sua conta.'
      using errcode = '42501';
  end if;

  if v_order.status = 'bloqueado' or v_order.tentativas >= 3 then
    raise exception 'Este pedido está bloqueado por excesso de tentativas incorretas.';
  end if;

  if v_order.status <> 'saiu_para_entrega' then
    raise exception 'Este pedido não está em rota de entrega.';
  end if;

  if trim(p_codigo) = trim(coalesce(v_order.codigo_entrega, '')) then
    update public.orders
    set status = 'entregue',
        codigo_entrega = null
    where id = p_order_id;

    select count(*)
      into v_pendentes
    from public.orders
    where delivery_id = v_order.delivery_id
      and status in ('saiu_para_entrega', 'bloqueado');

    if v_pendentes = 0 then
      update public.deliveries
      set status = 'finalizada',
          finalizada_em = now()
      where id = v_order.delivery_id
        and entregador_id = v_uid;
    end if;

    return jsonb_build_object('ok', true, 'status', 'entregue');
  end if;

  v_novas_tentativas := v_order.tentativas + 1;

  if v_novas_tentativas >= 3 then
    update public.orders
    set tentativas = v_novas_tentativas,
        status = 'bloqueado'
    where id = p_order_id;

    return jsonb_build_object(
      'ok', false,
      'bloqueado', true,
      'tentativas', v_novas_tentativas,
      'erro', 'Limite de 3 tentativas atingido. Confirmação bloqueada; registre o motivo da falha.'
    );
  end if;

  update public.orders
  set tentativas = v_novas_tentativas
  where id = p_order_id;

  return jsonb_build_object(
    'ok', false,
    'bloqueado', false,
    'tentativas', v_novas_tentativas,
    'restantes', 3 - v_novas_tentativas,
    'erro', format('Código incorreto. Restam %s tentativa(s).', 3 - v_novas_tentativas)
  );
end;
$$;

revoke all on function public.confirmar_entrega(uuid, text, uuid) from public, anon;
grant execute on function public.confirmar_entrega(uuid, text, uuid) to authenticated;

update public.deliveries d
set status = 'finalizada',
    finalizada_em = coalesce(d.finalizada_em, now())
where d.status = 'em_andamento'
  and not exists (
    select 1
    from public.orders o
    where o.delivery_id = d.id
      and o.status in ('saiu_para_entrega', 'bloqueado')
  );
