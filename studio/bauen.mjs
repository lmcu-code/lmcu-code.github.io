#!/usr/bin/env node
const V = '1796000100';
// KMC Motors · baut Startseite + Fahrzeugseiten aus konfiguration.json und dem Bestand.
//   node studio/bauen.mjs <repo-ordner> <ausgabe-ordner> [bestand.json]
import fs from 'node:fs';
import path from 'node:path';

const [repo, aus] = process.argv.slice(2);
const cfg = JSON.parse(fs.readFileSync(path.join(repo, 'konfiguration.json'), 'utf8'));
const autos = JSON.parse(fs.readFileSync(process.argv[4] || path.join(repo, 'cars.json'), 'utf8')).cars;
const B = cfg.betrieb;
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const enc = encodeURIComponent;
const slug = (x) => String(x).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const strasseLang = B.strasse.replace(/str\.\s*/i, 'straße ');
const adresseQ = enc(`${B.strasse}, ${B.plz} ${B.ort}`);
const wa = (t) => `https://wa.me/${B.whatsappLink}?text=${enc(t)}`;
const WA_FRAGE = wa('Hallo KMC Motors, ich habe eine Frage.');
const LOGO = 'assets/logo/kmc-logo.svg';
const ZEICHEN = 'assets/logo/kmc-zeichen-kupfer.svg';

// Zahlen aus den Inseratsangaben
const zahl = (s) => +String(s || '').replace(/[^\d]/g, '') || 0;
const ps = (a) => +(String(a.power).match(/(\d+)\s*PS/) || [])[1] || 0;
const kw = (a) => +(String(a.power).match(/(\d+)\s*kW/) || [])[1] || 0;
const ez = (a) => { const [m, y] = String(a.year).split('/'); return +y * 12 + +m; };
const ohneMarke = (a) => a.model.replace(new RegExp('^' + a.make + '\\s*'), '');
const hatFoto = (a) => !!a.img;

const TAGNR = { Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6, Sunday: 0 };
const zeiten = [
  ...B.oeffnungszeiten.map((o) => {
    const d = o.tage.map((t) => TAGNR[t]);
    return { label: d.length > 2 ? 'Mo – Fr' : d[0] === 6 ? 'Samstag' : o.tage.join(', '), days: d, open: o.von, close: o.bis };
  }),
  { label: 'Sonntag', days: [0], open: '', close: '', note: 'und feiertags' },
];

const held = autos.find((a) => a.hero) || autos.find(hatFoto);
const reihenfolge = [...autos].sort((a, b) => (a === held ? -1 : b === held ? 1 : 0) || (hatFoto(b) - hatFoto(a)) || zahl(b.price) - zahl(a.price));

function rahmen({ basis, titel, beschreibung, body, start = false }) {
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(titel)}</title>
<meta name="description" content="${esc(beschreibung)}">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#0b0d0f">
<link rel="icon" href="${basis}assets/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${basis}assets/apple-touch-icon.png">
<link rel="preload" href="${basis}assets/fonts/michroma.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${basis}assets/fonts/hanken-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${basis}assets/studio/studio.css?v=${V}">
</head>
<body>
<script>document.documentElement.classList.add('js')</script>
<a class="skip" href="#inhalt">Zum Inhalt springen</a>
${kopf(basis, start)}
${body}
${fuss(basis)}
<nav class="dock" aria-label="Schnellkontakt"><a href="tel:${B.telefonLink}">Anrufen</a><a href="${WA_FRAGE}" target="_blank" rel="noopener">WhatsApp</a></nav>
${start ? `<script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js" defer></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js" defer></script>
<script src="https://cdn.jsdelivr.net/npm/lenis@1.3.29/dist/lenis.min.js" defer></script>
` : ''}<script src="${basis}assets/studio/studio.js?v=${V}" defer></script>
</body>
</html>
`;
}

function kopf(basis, start) {
  const h = start ? '' : `${basis}index.html`;
  return `<header class="top${start ? '' : ' fest'}" id="hd"><div class="w nav">
