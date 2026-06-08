-- ============================================================
-- SISTEMA DE CONTROLE DE EPI - Swissport CGH
-- Supabase/PostgreSQL
-- Cole este arquivo inteiro no SQL Editor do Supabase e execute.
-- ============================================================

create extension if not exists pgcrypto;

-- -----------------------------
-- TABELAS
-- -----------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  nome text,
  role text not null default 'entregador' check (role in ('admin', 'entregador')),
  ativo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.colaboradores (
  id uuid primary key default gen_random_uuid(),
  matricula text unique not null,
  nome text not null,
  funcao text,
  area text,
  turno text,
  status text not null default 'ativo' check (status in ('ativo', 'inativo')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.epis (
  id uuid primary key default gen_random_uuid(),
  codigo text,
  descricao text not null,
  ca text not null,
  validade_ca date,
  tamanho text,
  fabricante text,
  vida_util_dias integer not null default 0 check (vida_util_dias >= 0),
  estoque_min_sala_306 integer not null default 0 check (estoque_min_sala_306 >= 0),
  estoque_min_almoxarifado integer not null default 0 check (estoque_min_almoxarifado >= 0),
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (ca, tamanho, descricao)
);

create table if not exists public.saldos (
  id uuid primary key default gen_random_uuid(),
  epi_id uuid not null references public.epis(id) on delete cascade,
  local text not null check (local in ('SALA_306', 'ALMOXARIFADO')),
  quantidade integer not null default 0 check (quantidade >= 0),
  updated_at timestamptz not null default now(),
  unique (epi_id, local)
);

create table if not exists public.entregas (
  id uuid primary key default gen_random_uuid(),
  colaborador_id uuid not null references public.colaboradores(id),
  epi_id uuid not null references public.epis(id),
  quantidade integer not null check (quantidade > 0),
  motivo text not null,
  observacao text,
  responsavel_id uuid not null references auth.users(id),
  alerta_gerado boolean not null default false,
  dias_desde_ultima integer,
  entrega_anterior_id uuid references public.entregas(id),
  created_at timestamptz not null default now()
);

create table if not exists public.movimentacoes_estoque (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('ENTRADA_FORNECEDOR', 'TRANSFERENCIA', 'ENTREGA', 'AJUSTE')),
  epi_id uuid not null references public.epis(id),
  local_origem text check (local_origem in ('SALA_306', 'ALMOXARIFADO')),
  local_destino text check (local_destino in ('SALA_306', 'ALMOXARIFADO')),
  quantidade integer not null check (quantidade > 0),
  colaborador_id uuid references public.colaboradores(id),
  entrega_id uuid references public.entregas(id),
  usuario_id uuid not null references auth.users(id),
  observacao text,
  created_at timestamptz not null default now()
);

create table if not exists public.alertas (
  id uuid primary key default gen_random_uuid(),
  entrega_id uuid not null references public.entregas(id) on delete cascade,
  colaborador_id uuid not null references public.colaboradores(id),
  epi_id uuid not null references public.epis(id),
  motivo text not null,
  ultima_entrega_data timestamptz,
  nova_entrega_data timestamptz not null default now(),
  vida_util_dias integer not null,
  dias_reais_uso integer,
  status text not null default 'aberto' check (status in ('aberto', 'tratado', 'cancelado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------
-- FUNÇÕES AUXILIARES
-- -----------------------------

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
for each row execute function public.touch_updated_at();

drop trigger if exists trg_colaboradores_updated_at on public.colaboradores;
create trigger trg_colaboradores_updated_at before update on public.colaboradores
for each row execute function public.touch_updated_at();

drop trigger if exists trg_epis_updated_at on public.epis;
create trigger trg_epis_updated_at before update on public.epis
for each row execute function public.touch_updated_at();

drop trigger if exists trg_saldos_updated_at on public.saldos;
create trigger trg_saldos_updated_at before update on public.saldos
for each row execute function public.touch_updated_at();

drop trigger if exists trg_alertas_updated_at on public.alertas;
create trigger trg_alertas_updated_at before update on public.alertas
for each row execute function public.touch_updated_at();

create or replace function public.current_user_role()
returns text
language sql
security definer
set search_path = public
stable
as $$
  select role from public.profiles where id = auth.uid() and ativo = true limit 1;
$$;

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and ativo = true
  );
$$;

create or replace function public.can_operate_epi()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'entregador') and ativo = true
  );
$$;

-- Primeiro usuário cadastrado vira ADMIN automaticamente.
-- Demais usuários entram como ENTREGADOR inativo e precisam de liberação do ADM.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_first boolean;
begin
  select not exists(select 1 from public.profiles) into v_is_first;

  insert into public.profiles (id, email, nome, role, ativo)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'nome', split_part(coalesce(new.email, ''), '@', 1)),
    case when v_is_first then 'admin' else 'entregador' end,
    case when v_is_first then true else false end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------
