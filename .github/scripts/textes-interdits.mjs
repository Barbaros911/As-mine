/* =====================================================================
   TEXTES-INTERDITS.MJS — l'ancienne règle de paiement ne revient jamais
   ---------------------------------------------------------------------
   14 octobre 2026 (mission « alignement production ↔ dépôt »). Depuis le
   10–11/10/2026, le client paie son chauffeur PAR LIEN, avant le départ,
   comptoir d'hôtel compris ; il reçoit sa confirmation par appel / SMS,
   WhatsApp ou Telegram — plus d'iMessage. Les anciens boutons carte /
   espèces, la phrase « Aucun paiement en ligne nécessaire » et le bouton
   iMessage étaient seulement MASQUÉS : ils partaient encore dans le HTML
   publié, et quiconque lisait la page en ligne concluait que la production
   n'était pas à jour.

   UNE SEULE LISTE, DEUX LECTEURS : `verifier-textes-interdits.mjs` la lit
   sur le site construit (la construction échoue), `verifier-production.mjs`
   la lit sur le site EN LIGNE. Deux listes finiraient par diverger.

   ON VISE DES FORMES PRÉCISES, PAS DES MOTS.

   DÉCEMBRE 2026 : LE PAIEMENT À BORD REVIENT, LE LIEN S'EN VA. Le client
   règle son chauffeur à bord, par carte ou en espèces, sans acompte. Les
   motifs « paiement à bord » / « payment on board » sont donc retirés de la
   liste — c'est la règle —, et ce sont les promesses du paiement par lien
   qui ne doivent plus être servies : le départ conditionné au paiement,
   « aucun paiement à bord », « par lien de paiement, avant le départ ». Le
   mot « lien » seul reste permis : l'admin relit les courses réservées sous
   cette règle, et il est exempté ci-dessous.
   ===================================================================== */

