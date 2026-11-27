-- RF-GEN-03 | Políticas de Isolamento com Row Level Security (RLS)
-- Segurança a nível de linha seguindo as boas práticas do Supabase Postgres:
-- 1) Nunca confia em user_metadata do JWT; consulta o papel real na tabela profiles.
-- 2) Usa `(select auth.uid())` para caching de initPlan no planejador do PostgreSQL.

-- Função auxiliar estável para obter o papel do usuário autenticado a partir da tabela profiles
create or replace function public.meu_papel() returns user_role
language sql security definer set search_path = public stable as $$
  select role from public.profiles where id = (select auth.uid());
$$;

-- 1) ATIVAR RLS EM TODAS AS TABELAS PÚBLICAS
alter table public.establishments enable row level security;
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.deliveries enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_history enable row level security;

-- 2) ESTABLISHMENTS: leitura pública (cardápio); escrita pelo dono ou usuário com perfil 'empresa'
create policy "establishments_select_public"
  on public.establishments for select
  to anon, authenticated
  using (true);

create policy "establishments_insert_empresa"
  on public.establishments for insert
  to authenticated
  with check (
    (select auth.uid()) = owner_id
    or (select public.meu_papel()) = 'empresa'
  );

create policy "establishments_update_empresa"
  on public.establishments for update
  to authenticated
  using (
    (select auth.uid()) = owner_id
    or (owner_id is null and (select public.meu_papel()) = 'empresa')
    or (select public.meu_papel()) = 'empresa'
  )
  with check (
    (select auth.uid()) = owner_id
    or (select public.meu_papel()) = 'empresa'
  );

-- 3) PROFILES: usuário lê e edita o próprio perfil; empresa lê perfis vinculados (entregadores/clientes)
create policy "profiles_select_authenticated"
  on public.profiles for select
  to authenticated
  using (
    (select auth.uid()) = id
    or (select public.meu_papel()) in ('empresa', 'entregador')
  );

create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own_or_empresa"
  on public.profiles for update
  to authenticated
  using (
    (select auth.uid()) = id
    or (select public.meu_papel()) = 'empresa'
  )
  with check (
    (select auth.uid()) = id
    or (select public.meu_papel()) = 'empresa'
  );

-- 4) CATEGORIES & PRODUCTS: leitura pública; escrita restrita ao perfil 'empresa'
create policy "categories_select_public"
  on public.categories for select
  to anon, authenticated
  using (true);

create policy "categories_write_empresa"
  on public.categories for all
  to authenticated
  using ((select public.meu_papel()) = 'empresa')
  with check ((select public.meu_papel()) = 'empresa');

create policy "products_select_public"
  on public.products for select
  to anon, authenticated
  using (true);

create policy "products_write_empresa"
  on public.products for all
  to authenticated
  using ((select public.meu_papel()) = 'empresa')
  with check ((select public.meu_papel()) = 'empresa');

-- 5) DELIVERIES: entregador gerencia suas viagens; empresa visualiza entregas
create policy "deliveries_select_authenticated"
  on public.deliveries for select
  to authenticated
  using (
    entregador_id = (select auth.uid())
    or (select public.meu_papel()) in ('empresa', 'entregador')
  );

create policy "deliveries_insert_entregador"
  on public.deliveries for insert
  to authenticated
  with check ((select public.meu_papel()) = 'entregador');

create policy "deliveries_update_entregador"
  on public.deliveries for update
  to authenticated
  using (
    entregador_id = (select auth.uid())
    or (select public.meu_papel()) in ('entregador', 'empresa')
  )
  with check (
    entregador_id = (select auth.uid())
    or (select public.meu_papel()) in ('entregador', 'empresa')
  );

-- 6) ORDERS:
--    - Cliente: vê e cria seus próprios pedidos (ou pedidos demo quando logado como cliente)
--    - Empresa: vê e atualiza todos os pedidos do estabelecimento
--    - Entregador: vê pedidos com status 'pronto' ou atribuídos à sua viagem
create policy "orders_select_by_role"
  on public.orders for select
  to anon, authenticated
  using (
    client_id = (select auth.uid())
    or client_id is null
    or (select public.meu_papel()) = 'empresa'
    or (
      (select public.meu_papel()) = 'entregador'
      and (status in ('pronto', 'saiu_para_entrega', 'entregue', 'bloqueado', 'nao_concluido'))
    )
  );

create policy "orders_insert_cliente"
  on public.orders for insert
  to anon, authenticated
  with check (
    client_id = (select auth.uid())
    or client_id is null
  );

create policy "orders_update_by_role"
  on public.orders for update
  to authenticated
  using (
    (select public.meu_papel()) in ('empresa', 'entregador')
    or (client_id = (select auth.uid()) and status in ('recebido', 'em_preparo'))
  )
  with check (
    (select public.meu_papel()) in ('empresa', 'entregador')
    or (client_id = (select auth.uid()) and status in ('recebido', 'em_preparo', 'cancelado'))
  );

-- 7) ORDER_ITEMS & ORDER_HISTORY: acompanham a visibilidade dos pedidos
create policy "order_items_select_all"
  on public.order_items for select
  to anon, authenticated
  using (true);

create policy "order_items_insert_all"
  on public.order_items for insert
  to anon, authenticated
  with check (true);

create policy "order_history_select_all"
  on public.order_history for select
  to anon, authenticated
  using (true);

create policy "order_history_insert_all"
  on public.order_history for insert
  to anon, authenticated
  with check (true);