<a class="logo" href="${basis || './'}" aria-label="${esc(B.name)}, zur Startseite"><img src="${basis}${LOGO}" alt="KMC Motors" width="946" height="268"></a>
<nav class="links" aria-label="Hauptnavigation"><a href="${h}#bestand">Bestand</a><a href="${h}#leistungen">Leistungen</a><a href="${h}#ablauf">Ablauf</a><a href="${h}#kontakt">Kontakt</a></nav>
<div class="navr"><a class="tab" href="tel:${B.telefonLink}">${esc(B.telefon)}</a><a class="btn sm" href="${WA_FRAGE}" target="_blank" rel="noopener">Anfragen</a></div>
</div></header>`;
}

function fuss(basis) {
  return `<footer><div class="w">
<div class="wm" aria-hidden="true">KMC Motors.</div>
<div class="ft"><img src="${basis}${LOGO}" alt="KMC Motors" width="946" height="268"><nav aria-label="Rechtliches"><a href="${basis}impressum.html">Impressum</a><a href="${basis}datenschutz.html">Datenschutz</a><a href="${esc(B.mobilede)}" target="_blank" rel="noopener">mobile.de</a></nav></div>
<div class="made">${esc(B.name)} · Inhaber ${esc(B.inhaber)} · ${esc(strasseLang)}, ${esc(B.plz)} ${esc(B.ort)}</div>
</div></footer>`;
}

const waAuto = (a) => wa(`Hallo KMC Motors, ich interessiere mich für den ${a.model} für ${a.price} (Fahrzeug-ID ${a.id}). Wann kann ich ihn ansehen?`);

function karte(a, i) {
  const url = `fahrzeug/${slug(a.id)}/`;
  const foto = hatFoto(a)
    ? `<a class="ph" href="${url}" tabindex="-1" aria-hidden="true">${a === held ? '<span class="badge">Top-Auto</span>' : ''}<img src="${esc(a.imgS || a.img)}" alt="" loading="lazy" width="640" height="480"></a>`
    : `<a class="ph leer" href="${url}" tabindex="-1" aria-hidden="true"><img src="${ZEICHEN}" alt="" width="946" height="182"><span>Neu eingetroffen · Fotos folgen</span></a>`;
  const d = [['Kilometer', a.km], ['Leistung', a.power.replace(/\s*\(/, ' (')], ['Kraftstoff', a.fuel], ['Getriebe', a.gearbox || 'auf Anfrage']];
  return `<article class="car${i >= 3 ? ' hide' : ''}" data-k="${esc(a.id)}" data-body="${esc(a.body)}" data-p="${zahl(a.price)}" data-km="${zahl(a.km)}" data-ez="${ez(a)}" data-top="${a === held ? 0 : hatFoto(a) ? 1 : 2}">
