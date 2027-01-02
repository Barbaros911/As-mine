// ═══ LES PAGES EN HUIT LANGUES (29 décembre 2026) ═══
// Mémoire : memoire/seo-international.md.
//
// UN FICHIER PAR LANGUE (langues/<code>.mjs), UN SEUL GABARIT, ici. Les
// textes sont écrits langue par langue ; ce fichier ne traduit rien. Ajouter
// une langue, c'est écrire son fichier et l'ajouter à LANGUES : les pages, le
// plan du site, les hreflang réciproques (français, anglais et espagnol compris) et les
// liens entre langues en découlent. Le moteur (« ORIGINES ») et l'écran Trafic
// connaissent la liste des codes : test-langues vérifie l'accord.
//
// Construit dans site/, jamais dans le dépôt. Aucun prix, aucune promesse de
// langue du chauffeur : le formulaire et les CGV n'existent qu'en français et
// en anglais, et chaque page le dit.
//
// Appel : node construire-langues.mjs site
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const LANGUES = ['pt', 'de', 'it', 'nl', 'pl', 'ru', 'tr', 'zh'];
export const PAGES = ['accueil', 'cdg', 'orly', 'disneyland', 'beauvais'];
const DOMAINE = 'https://elatransfer.com';
/* La date du plan du site : à changer quand les textes changent. */
const MODIFIE = '2026-12-29';

/* Les vrais équivalents écrits à la main : français, anglais, espagnol (es/). */
const EQUIVALENTS = {
  accueil: { fr: '/', en: '/en/', es: '/es/' },
  cdg: { fr: '/transfert-cdg-paris', en: '/en/cdg-airport-transfer-paris/', es: '/es/traslado-aeropuerto-cdg-paris/' },
  orly: { fr: '/transfert-orly-paris', en: '/en/orly-airport-transfer-paris/', es: '/es/traslado-aeropuerto-orly-paris/' },
  disneyland: { fr: '/transfert-disneyland-paris', en: '/en/disneyland-paris-airport-transfer/', es: '/es/traslado-disneyland-paris/' },
  beauvais: { fr: '/transfert-beauvais-paris', en: '/en/beauvais-airport-transfer-paris/', es: '/es/traslado-aeropuerto-beauvais-paris/' },
};
/* Le message WhatsApp part en anglais : c'est la langue dans laquelle on répond. */
const WA = {
  accueil: 'Hello Elatransfer, I need a private airport transfer in Paris.',
  cdg: 'Hello Elatransfer, I need a private transfer between Paris-CDG airport and Paris.',
  orly: 'Hello Elatransfer, I need a private transfer between Paris-Orly airport and Paris.',
  disneyland: 'Hello Elatransfer, I need a private transfer between the airport and Disneyland Paris.',
  beauvais: 'Hello Elatransfer, I need a private transfer between Beauvais airport and Paris.',
};
/* Le nom des lieux, dans les boutons « Orly → Paris ». */
const LIEUX = {
  it: { paris: 'Parigi' }, nl: { paris: 'Parijs' }, pl: { paris: 'Paryż' },
  ru: { paris: 'Париж', orly: 'Орли', beauvais: 'Бове', disneyland: 'Диснейленд' },
  zh: { paris: '巴黎', cdg: '戴高樂', orly: '奧利', beauvais: '博韋', disneyland: '迪士尼' },
};
const LIEU = { paris: 'Paris', cdg: 'CDG', orly: 'Orly', beauvais: 'Beauvais', disneyland: 'Disneyland' };
const CODES = { cdg: ['CDG'], orly: ['ORY'], beauvais: ['BVA'], disneyland: ['CDG', 'ORY'], accueil: ['CDG', 'ORY', 'BVA'] };
const ZONES = {
  accueil: [['City', 'Paris'], ['AdministrativeArea', 'Île-de-France']],
  cdg: [['Airport', 'Paris-Charles de Gaulle Airport', 'CDG'], ['City', 'Paris']],
  orly: [['Airport', 'Paris-Orly Airport', 'ORY'], ['City', 'Paris']],
  disneyland: [['Airport', 'Paris-Charles de Gaulle Airport', 'CDG'], ['Airport', 'Paris-Orly Airport', 'ORY'], ['Place', 'Disneyland Paris']],
  beauvais: [['Airport', 'Paris-Beauvais Airport', 'BVA'], ['City', 'Paris']],
};

