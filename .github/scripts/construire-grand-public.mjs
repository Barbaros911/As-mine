/* =====================================================================
   CONSTRUIRE-GRAND-PUBLIC.MJS — /trajets/, /vehicules/, /guides/ et leurs
   équivalents /en/… (2 janvier 2027)
   ---------------------------------------------------------------------
   Un gabarit, deux fichiers de contenu (grand-public/fr.mjs, en.mjs).
   LE CATALOGUE NE RECOPIE AUCUN PRIX : il lit, trajet par trajet, la page
   des tarifs (distance ou forfait, montants, durée). Une seule source, donc
   jamais deux prix pour le même trajet. prix-forfaits.js relit ensuite le
   serveur, comme partout. Les questions communes viennent de textes.js, mot
   pour mot. Le script ajoute les pages au plan du site et les relie depuis
   les pages de service. Il s'arrête sur tout ce qu'il ne comprend pas.
   Modules de Node seulement.  Usage : node construire-grand-public.mjs site
   ===================================================================== */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import vm from "node:vm";

const site = resolve(process.argv[2] || "site"), racine = process.cwd(), D = "https://elatransfer.com";
const DATE = "2027-01-02";
const bac = { console }; bac.globalThis = bac; bac.window = bac; vm.createContext(bac);
for (const f of ["config.js", "textes.js", "itineraire-partage.js"]) vm.runInContext(readFileSync(join(racine, f), "utf8"), bac);
const C = bac.ELA_CONFIG, T = bac.ELA_TEXTES, R = bac.ELA_ROUTE;
const charger = (f) => import(pathToFileURL(join(racine, "grand-public", f)));
const LANGUES = { fr: await charger("fr.mjs"), en: await charger("en.mjs") };
const TARIFS = { fr: "tarifs-transferts-paris.html", en: "en/paris-transfer-rates/index.html" };
const stop = (m) => { console.error("ERREUR (grand public) : " + m); process.exit(1); };
const ech = (t) => String(t).replace(/&(?!nbsp;|amp;)/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const attr = (t) => ech(t).replace(/"/g, "&quot;");
const euros = (n, lg) => (lg === "en" ? "€" + n : n + "&nbsp;€");

/* La ligne d'un trajet sur la page des tarifs, retrouvée par son lien. */
function ligneTarif(lg, url) {
  const html = readFileSync(join(site, TARIFS[lg]), "utf8");
  const tr = (html.match(/<tr data-(?:km|forfaits)=[\s\S]*?<\/tr>/g) || []).find((l) => l.includes(`<a href="${url}">`));
  if (!tr) return null;
  const [, source] = tr.match(/^<tr (data-(?:km|forfaits)="[^"]+"(?: data-trajet="[^"]+")?)/), duree = (tr.match(/<small>([^<]+)<\/small>/) || [])[1];
  const cases = Object.fromEntries([...tr.matchAll(/<td data-gamme="(\w+)">([^<]+)<\/td>/g)].map((m) => [m[1], m[2]]));
  if (!duree || !cases.berline || !cases.van) stop(`ligne de tarif incomplète pour ${url}`);
  return { source, duree, cases };
}
const prixDe = (source, g, montant) => `<span class="nb" ${source}><span data-gamme="${g}">${montant}</span></span>`;

const TEL = `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 4h3.5l1.5 4-2 1.5a12 12 0 005.5 5.5l1.5-2 4 1.5V18a2 2 0 01-2.2 2A16 16 0 013 6.2 2 2 0 015 4z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
const WA = `<svg class="ico-wa" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.44 1.33 4.94L2 22l5.29-1.39a9.9 9.9 0 004.75 1.21h.01c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2z"/></svg>`;

function page(lg, L, p) {
  const M = L.mots, en = lg === "en", url = D + p.chemin, t = T[lg];
  const txt = (x) => ech(x).replace(/\{(\w+):(\w+)\}/g, (_, z, g) => {
    const f = C.FORFAITS_PUBLICS.find((x) => x.cle === z); if (!f || !f.prix[g]) stop(`montant inconnu {${z}:${g}}`);
    return prixDe(`data-forfaits="${z}"`, g, euros(f.prix[g], lg)); });
  const resa = (q) => attr((en ? `/?lang=en&src=${p.id}` : `/?src=${p.id}`) + (q ? "&" + q : ""));
  const wa = attr(`https://wa.me/33759312433?text=${encodeURIComponent(p.wa)}`);
  const contact = () => `<a class="bouton creux" href="tel:+33759312433">${TEL}<span>${M.appeler}</span></a><a class="bouton creux" href="${wa}" target="_blank" rel="noopener">${WA}<span>WhatsApp</span></a>`;
  const bouton = (q, texte, cl = "bouton") => `<a class="${cl}" href="${resa(q)}" data-mesure="reserver">${texte}</a>`;
  const [autreLg, autreUrl] = [en ? "fr" : "en", p.autre];
  const jumelle = LANGUES[autreLg].pages.find((x) => x.chemin === p.autre);
  if (!jumelle || jumelle.autre !== p.chemin) stop(`${p.chemin} et ${p.autre} ne se répondent pas`);

  /* ── Les blocs propres à la page ── */
  let n = 0;
  const bloc = (titre, intro, corps, id) => `
    <section class="bloc" aria-labelledby="${id || "t-" + ++n}">
      <h2 id="${id || "t-" + n}">${txt(titre)}</h2>${intro ? `\n      <p class="intro">${txt(intro)}</p>` : ""}${corps ? "\n      " + corps : ""}
    </section>`;
  const blocs = (p.blocs || []).map((b) => bloc(b.h, b.intro,
    b.etapes ? `<ol class="etapes">${b.etapes.map(([h, x], i) => `<li><span class="num">${i + 1}</span><div><h3>${txt(h)}</h3><p>${txt(x)}</p></div></li>`).join("")}</ol>`
      : b.cartes && b.cartes.length ? `<div class="savoir">${b.cartes.map(([h, x]) => `<div><h3>${txt(h)}</h3><p>${txt(x)}</p></div>`).join("")}</div>` : "")).join("");
  let tete = "";
  if (p.groupes) tete = p.groupes.map((g) => bloc(g.h, g.intro, `<ul class="trajets">${g.liens.map(([u, nom, sous, z]) => {
    if (!existsSync(join(site, u, "index.html")) && !existsSync(join(site, u.replace(/\/$/, "") + ".html")) && !L.pages.some((x) => x.chemin === u)) stop(`${p.chemin} : ${u} n'existe pas`);
    const l = ligneTarif(lg, u), fiche = [join(site, u, "index.html"), join(site, u.replace(/\/$/, "") + ".html")].find(existsSync);
    const eco = l && (readFileSync(fiche, "utf8").match(/<span data-eco="\w+ \w+ berline">[^<]+<\/span>/) || [""])[0];
    return `<li><a href="${u}"><span><b>${ech(nom)}</b><small>${ech(sous)}</small>${l ? `<small>${l.duree} ${M.parRoute}</small>` : ""}</span>${l ? `<span class="prix-l">${C.GAMMES.map((g) => `<span>${M[g.cle]} ${prixDe(l.source, g.cle, l.cases[g.cle])}</span>`).join("")}${eco ? `<span>Berline Éco ${eco}</span>` : ""}</span>` : ""}</a></li>`;
  }).join("")}</ul>`)).join("");
  if (p.fiches) tete = `
    <section class="bloc" aria-label="${attr(M.vehicules)}">
      <div class="vehicules" data-vehicules>${C.GAMMES.map((g) => { const f = p.fiches[g.cle]; if (!f) stop(`${p.chemin} : pas de fiche pour ${g.cle}`);
        return `<article class="carte"><img src="${f[2]}" alt="${attr(f[3])}" width="480" height="320"><div><h2 class="veh-t">${f[0]}</h2><p>${f[1]}</p><p class="places">${p.fiches.jusqua.replace("{n}", g.places).replace("{b}", f[4])}</p><p>${p.fiches.des} ${prixDe('data-km="1"', g.cle, euros(R.prixTranches(C.GRILLE_PUBLIQUE[g.cle], 1), lg))}</p></div></article>`; }).join("")}${C.GAMMES_ECO.map((g) => { const f = p.fiches[g.cle + "_eco"]; if (!f) stop(`${p.chemin} : pas de fiche pour ${g.nom}`);
        return `<article class="carte"><img src="${f[2]}" alt="${attr(f[3])}" width="480" height="320"><div><h2 class="veh-t">${f[0]}</h2><p>${f[1]}</p><p class="places">${p.fiches.jusqua.replace("{n}", g.places).replace("{b}", f[4])}</p><p>${p.fiches.des} <b data-eco-min="${g.cle}">${euros(Math.min(...C.TRAJETS_ECO.map((t) => t[g.cle] || Infinity)), lg)}</b></p></div></article>`; }).join("")}</div>
      <p class="petit" id="credits">${p.fiches.credits}</p>
      <p class="petit">${p.fiches.note}</p>
    </section>`;

  const q = (k) => { const a = t[`faq${k}q`], b = t[`faq${k}r`]; if (!a || !b) stop(`question commune ${k} absente (${lg})`); return `<details data-commune><summary>${ech(a)}</summary><p>${ech(b)}</p></details>`; };
  const faq = p.faqs.map(([a, b]) => `<details><summary>${txt(a)}</summary><p>${txt(b)}</p></details>`).join("") + p.communes.map(q).join("");
  /* ── Les liens : ceux du sujet d'abord, jamais la page elle-même ── */
  const noms = new Map([...M.pages, ...L.trajets, ...M.autres]);
  const ordre = [...(p.liens || []).map((u) => [u, noms.get(u) || stop(`${p.chemin} : lien ${u} sans nom`)]), ...M.pages, ...(p.genre === "hub" ? [] : M.autres)];
  const vus = new Set([p.chemin]);
  const liens = ordre.filter(([u]) => !vus.has(u) && vus.add(u)).map(([u, nom]) => `<a href="${u}">${ech(nom)}</a>`).join("")
    + `<a href="${p.autre}" hreflang="${autreLg}" lang="${autreLg}">${M.autre}</a>`;

  const orga = { "@type": "Organization", "@id": `${D}/#organisation`, name: "Elatransfer", url: `${D}/` };
  const principal = p.genre === "hub"
      ? { "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${url}#page`, url, name: p.nom, inLanguage: lg, provider: orga,
        mainEntity: { "@type": "ItemList", itemListElement: p.groupes.flatMap((g) => g.liens).map(([u, name], i) => ({ "@type": "ListItem", position: i + 1, name, url: D + u })) } }
      : p.genre === "guide"
        ? { "@context": "https://schema.org", "@type": "Article", "@id": `${url}#article`, url, headline: p.h1, description: p.desc, inLanguage: lg, datePublished: DATE, dateModified: DATE, author: orga, publisher: orga, provider: orga }
        : { "@context": "https://schema.org", "@type": "WebPage", "@id": `${url}#page`, url, name: p.h1, description: p.desc, inLanguage: lg, provider: orga };
  const fil = [["Elatransfer", en ? "/en/" : "/"], [p.nom, p.chemin]];
  const ariane = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: fil.map(([name, u], i) => ({ "@type": "ListItem", position: i + 1, name, item: D + u })) };
  const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;
  const photo = p.photo ? ` hero-photo ${p.photo}` : " hero-courte";
  const docs = M.legal.map(([d, nom]) => `<a href="/?${en ? "lang=en&amp;" : ""}doc=${d}">${nom}</a>`).join("");

  return `<!doctype html>
<html lang="${lg}" data-ela-page="${p.id}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>${ech(p.titre)}</title>
  <meta name="description" content="${attr(p.desc)}">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="${url}">
  <link rel="alternate" hreflang="${lg}" href="${url}">
  <link rel="alternate" hreflang="${autreLg}" href="${D + autreUrl}">
  <link rel="alternate" hreflang="x-default" href="${en ? url : D + autreUrl}">
  <meta property="og:type" content="${p.genre === "guide" ? "article" : "website"}">
  <meta property="og:site_name" content="Elatransfer">
  <meta property="og:locale" content="${en ? "en_GB" : "fr_FR"}">
  <meta property="og:title" content="${attr(p.titre)}">
  <meta property="og:description" content="${attr(p.desc)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${D}/icon-512.png">
  <meta name="twitter:card" content="summary">
  <meta name="theme-color" content="#001f3b">
  <link rel="icon" href="/icone-ela-32.png" sizes="32x32">
  <link rel="apple-touch-icon" href="/icone-ela-180.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;700;800&amp;display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/landing.css">
  <link rel="stylesheet" href="/trajets.css">
  <link rel="stylesheet" href="/menu-mobile.css">
  ${ld(principal)}
  ${ld(ariane)}
</head>
<body>
  <a class="saut" href="#contenu">${M.saut}</a>
  <header class="tete">
    <a class="tete-logo" href="${M.accueil}" aria-label="${M.accueilAria}"><img src="/brand-logo-negatif.webp" alt="Elatransfer" width="82" height="36"></a>
    <nav class="tete-nav" aria-label="${M.nav}">
      <a class="tete-large" href="${M.pages[0][0]}">${M.trajets}</a><a class="tete-large" href="${M.pages[1][0]}">${M.tarifs}</a><a class="tete-large" href="${M.pages[2][0]}">${M.vehicules}</a>
      <a class="tete-langue" href="${p.autre}" hreflang="${autreLg}" lang="${autreLg}">${M.autre}</a>
      ${bouton(p.resa, M.reserver, "tete-cta")}
    </nav>
  </header>
  <main id="contenu">
    <section class="hero${photo}">
      <div class="hero-in">
      <div class="hero-texte">
        <p class="surtitre">${ech(p.surtitre)}</p>
        <h1>${ech(p.h1)}</h1>
        <p class="lead">${txt(p.lead)}</p>
        <p class="note-google" data-avis-google="${lg}" hidden></p>
        <div class="sens">${bouton(p.resa, M.estimer)}</div>
        <div class="contact">${contact()}</div>
        <p class="notes">${M.notes}</p>
      </div>
      </div>
    </section>${tete}${blocs}
    <section class="bloc faq" id="faq" aria-labelledby="t-faq">
      <h2 id="t-faq">${M.faq}</h2>
      ${faq}
    </section>
    <section class="bloc" aria-labelledby="t-qui">
      <h2 id="t-qui">${M.quiTitre}</h2>
      <p class="intro">${M.qui}${p.genre === "vehicules" ? "" : " " + M.independant}</p>
      <nav class="liens" aria-label="${M.liens}">${liens}</nav>
    </section>
  </main>
  <footer>
    <p>${M.pied} · ${en ? "Online booking and live&nbsp;support 24/7" : "Assistance humaine 24&nbsp;h/24"}</p>
    <a href="tel:+33759312433">+33 7 59 31 24 33</a>
    <a href="mailto:contact@elatransfer.com">contact@elatransfer.com</a><br>
    ${docs}<a href="${p.autre}" hreflang="${autreLg}" lang="${autreLg}">${M.autre}</a>
  </footer>
  <nav class="barre" aria-label="${M.barre}">
    ${bouton(p.resa, M.estimer)}
    ${contact()}
  </nav>
  <script src="/menu-mobile.js" defer></script>
  <script src="/mesure.js" defer></script>
  <script src="/config.js" defer></script>
  <script src="/itineraire-partage.js" defer></script>
  <script src="/prix.js" defer></script>
  <script src="/prix-forfaits.js" defer></script>
</body>
</html>
`;
}

