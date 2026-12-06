-- RF-EMP-12 | Isola o catálogo por estabelecimento e valida seus vínculos.

create or replace function public.meu_estabelecimento_empresa_id()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select e.id
  from public.establishments e
  where e.owner_id = (select auth.uid())
  order by e.created_at asc
  limit 1;
$$;

revoke all on function public.meu_estabelecimento_empresa_id() from public, anon;
grant execute on function public.meu_estabelecimento_empresa_id() to authenticated;

-- NOT VALID preserva linhas legadas para revisão, mas valida novas escritas.
alter table public.categories
  add constraint categories_establishment_required
  check (establishment_id is not null) not valid;

alter table public.categories
  add constraint categories_name_valid
  check (char_length(btrim(nome)) between 2 and 60) not valid;

alter table public.categories
  add constraint categories_establishment_id_unique
  unique (establishment_id, id);

create unique index idx_categories_establishment_name_unique
  on public.categories (establishment_id, lower(btrim(nome)))
  where establishment_id is not null;

alter table public.products
  add constraint products_establishment_required
  check (establishment_id is not null) not valid;

alter table public.products
  add constraint products_category_required
  check (category_id is not null) not valid;

alter table public.products
  add constraint products_name_valid
  check (char_length(btrim(nome)) between 2 and 100) not valid;

alter table public.products
  drop constraint if exists products_category_id_fkey;

alter table public.products
  add constraint products_category_same_establishment
  foreign key (establishment_id, category_id)
  references public.categories (establishment_id, id)
  on delete restrict
  not valid;

drop policy if exists "categories_write_empresa" on public.categories;
create policy "categories_write_empresa"
  on public.categories for all
  to authenticated
  using (
    (select public.meu_papel()) = 'empresa'
    and establishment_id = (select public.meu_estabelecimento_empresa_id())
  )
  with check (
    (select public.meu_papel()) = 'empresa'
    and establishment_id = (select public.meu_estabelecimento_empresa_id())
  );

drop policy if exists "products_write_empresa" on public.products;
create policy "products_write_empresa"
  on public.products for all
  to authenticated
  using (
    (select public.meu_papel()) = 'empresa'
    and establishment_id = (select public.meu_estabelecimento_empresa_id())
  )
  with check (
    (select public.meu_papel()) = 'empresa'
    and establishment_id = (select public.meu_estabelecimento_empresa_id())
    and category_id is not null
    and exists (
      select 1
      from public.categories c
      where c.id = products.category_id
        and c.establishment_id = products.establishment_id
    )
  );
