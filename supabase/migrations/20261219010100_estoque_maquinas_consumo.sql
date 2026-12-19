-- ─────────────────────────────────────────────────────────────
-- Volumetria dos insumos, estoque por colaborador, estoque no cliente
-- com consumo estimado e alerta, e cadastro de máquinas.
-- ─────────────────────────────────────────────────────────────

-- 1. Insumos: embalagem e consumo por dose
alter table public.insumos
  add column if not exists embalagem text,
  add column if not exists conteudo_embalagem numeric(14,3),
  add column if not exists consumo_dose numeric(14,3);
comment on column public.insumos.conteudo_embalagem is 'Quanto vem em cada embalagem, na unidade do insumo';
comment on column public.insumos.consumo_dose is 'Quanto cada dose/uso consome, na unidade do insumo (ex.: 0,007 kg de café por dose)';

-- 2. Estoque no cliente
alter table public.cliente_insumos
  add column if not exists estoque numeric(14,3) not null default 0,
  add column if not exists estoque_em timestamptz not null default now(),
  add column if not exists capacidade numeric(14,3),
  add column if not exists doses_dia numeric(14,3),
  add column if not exists consumo_diario numeric(14,3);
comment on column public.cliente_insumos.estoque is 'Saldo no cliente na data estoque_em (última contagem ou envio)';
comment on column public.cliente_insumos.capacidade is 'Capacidade informada à mão; se vazia, soma da capacidade das máquinas';
comment on column public.cliente_insumos.consumo_diario is 'Consumo por dia informado à mão (tem prioridade)';

-- 3. Estoque por colaborador
create table if not exists public.estoque_colaborador (
  colaborador_id uuid not null references public.profiles(id) on delete cascade,
  insumo_id uuid not null references public.insumos(id) on delete cascade,
  quantidade numeric(14,3) not null default 0,
  atualizado_em timestamptz not null default now(),
  primary key (colaborador_id, insumo_id)
);
alter table public.movimentacoes add column if not exists colaborador_id uuid references public.profiles(id) on delete set null;
create index if not exists movimentacoes_cliente_idx on public.movimentacoes (cliente_id, insumo_id, created_at desc);
create index if not exists movimentacoes_colab_idx on public.movimentacoes (colaborador_id, created_at desc);

-- 4. Máquinas
create type public.tipo_maquina as enum ('cafe','snacks');
create type public.tipo_contrato as enum ('locacao','comodato');

create table public.maquina_modelos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  fabricante text,
  tipo public.tipo_maquina not null default 'cafe',
  observacoes text,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.maquina_slots (
  id uuid primary key default gen_random_uuid(),
  modelo_id uuid not null references public.maquina_modelos(id) on delete cascade,
  posicao text not null,
  insumo_id uuid references public.insumos(id) on delete set null,
  capacidade numeric(14,3) not null default 0,
  ordem integer not null default 0
);
create index on public.maquina_slots (modelo_id, ordem);

create table public.cliente_maquinas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  modelo_id uuid not null references public.maquina_modelos(id) on delete restrict,
  patrimonio text,
  numero_serie text,
  contrato public.tipo_contrato not null default 'comodato',
  valor_mensal numeric(12,2),
  data_instalacao date,
  observacoes text,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.cliente_maquinas (cliente_id);

