-- ============================================================================
-- MESURE FIABILISÉE (9 décembre 2026) — AVANT la migration 20261209000000.
-- Sur le décor laissé par trafic-reservations.sql. La production a une
-- colonne « cree_le » sur les courses (le registre la lit) ; le socle de
-- test ne l'a pas : on la pose ici, comme en production. Puis on garde les
-- totaux du jour tels que les rend l'ANCIENNE lecture : la migration ne doit
-- pas les changer (aucun geste automatisé dans ce décor).
-- ============================================================================
alter table public.courses add column if not exists cree_le timestamptz not null default now();

set role authenticated;
do $$
declare r jsonb;
begin
  perform set_config('test.uid', 'aaaaaaaa-0000-0000-0000-000000000001', false);
  r := public.ela_trafic('aujourdhui');
  perform set_config('test.totaux_avant', (r->'totaux')::text, false);
  perform set_config('test.pages_avant', (r->'pages')::text, false);
end $$;
reset role;
