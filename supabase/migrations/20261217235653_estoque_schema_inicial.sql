-- ============ Tipos ============
create type public.papel_usuario as enum ('admin','repositor','cliente');
create type public.unidade_medida as enum ('kg','g','l','ml','un');
create type public.tipo_movimento as enum ('entrada','saida','ajuste');
create type public.tipo_lista as enum ('reposicao','compra');
create type public.status_lista as enum ('pendente','em_andamento','concluida','cancelada');
create type public.status_item as enum ('pendente','ok','nao_encontrado');
create type public.status_chamado as enum ('aberto','em_atendimento','resolvido','cancelado');

-- ============ Tabelas ============
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null, documento text, contato text, telefone text, email text, endereco text,
  latitude double precision, longitude double precision,
  raio_checkin_m integer not null default 200,
  observacoes text, ativo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '', email text, telefone text,
  papel public.papel_usuario,
  cliente_id uuid references public.clientes(id) on delete set null,
  ativo boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.insumos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  unidade public.unidade_medida not null default 'un',
  categoria text,
  estoque_atual numeric(14,3) not null default 0,
  estoque_minimo numeric(14,3) not null default 0,
  observacoes text, ativo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.cliente_insumos (
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  insumo_id uuid not null references public.insumos(id) on delete cascade,
  quantidade_padrao numeric(14,3) not null default 0,
  primary key (cliente_id, insumo_id)
);

create table public.listas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  tipo public.tipo_lista not null default 'reposicao',
  cliente_id uuid references public.clientes(id) on delete set null,
  repositor_id uuid references public.profiles(id) on delete set null,
  status public.status_lista not null default 'pendente',
  data_prevista date, observacoes text, chamado_id uuid,
  criado_por uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  iniciada_em timestamptz, concluida_em timestamptz
);

create table public.lista_itens (
  id uuid primary key default gen_random_uuid(),
  lista_id uuid not null references public.listas(id) on delete cascade,
  insumo_id uuid not null references public.insumos(id) on delete restrict,
  quantidade numeric(14,3) not null check (quantidade > 0),
  quantidade_atendida numeric(14,3),
  status public.status_item not null default 'pendente',
  observacao text,
  atualizado_em timestamptz not null default now(),
  unique (lista_id, insumo_id)
);

create table public.movimentacoes (
  id uuid primary key default gen_random_uuid(),
  insumo_id uuid not null references public.insumos(id) on delete cascade,
  tipo public.tipo_movimento not null,
  quantidade numeric(14,3) not null,
  cliente_id uuid references public.clientes(id) on delete set null,
  lista_item_id uuid references public.lista_itens(id) on delete set null,
  observacao text,
  usuario_id uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.visitas (
  id uuid primary key default gen_random_uuid(),
  repositor_id uuid not null references public.profiles(id) on delete cascade,
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  lista_id uuid references public.listas(id) on delete set null,
  checkin_em timestamptz not null default now(),
  checkin_lat double precision, checkin_lng double precision,
  checkin_distancia_m integer, checkin_no_local boolean,
  checkout_em timestamptz, checkout_lat double precision, checkout_lng double precision,
  checkout_distancia_m integer, observacoes text
);

create table public.chamados (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  aberto_por uuid references public.profiles(id) on delete set null default auth.uid(),
  descricao text,
  status public.status_chamado not null default 'aberto',
  repositor_id uuid references public.profiles(id) on delete set null,
  resposta text,
  created_at timestamptz not null default now(),
  resolvido_em timestamptz
);

create table public.chamado_itens (
  id uuid primary key default gen_random_uuid(),
  chamado_id uuid not null references public.chamados(id) on delete cascade,
  insumo_id uuid references public.insumos(id) on delete set null,
  descricao text, quantidade numeric(14,3)
);

alter table public.listas add constraint listas_chamado_fk foreign key (chamado_id) references public.chamados(id) on delete set null;

create index on public.listas (repositor_id, status);
create index on public.lista_itens (lista_id);
create index on public.movimentacoes (insumo_id, created_at desc);
create index on public.visitas (repositor_id, checkin_em desc);
create index on public.visitas (cliente_id, checkin_em desc);
create index on public.chamados (cliente_id, status);
create index on public.chamado_itens (chamado_id);
create index on public.profiles (cliente_id);

-- ============ Funções auxiliares ============
create or replace function public.meu_papel() returns public.papel_usuario
language sql stable security definer set search_path = public as $$
  select papel from public.profiles where id = auth.uid() and ativo
$$;

create or replace function public.meu_cliente_id() returns uuid
language sql stable security definer set search_path = public as $$
  select cliente_id from public.profiles where id = auth.uid() and ativo and papel = 'cliente'
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_papel() = 'admin', false)
$$;

create or replace function public.existe_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where papel = 'admin' and ativo)
$$;

