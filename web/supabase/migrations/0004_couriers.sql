-- RF-EMP-10 | Cadastro e gerenciamento de entregadores da empresa
-- A empresa pré-cadastra o entregador (nome + telefone). O vínculo com a conta
-- do entregador (profile_id) só será preenchido no RF-ENT-10, por uma RPC própria.
--
-- Regras de segurança desta migration:
-- 1) A tabela só pode ser LIDA pelo dono do estabelecimento (RLS).
-- 2) Toda ESCRITA passa pelas RPCs abaixo; não existe política de insert/update/delete.
-- 3) As RPCs nunca confiam no cliente: o dono é conferido com auth.uid() dentro do banco.
-- 4) Nesta migration não alteramos nenhuma política existente (profiles, establishments etc.).

-- 1) TABELA
create table public.couriers (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments (id) on delete cascade,
  nome text not null check (char_length(nome) between 2 and 100),
  -- Somente dígitos (DDD + 8 ou 9 dígitos), mesma regra do Vanilla: /^\d{2}9?\d{8}$/
  telefone text not null check (telefone ~ '^\d{2}9?\d{8}$'),
  ativo boolean not null default true,
  -- Fica nulo até o entregador confirmar o vínculo (RF-ENT-10).
  profile_id uuid unique references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  -- Prevenção de duplicidade: o mesmo telefone não repete dentro da empresa.
  constraint couriers_telefone_por_empresa unique (establishment_id, telefone)
);

create index idx_couriers_establishment on public.couriers (establishment_id);

-- 2) RLS: o dono do estabelecimento lê; ninguém escreve direto na tabela.
alter table public.couriers enable row level security;

create policy "couriers_select_dono"
  on public.couriers for select
  to authenticated
  using (
    exists (
      select 1
      from public.establishments e
      where e.id = couriers.establishment_id
        and e.owner_id = (select auth.uid())
    )
  );

-- Defesa em profundidade: mesmo sem política, removemos os privilégios de escrita.
revoke all on public.couriers from anon;
revoke insert, update, delete on public.couriers from authenticated;

-- 3) RPC: CADASTRAR ENTREGADOR
create or replace function public.cadastrar_entregador(
  p_establishment_id uuid,
  p_nome text,
  p_telefone text
) returns public.couriers
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := (select auth.uid());
  v_nome text := btrim(coalesce(p_nome, ''));
  v_telefone text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
  v_courier public.couriers;
begin
  if v_uid is null then
    raise exception 'Sessão expirada. Entre novamente.' using errcode = '42501';
  end if;

  -- A empresa só administra o próprio estabelecimento.
  if not exists (
    select 1 from public.establishments
    where id = p_establishment_id and owner_id = v_uid
  ) then
    raise exception 'Estabelecimento não encontrado ou sem permissão.' using errcode = '42501';
  end if;

  if char_length(v_nome) < 2 then
    raise exception 'Informe o nome do entregador.' using errcode = '22023';
  end if;
  if char_length(v_nome) > 100 then
    raise exception 'O nome deve ter até 100 caracteres.' using errcode = '22023';
  end if;
  if v_telefone !~ '^\d{2}9?\d{8}$' then
    raise exception 'Informe um telefone com DDD. Ex.: (83) 90000-0000.' using errcode = '22023';
  end if;

  begin
    insert into public.couriers (establishment_id, nome, telefone)
    values (p_establishment_id, v_nome, v_telefone)
    returning * into v_courier;
  exception when unique_violation then
    raise exception 'Já existe um entregador desta empresa com esse telefone.' using errcode = '23505';
  end;

  return v_courier;
end;
$$;

-- 4) RPC: ATIVAR / INATIVAR ENTREGADOR (nunca apaga: o histórico é preservado)
create or replace function public.definir_entregador_ativo(
  p_courier_id uuid,
  p_ativo boolean
) returns public.couriers
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := (select auth.uid());
  v_courier public.couriers;
begin
  if v_uid is null then
    raise exception 'Sessão expirada. Entre novamente.' using errcode = '42501';
  end if;
  if p_ativo is null then
    raise exception 'Informe se o entregador deve ficar ativo ou inativo.' using errcode = '22023';
  end if;

  -- Mesma mensagem para "não existe" e "é de outra empresa": não revela o que existe.
  select c.* into v_courier
  from public.couriers c
  join public.establishments e on e.id = c.establishment_id
  where c.id = p_courier_id
    and e.owner_id = v_uid
  for update of c;

  if not found then
    raise exception 'Entregador não encontrado neste estabelecimento.' using errcode = '42501';
  end if;

  -- Não inativa quem está em viagem. Só há viagem se o entregador já vinculou a conta.
  if p_ativo = false and v_courier.profile_id is not null and exists (
    select 1 from public.deliveries
    where entregador_id = v_courier.profile_id
      and status = 'em_andamento'
  ) then
    raise exception 'Não é possível inativar um entregador com viagem em andamento.' using errcode = '23514';
  end if;

  update public.couriers
  set ativo = p_ativo
  where id = v_courier.id
  returning * into v_courier;

  return v_courier;
end;
$$;

-- 5) EXECUÇÃO: só usuários autenticados chamam as RPCs (o padrão do Postgres libera para todos).
revoke all on function public.cadastrar_entregador(uuid, text, text) from public, anon;
revoke all on function public.definir_entregador_ativo(uuid, boolean) from public, anon;
grant execute on function public.cadastrar_entregador(uuid, text, text) to authenticated;
grant execute on function public.definir_entregador_ativo(uuid, boolean) to authenticated;
