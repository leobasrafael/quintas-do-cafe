-- Máquinas em locação: insumo por conta do cliente, só o admin vê e administra
alter policy le_cliente_maquinas on public.cliente_maquinas
  using ((public.meu_papel() = 'repositor' and contrato = 'comodato') or cliente_id = public.meu_cliente_id());