-- Perfil automático para cada usuário do Auth (sem papel; quem define é o admin)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, nome)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Estoque: cada movimentação ajusta o saldo
create or replace function public.aplica_movimentacao() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.insumos set estoque_atual = estoque_atual +
      case new.tipo when 'entrada' then new.quantidade when 'saida' then -new.quantidade else new.quantidade end
    where id = new.insumo_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.insumos set estoque_atual = estoque_atual -
      case old.tipo when 'entrada' then old.quantidade when 'saida' then -old.quantidade else old.quantidade end
    where id = old.insumo_id;
    return old;
  end if;
  return null;
end $$;
create trigger movimentacoes_saldo after insert or delete on public.movimentacoes
for each row execute function public.aplica_movimentacao();

-- Itens da lista: repositor só muda status/quantidade atendida/observação
create or replace function public.lista_item_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_lista public.listas;
begin
  if not public.is_admin() then
    if new.insumo_id <> old.insumo_id or new.quantidade <> old.quantidade or new.lista_id <> old.lista_id then
      raise exception 'Somente o administrador altera insumo e quantidade';
    end if;
  end if;
  new.atualizado_em := now();
  if new.status = 'ok' and new.quantidade_atendida is null then
    new.quantidade_atendida := new.quantidade;
  end if;
  if new.status <> 'ok' and old.status = 'ok' then
    new.quantidade_atendida := null;
  end if;
  return new;
end $$;
create trigger lista_itens_guard before update on public.lista_itens
for each row execute function public.lista_item_guard();

-- Item OK gera movimentação (saída na reposição, entrada na compra); desfazer remove
create or replace function public.lista_item_movimenta() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_lista public.listas;
begin
  delete from public.movimentacoes where lista_item_id = new.id;
  if new.status = 'ok' and coalesce(new.quantidade_atendida,0) > 0 then
    select * into v_lista from public.listas where id = new.lista_id;
    insert into public.movimentacoes (insumo_id, tipo, quantidade, cliente_id, lista_item_id, observacao, usuario_id)
    values (new.insumo_id,
            case when v_lista.tipo = 'compra' then 'entrada'::public.tipo_movimento else 'saida'::public.tipo_movimento end,
            new.quantidade_atendida, v_lista.cliente_id, new.id,
            'Lista: ' || v_lista.titulo, auth.uid());
  end if;
  return new;
end $$;
create trigger lista_itens_movimenta after update of status, quantidade_atendida on public.lista_itens
for each row execute function public.lista_item_movimenta();

-- Distância (metros) entre dois pontos
create or replace function public.distancia_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns integer language sql immutable as $$
  select round(6371000 * 2 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  )))::integer
$$;

-- Check-in / check-out
create or replace function public.fazer_checkin(p_cliente_id uuid, p_lat double precision, p_lng double precision, p_lista_id uuid default null)
returns public.visitas language plpgsql security definer set search_path = public as $$
declare
  c public.clientes;
  v public.visitas;
  d integer;
begin
  if public.meu_papel() not in ('repositor','admin') then raise exception 'Sem permissão'; end if;
  if exists (select 1 from public.visitas where repositor_id = auth.uid() and checkout_em is null) then
    raise exception 'Você já tem um check-in aberto. Faça o check-out antes.';
  end if;
  select * into c from public.clientes where id = p_cliente_id;
  if c.id is null then raise exception 'Cliente não encontrado'; end if;
  if c.latitude is not null and c.longitude is not null and p_lat is not null then
    d := public.distancia_m(p_lat, p_lng, c.latitude, c.longitude);
  end if;
  insert into public.visitas (repositor_id, cliente_id, lista_id, checkin_lat, checkin_lng, checkin_distancia_m, checkin_no_local)
  values (auth.uid(), p_cliente_id, p_lista_id, p_lat, p_lng, d, case when d is null then null else d <= c.raio_checkin_m end)
  returning * into v;
  if p_lista_id is not null then
    update public.listas set status = 'em_andamento', iniciada_em = coalesce(iniciada_em, now())
    where id = p_lista_id and status = 'pendente';
  end if;
  return v;
end $$;

create or replace function public.fazer_checkout(p_visita_id uuid, p_lat double precision, p_lng double precision, p_observacoes text default null)
returns public.visitas language plpgsql security definer set search_path = public as $$
declare
  c public.clientes;
  v public.visitas;
begin
  select * into v from public.visitas where id = p_visita_id and repositor_id = auth.uid() and checkout_em is null;
  if v.id is null then raise exception 'Check-in não encontrado'; end if;
  select * into c from public.clientes where id = v.cliente_id;
  update public.visitas set
    checkout_em = now(), checkout_lat = p_lat, checkout_lng = p_lng,
    checkout_distancia_m = case when c.latitude is not null and p_lat is not null then public.distancia_m(p_lat, p_lng, c.latitude, c.longitude) end,
    observacoes = coalesce(p_observacoes, observacoes)
  where id = v.id returning * into v;
  return v;
end $$;

create or replace function public.concluir_lista(p_lista_id uuid)
returns public.listas language plpgsql security definer set search_path = public as $$
declare l public.listas;
begin
  select * into l from public.listas where id = p_lista_id;
  if l.id is null then raise exception 'Lista não encontrada'; end if;
  if not public.is_admin() and l.repositor_id is distinct from auth.uid() then raise exception 'Sem permissão'; end if;
  update public.listas set status = 'concluida', concluida_em = now(), iniciada_em = coalesce(iniciada_em, now())
  where id = p_lista_id returning * into l;
  return l;
