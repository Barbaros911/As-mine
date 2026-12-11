-- =====================================================================
-- DIAGNOSTIC DU TRAFIC — LECTURE SEULE (9 décembre 2026)
-- ---------------------------------------------------------------------
-- À coller dans Supabase → SQL Editor, puis « Run ». Ce fichier n'écrit
-- RIEN (aucun insert, update, delete, create) : il se contente de lire le
-- journal de la mesure (evenements_site) et la table des courses, sur les
-- 30 derniers jours, en heure de Paris. Il marche AVANT comme APRÈS la
-- migration 20261209000000.
--
-- CE QU'IL NE REND JAMAIS : une empreinte, une référence, un nom, un
-- téléphone, une adresse. Seulement des comptes. Il n'est PAS une
-- migration : ne pas le mettre dans supabase/migrations/.
--
-- Une seule requête, un seul tableau de résultats (« bloc » / « cle » /
-- « valeur ») : le SQL Editor n'affiche que le dernier résultat.
-- =====================================================================
with
bornes as (
  select (((now() at time zone 'Europe/Paris')::date - 29)::timestamp at time zone 'Europe/Paris') as debut, now() as fin
),
e as (
  select x.*, (x.cree_le at time zone 'Europe/Paris') as local
  from public.evenements_site x, bornes b
  where x.cree_le >= b.debut and x.cree_le < b.fin
),
-- Un « visiteur-jour » : l'empreinte change chaque jour (clé détruite).
vj as (
  select e.visiteur, min(e.appareil) as appareil, min(coalesce(e.pays, 'XX')) as pays,
         count(*) as gestes,
         bool_or(e.evenement not in ('page_vue', 'moteur_ouvert')) as interaction,
         bool_or(e.evenement in ('prix_affiche')) as prix_vu,
         count(distinct e.page) as pages,
         max(e.cree_le) - min(e.cree_le) as duree,
         min(e.langue) as langue, min(e.source) as source
  from e group by e.visiteur
),
lignes as (
  -- 1. Période et volume brut
  select 1 as o, 'periode' as bloc, 'du' as cle, to_char((select debut from bornes) at time zone 'Europe/Paris', 'YYYY-MM-DD HH24:MI') as valeur
  union all select 1, 'periode', 'au', to_char(now() at time zone 'Europe/Paris', 'YYYY-MM-DD HH24:MI')
  union all select 1, 'periode', 'gestes au journal', count(*)::text from e
  union all select 1, 'periode', 'visiteurs-jour (empreintes)', count(*)::text from vj
  -- 2. Appareil × interaction : le « 53 ordinateurs, 1 prix vu »
  union all select 2, 'appareil', appareil || ' · ' || case when interaction then 'avec interaction' else 'page affichée seulement' end,
                   count(*)::text || ' visiteurs-jour, ' || count(*) filter (where prix_vu)::text || ' avec prix vu'
            from vj group by appareil, interaction
  -- 3. Pays × interaction (le pays vient de l'HORLOGE de l'appareil)
  union all select 3, 'pays', pays || ' · ' || appareil,
                   count(*)::text || ' visiteurs-jour · ' || count(*) filter (where interaction)::text || ' avec interaction · '
                   || count(*) filter (where gestes = 1)::text || ' un seul geste · langue ' || string_agg(distinct langue, '/')
                   || ' · source ' || string_agg(distinct source, '/')
            from vj group by pays, appareil
  -- 4. Les pages vues par les pays les plus suspects d'automatisation
  union all select 4, 'pages (SG, CN, XX)', coalesce(e.pays, 'XX') || ' · ' || e.page || ' · ' || e.evenement, count(*)::text
            from e where coalesce(e.pays, 'XX') in ('SG', 'CN', 'XX') group by coalesce(e.pays, 'XX'), e.page, e.evenement
  -- 5. Heure de Paris des premières pages, par groupe de pays
  union all select 5, 'heures', case when coalesce(e.pays, 'XX') in ('SG','CN','XX') then 'SG/CN/inconnu' else 'autres pays' end
                   || ' · ' || to_char(e.local, 'HH24') || ' h', count(distinct e.visiteur)::text
            from e where e.evenement in ('page_vue', 'moteur_ouvert')
            group by 1, 2, 3
  -- 6. Répétitions : visiteurs-jour à plus de 10 pages vues, durée
  union all select 6, 'repetitions', pays || ' · ' || appareil || ' · ' || gestes || ' gestes',
                   count(*)::text || ' visiteurs-jour, durée max ' || to_char(max(duree), 'HH24:MI:SS')
            from vj where gestes >= 10 group by pays, appareil, gestes
  -- 7. Le parcours, en visiteurs-jour (pas en taux)
  union all select 7, 'parcours', ev, count(distinct visiteur)::text
            from (select e.visiteur, e.evenement as ev from e) z group by ev
  -- 8. Demandes : ce que le serveur a reçu du site public, et ce que la mesure en a vu
  union all select 8, 'demandes serveur (site public)', 'enregistrées sur 30 jours',
                   (select count(*) from public.courses c, bornes b
                     where c.cree_le >= b.debut and coalesce(c.bon->'securite'->>'empreinteDepot', '') <> ''
                       and coalesce(c.bon->>'parReception', 'false') <> 'true' and coalesce(c.bon->>'provenanceCle', '') = '')::text
  union all select 8, 'demandes serveur (site public)', 'vues par la mesure',
                   (select count(*) from public.courses c, bornes b
                     where c.cree_le >= b.debut and coalesce(c.bon->'securite'->>'empreinteDepot', '') <> ''
                       and coalesce(c.bon->>'parReception', 'false') <> 'true' and coalesce(c.bon->>'provenanceCle', '') = ''
                       and exists (select 1 from public.evenements_site s where s.evenement = 'demande_envoyee' and s.detail->>'ref' = c.ref))::text
  union all select 8, 'demandes serveur (toutes)', coalesce(c.statut, '?'), count(*)::text
            from public.courses c, bornes b where c.cree_le >= b.debut group by c.statut
  -- 9. Refus de dépôt (journal_depots), s'il existe : une demande tentée et refusée
  union all select 9, 'depots refuses', j.code::text || ' ' || j.motif, count(*)::text
            from public.journal_depots j, bornes b where j.cree_le >= b.debut group by j.code, j.motif
)
select bloc, cle, valeur from lignes order by o, bloc, cle;
