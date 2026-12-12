-- =====================================================================
-- LA MESURE DU TRAFIC, FIABILISÉE (9 décembre 2026)
-- ---------------------------------------------------------------------
-- Audit « avant d'acheter du trafic, savoir ce que valent les chiffres ».
-- Le tableau Trafic montrait par exemple « Ordinateur : 53 visiteurs,
-- 1 prix vu » sans pouvoir dire combien de ces visiteurs étaient des
-- navigateurs pilotés par un programme, ni pourquoi un appui sur « Voir mon
-- prix » n'allait pas jusqu'au prix. Ce fichier ajoute ce qui manquait, SANS
-- changer la définition d'un compteur existant (les périodes passées restent
-- comparables, sauf pour ce qui est dit ci-dessous).
--
-- 1. TROIS GESTES DE PLUS, autour du prix (liste fermée, comme les autres) :
--    · « prix_bloque » : l'appui sur « Voir mon prix » s'est arrêté sur un
--      contrôle du formulaire. detail.motif, liste fermée : adresse_vide,
--      adresse_non_choisie, meme_adresse, heure_passee. Jamais l'adresse ;
--    · « prix_erreur » : le calcul a échoué (exception), l'écran des prix ne
--      s'est pas ouvert ;
--    · « prix_a_confirmer » : l'écran des prix s'est ouvert SANS montant
--      (adresse non reconnue, étranger, groupe). Il accompagne
--      « prix_affiche », qui garde sa définition (écran des prix ouvert).
--
-- 2. LE TRAFIC AUTOMATISÉ IDENTIFIÉ EST MIS À PART, PAS EFFACÉ. Un
--    navigateur piloté par un programme se déclare (navigator.webdriver,
--    norme W3C WebDriver) : la page l'envoie (« automatise »), la ligne est
--    écrite avec automatise = true, n'entre dans AUCUN compteur du trafic
--    (trafic_lignes l'écarte) ni dans le compteur d'origine, et se lit à
--    part (« qualite »). Ce n'est PAS une détection de tous les robots : un
--    robot qui ne se déclare pas reste compté, et l'écran le dit. Les robots
--    qui se déclarent par leur nom (Googlebot…) ne sont toujours pas écrits.
--    Avant ce fichier, les navigateurs pilotés étaient comptés comme des
--    visiteurs : c'est la seule définition qui change, et la date est gardée
--    (trafic_versions) pour que l'écran la dise.
--
-- 3. LA QUALITÉ DU TRAFIC, lue à part (trafic_qualite) : visiteurs
--    automatisés identifiés, visiteurs restants avec au moins une
--    interaction (autre chose qu'une page affichée), sans interaction, pays
--    inconnu, motifs de blocage. Une interaction ne PROUVE pas un humain :
--    c'est un indice, dit comme tel à l'écran.
--
-- 4. LES DEMANDES DU SERVEUR, À CÔTÉ DE LA MESURE (trafic_demandes_serveur).
--    La mesure ne voit pas une demande dont le geste s'est perdu (bloqueur,
--    « Ne plus me compter », réseau coupé). La table des courses, elle, ne
--    ment pas : demandes du site public DÉPOSÉES par deposer-course
--    (empreinte de dépôt), hors réception, hors partenaire, hors essai, sur
--    la même période et le même fuseau — combien la mesure en a vu,
--    combien sont à tarif à confirmer, confirmées, réalisées.
--
-- CE QUI NE CHANGE PAS : les droits (lecture admin seule), le journal, la
-- clé du jour, la déduplication, la rétention, aucune donnée personnelle.
--
-- À APPLIQUER EN PRODUCTION APRÈS LA FUSION (workflow « Appliquer une
-- migration Supabase », ce fichier), APRÈS 20261018000000. Entre le
-- déploiement de la fonction « mesure » (à la fusion) et ce fichier, les
-- trois nouveaux gestes sont refusés par la base (non comptés, rien ne
-- casse) et les navigateurs pilotés restent comptés comme avant. Rejouable.
-- RETOUR ARRIÈRE : rejouer les définitions de 20261018000000 et de
-- 20261015010000 (trafic_lignes, ela_mesurer_evenement, trafic_totaux,
-- trafic_evenement_valide, trafic_detail_valide), puis
-- drop function public.trafic_qualite(timestamptz,timestamptz),
--   public.trafic_demandes_serveur(timestamptz,timestamptz);
-- La colonne « automatise » et la table « trafic_versions » peuvent rester.
-- Épreuve : supabase/tests/trafic-fiabilite.sql.
-- =====================================================================

do $$ begin
  if to_regprocedure('public.trafic_lignes(timestamptz,timestamptz)') is null
     or to_regprocedure('public.ela_trafic(text)') is null then
    raise exception 'la mesure du trafic manque : appliquer 20261015010000 puis 20261018000000 avant ce fichier';
  end if;
  if position('exists (select 1 from public.courses' in pg_get_functiondef('public.trafic_agreger(timestamptz,timestamptz,text)'::regprocedure)) = 0 then
    raise exception 'appliquer 20261018000000_trafic_reservations_serveur.sql avant ce fichier';
  end if;
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'courses' and column_name = 'cree_le') then
    raise exception 'courses.cree_le manque : la base n''est pas celle attendue';
  end if;
