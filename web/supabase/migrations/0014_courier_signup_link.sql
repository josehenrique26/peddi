-- Vincula o entregador à empresa já no momento do cadastro (/cadastro),
-- mantendo compatibilidade com public.couriers, /admin/entregadores e iniciar_viagem.

-- 1) RPC pública (anon/authenticated) para validar telefone + código da empresa antes do signUp
create or replace function public.validar_cadastro_entregador(
  p_telefone text,
  p_codigo_conexao text
) returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_telefone text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
  v_codigo text := upper(btrim(coalesce(p_codigo_conexao, '')));
  v_establishment_id uuid;
  v_courier public.couriers%rowtype;
begin
  if v_telefone !~ '^\d{2}9?\d{8}$' then
    raise exception 'Informe um telefone válido com DDD. Ex.: (83) 90000-0000.' using errcode = '22023';
  end if;

  if v_codigo = '' then
    raise exception 'Informe o código de conexão da empresa.' using errcode = '22023';
  end if;

  select e.id
    into v_establishment_id
  from public.establishments e
  where upper(e.codigo_conexao) = v_codigo
  limit 1;

  if not found then
    raise exception 'Código da empresa não encontrado. Confira com o estabelecimento.' using errcode = '22023';
  end if;

  select c.*
    into v_courier
  from public.couriers c
  where c.establishment_id = v_establishment_id
    and c.telefone = v_telefone
  limit 1;

  if found then
    if not v_courier.ativo then
      raise exception 'Este cadastro de entregador está inativo nesta empresa.' using errcode = '42501';
    end if;
    if v_courier.profile_id is not null then
      raise exception 'Este telefone já está vinculado a outra conta de entregador nesta empresa.' using errcode = '23505';
    end if;
  end if;

  return v_establishment_id;
end;
$$;

revoke all on function public.validar_cadastro_entregador(text, text) from public, anon, authenticated;
grant execute on function public.validar_cadastro_entregador(text, text) to anon, authenticated;

-- 2) Trigger on_auth_user_created: vincula profiles.establishment_id e public.couriers já na criação da conta
create or replace function public.criar_perfil_ao_cadastrar() returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_role public.user_role;
  v_nome text;
  v_tipo text;
  v_endereco text;
  v_icone text;
  v_est_id uuid;
  v_slug text;
  v_code text;
  v_codigo_empresa text;
  v_telefone_digitos text;
begin
  v_nome := coalesce(nullif(btrim(new.raw_user_meta_data ->> 'nome'), ''), 'Usuário Peddi');
  v_role := coalesce((new.raw_user_meta_data ->> 'role')::public.user_role, 'cliente');
  v_tipo := coalesce(nullif(btrim(new.raw_user_meta_data ->> 'tipo_negocio'), ''), 'Pizzaria');
  v_endereco := coalesce(nullif(btrim(new.raw_user_meta_data ->> 'endereco_empresa'), ''), 'Rua das Oliveiras, 214 — Centro');
  v_telefone_digitos := regexp_replace(coalesce(new.raw_user_meta_data ->> 'telefone', ''), '\D', '', 'g');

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
    if lower(coalesce(new.email, '')) = 'forno@peddi.app' then
      select id into v_est_id
      from public.establishments
      where slug = 'forno-da-vila' or owner_id is null
      order by (slug = 'forno-da-vila') desc, created_at asc
      limit 1;
    end if;

    if v_est_id is not null then
      update public.establishments
      set owner_id = new.id
      where id = v_est_id;
    else
      v_slug := 'loja-' || substr(replace(new.id::text, '-', ''), 1, 6);
      v_code := upper(substr(replace(new.id::text, '-', ''), 1, 8));
      insert into public.establishments (
        owner_id, nome, tipo_negocio, endereco, descricao, slug, codigo_conexao, icone_marca, taxa_entrega
      ) values (
        new.id,
        coalesce(nullif(btrim(new.raw_user_meta_data ->> 'nome_empresa'), ''), v_nome),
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
    v_codigo_empresa := upper(btrim(coalesce(new.raw_user_meta_data ->> 'codigo_empresa', '')));
    if v_codigo_empresa <> '' then
      select id into v_est_id
      from public.establishments
      where upper(codigo_conexao) = v_codigo_empresa
      limit 1;
    elsif lower(coalesce(new.email, '')) = 'rafael@peddi.app' then
      select id into v_est_id
      from public.establishments
      where slug = 'forno-da-vila'
      limit 1;
    end if;
  end if;

  insert into public.profiles (id, nome, telefone, role, establishment_id)
  values (
    new.id,
    v_nome,
    new.raw_user_meta_data ->> 'telefone',
    v_role,
    v_est_id
  );

  -- Sincroniza com public.couriers para liberar iniciar_viagem e exibir em /admin/entregadores
  if v_role = 'entregador' and v_est_id is not null and v_telefone_digitos ~ '^\d{2}9?\d{8}$' then
    insert into public.couriers (establishment_id, nome, telefone, ativo, profile_id)
    values (v_est_id, substr(v_nome, 1, 100), v_telefone_digitos, true, new.id)
    on conflict (establishment_id, telefone) do update
      set profile_id = coalesce(public.couriers.profile_id, excluded.profile_id);
  end if;

  return new;
end;
$$;

-- 3) Vincula também a conta demo existente (rafael@peddi.app) ao Forno da Vila, se já existir
do $$
declare
  v_rafael_id uuid;
  v_forno_id uuid;
  v_tel text;
  v_nome text;
begin
  select u.id into v_rafael_id from auth.users u where lower(u.email) = 'rafael@peddi.app' limit 1;
  select e.id into v_forno_id from public.establishments e where e.slug = 'forno-da-vila' limit 1;

  if v_rafael_id is not null and v_forno_id is not null then
    update public.profiles
    set establishment_id = coalesce(establishment_id, v_forno_id)
    where id = v_rafael_id
    returning coalesce(nullif(regexp_replace(coalesce(telefone, ''), '\D', '', 'g'), ''), '83988000011'), nome
    into v_tel, v_nome;

    if v_tel ~ '^\d{2}9?\d{8}$' then
      insert into public.couriers (establishment_id, nome, telefone, ativo, profile_id)
      values (v_forno_id, substr(coalesce(v_nome, 'Rafael Mota'), 1, 100), v_tel, true, v_rafael_id)
      on conflict (establishment_id, telefone) do update
        set profile_id = coalesce(public.couriers.profile_id, excluded.profile_id),
            ativo = true;
    end if;
  end if;
end $$;
