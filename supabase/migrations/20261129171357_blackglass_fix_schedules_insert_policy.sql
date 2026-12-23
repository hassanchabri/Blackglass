drop policy if exists lab_schedules_insert on public.lab_schedules;
create policy lab_schedules_insert on public.lab_schedules for insert to authenticated
  with check (lab_effective_owner(auth.uid()) = user_id);