end $$;

-- ── 1. Les listes fermées s'élargissent ───────────────────────────────
-- (Les contraintes de la table les lisent : on ne fait qu'ÉLARGIR, aucune
-- ligne existante ne peut devenir invalide.)
create or replace function public.trafic_evenement_valide(p text)
returns boolean language sql immutable set search_path = pg_catalog as $$
  select coalesce(p in ('page_vue','clic_reserver','clic_appel','clic_whatsapp','moteur_ouvert',
                        'formulaire_commence','prix_demande','prix_affiche','demande_envoyee',
                        'prix_bloque','prix_erreur','prix_a_confirmer'), false);
$$;
create or replace function public.trafic_detail_valide(p jsonb)
returns boolean language plpgsql immutable set search_path = pg_catalog as $$
declare k text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return false; end if;
  if (select count(*) from jsonb_object_keys(p)) > 4 then return false; end if;
  for k in select x from jsonb_object_keys(p) as t(x) loop
    if k not in ('aeroport','gamme','choix_wa','ref','motif') then return false; end if;
    if jsonb_typeof(p->k) <> 'string' then return false; end if;
    if char_length(p->>k) not between 1 and 40 then return false; end if;
  end loop;
  if p ? 'ref' and (p->>'ref') !~ '^ELA-[A-Z0-9-]{6,24}$' then return false; end if;
  -- Le motif d'un blocage : une liste fermée, jamais un texte saisi.
  if p ? 'motif' and (p->>'motif') not in ('adresse_vide','adresse_non_choisie','meme_adresse','heure_passee') then
    return false;
  end if;
  return true;
end $$;

-- ── 2. Le trafic automatisé identifié : une colonne, et la date ───────
alter table public.evenements_site add column if not exists automatise boolean not null default false;

create table if not exists public.trafic_versions (
  version text primary key,
  depuis timestamptz not null default now(),
  description text not null
);
alter table public.trafic_versions enable row level security;
revoke all on public.trafic_versions from public, anon, authenticated;
insert into public.trafic_versions(version, description)
values ('2026-12-fiabilite', 'Navigateurs pilotés mis à part ; prix bloqué, erreur de calcul et tarif à confirmer comptés')
on conflict (version) do nothing;

-- L'écriture : identique à 20261015010000, plus le drapeau. Une ligne
-- automatisée n'incrémente pas le compteur d'origine.
create or replace function public.ela_mesurer_evenement(p jsonb, p_brute text)
returns boolean language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  v_jour date := (now() at time zone 'Europe/Paris')::date;
  v_sel text;
  v_visiteur text;
  v_evt text := p->>'evenement';
  v_page text := p->>'page';
  v_source text := coalesce(p->>'source', 'direct');
  v_lien text := nullif(p->>'lien', '');
  v_referent text := nullif(p->>'referent', '');
  v_pays text := nullif(upper(coalesce(p->>'pays', '')), '');
  v_detail jsonb := coalesce(p->'detail', '{}'::jsonb);
  v_auto boolean := coalesce(p->>'automatise', '') = 'true';
