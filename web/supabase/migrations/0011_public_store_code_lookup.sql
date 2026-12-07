-- RF-EMP-12 | Permite resolver um código para o cardápio sem expor o código
-- nem conceder leitura de colunas privadas de establishments.
create or replace function public.resolver_estabelecimento_por_codigo(
  p_codigo text
)
returns table (
  nome text,
  slug text,
  ativo boolean
)
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select e.nome, e.slug, e.ativo
  from public.establishments e
  where e.codigo_conexao = upper(btrim(coalesce(p_codigo, '')))
    and upper(btrim(coalesce(p_codigo, ''))) ~ '^[A-Z0-9]{4,10}$'
  limit 1;
$$;

revoke all on function public.resolver_estabelecimento_por_codigo(text)
  from public, anon, authenticated;
grant execute on function public.resolver_estabelecimento_por_codigo(text)
  to anon, authenticated;
