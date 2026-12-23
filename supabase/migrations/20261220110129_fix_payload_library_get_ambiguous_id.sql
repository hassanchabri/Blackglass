-- payload_library_get's RETURNS TABLE(id text, ...) declares an implicit
-- OUT variable named "id", which collides with public.payload_library.id
-- in "where id = p_id" -- every call fails with "column reference id is
-- ambiguous", so the Payload Library detail page always showed "not found".
-- Fix: qualify the table column with an explicit alias.
create or replace function public.payload_library_get(p_id text)
returns table(id text, category text, name text, tier text, risk text, vulnerability text,
              technical_explanation text, detection_methods text, prevention text,
              how_it_works text, authorized_testing_instructions text, expected_results text,
              educational_example text, locked boolean)
language plpgsql stable security definer set search_path = public as $$
declare
  r public.payload_library%rowtype;
  unlocked boolean;
begin
  select * into r from public.payload_library pl where pl.id = p_id;
  if not found then return; end if;
  unlocked := (r.tier <> 'premium') or public.user_has_plan('premium');
  return query select
    r.id, r.category, r.name, r.tier, r.risk, r.vulnerability,
    r.technical_explanation, r.detection_methods, r.prevention,
    case when unlocked then r.how_it_works else null end,
    case when unlocked then r.authorized_testing_instructions else null end,
    case when unlocked then r.expected_results else null end,
    case when unlocked then r.educational_example else null end,
    not unlocked;
end;
$$;
revoke all on function public.payload_library_get(text) from public, anon;
grant execute on function public.payload_library_get(text) to authenticated, service_role;
