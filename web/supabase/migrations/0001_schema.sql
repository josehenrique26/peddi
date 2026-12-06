-- RF-GEN-01 | Schema do Peddi (Projeto 1.2)
-- Os nomes de colunas seguem o que as páginas em web/src/app consultam e incluem todos os campos do Vanilla.

-- 1) TIPOS ENUMERADOS: o banco recusa qualquer valor fora da lista.
create type user_role as enum ('cliente', 'empresa', 'entregador');

create type order_status as enum (
  'recebido', 'em_preparo', 'pronto', 'saiu_para_entrega',
  'entregue', 'cancelado', 'rejeitado', 'bloqueado', 'nao_concluido'
);

create type delivery_status as enum ('em_andamento', 'finalizada');

-- 2) ESTABELECIMENTO: pertence a um usuário (dono). Preparado para várias lojas.
-- owner_id é opcional apenas para permitir dados de seed antes do cadastro no Auth.
create table establishments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete set null,
  nome text not null,
  tipo_negocio text not null default 'Pizzaria',
  endereco text not null default '',
  descricao text default '',
  slug text unique not null,
  logo_url text,
  cor_marca text not null default '#FF6A1A',
  icone_marca text not null default '🍕',
  taxa_entrega integer not null default 0 check (taxa_entrega >= 0), -- centavos
  ativo boolean not null default true,
  codigo_conexao text unique not null,                               -- código de 4 a 10 caracteres
  created_at timestamptz not null default now()
);

-- 3) PERFIL: 1 linha por usuário do Supabase Auth, com o papel dele.
create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  telefone text,
  role user_role not null default 'cliente',
  establishment_id uuid references establishments (id) on delete set null, -- vínculo da empresa ou entregador
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4) CARDÁPIO
create table categories (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid references establishments (id) on delete cascade,
  nome text not null
);

create table products (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid references establishments (id) on delete cascade,
  category_id uuid references categories (id) on delete set null,
  nome text not null,
  descricao text,
  preco integer not null check (preco > 0),  -- centavos
  imagem_url text,
  icone_emoji text default '🍕',
  disponivel boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5) VIAGEM: agrupa até 3 pedidos de um entregador.
create table deliveries (
  id uuid primary key default gen_random_uuid(),
  entregador_id uuid references profiles (id) on delete set null,
  status delivery_status not null default 'em_andamento',
  iniciada_em timestamptz not null default now(),
  finalizada_em timestamptz
);

-- 6) PEDIDO: guarda a taxa e o total no momento da compra.
create table orders (
  id uuid primary key default gen_random_uuid(),
  codigo_curto text,
  establishment_id uuid references establishments (id) on delete cascade,
  client_id uuid default auth.uid() references profiles (id) on delete set null,
  delivery_id uuid references deliveries (id) on delete set null,
  status order_status not null default 'recebido',
  nome_cliente text not null,
  telefone text not null,
  cep text,
  endereco text not null,
  bairro text not null,
  cidade text,
  complemento text,
  forma_pagamento text not null default 'pix',
  subtotal integer not null default 0,
  taxa_entrega integer not null default 0,
  total integer not null,
  codigo_entrega text,
  tentativas integer not null default 0,
  motivo_falha text,
  created_at timestamptz not null default now()
);

-- 7) ITENS: preco_unitario congela o preço da compra, mesmo que o cardápio mude.
create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  product_id uuid references products (id) on delete set null,
  nome_produto text,
  quantidade integer not null check (quantidade > 0),
  preco_unitario integer not null,
  observacao text
);

-- 8) HISTÓRICO: alimenta "atividades recentes" da empresa e a timeline do cliente.
create table order_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  de_status order_status,
  para_status order_status not null,
  autor_rotulo text not null default 'Sistema',
  nota text,
  alterado_por uuid,
  alterado_em timestamptz not null default now()
);

-- 9) ÍNDICES nas colunas mais filtradas pelas telas.
create index idx_establishments_owner on establishments (owner_id);
create index idx_profiles_establishment on profiles (establishment_id);
create index idx_categories_establishment on categories (establishment_id);
create index idx_products_establishment on products (establishment_id);
create index idx_products_category on products (category_id);
create index idx_deliveries_entregador on deliveries (entregador_id);
create index idx_orders_status on orders (status);
create index idx_orders_establishment on orders (establishment_id);
create index idx_orders_client on orders (client_id);
create index idx_orders_delivery on orders (delivery_id);
create index idx_orders_created_at on orders (created_at desc);
create index idx_order_items_order on order_items (order_id);
create index idx_history_order on order_history (order_id);
create index idx_history_alterado_em on order_history (alterado_em desc);

