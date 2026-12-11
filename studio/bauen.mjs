#!/usr/bin/env node
const V = '1796350000';
// KMC Motors · Richtung A „Studio“: baut Startseite + Fahrzeugseiten aus cars.json und konfiguration.json.
//   node bauen.mjs <repo-ordner> <ausgabe-ordner>
import fs from 'node:fs';
import path from 'node:path';

const [repo, aus] = process.argv.slice(2);
const lies = (p) => JSON.parse(fs.readFileSync(path.join(repo, p), 'utf8'));
const cfg = lies('konfiguration.json');
const autos = JSON.parse(fs.readFileSync(process.argv[4] || path.join(repo, 'cars.json'), 'utf8')).cars;
const B = cfg.betrieb;
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const enc = encodeURIComponent;
const slug = (x) => String(x).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const strasseLang = B.strasse.replace(/str\.\s*/i, 'straße ');
const adresseQ = enc(`${B.strasse}, ${B.plz} ${B.ort}`);
const wa = (t) => `https://wa.me/${B.whatsappLink}?text=${enc(t)}`;
// WhatsApp-Nachrichten gehen direkt an den Inhaber: persönlich, mit Absätzen und ein paar Emojis
const NACHNAME = String(B.inhaber || '').trim().split(/\s+/).pop();
const HALLO = NACHNAME ? `Hallo Herr ${NACHNAME} 👋` : 'Hallo 👋';
const waText = (...zeilen) => wa([HALLO, '', ...zeilen].join('\n'));
const WA_FRAGE = waText('ich habe eine Frage: ');
const TAGNR = { Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6, Sunday: 0 };
const TAGE = { Monday: 'Mo', Tuesday: 'Di', Wednesday: 'Mi', Thursday: 'Do', Friday: 'Fr', Saturday: 'Sa', Sunday: 'So' };
const zeitText = (v, b) => `${v.replace(':00', '')}–${b.replace(':00', '')} Uhr`;
const oeffnung = cfg.betrieb.oeffnungszeiten.map((o) => {
  const t = o.tage.map((x) => TAGE[x]);
  const label = t.length > 2 ? `${({ Mo: 'Montag', Sa: 'Samstag' })[t[0]] || t[0]} bis ${({ Fr: 'Freitag' })[t.at(-1)] || t.at(-1)}` : ({ Sa: 'Samstag' })[t[0]] || t.join(', ');
  return { label, zeit: zeitText(o.von, o.bis) };
});
const ico = (d) => `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
const PFEIL = ico('M2 8h11M9 4l4 4-4 4');

const DOMAIN = String(cfg.domain || '').replace(/\/$/, '');
// Livegang-Schalter: seo.indexieren in konfiguration.json (tools/livegang.mjs setzt ihn zusammen mit der Domain)
const LIVE = !!(cfg.seo && cfg.seo.indexieren) && !!DOMAIN;
const ROBOTS = LIVE ? 'index, follow, max-image-preview:large' : 'noindex, nofollow';
const absolut = (p) => (/^https?:/.test(p) ? p : `${DOMAIN}/${String(p).replace(/^\//, '')}`);
const OG_BILD = cfg.seo?.bild || 'assets/og.png';
function rahmen({ basis, titel, beschreibung, body, robots = ROBOTS, pfad = '', kopfExtra = '', aktiv = '', bild = OG_BILD }) {
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(titel)}</title>
<meta name="description" content="${esc(beschreibung)}">
<meta name="robots" content="${robots}">
<meta name="theme-color" content="#0A0A0B">
<meta name="color-scheme" content="dark light">
<script>try{if(localStorage.getItem('kmc-modus')==='hell'){document.documentElement.dataset.modus='hell';document.querySelector('meta[name=theme-color]').content='#F3F1EC'}}catch(e){}</script>
${DOMAIN ? `<link rel="canonical" href="${DOMAIN}/${pfad}">` : ''}
<meta property="og:title" content="${esc(titel)}">
<meta property="og:description" content="${esc(beschreibung)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="de_DE">
<meta property="og:site_name" content="${esc(B.name)}">
${DOMAIN ? `<meta property="og:url" content="${DOMAIN}/${pfad}">\n<meta property="og:image" content="${esc(absolut(bild))}">\n<meta name="twitter:card" content="summary_large_image">` : ''}${kopfExtra}
<link rel="icon" href="${basis}assets/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${basis}assets/apple-touch-icon.png">
<link rel="preload" href="${basis}assets/fonts/hanken-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${basis}assets/studio/studio.css?v=${V}">
</head>
<body>
<div class="ambient" aria-hidden="true"><i></i><i></i><i></i></div>
<a class="skip" href="#inhalt">Zum Inhalt springen</a>
<div class="page">
${kopf(basis, aktiv)}
${body}
${fuss(basis)}
</div>
${leiste()}
${assistent(basis)}
<script src="${basis}assets/studio/studio.js?v=${V}" defer></script>
<script src="${basis}assets/studio/assistent.js?v=${V}" defer></script>
</body>
</html>
`;
}

function kopf(basis, aktiv = '') {
  const h = `${basis}index.html`;
  const ak = (x) => (aktiv === x ? ' aria-current="page"' : '');
  return `<header class="top">
<div class="wrap top__in">
<a class="top__logo" href="${basis || './'}"><img src="${basis}assets/logo/kmc-logo.svg" alt="KMC Motors Köln, zur Startseite" width="946" height="268"></a>
<nav class="top__nav" aria-label="Hauptnavigation"><a href="${basis}bestand/"${ak('bestand')}>Bestand</a><a href="${h}#leistungen">Leistungen</a><a href="${h}#ablauf">Ablauf</a><a href="${h}#kontakt">Kontakt</a></nav>
<div class="top__act"><button class="modus" type="button" data-modus-knopf aria-pressed="false" aria-label="Helles Design" title="Hell / Dunkel"><svg class="sonne" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg><svg class="mond" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.6A8.5 8.5 0 0 1 9.4 4a8.5 8.5 0 1 0 10.6 10.6z"/></svg></button><a class="top__bestand" href="${basis}bestand/"${ak('bestand')}>Bestand</a><a class="top__tel" href="tel:${B.telefonLink}">${esc(B.telefon)}</a><a class="btn" href="${WA_FRAGE}">Anfragen</a></div>
</div>
</header>`;
}

function fuss(basis) {
  return `<footer class="foot">
<div class="wrap foot__in">
<img src="${basis}assets/logo/kmc-logo.svg" alt="KMC Motors Köln" width="946" height="268">
<p>${esc(B.name)} · Inhaber ${esc(B.inhaber)} · ${esc(B.strasse)}, ${esc(B.plz)} ${esc(B.ort)}</p>
<nav class="foot__nav" aria-label="Rechtliches"><a href="${basis}impressum.html">Impressum</a><a href="${basis}datenschutz.html">Datenschutz</a><a href="${esc(B.mobilede)}">mobile.de</a></nav>
</div>
</footer>`;
}

// KI-Assistent: Knopf + Fenster. Inhalt und Logik in assets/studio/assistent.js, Wissen in assets/studio/wissen.json
function assistent(basis) {
  return `<button class="ki-start" type="button" data-ki-oeffnen aria-controls="ki" aria-expanded="false"><span class="ki-start__punkt" aria-hidden="true"></span><span class="ki-start__t">Fragen? <b>Kai hilft</b></span></button>
<section class="ki" id="ki" role="dialog" aria-modal="false" aria-labelledby="ki-titel" data-basis="${basis}" hidden>
<header class="ki__kopf"><span class="ki__marke" aria-hidden="true">K</span><div><h2 id="ki-titel">Kai</h2><p><i aria-hidden="true"></i>Digitaler Assistent · KMC Motors</p></div><button type="button" class="ki__zu" data-ki-zu aria-label="Kai schließen"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button></header>
<div class="ki__verlauf" data-ki-verlauf aria-live="polite"></div>
<form class="ki__eingabe" data-ki-form><label class="ki__unsichtbar" for="ki-frage">Ihre Frage</label><input id="ki-frage" name="frage" autocomplete="off" enterkeyhint="send" placeholder="z. B. SUV unter 30.000 €" maxlength="300"><button type="submit" aria-label="Senden"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h11M9 4l4 4-4 4"/></svg></button></form>
<p class="ki__fein">Kai ist ein digitaler Assistent und antwortet aus unseren Fahrzeugdaten, ohne Gewähr. Verbindlich ist die Auskunft im Autohaus.</p>
</section>`;
}

function leiste() {
  return `<nav class="dock" aria-label="Schnellkontakt"><a href="tel:${B.telefonLink}">Anrufen</a><a href="${WA_FRAGE}">WhatsApp</a></nav>`;
}

const istBeispiel = (a) => a.sample !== false;
// Eigene WebP-Fotos (von tools/bilder-holen.py über GitHub Actions). Fehlt ein Auto, nehmen wir die mobile.de-Größen.
const BILDER = (() => { try { return JSON.parse(fs.readFileSync(path.join(repo, 'assets/autos/bilder.json'), 'utf8')); } catch { return {}; } })();
const GROESSE = { karte: '(max-width:600px) 100vw, (max-width:980px) 50vw, 410px', gross: '(max-width:980px) 100vw, 720px', seite: '(max-width:980px) 100vw, 760px' };
function foto(a, basis, { sizes, eager = false, extra = '' }) {
  const b = BILDER[a.id];
  const alt = esc(`${a.model}, Foto aus dem Inserat`);
  const lade = eager ? ' loading="eager" fetchpriority="high"' : ' loading="lazy"';
  if (b) {
    const mitte = b.breiten.find((w) => w >= 800) || b.breiten.at(-1);
    const set = b.breiten.map((w) => `${basis}assets/autos/${a.id}-${w}.webp ${w}w`).join(', ');
    return `<img src="${basis}assets/autos/${a.id}-${mitte}.webp" srcset="${set}" sizes="${sizes}" width="${b.w}" height="${b.h}" alt="${alt}"${lade} decoding="async" data-foto${extra}>`;
  }
  const set = [a.imgS && `${a.imgS} 640w`, `${a.img} 1600w`].filter(Boolean).join(', ');
  return `<img src="${esc(a.imgS || a.img)}" srcset="${esc(set)}" sizes="${sizes}" width="1600" height="1200" alt="${alt}"${lade} decoding="async" data-foto${extra}>`;
}
// Unscharfes Mini-Vorschaubild und Grundfarbe, solange das Foto lädt
const vorschau = (a) => (BILDER[a.id] ? ` style="--lqip:url('${BILDER[a.id].lqip}');--farbe:${BILDER[a.id].farbe}"` : '');
const zahl = (x) => +String(x || '').replace(/[^\d]/g, '') || 0;
const ezWert = (a) => { const [m, y] = String(a.year).split('/'); return +y * 12 + +m; };
const datenAttr = (a, i) => ` data-body="${esc(a.body || '')}" data-fuel="${esc(kraftstoff(a))}" data-q="${esc(`${a.make} ${a.model} ${a.body || ''} ${a.fuel || ''}`.toLowerCase())}" data-p="${zahl(a.price)}" data-km="${zahl(a.km)}" data-ez="${ezWert(a)}" data-o="${i}"`;
// Kraftstoff für den Filter zusammenfassen: „Hybrid (Benzin/Elektro)“ → „Hybrid“
const kraftstoff = (a) => (/hybrid/i.test(a.fuel || '') ? 'Hybrid' : /elektro/i.test(a.fuel || '') ? 'Elektro' : a.fuel || '');
const bild = (basis, src) => `${basis}${src}`;
const waAuto = (a) => waText(`ich habe auf Ihrer Website den ${a.model}${istBeispiel(a) ? ' (Beispielfahrzeug)' : ''} gesehen und bin interessiert 🚗✨`, '', `💶 ${a.price}`, `🔗 ${DOMAIN}/fahrzeug/${slug(a.id)}/`, '', 'Ist er noch da? Wann könnte ich ihn mir anschauen? 🙂', '', 'Viele Grüße');
const ezJahr = (a) => a.year;
// Platz im Bestand: erstes Auto groß, zwei daneben halb, Rest in Dritteln
const platz = (i) => (i === 0 ? ' car--gross' : i < 3 ? ' car--halb' : '');
// Felder wie in der Zulassungsbescheinigung Teil I: (B) Erstzulassung, (P.2) Leistung, (P.3) Kraftstoff
const specListe = (a) => `<dl class="spec">${[['B', 'Erstzulassung', a.year], ['', 'Kilometerstand', a.km], ['P.2', 'Leistung', a.power], ['P.3', 'Kraftstoff', a.fuel], ['', 'Getriebe', a.gearbox]].filter(([, , v]) => v).map(([c, k, v]) => `<div><dt>${c ? `<i>${c}</i>` : ''}${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;

// alle = Bestandseite: alle Karten gleich groß, nichts eingeklappt
function karteOhneFoto(a, i = 0, basis = '', alle = false) {
  return `<article class="car${alle ? '' : platz(i)}"${datenAttr(a, i)}${!alle && i >= 3 ? ' hidden' : ''}>
<a class="car__img car__img--leer" href="${basis}fahrzeug/${slug(a.id)}/" tabindex="-1" aria-hidden="true"><img src="${basis}assets/logo/kmc-zeichen-kupfer.svg" alt="" width="946" height="182"><span>Neu eingetroffen · Fotos folgen</span></a>
<p class="car__tag">${esc(a.make)} · EZ ${esc(a.year)}</p>
<h3><a href="${basis}fahrzeug/${slug(a.id)}/">${esc(a.model)}</a></h3>
<p class="car__price">${esc(a.price)}</p>
${specListe(a)}
<div class="car__act"><a class="btn" href="${waAuto(a)}">Anfragen</a><a class="link" href="${basis}fahrzeug/${slug(a.id)}/"><span>Datenblatt</span>${PFEIL}</a></div>
</article>`;
}

function karte(a, i = 0, basis = '', alle = false) {
  const p = a.img ? { src: a.imgS, alt: `${a.model}, Foto aus dem Inserat` } : (a.media?.poster || a.media?.gallery?.[0] || null);
  if (!p) return karteOhneFoto(a, i, basis, alle);
  const gross = !alle && i === 0;
  return `<article class="car${alle ? '' : platz(i)}"${datenAttr(a, i)}${!alle && i >= 3 ? ' hidden' : ''}>
<a class="car__img${a.img ? ' car__img--foto' : ''}"${a.img ? vorschau(a) : ''} href="${basis}fahrzeug/${slug(a.id)}/" tabindex="-1" aria-hidden="true">${a.img ? foto(a, basis, { sizes: gross ? GROESSE.gross : GROESSE.karte, eager: alle ? i < 3 : i === 0 }) : `<img src="${bild(basis, p.src)}" alt="${esc(p.alt || a.model)}" loading="lazy">`}<span class="car__ez">EZ ${esc(a.year)}</span></a>
<p class="car__tag">${istBeispiel(a) ? 'Beispielfahrzeug' : esc(a.make)}</p>
<h3><a href="${basis}fahrzeug/${slug(a.id)}/">${esc(a.model)}</a></h3>
<p class="car__price" data-preis="${zahl(a.price)}">${esc(a.price)}</p>
${specListe(a)}
<div class="car__act"><a class="btn" href="${waAuto(a)}">Anfragen</a><a class="link" href="${basis}fahrzeug/${slug(a.id)}/"><span>Datenblatt</span>${PFEIL}</a></div>
</article>`;
}

// Ablauf als Linien-Grafik statt Fotos (Kundenwunsch: minimalistisch). pathLength=1 lässt jede Linie sich selbst zeichnen.
const Z = (d, k = 'l', v = 0) => `<path class="${k} zieh" pathLength="1" style="--d:${v}ms" d="${d}"/>`;
const TICKS = Array.from({ length: 24 }, (_, i) => { const w = (i / 24) * Math.PI * 2 - Math.PI / 2, c = Math.cos(w), sn = Math.sin(w); return `<line class="tick" style="--d:${400 + i * 45}ms" x1="${(480 + c * 68).toFixed(1)}" y1="${(200 + sn * 68).toFixed(1)}" x2="${(480 + c * 84).toFixed(1)}" y2="${(200 + sn * 84).toFixed(1)}"/>`; }).join('');
const SZENEN = [
  `${Z('M40 120H600')}${Z('M40 290H600', 'l', 80)}${Z('M170 40V360', 'l', 160)}${Z('M470 40V360', 'l', 240)}${Z('M40 205H600', 'g', 300)}<text x="48" y="194">Escherstraße</text><g class="pin"><path class="g" d="M400 205c0 0-26-29-26-47a26 26 0 0 1 52 0c0 18-26 47-26 47z"/><circle class="g" cx="400" cy="158" r="8"/></g><circle class="welle" cx="400" cy="205" r="6"/><text x="440" y="150" class="hell">129</text>`,
  `${Z('M40 96H600', 'l')}${Z('M120 380L306 96', 'l', 100)}${Z('M520 380L334 96', 'l', 200)}<path class="mitte" d="M320 380L320 100"/><text x="48" y="64">Kurzzeitkennzeichen · höchstens 5 Tage</text>`,
  `${Z('M60 60H340V340H60Z')}${Z('M92 112H300', 'l', 150)}${Z('M92 142H280', 'l', 220)}${Z('M92 172H300', 'l', 290)}${Z('M92 202H236', 'l', 360)}${Z('M92 306H300', 'l', 420)}${Z('M96 292c14-30 22-36 30-20s4 22 18 0 14-26 22-6 10 16 24 0 18-14 26 4 14 4 30-8', 'g', 600)}${TICKS}<text x="480" y="208" class="zahl" text-anchor="middle">24</text><text x="480" y="318" text-anchor="middle">Monate Garantie</text>`,
  `${Z('M200 148a52 52 0 1 0 0.1 0', 'g')}${Z('M200 184a16 16 0 1 0 0.1 0', 'l', 200)}${Z('M252 200H410V224H390V212H370V228H350V200', 'l', 350)}<path class="pfeil" d="M440 200H586"/>${Z('M574 188L588 200L574 212', 'g', 900)}<text x="48" y="330">Exportkennzeichen · 14 Tage bis 1 Jahr</text>`,
];
const SCHRITTE = [
  { k: 'Ansehen', d: `Besichtigung in der ${esc(strasseLang)}, Montag bis Samstag.`, bild: 'ablauf-1-besichtigung' },
  { k: 'Probefahren', d: 'Auf Wunsch mit Kurzzeitkennzeichen.', bild: 'ablauf-2-probefahrt' },
  { k: 'Unterschreiben', d: 'Auf Wunsch mit DEKRA-Siegel und Garantie bis 24 Monate.', bild: 'ablauf-3-vertrag' },
  { k: 'Mitnehmen', d: 'Fürs Ausland mit Exportkennzeichen, 14 Tage bis 1 Jahr.', bild: 'ablauf-4-uebergabe' },
];
const HELD_VIDEO = { src: 'assets/media/kmc-hero-loop.mp4', poster: 'assets/media/kmc-hero-poster.webp' };

function held() {
  const h = autos.find((a) => a.hero) || autos.find((a) => a.img);
  if (HELD_VIDEO && fs.existsSync(path.join(repo, HELD_VIDEO.src))) {
    const cap = h ? `<figcaption><span>Gerade im Bestand</span><a href="fahrzeug/${slug(h.id)}/"><b>${esc(h.model)}</b> · ${esc(h.price)}</a></figcaption>` : '';
    return `<figure class="stage stage--foto stage--video"><video src="${HELD_VIDEO.src}" poster="${HELD_VIDEO.poster}" autoplay muted loop playsinline preload="auto" aria-hidden="true" data-held-video></video>${cap}</figure>`;
  }
  if (!h) return `<figure class="stage"><img src="assets/bilder/hero-auto-2000.webp" alt="Dunkler Sportwagen von schräg vorn im Studiolicht (Demo-Modell)" width="2000" height="881" fetchpriority="high"><figcaption><span>Demo-Modell</span><span>Hier steht später das Foto aus dem Bestand</span></figcaption></figure>`;
  return `<figure class="stage stage--foto"><img src="${h.heroBild || h.img}" alt="${esc(h.model)}${h.heroBild ? ' im Studio' : ', Foto aus dem Inserat'}" fetchpriority="high"><figcaption><span>Gerade im Bestand</span><a href="fahrzeug/${slug(h.id)}/"><b>${esc(h.model)}</b> · ${esc(h.price)}</a></figcaption></figure>`;
}

function startseite() {
  const heldAuto = autos.find((a) => a.hero);
  const sortiert = [...autos.filter((a) => a.img || a.media?.poster || a.media?.gallery?.length), ...autos.filter((a) => !(a.img || a.media?.poster || a.media?.gallery?.length))];
  const erste = sortiert.slice(0, 3);
  const rest = sortiert.slice(3);
  const beispiele = autos.filter(istBeispiel).length;
  const preise = autos.map((a) => zahl(a.price)).filter(Boolean);
  const fmt = (n) => n.toLocaleString('de-DE') + ' €';
  const preisSpanne = preise.length ? `${fmt(Math.min(...preise))} bis ${fmt(Math.max(...preise))}` : '';
  const hinweis = beispiele ? `<p class="sec__note">${beispiele === autos.length ? 'Beispielfahrzeuge, abgebildet mit einem Demo-Modell. Hier erscheinen später die echten Fahrzeuge aus dem Bestand.' : 'Einige Fahrzeuge sind Beispiele.'}</p>` : `<p class="sec__note">Eine Auswahl aus unserem Bestand. Alle Fahrzeuge mit Suche und Filtern finden Sie in der Bestandsübersicht.</p>`;
  const body = `<main id="inhalt">
<section class="held" aria-labelledby="held-titel">
<video class="held__video" poster="${HELD_VIDEO.poster}" autoplay muted loop playsinline preload="auto" aria-hidden="true" data-held-video><source src="assets/media/kmc-hero-960.mp4" type="video/mp4" media="(max-width:700px)"><source src="assets/media/kmc-hero-1600.mp4" type="video/mp4"></video>
<div class="held__schatten" aria-hidden="true"></div>
<div class="wrap held__in">
<h1 id="held-titel" class="hero__h"><span class="zl"><b>Gebrauchtwagen in Köln.</b></span><span class="zl"><span class="metall">Garantie bis 24 Monate.</span></span></h1>
<div class="hero__row"><a class="btn btn--lg" href="#bestand">Bestand ansehen</a><p class="offen" data-offen hidden><i></i><span></span></p></div>
</div>
<div class="wrap held__leiste">${heldAuto ? `<a href="fahrzeug/${slug(heldAuto.id)}/"><span>Im Video</span> <b>${esc(heldAuto.model)}</b> · ${esc(heldAuto.price)}</a>` : ''}<a class="held__mehr" href="bestand/">${autos.length} Fahrzeuge im Bestand · ${esc(strasseLang)}, ${esc(B.ort)}</a></div>
</section>

<section class="pause" aria-label="Was Sie bei uns bekommen">
<img class="pause__bild" src="assets/media/detail-karosserie.webp" alt="" aria-hidden="true" loading="lazy" data-parallaxe>
<div class="wrap"><p class="claim" data-lesen>Auf Wunsch mit <b>DEKRA-Siegel</b> und Fahrzeugzustandsbericht. Beratung auf <b>Deutsch, Türkçe und English</b>, von Montag bis Samstag.</p></div>
</section>

<section id="bestand" class="sec" aria-labelledby="bestand-titel">
<div class="wrap">
<div class="sec__head"><h2 id="bestand-titel" class="h2">Im Bestand.</h2><a class="link" href="bestand/"><span>Alle ${autos.length} Fahrzeuge ansehen</span>${PFEIL}</a></div>
${hinweis}
<div class="filter">
<div class="filter__seg" role="group" aria-label="Nach Fahrzeugart filtern">${['Alle', ...new Set(sortiert.map((a) => a.body).filter(Boolean))].map((b) => `<button type="button" aria-pressed="${b === 'Alle'}" data-art="${esc(b)}">${esc(b)} <span>${b === 'Alle' ? autos.length : autos.filter((a) => a.body === b).length}</span></button>`).join('')}<i class="filter__strich" aria-hidden="true"></i></div>
<label class="filter__sort">Sortieren <select data-sort><option value="o">Empfehlung</option><option value="pa">Preis aufsteigend</option><option value="pd">Preis absteigend</option><option value="km">Kilometerstand</option><option value="ez">Neueste zuerst</option></select></label>
</div>
<div class="cars" id="fahrzeuge">
${sortiert.map((a, i) => karte(a, i)).join('\n')}
</div>
<p class="leer-hinweis" data-leer hidden>Gerade nichts in dieser Klasse. Oft kommt in wenigen Tagen etwas rein, rufen Sie gern an.</p>
${rest.length ? `<div class="mehr"><a class="btn btn--ghost btn--lg" href="bestand/" data-alle>Alle ${autos.length} Fahrzeuge ansehen</a></div>` : ''}
</div>
</section>

<section id="leistungen" class="sec sec--mist" aria-labelledby="leistungen-titel">
<div class="wrap">
<h2 id="leistungen-titel" class="h2">Alles an <i>einem Ort.</i></h2>
<ul class="svc" data-zeigen-kinder>
<li><p class="svc__t"><b>DEKRA-Siegel</b> auf Wunsch.</p><p class="svc__d">Unabhängige Prüfung von optischem und technischem Zustand, mit Fahrzeugzustandsbericht.</p></li>
<li><p class="svc__t"><b>Garantie</b> bis 24 Monate.</p><p class="svc__d">Für Gebrauchtwagen. Die Bedingungen nennen wir Ihnen vor dem Kauf.</p></li>
<li><p class="svc__t"><b>Gutachten</b> nach einem Unfall.</p><p class="svc__d">Schadenshöhe, Wertminderung, Restwert. Komplette Abwicklung mit der gegnerischen Versicherung.</p></li>
<li><p class="svc__t"><b>Kennzeichen</b> für Überführung und Export.</p><p class="svc__d">Kurzzeitkennzeichen höchstens 5 Tage. Exportkennzeichen 14 Tage bis 1 Jahr.</p></li>
<li><p class="svc__t"><b>TÜV und AU</b> für Ihr Auto.</p><p class="svc__d">Hauptuntersuchung und Abgasuntersuchung. Termin einfach anfragen.</p></li>
</ul>
</div>
</section>

<section id="ablauf" class="sec ablauf" aria-labelledby="ablauf-titel">
<div class="wrap">
<h2 id="ablauf-titel" class="h2">So läuft <i>der Kauf.</i></h2>
<div class="story">
<div class="story__buehne" aria-hidden="true">
${SZENEN.map((x, i) => `<svg class="szene${i ? '' : ' ist-an'}" viewBox="0 0 640 400" data-schritt-bild="${i}" focusable="false">${x}</svg>`).join('')}
<div class="story__fort"><i data-fort></i></div>
</div>
<ol class="story__liste">
${SCHRITTE.map((x, i) => `<li data-schritt="${i}"${i ? '' : ' class="ist-an"'}><span class="story__k">${x.k}</span><span class="story__d">${x.d}</span></li>`).join('\n')}
</ol>
</div>
</div>
</section>

<section id="kontakt" class="dark" aria-labelledby="kontakt-titel">
<div class="wrap dark__grid">
<div>
<h2 id="kontakt-titel" class="addr"><b>${esc(strasseLang)}</b>${esc(B.plz)} ${esc(B.ort)}</h2>
<table class="hours" data-zeiten="${esc(JSON.stringify(cfg.betrieb.oeffnungszeiten.map((o) => ({ d: o.tage.map((t) => TAGNR[t]), v: o.von, b: o.bis }))))}"><tbody>
${oeffnung.map((o, i) => `<tr data-tage="${cfg.betrieb.oeffnungszeiten[i].tage.map((t) => TAGNR[t]).join(',')}"><th scope="row">${esc(o.label)}</th><td>${esc(o.zeit)}</td></tr>`).join('\n')}
<tr data-tage="0"><th scope="row">Sonntag und feiertags</th><td>geschlossen</td></tr>
</tbody></table>
<ul class="direct">
<li><a href="tel:${B.telefonLink}"><span class="direct__k">Anrufen</span><span class="direct__v">${esc(B.telefon)}</span></a></li>
<li><a href="${WA_FRAGE}"><span class="direct__k">WhatsApp</span><span class="direct__v">${esc(B.whatsapp)}</span></a></li>
<li><a href="mailto:${esc(B.email)}"><span class="direct__k">E-Mail</span><span class="direct__v">${esc(B.email)}</span></a></li>
</ul>
</div>
<div class="map map--aus" data-karte="https://maps.google.com/maps?q=${adresseQ}&amp;z=17&amp;hl=de&amp;output=embed" data-karte-titel="Karte: Standort ${esc(B.name)}, ${esc(strasseLang)}">
<div class="map__body">
<svg class="map__pin" viewBox="0 0 44 44" aria-hidden="true"><path d="M22 40s13-12.6 13-23a13 13 0 0 0-26 0c0 10.4 13 23 13 23z"/><circle cx="22" cy="17" r="4.5"/></svg>
<p class="map__t">${esc(strasseLang)}<br>${esc(B.plz)} ${esc(B.ort)}</p>
<p>Die Karte kommt von Google. Sie wird erst geladen, wenn Sie hier klicken. Dabei gehen Daten an Google, mehr in der <a href="datenschutz.html">Datenschutzerklärung</a>.</p>
<div class="map__act"><button class="btn" type="button" data-karte-laden>Karte laden</button><a class="link" href="https://www.google.com/maps/dir/?api=1&amp;destination=${adresseQ}"><span>Route planen</span>${PFEIL}</a></div>
</div>
</div>
</div>
<div class="wrap">
<form class="ask" data-ask="${B.whatsappLink}" data-hallo="${esc(HALLO)}" aria-labelledby="anfrage-titel">
<div class="ask__intro"><h3 id="anfrage-titel" class="ask__h"><b>Anfrage.</b>Antwort meist am selben Tag.</h3><p>Sie füllen kurz aus, wir bekommen Ihre Nachricht per WhatsApp. Lieber telefonieren? <a href="tel:${B.telefonLink}">${esc(B.telefon)}</a></p></div>
<div class="ask__form">
<fieldset><legend>Worum geht es?</legend><div class="ask__pills">${['Besichtigung', 'Probefahrt', 'Gutachten', 'Kennzeichen', 'TÜV und AU'].map((t, i) => `<button type="button" aria-pressed="${!i}">${t}</button>`).join('')}</div></fieldset>
<div class="ask__row"><label>Fahrzeug<select name="auto"><option value="">Noch offen</option>${sortiert.map((a) => `<option value="${esc(a.model + ', ' + a.price)}">${esc(a.model)} · ${esc(a.price)}</option>`).join('')}</select></label><label>Wunschtermin<input name="termin" placeholder="z. B. Samstag, 11 Uhr" autocomplete="off"></label></div>
<div class="ask__row"><label>Ihr Name<input name="name" autocomplete="name"></label><label>Rückrufnummer (optional)<input name="tel" type="tel" autocomplete="tel"></label></div>
<button class="btn btn--lg" type="submit">Per WhatsApp senden</button>
<p class="ask__fine">Öffnet WhatsApp mit Ihrer fertigen Nachricht. Die Website speichert nichts.</p>
</div>
</form>
</div>
</section>
</main>`;
  return rahmen({
    basis: '',
    titel: `${B.name} · Gebrauchtwagen in der ${strasseLang}`,
    beschreibung: `${B.name}, ${B.strasse}: Gebrauchtwagen, DEKRA-Siegel auf Wunsch, Garantie bis zu 24 Monate, Kfz-Gutachten, Kennzeichen, TÜV und AU.`,
    body,
    kopfExtra: `\n<script type="application/ld+json">${JSON.stringify(haendlerDaten()).replace(/</g, '\\u003c')}</script>`,
  });
}

function haendlerDaten() {
  const tage = { Monday: 'Monday', Tuesday: 'Tuesday', Wednesday: 'Wednesday', Thursday: 'Thursday', Friday: 'Friday', Saturday: 'Saturday', Sunday: 'Sunday' };
  return {
    '@context': 'https://schema.org',
    '@type': 'AutoDealer',
    ...(DOMAIN ? { '@id': `${DOMAIN}/#haendler`, url: DOMAIN + '/', image: absolut(OG_BILD), logo: absolut('assets/apple-touch-icon.png') } : {}),
    name: B.name,
    alternateName: B.kurz || undefined,
    description: `Gebrauchtwagenhändler in Köln: Gebrauchtwagen mit Garantie bis 24 Monate, DEKRA-Siegel auf Wunsch, Kfz-Gutachten, Kurzzeit- und Exportkennzeichen, TÜV und AU.`,
    areaServed: { '@type': 'City', name: 'Köln' },
    priceRange: '€€',
    telephone: B.telefonLink,
    email: B.email,
    address: { '@type': 'PostalAddress', streetAddress: strasseLang, postalCode: B.plz, addressLocality: B.ort, addressCountry: B.land || 'DE' },
    openingHoursSpecification: cfg.betrieb.oeffnungszeiten.map((o) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: o.tage.map((t) => tage[t]), opens: o.von, closes: o.bis })),
    knowsLanguage: cfg.betrieb.sprachen || ['de'],
    sameAs: [B.mobilede].filter(Boolean),
  };
}

