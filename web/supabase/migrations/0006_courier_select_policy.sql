-- Use the owner-scoped SECURITY DEFINER function so courier reads do not
-- require direct SELECT access to protected columns in establishments.
drop policy if exists "couriers_select_dono" on public.couriers;

create policy "couriers_select_dono"
  on public.couriers for select
  to authenticated
  using (
    exists (
      select 1
      from public.obter_estabelecimento_do_dono() as estabelecimento
      where estabelecimento.id = couriers.establishment_id
    )
  );