-- 5. Visão do estoque no cliente: capacidade, consumo, estimativa e alerta
create or replace view public.v_cliente_estoque with (security_invoker = true) as
with cap as (
  select cm.cliente_id, s.insumo_id, sum(s.capacidade) as capacidade
  from public.cliente_maquinas cm
  join public.maquina_slots s on s.modelo_id = cm.modelo_id
  where cm.ativo and s.insumo_id is not null
  group by 1, 2
),
env as (
  select m.cliente_id, m.insumo_id, m.created_at, m.quantidade,
         row_number() over (partition by m.cliente_id, m.insumo_id order by m.created_at desc) as rn
  from public.movimentacoes m
  where m.tipo = 'saida' and m.cliente_id is not null and m.created_at > now() - interval '120 days'
),
hist as (
  select cliente_id, insumo_id,
         case when count(*) >= 2 and extract(epoch from max(created_at) - min(created_at)) > 43200
              then sum(quantidade) filter (where rn > 1) / (extract(epoch from max(created_at) - min(created_at)) / 86400.0)
         end as consumo_historico,
         max(created_at) as ultimo_envio
  from env group by 1, 2
),
chaves as (
  select cliente_id, insumo_id from public.cliente_insumos
  union
  select cliente_id, insumo_id from cap
),
base as (
  select k.cliente_id, k.insumo_id,
         coalesce(ci.capacidade, cap.capacidade) as capacidade,
         coalesce(ci.estoque, 0) as estoque_base,
         coalesce(ci.estoque_em, now()) as estoque_em,
         ci.quantidade_padrao, ci.doses_dia, ci.consumo_diario as consumo_informado,
         h.consumo_historico, h.ultimo_envio,
         case
           when ci.consumo_diario is not null then ci.consumo_diario
           when ci.doses_dia is not null and i.consumo_dose is not null then ci.doses_dia * i.consumo_dose
           else h.consumo_historico
         end as consumo_dia,
         case
           when ci.consumo_diario is not null then 'informado'
           when ci.doses_dia is not null and i.consumo_dose is not null then 'doses'
           when h.consumo_historico is not null then 'historico'
         end as consumo_origem
  from chaves k
  join public.insumos i on i.id = k.insumo_id
  left join public.cliente_insumos ci on ci.cliente_id = k.cliente_id and ci.insumo_id = k.insumo_id
  left join cap on cap.cliente_id = k.cliente_id and cap.insumo_id = k.insumo_id
  left join hist h on h.cliente_id = k.cliente_id and h.insumo_id = k.insumo_id
),
calc as (
  select b.*,
         greatest(0, b.estoque_base - coalesce(b.consumo_dia, 0) * extract(epoch from now() - b.estoque_em) / 86400.0)::numeric(14,3) as estoque_estimado
  from base b
)
select c.*,
       case when c.capacidade > 0 then round(c.estoque_estimado / c.capacidade, 4) end as percentual,
       case when c.consumo_dia > 0 then round(c.estoque_estimado / c.consumo_dia, 1) end as dias_restantes,
       case when c.capacidade > 0 then greatest(0, c.capacidade - c.estoque_estimado)::numeric(14,3) end as sugestao_envio,
       (c.capacidade > 0 and c.estoque_estimado <= c.capacidade * 0.10) as alerta,
       (c.capacidade > 0 and c.estoque_estimado <= c.capacidade * 0.20) as atencao
from calc c;

-- 6. Saldos: central, colaborador e cliente
create or replace function public.aplica_movimentacao() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m public.movimentacoes;
  s numeric;          -- +1 ao inserir, -1 ao apagar
  delta numeric;
  est numeric;
begin
  if tg_op = 'INSERT' then m := new; s := 1; else m := old; s := -1; end if;

  if m.tipo = 'transferencia' then
    -- central -> colaborador (quantidade negativa = devolução)
    update public.insumos set estoque_atual = estoque_atual - s * m.quantidade where id = m.insumo_id;
    insert into public.estoque_colaborador (colaborador_id, insumo_id, quantidade)
    values (m.colaborador_id, m.insumo_id, s * m.quantidade)
    on conflict (colaborador_id, insumo_id) do update
      set quantidade = public.estoque_colaborador.quantidade + excluded.quantidade, atualizado_em = now();
  else
    delta := case m.tipo when 'entrada' then m.quantidade when 'saida' then -m.quantidade else m.quantidade end * s;
    if m.colaborador_id is not null then
      insert into public.estoque_colaborador (colaborador_id, insumo_id, quantidade)
      values (m.colaborador_id, m.insumo_id, delta)
      on conflict (colaborador_id, insumo_id) do update
        set quantidade = public.estoque_colaborador.quantidade + excluded.quantidade, atualizado_em = now();
    else
      update public.insumos set estoque_atual = estoque_atual + delta where id = m.insumo_id;
    end if;

    -- envio ao cliente: soma no estoque do cliente
    if m.tipo = 'saida' and m.cliente_id is not null then
      if s = 1 then
        select estoque_estimado into est from public.v_cliente_estoque where cliente_id = m.cliente_id and insumo_id = m.insumo_id;
        insert into public.cliente_insumos (cliente_id, insumo_id, estoque, estoque_em)
        values (m.cliente_id, m.insumo_id, coalesce(est, 0) + m.quantidade, now())
        on conflict (cliente_id, insumo_id) do update
          set estoque = coalesce(est, 0) + m.quantidade, estoque_em = now();
      else
        update public.cliente_insumos set estoque = greatest(0, estoque - m.quantidade)
        where cliente_id = m.cliente_id and insumo_id = m.insumo_id;
      end if;
    end if;
  end if;
  return m;
