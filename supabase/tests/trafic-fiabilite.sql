-- ============================================================================
-- MESURE FIABILISÉE (9 décembre 2026) — ÉPREUVES, APRÈS 20261209000000
-- appliquée DEUX fois sur le décor de trafic-reservations.sql.
-- Contre 20261018000000 seule, ce fichier tombe (F2 à F7).
-- Comptes du décor : …0001 l'admin · …0002 l'agent.
-- ============================================================================

-- ── F1. Les droits : rien de nouveau n'est ouvert au navigateur ─────────
do $$
declare f text; d text;
begin
  foreach d in array array['SELECT','INSERT','UPDATE','DELETE'] loop
    if has_table_privilege('anon', 'public.trafic_versions', d) or has_table_privilege('authenticated', 'public.trafic_versions', d) then
      raise exception 'ECHEC F1 : % accordé sur trafic_versions', d; end if;
  end loop;
  foreach f in array array['public.trafic_qualite(timestamptz,timestamptz)',
                           'public.trafic_demandes_serveur(timestamptz,timestamptz)',
                           'public.trafic_lignes(timestamptz,timestamptz)',
                           'public.ela_mesurer_evenement(jsonb,text)'] loop
    if has_function_privilege('anon', f, 'execute') or has_function_privilege('authenticated', f, 'execute') then
      raise exception 'ECHEC F1 : % exécutable depuis le navigateur', f; end if;
  end loop;
  if position('est_admin()' in pg_get_functiondef('public.ela_trafic(text)'::regprocedure)) = 0 then
    raise exception 'ECHEC F1 : ela_trafic a perdu le verrou admin'; end if;
  if not has_function_privilege('authenticated', 'public.ela_trafic(text)', 'execute') then
    raise exception 'ECHEC F1 : l''admin ne peut plus lire le trafic'; end if;
end $$;

-- ── F2. Les totaux d'avant ne bougent pas ──────────────────────────────
set role authenticated;
do $$
declare r jsonb; avant jsonb := current_setting('test.totaux_avant')::jsonb; k text;
begin
  perform set_config('test.uid', 'aaaaaaaa-0000-0000-0000-000000000001', false);
  r := public.ela_trafic('aujourdhui');
  for k in select jsonb_object_keys(avant) loop
    if (r->'totaux'->k) is distinct from (avant->k) then
      raise exception 'ECHEC F2 : « % » passe de % à % sans aucun geste nouveau', k, avant->k, r->'totaux'->k; end if;
  end loop;
  if (r->'pages') is distinct from current_setting('test.pages_avant')::jsonb then
    -- les lignes gagnent des colonnes : on compare les anciennes seulement
    if exists (select 1 from jsonb_array_elements(current_setting('test.pages_avant')::jsonb) a
                 join jsonb_array_elements(r->'pages') b on a->>'valeur' = b->>'valeur'
                where exists (select 1 from jsonb_object_keys(a->'totaux') kk
                               where (a->'totaux'->kk) is distinct from (b->'totaux'->kk))) then
      raise exception 'ECHEC F2 : une page a changé de chiffres'; end if;
  end if;
  if r->>'fuseau' is distinct from 'Europe/Paris' or r->'debut' is null or r->'fin' is null then
    raise exception 'ECHEC F2 : la période et son fuseau ne sont pas rendus (%)', r - 'pages' - 'sources'; end if;
end $$;
reset role;

