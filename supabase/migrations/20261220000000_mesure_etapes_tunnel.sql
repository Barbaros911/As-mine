-- =====================================================================
-- LES ÉTAPES DU TUNNEL ENTRE LE PRIX ET LA DEMANDE (20 décembre 2026)
-- ---------------------------------------------------------------------
-- Le tableau Trafic comptait « prix affiché » puis « demande envoyée »,
-- rien entre les deux : on ne savait pas où un client qui a vu son prix
-- abandonne. Trois gestes de plus, liste fermée comme les autres, comptés
-- en VISITES distinctes comme les étapes existantes :
--   · « vehicule_choisi » : appui sur une carte de gamme (detail.gamme) ;
--   · « recap_vu » : « Continuer » a ouvert le récapitulatif ;
--   · « demande_echouee » : le dépôt de la demande a échoué au verdict
--     (detail.ref, OBLIGATOIRE — la référence seule, comme dans
--     « erreur-client » ; ni nom, ni téléphone, ni adresse). Une demande
--     qui passe à la reprise est AUSSI comptée « demande_envoyee » : les
--     deux se lisent à part.
-- Aucun des trois n'entre dans le compteur d'origine (ela_mesurer, liste
-- fermée du 15 octobre) : comme les gestes du prix, ils vivent dans le
-- journal seul. AUCUNE DÉFINITION EXISTANTE NE CHANGE : les listes
-- s'élargissent, l'agrégat gagne trois colonnes, rien d'autre.
--
-- Les définitions reprises sont celles de 20261209000000, MOT POUR MOT,
-- plus les trois gestes. À APPLIQUER EN PRODUCTION APRÈS LA FUSION
-- (workflow « Appliquer une migration Supabase », ce fichier), APRÈS
-- 20261209000000. Entre le déploiement de la fonction « mesure » (à la
-- fusion) et ce fichier, les trois gestes sont refusés par la base (non
-- comptés, rien ne casse ; la page n'attend jamais la mesure). Rejouable.
-- RETOUR ARRIÈRE : rejouer 20261209000000 (mêmes fonctions, sans les trois
-- gestes) ; les lignes déjà écrites restent lisibles dans le journal.
-- Épreuve : supabase/tests/trafic-etapes.sql (CI : admin-v2-regression).
-- =====================================================================

do $$ begin
  if to_regprocedure('public.trafic_qualite(timestamptz,timestamptz)') is null
     or to_regclass('public.trafic_versions') is null then
    raise exception 'la mesure fiabilisée manque : appliquer 20261209000000 avant ce fichier';
  end if;
end $$;

-- ── 1. La liste fermée s'élargit (aucune ligne existante ne devient invalide)
create or replace function public.trafic_evenement_valide(p text)
returns boolean language sql immutable set search_path = pg_catalog as $$
  select coalesce(p in ('page_vue','clic_reserver','clic_appel','clic_whatsapp','moteur_ouvert',
                        'formulaire_commence','prix_demande','prix_affiche','demande_envoyee',
                        'prix_bloque','prix_erreur','prix_a_confirmer',
                        'vehicule_choisi','recap_vu','demande_echouee'), false);
$$;

-- ── 2. L'écriture : identique à 20261209000000, les trois gestes hors
--    du compteur d'origine, et la référence exigée pour un dépôt raté.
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
  if v_evt = 'demande_echouee' and v_detail->>'ref' is null then raise exception 'evenement_invalide'; end if;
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
  if not v_auto and v_evt not in ('prix_demande', 'prix_affiche', 'prix_bloque', 'prix_erreur', 'prix_a_confirmer',
                                     'vehicule_choisi', 'recap_vu', 'demande_echouee') then
    perform public.ela_mesurer(v_page, v_evt, v_lien);
  end if;
  return true;
exception
  when check_violation then raise exception 'evenement_invalide';
end $$;
revoke all on function public.ela_mesurer_evenement(jsonb, text) from public, anon, authenticated;
grant execute on function public.ela_mesurer_evenement(jsonb, text) to service_role;

-- ── 3. L'agrégat : identique à 20261209000000, plus trois colonnes.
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
      count(distinct l.visite) filter (where l.evenement = 'vehicule_choisi') as vehicules_choisis,
      count(distinct l.visite) filter (where l.evenement = 'recap_vu') as recaps_vus,
      count(distinct l.visite) filter (where l.evenement = 'demande_echouee') as demandes_echouees,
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
      'prix_affiches',0,'prix_a_confirmer',0,'prix_bloques',0,'prix_erreurs',0,
      'vehicules_choisis',0,'recaps_vus',0,'demandes_echouees',0,'interactifs',0,
      'appels',0,'whatsapp',0,'reservations',0,'confirmees',0,'realisees',0));
$$;
revoke all on function public.trafic_totaux(timestamptz, timestamptz) from public, anon, authenticated;

insert into public.trafic_versions(version, description)
values ('2026-12-etapes', 'Véhicule choisi, récapitulatif vu et dépôt raté comptés entre le prix et la demande')
on conflict (version) do nothing;
