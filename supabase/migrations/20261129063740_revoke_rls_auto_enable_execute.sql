-- public.rls_auto_enable() backs the ensure_rls event trigger (created by Supabase,
-- not by our migrations). Event triggers don't need EXECUTE to fire, so revoking it
-- only removes the public /rest/v1/rpc/rls_auto_enable endpoint.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end
$$;
