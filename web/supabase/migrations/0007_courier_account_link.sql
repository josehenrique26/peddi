-- RF-ENT-10 | Vincula a conta autenticada ao pré-cadastro da empresa.
create or replace function public.meu_estabelecimento_id()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select p.establishment_id
  from public.profiles p
  where p.id = (select auth.uid());
$$;

revoke all on function public.meu_estabelecimento_id() from public, anon;
grant execute on function public.meu_estabelecimento_id() to authenticated;

create or replace function public.vincular_entregador(
  p_telefone text,
  p_codigo_conexao text
) returns text
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role public.user_role;
  v_profile_establishment_id uuid;
  v_establishment_id uuid;
  v_establishment_name text;
  v_telefone text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
  v_codigo text := upper(btrim(coalesce(p_codigo_conexao, '')));
  v_courier public.couriers%rowtype;
begin
  if v_uid is null then
    raise exception 'Entre na sua conta de entregador.' using errcode = '42501';
  end if;

  select p.role, p.establishment_id
    into v_role, v_profile_establishment_id
  from public.profiles p
  where p.id = v_uid
  for update;

  if not found or v_role <> 'entregador' then
    raise exception 'Esta conta não está cadastrada como entregador.' using errcode = '42501';
  end if;

  select e.id, e.nome
    into v_establishment_id, v_establishment_name
  from public.establishments e
  where e.codigo_conexao = v_codigo
  for share;

  if not found then
    raise exception 'Telefone ou código de conexão inválido.' using errcode = '22023';
  end if;

  if v_profile_establishment_id is not null
    and v_profile_establishment_id <> v_establishment_id then
    raise exception 'Esta conta já está vinculada a outra empresa.' using errcode = '42501';
  end if;

  select c.*
    into v_courier
  from public.couriers c
  where c.establishment_id = v_establishment_id
    and c.telefone = v_telefone
  for update;

  if not found or not v_courier.ativo then
    raise exception 'Telefone ou código de conexão inválido.' using errcode = '22023';
  end if;

  if v_courier.profile_id is not null and v_courier.profile_id <> v_uid then
    raise exception 'Este cadastro de entregador já está vinculado a outra conta.' using errcode = '42501';
  end if;

  update public.couriers
  set profile_id = v_uid
  where id = v_courier.id;

  update public.profiles
  set establishment_id = v_establishment_id
  where id = v_uid;

  return v_establishment_name;
end;
$$;

revoke all on function public.vincular_entregador(text, text) from public, anon;
grant execute on function public.vincular_entregador(text, text) to authenticated;

-- A conta vinculada só pode consultar pedidos da própria empresa.
drop policy if exists "orders_select_by_role" on public.orders;
create policy "orders_select_by_role"
  on public.orders for select
  to anon, authenticated
  using (
    client_id = (select auth.uid())
    or (
      client_id is null
      and (
        (select public.meu_papel()) is null
        or (select public.meu_papel()) = 'cliente'
      )
    )
    or (
      (select public.meu_papel()) = 'empresa'
      and establishment_id = (select public.meu_estabelecimento_id())
    )
    or (
      (select public.meu_papel()) = 'entregador'
      and establishment_id = (select public.meu_estabelecimento_id())
      and (
        (status = 'pronto' and delivery_id is null)
        or exists (
          select 1
          from public.deliveries d
          where d.id = orders.delivery_id
            and d.entregador_id = (select auth.uid())
        )
      )
    )
  );

drop policy if exists "orders_update_by_role" on public.orders;
create policy "orders_update_by_role"
  on public.orders for update
  to authenticated
  using (
    (
      (select public.meu_papel()) = 'empresa'
      and establishment_id = (select public.meu_estabelecimento_id())
    )
    or (
      (select public.meu_papel()) = 'entregador'
      and exists (
        select 1
        from public.deliveries d
        where d.id = orders.delivery_id
          and d.entregador_id = (select auth.uid())
      )
    )
    or (
      client_id = (select auth.uid())
      and status in ('recebido', 'em_preparo')
    )
  )
  with check (
    (
      (select public.meu_papel()) = 'empresa'
      and establishment_id = (select public.meu_estabelecimento_id())
    )
    or (
      (select public.meu_papel()) = 'entregador'
      and exists (
        select 1
        from public.deliveries d
        where d.id = orders.delivery_id
          and d.entregador_id = (select auth.uid())
      )
    )
    or (
      client_id = (select auth.uid())
      and status in ('recebido', 'em_preparo', 'cancelado')
    )
  );

-- A reserva de pedidos é atômica e sempre atribuída ao entregador autenticado.
create or replace function public.iniciar_viagem(
  p_order_ids uuid[],
  p_courier_id uuid default auth.uid()
) returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_establishment_id uuid;
  v_qtd integer := coalesce(array_length(p_order_ids, 1), 0);
  v_viagem_ativa uuid;
  v_delivery_id uuid;
  v_order_id uuid;
  v_locked_count integer := 0;
begin
  if v_uid is null or (p_courier_id is not null and p_courier_id <> v_uid) then
    raise exception 'Sessão de entregador inválida.' using errcode = '42501';
  end if;

  v_establishment_id := (select public.meu_estabelecimento_id());
  if v_establishment_id is null
    or not exists (
      select 1
      from public.couriers c
      where c.profile_id = v_uid
        and c.establishment_id = v_establishment_id
        and c.ativo
    ) then
    raise exception 'Vincule uma conta ativa de entregador a uma empresa antes de iniciar uma viagem.'
      using errcode = '42501';
  end if;

  if v_qtd = 0 then
    raise exception 'Selecione pelo menos 1 pedido para iniciar a viagem.';
  end if;
  if v_qtd > 3 then
    raise exception 'Uma viagem pode conter no máximo 3 pedidos.';
  end if;

  select d.id
    into v_viagem_ativa
  from public.deliveries d
  where d.entregador_id = v_uid
    and d.status = 'em_andamento'
  limit 1;

  if v_viagem_ativa is not null then
    raise exception 'Você já possui uma viagem em andamento. Conclua as entregas atuais antes de iniciar outra.';
  end if;

  perform o.id
  from public.orders o
  where o.id = any(p_order_ids)
    and o.establishment_id = v_establishment_id
    and o.status = 'pronto'
    and o.delivery_id is null
  for update;

  get diagnostics v_locked_count = row_count;
  if v_locked_count <> v_qtd then
    raise exception 'Um ou mais pedidos não estão disponíveis nesta empresa.';
  end if;

  insert into public.deliveries (entregador_id, status)
  values (v_uid, 'em_andamento')
  returning id into v_delivery_id;

  foreach v_order_id in array p_order_ids loop
    update public.orders
    set
      status = 'saiu_para_entrega',
      delivery_id = v_delivery_id,
      codigo_entrega = coalesce(
        codigo_entrega,
        lpad(floor(1000 + random() * 9000)::text, 4, '0')
      ),
      tentativas = 0
    where id = v_order_id;
  end loop;

  return v_delivery_id;
end;
$$;

revoke all on function public.iniciar_viagem(uuid[], uuid) from public, anon;
grant execute on function public.iniciar_viagem(uuid[], uuid) to authenticated;
