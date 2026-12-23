-- CREATE FUNCTION grants EXECUTE to PUBLIC by default in Postgres, which
-- PostgREST's anon role inherits — so despite granting EXECUTE to
-- authenticated explicitly, these were still callable while signed out.
-- Every other feature in this app requires sign-in; match that here too.
revoke execute on function public.payload_library_list() from public;
revoke execute on function public.payload_library_get(text) from public;
revoke execute on function public.payload_library_list() from anon;
revoke execute on function public.payload_library_get(text) from anon;
grant execute on function public.payload_library_list() to authenticated;
grant execute on function public.payload_library_get(text) to authenticated;
