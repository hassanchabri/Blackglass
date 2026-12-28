alter table public.link_lab_campaigns add column if not exists template_html text not null default '' check (char_length(template_html) <= 25000);
