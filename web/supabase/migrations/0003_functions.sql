-- RF-ENT-11 e RF-ENT-13 | Funções RPC Transacionais do Peddi
-- Garantem reserva atômica de até 3 pedidos por viagem, geração de código de 4 dígitos,
-- validação com limite de 3 tentativas e registro de falha na entrega.

-- 1) INICIAR VIAGEM (Reserva atômica com FOR UPDATE)
create or replace function public.iniciar_viagem(
  p_order_ids uuid[],
  p_courier_id uuid default auth.uid()
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_courier uuid := coalesce(p_courier_id, (select auth.uid()));
  v_qtd integer := coalesce(array_length(p_order_ids, 1), 0);
  v_viagem_ativa uuid;
  v_delivery_id uuid;
  v_order_id uuid;
  v_locked_count integer := 0;
begin
  if v_qtd = 0 then
    raise exception 'Selecione pelo menos 1 pedido para iniciar a viagem.';
  end if;

  if v_qtd > 3 then
    raise exception 'Uma viagem pode conter no máximo 3 pedidos.';
  end if;

  -- Verifica se o entregador já possui viagem ativa
  if v_courier is not null then
    select id into v_viagem_ativa
    from public.deliveries
    where entregador_id = v_courier
      and status = 'em_andamento'
    limit 1;

    if v_viagem_ativa is not null then
      raise exception 'Você já possui uma viagem em andamento. Conclua as entregas atuais antes de iniciar outra.';
    end if;
  end if;

  -- Lock pessimista para garantir que dois entregadores não reservem o mesmo pedido simultaneamente
  perform id
  from public.orders
  where id = any(p_order_ids)
    and status = 'pronto'
    and delivery_id is null
  for update;

  get diagnostics v_locked_count = row_count;
  if v_locked_count <> v_qtd then
    raise exception 'Um ou mais pedidos selecionados já foram retirados por outro entregador.';
  end if;

  -- Cria o registro da viagem
  insert into public.deliveries (entregador_id, status)
  values (v_courier, 'em_andamento')
  returning id into v_delivery_id;

  -- Atualiza cada pedido para 'saiu_para_entrega' e gera código de 4 dígitos
  foreach v_order_id in array p_order_ids loop
    update public.orders
    set
      status = 'saiu_para_entrega',
      delivery_id = v_delivery_id,
      codigo_entrega = coalesce(codigo_entrega, lpad(floor(1000 + random() * 9000)::text, 4, '0')),
      tentativas = 0
    where id = v_order_id;
  end loop;

  return v_delivery_id;
end;
$$;

-- 2) CONFIRMAR ENTREGA (Valida código de 4 dígitos e bloqueia na 3ª tentativa errada)
create or replace function public.confirmar_entrega(
  p_order_id uuid,
  p_codigo text,
  p_courier_id uuid default auth.uid()
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_order public.orders%rowtype;
  v_novas_tentativas integer;
  v_pendentes integer;
begin
  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Pedido não encontrado.';
  end if;

  if v_order.status = 'bloqueado' or v_order.tentativas >= 3 then
    raise exception 'Este pedido está bloqueado por excesso de tentativas incorretas.';
  end if;

  if v_order.status <> 'saiu_para_entrega' then
    raise exception 'Este pedido não está em rota de entrega.';
  end if;

  -- Código correto
  if trim(p_codigo) = trim(coalesce(v_order.codigo_entrega, '')) then
    update public.orders
    set status = 'entregue'
    where id = p_order_id;

    -- Se todas as paradas da viagem terminaram, finaliza a viagem
    if v_order.delivery_id is not null then
      select count(*) into v_pendentes
      from public.orders
      where delivery_id = v_order.delivery_id
        and status in ('saiu_para_entrega', 'bloqueado');

      if v_pendentes = 0 then
        update public.deliveries
        set status = 'finalizada', finalizada_em = now()
        where id = v_order.delivery_id;
      end if;
    end if;

    return jsonb_build_object('ok', true, 'status', 'entregue');
  end if;

  -- Código incorreto: incrementa tentativas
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
  else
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
  end if;
end;
$$;

-- 3) REGISTRAR FALHA NA ENTREGA (Quando o cliente não atende ou o código foi bloqueado)
create or replace function public.registrar_falha_entrega(
  p_order_id uuid,
  p_motivo text,
  p_courier_id uuid default auth.uid()
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_order public.orders%rowtype;
  v_pendentes integer;
begin
  if coalesce(length(trim(p_motivo)), 0) < 5 then
    raise exception 'Descreva o motivo da falha (mínimo de 5 caracteres).';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Pedido não encontrado.';
  end if;

  update public.orders
  set status = 'nao_concluido',
      motivo_falha = trim(p_motivo)
  where id = p_order_id;

  if v_order.delivery_id is not null then
    select count(*) into v_pendentes
    from public.orders
    where delivery_id = v_order.delivery_id
      and status in ('saiu_para_entrega', 'bloqueado');

    if v_pendentes = 0 then
      update public.deliveries
      set status = 'finalizada', finalizada_em = now()
      where id = v_order.delivery_id;
    end if;
  end if;

  return jsonb_build_object('ok', true, 'status', 'nao_concluido');
end;
$$;
