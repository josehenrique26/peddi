-- RF-EMP-11 | Geração e gerenciamento seguro do código de conexão.
-- O acesso público continua limitado aos campos necessários ao cardápio.

-- Dados públicos de catálogo são legíveis; código e proprietário não são.
revoke select on table public.establishments from public, anon, authenticated;
revoke select (owner_id, codigo_conexao) on table public.establishments from public, anon, authenticated;
grant select (
  id,
  nome,
  tipo_negocio,
  endereco,
  descricao,
  slug,
  logo_url,
  cor_marca,
  icone_marca,
  taxa_entrega,
  ativo,
  created_at
) on table public.establishments to anon, authenticated;

-- Só o dono pode alterar dados permitidos; owner_id e codigo_conexao não são editáveis via REST.
revoke update on table public.establishments from public, anon, authenticated;
revoke update (owner_id, codigo_conexao) on table public.establishments from public, anon, authenticated;
grant update (
  nome,
  tipo_negocio,
  endereco,
  descricao,
  slug,
  logo_url,
  cor_marca,
  icone_marca,
  taxa_entrega,
  ativo
) on table public.establishments to authenticated;

drop policy if exists "establishments_select_public" on public.establishments;
create policy "establishments_select_public"
  on public.establishments for select
  to anon, authenticated
  using (true);

drop policy if exists "establishments_insert_empresa" on public.establishments;
create policy "establishments_insert_dono"
  on public.establishments for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists "establishments_update_empresa" on public.establishments;
create policy "establishments_update_dono"
  on public.establishments for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

-- Retorna o estabelecimento e o código somente para seu dono autenticado.
create or replace function public.obter_estabelecimento_do_dono()
returns table (
  id uuid,
  owner_id uuid,
  nome text,
  tipo_negocio text,
  endereco text,
  descricao text,
  slug text,
  logo_url text,
  cor_marca text,
  icone_marca text,
  taxa_entrega integer,
  ativo boolean,
  codigo_conexao text
)
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select
    e.id,
    e.owner_id,
    e.nome,
    e.tipo_negocio,
    e.endereco,
    e.descricao,
    e.slug,
    e.logo_url,
    e.cor_marca,
    e.icone_marca,
    e.taxa_entrega,
    e.ativo,
    e.codigo_conexao
  from public.establishments e
  where e.owner_id = (select auth.uid())
  order by e.created_at asc
  limit 1;
$$;

revoke all on function public.obter_estabelecimento_do_dono() from public, anon;
grant execute on function public.obter_estabelecimento_do_dono() to authenticated;

-- Gera oito caracteres uniformemente distribuídos com bytes fortes do PostgreSQL.
create or replace function public.gerar_codigo_conexao()
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_establishment_id uuid;
  v_codigo_atual text;
  v_codigo text;
  v_caracteres constant text := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  v_byte integer;
  v_tentativa integer;
begin
  if v_uid is null then
    raise exception 'Sessão expirada. Entre novamente.' using errcode = '42501';
  end if;

  select e.id, e.codigo_conexao
  into v_establishment_id, v_codigo_atual
  from public.establishments e
  where e.owner_id = v_uid
  order by e.created_at asc
  limit 1
  for update;

  if not found then
    raise exception 'Estabelecimento não encontrado ou sem permissão.' using errcode = '42501';
  end if;

  for v_tentativa in 1..20 loop
    v_codigo := '';
    while char_length(v_codigo) < 8 loop
      v_byte := pg_catalog.get_byte(
        pg_catalog.uuid_send(pg_catalog.gen_random_uuid()),
        0
      );
      if v_byte < 252 then
        v_codigo := v_codigo || pg_catalog.substr(
          v_caracteres,
          (v_byte % 36) + 1,
          1
        );
      end if;
    end loop;

    if v_codigo = v_codigo_atual then
      continue;
    end if;

    begin
      update public.establishments
      set codigo_conexao = v_codigo
      where id = v_establishment_id;

      return v_codigo;
    exception
      when unique_violation then
        if v_tentativa = 20 then
          raise exception 'Não foi possível gerar um código único. Tente novamente.'
            using errcode = '23505';
        end if;
    end;
  end loop;

  raise exception 'Não foi possível gerar um código único. Tente novamente.'
    using errcode = '23505';
end;
$$;

revoke all on function public.gerar_codigo_conexao() from public, anon;
grant execute on function public.gerar_codigo_conexao() to authenticated;