const TEL = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 4h3.5l1.5 4-2 1.5a12 12 0 005.5 5.5l1.5-2 4 1.5V18a2 2 0 01-2.2 2A16 16 0 013 6.2 2 2 0 015 4z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
const WHATSAPP = '<svg class="ico-wa" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.44 1.33 4.94L2 22l5.29-1.39a9.9 9.9 0 004.75 1.21h.01c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2z"/></svg>';
const ICONES = {
  terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 20V10"/>',
  vol: '<path d="M2 16l20-7-20-7 4 7-4 7z"/><path d="M6 9h16"/>',
  panneau: '<rect x="3" y="5" width="18" height="11" rx="2"/><path d="M8 10h8M12 16v4"/>',
  hotel: '<path d="M3 21V7l9-4 9 4v14"/><path d="M9 21v-5h6v5M8 10h.01M12 10h.01M16 10h.01"/>',
  famille: '<circle cx="8" cy="7" r="3"/><circle cx="17" cy="9" r="2"/><path d="M3 21v-2a5 5 0 0110 0v2M14 21v-1.5a3.5 3.5 0 017 0V21"/>',
  enfant: '<circle cx="12" cy="6" r="3"/><path d="M8 21l1-8h6l1 8M6 13l6-2 6 2"/>',
  valise: '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4h6v3M9 11v5M15 11v5"/>',
  heure: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
};

const e = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

export async function chargerLangues(racine = '.') {
  const l = [];
  for (const code of LANGUES) l.push((await import(pathToFileURL(path.resolve(racine, 'langues', `${code}.mjs`)))).default);
  return l;
}
export const chemin = (L, page) => `/${L.dossier}/${L.p[page].s ? L.p[page].s + '/' : ''}`;

/* Toutes les versions d'une page : français, anglais, espagnol, puis chaque langue. */
export function versions(langues, page) {
  return [['fr', EQUIVALENTS[page].fr, 'Français'], ['en', EQUIVALENTS[page].en, 'English'], ['es', EQUIVALENTS[page].es, 'Español'],
    ...langues.map((L) => [L.hreflang, chemin(L, page), L.nom])];
}
const alternates = (langues, page) => [...versions(langues, page), ['x-default', EQUIVALENTS[page].en]]
  .map(([code, href]) => `  <link rel="alternate" hreflang="${code}" href="${DOMAINE}${href}">`).join('\n');
const autresLangues = (langues, page, sauf) => versions(langues, page).filter(([c]) => c !== sauf)
  .map(([c, href, nom]) => `<a href="${href}" hreflang="${c}" lang="${c}">${nom}</a>`).join('\n        ');

