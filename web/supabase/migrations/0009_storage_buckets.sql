-- RF-EMP-13 | Buckets públicos com escrita isolada pelo estabelecimento.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('products', 'products', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('logos', 'logos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "peddi_public_catalog_images_read" on storage.objects;
create policy "peddi_public_catalog_images_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id in ('products', 'logos'));

drop policy if exists "peddi_company_catalog_images_insert" on storage.objects;
create policy "peddi_company_catalog_images_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id in ('products', 'logos')
    and (select public.meu_papel()) = 'empresa'
    and (storage.foldername(name))[1] =
      (select public.meu_estabelecimento_empresa_id())::text
  );

drop policy if exists "peddi_company_catalog_images_update" on storage.objects;
create policy "peddi_company_catalog_images_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id in ('products', 'logos')
    and (select public.meu_papel()) = 'empresa'
    and (storage.foldername(name))[1] =
      (select public.meu_estabelecimento_empresa_id())::text
  )
  with check (
    bucket_id in ('products', 'logos')
    and (select public.meu_papel()) = 'empresa'
    and (storage.foldername(name))[1] =
      (select public.meu_estabelecimento_empresa_id())::text
  );

drop policy if exists "peddi_company_catalog_images_delete" on storage.objects;
create policy "peddi_company_catalog_images_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id in ('products', 'logos')
    and (select public.meu_papel()) = 'empresa'
    and (storage.foldername(name))[1] =
      (select public.meu_estabelecimento_empresa_id())::text
  );