begin
  if p_brute is null or p_brute !~ '^[0-9a-f]{64}$' then raise exception 'evenement_invalide'; end if;
  if not public.trafic_evenement_valide(v_evt) or not public.trafic_source_valide(v_source)
     or not public.trafic_detail_valide(v_detail) or v_page is null then
    raise exception 'evenement_invalide';
  end if;
  if v_evt = 'demande_envoyee' and v_detail->>'ref' is null then raise exception 'evenement_invalide'; end if;
  if v_evt = 'prix_bloque' and v_detail->>'motif' is null then raise exception 'evenement_invalide'; end if;
  if v_pays is not null and v_pays !~ '^[A-Z]{2}$' then v_pays := null; end if;
  if v_lien is not null and not exists (select 1 from public.liens_suivi l where l.code = v_lien) then
    v_lien := null;
  end if;
  if v_lien is not null then v_source := 'partenaire'; end if;

  select s.sel into v_sel from public.trafic_sels s where s.jour = v_jour;
  if v_sel is null then
    insert into public.trafic_sels(jour, sel)
    values (v_jour, replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
    on conflict (jour) do nothing;
    select s.sel into v_sel from public.trafic_sels s where s.jour = v_jour;
    delete from public.trafic_sels where jour < v_jour;
  end if;
  v_visiteur := left(encode(sha256(convert_to(v_sel || ':' || p_brute, 'UTF8')), 'hex'), 32);

  if v_evt = 'demande_envoyee' then
    if exists (select 1 from public.evenements_site e
                where e.evenement = 'demande_envoyee' and e.detail->>'ref' = v_detail->>'ref') then
      return false;
    end if;
  elsif v_evt in ('page_vue', 'moteur_ouvert') then
    if exists (select 1 from public.evenements_site e
                where e.visiteur = v_visiteur and e.evenement = v_evt and e.page = v_page
                  and e.cree_le > now() - interval '30 minutes') then
      return false;
    end if;
  elsif exists (select 1 from public.evenements_site e
                 where e.visiteur = v_visiteur and e.evenement = v_evt
                   and e.cree_le > now() - interval '10 seconds') then
    return false;
  end if;

  insert into public.evenements_site
    (visiteur, evenement, page, source, lien, referent, utm_source, utm_medium, utm_campaign,
     langue, appareil, pays, detail, automatise)
  values
    (v_visiteur, v_evt, v_page, v_source, v_lien, v_referent,
     nullif(left(p->>'utm_source', 60), ''), nullif(left(p->>'utm_medium', 60), ''),
     nullif(left(p->>'utm_campaign', 60), ''),
     coalesce(p->>'langue', 'fr'), coalesce(p->>'appareil', 'mobile'), v_pays, v_detail, v_auto);

  -- Le compteur d'origine ne connaît ni les gestes du prix ni les robots.
  if not v_auto and v_evt not in ('prix_demande', 'prix_affiche', 'prix_bloque', 'prix_erreur', 'prix_a_confirmer') then
    perform public.ela_mesurer(v_page, v_evt, v_lien);
  end if;
  return true;
exception
  when check_violation then raise exception 'evenement_invalide';
end $$;
revoke all on function public.ela_mesurer_evenement(jsonb, text) from public, anon, authenticated;
grant execute on function public.ela_mesurer_evenement(jsonb, text) to service_role;

-- La lecture : identique à 20261015010000, SAUF les lignes automatisées,
-- écartées avant tout calcul (visites, sources, totaux, direct).
create or replace function public.trafic_lignes(p_debut timestamptz, p_fin timestamptz)
returns table(cree_le timestamptz, visiteur text, visite text, evenement text, page text,
              entree text, source text, lien text, langue text, appareil text, pays text, ref text,
              campagne text)
language sql stable security definer set search_path = public, pg_temp as $$
  with e as (
    select x.*, lag(x.cree_le) over (partition by x.visiteur order by x.cree_le, x.id) as avant
    from public.evenements_site x
    where x.cree_le >= p_debut - interval '30 minutes' and x.cree_le < p_fin
      and not x.automatise
  ), n as (
    select e.*, sum(case when e.avant is null or e.cree_le - e.avant > interval '30 minutes' then 1 else 0 end)
                  over (partition by e.visiteur order by e.cree_le, e.id rows unbounded preceding) as numero
    from e
  ), v as (
    select n.*, first_value(n.page) over w as p0, first_value(n.source) over w as s0,
           first_value(n.lien) over w as l0,
           first_value(coalesce(nullif(n.utm_campaign, ''), nullif(n.utm_source, ''))) over w as c0
    from n window w as (partition by n.visiteur, n.numero order by n.cree_le, n.id)
  )
  select v.cree_le, v.visiteur, v.visiteur || '-' || v.numero, v.evenement, v.page, v.p0, v.s0, v.l0,
         v.langue, v.appareil, coalesce(v.pays, 'XX'), v.detail->>'ref', v.c0
  from v where v.cree_le >= p_debut;
$$;
revoke all on function public.trafic_lignes(timestamptz, timestamptz) from public, anon, authenticated;

-- L'agrégat : identique à 20261018000000, plus quatre colonnes. Les
-- nouvelles étapes se comptent comme les autres : en VISITES distinctes.
create or replace function public.trafic_agreger(p_debut timestamptz, p_fin timestamptz, p_dim text)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with l as (
    select t.*, case p_dim when 'page' then t.page when 'source' then t.source when 'entree' then t.entree
                           when 'langue' then t.langue when 'pays' then t.pays when 'appareil' then t.appareil
                           when 'lien' then t.lien when 'campagne' then t.campagne else 'tout' end as valeur
    from public.trafic_lignes(p_debut, p_fin) t
  ), r as (
    select l.valeur,
      count(distinct l.visiteur) as visiteurs,
      count(distinct l.visite) as visites,
      count(*) filter (where l.evenement in ('page_vue','moteur_ouvert')) as pages_vues,
      count(distinct l.visite) filter (where l.evenement = 'clic_reserver') as reserver,
      count(distinct l.visite) filter (where l.evenement = 'formulaire_commence') as formulaires,
      count(distinct l.visite) filter (where l.evenement = 'prix_demande') as prix,
      count(distinct l.visite) filter (where l.evenement = 'prix_affiche') as prix_affiches,
      count(distinct l.visite) filter (where l.evenement = 'prix_a_confirmer') as prix_a_confirmer,
      count(distinct l.visite) filter (where l.evenement = 'prix_bloque') as prix_bloques,
      count(distinct l.visite) filter (where l.evenement = 'prix_erreur') as prix_erreurs,
      count(distinct l.visiteur) filter (where l.evenement not in ('page_vue','moteur_ouvert')) as interactifs,
      count(distinct l.visite) filter (where l.evenement = 'clic_appel') as appels,
      count(distinct l.visite) filter (where l.evenement = 'clic_whatsapp') as whatsapp,
      count(*) filter (where l.evenement = 'demande_envoyee'
                         and exists (select 1 from public.courses c where c.ref = l.ref)) as reservations,
      count(*) filter (where l.evenement = 'demande_envoyee'
                         and exists (select 1 from public.courses c where c.ref = l.ref and c.statut in ('confirmee','realisee'))) as confirmees,
      count(*) filter (where l.evenement = 'demande_envoyee'
                         and exists (select 1 from public.courses c where c.ref = l.ref and c.statut = 'realisee')) as realisees
    from l where l.valeur is not null group by l.valeur
  )
  select coalesce(jsonb_agg(jsonb_build_object('valeur', r.valeur, 'totaux', to_jsonb(r) - 'valeur')
                            order by r.visiteurs desc, r.valeur), '[]'::jsonb)
  from (select * from r order by r.visiteurs desc, r.valeur limit 25) r;
$$;
revoke all on function public.trafic_agreger(timestamptz, timestamptz, text) from public, anon, authenticated;

create or replace function public.trafic_totaux(p_debut timestamptz, p_fin timestamptz)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(public.trafic_agreger(p_debut, p_fin, 'tout')->0->'totaux',
    jsonb_build_object('visiteurs',0,'visites',0,'pages_vues',0,'reserver',0,'formulaires',0,'prix',0,
      'prix_affiches',0,'prix_a_confirmer',0,'prix_bloques',0,'prix_erreurs',0,'interactifs',0,
      'appels',0,'whatsapp',0,'reservations',0,'confirmees',0,'realisees',0));
$$;
revoke all on function public.trafic_totaux(timestamptz, timestamptz) from public, anon, authenticated;

-- ── 3. La qualité du trafic ───────────────────────────────────────────
-- Une seule lecture du journal brut, automatisé COMPRIS (c'est le seul
-- endroit où on le compte). Unités : visiteurs estimés (empreinte du jour)
-- et visites, jamais mélangées.
create or replace function public.trafic_qualite(p_debut timestamptz, p_fin timestamptz)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with brut as (
    select x.visiteur, x.automatise, x.evenement, x.pays, x.detail
    from public.evenements_site x
    where x.cree_le >= p_debut and x.cree_le < p_fin
  ), restant as (
    select * from brut where not automatise
  ), par_visiteur as (
    select r.visiteur, bool_or(r.evenement not in ('page_vue','moteur_ouvert')) as interaction
    from restant r group by r.visiteur
  ), motifs as (
    select l.detail->>'motif' as motif, count(*) as n
    from public.evenements_site l
    where l.cree_le >= p_debut and l.cree_le < p_fin and not l.automatise
      and l.evenement = 'prix_bloque' and l.detail ? 'motif'
    group by 1
  )
  select jsonb_build_object(
    'visiteurs_enregistres', (select count(distinct visiteur) from brut),
    'visiteurs_automatises', (select count(distinct visiteur) from brut where automatise),
    'gestes_automatises', (select count(*) from brut where automatise),
    'visiteurs_restants', (select count(*) from par_visiteur),
    'avec_interaction', (select count(*) from par_visiteur where interaction),
    'sans_interaction', (select count(*) from par_visiteur where not interaction),
    'pays_inconnu', (select count(distinct visiteur) from restant where pays is null or pays = 'XX'),
    'motifs_blocage', (select coalesce(jsonb_object_agg(m.motif, m.n), '{}'::jsonb) from motifs m),
    'mesure_affinee_le', (select v.depuis from public.trafic_versions v where v.version = '2026-12-fiabilite'));
$$;
revoke all on function public.trafic_qualite(timestamptz, timestamptz) from public, anon, authenticated;

-- ── 4. Les demandes que le serveur a vraiment reçues du site public ───
-- Déposées par deposer-course (empreinte de dépôt), ni réception ni page
-- de partenaire, ni course d'essai, créées dans la période (fuseau de la
-- base, bornes en heure de Paris). « vues_par_la_mesure » : celles dont le
-- geste « demande_envoyee » est arrivé au journal (non automatisé).
create or replace function public.trafic_demandes_serveur(p_debut timestamptz, p_fin timestamptz)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with d as (
    select c.ref, c.statut, c.bon
    from public.courses c
    where c.cree_le >= p_debut and c.cree_le < p_fin
      and coalesce(c.bon->'securite'->>'empreinteDepot', '') <> ''
      and coalesce(c.bon->>'parReception', 'false') <> 'true'
      and coalesce(c.bon->>'provenanceCle', '') = ''
      and coalesce(c.bon->>'essai', 'false') in ('false', '', '0')
  )
  select jsonb_build_object(
    'demandes', (select count(*) from d),
    'a_confirmer', (select count(*) from d where coalesce(d.bon->'course'->>'tarifAConfirmer', 'false') = 'true'),
    'confirmees', (select count(*) from d where d.statut in ('confirmee','realisee')),
    'realisees', (select count(*) from d where d.statut = 'realisee'),
    'refusees', (select count(*) from d where d.statut = 'refusee'),
    'vues_par_la_mesure', (select count(*) from d where exists (
        select 1 from public.evenements_site e
         where e.evenement = 'demande_envoyee' and e.detail->>'ref' = d.ref and not e.automatise)));
