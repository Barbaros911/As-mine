/* =====================================================================
   REPLI-GRILLE.MJS — LE REPLI DE config.js SUIT-IL LE SERVEUR ?
   ---------------------------------------------------------------------
   15 décembre 2026. Le serveur (« grille_publique », réglée par Barbaros
   dans Réglages → Tarifs) est la vérité du prix ; config.js n'en est que le
   REPLI, et c'est lui que les pages CDG, Orly et Disneyland écrivent en dur
   (ce que lisent Google et un navigateur sans JavaScript). Le serveur
   portait CDG 80 € et Orly 70 € en berline quand le repli disait 70 € et
   55 € : la page CDG annonçait 80 €, le formulaire calculait 90 €. Aucun
   contrôle ne comparait les deux.

   « ecartsRepli » rend la liste des écarts, en euros, entre la grille du
   serveur (format centimes de prix.js : tranches_km, tranches_centimes,
   au_dela_km_centimes, forfaits, accueil_centimes) et la configuration
   (GRILLE_PUBLIQUE, FORFAITS_PUBLICS, ACCUEIL_EUR). Liste vide = accord.
   Fonction pure : éprouvée sans réseau par test-repli-grille.mjs, appelée
   en ligne par verifier-production.mjs.
   ===================================================================== */

const euros = (c) => (typeof c === "number" ? (c / 100).toFixed(2).replace(".", ",") + " €" : String(c));
const cent = (e) => (typeof e === "number" ? Math.round(e * 100) : e);

export function ecartsRepli(config, valeur) {
  const e = [];
  if (!config || !config.GRILLE_PUBLIQUE || !Array.isArray(config.FORFAITS_PUBLICS))
    return ["config.js illisible (GRILLE_PUBLIQUE ou FORFAITS_PUBLICS absent)"];
  if (!valeur || typeof valeur !== "object") return ["grille du serveur absente ou illisible"];
  const gammes = Object.keys(config.GRILLE_PUBLIQUE);
  const limites = config.GRILLE_PUBLIQUE[gammes[0]].tranches.map((t) => t.km);
  if (JSON.stringify(limites) !== JSON.stringify(valeur.tranches_km))
    e.push(`tranches (km) : serveur ${JSON.stringify(valeur.tranches_km)}, repli ${JSON.stringify(limites)}`);
  for (const g of gammes) {
    const r = config.GRILLE_PUBLIQUE[g], s = valeur[g] || {};
    r.tranches.forEach((t, i) => {
      const sv = (s.tranches_centimes || [])[i];
      if (sv !== cent(t.prix)) e.push(`${g}, jusqu'à ${t.km} km : serveur ${euros(sv)}, repli ${euros(cent(t.prix))}`);
    });
    if (s.au_dela_km_centimes !== cent(r.auDela))
      e.push(`${g}, au-delà par km : serveur ${euros(s.au_dela_km_centimes)}, repli ${euros(cent(r.auDela))}`);
  }
  const fs = valeur.forfaits || {};
  for (const f of config.FORFAITS_PUBLICS) for (const g of gammes) {
    const sv = (fs[f.cle] || {})[g];
    if (sv !== cent(f.prix[g])) e.push(`forfait ${f.nom}, ${g} : serveur ${euros(sv)}, repli ${euros(cent(f.prix[g]))}`);
  }
  /* Les prix fixes par trajet, Éco compris (2 janvier 2027). Une grille qui
     n'en porte pas encore laisse le site sur le repli : rien à comparer. */
  if (valeur.trajets) {
    const voulu = {};
    for (const [liste, suffixe] of [[config.TRAJETS_ECO, "_eco"], [config.TRAJETS_FIXES, ""]]) for (const t of liste || [])
      for (const g of gammes) if (t[g]) (voulu[`${t.de}-${t.vers}`] ||= {})[g + suffixe] = cent(t[g]);
    for (const [cle, prix] of Object.entries(voulu)) {
      const s = valeur.trajets[cle]; if (!s) continue;
      for (const k of gammes.flatMap((g) => [g + "_eco", g])) if ((s[k] ?? null) !== (prix[k] ?? null))
        e.push(`trajet ${cle}, ${k} : serveur ${euros(s[k] ?? "aucun")}, repli ${euros(prix[k] ?? "aucun")}`);
    }
  }
  if (valeur.accueil_centimes !== cent(config.ACCUEIL_EUR))
    e.push(`accueil : serveur ${euros(valeur.accueil_centimes)}, repli ${euros(cent(config.ACCUEIL_EUR))}`);
  return e;
}
