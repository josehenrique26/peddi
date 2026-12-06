-- RF-EMP-15 | Empresa só pode consultar viagens de entregadores vinculados a ela.

drop policy if exists "deliveries_select_authenticated" on public.deliveries;
create policy "deliveries_select_authenticated"
  on public.deliveries for select
  to authenticated
  using (
    entregador_id = (select auth.uid())
    or (
      (select public.meu_papel()) = 'empresa'
      and exists (
        select 1
        from public.couriers c
        where c.profile_id = deliveries.entregador_id
          and c.establishment_id =
            (select public.meu_estabelecimento_empresa_id())
      )
    )
  );