$$;
revoke all on function public.trafic_demandes_serveur(timestamptz, timestamptz) from public, anon, authenticated;

-- ── 5. La lecture de l'admin : la même, plus « qualite » et « serveur » ─
create or replace function public.ela_trafic(p_periode text)
returns jsonb language plpgsql stable security definer
set search_path = public, pg_temp as $$
declare b record; pas text; serie jsonb;
begin
  if not coalesce(public.est_admin(), false) then raise exception 'acces_refuse'; end if;
  select * into b from public.trafic_bornes(p_periode);
  pas := case when p_periode in ('aujourdhui','hier') then 'hour' else 'day' end;
  select coalesce(jsonb_agg(jsonb_build_object('t', s.t, 'visiteurs', s.v, 'reservations', s.r) order by s.t), '[]'::jsonb)
    into serie
  from (
    select to_char(date_trunc(pas, t.cree_le at time zone 'Europe/Paris'), 'YYYY-MM-DD"T"HH24:MI') as t,
           count(distinct t.visiteur) as v,
           count(*) filter (where t.evenement = 'demande_envoyee'
                              and exists (select 1 from public.courses c where c.ref = t.ref)) as r
    from public.trafic_lignes(b.debut, b.fin) t group by 1
  ) s;
  return jsonb_build_object(
    'periode', p_periode, 'debut', b.debut, 'fin', b.fin, 'pas', pas, 'fuseau', 'Europe/Paris',
    'totaux', public.trafic_totaux(b.debut, b.fin),
    'pages', public.trafic_agreger(b.debut, b.fin, 'page'),
    'sources', public.trafic_agreger(b.debut, b.fin, 'source'),
    'entrees', public.trafic_agreger(b.debut, b.fin, 'entree'),
    'liens', public.trafic_agreger(b.debut, b.fin, 'lien'),
    'campagnes', public.trafic_agreger(b.debut, b.fin, 'campagne'),
    'langues', public.trafic_agreger(b.debut, b.fin, 'langue'),
    'pays', public.trafic_agreger(b.debut, b.fin, 'pays'),
    'appareils', public.trafic_agreger(b.debut, b.fin, 'appareil'),
    'qualite', public.trafic_qualite(b.debut, b.fin),
    'serveur', public.trafic_demandes_serveur(b.debut, b.fin),
    'serie', serie, 'mesure_le', now());
