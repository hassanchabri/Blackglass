-- The product was originally split into two names: "CHABRI ACCESS" (the
-- membership/account portal) and "BLACKGLASS" (the scanning platform).
-- The project has since been unified under a single name: BLACKGLASS.
update public.plans
  set tagline = 'Try BLACKGLASS at no cost'
  where id = 'free' and tagline = 'Try CHABRI ACCESS at no cost';