-- RLS / PERMISSÕES
-- -----------------------------

alter table public.profiles enable row level security;
alter table public.colaboradores enable row level security;
alter table public.epis enable row level security;
alter table public.saldos enable row level security;
alter table public.entregas enable row level security;
alter table public.movimentacoes_estoque enable row level security;
alter table public.alertas enable row level security;

-- profiles
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
FOR SELECT TO authenticated
USING (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS profiles_update_admin ON public.profiles;
CREATE POLICY profiles_update_admin ON public.profiles
FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- colaboradores
DROP POLICY IF EXISTS colaboradores_select ON public.colaboradores;
CREATE POLICY colaboradores_select ON public.colaboradores
FOR SELECT TO authenticated
USING (public.can_operate_epi());

DROP POLICY IF EXISTS colaboradores_insert_admin ON public.colaboradores;
CREATE POLICY colaboradores_insert_admin ON public.colaboradores
FOR INSERT TO authenticated
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS colaboradores_update_admin ON public.colaboradores;
CREATE POLICY colaboradores_update_admin ON public.colaboradores
FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS colaboradores_delete_admin ON public.colaboradores;
CREATE POLICY colaboradores_delete_admin ON public.colaboradores
FOR DELETE TO authenticated
USING (public.is_admin());

-- epis
DROP POLICY IF EXISTS epis_select ON public.epis;
CREATE POLICY epis_select ON public.epis
FOR SELECT TO authenticated
USING (public.can_operate_epi());

DROP POLICY IF EXISTS epis_insert_admin ON public.epis;
CREATE POLICY epis_insert_admin ON public.epis
FOR INSERT TO authenticated
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS epis_update_admin ON public.epis;
CREATE POLICY epis_update_admin ON public.epis
FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS epis_delete_admin ON public.epis;
CREATE POLICY epis_delete_admin ON public.epis
FOR DELETE TO authenticated
USING (public.is_admin());

-- saldos
DROP POLICY IF EXISTS saldos_select ON public.saldos;
CREATE POLICY saldos_select ON public.saldos
FOR SELECT TO authenticated
USING (public.can_operate_epi());

-- entregas
DROP POLICY IF EXISTS entregas_select ON public.entregas;
CREATE POLICY entregas_select ON public.entregas
FOR SELECT TO authenticated
USING (public.can_operate_epi());

-- movimentações somente ADM consulta
DROP POLICY IF EXISTS movimentacoes_select_admin ON public.movimentacoes_estoque;
CREATE POLICY movimentacoes_select_admin ON public.movimentacoes_estoque
FOR SELECT TO authenticated
USING (public.is_admin());

-- alertas somente ADM consulta/atualiza
DROP POLICY IF EXISTS alertas_select_admin ON public.alertas;
CREATE POLICY alertas_select_admin ON public.alertas
FOR SELECT TO authenticated
USING (public.is_admin());

DROP POLICY IF EXISTS alertas_update_admin ON public.alertas;
CREATE POLICY alertas_update_admin ON public.alertas
FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- -----------------------------
-- FUNÇÕES DE NEGÓCIO
-- -----------------------------

create or replace function public.entrada_epi(
  p_epi_id uuid,
  p_quantidade integer,
  p_observacao text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores podem lançar entrada de fornecedor.';
  end if;
  if p_quantidade is null or p_quantidade <= 0 then
    raise exception 'Quantidade inválida.';
  end if;

  insert into public.saldos (epi_id, local, quantidade)
  values (p_epi_id, 'SALA_306', p_quantidade)
  on conflict (epi_id, local) do update
    set quantidade = public.saldos.quantidade + excluded.quantidade,
        updated_at = now();

  insert into public.movimentacoes_estoque (tipo, epi_id, local_destino, quantidade, usuario_id, observacao)
  values ('ENTRADA_FORNECEDOR', p_epi_id, 'SALA_306', p_quantidade, auth.uid(), p_observacao);

  return jsonb_build_object('ok', true, 'mensagem', 'Entrada registrada com sucesso.');
end;
$$;

create or replace function public.transferir_epi(
  p_epi_id uuid,
  p_quantidade integer,
  p_observacao text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_saldo integer;
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores podem transferir estoque.';
  end if;
  if p_quantidade is null or p_quantidade <= 0 then
    raise exception 'Quantidade inválida.';
  end if;

  insert into public.saldos (epi_id, local, quantidade)
  values (p_epi_id, 'SALA_306', 0)
  on conflict (epi_id, local) do nothing;

  insert into public.saldos (epi_id, local, quantidade)
  values (p_epi_id, 'ALMOXARIFADO', 0)
  on conflict (epi_id, local) do nothing;

  select quantidade into v_saldo
  from public.saldos
  where epi_id = p_epi_id and local = 'SALA_306'
  for update;

  if coalesce(v_saldo, 0) < p_quantidade then
    raise exception 'Saldo insuficiente na Sala 306. Saldo atual: %', coalesce(v_saldo, 0);
  end if;

  update public.saldos
  set quantidade = quantidade - p_quantidade, updated_at = now()
  where epi_id = p_epi_id and local = 'SALA_306';

  update public.saldos
  set quantidade = quantidade + p_quantidade, updated_at = now()
  where epi_id = p_epi_id and local = 'ALMOXARIFADO';

  insert into public.movimentacoes_estoque (tipo, epi_id, local_origem, local_destino, quantidade, usuario_id, observacao)
  values ('TRANSFERENCIA', p_epi_id, 'SALA_306', 'ALMOXARIFADO', p_quantidade, auth.uid(), p_observacao);

  return jsonb_build_object('ok', true, 'mensagem', 'Transferência registrada com sucesso.');
end;
$$;

create or replace function public.ajustar_estoque(
  p_epi_id uuid,
  p_local text,
  p_quantidade_final integer,
  p_observacao text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_anterior integer;
  v_diferenca integer;
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores podem ajustar estoque.';
  end if;
  if p_local not in ('SALA_306', 'ALMOXARIFADO') then
    raise exception 'Local inválido.';
  end if;
  if p_quantidade_final is null or p_quantidade_final < 0 then
    raise exception 'Quantidade final inválida.';
  end if;

  insert into public.saldos (epi_id, local, quantidade)
  values (p_epi_id, p_local, 0)
  on conflict (epi_id, local) do nothing;

  select quantidade into v_anterior
  from public.saldos
  where epi_id = p_epi_id and local = p_local
  for update;

  v_diferenca := p_quantidade_final - coalesce(v_anterior, 0);

  update public.saldos
  set quantidade = p_quantidade_final, updated_at = now()
  where epi_id = p_epi_id and local = p_local;

  insert into public.movimentacoes_estoque (tipo, epi_id, local_destino, quantidade, usuario_id, observacao)
  values ('AJUSTE', p_epi_id, p_local, greatest(abs(v_diferenca), 1), auth.uid(), concat('Ajuste de ', coalesce(v_anterior, 0), ' para ', p_quantidade_final, '. ', coalesce(p_observacao, '')));

  return jsonb_build_object('ok', true, 'mensagem', 'Estoque ajustado com sucesso.');
end;
$$;

create or replace function public.registrar_entrega(
  p_colaborador_id uuid,
  p_epi_id uuid,
  p_quantidade integer,
  p_motivo text,
  p_observacao text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_saldo integer;
  v_vida integer;
  v_entrega_id uuid;
  v_alerta_id uuid;
  v_ultima public.entregas%rowtype;
  v_dias integer;
  v_alerta boolean := false;
  v_colab record;
  v_epi record;
  v_resp_email text;
begin
  if not public.can_operate_epi() then
    raise exception 'Usuário sem permissão para registrar entrega.';
  end if;
  if p_quantidade is null or p_quantidade <= 0 then
    raise exception 'Quantidade inválida.';
  end if;

  insert into public.saldos (epi_id, local, quantidade)
  values (p_epi_id, 'ALMOXARIFADO', 0)
  on conflict (epi_id, local) do nothing;

  select quantidade into v_saldo
  from public.saldos
  where epi_id = p_epi_id and local = 'ALMOXARIFADO'
  for update;

  if coalesce(v_saldo, 0) < p_quantidade then
    raise exception 'Saldo insuficiente no Almoxarifado. Saldo atual: %', coalesce(v_saldo, 0);
  end if;

  select vida_util_dias into v_vida
  from public.epis
  where id = p_epi_id and ativo = true;

  if v_vida is null then
    raise exception 'EPI não encontrado ou inativo.';
  end if;

  select * into v_ultima
  from public.entregas
  where colaborador_id = p_colaborador_id and epi_id = p_epi_id
  order by created_at desc
  limit 1;

  if v_ultima.id is not null then
    v_dias := floor(extract(epoch from (now() - v_ultima.created_at)) / 86400)::integer;
  else
    v_dias := null;
  end if;

  if v_ultima.id is not null
     and v_vida > 0
     and coalesce(v_dias, 999999) < v_vida
     and lower(coalesce(p_motivo, '')) like '%perd%'
  then
    v_alerta := true;
  end if;

  insert into public.entregas (
    colaborador_id, epi_id, quantidade, motivo, observacao, responsavel_id,
    alerta_gerado, dias_desde_ultima, entrega_anterior_id
  ) values (
    p_colaborador_id, p_epi_id, p_quantidade, p_motivo, p_observacao, auth.uid(),
    v_alerta, v_dias, v_ultima.id
  ) returning id into v_entrega_id;

  update public.saldos
  set quantidade = quantidade - p_quantidade, updated_at = now()
  where epi_id = p_epi_id and local = 'ALMOXARIFADO';

  insert into public.movimentacoes_estoque (tipo, epi_id, local_origem, quantidade, colaborador_id, entrega_id, usuario_id, observacao)
  values ('ENTREGA', p_epi_id, 'ALMOXARIFADO', p_quantidade, p_colaborador_id, v_entrega_id, auth.uid(), p_observacao);

  select matricula, nome, area, funcao into v_colab from public.colaboradores where id = p_colaborador_id;
  select descricao, ca, tamanho, vida_util_dias into v_epi from public.epis where id = p_epi_id;
  select email into v_resp_email from public.profiles where id = auth.uid();

  if v_alerta then
    insert into public.alertas (
      entrega_id, colaborador_id, epi_id, motivo, ultima_entrega_data, nova_entrega_data,
      vida_util_dias, dias_reais_uso
    ) values (
      v_entrega_id, p_colaborador_id, p_epi_id, p_motivo, v_ultima.created_at, now(),
      v_vida, v_dias
    ) returning id into v_alerta_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'entrega_id', v_entrega_id,
    'alerta_gerado', v_alerta,
    'alerta', case when v_alerta then jsonb_build_object(
      'id', v_alerta_id,
      'matricula', v_colab.matricula,
      'colaborador', v_colab.nome,
      'area', v_colab.area,
      'funcao', v_colab.funcao,
      'epi', v_epi.descricao,
      'ca', v_epi.ca,
      'tamanho', v_epi.tamanho,
      'motivo', p_motivo,
      'ultima_entrega', v_ultima.created_at,
      'nova_entrega', now(),
      'vida_util_dias', v_vida,
      'dias_reais_uso', v_dias,
      'responsavel', v_resp_email
    ) else null end
  );
end;
$$;
