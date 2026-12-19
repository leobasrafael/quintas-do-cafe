-- Transferência entre o estoque central e o estoque de um colaborador
alter type public.tipo_movimento add value if not exists 'transferencia';