-- 10) TRIGGER DE HISTÓRICO: registra toda mudança de status automaticamente.
create or replace function registrar_historico_pedido() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_autor text;
begin
  v_autor := case new.status
    when 'recebido' then 'Cliente'
    when 'em_preparo' then 'Estabelecimento'
    when 'pronto' then 'Estabelecimento'
    when 'rejeitado' then 'Estabelecimento'
    when 'saiu_para_entrega' then 'Entregador'
    when 'entregue' then 'Entregador'
    when 'bloqueado' then 'Entregador'
    when 'nao_concluido' then 'Entregador'
    when 'cancelado' then 'Cliente'
    else 'Sistema'
  end;

  if tg_op = 'INSERT' then
    insert into order_history (order_id, de_status, para_status, autor_rotulo, nota, alterado_por, alterado_em)
    values (new.id, null, new.status, v_autor, new.motivo_falha, (select auth.uid()), coalesce(new.created_at, now()));
  elsif new.status is distinct from old.status then
    insert into order_history (order_id, de_status, para_status, autor_rotulo, nota, alterado_por)
    values (new.id, old.status, new.status, v_autor, new.motivo_falha, (select auth.uid()));
  end if;
  return new;
end;
$$;

create trigger trg_historico_pedido
after insert or update of status on orders
for each row execute function registrar_historico_pedido();

-- 11) TRIGGER DE PERFIL: ao cadastrar no Auth, cria o profile com o papel
--     enviado em options.data e vincula/cria o estabelecimento quando role = 'empresa'.
create or replace function criar_perfil_ao_cadastrar() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_role user_role;
  v_nome text;
  v_tipo text;
  v_endereco text;
  v_icone text;
  v_est_id uuid;
  v_slug text;
  v_code text;
  v_codigo_empresa text;
begin
  v_nome := coalesce(nullif(trim(new.raw_user_meta_data ->> 'nome'), ''), 'Usuário Peddi');
  v_role := coalesce((new.raw_user_meta_data ->> 'role')::user_role, 'cliente');
  v_tipo := coalesce(nullif(trim(new.raw_user_meta_data ->> 'tipo_negocio'), ''), 'Pizzaria');
  v_endereco := coalesce(nullif(trim(new.raw_user_meta_data ->> 'endereco_empresa'), ''), 'Rua das Oliveiras, 214 — Centro');
  v_icone := case v_tipo
    when 'Pizzaria' then '🍕'
    when 'Hamburgueria' then '🍔'
    when 'Marmitaria' then '🍛'
    when 'Lanchonete' then '🥪'
    when 'Doceria' then '🍰'
    when 'Restaurante' then '🍽️'
    else '🍕'
  end;

  if v_role = 'empresa' then
    -- Conta de demonstração oficial assume o Forno da Vila do seed; novos cadastros criam sua própria loja.
    if lower(coalesce(new.email, '')) = 'forno@peddi.app' then
      select id into v_est_id
      from establishments
      where slug = 'forno-da-vila' or owner_id is null
      order by (slug = 'forno-da-vila') desc, created_at asc
      limit 1;
    end if;

    if v_est_id is not null then
      update establishments
      set owner_id = new.id
      where id = v_est_id;
    else
      v_slug := 'loja-' || substr(replace(new.id::text, '-', ''), 1, 6);
      v_code := upper(substr(replace(new.id::text, '-', ''), 1, 8));
      insert into establishments (owner_id, nome, tipo_negocio, endereco, descricao, slug, codigo_conexao, icone_marca, taxa_entrega)
      values (
        new.id,
        coalesce(nullif(trim(new.raw_user_meta_data ->> 'nome_empresa'), ''), v_nome),
        v_tipo,
        v_endereco,
        'Cardápio digital e entregas rápidas pelo Peddi.',
        v_slug,
        v_code,
        v_icone,
        500
      )
      returning id into v_est_id;
    end if;
  elsif v_role = 'entregador' then
    v_codigo_empresa := upper(trim(coalesce(new.raw_user_meta_data ->> 'codigo_empresa', '')));
    if v_codigo_empresa <> '' then
      select id into v_est_id
      from establishments
      where upper(codigo_conexao) = v_codigo_empresa
      limit 1;
    end if;
  end if;

  insert into profiles (id, nome, telefone, role, establishment_id)
  values (
    new.id,
    v_nome,
    new.raw_user_meta_data ->> 'telefone',
    v_role,
    v_est_id
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function criar_perfil_ao_cadastrar();