-- ── F3. Les nouveaux gestes, et leurs refus ───────────────────────────
set role service_role;
do $$
declare ok boolean; c text := repeat('c', 64);
begin
  ok := public.ela_mesurer_evenement('{"evenement":"moteur_ouvert","page":"accueil","source":"google","appareil":"mobile","pays":"FR"}', c);
  ok := public.ela_mesurer_evenement('{"evenement":"prix_demande","page":"accueil","source":"direct"}', c);
  ok := public.ela_mesurer_evenement('{"evenement":"prix_bloque","page":"accueil","source":"direct","detail":{"motif":"adresse_non_choisie"}}', c);
  if not ok then raise exception 'ECHEC F3 : un blocage valide est refusé'; end if;
  -- Le même blocage dans les 10 s : un double appui, pas deux blocages.
  ok := public.ela_mesurer_evenement('{"evenement":"prix_bloque","page":"accueil","source":"direct","detail":{"motif":"adresse_non_choisie"}}', c);
  if ok then raise exception 'ECHEC F3 : un double appui compte deux blocages'; end if;
  ok := public.ela_mesurer_evenement('{"evenement":"prix_erreur","page":"accueil","source":"direct"}', c);
  if not ok then raise exception 'ECHEC F3 : une erreur de calcul est refusée'; end if;
  ok := public.ela_mesurer_evenement('{"evenement":"prix_affiche","page":"accueil","source":"direct"}', c);
  ok := public.ela_mesurer_evenement('{"evenement":"prix_a_confirmer","page":"accueil","source":"direct"}', c);
  if not ok then raise exception 'ECHEC F3 : un tarif à confirmer est refusé'; end if;
  -- Un motif hors liste (une adresse tapée), un blocage sans motif, une
  -- clé inconnue (un nom) : refusés, pour leur raison.
  begin
    perform public.ela_mesurer_evenement('{"evenement":"prix_bloque","page":"accueil","source":"direct","detail":{"motif":"12 rue de Rivoli"}}', repeat('d', 64));
    raise exception 'ECHEC F3 : un motif libre (une adresse) est accepté';
  exception when raise_exception then
    if sqlerrm like 'ECHEC%' then raise; end if;
  end;
  begin
    perform public.ela_mesurer_evenement('{"evenement":"prix_bloque","page":"accueil","source":"direct"}', repeat('d', 64));
    raise exception 'ECHEC F3 : un blocage sans motif est accepté';
  exception when raise_exception then
    if sqlerrm like 'ECHEC%' then raise; end if;
  end;
  begin
    perform public.ela_mesurer_evenement('{"evenement":"prix_erreur","page":"accueil","source":"direct","detail":{"nom":"Dupont"}}', repeat('d', 64));
    raise exception 'ECHEC F3 : un nom passe dans le détail';
  exception when raise_exception then
    if sqlerrm like 'ECHEC%' then raise; end if;
  end;
end $$;
reset role;

-- ── F4. Un navigateur piloté : écrit à part, compté nulle part ailleurs ─
do $$ begin
  perform set_config('test.compteur_avant', (select coalesce(sum(nombre), 0)::text from public.mesures_acquisition), false);
end $$;
set role service_role;
do $$
declare ok boolean; w text := repeat('9', 64);
begin
  ok := public.ela_mesurer_evenement('{"evenement":"page_vue","page":"fr-cdg","source":"direct","appareil":"ordinateur","pays":"SG","automatise":true}', w);
  if not ok then raise exception 'ECHEC F4 : le geste automatisé n''est pas écrit à part'; end if;
  ok := public.ela_mesurer_evenement('{"evenement":"prix_demande","page":"fr-cdg","source":"direct","appareil":"ordinateur","automatise":true}', w);
end $$;
reset role;
do $$ begin
  if (select coalesce(sum(nombre), 0) from public.mesures_acquisition)::text <> current_setting('test.compteur_avant') then
    raise exception 'ECHEC F4 : le compteur d''origine compte un robot'; end if;
  if (select count(*) from public.evenements_site where automatise) <> 2 then
    raise exception 'ECHEC F4 : les gestes automatisés ne sont pas gardés à part'; end if;
end $$;

-- ── F5. Ce que l'admin lit ─────────────────────────────────────────────
-- Les courses : deux du site public (une vue par la mesure, une perdue,
-- à tarif à confirmer), une de la réception, une d'un partenaire, une
-- d'essai, une saisie au téléphone (sans empreinte de dépôt), une du site
-- déposée hier à 23 h 59, heure de Paris.
insert into public.courses(ref, statut, bon, cree_le) values
  ('ELA-26-12-SITE1', 'confirmee', '{"securite":{"empreinteDepot":"x1"},"course":{}}', now()),
  ('ELA-26-12-SITE2', 'attente', '{"securite":{"empreinteDepot":"x2"},"course":{"tarifAConfirmer":true}}', now()),
  ('ELA-26-12-RECP1', 'attente', '{"securite":{"empreinteDepot":"x3"},"parReception":true,"provenanceCle":"hotel-x"}', now()),
  ('ELA-26-12-PART1', 'attente', '{"securite":{"empreinteDepot":"x4"},"provenanceCle":"hotel-x"}', now()),
  ('ELA-26-12-ESSA1', 'attente', '{"securite":{"empreinteDepot":"x5"},"essai":true}', now()),
  ('ELA-26-12-TELE1', 'confirmee', '{"course":{}}', now()),
  ('ELA-26-12-HIER1', 'attente', '{"securite":{"empreinteDepot":"x6"},"course":{}}',
     (((now() at time zone 'Europe/Paris')::date)::timestamp at time zone 'Europe/Paris') - interval '1 minute')
on conflict (ref) do nothing;
set role service_role;
do $$ begin
  perform public.ela_mesurer_evenement('{"evenement":"demande_envoyee","page":"accueil","source":"direct","detail":{"ref":"ELA-26-12-SITE1"}}', repeat('c', 64));
end $$;
reset role;