export const INTERDITS = [
  { motif: /aucun paiement en ligne/i, quoi: "« Aucun paiement en ligne nécessaire » (ancienne règle)" },
  { motif: /no online payment/i, quoi: "« No online payment needed » (ancienne règle)" },
  { motif: /iMessage/, quoi: "iMessage (retiré le 11/10/2026)" },
  { motif: /r[èe]gle actuellement le chauffeur/i, quoi: "« le Client règle actuellement le chauffeur directement »" },
  { motif: /currently pays the driver/i, quoi: "« the Client currently pays the driver directly »" },
  /* LE PAIEMENT PAR LIEN, AVANT LE DÉPART (10/10–décembre 2026). */
  { motif: /aucun paiement n.est accept[ée] [àa] bord/i, quoi: "« Aucun paiement n'est accepté à bord » (paiement par lien, retiré en décembre 2026)" },
  { motif: /no payment is accepted on board/i, quoi: "« No payment is accepted on board » (payment link, removed December 2026)" },
  { motif: /par lien de paiement, avant le d[ée]part/i, quoi: "« par lien de paiement, avant le départ » (retiré en décembre 2026)" },
  { motif: /by payment link, before departure/i, quoi: "« by payment link, before departure » (removed December 2026)" },
  { motif: /se met en route d[èe]s que le paiement est re[çc]u|se met en route une fois le paiement re[çc]u/i, quoi: "départ du chauffeur conditionné au paiement (retiré en décembre 2026)" },
  { motif: /sets off (?:as soon as|once) payment (?:is|has been) received/i, quoi: "driver's departure conditional on payment (removed December 2026)" },
  { motif: /rien n.est pay[ée] dans la voiture|nothing is paid in the car/i, quoi: "« rien n'est payé dans la voiture » (retiré en décembre 2026)" },
  { motif: /data-paiement="(?:carte|especes)"/, quoi: "bouton de paiement carte / espèces" },
  { motif: /\bpaiement_(?:carte|especes)\b/, quoi: "libellé de paiement carte / espèces" },
  { motif: /data-contact="messages"/, quoi: "bouton de confirmation iMessage" },
  { motif: /paiement(?:Nom)?\s*:\s*"(?:carte|especes|Carte bancaire|Esp[èe]ces)"/, quoi: "course enregistrée en carte / espèces (donnée d'exemple)" },
  /* L'OUVERTURE AUTOMATIQUE DE WHATSAPP (retirée le 4 octobre 2026, option A).
     Le bon disait encore « Si WhatsApp ne s'est pas ouvert, ou si vous n'avez
     pas appuyé sur envoyer » — trouvé en ligne le 15/10/2026 par l'audit des
     quatre prompts. Un libellé qui décrit un mécanisme retiré est pire qu'un
     libellé absent. */
  { motif: /WhatsApp ne s'est pas ouvert/i, quoi: "« Si WhatsApp ne s'est pas ouvert » (ouverture automatique retirée le 4/10/2026)" },
  { motif: /WhatsApp did not open/i, quoi: "« If WhatsApp did not open » (ouverture automatique retirée le 4/10/2026)" },
  /* LA PROMESSE DE RÉMUNÉRATION PARTENAIRE (18 octobre 2026, consigne de
     Barbaros). « Votre établissement est rémunéré sur chaque transfert
     réalisé » a été en ligne quelques heures sur /professionnels/ : sans
     SIRET, on ne peut ni facturer ni verser cette rémunération. La phrase est
     passée au conditionnel ; elle ne revient pas, ni à la construction, ni en
     ligne — c'est le monitoring qui prouve qu'elle n'est plus servie.
     test-pro-page garde la règle générale (aucun montant, aucun mot de gain). */
  { motif: /est rémunéré sur chaque transfert/i, quoi: "« Votre établissement est rémunéré sur chaque transfert » (promesse de revenu, retirée le 18/10/2026)" },
  { motif: /is paid on every completed transfer/i, quoi: "« Your establishment is paid on every completed transfer » (promesse de revenu, retirée le 18/10/2026)" },
  /* LES ANCIENS HORAIRES (22 octobre 2026, Barbaros : « réservation 24/24,
     assistance humaine 7/22 »). « Assistance 5 h–22 h » était écrit à quatre
     endroits qui ne se lisaient pas entre eux ; un seul oublié, et le site
     promet une assistance à 5 h que personne n'assure. L'espace peut être
     ordinaire, insécable (&nbsp; dans le HTML, \u00a0 dans le JS) ou absente. */
  { motif: /\b5(?:\s|&nbsp;|\\u00a0)?h(?:\s|&nbsp;|\\u00a0)?[–-](?:&#8288;|\\u2060|\u2060)?(?:\s|&nbsp;|\\u00a0)?22(?:\s|&nbsp;|\\u00a0)?h\b/i, quoi: "« 5 h–22 h » (anciens horaires, 7 h–22 h depuis le 22/10/2026)" },
  { motif: /de 22(?:\s|&nbsp;|\\u00a0)?h à 5(?:\s|&nbsp;|\\u00a0)?h/i, quoi: "« de 22 h à 5 h » (anciens horaires)" },
  { motif: /\b5(?:\s|&nbsp;|\\u00a0)?am(?:\s|&nbsp;|\\u00a0)?[–-](?:&#8288;|\\u2060|\u2060)?(?:\s|&nbsp;|\\u00a0)?10(?:\s|&nbsp;|\\u00a0)?pm/i, quoi: "« 5 am–10 pm » (anciens horaires)" },
  { motif: /\bfrom 5(?:\s|&nbsp;|\\u00a0)?am to 10(?:\s|&nbsp;|\\u00a0)?pm|10(?:\s|&nbsp;|\\u00a0)?pm to 5(?:\s|&nbsp;|\\u00a0)?am/i, quoi: "« 5 am to 10 pm » / « 10 pm to 5 am » (anciens horaires)" },
  /* ASSISTANCE HUMAINE 24 H/24 (décembre 2026, Barbaros : quelqu'un répond
     au téléphone la nuit). « 7 h–22 h » et la phrase de nuit (« personne ne
     confirme les demandes ») disaient le contraire : un seul endroit oublié,
     et un client de 5 h croit qu'on ne lui répondra pas. */
  { motif: /\b7(?:\s|&nbsp;|\\u00a0)?h(?:\s|&nbsp;|\\u00a0)?[–-](?:&#8288;|\\u2060|⁠)?(?:\s|&nbsp;|\\u00a0)?22(?:\s|&nbsp;|\\u00a0)?h\b/i, quoi: "« 7 h–22 h » (assistance 24 h/24 depuis décembre 2026)" },
  { motif: /de 7(?:\s|&nbsp;|\\u00a0)?h à 22(?:\s|&nbsp;|\\u00a0)?h/i, quoi: "« de 7 h à 22 h » (assistance 24 h/24 depuis décembre 2026)" },
  { motif: /\b7(?:\s|&nbsp;|\\u00a0)?am(?:\s|&nbsp;|\\u00a0)?[–-](?:&#8288;|\\u2060|⁠)?(?:\s|&nbsp;|\\u00a0)?10(?:\s|&nbsp;|\\u00a0)?pm|from 7(?:\s|&nbsp;|\\u00a0)?am to 10(?:\s|&nbsp;|\\u00a0)?pm/i, quoi: "« 7 am–10 pm » (live support 24/7 since December 2026)" },
  { motif: /personne ne confirme les demandes|nobody confirms requests/i, quoi: "« personne ne confirme les demandes » la nuit (assistance 24 h/24 depuis décembre 2026)" },
  /* LA PREUVE QUI SITUAIT LE PARTENAIRE (23 octobre 2026, consigne de
     Barbaros : ni nombre ni lieu précis d'un partenaire). « Déjà en service
     dans un hôtel de la zone de Roissy-CDG » comptait l'hôtel et le
     désignait presque ; devenue « Déjà en service dans l'hôtellerie, en
     Île-de-France ». Le monitoring prouve que l'ancienne n'est plus servie. */
  { motif: /dans un hôtel de la zone de Roissy/i, quoi: "« Déjà en service dans un hôtel de la zone de Roissy-CDG » (lieu du partenaire, retiré le 23/10/2026)" },
  { motif: /in a hotel in the Roissy-CDG area/i, quoi: "« Already running in a hotel in the Roissy-CDG area » (lieu du partenaire, retiré le 23/10/2026)" },
];

/* CE QUI N'EST PAS LU PAR UN CLIENT, ET POURQUOI — chemins relatifs au site.
   - l'admin (et ses raccourcis) : il relit des courses enregistrées avant
     le 10/10/2026, avec leur ancien mode de règlement et leur ancien canal ;
   - `bon-client.js` : le bon AFFICHÉ à la réception et dans l'admin relit
     ces mêmes courses anciennes — il dit ce qui a été enregistré ;
   - `intake-demande.js` : le lecteur de demandes collées, outil de
     l'exploitant, reconnaît encore un ancien message ;
   - les autres outils de l'admin (santé, pilotage, prospects, affiche QR) ;
   - `carte/` : Leaflet, qui n'est pas à nous. */
export const EXEMPTES = [
  /^admin\.html$/, /^admin-v2/, /^ela-admin\//, /^exploitant\//,
  /(^|\/)bon-client\.js$/, /^intake-demande\.js$/, /^admin-sante\.js$/,
  /^pilotage/, /^prospects/, /^qr-affiche\.js$/, /^carte\//,
];

export const exempte = (chemin) => EXEMPTES.some((m) => m.test(chemin));

/* Rend la liste des fautes trouvées dans un texte : [{quoi, extrait}]. */
export function chercher(texte) {
  const fautes = [];
  for (const i of INTERDITS) {
    const m = texte.match(i.motif);
    if (m) {
      const a = Math.max(0, m.index - 50);
      fautes.push({ quoi: i.quoi, extrait: texte.slice(a, m.index + m[0].length + 50).replace(/\s+/g, " ") });
    }
  }
  return fautes;
}