export function rendrePage(langues, L, page, avis) {
  const c = L.c, p = L.p[page], src = `${L.dossier}-${page}`, url = DOMAINE + chemin(L, page);
  const nom = (x) => (LIEUX[L.dossier] || {})[x] || LIEU[x];
  const moteur = (q = '') => `/?lang=en&amp;src=${src}${q.replace(/&/g, '&amp;')}`;
  const reserver = (texte, q, classe = '') => `<a class="bouton${classe}" href="${moteur(q)}" data-mesure="reserver">${texte}</a>`;
  const aero = { cdg: '&aeroport=cdg&sens=depart', orly: '&aeroport=orly&sens=depart', beauvais: '&aeroport=beauvais&sens=depart',
    disneyland: '&aeroport=cdg&sens=depart&vers=disneyland', accueil: '' }[page];
  const boutons = page === 'accueil'
    ? [reserver(`${e(p.b)} <span class="fleche" aria-hidden="true">→</span>`, ''),
       reserver(`${nom('cdg')} → ${nom('paris')}`, '&aeroport=cdg&sens=depart', ' creux'), reserver(`${nom('orly')} → ${nom('paris')}`, '&aeroport=orly&sens=depart', ' creux')]
    : page === 'disneyland'
      ? [reserver(`${nom('cdg')} → ${nom('disneyland')}`, aero), reserver(`${nom('orly')} → ${nom('disneyland')}`, '&aeroport=orly&sens=depart&vers=disneyland', ' creux')]
      : [reserver(`${nom(page)} → ${nom('paris')}`, aero), reserver(`${nom('paris')} → ${nom(page)}`, `&aeroport=${page}&sens=arrivee`, ' creux')];
  const wa = `https://wa.me/33759312433?text=${encodeURIComponent(WA[page])}`;
  const contact = `<a class="bouton creux" href="tel:+33759312433">${TEL}<span>${e(c.appeler)}</span></a>
          <a class="bouton creux" href="${wa}" target="_blank" rel="noopener">${WHATSAPP}<span>WhatsApp</span></a>`;
  const carte = (icone, [h, t]) => `<article class="carte"><span class="pastille"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[icone]}</svg></span><h3>${e(h)}</h3><p>${e(t)}</p></article>`;
  const bouts = page === 'disneyland'
    ? [['CDG · ORY', `${c.terminal}`], ['Disneyland Paris', c.parc]]
    : page === 'accueil' ? [['CDG · ORY · BVA', c.terminal], [nom('paris'), c.adresse]]
      : [[p.c, page === 'cdg' ? '1 · 2A–2G · 3' : page === 'orly' ? 'Orly 1 · 2 · 3 · 4' : 'Beauvais-Tillé'], [nom('paris'), c.adresse]];
  const cartes = page === 'accueil'
    ? PAGES.slice(1).map((x) => `<a class="carte" href="${chemin(L, x)}"><span class="code">${{ cdg: 'CDG', orly: 'ORY', disneyland: 'DLP', beauvais: 'BVA' }[x]}</span><h3>${e(L.p[x].c)}</h3><p>${e(L.p[x].k)}</p><span class="suite" aria-hidden="true">→</span></a>`)
    : page === 'disneyland'
      ? [carte('famille', c.famille), carte('enfant', p.cartes[0]), carte('valise', p.cartes[1]), carte('hotel', p.cartes[2]), carte('vol', c.vol), carte('panneau', c.panneau)]
      : [...(p.term ? [carte('terminal', p.term)] : []), carte('vol', c.vol), carte('panneau', c.panneau), carte('hotel', c.hotel), carte('famille', c.famille), carte('heure', p.ret)];
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Service', '@id': url + '#service', name: p.h, serviceType: 'Private transfer with a chauffeur, by reservation', url,
      provider: { '@type': 'Organization', '@id': DOMAINE + '/#organisation', name: 'Elatransfer', url: DOMAINE + '/' },
      areaServed: ZONES[page].map(([t, n, iata]) => ({ '@type': t, name: n, ...(iata ? { iataCode: iata } : {}) })) },
    ...(page === 'accueil' ? [] : [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: L.p.accueil.h, item: DOMAINE + chemin(L, 'accueil') },
      { '@type': 'ListItem', position: 2, name: p.c, item: url }] }]),
  ].map((o) => `  <script type="application/ld+json">${json(o)}</script>`).join('\n');
  /* Figtree n'a ni cyrillique ni chinois : la police de l'appareil, entière,
     plutôt que deux polices mélangées dans un mot (landing.css). */
  const police = ['ru', 'zh'].includes(L.dossier) ? '' : `
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;700;800&display=swap" rel="stylesheet">`;
  const legal = ['cgv', 'privacy', 'mentions'].map((d, i) => `<a href="/?lang=en&amp;doc=${d}" hreflang="en">${e(c.legal[i])}</a>`);
  const menu = { code: L.dossier, nom: L.nom, accueil: chemin(L, 'accueil'),
    mots: { menu: c.menu[0], fermer: c.menu[1], reserver: c.reserver, transferts: c.traslados, questions: c.faq, appeler: c.appeler, mail: 'E-mail', langue: c.langues, legal: c.legal[2][0].toLocaleUpperCase(L.lang) + c.legal[2].slice(1) },
    pages: PAGES.slice(1).map((x) => [chemin(L, x), nom(x)]) };

  return `<!doctype html>
<html lang="${L.lang}" data-ela-page="${src}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>${e(p.t)}</title>
  <meta name="description" content="${e(p.d)}">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="${url}">
${alternates(langues, page)}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Elatransfer">
  <meta property="og:locale" content="${L.locale}">
  <meta property="og:title" content="${e(p.t)}">
  <meta property="og:description" content="${e(p.d)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${DOMAINE}/icon-512.png">
  <meta name="twitter:card" content="summary">
  <meta name="theme-color" content="#001f3b">
  <link rel="icon" href="/icone-ela-32.png" sizes="32x32">
  <link rel="apple-touch-icon" href="/icone-ela-180.png">${police}
  <link rel="stylesheet" href="/landing.css">
  <link rel="stylesheet" href="/menu-mobile.css">
${ld}
</head>
<body>
  <a class="saut" href="#contenu">${e(c.saut)}</a>
  <header class="tete">
    <a class="tete-logo" href="${chemin(L, 'accueil')}" aria-label="${e(c.logo)}"><img src="/brand-logo-negatif.webp" alt="Elatransfer" width="82" height="36"></a>
    <nav class="tete-nav" aria-label="${e(c.nav)}">
      <a class="tete-large" href="${chemin(L, 'accueil')}#transfers">${e(c.traslados)}</a>
      <a class="tete-large" href="#faq">${e(c.faq)}</a>
      <a class="tete-langue" href="${EQUIVALENTS[page].en}" hreflang="en" lang="en">English</a>
      <a class="tete-cta" href="${moteur(aero)}" data-mesure="reserver">${e(c.reserver)}</a>
    </nav>
  </header>
  <main id="contenu">
    <section class="hero hero-photo hero-longue hero-${page === 'disneyland' ? 'disney' : page}">
      <div class="hero-in">
      <div class="hero-texte">
        <p class="surtitre">${e(p.sur || (page === 'disneyland' ? 'Disneyland Paris · Marne-la-Vallée' : `${p.c} · ${CODES[page][0]}`))}</p>
        <h1>${e(p.h)}</h1>
        <p class="lead">${e(p.l)}</p>${avis ? `
        <p class="note-google"><a href="${e(avis)}" target="_blank" rel="noopener">${e(c.avis)}</a></p>` : ''}
        <div class="sens${page === 'accueil' ? ' trois' : ''}">
          ${boutons.join('\n          ')}
        </div>
        <div class="contact">
          ${contact}
        </div>
        <p class="notes">${e(c.notes)} · +33&nbsp;7&nbsp;59&nbsp;31&nbsp;24&nbsp;33</p>
      </div>
      <aside class="hero-carte" aria-label="${e(c.trajet)}">
        <div class="tr-point"><span class="codes">${(page === 'accueil' ? ['CDG'] : CODES[page].slice(0, 1)).map((x) => `<span class="code">${x}</span>`).join('')}</span><div><b>${e(bouts[0][0])}</b><span>${e(bouts[0][1])}</span></div></div>
        <div class="tr-ligne" aria-hidden="true"></div>
        <div class="tr-point"><span class="codes"><span class="code">${page === 'disneyland' ? 'DLP' : 'PAR'}</span></span><div><b>${e(bouts[1][0])}</b><span>${e(bouts[1][1])}</span></div></div>
        <ul>
          ${c.carte.map((x) => `<li>${e(x)}</li>`).join('\n          ')}
        </ul>
      </aside>
      </div>
    </section>
    <section class="bloc" aria-labelledby="t-inclus">
      <div class="inclus">
        <div class="inclus-tete"><h2 id="t-inclus">${e(c.inclus[0])}</h2><span>${e(c.inclus[1])}</span></div>
        <ul>
          ${c.inclus[2].map(([b, s]) => `<li><b>${e(b)}</b><span>${e(s)}</span></li>`).join('\n          ')}
        </ul>
      </div>
    </section>
    <section class="bloc" id="transfers" aria-labelledby="t-lieu">
      <h2 id="t-lieu">${e(p.h2)}</h2>
      <p class="intro">${e(p.i)}</p>
      <div class="grille">
        ${cartes.join('\n        ')}
      </div>
    </section>
${p.x.map(([h, t], i) => `    <section class="bloc" aria-labelledby="t-plus${i}">
      <h2 id="t-plus${i}">${e(h)}</h2>
      <p class="intro">${e(t)}</p>
    </section>`).join('\n')}
    <section class="bloc" id="how" aria-labelledby="t-how">
      <h2 id="t-how">${e(c.etapes[0])}</h2>
      <p class="intro">${e(c.etapes[1])}</p>
      <ol class="etapes">
        ${c.etapes[2].map(([h, t], i) => `<li><span class="num">${i + 1}</span><div><h3>${e(h)}</h3><p>${e(t)}</p></div></li>`).join('\n        ')}
      </ol>
    </section>
    <section class="bloc" aria-labelledby="t-vehicules">
      <h2 id="t-vehicules">${e(c.vehicules[0])}</h2>
      <p class="intro">${e(c.vehicules[1])}</p>
      <div class="grille">
        ${c.vehicules.slice(2).map(([h, t]) => `<article class="carte"><h3>${e(h)}</h3><p>${e(t)}</p></article>`).join('\n        ')}
      </div>
    </section>
    <section class="bloc" aria-labelledby="t-savoir">
      <h2 id="t-savoir">${e(c.savoir[0])}</h2>
      <div class="savoir">
        ${c.savoir[1].map(([h, t]) => `<div><h3>${e(h)}</h3><p>${e(t)}</p></div>`).join('\n        ')}
      </div>
    </section>
    <section class="bloc faq" id="faq" aria-labelledby="t-faq">
      <h2 id="t-faq">${e(c.faq)}</h2>
      ${c.questions.map(([q, r]) => `<details><summary>${e(q)}</summary><p>${e(r)}</p></details>`).join('\n      ')}
    </section>
    <section class="bloc" aria-labelledby="t-qui">
      <h2 id="t-qui">${e(c.qui[0])}</h2>
      <p class="intro">${e(c.qui[1])} ${legal.join(', ')}.</p>${p.avert ? `
      <p class="intro">${e(p.avert)}</p>` : ''}
      <nav class="liens" aria-label="${e(c.autres)}">
        ${PAGES.filter((x) => x !== page).map((x) => `<a href="${chemin(L, x)}">${e(L.p[x].c || L.p[x].h)}</a>`).join('\n        ')}
      </nav>
      <nav class="liens autres-langues" aria-label="${e(c.langues)}">
        ${autresLangues(langues, page, L.hreflang)}
      </nav>
    </section>
    <section class="final" aria-labelledby="t-final">
      <div class="final-in">
        <h2 id="t-final">${e(c.fin[0])}</h2>
        <p>${e(c.fin[1])}</p>
        <div class="sens">
          ${reserver(`${e(c.final)} <span class="fleche" aria-hidden="true">→</span>`, aero)}
        </div>
        <div class="contact">
          ${contact}
        </div>
      </div>
    </section>
  </main>
  <footer>
    <p>${e(c.pied)}</p>
    <a href="tel:+33759312433">+33 7 59 31 24 33</a>
    <a href="mailto:contact@elatransfer.com">contact@elatransfer.com</a><br>
    ${legal.join('\n    ')}
  </footer>
  <nav class="barre" aria-label="${e(c.reserver)}">
    <a class="bouton" href="${moteur(aero)}" data-mesure="reserver">${e(c.reserver)}</a>
    <a class="bouton creux" href="tel:+33759312433">${TEL}<span>${e(c.appeler)}</span></a>
    <a class="bouton creux" href="${wa}" target="_blank" rel="noopener">${WHATSAPP}<span>WhatsApp</span></a>
  </nav>
  <script type="application/json" id="mm-langue">${json(menu)}</script>
  <script src="/menu-mobile.js" defer></script>
  <script src="/mesure.js" defer></script>
</body>
</html>
`;
}

