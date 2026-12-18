-- repositor não edita a lista diretamente; usa iniciar_lista/concluir_lista
alter policy repositor_listas_upd on public.listas using (false) with check (false);

create or replace function public.iniciar_lista(p_lista_id uuid)
returns public.listas language plpgsql security definer set search_path = public as $$
declare l public.listas;
begin
  update public.listas set status = 'em_andamento', iniciada_em = coalesce(iniciada_em, now())
  where id = p_lista_id and status = 'pendente' and (repositor_id = auth.uid() or public.is_admin())
  returning * into l;
  return l;
end $$;
revoke execute on function public.iniciar_lista(uuid) from public, anon;
grant execute on function public.iniciar_lista(uuid) to authenticated;

alter function public.distancia_m(double precision, double precision, double precision, double precision) set search_path = public;

revoke execute on function public.meu_papel() from public, anon;
revoke execute on function public.meu_cliente_id() from public, anon;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.meu_papel() to authenticated;
grant execute on function public.meu_cliente_id() to authenticated;
grant execute on function public.is_admin() to authenticated;
