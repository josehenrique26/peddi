-- Permite que uma conta empresa compre na própria loja, sem liberar pedidos
-- em outros estabelecimentos nem permitir que entregadores façam pedidos.
drop policy if exists "orders_insert_cliente" on public.orders;
create policy "orders_insert_cliente"
  on public.orders for insert
  to anon, authenticated
  with check (
    (
      (select auth.uid()) is null
      and client_id is null
      and (select public.meu_papel()) is null
    )
    or (
      client_id = (select auth.uid())
      and (
        (select public.meu_papel()) = 'cliente'
        or (
          (select public.meu_papel()) = 'empresa'
          and establishment_id = (select public.meu_estabelecimento_empresa_id())
        )
      )
    )
  );