/* Le fichier construit d'une adresse (« /x » → « x.html »). */
const fichier = (href) => (href.endsWith('/') ? href + 'index.html' : href + '.html').replace(/^\//, '');

async function construire(site) {
  const langues = await chargerLangues();
  const lien = JSON.parse(fs.readFileSync('avis-google.json', 'utf8')).lien;
  const avis = /^https:\/\/www\.google\.com\/maps\//.test(lien) ? lien : '';
  const adresses = [];
  for (const L of langues) for (const page of PAGES) {
    const f = path.join(site, fichier(chemin(L, page)));
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, rendrePage(langues, L, page, avis));
    adresses.push(DOMAINE + chemin(L, page));
  }
  /* hreflang n'est valable que réciproque : les pages françaises, anglaises
     et espagnoles déclarent les nouvelles, au même endroit que leurs propres lignes. Un
     repère introuvable arrête la construction plutôt que de se taire. */
  for (const page of PAGES) for (const l of ['fr', 'en', 'es']) {
    const f = path.join(site, fichier(EQUIVALENTS[page][l]));
    let h = fs.readFileSync(f, 'utf8');
    const repere = h.match(/[ \t]*<link rel="alternate" hreflang="x-default"[^>]*>/);
    if (!repere) throw new Error(`${f} : balise hreflang x-default introuvable`);
    h = h.replace(repere[0], () => langues.map((L) => `  <link rel="alternate" hreflang="${L.hreflang}" href="${DOMAINE}${chemin(L, page)}">`).join('\n') + '\n' + repere[0]);
    if (l !== 'fr') {
      const titre = { en: ['Other transfers', 'Other languages'], es: ['Otros traslados', 'Otros idiomas'] }[l];
      const pied = new RegExp(`<nav class="liens" aria-label="${titre[0]}">[\\s\\S]*?</nav>`);
      if (!pied.test(h)) throw new Error(`${f} : liens « ${titre[0]} » introuvables`);
      h = h.replace(pied, (t) => `${t}\n      <nav class="liens autres-langues" aria-label="${titre[1]}">\n        ${autresLangues(langues, page, l)}\n      </nav>`);
    }
    fs.writeFileSync(f, h);
  }
  const plan = path.join(site, 'sitemap.xml');
  fs.writeFileSync(plan, fs.readFileSync(plan, 'utf8').replace('</urlset>',
    () => adresses.map((u) => `  <url><loc>${u}</loc><lastmod>${MODIFIE}</lastmod></url>\n`).join('') + '</urlset>'));
  console.log(`Langues : ${adresses.length} pages en ${langues.length} langues`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await construire(process.argv[2] || 'site');
