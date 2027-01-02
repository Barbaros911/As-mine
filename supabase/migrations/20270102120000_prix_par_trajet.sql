-- ============================================================================
-- LES PRIX PAR TRAJET, ET LE VAN ORLY À 90 € — 2 janvier 2027.
--
-- Décision de Barbaros (« D'accord, fais cela »), après lui avoir montré le
-- tableau : Van Orly ↔ Paris 90 € ; Berline et Van à prix fixe entre Beauvais
-- et Paris, Roissy ou Disneyland ; les prix Éco validés le même jour. Ils se
-- règlent désormais dans l'admin (Réglages → Prix), dans la même fiche
-- « grille_publique », sous « trajets ». La vue publique rend la fiche
-- entière : aucun objet à créer, aucun droit à changer.
--
-- CONDITIONNELLE, comme toutes les migrations de tarif :
--   - le van Orly ne passe à 90 € que s'il est ENCORE à 80 € ;
--   - « trajets » ne se pose que s'il n'existe pas : un prix déjà réglé dans
--     l'admin n'est jamais écrasé. Rejouée, elle ne change rien.
--
-- À APPLIQUER APRÈS LA FUSION (workflow « Appliquer une migration
-- Supabase »). Avant elle, le site garde le van Orly à 80 € et prend les
-- autres prix dans la page.
-- ============================================================================

update public.parametres_commerciaux
set valeur = jsonb_set(valeur, '{forfaits,orly,van}', '9000'::jsonb), modifie_le = now()
where cle = 'grille_publique'
  and not (valeur ? 'trajets')
  and valeur #> '{forfaits,orly,van}' = '8000'::jsonb;

update public.parametres_commerciaux
set valeur = valeur || jsonb_build_object('trajets', '{
 "paris-paris": {"berline_eco": 4000, "van_eco": 5500 },
 "paris-orly": {"berline_eco": 5500, "van_eco": 8000 },
 "cdg-paris": {"berline_eco": 6900, "van_eco": 9000 },
 "paris-disney": {"berline_eco": 7500, "van_eco": 11000 },
 "paris-beauvais": {"berline_eco": 13900, "van_eco": 19000, "berline": 17000, "van": 23000 },
 "cdg-orly": {"berline_eco": 7500, "van_eco": 11000 },
 "cdg-disney": {"berline_eco": 6900, "van_eco": 9500 },
 "orly-disney": {"berline_eco": 7900, "van_eco": 11900 },
 "cdg-beauvais": {"berline_eco": 13900, "van_eco": 19000, "berline": 17000, "van": 23000 },
 "beauvais-disney": {"berline_eco": 16900, "van_eco": 20900, "berline": 20000, "van": 26000 },
 "orly-beauvais": {"berline_eco": 17900 },
 "paris-versailles": {"berline_eco": 6000, "van_eco": 8500 },
 "paris-cergy": {"berline_eco": 7000, "van_eco": 9000 },
 "paris-plailly": {"berline_eco": 7500, "van_eco": 11000 },
 "cdg-cergy": {"berline_eco": 8000, "van_eco": 12000 },
 "cergy-cdg": {"berline_eco": 8000 },
 "cdg-plailly": {"berline_eco": 5500, "van_eco": 7000 },
 "saintdenis-cdg": {"berline_eco": 5000 },
 "noisy-cdg": {"berline_eco": 6500 },
 "orly-clamart": {"berline_eco": 5000, "van_eco": 6500 },
 "orly-montrouge": {"berline_eco": 5000 },
 "orly-puteaux": {"berline_eco": 6000 },
 "orly-courbevoie": {"berline_eco": 6000, "van_eco": 8000 },
 "orly-asnieres": {"berline_eco": 6000, "van_eco": 8500 },
 "orly-neuillymarne": {"berline_eco": 6000, "van_eco": 8000 },
 "orly-villeparisis": {"berline_eco": 8500, "van_eco": 13500 }
}'::jsonb), modifie_le = now()
where cle = 'grille_publique'
  and jsonb_typeof(valeur) = 'object'
  and not (valeur ? 'trajets');

-- LA PREUVE : la fiche porte ses trajets, et anon la lit.
do $$
begin
  if not exists (select 1 from public.grille_publique where jsonb_typeof(valeur -> 'trajets') = 'object') then
    raise exception 'grille_publique absente ou sans trajets : appliquer d''abord 20261024120000';
  end if;
  if not has_table_privilege('anon', 'public.grille_publique', 'SELECT') then
    raise exception 'anon ne lit pas grille_publique';
  end if;
end $$;

-- Ce que rend le workflow.
select valeur -> 'forfaits' as forfaits, valeur -> 'trajets' as trajets from public.grille_publique;