function autoDaten(a) {
  const b = BILDER[a.id];
  const [m, y] = String(a.year || '').split('/');
  const kw = +(String(a.power || '').match(/(\d+)\s*kW/) || [])[1] || 0;
  const url = `${DOMAIN}/fahrzeug/${slug(a.id)}/`;
  return {
    '@context': 'https://schema.org',
    '@type': 'Car',
    name: a.model,
    brand: { '@type': 'Brand', name: a.make },
    model: a.model.replace(new RegExp(`^${a.make}\\s*`), ''),
    url,
    ...(b ? { image: `${DOMAIN}/assets/autos/${a.id}-${b.breiten.includes(1200) ? 1200 : b.breiten.at(-1)}.webp` } : a.img ? { image: a.img } : {}),
    ...(y ? { dateVehicleFirstRegistered: `${y}-${m}`, vehicleModelDate: y } : {}),
    ...(zahl(a.km) ? { mileageFromOdometer: { '@type': 'QuantitativeValue', value: zahl(a.km), unitCode: 'KMT' } } : {}),
    ...(a.fuel ? { fuelType: a.fuel } : {}),
    ...(a.gearbox ? { vehicleTransmission: a.gearbox } : {}),
    ...(a.body ? { bodyType: a.body } : {}),
    ...(kw ? { vehicleEngine: { '@type': 'EngineSpecification', enginePower: { '@type': 'QuantitativeValue', value: kw, unitCode: 'KWT' } } } : {}),
    itemCondition: 'https://schema.org/UsedCondition',
    offers: {
      '@type': 'Offer', url, price: zahl(a.price), priceCurrency: 'EUR',
      availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/UsedCondition',
      seller: { '@type': 'AutoDealer', '@id': `${DOMAIN}/#haendler`, name: B.name },
    },
  };
}

