-- ============================================================================
-- LES ÉTAPES DU TUNNEL (20 décembre 2026) — ÉPREUVES, APRÈS 20261220000000
-- appliquée DEUX fois, sur le décor laissé par trafic-fiabilite.sql.
-- Contre 20261209000000 seule, ce fichier tombe (E2 : les trois gestes y
-- sont refusés ; E4 : les trois colonnes n'existent pas).
-- Comptes du décor : …0001 l'admin · …0002 l'agent.
-- ============================================================================

-- ── E1. Les droits : rien de nouveau n'est ouvert au navigateur ─────────
do $$
declare f text;
begin
  foreach f in array array['public.trafic_agreger(timestamptz,timestamptz,text)',
                           'public.trafic_totaux(timestamptz,timestamptz)',
                           'public.ela_mesurer_evenement(jsonb,text)'] loop
    if has_function_privilege('anon', f, 'execute') or has_function_privilege('authenticated', f, 'execute') then
      raise exception 'ECHEC E1 : % exécutable depuis le navigateur', f; end if;
  end loop;
  if position('est_admin()' in pg_get_functiondef('public.ela_trafic(text)'::regprocedure)) = 0 then
    raise exception 'ECHEC E1 : ela_trafic a perdu le verrou admin'; end if;
end $$;

-- Ce que le compteur d'origine contenait avant les nouveaux gestes.
select set_config('test.compteur_avant', (select coalesce(sum(nombre), 0)::text from public.mesures_acquisition), false);

-- ── E2. Les trois gestes s'écrivent ; un dépôt raté exige sa référence ──
set role service_role;
do $$
declare refuse boolean;
begin
  if not public.ela_mesurer_evenement('{"evenement":"vehicule_choisi","page":"accueil","source":"direct","detail":{"gamme":"berline"}}', repeat('1', 64)) then
    raise exception 'ECHEC E2 : « vehicule_choisi » n''est pas écrit'; end if;
  if not public.ela_mesurer_evenement('{"evenement":"recap_vu","page":"accueil","source":"direct"}', repeat('1', 64)) then
    raise exception 'ECHEC E2 : « recap_vu » n''est pas écrit'; end if;
  if not public.ela_mesurer_evenement('{"evenement":"demande_echouee","page":"accueil","source":"direct","detail":{"ref":"ELA-26-12-ECHEC"}}', repeat('1', 64)) then
    raise exception 'ECHEC E2 : « demande_echouee » n''est pas écrit'; end if;
  -- Sans référence : refusé (un dépôt raté se rapproche de sa ligne par elle).
  refuse := false;
  begin
    perform public.ela_mesurer_evenement('{"evenement":"demande_echouee","page":"accueil","source":"direct"}', repeat('2', 64));
  exception when others then refuse := sqlerrm = 'evenement_invalide';
  end;
  if not refuse then raise exception 'ECHEC E2 : un dépôt raté sans référence est accepté'; end if;
  -- Un geste inventé reste refusé : la liste est toujours fermée.
  refuse := false;
  begin
    perform public.ela_mesurer_evenement('{"evenement":"geste_invente","page":"accueil","source":"direct"}', repeat('3', 64));
  exception when others then refuse := sqlerrm = 'evenement_invalide';
  end;
  if not refuse then raise exception 'ECHEC E2 : un geste inventé est accepté'; end if;
  -- Une gamme mal formée reste refusée (detail toujours contrôlé).
  refuse := false;
  begin
    perform public.ela_mesurer_evenement('{"evenement":"vehicule_choisi","page":"accueil","source":"direct","detail":{"gamme":""}}', repeat('4', 64));
  exception when others then refuse := sqlerrm = 'evenement_invalide';
  end;
  if not refuse then raise exception 'ECHEC E2 : un détail vide est accepté'; end if;
end $$;
reset role;

-- ── E3. Le compteur d'origine ne les connaît pas, et ne bouge pas ───────
do $$ begin
  if (select coalesce(sum(nombre), 0) from public.mesures_acquisition)::text <> current_setting('test.compteur_avant') then
    raise exception 'ECHEC E3 : le compteur d''origine a compté un geste du tunnel'; end if;
  if (select count(*) from public.evenements_site
       where evenement in ('vehicule_choisi','recap_vu','demande_echouee')) <> 3 then
    raise exception 'ECHEC E3 : le journal n''a pas exactement les trois gestes écrits'; end if;
end $$;

-- ── E4. L'admin les lit, en visites ; les anciennes colonnes restent ────
set role authenticated;
do $$
declare r jsonb; k text;
begin
  perform set_config('test.uid', 'aaaaaaaa-0000-0000-0000-000000000001', false);
  r := public.ela_trafic('aujourdhui');
  if (r->'totaux'->>'vehicules_choisis')::int <> 1 or (r->'totaux'->>'recaps_vus')::int <> 1
     or (r->'totaux'->>'demandes_echouees')::int <> 1 then
    raise exception 'ECHEC E4 : totaux du tunnel faux : %', r->'totaux'; end if;
  foreach k in array array['visiteurs','visites','prix','prix_affiches','prix_a_confirmer','prix_bloques',
                           'prix_erreurs','interactifs','reservations','confirmees','realisees'] loop
    if not (r->'totaux') ? k then raise exception 'ECHEC E4 : la colonne « % » a disparu', k; end if;
  end loop;
end $$;
-- L'agent ne lit toujours rien.
do $$
declare lu boolean := true;
begin
  perform set_config('test.uid', 'aaaaaaaa-0000-0000-0000-000000000002', false);
  begin perform public.ela_trafic('aujourdhui'); exception when others then lu := false; end;
  if lu then raise exception 'ECHEC E4 : l''agent lit le trafic'; end if;
end $$;
reset role;

-- ── E5. La date du changement est gardée, une seule fois ────────────────
do $$ begin
  if (select count(*) from public.trafic_versions where version = '2026-12-etapes') <> 1 then
    raise exception 'ECHEC E5 : la version du tunnel n''est pas datée une fois'; end if;
end $$;

select 'trafic-etapes : toutes les épreuves passent' as resultat;