set role authenticated;
do $$
declare r jsonb; h jsonb; q jsonb; s jsonb; t jsonb; avant jsonb := current_setting('test.totaux_avant')::jsonb;
begin
  perform set_config('test.uid', 'aaaaaaaa-0000-0000-0000-000000000001', false);
  r := public.ela_trafic('aujourdhui');
  t := r->'totaux'; q := r->'qualite'; s := r->'serveur';
  -- Le robot n'est pas un visiteur ; le visiteur C en est un.
  if (t->>'visiteurs')::int <> (avant->>'visiteurs')::int + 1 then
    raise exception 'ECHEC F5 : % visiteurs au lieu de % (le robot est compté ?)', t->>'visiteurs', (avant->>'visiteurs')::int + 1; end if;
  if (t->>'prix')::int <> (avant->>'prix')::int + 1 then
    raise exception 'ECHEC F5 : le prix demandé par le robot est compté'; end if;
  if (t->>'prix_bloques')::int <> 1 or (t->>'prix_erreurs')::int <> 1 or (t->>'prix_a_confirmer')::int <> 1 then
    raise exception 'ECHEC F5 : bloqué / erreur / à confirmer mal comptés (%)', t; end if;
  -- La qualité : enregistrés = restants + automatisés ; restants = visiteurs.
  if (q->>'visiteurs_automatises')::int <> 1 or (q->>'gestes_automatises')::int <> 2 then
    raise exception 'ECHEC F5 : le trafic automatisé n''est pas lu à part (%)', q; end if;
  if (q->>'visiteurs_restants')::int <> (t->>'visiteurs')::int then
    raise exception 'ECHEC F5 : restants (%) ≠ visiteurs (%)', q->>'visiteurs_restants', t->>'visiteurs'; end if;
  if (q->>'visiteurs_enregistres')::int <> (q->>'visiteurs_restants')::int + (q->>'visiteurs_automatises')::int then
    raise exception 'ECHEC F5 : enregistrés ≠ restants + automatisés (%)', q; end if;
  if (q->>'avec_interaction')::int + (q->>'sans_interaction')::int <> (q->>'visiteurs_restants')::int then
    raise exception 'ECHEC F5 : avec + sans interaction ≠ restants (%)', q; end if;
  if (q->>'avec_interaction')::int <> (t->>'interactifs')::int then
    raise exception 'ECHEC F5 : deux définitions de l''interaction (%, %)', q->>'avec_interaction', t->>'interactifs'; end if;
  if (q->'motifs_blocage'->>'adresse_non_choisie')::int is distinct from 1 then
    raise exception 'ECHEC F5 : le motif du blocage n''est pas compté (%)', q->'motifs_blocage'; end if;
  if q->'mesure_affinee_le' is null or q->>'mesure_affinee_le' = 'null' then
    raise exception 'ECHEC F5 : la date du changement de mesure manque'; end if;
  -- Le serveur : 2 demandes du site aujourd'hui, 1 vue par la mesure.
  if (s->>'demandes')::int <> 2 then raise exception 'ECHEC F5 : % demandes du site au lieu de 2 (%)', s->>'demandes', s; end if;
  if (s->>'vues_par_la_mesure')::int <> 1 then raise exception 'ECHEC F5 : vues par la mesure ≠ 1 (%)', s; end if;
  if (s->>'a_confirmer')::int <> 1 or (s->>'confirmees')::int <> 1 then raise exception 'ECHEC F5 : à confirmer / confirmées (%)', s; end if;
  -- Hier, à 23 h 59 heure de Paris : pas aujourd'hui, mais hier.
  h := public.ela_trafic('hier');
  if (h->'serveur'->>'demandes')::int <> 1 then
    raise exception 'ECHEC F5 : la borne de minuit (Paris) est fausse (hier : %)', h->'serveur'; end if;
  -- Aucune référence ni empreinte dans ce qui sort.
  if r::text ~ 'ELA-26-1[02]-' or r::text ~ '[0-9a-f]{32}' then
    raise exception 'ECHEC F5 : une référence ou une empreinte sort dans les agrégats'; end if;
end $$;
reset role;

-- ── F6. L'agent ne lit toujours pas le trafic ─────────────────────────
set role authenticated;
do $$ begin
  perform set_config('test.uid', 'aaaaaaaa-0000-0000-0000-000000000002', false);
  begin
    perform public.ela_trafic('aujourdhui');
    raise exception 'ECHEC F6 : l''agent lit le trafic';
  exception when others then
    if sqlerrm like 'ECHEC%' then raise; end if;
  end;
end $$;
reset role;

select 'TRAFIC (mesure fiabilisée) : toutes les épreuves passent' as resultat;