function fahrzeugseite(a) {
  const basis = '../../';
  const g = a.img ? [{ src: a.img, alt: `${a.model}, Foto aus dem Inserat`, ext: true }] : (a.media?.gallery || []).length ? a.media.gallery : a.media?.poster ? [a.media.poster] : [{ src: 'assets/logo/kmc-zeichen-kupfer.svg', alt: 'Fotos folgen', leer: true }];
  const start = Math.max(0, g.findIndex((x) => x.start));
  const auf = (v) => (v == null || v === '' ? 'auf Anfrage' : v);
  const zeilen = [
    ['B', 'Erstzulassung', a.year],
    ['', 'Kilometerstand', a.km],
    ['P.2', 'Leistung', a.power],
    ['P.3', 'Kraftstoff', a.fuel],
    ...(a.gearbox ? [['', 'Getriebe', a.gearbox]] : []),
    ['', 'DEKRA-Siegel', a.dekra ? 'ja' : 'auf Wunsch'],
    ['', 'Garantie', a.warrantyMonths ? `${a.warrantyMonths} Monate` : 'bis 24 Monate möglich'],
    ['', 'MwSt.', a.vat ? a.vat : 'auf Anfrage'],
  ];
  const ausst = a.ausstattung ? a.ausstattung.map((t) => ({ label: t, text: '' })) : (a.hotspots || []).filter((h) => h.text);
  const body = `<main id="inhalt" class="dp">
<div class="wrap">
<p class="dp__back"><a class="link" href="${basis}bestand/">${ico('M14 8H3M7 4L3 8l4 4')}<span>Zurück zum Bestand</span></a></p>
<div class="dp__grid">
<div class="dp__media">
<figure class="dp__stage${a.img ? ' dp__stage--foto' : ''}${g[start].leer ? ' dp__stage--leer' : ''}"${a.img ? vorschau(a) : ''}>${a.img ? foto(a, basis, { sizes: GROESSE.seite, eager: true, extra: ' id="dp-bild"' }) : `<img id="dp-bild" src="${basis + g[start].src}" alt="${esc(g[start].alt || a.model)}" width="1400">`}</figure>
${g.length > 1 ? `<div class="dp__thumbs" role="list">${g.map((x, i) => `<button type="button" role="listitem" data-src="${basis}${x.src}" data-alt="${esc(x.alt || '')}"${i === start ? ' aria-current="true"' : ''}><img src="${basis}${x.thumb || x.src}" alt="" loading="lazy"><span>${esc(x.label || '')}</span></button>`).join('')}</div>` : ''}
${istBeispiel(a) ? '<p class="dp__demo">Beispielfahrzeug · abgebildet ist ein Demo-Modell, nicht das angebotene Auto.</p>' : ''}
</div>
<div class="dp__info">
<p class="car__tag">${esc(a.make)} · EZ ${esc(a.year)}</p>
<h1 class="dp__h">${esc(a.model)}</h1>
<p class="dp__price">${esc(a.price)}</p>
<div class="car__act"><a class="btn btn--lg" href="${waAuto(a)}">Per WhatsApp anfragen</a><a class="link" href="tel:${B.telefonLink}"><span>${esc(B.telefon)}</span></a></div>
<table class="sheet"><caption>Datenblatt</caption><tbody>
${zeilen.map(([c, k, v]) => `<tr><th scope="row"><span class="sheet__c">${c ? `(${c})` : ''}</span>${esc(k)}</th><td>${esc(auf(v))}</td></tr>`).join('\n')}
</tbody></table>
${ausst.length ? `<h2 class="dp__h2">Ausstattung</h2><ul class="dp__list">${ausst.map((h) => `<li><b>${esc(h.label)}</b>${h.text ? `<span>${esc(h.text)}</span>` : ''}</li>`).join('')}</ul>` : ''}
${a.url ? `<p style="margin:24px 0 0"><a class="link" href="${esc(a.url)}"><span>Alle Fotos und Details bei mobile.de</span>${PFEIL}</a></p>` : ''}
<p class="dp__fine">Angaben ohne Gewähr. Irrtümer und Zwischenverkauf vorbehalten. Besichtigung in der ${esc(strasseLang)}, ${esc(B.plz)} ${esc(B.ort)}.</p>
</div>
</div>
</div>
</main>`;
  return rahmen({
    basis,
    titel: `${a.model} gebraucht in Köln · ${a.price}${istBeispiel(a) ? ' · Beispielfahrzeug' : ''} | KMC Motors`,
    pfad: `fahrzeug/${slug(a.id)}/`,
    beschreibung: `${a.model}, Erstzulassung ${a.year}, ${[a.power, a.km, a.fuel, a.gearbox].filter(Boolean).join(', ')}, ${a.price}. Besichtigung und Probefahrt bei ${B.name}, ${strasseLang}, ${B.plz} ${B.ort}.`,
    body,
    ...(BILDER[a.id] ? { bild: `assets/autos/${a.id}-${BILDER[a.id].breiten.includes(1200) ? 1200 : BILDER[a.id].breiten.at(-1)}.webp` } : a.img ? { bild: a.img } : {}),
    kopfExtra: DOMAIN && !istBeispiel(a) ? `\n<script type="application/ld+json">${JSON.stringify(autoDaten(a)).replace(/</g, '\\u003c')}</script>` : '',
  });
}