${foto}
<div class="bd"><div class="mk">${esc(a.make)} · EZ ${esc(a.year)}</div><h3><a href="${url}">${esc(ohneMarke(a))}</a></h3><p class="pr tab">${esc(a.price.replace(' €', ''))}<span class="eu"> €</span></p>
<dl class="spec">${d.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
<div class="act"><a class="btn sm" href="${waAuto(a)}" target="_blank" rel="noopener">Anfragen</a><a class="tl" href="${url}"><span>Datenblatt</span></a></div></div>
</article>`;
}

function startseite() {
  const koerper = ['Alle', ...new Set(reihenfolge.map((a) => a.body))];
  const anzahl = (b) => (b === 'Alle' ? autos.length : autos.filter((a) => a.body === b).length);
  const stops = held ? [
    { k: 'Leistung', n: ps(held), u: 'PS', t: `${kw(held)} kW · ${held.fuel} · Allrad Q4` },
    { k: 'Gelaufen', n: zahl(held.km), u: 'km', t: `Erstzulassung ${held.year}` },
    { k: 'Preis', n: zahl(held.price), u: '€', t: 'Auf Wunsch mit DEKRA-Siegel und Garantie bis 24 Monate.', cta: true },
  ] : [];
  const shots = [
    { src: 'assets/media/levante-front.webp', alt: `${held?.model}, Front mit Tagfahrlicht` },
    { src: 'assets/media/levante-rad.webp', alt: 'Vorderrad mit roten Bremssätteln' },
    { src: 'assets/media/levante-heck.webp', alt: 'Heck auf der Küstenstraße' },
  ];
  const svc = [
    { t: 'DEKRA-Siegel', p: 'Auf Wunsch unabhängige Prüfung von optischem und technischem Zustand, mit Fahrzeugzustandsbericht.', big: true },
    { t: 'Garantie', p: 'Für Gebrauchtwagen. Die Bedingungen nennen wir Ihnen vor dem Kauf.', m: ['24', 'Monate'] },
    { t: 'Gutachten', p: 'Nach einem Unfall: Schadenshöhe, Wertminderung, Restwert. Komplette Abwicklung mit der gegnerischen Versicherung.' },
    { t: 'Kennzeichen', p: 'Kurzzeitkennzeichen für die Überführung, höchstens 5 Tage. Exportkennzeichen von 14 Tagen bis 1 Jahr.', m: ['5', 'Tage'] },
    { t: 'TÜV und AU', p: 'Hauptuntersuchung und Abgasuntersuchung für Ihr Auto. Termin einfach anfragen.' },
  ];
  const steps = [['Ansehen', `Besichtigung in der ${strasseLang}, zu den Öffnungszeiten`], ['Probefahren', 'Auf Wunsch mit Kurzzeitkennzeichen'], ['Unterschreiben', 'Kaufvertrag, auf Wunsch mit DEKRA-Siegel und Garantie'], ['Mitnehmen', 'Fürs Ausland mit Exportkennzeichen']];
  const satz = 'Jedes Auto können Sie **vor Ort ansehen** und **Probe fahren.** Auf Wunsch mit **DEKRA-Siegel** und **bis zu 24 Monate Garantie.** Beratung auf Deutsch, Türkçe und English.';
  let fett = false;
  const satzHtml = satz.split(/(\*\*)/).map((t) => { if (t === '**') { fett = !fett; return ''; } return t.split(/(\s+)/).map((w) => (/^\s*$/.test(w) ? w : `<span class="wd${fett ? ' b' : ''}">${esc(w)}</span>`)).join(''); }).join('');

  const body = `<div class="odo" id="odo" aria-hidden="true"><span>KM</span><b id="odoN" class="tab">000000</b><i id="odoBar"></i></div>
<main id="inhalt">
<section class="hero" id="hero" aria-labelledby="h1">
<div class="hv" id="hv"><video autoplay muted loop playsinline preload="auto" poster="assets/media/kmc-hero-poster.webp" aria-hidden="true" data-held-video><source src="assets/media/kmc-hero-loop.mp4" type="video/mp4"></video></div>
${held ? `<a class="cap lb" href="fahrzeug/${slug(held.id)}/"><span>Gerade im Bestand · <b>${esc(held.model)}</b> · ${esc(held.price)}</span></a>` : ''}
<div class="htx w">
<h1 id="h1"><span class="ln" style="--i:0"><span>Gebrauchtwagen</span></span><span class="ln" style="--i:1"><span>in Köln.</span></span></h1>
<div class="side">
<div class="status"><i id="dot"></i><span id="openTxt">Mo – Fr 10–18 Uhr · Sa 10–16 Uhr</span></div>
<p class="lede">Garantie bis 24 Monate, DEKRA-Siegel auf Wunsch. Ansehen, Probe fahren, unterschreiben und mitnehmen, alles in der ${esc(strasseLang)}.</p>
<div class="cta"><a class="btn" href="#bestand">Bestand ansehen</a><a class="tl" href="${wa('Hallo KMC Motors, ich möchte eine Probefahrt vereinbaren.')}" target="_blank" rel="noopener"><span>Probefahrt anfragen</span></a></div>
</div>
</div>
<div class="hint" aria-hidden="true">Scroll<i></i></div>
</section>

<section class="say" id="saySec" aria-label="Unser Versprechen">
<div class="pin"><canvas id="scrub" aria-hidden="true"></canvas><div class="shade"></div>
<div class="w"><span class="lb">Unser Versprechen</span><p id="say">${satzHtml}</p></div>
<div class="bar" aria-hidden="true"><i id="sayBar"></i></div></div>
</section>

<section class="sec" id="bestand" aria-labelledby="h2b"><div class="w">
<div class="head"><div><span class="lb">Bestand</span><h2 id="h2b">Im Bestand.</h2></div><a class="tl" href="${esc(B.mobilede)}" target="_blank" rel="noopener"><span>Ganzer Bestand bei mobile.de</span></a></div>
<p class="sub2">Eine Auswahl aus unserem Bestand. Alle Fahrzeuge können Sie bei uns ansehen und Probe fahren.</p>
<div class="tools">
<div class="seg" id="seg" role="group" aria-label="Nach Fahrzeugart filtern">${koerper.map((b) => `<button type="button" aria-pressed="${b === 'Alle'}" data-b="${esc(b)}">${esc(b)}<sup>${anzahl(b)}</sup></button>`).join('')}</div>
<label class="sortw" for="sort">Sortieren <select class="sort" id="sort"><option value="top" selected>Top-Autos zuerst</option><option value="pa">Preis aufsteigend</option><option value="pd">Preis absteigend</option><option value="km">Kilometerstand</option><option value="ez">Neueste zuerst</option></select></label>
</div>
<div class="grid" id="grid">
${reihenfolge.map(karte).join('\n')}
</div>
<div class="showall"><button class="btn ghost" id="moreBtn" type="button" aria-expanded="false" aria-controls="grid">Mehr anzeigen · ${autos.length - 3} weitere</button></div>
<p class="note2">Angaben ohne Gewähr, Zwischenverkauf vorbehalten. Fotos aus unseren Inseraten bei mobile.de.</p>
</div></section>

${held ? `<section class="det" id="detail" aria-labelledby="h2d">
<div class="pin">
<div class="shots" id="shots">${shots.map((s, i) => `<img src="${s.src}" alt="${esc(s.alt)}"${i ? ' loading="lazy"' : ''} class="${i ? '' : 'on'}" width="1600" height="900">`).join('')}</div>
<div class="vig"></div>
<div class="strip">${shots.map((s) => `<img src="${s.src}" alt="${esc(s.alt)}" loading="lazy" width="1600" height="900">`).join('')}</div>
<div class="dtx"><span class="lb">Top-Auto · ${esc(held.make)}</span><h2 id="h2d">${esc(ohneMarke(held).replace(/\s+\S+$/, ''))}.</h2>
<div class="stops" id="stops">${stops.map((s, i) => `<div class="stop${i ? '' : ' on'}"><div class="k">${s.k}</div><div class="n tab"><span data-n="${s.n}">${s.n.toLocaleString('de-DE')}</span><small${s.u === '€' ? ' class="eu"' : ''}>${s.u}</small></div><p>${esc(s.t)}</p>${s.cta ? `<div class="cta"><a class="btn sm" href="${waAuto(held)}" target="_blank" rel="noopener">Anfragen</a><a class="tl" href="fahrzeug/${slug(held.id)}/"><span>Datenblatt</span></a></div>` : ''}</div>`).join('')}</div></div>
<div class="dprog" id="dprog" aria-hidden="true">${stops.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>
<span class="tagl" id="tagl" aria-hidden="true">Front</span>
</div>
</section>` : ''}

<section class="sec" id="leistungen" aria-labelledby="h2l"><div class="w">
<span class="lb">Leistungen</span>
<h2 id="h2l">Alles an<br>einem Ort.</h2>
<div class="bento">${svc.map((s) => `<article class="tile${s.big ? ' big' : ''}">${s.big ? '<img class="bgi" src="assets/media/levante-front.webp" alt="" loading="lazy">' : ''}${s.m ? `<div class="m tab">${s.m[0]}<small>${s.m[1]}</small></div>` : ''}<h3>${esc(s.t)}.</h3><p>${esc(s.p)}</p></article>`).join('')}</div>
</div></section>

<section class="sec" id="ablauf" aria-labelledby="h2a" style="padding-top:0"><div class="w">
<span class="lb">Ablauf</span>
<h2 id="h2a">So läuft<br>der Kauf.</h2>
<ol class="steps" id="steps"><div class="track" aria-hidden="true"><i id="trk"></i></div>${steps.map((s) => `<li><b>${s[0]}.</b><span>${esc(s[1])}</span></li>`).join('')}</ol>
</div></section>

<section class="sec" id="kontakt" aria-labelledby="h2v" style="padding-top:0"><div class="w">
<div class="visit">
<div>
<span class="lb">Adresse</span>
<h2 id="h2v" class="addr">${esc(strasseLang)}.<span class="sub">${esc(B.plz)} ${esc(B.ort)}</span></h2>
<table class="hours" id="hours" aria-label="Öffnungszeiten" data-zeiten="${esc(JSON.stringify(zeiten))}"><tbody>
${zeiten.map((z) => `<tr data-days="${z.days.join(',')}"><th scope="row">${esc(z.label)}${z.note ? ` <span style="color:var(--dim)">${esc(z.note)}</span>` : ''}</th><td class="tab">${z.open ? `${z.open}–${z.close} Uhr` : 'geschlossen'}</td></tr>`).join('\n')}
</tbody></table>
<ul class="clinks">
<li><a href="tel:${B.telefonLink}"><b>Anrufen</b><span>${esc(B.telefon)}</span></a></li>
<li><a href="${WA_FRAGE}" target="_blank" rel="noopener"><b>WhatsApp</b><span>${esc(B.whatsapp)}</span></a></li>
<li><a href="mailto:${esc(B.email)}"><b>E-Mail</b><span>${esc(B.email)}</span></a></li>
</ul>
</div>
<div><div class="map"><iframe src="https://maps.google.com/maps?q=${adresseQ}&amp;z=16&amp;hl=de&amp;output=embed" title="Karte: ${esc(B.name)}, ${esc(strasseLang)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>
<a class="tl route" href="https://www.google.com/maps/dir/?api=1&amp;destination=${adresseQ}" target="_blank" rel="noopener"><span>Route planen</span></a></div>
</div>
<form class="ask" id="ask" aria-labelledby="h2f" data-wa="${B.whatsappLink}">
<div><span class="lb">Anfrage</span><h2 id="h2f">Kurz schreiben.<br>Schnell Antwort.</h2><p>Antwort meist am selben Tag. Oder direkt anrufen: <a class="tab" href="tel:${B.telefonLink}">${esc(B.telefon)}</a>.</p></div>
<div>
<fieldset><legend>Worum geht es?</legend><div class="pills" id="topics">${['Besichtigung', 'Probefahrt', 'Gutachten', 'Kennzeichen', 'TÜV und AU'].map((t, i) => `<button type="button" aria-pressed="${!i}">${t}</button>`).join('')}</div></fieldset>
<div class="f2"><div><label for="fCar">Fahrzeug</label><select id="fCar"><option value="">Noch offen</option>${reihenfolge.map((a) => `<option value="${esc(a.model + ' für ' + a.price)}"${a === held ? ' selected' : ''}>${esc(a.model)} · ${esc(a.price)}</option>`).join('')}</select></div><div><label for="fWhen">Wunschtermin</label><input id="fWhen" placeholder="z. B. Samstag, 11 Uhr" autocomplete="off"></div></div>
<div class="f2"><div><label for="fName">Ihr Name</label><input id="fName" autocomplete="name"></div><div><label for="fTel">Rückrufnummer (optional)</label><input id="fTel" type="tel" autocomplete="tel"></div></div>
<button class="btn" type="submit">Per WhatsApp senden</button>
<small>Öffnet WhatsApp mit Ihrer fertigen Nachricht. Die Website speichert nichts.</small>
</div>
</form>
</div></section>
</main>`;
  return rahmen({
    basis: '',
    start: true,
    titel: `${B.name} · Gebrauchtwagen in der ${strasseLang}`,
    beschreibung: `${B.name}, ${B.strasse}: Gebrauchtwagen, DEKRA-Siegel auf Wunsch, Garantie bis zu 24 Monate, Kfz-Gutachten, Kennzeichen, TÜV und AU.`,
    body,
  });
}

function fahrzeugseite(a) {
  const basis = '../../';
  const auf = (v) => (v == null || v === '' ? 'auf Anfrage' : v);
  const zeilen = [
    ['B', 'Erstzulassung', a.year], ['', 'Kilometerstand', a.km], ['P.2', 'Leistung', a.power], ['P.3', 'Kraftstoff', a.fuel],
    ['', 'Getriebe', a.gearbox], ['', 'Fahrzeugart', a.body], ['', 'DEKRA-Siegel', 'auf Wunsch'], ['', 'Garantie', 'bis 24 Monate möglich'], ['', 'MwSt.', a.vat],
  ];
  const bildHtml = hatFoto(a)
    ? `<figure class="dp__stage"><img src="${esc(a.img)}" alt="${esc(a.model)}, Foto aus dem Inserat" width="1600" height="1200"></figure>`
    : `<figure class="dp__stage leer"><img src="${basis}${ZEICHEN}" alt="" width="946" height="182"><span>Neu eingetroffen · Fotos folgen</span></figure>`;
  const body = `<main id="inhalt" class="dp"><div class="w">
<p class="dp__back"><a class="tl" href="${basis}index.html#bestand"><span>Zurück zum Bestand</span></a></p>
<div class="dp__grid">
<div>${bildHtml}</div>
<div class="dp__info">
<span class="lb">${esc(a.make)} · ${esc(a.body)}</span>
<h1>${esc(ohneMarke(a))}</h1>
<p class="dp__price tab">${esc(a.price.replace(' €', ''))}<span class="eu"> €</span></p>
<div class="dp__act"><a class="btn" href="${waAuto(a)}" target="_blank" rel="noopener">Per WhatsApp anfragen</a><a class="tl" href="tel:${B.telefonLink}"><span>${esc(B.telefon)}</span></a></div>
<table class="sheet"><caption>Datenblatt</caption><tbody>
${zeilen.map(([c, k, v]) => `<tr><th scope="row"><span class="c">${c ? `(${c})` : ''}</span>${esc(k)}</th><td>${esc(auf(v))}</td></tr>`).join('\n')}
</tbody></table>
${a.ausstattung?.length ? `<h2 class="dp__h2">Ausstattung</h2><ul class="chips">${a.ausstattung.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
${a.url ? `<p style="margin:30px 0 0"><a class="tl" href="${esc(a.url)}" target="_blank" rel="noopener"><span>Alle Fotos und Details bei mobile.de</span></a></p>` : ''}
<p class="dp__fine">Angaben ohne Gewähr. Irrtümer und Zwischenverkauf vorbehalten. Besichtigung in der ${esc(strasseLang)}, ${esc(B.plz)} ${esc(B.ort)}. Fahrzeug-ID ${esc(a.id)}.</p>
</div>
</div>
</div></main>`;
  return rahmen({
    basis,
    titel: `${a.model} · KMC Motors Köln`,
    beschreibung: `${a.model}, Erstzulassung ${a.year}, ${a.power}, ${a.km}, ${a.fuel}, ${a.price}. ${B.name}, ${B.strasse}.`,
    body,
  });
}

const schreib = (p, s) => { const z = path.join(aus, p); fs.mkdirSync(path.dirname(z), { recursive: true }); fs.writeFileSync(z, s); };
schreib('index.html', startseite());
for (const a of autos) schreib(`fahrzeug/${slug(a.id)}/index.html`, fahrzeugseite(a));
console.log(`gebaut: index.html + ${autos.length} Fahrzeugseiten`);
