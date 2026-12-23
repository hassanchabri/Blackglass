-- user_has_plan() was a stub that only checked "is someone signed in" —
-- it never actually compared plan tiers, so any premium gate relying on
-- it would have let every signed-in user through regardless of plan.
-- Nothing in the database or edge functions currently calls this function
-- (verified before this migration), so fixing it changes no existing
-- behavior; it makes the function correct before the Payload Library's
-- Premium gating starts relying on it.
create or replace function public.user_has_plan(min_plan text)
returns boolean
language sql stable security definer
set search_path to 'public'
as $$
  select coalesce(
    (select p_user.tier from public.plans p_user where p_user.id = public.effective_plan(auth.uid()))
    >=
    (select p_min.tier from public.plans p_min where p_min.id = min_plan),
    false
  );
$$;

comment on function public.user_has_plan(text) is
  'Returns true if the signed-in user''s effective subscription plan tier is at or above the tier of min_plan (compares public.plans.tier). Used to gate Premium content server-side.';