// Eigene Bestandsseite: nur Autos, alle auf einmal, mit Suche, Filtern und Sortierung (Stand im Link, z. B. bestand/?art=SUV)
function bestandseite() {
  const basis = '../';
  const sortiert = [...autos.filter((a) => a.img || a.media?.poster || a.media?.gallery?.length), ...autos.filter((a) => !(a.img || a.media?.poster || a.media?.gallery?.length))];
  const preise = autos.map((a) => zahl(a.price)).filter(Boolean);
  const fmt = (n) => n.toLocaleString('de-DE') + ' €';
  const arten = [...new Set(sortiert.map((a) => a.body).filter(Boolean))];
  const stoffe = [...new Set(sortiert.map(kraftstoff).filter(Boolean))];
  // Preisgrenzen in runden Schritten, nur die, die wirklich etwas aussortieren
  const grenzen = [10000, 15000, 20000, 25000, 30000, 40000, 50000, 75000].filter((g) => preise.some((p) => p <= g) && preise.some((p) => p > g));
  const liste = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `Fahrzeugbestand ${B.name}`,
    numberOfItems: autos.length,
    itemListElement: sortiert.map((a, i) => ({ '@type': 'ListItem', position: i + 1, name: a.model, ...(DOMAIN ? { url: `${DOMAIN}/fahrzeug/${slug(a.id)}/` } : {}) })),
  };
  const body = `<main id="inhalt" class="bs" data-bestand>
<section class="bs__kopf" aria-labelledby="bs-titel">
<div class="wrap">
<p class="bs__ort">${esc(B.name)} · ${esc(strasseLang)}, ${esc(B.ort)}</p>
<h1 id="bs-titel" class="h2">Unser Bestand. <i>${autos.length} Fahrzeuge.</i></h1>
<dl class="bs__fakten">
<div><dt>Preise</dt><dd>${preise.length ? `${fmt(Math.min(...preise))} – ${fmt(Math.max(...preise))}` : 'auf Anfrage'}</dd></div>
<div><dt>Garantie</dt><dd>bis 24 Monate</dd></div>
<div><dt>DEKRA-Siegel</dt><dd>auf Wunsch</dd></div>
<div><dt>Beratung</dt><dd>Deutsch · Türkçe · English</dd></div>
</dl>
</div>
</section>

<section class="bs__liste" aria-label="Fahrzeuge">
<div class="wrap">
<form class="bs__werkzeug" role="search" aria-label="Fahrzeuge filtern" data-werkzeug>
<div class="filter__seg" role="group" aria-label="Nach Fahrzeugart filtern">${['Alle', ...arten].map((b) => `<button type="button" aria-pressed="${b === 'Alle'}" data-art="${esc(b)}">${esc(b)} <span>${b === 'Alle' ? autos.length : autos.filter((a) => a.body === b).length}</span></button>`).join('')}</div>
<div class="bs__felder">
<label class="bs__suche"><span>Suche</span><input type="search" name="q" placeholder="Marke oder Modell, z. B. Range Rover" autocomplete="off" enterkeyhint="search" data-feld="q"></label>
<label><span>Kraftstoff</span><select name="fuel" data-feld="fuel"><option value="">Alle</option>${stoffe.map((f) => `<option value="${esc(f)}">${esc(f)}</option>`).join('')}</select></label>
<label><span>Preis bis</span><select name="max" data-feld="max"><option value="">Egal</option>${grenzen.map((g) => `<option value="${g}">${fmt(g)}</option>`).join('')}</select></label>
<label><span>Sortieren</span><select name="sort" data-feld="sort"><option value="o">Empfehlung</option><option value="pa">Preis aufsteigend</option><option value="pd">Preis absteigend</option><option value="km">Kilometerstand</option><option value="ez">Neueste zuerst</option></select></label>
</div>
<div class="bs__status"><p aria-live="polite" data-treffer>${autos.length} Fahrzeuge</p><button type="reset" class="bs__reset" data-reset hidden>Filter zurücksetzen</button></div>
</form>
<div class="cars cars--alle">
${sortiert.map((a, i) => karte(a, i, basis, true)).join('\n')}
</div>
<div class="leer-hinweis" data-leer hidden><p>Dazu haben wir gerade kein Fahrzeug. Oft kommt in wenigen Tagen etwas Passendes rein.</p><button type="button" class="btn btn--ghost" data-reset>Alle Fahrzeuge zeigen</button></div>
</div>
</section>

<section class="bs__suchauftrag" aria-labelledby="sa-titel">
<div class="wrap bs__sa">
<div><h2 id="sa-titel" class="bs__sa-h">Nicht das Richtige dabei?</h2><p>Sagen Sie uns, was Sie suchen: Marke, Budget, Kilometer. Wir melden uns, sobald etwas Passendes reinkommt.</p></div>
<div class="bs__sa-act"><a class="btn btn--lg" href="${waText('ich suche gerade ein Auto 🔎', '', '🚗 Marke/Modell: ', '💶 Budget bis: ', '🛣️ Kilometer bis: ', '', 'Melden Sie sich gern, wenn etwas Passendes reinkommt 🙏')}">Suchauftrag per WhatsApp</a><a class="link" href="${esc(B.mobilede)}"><span>Alle Fotos bei mobile.de</span>${PFEIL}</a></div>
</div>
</section>
</main>`;
  return rahmen({
    basis,
    aktiv: 'bestand',
    pfad: 'bestand/',
    titel: `Gebrauchtwagen-Bestand · ${autos.length} Fahrzeuge | ${B.kurz || B.name} Köln`,
    beschreibung: `Alle ${autos.length} Gebrauchtwagen von ${B.name}${preise.length ? ` von ${fmt(Math.min(...preise))} bis ${fmt(Math.max(...preise))}` : ''}. Garantie bis 24 Monate, DEKRA-Siegel auf Wunsch. ${strasseLang}, ${B.plz} ${B.ort}.`,
    body,
    kopfExtra: `\n<script type="application/ld+json">${JSON.stringify(liste).replace(/</g, '\\u003c')}</script>`,
  });
}