/* ── Écrire, puis déclarer au plan du site ── */
const faites = [];
for (const [lg, L] of Object.entries(LANGUES)) for (const p of L.pages) {
  const dossier = join(site, p.chemin);
  if (existsSync(join(dossier, "index.html"))) stop(`${p.chemin} existe déjà`);
  mkdirSync(dossier, { recursive: true });
  writeFileSync(join(dossier, "index.html"), page(lg, L, p));
  faites.push(p.chemin);
}
const plan = join(site, "sitemap.xml"), xml = readFileSync(plan, "utf8");
if (!xml.includes("</urlset>")) stop("sitemap.xml sans </urlset>");
writeFileSync(plan, xml.replace("</urlset>", faites.map((c) => `  <url><loc>${D}${c}</loc><lastmod>${DATE}</lastmod></url>\n`).join("") + "</urlset>"));

/* ── Relier depuis les pages déjà en ligne ──
   Les pages de service gardent leur source : on ajoute le lien à leur bloc
   de liens. Un bloc introuvable arrête la construction. */
const relier = (f, classe, liens) => {
  const html = readFileSync(f, "utf8"), debut = html.indexOf(`<nav class="${classe}"`), fin = debut < 0 ? -1 : html.indexOf("</nav>", debut);
  if (fin < 0) stop(`${f} : pas de <nav class="${classe}"> où poser les liens`);
  writeFileSync(f, html.slice(0, fin) + liens.map(([u, n]) => `<a href="${u}">${ech(n)}</a>`).join("") + html.slice(fin));
};
const socle = (L) => L.mots.pages.slice(0, 3);
for (const e of readdirSync(site)) {
  if (!/^(transfert|chauffeur|transport|vtc)-.*\.html$/.test(e)) continue;
  relier(join(site, e), "links", e === "transfert-disneyland-paris.html" ? [...LANGUES.fr.trajets, ...LANGUES.fr.mots.pages] : socle(LANGUES.fr));
}
for (const e of readdirSync(join(site, "en"), { withFileTypes: true })) {
  if (!e.isDirectory() || LANGUES.en.pages.some((p) => p.chemin.startsWith(`/en/${e.name}/`))) continue;
  relier(join(site, "en", e.name, "index.html"), "liens", /disneyland/.test(e.name) ? [...LANGUES.en.trajets, ...LANGUES.en.mots.pages] : socle(LANGUES.en));
}
relier(join(site, "en", "index.html"), "liens", [...LANGUES.en.trajets, ...LANGUES.en.mots.pages]);
console.log(`Pages grand public : ${faites.length} construites, reliées et déclarées au plan du site`);