end $$;

create or replace function public.abrir_chamado(p_descricao text, p_itens jsonb default '[]'::jsonb, p_cliente_id uuid default null)
returns public.chamados language plpgsql security definer set search_path = public as $$
declare
  ch public.chamados;
  cid uuid;
  it jsonb;
begin
  if public.is_admin() then cid := p_cliente_id; else cid := public.meu_cliente_id(); end if;
  if cid is null then raise exception 'Usuário sem cliente vinculado'; end if;
  insert into public.chamados (cliente_id, descricao) values (cid, p_descricao) returning * into ch;
  for it in select * from jsonb_array_elements(coalesce(p_itens,'[]'::jsonb)) loop
    insert into public.chamado_itens (chamado_id, insumo_id, descricao, quantidade)
    values (ch.id, nullif(it->>'insumo_id','')::uuid, it->>'descricao', nullif(it->>'quantidade','')::numeric);
  end loop;
  return ch;
end $$;

-- ============ RLS ============
alter table public.clientes enable row level security;
alter table public.profiles enable row level security;
alter table public.insumos enable row level security;
alter table public.cliente_insumos enable row level security;
alter table public.listas enable row level security;
alter table public.lista_itens enable row level security;
alter table public.movimentacoes enable row level security;
alter table public.visitas enable row level security;
alter table public.chamados enable row level security;
alter table public.chamado_itens enable row level security;

create policy admin_all on public.clientes for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.profiles for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.insumos for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.cliente_insumos for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.listas for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.lista_itens for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.movimentacoes for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.visitas for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.chamados for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.chamado_itens for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy proprio_perfil on public.profiles for select to authenticated using (id = auth.uid());

create policy repositor_le_insumos on public.insumos for select to authenticated using (public.meu_papel() in ('repositor','cliente'));
create policy repositor_le_clientes on public.clientes for select to authenticated using (public.meu_papel() = 'repositor' or id = public.meu_cliente_id());
create policy repositor_le_cliente_insumos on public.cliente_insumos for select to authenticated using (public.meu_papel() = 'repositor' or cliente_id = public.meu_cliente_id());
create policy repositor_listas on public.listas for select to authenticated using (repositor_id = auth.uid());
create policy repositor_listas_upd on public.listas for update to authenticated using (repositor_id = auth.uid()) with check (repositor_id = auth.uid());
create policy repositor_itens on public.lista_itens for select to authenticated
  using (exists (select 1 from public.listas l where l.id = lista_id and l.repositor_id = auth.uid()));
create policy repositor_itens_upd on public.lista_itens for update to authenticated
  using (exists (select 1 from public.listas l where l.id = lista_id and l.repositor_id = auth.uid() and l.status in ('pendente','em_andamento')))
  with check (exists (select 1 from public.listas l where l.id = lista_id and l.repositor_id = auth.uid()));
create policy repositor_visitas on public.visitas for select to authenticated using (repositor_id = auth.uid());
create policy repositor_chamados on public.chamados for select to authenticated using (repositor_id = auth.uid() or cliente_id = public.meu_cliente_id());
create policy repositor_chamados_upd on public.chamados for update to authenticated using (repositor_id = auth.uid()) with check (repositor_id = auth.uid());
create policy le_chamado_itens on public.chamado_itens for select to authenticated
  using (exists (select 1 from public.chamados c where c.id = chamado_id and (c.repositor_id = auth.uid() or c.cliente_id = public.meu_cliente_id())));

create policy cliente_listas on public.listas for select to authenticated using (cliente_id = public.meu_cliente_id());
create policy cliente_visitas on public.visitas for select to authenticated using (cliente_id = public.meu_cliente_id());
create policy cliente_cancela_chamado on public.chamados for update to authenticated
  using (cliente_id = public.meu_cliente_id() and status = 'aberto') with check (cliente_id = public.meu_cliente_id());

revoke execute on function public.fazer_checkin(uuid, double precision, double precision, uuid) from public, anon;
revoke execute on function public.fazer_checkout(uuid, double precision, double precision, text) from public, anon;
revoke execute on function public.concluir_lista(uuid) from public, anon;
revoke execute on function public.abrir_chamado(text, jsonb, uuid) from public, anon;
grant execute on function public.fazer_checkin(uuid, double precision, double precision, uuid) to authenticated;
grant execute on function public.fazer_checkout(uuid, double precision, double precision, text) to authenticated;
grant execute on function public.concluir_lista(uuid) to authenticated;
grant execute on function public.abrir_chamado(text, jsonb, uuid) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.aplica_movimentacao() from public, anon, authenticated;
revoke execute on function public.lista_item_guard() from public, anon, authenticated;
revoke execute on function public.lista_item_movimenta() from public, anon, authenticated;

alter publication supabase_realtime add table public.chamados, public.lista_itens, public.listas, public.visitas;
