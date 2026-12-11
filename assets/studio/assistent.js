// KMC Motors · Assistent
// Beantwortet Fragen zu Bestand, Öffnungszeiten, Anfahrt und Leistungen direkt im Browser aus wissen.json.
// Nichts verlässt den Browser. Ist in konfiguration.json ein assistent.endpoint gesetzt (z. B. der Worker
// aus tools/assistent-worker.js), gehen freie Fragen zusätzlich an ein Sprachmodell; fällt das aus, antwortet die lokale Logik.
(() => {
  const fenster = document.getElementById('ki');
  const startKnopf = document.querySelector('[data-ki-oeffnen]');
  if (!fenster || !startKnopf) return;
  const basis = fenster.dataset.basis || '';
  const verlauf = fenster.querySelector('[data-ki-verlauf]');
  const form = fenster.querySelector('[data-ki-form]');
  const feld = form.elements.frage;
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NAME = 'Ruby';
  let W = null; // Wissen
  let ladeW = null;
  let letzteAutos = []; // für „der erste“, „Probefahrt“ usw.
  const gespraech = []; // für das Sprachmodell

  const holeWissen = () => ladeW || (ladeW = fetch(`${basis}assets/studio/wissen.json`, { cache: 'no-cache' }).then((r) => r.json()).then((j) => (W = j)));

  /* ---------- Öffnen / Schließen ---------- */
  const offen = () => !fenster.hidden;
  function oeffnen(frage) {
    if (!offen()) {
      fenster.hidden = false;
      requestAnimationFrame(() => fenster.classList.add('ist-offen'));
      startKnopf.setAttribute('aria-expanded', 'true');
      document.documentElement.classList.add('ki-auf');
      if (!verlauf.childElementCount) begruessen();
    }
    if (frage) frageStellen(frage);
    else if (matchMedia('(min-width: 601px)').matches) setTimeout(() => feld.focus(), 60);
  }
  function schliessen() {
    fenster.classList.remove('ist-offen');
    startKnopf.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('ki-auf');
    setTimeout(() => { fenster.hidden = true; }, ruhig ? 0 : 280);
    startKnopf.focus({ preventScroll: true });
  }
  startKnopf.addEventListener('click', () => (offen() ? schliessen() : oeffnen()));
  fenster.querySelector('[data-ki-zu]').addEventListener('click', schliessen);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && offen()) schliessen(); });
  document.querySelectorAll('[data-ki-frage]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); oeffnen(el.dataset.kiFrage); }));
  startKnopf.addEventListener('pointerenter', holeWissen, { once: true });

  /* ---------- Bausteine fürs Fenster ---------- */
  const el = (tag, klasse, text) => { const x = document.createElement(tag); if (klasse) x.className = klasse; if (text != null) x.textContent = text; return x; };
  const nachUnten = () => verlauf.scrollTo({ top: verlauf.scrollHeight, behavior: ruhig ? 'auto' : 'smooth' });
  // Nachrichten persönlich an den Inhaber: „Hallo KMC Motors, ich …“ wird zu „Hallo Herr … 👋⏎⏎ich …“
  const persoenlich = (t) => t.replace(/^Hallo KMC Motors,\s*/, () => `${W.betrieb.hallo || 'Hallo 👋'}\n\n`);
  const wa = (t) => `https://wa.me/${W.betrieb.whatsappLink}?text=${encodeURIComponent(persoenlich(t))}`;
  const euro = (n) => n.toLocaleString('de-DE') + ' €';

  function nutzer(text) {
    const b = el('div', 'ki-msg ki-msg--du'); b.append(el('p', null, text)); verlauf.append(b); nachUnten();
  }
  // teile: Strings (Absätze), {liste:[...]}, {autos:[...]}, {links:[{t,href,haupt}]}, {chips:[...]}
  function bot(teile) {
    const b = el('div', 'ki-msg');
    for (const t of teile) {
      if (!t) continue;
      if (typeof t === 'string') b.append(el('p', null, t));
      else if (t.liste) { const ul = el('ul'); t.liste.forEach((x) => ul.append(el('li', null, x))); b.append(ul); }
      else if (t.autos) b.append(autoKarten(t.autos));
      else if (t.links) { const d = el('div', 'ki-links'); t.links.forEach((l) => { const a = el('a', l.haupt ? 'ki-link ki-link--haupt' : 'ki-link', l.t); a.href = l.href; if (/^https?:/.test(l.href)) { a.target = '_blank'; a.rel = 'noopener'; } d.append(a); }); b.append(d); }
      else if (t.chips) { const d = el('div', 'ki-chips'); t.chips.forEach((c) => { const k = el('button', 'ki-chip', c); k.type = 'button'; k.addEventListener('click', () => frageStellen(c)); d.append(k); }); b.append(d); }
    }
    verlauf.append(b); nachUnten();
  }
  function tippt() {
    const t = el('div', 'ki-msg ki-msg--tippt'); t.setAttribute('aria-label', `${NAME} schreibt`);
    t.append(el('i'), el('i'), el('i')); verlauf.append(t); nachUnten(); return t;
  }
  function autoKarten(liste) {
    const d = el('div', 'ki-autos');
    for (const a of liste) {
      const k = el('a', 'ki-auto'); k.href = basis + a.url;
      if (a.bild) { const img = el('img'); img.src = a.bildExtern ? a.bild : basis + a.bild; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.width = 96; img.height = 72; k.append(img); }
      else k.append(el('span', 'ki-auto__leer', 'Fotos folgen'));
      const t = el('span', 'ki-auto__t');
      t.append(el('b', null, a.model), el('span', 'ki-auto__p', a.preisText), el('span', 'ki-auto__d', [a.ez && `EZ ${a.ez}`, a.kmText, a.kraftstoff].filter(Boolean).join(' · ')));
      k.append(t); d.append(k);
    }
    return d;
  }

  /* ---------- Sprache verstehen ---------- */
  const norm = (s) => ' ' + s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/(\d)\.(\d{3})/g, '$1$2').replace(/[!?.,;:()"]/g, ' ').replace(/\s+/g, ' ') + ' ';
  const hat = (n, ...w) => w.some((x) => n.includes(x));
  // Zahl mit k/tsd/Punkten: „20k“, „20.000“, „20 tausend“, „20“ (bei Preisen unter 1000 → Tausend)
  const leseZahl = (z, einheit, alsPreis) => {
    let n = +String(z).replace(/\./g, '').replace(',', '.');
    if (/^(k|tsd|tausend)/.test(einheit || '')) n *= 1000;
    else if (alsPreis && n > 0 && n < 1000) n *= 1000;
    return Math.round(n);
  };
  const ARTEN = [['suv', 'SUV'], ['gelaende', 'SUV'], ['offroad', 'SUV'], ['kombi', 'Limousine & Kombi'], ['limousine', 'Limousine & Kombi'], ['kompakt', 'Kompakt'], ['kleinwagen', 'Kompakt'], ['stadtauto', 'Kompakt'], ['transporter', 'Transporter'], ['bus', 'Transporter'], ['kastenwagen', 'Transporter'], ['sprinter', 'Transporter']];
  const FREMD = ['tesla', 'bmw', 'vw', 'volkswagen', 'golf', 'porsche', 'toyota', 'ford', 'skoda', 'seat', 'cupra', 'renault', 'peugeot', 'citroen', 'fiat', 'kia', 'mazda', 'nissan', 'volvo', 'mini', 'smart', 'jeep', 'dacia', 'honda', 'lexus', 'jaguar', 'bentley', 'ferrari', 'lamborghini', 'polo', 'passat', 'tiguan', 'audi', 'opel', 'hyundai', 'maserati'];
  const NAMEN = { vw: 'VW', bmw: 'BMW', citroen: 'Citroën' };
  const STOFFE = [['diesel', 'Diesel'], ['benzin', 'Benzin'], ['benziner', 'Benzin'], ['hybrid', 'Hybrid'], ['elektro', 'Elektro'], ['e-auto', 'Elektro']];

  function sucheVerstehen(n) {
    const f = {};
    let m;
    if ((m = n.match(/(?:unter|bis|max(?:imal)?|hoechstens|weniger als|budget(?: von)?|<)\s*(\d[\d.,]*)\s*(k|tsd|tausend)?\s*(?:euro|eur|€)?(?!\s*(?:km|kilometer|tkm))/))) f.max = leseZahl(m[1], m[2], true);
    if ((m = n.match(/(?:ab|ueber|mehr als|mindestens)\s*(\d[\d.,]*)\s*(k|tsd|tausend)?\s*(?:euro|eur|€)(?!\s*km)/))) f.min = leseZahl(m[1], m[2], true);
    if ((m = n.match(/(?:unter|bis|max(?:imal)?|weniger als|hoechstens)\s*(\d[\d.,]*)\s*(k|tsd|tausend)?\s*(?:km|kilometer|tkm)/))) { f.maxKm = leseZahl(m[1], m[2], false); if (f.maxKm < 1000) f.maxKm *= 1000; }
    if ((m = n.match(/(?:ab|neuer als|nach|baujahr ab|ez ab|juenger als)\s*((?:19|20)\d\d)/))) f.abJahr = +m[1];
    for (const [w, a] of ARTEN) if (n.includes(w)) f.art = a;
    for (const [w, s] of STOFFE) if (n.includes(w)) f.stoff = s;
    if (hat(n, 'automatik', 'automatisch', 'dsg', 'dct')) f.automatik = true;
    if (hat(n, 'guenstig', 'billig', 'preiswert', 'guenstigste', 'billigste')) f.sort = 'pa';
    if (hat(n, 'teuerste', 'teuer', 'exklusiv', 'luxus')) f.sort = 'pd';
    if (hat(n, 'neueste', 'neuste', 'juengste', 'aktuellste')) f.sort = 'ez';
    if (hat(n, 'wenig km', 'wenigsten km', 'wenig kilometer', 'kaum gelaufen')) f.sort = 'km';
    // Marken und Modelle aus dem echten Bestand
    const marken = [...new Set(W.autos.map((a) => a.make.toLowerCase()))];
    for (const mk of marken) { const k = norm(mk).trim(); if (n.includes(k) || (k === 'mercedes-benz' && hat(n, 'mercedes', 'benz', ' mb '))) f.marke = mk; }
    if (hat(n, ' land rover', 'range rover', ' range ')) f.marke = 'land rover';
    // Marke, die wir gerade nicht haben
    if (!f.marke) { const fremd = FREMD.find((m) => new RegExp(` ${m}s? `).test(n)); if (fremd) f.fehltMarke = fremd; }
    // Modelle: exakter Name gewinnt sofort, sonst das Auto mit den meisten passenden Wörtern
    const genau = W.autos.filter((a) => n.trim() === norm(a.model).trim() || n.trim() === norm(a.model.replace(a.make + ' ', '')).trim());
    if (genau.length) f.modell = genau;
    else {
      const punkte = W.autos.map((a) => [a, modellWoerter(a).filter((w) => n.includes(' ' + w + ' ') || n.includes(' ' + w)).length]).filter(([, p]) => p > 0);
      const best = Math.max(0, ...punkte.map(([, p]) => p));
      f.modell = punkte.filter(([, p]) => p === best).map(([a]) => a);
    }
    return f;
  }
  // markante Wörter je Auto: „levante“, „velar“, „glc400d“, „glc“, „s350d“, „i30“, „adam“, „s6“ …
  function modellWoerter(a) {
    const roh = norm(a.model.replace(a.make, '')).trim().split(' ');
    const w = new Set();
    for (const x of roh) {
      if (x.length < 2 || /^(\d[\d.]*|d|tdi|cdi|amg|4matic|q4|dynamic|hse|r|jam|dct|night|bluetec|automatik|hybrid|sport|1)$/.test(x)) continue;
      w.add(x);
      const kurz = x.match(/^([a-z]+)\d/); if (kurz && kurz[1].length >= 2 && kurz[1] !== 'tdv') w.add(kurz[1]);
    }
    if (/range rover sport/i.test(a.model)) w.add('range rover sport');
    if (/velar/i.test(a.model)) w.add('velar');
    if (/s350/i.test(a.model)) w.add('s-klasse'), w.add('s klasse');
    return [...w];
  }
  const istSuche = (n, f) => f.max || f.min || f.maxKm || f.abJahr || f.art || f.stoff || f.automatik || f.sort || f.marke || f.modell.length
    || hat(n, ' auto', 'wagen', 'fahrzeug', 'bestand', 'angebot', 'habt ihr', 'haben sie', 'gibt es', 'zeig', 'suche', 'such ', 'empfehl', 'familie', 'erstes auto', 'anfaenger');

  function filtere(f) {
    let l = W.autos.filter((a) => (!f.art || a.art === f.art) && (!f.stoff || a.kraftstoff === f.stoff) && (!f.max || (a.preis && a.preis <= f.max)) && (!f.min || a.preis >= f.min)
      && (!f.maxKm || (a.km && a.km <= f.maxKm)) && (!f.abJahr || a.jahr >= f.abJahr) && (!f.marke || a.make.toLowerCase() === f.marke)
      && (!f.automatik || /automatik|dct|dsg|doppelkupplung/i.test(a.getriebe)));
    const cmp = { pa: (a, b) => a.preis - b.preis, pd: (a, b) => b.preis - a.preis, ez: (a, b) => b.ezWert - a.ezWert, km: (a, b) => a.km - b.km };
    if (f.sort) l = [...l].sort(cmp[f.sort]);
    return l;
  }
  // Link auf die Bestandsseite mit denselben Filtern
  function bestandLink(f) {
    const q = new URLSearchParams();
    if (f.art) q.set('art', f.art);
    if (f.stoff) q.set('fuel', f.stoff);
    if (f.max) { const g = [10000, 15000, 20000, 25000, 30000, 40000, 50000, 75000].find((x) => x >= f.max); if (g) q.set('max', g); }
    if (f.marke) q.set('q', f.marke);
    if (f.sort) q.set('sort', f.sort);
    return `${basis}bestand/${q.toString() ? '?' + q : ''}`;
  }
  const beschreibung = (f) => [f.art, f.stoff, f.marke && W.autos.find((a) => a.make.toLowerCase() === f.marke)?.make, f.automatik && 'mit Automatik', f.max && `bis ${euro(f.max)}`, f.min && `ab ${euro(f.min)}`, f.maxKm && `unter ${f.maxKm.toLocaleString('de-DE')} km`, f.abJahr && `ab Baujahr ${f.abJahr}`].filter(Boolean).join(', ');

  function jetztStatus() {
    const P = Object.fromEntries(new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((p) => [p.type, p.value]));
    const tag = { Mo: 1, Di: 2, Mi: 3, Do: 4, Fr: 5, Sa: 6, So: 0 }[P.weekday.replace('.', '')];
    const jetzt = P.hour.padStart(2, '0') + ':' + P.minute;
    const Z = W.betrieb.zeiten;
    const heute = Z.find((z) => z.d.includes(tag));
    const uhr = (t) => t.replace(':00', '') + ' Uhr';
    if (heute && jetzt >= heute.v && jetzt < heute.b) return `Gerade geöffnet, heute bis ${uhr(heute.b)}.`;
    if (heute && jetzt < heute.v) return `Gerade geschlossen, heute ab ${uhr(heute.v)} geöffnet.`;
    for (let i = 1; i < 8; i++) { const d = (tag + i) % 7, z = Z.find((x) => x.d.includes(d)); if (z) return `Gerade geschlossen, wieder ${i === 1 ? 'morgen' : ['am Sonntag', 'am Montag', 'am Dienstag', 'am Mittwoch', 'am Donnerstag', 'am Freitag', 'am Samstag'][d]} ab ${uhr(z.v)}.`; }
    return '';
  }

  const kontaktLinks = (text) => ({ links: [{ t: 'Per WhatsApp fragen', href: wa(text), haupt: true }, { t: `Anrufen: ${W.betrieb.telefon}`, href: `tel:${W.betrieb.telefonLink}` }] });
  const anfrageText = (a, was = 'Besichtigung') => [`Hallo KMC Motors, ${was === 'Probefahrt' ? `ich würde gern den ${a.model} Probe fahren 🚗💨` : `ich würde mir gern den ${a.model} bei Ihnen anschauen 👀`}`, '',
    `💶 ${a.preisText}`, `🔗 ${new URL(basis + a.url, location.href).href}`, '', 'Wann hätten Sie Zeit? 🙂', '', 'Viele Grüße'].join('\n');

  // Antwort aus der lokalen Logik
  function antworte(frage) {
    const n = norm(frage);
    const f = sucheVerstehen(n);
    const B = W.betrieb, L = W.leistungen;

    // Bezug auf vorherige Autos
    const nr = n.match(/\b(erste|ersten|zweite|zweiten|dritte|dritten|letzte|letzten)\b/);
    if (nr && letzteAutos.length) {
      const i = { erste: 0, ersten: 0, zweite: 1, zweiten: 1, dritte: 2, dritten: 2, letzte: letzteAutos.length - 1, letzten: letzteAutos.length - 1 }[nr[1]];
      if (letzteAutos[i]) f.modell = [letzteAutos[i]];
    }

    if (hat(n, ' hallo', ' hi ', ' hey', 'moin', 'servus', 'guten tag', 'guten morgen', 'guten abend', 'merhaba', 'selam', 'hello') && n.trim().split(' ').length <= 4 && !istSuche(n, f))
      return [`Hallo! Hier ist ${NAME}. Womit kann ich helfen?`, { chips: ['Welche SUVs habt ihr?', ...STARTCHIPS()] }];
    if (hat(n, 'danke', 'dankeschoen', 'super', 'top', 'perfekt', 'tesekkur', 'thanks') && n.trim().split(' ').length <= 4)
      return ['Gern! Wenn Sie ein Auto ansehen möchten, schreiben Sie uns einfach kurz.', kontaktLinks('Hallo KMC Motors, ich habe eine Frage: ')];

    // Support-Anliegen
    if (hat(n, 'rueckruf', 'zurueckruf', 'anrufen lassen', 'mich anrufen', 'mich bitte anrufen') || (hat(n, ' ruf', 'rufen') && hat(n, 'zurueck', 'mich an', ' mich '))) return formularStart('rueckruf', kunde.tel ? { tel: kunde.tel } : {});
    if (hat(n, 'problem mit meinem', 'problem mit dem auto', 'reklamation', 'reklamieren', 'kaputt', 'defekt', 'mangel', 'maengel', 'warnleuchte', 'leuchtet', 'garantiefall', 'geht nicht mehr', 'springt nicht', 'macht geraeusche', 'geraeusch', 'bei euch gekauft', 'bei ihnen gekauft')) return formularStart('problem');
    const sa = frage.match(/suchauftrag f(?:ü|ue)r (.+)/i); if (sa) return formularStart('suche', { was: sa[1].trim().replace(/^\p{Ll}/u, (c) => c.toUpperCase()) });
    if (hat(n, 'suchauftrag', 'benachrichtig', 'bescheid geben', 'melden wenn', 'meldet euch wenn')) return formularStart('suche');
    if (/^\s*noch eine frage\s*$/.test(n)) return ['Gern, fragen Sie einfach.', { chips: STARTCHIPS() }];
    if (hat(n, 'was kannst du', 'wer bist du', 'wie heisst du', 'hilfe', 'support', 'was machst du'))
      return [`Ich bin ${NAME}, die digitale Assistentin von ${W.betrieb.name}. Ich kann:`, { liste: ['Autos im Bestand finden und vergleichen', 'Probefahrt oder Besichtigung vorbereiten', 'Ihr Auto für Ankauf oder Inzahlungnahme aufnehmen', 'Probleme nach dem Kauf aufnehmen', 'Einen Rückruf von Herrn Kömürcü anfragen', 'Öffnungszeiten, Anfahrt, Garantie, DEKRA, Kennzeichen erklären'] }, 'Alles, was eine Entscheidung braucht, gebe ich fertig sortiert an Herrn Kömürcü weiter.', { chips: STARTCHIPS() }];

    // Probefahrt / Termin
    if (hat(n, 'probefahrt', 'probe fahren', 'probefahren', 'besichtig', 'anschauen', 'ansehen', 'termin', 'vorbeikommen', 'reservier')) {
      const a = f.modell[0] || (letzteAutos.length === 1 && letzteAutos[0]) || null;
      return terminStart(a, hat(n, 'probe') ? 'Probefahrt' : 'Besichtigung');
    }

    // Ein bestimmtes Auto
    if (f.modell.length === 1 && !f.art && !f.max && !f.stoff) {
      const a = f.modell[0];
      letzteAutos = [a];
      const fakten = [a.ez && `Erstzulassung ${a.ez}`, a.kmText, a.leistung, a.kraftstoffText, a.getriebe].filter(Boolean);
      const teil = [`Der ${a.model} kostet ${a.preisText}.`, { liste: fakten }];
      if (hat(n, 'ausstattung', 'extras', 'features', 'hat er', 'hat der') && a.ausstattung.length) teil.push('Ausstattung, unter anderem:', { liste: a.ausstattung.slice(0, 8) });
      teil.push({ autos: [a] }, { links: [{ t: 'Datenblatt ansehen', href: basis + a.url, haupt: true }, { t: 'Per WhatsApp anfragen', href: wa(anfrageText(a)) }] }, { chips: ['Probefahrt vereinbaren', 'Gibt es Garantie?'] });
      return teil;
    }

    // Öffnungszeiten
    if (hat(n, 'offen', 'geoeffnet', 'oeffnungszeit', 'uhrzeit', 'wann habt', 'wann haben', 'heute auf', 'geschlossen', 'sonntag', 'samstag', 'feiertag', 'wann kann ich vorbei'))
      return [hat(n, 'sonntag', 'feiertag') ? 'Sonntags und an Feiertagen haben wir geschlossen.' : hat(n, 'samstag') ? 'Samstags haben wir von 10 bis 16 Uhr geöffnet.' : null,
        jetztStatus(), { liste: B.zeitenText }, { links: [{ t: 'Route planen', href: B.route }] }];

    // Anfahrt
    if (hat(n, ' wo ', 'adresse', 'anfahrt', 'route', 'finde ich', 'standort', 'parken', 'parkplatz', 'wie komme', 'bahn', ' kvb', 'navi'))
      return [`Sie finden uns in der ${B.strasse}, ${B.plz} ${B.ort}.`, { links: [{ t: 'Route planen', href: B.route, haupt: true }, { t: 'Zur Karte', href: `${basis}index.html#kontakt` }] }, jetztStatus()];

    // Kontakt
    if (hat(n, 'telefon', 'nummer', 'anrufen', 'whatsapp', 'e-mail', 'email', ' mail', 'kontakt', 'erreich', 'rueckruf'))
      return ['So erreichen Sie uns:', { liste: [`Telefon: ${B.telefon}`, `WhatsApp: ${B.whatsapp}`, `E-Mail: ${B.email}`] }, kontaktLinks('Hallo KMC Motors, ich habe eine Frage: ')];

    // Leistungen
    if (hat(n, 'garantie', 'gewaehrleistung')) return [L.garantie, kontaktLinks('Hallo KMC Motors, ich hätte eine Frage zur Garantie 🛡️\n\n')];
    if (hat(n, 'dekra', 'siegel', 'zustandsbericht', 'geprueft', 'pruefbericht')) return [L.dekra];
    if (hat(n, 'gutachten', 'unfall', 'schaden', 'versicherung', 'wertminderung', 'gutachter')) return [L.gutachten, kontaktLinks('Hallo KMC Motors, ich bräuchte ein Kfz-Gutachten 📋\n\nWas ist passiert: ')];
    if (hat(n, 'kennzeichen', 'kurzzeit', 'ueberfuehrung', 'export', 'zulassung', 'anmelden', 'ausland')) return [L.kennzeichen, kontaktLinks('Hallo KMC Motors, ich bräuchte ein Kennzeichen 🪪\n\nKurzzeit oder Export: ')];
    if (hat(n, 'tuev', ' hu ', ' au ', 'hauptuntersuchung', 'abgasuntersuchung', 'plakette')) return [L.tuev, kontaktLinks('Hallo KMC Motors, ich hätte gern einen Termin für TÜV und AU 🔧\n\n🚗 Auto: \n📅 Wunschtermin: ')];
    if (hat(n, 'tuerkisch', 'englisch', 'english', 'turkce', 'sprache', 'sprechen sie', 'sprecht ihr')) return [`Wir beraten Sie auf ${B.sprachen.join(', ')}.`];
    if (hat(n, 'leistung', 'service', 'was bietet', 'was macht ihr', 'was koennt ihr'))
      return ['Neben dem Verkauf bieten wir:', { liste: ['Garantie bis 24 Monate', 'DEKRA-Siegel auf Wunsch', 'Kfz-Gutachten nach Unfall', 'Kurzzeit- und Exportkennzeichen', 'TÜV und AU'] }, { chips: ['Gibt es Garantie?', 'Gutachten nach Unfall', 'Exportkennzeichen'] }];

    // Was ich nicht sicher weiß: ehrlich weitergeben
    if (hat(n, 'finanzier', 'raten', 'kredit', 'leasing', 'monatlich', 'ratenkauf'))
      return ['Zu Finanzierung und Raten kann ich Ihnen nichts Verbindliches sagen, das klärt Herr Kömürcü persönlich. Am schnellsten per Rückruf:', { chips: ['Rückruf'] }, kontaktLinks(`Hallo KMC Motors, ich habe eine Frage zur Finanzierung${letzteAutos[0] ? ` für den ${letzteAutos[0].model}` : ''}.`)];
    if (hat(n, 'inzahlung', 'in zahlung', 'eintausch', 'ankauf', 'mein auto verkaufen', 'auto verkaufen', 'kauft ihr', 'kaufen sie auch', 'auto anbieten')) return formularStart('ankauf');
    if (hat(n, 'verhandel', 'rabatt', 'nachlass', 'letzter preis', 'preis runter', 'festpreis'))
      return ['Über den Preis spricht das Team gern persönlich mit Ihnen.', kontaktLinks(`Hallo KMC Motors, ich interessiere mich für ${letzteAutos[0] ? `den ${letzteAutos[0].model}` : 'eines Ihrer Autos'}.`)];

    // Gesuchte Marke gerade nicht da
    if (f.fehltMarke) {
      const m = NAMEN[f.fehltMarke] || f.fehltMarke[0].toUpperCase() + f.fehltMarke.slice(1);
      return [`Einen ${m} haben wir gerade nicht im Bestand. Der Bestand wechselt aber oft, wir melden uns gern, wenn einer reinkommt.`,
        { chips: [`Suchauftrag für ${m}`] }, { links: [{ t: 'Ganzen Bestand ansehen', href: `${basis}bestand/` }] }];
    }

    // Bestand
    if (istSuche(n, f)) {
      const liste = f.modell.length > 1 ? f.modell : filtere(f);
      const was = beschreibung(f);
      if (!liste.length) {
        const ohnePreis = f.max ? filtere({ ...f, max: 0, sort: 'pa' }) : [];
        return [`Dazu habe ich gerade nichts im Bestand${was ? ` (${was})` : ''}. Oft kommt in wenigen Tagen etwas Passendes rein.`,
          ohnePreis.length ? `Am nächsten dran ist der ${ohnePreis[0].model} für ${ohnePreis[0].preisText}.` : null,
          ohnePreis.length ? { autos: [ohnePreis[0]] } : null,
          { chips: ['Suchauftrag aufgeben'] }, { links: [{ t: 'Ganzen Bestand ansehen', href: `${basis}bestand/` }] }];
      }
      letzteAutos = liste.slice(0, 3);
      const kopf = was ? `${liste.length === 1 ? 'Passend dazu habe ich ein Auto' : `Passend dazu habe ich ${liste.length} Autos`} (${was}):` : `Wir haben gerade ${liste.length} Autos im Bestand. Eine Auswahl:`;
      return [kopf, { autos: letzteAutos },
        { links: [{ t: liste.length > 3 ? `Alle ${liste.length} ansehen` : 'Im Bestand ansehen', href: bestandLink(f), haupt: true }] },
        { chips: letzteAutos.length > 1 ? ['Probefahrt beim ersten', 'Was kostet der zweite?', 'Gibt es Garantie?'] : ['Probefahrt vereinbaren', 'Gibt es Garantie?'] }];
    }
    return null;
  }

  /* ---------- Optional: Sprachmodell über eigenen Endpunkt ---------- */
  async function frageModell(frage) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
    try {
      const r = await fetch(W.assistent.endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ frage, verlauf: gespraech.slice(-8) }), signal: ctl.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      if (!j.antwort) throw new Error('leer');
      const autos = (j.autos || []).map((id) => W.autos.find((a) => a.id === id)).filter(Boolean).slice(0, 3);
      if (autos.length) letzteAutos = autos;
      return [...String(j.antwort).split(/\n{2,}/).map((x) => x.trim()).filter(Boolean), autos.length ? { autos } : null];
    } finally { clearTimeout(t); }
  }


  /* ---------- Termin-Assistent: fragt alles ab, Kaan muss nur noch bestätigen ---------- */
  let termin = null; // { schritt, art, auto, tag, zeit, name, tausch }
  const kurz = (a) => a.model.replace(a.make + ' ', '');
  const TAGNAME = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const zwei = (n) => String(n).padStart(2, '0');
  // Datum/Uhrzeit in Köln
  function koelnJetzt() {
    const P = Object.fromEntries(new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((p) => [p.type, p.value]));
    return { j: +P.year, m: +P.month, t: +P.day, h: +P.hour, min: +P.minute };
  }
  const plusTage = (k, n) => { const d = new Date(Date.UTC(k.j, k.m - 1, k.t + n)); return { j: d.getUTCFullYear(), m: d.getUTCMonth() + 1, t: d.getUTCDate(), wt: d.getUTCDay() }; };
  const zeitenAm = (wt) => W.betrieb.zeiten.find((z) => z.d.includes(wt));
  // Freie Uhrzeiten eines Tages: ab Öffnung alle 2 Stunden, letzter Termin 1 Stunde vor Schluss
  function slots(tag) {
    const z = zeitenAm(tag.wt); if (!z) return [];
    const von = +z.v.split(':')[0], bis = +z.b.split(':')[0];
    const k = koelnJetzt(), heute = tag.j === k.j && tag.m === k.m && tag.t === k.t;
    const l = [];
    for (let h = von; h <= bis - 1; h += 2) l.push(h);
    if (!l.includes(bis - 1)) l.push(bis - 1);
    return l.filter((h) => !heute || h > k.h + 1).map((h) => `${zwei(h)}:00`);
  }
  // Die nächsten Öffnungstage mit freien Zeiten
  function tage() {
    const k = koelnJetzt(), l = [];
    for (let i = 0; i < 14 && l.length < 5; i++) {
      const d = plusTage(k, i);
      if (!zeitenAm(d.wt) || !slots(d).length) continue;
      d.label = i === 0 ? 'Heute' : i === 1 ? 'Morgen' : `${TAGNAME[d.wt].slice(0, 2)} ${zwei(d.t)}.${zwei(d.m)}.`;
      d.text = `${TAGNAME[d.wt]}, ${zwei(d.t)}.${zwei(d.m)}.`;
      l.push(d);
    }
    return l;
  }
  function leseTag(n, roh) {
    const l = tage();
    const treffer = l.find((d) => n.includes(norm(d.label).trim()));
    if (treffer) return treffer;
    if (n.includes('heute')) return l.find((d) => d.label === 'Heute') || 'zu';
    if (n.includes('morgen') && !n.includes('uebermorgen')) return l.find((d) => d.label === 'Morgen') || 'zu';
    const wt = TAGNAME.findIndex((x) => n.includes(norm(x).trim()));
    if (wt >= 0) { if (!zeitenAm(wt)) return 'zu'; const d = l.find((x) => x.wt === wt); if (d) return d; }
    const m = roh.match(/(\d{1,2})\.\s?(\d{1,2})\.?/);
    if (m) { const d = l.find((x) => x.t === +m[1] && x.m === +m[2]); return d || 'unbekannt'; }
    return null;
  }
  function leseZeit(n, tag, roh) {
    const m = roh.match(/(\d{1,2})(?:[:.](\d{2}))?\s*(?:uhr|h\b)?/);
    if (!m) { if (n.includes('vormittag') || n.includes('frueh')) return slots(tag)[0]; if (n.includes('nachmittag') || n.includes('spaet')) return slots(tag).at(-1); return null; }
    const h = +m[1], min = +(m[2] || 0), z = zeitenAm(tag.wt);
    if (h > 23 || min > 59) return null;
    const t = `${zwei(h)}:${zwei(min)}`, ende = `${zwei(+z.b.split(':')[0] - 1)}:${z.b.split(':')[1]}`;
    if (t < z.v) return 'frueh';
    if (t > ende) return 'spaet';
    const k = koelnJetzt();
    if (tag.j === k.j && tag.m === k.m && tag.t === k.t && h <= k.h) return 'vorbei';
    return t;
  }
  const tagFrage = () => [`An welchem Tag passt es Ihnen?`, { chips: tage().map((d) => d.label) }, 'Oder schreiben Sie einen Tag, z. B. „Samstag“.'];
  const zeitFrage = () => [`Und um wie viel Uhr? Am ${termin.tag.text} haben wir ${W.betrieb.zeitenText.find((x) => x.startsWith(termin.tag.wt === 6 ? 'Samstag' : 'Montag'))?.split(': ')[1] || ''} geöffnet.`, { chips: slots(termin.tag) }, 'Andere Uhrzeit? Einfach schreiben, z. B. „15:30“.'];

  function terminStart(auto, art) {
    termin = { art, auto: auto || null, schritt: auto ? 'tag' : 'auto' };
    if (auto) { letzteAutos = [auto]; const tf = tagFrage(); tf[1] = { chips: [...tf[1].chips, 'Anderes Auto'] }; return [`Gern, ich trage die ${art} für den ${auto.model} mit Ihnen zusammen. Dauert 30 Sekunden.`, { autos: [auto] }, ...tf]; }
    return [`Gern, ich stelle Ihnen kurz ein paar Fragen, dann ist die ${art} fertig angefragt. Welches Auto möchten Sie ${art === 'Probefahrt' ? 'fahren' : 'ansehen'}?`, { chips: W.autos.slice(0, 6).map(kurz) }, 'Oder schreiben Sie Marke oder Modell.'];
  }

  function terminSchritt(eingabe) {
    const n = norm(eingabe);
    if (hat(n, 'abbrechen', 'abbruch', 'stopp', ' stop ', 'doch nicht', 'vergiss')) { termin = null; return ['Kein Problem, ich habe abgebrochen. Was kann ich sonst für Sie tun?', { chips: ['Welche Autos habt ihr?', 'Öffnungszeiten'] }]; }
    const T = termin;
    if (T.schritt === 'auto') {
      const f = sucheVerstehen(n);
      const kandidaten = f.modell.length ? f.modell : filtere(f);
      if (kandidaten.length === 1 && (f.modell.length || f.marke || f.art)) { T.auto = kandidaten[0]; T.schritt = 'tag'; letzteAutos = [T.auto]; return [`Der ${T.auto.model}, sehr gute Wahl.`, { autos: [T.auto] }, ...tagFrage()]; }
      if (kandidaten.length > 1 && kandidaten.length < W.autos.length) return ['Welcher davon genau?', { chips: kandidaten.slice(0, 6).map(kurz) }];
      return ['Das Auto habe ich nicht gefunden. Welches meinen Sie?', { chips: W.autos.slice(0, 6).map(kurz) }];
    }
    // Anderes Auto gewünscht, während schon nach Tag oder Uhrzeit gefragt wird
    if ((T.schritt === 'tag' || T.schritt === 'zeit') && !leseTag(n, eingabe.toLowerCase())) {
      if (hat(n, 'anderes auto', 'anderes fahrzeug', 'anderen wagen')) { T.auto = null; T.schritt = 'auto'; return ['Klar. Welches Auto möchten Sie stattdessen?', { chips: W.autos.slice(0, 6).map(kurz) }]; }
      const f = sucheVerstehen(n);
      const k = f.modell.length ? f.modell : (f.marke || f.art ? filtere(f) : []);
      if (k.length === 1 && k[0] !== T.auto) { T.auto = k[0]; T.schritt = 'tag'; T.tag = null; letzteAutos = [T.auto]; return [`Alles klar, dann der ${T.auto.model}.`, { autos: [T.auto] }, ...tagFrage()]; }
      if (k.length > 1) { T.schritt = 'auto'; return ['Welcher davon genau?', { chips: k.slice(0, 6).map(kurz) }]; }
    }
    if (T.schritt === 'tag') {
      const d = leseTag(n, eingabe.toLowerCase());
      if (d === 'zu') return ['An dem Tag haben wir leider geschlossen. Hier die nächsten freien Tage:', { chips: tage().map((x) => x.label) }];
      if (!d || d === 'unbekannt') return ['Den Tag habe ich nicht ganz verstanden. Tippen Sie einfach einen an:', { chips: tage().map((x) => x.label) }];
      T.tag = d; T.schritt = 'zeit';
      return zeitFrage();
    }
    if (T.schritt === 'zeit') {
      const z = leseZeit(n, T.tag, eingabe.toLowerCase());
      const zz = zeitenAm(T.tag.wt), uhr = (x) => x.replace(':00', '') + ' Uhr';
      if (z === 'frueh') return [`So früh geht es leider nicht, wir öffnen um ${uhr(zz.v)}. Möglich ist zum Beispiel:`, { chips: slots(T.tag) }];
      if (z === 'spaet') return [`So spät geht es leider nicht: Wir schließen um ${uhr(zz.b)}, der letzte Termin ist um ${zwei(+zz.b.split(':')[0] - 1)}:${zz.b.split(':')[1]} Uhr. Möglich ist zum Beispiel:`, { chips: slots(T.tag) }];
      if (z === 'vorbei') return ['Die Uhrzeit ist heute leider schon vorbei. Wie wäre es mit:', { chips: slots(T.tag) }];
      if (!z) return ['Welche Uhrzeit passt Ihnen?', { chips: slots(T.tag) }];
      T.zeit = z;
      if (kunde.name) { T.name = kunde.name; T.schritt = 'tausch'; return [`${T.tag.text} um ${z} Uhr, notiert. Möchten Sie ein Auto in Zahlung geben?`, { chips: ['Nein', 'Ja'] }]; }
      T.schritt = 'name';
      return [`${T.tag.text} um ${z} Uhr, notiert. Wie ist Ihr Name?`];
    }
    if (T.schritt === 'name') {
      const name = eingabe.replace(/^(ich bin|ich heisse|ich heiße|mein name ist|name:?)\s+/i, '').trim().slice(0, 60);
      if (name.length < 2 || /\d/.test(name) || !/\p{L}{2}/u.test(name)) return ['Das sieht nicht nach einem Namen aus. Wie darf Herr Kömürcü Sie ansprechen?'];
      T.name = name.replace(/(^|\s)\p{Ll}/gu, (c) => c.toUpperCase()); kunde.name = T.name; T.schritt = 'tausch';
      return [`Danke, ${T.name}! Letzte Frage: Möchten Sie ein Auto in Zahlung geben?`, { chips: ['Nein', 'Ja'] }];
    }
    if (T.schritt === 'tausch') {
      if (/^\s*(nein|ne|nee|noe|no|hayir)\b/.test(n.trim())) { T.tausch = ''; return terminFertig(); }
      if (/^\s*(ja|jo|jep|yes|evet)\s*$/.test(n.trim())) { T.schritt = 'tauschAuto'; return ['Welches Auto? Marke, Modell, Baujahr und ungefähr die Kilometer reichen, z. B. „VW Golf, 2016, 120.000 km“.']; }
      T.tausch = eingabe.slice(0, 120); return terminFertig();
    }
    if (T.schritt === 'tauschAuto') { T.tausch = eingabe.slice(0, 120); return terminFertig(); }
    return null;
  }

  // Google-Kalender-Link für Kaan: ein Tipp, Termin steht drin
  function kalenderLink(T) {
    const [h, m] = T.zeit.split(':').map(Number);
    const start = `${T.tag.j}${zwei(T.tag.m)}${zwei(T.tag.t)}T${zwei(h)}${zwei(m)}00`;
    const ende = `${T.tag.j}${zwei(T.tag.m)}${zwei(T.tag.t)}T${zwei(h + 1)}${zwei(m)}00`;
    const q = new URLSearchParams({ action: 'TEMPLATE', text: `${T.art}: ${kurz(T.auto)} – ${T.name}`, dates: `${start}/${ende}`, ctz: 'Europe/Berlin',
      details: [`${T.art} mit ${T.name}`, `${T.auto.model}, ${T.auto.preisText}`, T.tausch ? `Inzahlungnahme: ${T.tausch}` : ''].filter(Boolean).join('\n'),
      location: `${W.betrieb.strasse}, ${W.betrieb.plz} ${W.betrieb.ort}` });
    return `https://calendar.google.com/calendar/render?${q}`;
  }
  function terminFertig() {
    const T = termin; termin = null;
    const wann = `${T.tag.text} um ${T.zeit} Uhr`;
    const nachricht = [`Hallo KMC Motors, ich würde gern ${T.art === 'Probefahrt' ? 'eine Probefahrt machen 🚗💨' : 'mir ein Auto bei Ihnen anschauen 👀'}`, '',
      `🚗 ${T.auto.model} (${T.auto.preisText})`, `📅 ${wann}`, `🙋 ${T.name}`, `🔁 In Zahlung geben: ${T.tausch || 'nein'}`, `🔗 ${new URL(basis + T.auto.url, location.href).href}`, '',
      'Passt Ihnen der Termin? 🙂', '', `📲 Termin mit einem Tipp in Ihren Kalender: ${kalenderLink(T)}`, '', `Viele Grüße`, T.name].join('\n');
    return ['Perfekt, alles beisammen:', { liste: [`${T.art}: ${T.auto.model}`, wann, `Name: ${T.name}`, `In Zahlung geben: ${T.tausch || 'nein'}`] },
      'Tippen Sie auf „Termin per WhatsApp senden“. Die Nachricht ist fertig, Herr Kömürcü muss den Termin nur noch bestätigen. Bitte bringen Sie Ihren Führerschein mit.',
      { links: [{ t: 'Termin per WhatsApp senden', href: wa(nachricht), haupt: true }] }, { chips: ['Etwas ändern'] }];
  }


  /* ---------- Support-Abläufe: Ruby fragt alles Nötige ab und gibt es sortiert an Herrn Kömürcü ---------- */
  const kunde = {}; // Name/Nummer werden für weitere Anliegen im selben Gespräch gemerkt
  let formular = null; // { typ, i, d }
  const pruefName = (x) => { const v = x.replace(/^(ich bin|ich heisse|ich heiße|mein name ist|name:?)\s+/i, '').trim().slice(0, 60); return v.length >= 2 && !/\d/.test(v) && /\p{L}{2}/u.test(v) && v.split(/\s+/).length <= 4 && !/\b(ich|will|möchte|moechte|auto|bitte|habt|kann|was|wie|wo|wann)\b/i.test(v) ? v.replace(/(^|\s)\p{Ll}/gu, (c) => c.toUpperCase()) : null; };
  const pruefTel = (x) => { const z = x.replace(/[^\d+]/g, ''); return z.replace(/\D/g, '').length >= 6 && z.replace(/\D/g, '').length <= 16 ? x.trim().slice(0, 30) : null; };
  const frei = (min = 2) => (x) => (x.trim().length >= min ? x.trim().slice(0, 200) : null);
  const FORMULARE = {
    rueckruf: {
      start: 'Gern, Herr Kömürcü ruft Sie zurück. Drei kurze Fragen, dann ist alles bei ihm.',
      schritte: [
        { k: 'thema', f: 'Worum geht es?', chips: ['Autokauf', 'Probefahrt', 'Auto verkaufen', 'Gutachten oder Kennzeichen', 'Etwas anderes'], p: frei() },
        { k: 'name', f: 'Wie ist Ihr Name?', p: pruefName, merken: true, nein: 'Das sieht nicht nach einem Namen aus. Wie darf Herr Kömürcü Sie ansprechen?' },
        { k: 'tel', f: 'Unter welcher Nummer erreicht er Sie?', p: pruefTel, merken: true, nein: 'Die Nummer sieht unvollständig aus. Bitte noch einmal, z. B. „0176 12345678“.' },
        { k: 'wann', f: 'Wann passt ein Anruf am besten?', chips: ['Vormittags', 'Mittags', 'Nachmittags', 'Egal'], p: frei() },
      ],
      kopf: 'ich hätte gern einen Rückruf 📞',
      zeilen: (d) => [`💬 Thema: ${d.thema}`, `📞 Nummer: ${d.tel}`, `🕐 Am besten: ${d.wann}`],
      fertig: 'Tippen Sie auf „Per WhatsApp senden“, dann meldet sich Herr Kömürcü bei Ihnen.',
    },
    problem: {
      start: 'Das tut mir leid. Ich nehme das kurz auf und gebe es direkt an Herrn Kömürcü weiter. Wenn eine rote Warnleuchte brennt oder Bremsen oder Lenkung sich komisch anfühlen: bitte erst einmal nicht weiterfahren.',
      schritte: [
        { k: 'auto', f: 'Um welches Auto geht es, und wann haben Sie es bei uns gekauft?', hinweis: 'z. B. „Hyundai i30, gekauft im Oktober“', p: frei(3) },
        { k: 'was', f: 'Was ist passiert? Beschreiben Sie es ruhig in eigenen Worten.', p: frei(5), nein: 'Erzählen Sie mir bitte ein bisschen mehr, was genau los ist.' },
        { k: 'seit', f: 'Seit wann ist das so?', chips: ['Seit heute', 'Seit ein paar Tagen', 'Schon länger'], p: frei() },
        { k: 'fahrbereit', f: 'Ist das Auto noch fahrbereit?', chips: ['Ja', 'Nein', 'Bin unsicher'], p: frei(1) },
        { k: 'name', f: 'Wie ist Ihr Name?', p: pruefName, merken: true, nein: 'Das sieht nicht nach einem Namen aus. Wie ist Ihr Name?' },
      ],
      kopf: 'ich habe ein Problem mit meinem Auto, das ich bei Ihnen gekauft habe 🔧',
      zeilen: (d) => [`🚗 Auto: ${d.auto}`, `⚠️ Problem: ${d.was}`, `🕐 Seit: ${d.seit}`, `🛣️ Fahrbereit: ${d.fahrbereit}`, '', 'Fotos oder ein kurzes Video schicke ich gleich mit 📸'],
      fertig: 'Tippen Sie auf „Per WhatsApp senden“ und hängen Sie, wenn möglich, ein Foto oder Video an. Herr Kömürcü meldet sich dann mit dem nächsten Schritt.',
    },
    ankauf: {
      start: 'Gern! Erzählen Sie mir kurz etwas über Ihr Auto, dann kann Herr Kömürcü es einschätzen.',
      schritte: [
        { k: 'auto', f: 'Welche Marke und welches Modell?', hinweis: 'z. B. „VW Golf 7 1.4 TSI“', p: frei(2) },
        { k: 'jahr', f: 'Aus welchem Jahr ist es?', p: (x) => { const m = x.match(/(19[89]\d|20[0-3]\d)/); return m ? m[1] : null; }, nein: 'Bitte das Baujahr als Zahl, z. B. „2016“.' },
        { k: 'km', f: 'Wie viele Kilometer hat es ungefähr?', p: (x) => { const m = x.replace(/\./g, '').match(/(\d+)\s*(k|tsd|tausend)?/i); if (!m) return null; let n = +m[1]; if (m[2] || n < 1000) n *= 1000; return n.toLocaleString('de-DE') + ' km'; }, nein: 'Bitte ungefähr die Kilometer, z. B. „120.000“.' },
        { k: 'zustand', f: 'Wie ist der Zustand?', chips: ['Sehr gut', 'Normale Gebrauchsspuren', 'Unfallschaden', 'Defekt'], p: frei() },
        { k: 'zweck', f: 'Möchten Sie es verkaufen oder beim Kauf eines Autos von uns in Zahlung geben?', chips: ['Verkaufen', 'In Zahlung geben', 'Noch offen'], p: frei() },
        { k: 'name', f: 'Wie ist Ihr Name?', p: pruefName, merken: true, nein: 'Das sieht nicht nach einem Namen aus. Wie ist Ihr Name?' },
      ],
      kopf: 'ich möchte Ihnen mein Auto anbieten 🚗',
      zeilen: (d) => [`🚗 Auto: ${d.auto}`, `📅 Baujahr: ${d.jahr}`, `🛣️ Kilometer: ${d.km}`, `✨ Zustand: ${d.zustand}`, `🔁 ${d.zweck}`, '', 'Fotos schicke ich gleich mit 📸'],
      fertig: 'Tippen Sie auf „Per WhatsApp senden“ und schicken Sie am besten 4–5 Fotos mit (vorne, hinten, Seite, Innenraum, Tacho). Ob und zu welchem Preis, sagt Ihnen Herr Kömürcü dann persönlich.',
    },
    suche: {
      start: 'Gern legen wir einen Suchauftrag an. Der Bestand wechselt oft, Herr Kömürcü meldet sich, sobald etwas Passendes reinkommt.',
      schritte: [
        { k: 'was', f: 'Was suchen Sie? Marke, Modell oder einfach die Art von Auto.', chips: ['SUV', 'Kombi', 'Kleinwagen', 'Transporter'], p: frei(2) },
        { k: 'budget', f: 'Bis zu welchem Preis?', chips: ['10.000 €', '15.000 €', '20.000 €', '30.000 €', '40.000 €+'], p: (x) => { const m = x.replace(/\./g, '').match(/(\d+)\s*(k|tsd|tausend)?/i); if (!m) return x.trim().length > 1 ? x.trim().slice(0, 40) : null; let n = +m[1]; if (m[2] || n < 1000) n *= 1000; return n.toLocaleString('de-DE') + ' €' + (/\+/.test(x) ? ' und mehr' : ''); } },
        { k: 'getriebe', f: 'Automatik oder Schaltung?', chips: ['Automatik', 'Schaltung', 'Egal'], p: frei() },
        { k: 'name', f: 'Wie ist Ihr Name?', p: pruefName, merken: true, nein: 'Das sieht nicht nach einem Namen aus. Wie ist Ihr Name?' },
      ],
      kopf: 'ich suche gerade ein Auto 🔎',
      zeilen: (d) => [`🚗 Gesucht: ${d.was}`, `💶 Budget bis: ${d.budget}`, `⚙️ Getriebe: ${d.getriebe}`, '', 'Melden Sie sich gern, wenn etwas Passendes reinkommt 🙏'],
      fertig: 'Tippen Sie auf „Per WhatsApp senden“, dann steht Ihr Suchauftrag bei Herrn Kömürcü.',
    },
  };
  function frageZu(sch) { return [sch.f, sch.chips ? { chips: sch.chips } : null, sch.hinweis || null]; }
  function naechste(F) {
    // gemerkte Angaben (Name, Nummer) überspringen, aber im Formular übernehmen
    while (F.i < FORMULARE[F.typ].schritte.length) { const sch = FORMULARE[F.typ].schritte[F.i]; if (sch.merken && kunde[sch.k]) { F.d[sch.k] = kunde[sch.k]; F.i++; } else break; }
    if (F.i >= FORMULARE[F.typ].schritte.length) return formularFertig();
    return frageZu(FORMULARE[F.typ].schritte[F.i]);
  }
  function formularStart(typ, vorgabe = {}) {
    formular = { typ, i: 0, d: { ...vorgabe } };
    while (formular.i < FORMULARE[typ].schritte.length && formular.d[FORMULARE[typ].schritte[formular.i].k]) formular.i++;
    return [FORMULARE[typ].start, ...naechste(formular)];
  }
  function formularSchritt(eingabe) {
    const n = norm(eingabe);
    if (hat(n, 'abbrechen', 'abbruch', 'stopp', ' stop ', 'doch nicht', 'vergiss')) { formular = null; return ['Kein Problem, ich habe abgebrochen. Womit kann ich sonst helfen?', { chips: STARTCHIPS() }]; }
    const F = formular, sch = FORMULARE[F.typ].schritte[F.i];
    const wert = sch.p(eingabe);
    if (!wert) {
      // Ganz andere Frage mitten im Fragebogen? Dann beantworten statt festhängen.
      const anders = antworte(eingabe);
      if (anders) { formular = null; return [...anders, 'Den Fragebogen habe ich dafür beendet, Sie können ihn jederzeit neu starten.']; }
      return [sch.nein || 'Das habe ich nicht ganz verstanden.', { chips: [...(sch.chips || []), 'Abbrechen'] }, sch.hinweis || null];
    }
    F.d[sch.k] = wert; if (sch.merken) kunde[sch.k] = wert;
    F.i++;
    return naechste(F);
  }
  function formularFertig() {
    const F = formular, def = FORMULARE[F.typ]; formular = null;
    const zeilen = def.zeilen(F.d);
    const nachricht = [`Hallo KMC Motors, ${def.kopf}`, '', ...zeilen, '', 'Viele Grüße', F.d.name || ''].join('\n').trim();
    return ['Danke, ich habe alles:', { liste: zeilen.filter((z) => z && !/schicke ich|Melden Sie sich/.test(z)).map((z) => z.replace(/^\S+\s/, '')) }, def.fertig,
      { links: [{ t: 'Per WhatsApp senden', href: wa(nachricht), haupt: true }] }, { chips: ['Noch eine Frage'] }];
  }
  const STARTCHIPS = () => ['Probefahrt vereinbaren', 'Auto verkaufen', 'Problem mit meinem Auto', 'Rückruf'];

  async function frageStellen(frage) {
    frage = String(frage || '').trim().slice(0, 300);
    if (!frage) return;
    if (!offen()) oeffnen();
    nutzer(frage);
    feld.value = '';
    const t = tippt();
    const start = performance.now();
    let teile = null;
    try {
      await holeWissen();
      if (formular) teile = formularSchritt(frage);
      else if (termin) teile = terminSchritt(frage);
      else if (/^\s*etwas aendern\s*$/.test(norm(frage)) && letzteAutos[0]) teile = terminStart(letzteAutos[0], 'Probefahrt');
      const lokal = teile ? null : antworte(frage);
      // Klare Fälle (Bestand, Zeiten, Kontakt …) beantwortet die lokale Logik, freie Fragen das Modell, falls angeschlossen
      if (!teile && W.assistent?.endpoint && !lokal) { try { teile = await frageModell(frage); } catch { teile = null; } }
      if (!teile) teile = lokal;
    } catch (e) { console.warn(e); teile = null; }
    if (!teile) teile = [
      'Das kann ich Ihnen nicht sicher beantworten, und raten möchte ich nicht. Herr Kömürcü klärt das gern persönlich: Schreiben Sie ihm direkt, oder ich nehme einen Rückruf auf.',
      W ? kontaktLinks(`Hallo KMC Motors, ich habe eine Frage 🙂\n\n${frage}`) : null,
      { chips: ['Rückruf', 'Welche Autos habt ihr?', 'Öffnungszeiten'] }];
    gespraech.push({ rolle: 'kunde', text: frage });
    const warte = Math.max(0, (ruhig ? 0 : 420) - (performance.now() - start));
    setTimeout(() => {
      t.remove(); bot(teile);
      gespraech.push({ rolle: 'assistent', text: teile.filter((x) => typeof x === 'string').join(' ') });
    }, warte);
  }

  function begruessen() {
    holeWissen().then(() => {
      const top = W.autos.find((a) => a.hero) || W.autos[0];
      bot([`Hallo, ich bin ${NAME}, die digitale Assistentin von ${W.betrieb.name} 👋 Ich helfe bei Autos und Preisen, Probefahrten, beim Verkauf Ihres Autos und bei allem rund um Ihren Kauf. Was ich nicht selbst lösen kann, gebe ich fertig sortiert an Herrn Kömürcü weiter.`,
        jetztStatus(),
        { chips: ['Welche SUVs habt ihr?', 'Probefahrt vereinbaren', 'Auto verkaufen', 'Problem mit meinem Auto', 'Rückruf'] }]);
    }).catch(() => bot(['Hallo! Gerade kann ich den Bestand nicht laden. Schreiben Sie uns gern direkt.', { links: [{ t: 'WhatsApp', href: document.querySelector('.dock a:last-child')?.href || '#' }] }]));
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); frageStellen(feld.value); });
})();
