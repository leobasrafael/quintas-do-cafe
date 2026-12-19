-- Organizador visual de máquinas de mola: bandejas x colunas, mola pode ocupar mais de um número
alter table public.maquina_slots
  add column if not exists bandeja integer,
  add column if not exists coluna integer,
  add column if not exists largura integer not null default 1 check (largura between 1 and 10);

-- Produto de cada mola na máquina instalada (substitui o do modelo) e mola com defeito
create table if not exists public.cliente_maquina_slots (
  cliente_maquina_id uuid not null references public.cliente_maquinas(id) on delete cascade,
  slot_id uuid not null references public.maquina_slots(id) on delete cascade,
  insumo_id uuid references public.insumos(id) on delete set null,
  defeito boolean not null default false,
  primary key (cliente_maquina_id, slot_id)
);
alter table public.cliente_maquina_slots enable row level security;
create policy admin_all on public.cliente_maquina_slots for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy le_cliente_maquina_slots on public.cliente_maquina_slots for select to authenticated
  using (exists (select 1 from public.cliente_maquinas cm where cm.id = cliente_maquina_id
                 and (public.meu_papel() = 'repositor' or cm.cliente_id = public.meu_cliente_id())));

-- Capacidade no cliente considera o produto de cada mola instalada e ignora molas com defeito
create or replace view public.v_cliente_estoque with (security_invoker = true) as
with cap as (
  select x.cliente_id, x.insumo_id, sum(x.capacidade) as capacidade
  from (
    select cm.cliente_id, coalesce(cms.insumo_id, s.insumo_id) as insumo_id, s.capacidade
    from public.cliente_maquinas cm
    join public.maquina_slots s on s.modelo_id = cm.modelo_id
    left join public.cliente_maquina_slots cms on cms.cliente_maquina_id = cm.id and cms.slot_id = s.id
    where cm.ativo and not coalesce(cms.defeito, false)
  ) x
  where x.insumo_id is not null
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
