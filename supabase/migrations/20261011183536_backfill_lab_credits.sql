insert into public.lab_credits (user_id)
select id from auth.users
on conflict (user_id) do nothing;