// Landeseite für die NFC-Karte (kmcmotors.de/k): Bewertung, Kontakt speichern, WhatsApp, Bestand. Nicht für Suchmaschinen.
const BEWERTEN = cfg.bewertungLink || `https://www.google.com/maps/search/?api=1&query=${enc(`${B.name}, ${B.strasse}, ${B.plz} ${B.ort}`)}`;
function vkarte() {
  const [vor, ...nach] = String(B.inhaber || '').split(/\s+/);
  const z = (x) => String(x).replace(/[,;]/g, '\\$&');
  return ['BEGIN:VCARD', 'VERSION:3.0', `N:${z(nach.join(' '))};${z(vor)};;;`, `FN:${z(B.inhaber)}`, `ORG:${z(B.name)}`, 'TITLE:Inhaber',
    `TEL;TYPE=WORK,VOICE:${B.telefonLink}`, `TEL;TYPE=CELL:+${B.whatsappLink}`, `EMAIL;TYPE=WORK:${B.email}`,
    `ADR;TYPE=WORK:;;${z(strasseLang)};${z(B.ort)};;${B.plz};Deutschland`, ...(DOMAIN ? [`URL:${DOMAIN}/`] : []),
    `NOTE:Gebrauchtwagen · Garantie · DEKRA-Siegel · Kfz-Gutachten · Kennzeichen · TÜV und AU`, 'END:VCARD', ''].join('\r\n');
}
function kartenseite() {
  const basis = '../';
  const stern = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.6l2.6 5.5 6 .7-4.4 4.1 1.2 5.9L10 14.9l-5.4 2.9 1.2-5.9L1.4 7.8l6-.7z"/></svg>';
  const i = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const zeile = (href, icon, t, u, extra = '') => `<a class="k-z" href="${href}"${extra}><span class="k-z__i">${icon}</span><span><b>${t}</b><small>${u}</small></span>${i('M9 5l7 7-7 7')}</a>`;
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Danke · ${esc(B.name)}</title>
<meta name="description" content="Danke für Ihren Besuch bei ${esc(B.name)}. Bewertung, Kontakt und Service auf einen Blick.">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#0A0A0B">
<link rel="icon" href="${basis}assets/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${basis}assets/apple-touch-icon.png">
<link rel="preload" href="${basis}assets/fonts/hanken-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<style>
@font-face{font-family:"Hanken Grotesk";font-weight:100 900;font-display:swap;src:url(${basis}assets/fonts/hanken-grotesk.woff2) format("woff2")}
@font-face{font-family:"Instrument Serif";font-style:italic;font-display:swap;src:url(${basis}assets/fonts/instrument-serif-italic.woff2) format("woff2")}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;min-height:100svh;background:#0A0A0B;color:#F2F1EC;font:17px/1.5 "Hanken Grotesk",system-ui,-apple-system,sans-serif;-webkit-font-smoothing:antialiased;overflow-x:hidden}
.glow{position:fixed;inset:-20% -40% auto;height:70svh;background:radial-gradient(closest-side,rgba(200,164,107,.20),rgba(200,164,107,0));filter:blur(10px);pointer-events:none;animation:atem 14s ease-in-out infinite alternate}
@keyframes atem{to{transform:translate3d(8%,6%,0) scale(1.08);opacity:.7}}
@media (prefers-reduced-motion:reduce){.glow{animation:none}}
main{position:relative;max-width:460px;margin:0 auto;padding:max(28px,env(safe-area-inset-top)) 22px max(28px,env(safe-area-inset-bottom))}
.logo{display:block;width:160px;height:auto;margin:10px auto 44px}
h1{margin:0;font:400 italic clamp(52px,16vw,72px)/.95 "Instrument Serif",Georgia,serif;letter-spacing:-.01em;text-align:center}
h1 span{display:block;font-size:.5em;color:#C8A46B;letter-spacing:0;margin-bottom:8px}
.lead{margin:18px auto 30px;max-width:32ch;text-align:center;color:#A3A5AA}
.bew{display:flex;flex-direction:column;align-items:center;gap:10px;padding:22px 20px 20px;border:1px solid rgba(200,164,107,.32);background:linear-gradient(180deg,rgba(200,164,107,.10),rgba(200,164,107,.02));border-radius:20px;text-decoration:none;color:inherit;text-align:center;transition:transform .2s}
.bew:active{transform:scale(.98)}
.sterne{display:flex;gap:6px}.sterne svg{width:26px;height:26px;fill:#C8A46B}
.bew b{font-size:19px;font-weight:600}
.bew small{color:#A3A5AA;font-size:14px}
.bew .knopf{margin-top:6px;width:100%;min-height:54px;display:flex;align-items:center;justify-content:center;background:#C8A46B;color:#0A0A0B;font-weight:600;border-radius:14px}
.liste{margin:22px 0 0;display:grid;gap:10px}
.k-z{display:flex;align-items:center;gap:14px;padding:14px 16px;border:1px solid #2A2B2F;background:#131315;border-radius:16px;text-decoration:none;color:inherit}
.k-z:active{background:#18181b}
.k-z__i{flex:none;display:grid;place-items:center;width:42px;height:42px;border-radius:12px;background:rgba(200,164,107,.12)}
.k-z svg{width:22px;height:22px;fill:none;stroke:#C8A46B;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.k-z>svg{margin-left:auto;width:18px;height:18px;stroke:#5c5e63}
.k-z b{display:block;font-weight:600;font-size:16px}.k-z small{display:block;color:#A3A5AA;font-size:14px;line-height:1.35}
.service{margin:26px 0 0;padding:18px;border-radius:16px;background:#131315;border:1px solid #2A2B2F;font-size:15px;color:#A3A5AA}
.service b{color:#F2F1EC;font-weight:600}
footer{margin:34px 0 0;text-align:center;font-size:13px;color:#7d7f84;line-height:1.6}
footer a{color:#7d7f84}
</style>
</head>
<body>
<div class="glow" aria-hidden="true"></div>
<main>
<img class="logo" src="${basis}assets/logo/kmc-logo.svg" alt="${esc(B.name)}" width="946" height="268">
<h1><span>Danke &amp;</span>gute Fahrt.</h1>
<p class="lead">Schön, dass Sie bei uns waren. Hier finden Sie alles, was Sie nach dem Kauf brauchen.</p>
<a class="bew" href="${esc(BEWERTEN)}" rel="noopener">
<span class="sterne">${stern.repeat(5)}</span>
<b>Wie war es bei uns?</b>
<small>Ihre Google-Bewertung dauert eine Minute und hilft uns sehr.</small>
<span class="knopf">Jetzt auf Google bewerten</span>
</a>
<div class="liste">
${zeile(`${basis}kmc-motors.vcf`, i('M16 21v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 19.5V21M10 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6M22 11h-6'), 'Kontakt speichern', `${esc(B.inhaber)} direkt im Handy`, ' download')}
${zeile(waText('ich habe gerade bei Ihnen gekauft und hätte eine Frage: '), i('M20 11.5a8.4 8.4 0 0 1-12.3 7.4L3 20l1.2-4.5A8.4 8.4 0 1 1 20 11.5z'), 'WhatsApp schreiben', 'Fragen zum Auto, Termine, Service')}
${zeile(`tel:${B.telefonLink}`, i('M21 16.5v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 2.5 5.2 2 2 0 0 1 4.5 3h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.4 10.9a16 16 0 0 0 4.7 4.7l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z'), 'Anrufen', esc(B.telefon))}
${zeile(`${basis}bestand/`, i('M5 16l1.6-5.2A2 2 0 0 1 8.5 9.4h7a2 2 0 0 1 1.9 1.4L19 16M4 16h16v3H4zM7 19v1.5M17 19v1.5'), 'Unser Bestand', 'Für Familie und Freunde')}
</div>
<p class="service"><b>Auch nach dem Kauf für Sie da:</b> TÜV und AU, Kfz-Gutachten nach Unfall, Kurzzeit- und Exportkennzeichen. Einfach per WhatsApp einen Termin anfragen.</p>
<footer>${esc(B.name)} · ${esc(strasseLang)}, ${esc(B.plz)} ${esc(B.ort)}<br>${oeffnung.map((o) => `${o.label} ${o.zeit}`).join(' · ')}<br><a href="${basis}impressum.html">Impressum</a> · <a href="${basis}datenschutz.html">Datenschutz</a></footer>
</main>
</body>
</html>
`;
}

// Wissen für den Assistenten: nur, was auch auf der Seite steht
function wissen() {
  const sortiert = [...autos.filter((a) => a.img || a.media?.poster), ...autos.filter((a) => !(a.img || a.media?.poster))];
  return {
    stand: new Date().toISOString().slice(0, 10),
    assistent: { endpoint: cfg.assistent?.endpoint || '' },
    betrieb: { name: B.name, hallo: HALLO, strasse: strasseLang, plz: B.plz, ort: B.ort, telefon: B.telefon, telefonLink: B.telefonLink, whatsapp: B.whatsapp, whatsappLink: B.whatsappLink, email: B.email, mobilede: B.mobilede,
      route: `https://www.google.com/maps/dir/?api=1&destination=${adresseQ}`, sprachen: ['Deutsch', 'Türkçe', 'English'],
      zeiten: cfg.betrieb.oeffnungszeiten.map((o) => ({ d: o.tage.map((t) => TAGNR[t]), v: o.von, b: o.bis })), zeitenText: oeffnung.map((o) => `${o.label}: ${o.zeit}`).concat('Sonntag und feiertags geschlossen') },
    leistungen: {
      garantie: 'Garantie bis 24 Monate ist für unsere Gebrauchtwagen möglich. Die genauen Bedingungen sagen wir dir vor dem Kauf.',
      dekra: 'Auf Wunsch gibt es das DEKRA-Siegel: eine unabhängige Prüfung von Optik und Technik, mit Fahrzeugzustandsbericht.',
      gutachten: 'Kfz-Gutachten nach einem Unfall: Schadenshöhe, Wertminderung, Restwert. Komplette Abwicklung mit der gegnerischen Versicherung.',
      kennzeichen: 'Kennzeichen für Überführung und Export: Kurzzeitkennzeichen höchstens 5 Tage, Exportkennzeichen 14 Tage bis 1 Jahr.',
      tuev: 'TÜV und AU (Hauptuntersuchung und Abgasuntersuchung) machen wir auch für dein Auto. Frag einfach einen Termin an.',
      probefahrt: 'Probefahrt auf Wunsch mit Kurzzeitkennzeichen. Besichtigung Montag bis Samstag in der Escherstraße.',
    },
    autos: sortiert.map((a) => {
      const b = BILDER[a.id];
      return { id: a.id, make: a.make, model: a.model, preis: zahl(a.price), preisText: a.price, km: zahl(a.km), kmText: a.km, ez: a.year, ezWert: ezWert(a), jahr: +String(a.year).split('/').pop(),
        leistung: a.power || '', kraftstoff: kraftstoff(a), kraftstoffText: a.fuel || '', getriebe: a.gearbox || '', art: a.body || '', url: `fahrzeug/${slug(a.id)}/`,
        bild: b ? `assets/autos/${a.id}-${b.breiten[0]}.webp` : (a.imgS || ''), bildExtern: !b && !!a.imgS, ausstattung: (a.ausstattung || []).slice(0, 12), hero: !!a.hero };
    }),
  };
}

const schreib = (p, s) => { const z = path.join(aus, p); fs.mkdirSync(path.dirname(z), { recursive: true }); fs.writeFileSync(z, s); };
schreib('index.html', startseite());
schreib('bestand/index.html', bestandseite());
schreib('assets/studio/wissen.json', JSON.stringify(wissen()));
schreib('k/index.html', kartenseite());
schreib('kmc-motors.vcf', vkarte());
for (const a of autos) schreib(`fahrzeug/${slug(a.id)}/index.html`, fahrzeugseite(a));
const HEUTE = new Date().toISOString().slice(0, 10);
if (DOMAIN) schreib('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['', 'bestand/', ...autos.map((a) => `fahrzeug/${slug(a.id)}/`), 'impressum.html', 'datenschutz.html'].map((u) => `<url><loc>${DOMAIN}/${u}</loc><lastmod>${HEUTE}</lastmod></url>`).join('\n')}\n</urlset>\n`);
// robots.txt: Vorschau komplett gesperrt, live alles offen (auch für KI-Crawler) außer Werkzeugen und Entwürfen
schreib('robots.txt', LIVE
  ? `User-agent: *\nAllow: /\nDisallow: /editor/\nDisallow: /cockpit/\nDisallow: /entwuerfe/\nDisallow: /vorlagen/\n\nSitemap: ${DOMAIN}/sitemap.xml\n`
  : 'User-agent: *\nDisallow: /\n');
// llms.txt: kompakte Fassung für KI-Assistenten (ChatGPT, Perplexity, Claude, Gemini)
if (DOMAIN) {
  const eur = (n) => n.toLocaleString('de-DE') + ' €';
  const echte = autos.filter((a) => !istBeispiel(a));
  schreib('llms.txt', `# ${B.name}

> Gebrauchtwagenhändler in Köln (${strasseLang}, ${B.plz} ${B.ort}). Inhaber: ${B.inhaber}. Gebrauchtwagen mit Garantie bis 24 Monate, DEKRA-Siegel auf Wunsch, dazu Kfz-Gutachten nach Unfall, Kurzzeit- und Exportkennzeichen sowie TÜV und AU. Beratung auf Deutsch, Türkisch und Englisch.

## Kontakt
- Adresse: ${strasseLang}, ${B.plz} ${B.ort}
- Telefon: ${B.telefon}
- WhatsApp: ${B.whatsapp}
- E-Mail: ${B.email}
- Öffnungszeiten: ${oeffnung.map((o) => `${o.label} ${o.zeit}`).join(', ')}; Sonntag und feiertags geschlossen
- Probefahrt und Besichtigung nach Absprache, am schnellsten per WhatsApp

## Leistungen
- Gebrauchtwagen aller Klassen, vom Kleinwagen bis zur Oberklasse
- Garantie bis 24 Monate möglich
- DEKRA-Siegel auf Wunsch (unabhängige Prüfung mit Zustandsbericht)
- Kfz-Gutachten nach Unfall, Abwicklung mit der gegnerischen Versicherung
- Kurzzeitkennzeichen (bis 5 Tage) und Exportkennzeichen (14 Tage bis 1 Jahr)
- TÜV und AU (Hauptuntersuchung und Abgasuntersuchung)

## Aktueller Bestand (Stand ${HEUTE})
${echte.map((a) => `- [${a.model}](${DOMAIN}/fahrzeug/${slug(a.id)}/): ${eur(zahl(a.price))}, EZ ${a.year}, ${[a.km, a.power, a.fuel, a.gearbox].filter(Boolean).join(', ')}`).join('\n')}

## Seiten
- [Startseite](${DOMAIN}/)
- [Kompletter Bestand mit Filter](${DOMAIN}/bestand/)
- [Inserate bei mobile.de](${B.mobilede})
- [Impressum](${DOMAIN}/impressum.html)
`);
}
console.log(`gebaut: index.html + bestand/ + ${autos.length} Fahrzeugseiten`);