end $$;
revoke all on function public.ela_trafic(text) from public, anon, authenticated;
grant execute on function public.ela_trafic(text) to authenticated;

-- ── CEINTURE : un droit qui survit arrête la migration ici ────────────
do $$
declare t text; f text; d text;
begin
  foreach t in array array['public.evenements_site', 'public.trafic_sels', 'public.trafic_versions'] loop
    foreach d in array array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] loop
      if has_table_privilege('anon', t, d) or has_table_privilege('authenticated', t, d) then
        raise exception '% : % survit pour anon ou authenticated', t, d;
      end if;
    end loop;
  end loop;
  foreach f in array array['public.ela_mesurer_evenement(jsonb,text)',
                           'public.trafic_lignes(timestamptz,timestamptz)',
                           'public.trafic_agreger(timestamptz,timestamptz,text)',
                           'public.trafic_totaux(timestamptz,timestamptz)',
                           'public.trafic_qualite(timestamptz,timestamptz)',
                           'public.trafic_demandes_serveur(timestamptz,timestamptz)'] loop
    if has_function_privilege('anon', f, 'execute') or has_function_privilege('authenticated', f, 'execute') then
      raise exception '% : exécutable depuis le navigateur', f;
    end if;
  end loop;
  if has_function_privilege('anon', 'public.ela_trafic(text)', 'execute') then
    raise exception 'ela_trafic : exécutable par un anonyme';
  end if;
end $$;