end $$;

-- 7. Reposição: sai primeiro do estoque do colaborador, o resto do central
create or replace function public.lista_item_movimenta() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_lista public.listas;
  disp numeric;
  do_colab numeric;
begin
  delete from public.movimentacoes where lista_item_id = new.id;
  if new.status = 'ok' and coalesce(new.quantidade_atendida,0) > 0 then
    select * into v_lista from public.listas where id = new.lista_id;
    if v_lista.tipo = 'compra' then
      insert into public.movimentacoes (insumo_id, tipo, quantidade, cliente_id, lista_item_id, observacao, usuario_id)
      values (new.insumo_id, 'entrada', new.quantidade_atendida, v_lista.cliente_id, new.id, 'Lista: ' || v_lista.titulo, auth.uid());
    else
      do_colab := 0;
      if v_lista.repositor_id is not null then
        select greatest(0, quantidade) into disp from public.estoque_colaborador
        where colaborador_id = v_lista.repositor_id and insumo_id = new.insumo_id;
        do_colab := least(coalesce(disp, 0), new.quantidade_atendida);
      end if;
      if do_colab > 0 then
        insert into public.movimentacoes (insumo_id, tipo, quantidade, cliente_id, colaborador_id, lista_item_id, observacao, usuario_id)
        values (new.insumo_id, 'saida', do_colab, v_lista.cliente_id, v_lista.repositor_id, new.id, 'Lista: ' || v_lista.titulo, auth.uid());
      end if;
      if new.quantidade_atendida - do_colab > 0 then
        insert into public.movimentacoes (insumo_id, tipo, quantidade, cliente_id, lista_item_id, observacao, usuario_id)
        values (new.insumo_id, 'saida', new.quantidade_atendida - do_colab, v_lista.cliente_id, new.id, 'Lista: ' || v_lista.titulo, auth.uid());
      end if;
    end if;
  end if;
  return new;
end $$;

-- 8. Contagem do estoque no cliente (admin ou colaborador)
create or replace function public.registrar_contagem(p_cliente_id uuid, p_insumo_id uuid, p_quantidade numeric)
returns public.cliente_insumos language plpgsql security definer set search_path = public as $$
declare r public.cliente_insumos;
begin
  if coalesce(public.meu_papel()::text, '') not in ('admin','repositor') then raise exception 'Sem permissão'; end if;
  if p_quantidade is null or p_quantidade < 0 then raise exception 'Quantidade inválida'; end if;
  insert into public.cliente_insumos (cliente_id, insumo_id, estoque, estoque_em)
  values (p_cliente_id, p_insumo_id, p_quantidade, now())
  on conflict (cliente_id, insumo_id) do update set estoque = excluded.estoque, estoque_em = now()
  returning * into r;
  return r;
end $$;
revoke execute on function public.registrar_contagem(uuid, uuid, numeric) from public, anon;
grant execute on function public.registrar_contagem(uuid, uuid, numeric) to authenticated;

-- 9. Segurança
alter table public.estoque_colaborador enable row level security;
alter table public.maquina_modelos enable row level security;
alter table public.maquina_slots enable row level security;
alter table public.cliente_maquinas enable row level security;

create policy admin_all on public.estoque_colaborador for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.maquina_modelos for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.maquina_slots for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.cliente_maquinas for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy colaborador_le_proprio on public.estoque_colaborador for select to authenticated using (colaborador_id = auth.uid());
create policy le_modelos on public.maquina_modelos for select to authenticated using (public.meu_papel() in ('repositor','cliente'));
create policy le_slots on public.maquina_slots for select to authenticated using (public.meu_papel() in ('repositor','cliente'));
create policy le_cliente_maquinas on public.cliente_maquinas for select to authenticated
  using (public.meu_papel() = 'repositor' or cliente_id = public.meu_cliente_id());

grant select on public.v_cliente_estoque to authenticated;
revoke all on public.v_cliente_estoque from anon;
