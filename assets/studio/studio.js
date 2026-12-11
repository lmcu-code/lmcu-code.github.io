// KMC Motors · Studio: Kopfzeile beim Scrollen, Bestand ausklappen, Held-Video, Bildwechsel auf der Fahrzeugseite
(() => {
  const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js');
  /* Hell/Dunkel: Wahl wird gemerkt, Start ist dunkel */
  const html = document.documentElement;
  const knopf = document.querySelector('[data-modus-knopf]');
  const setzeModus = (hell, weich) => {
    if (weich && !ruhig) { html.classList.add('modus-wechsel'); setTimeout(() => html.classList.remove('modus-wechsel'), 500); }
    if (hell) html.dataset.modus = 'hell'; else delete html.dataset.modus;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', hell ? '#F3F1EC' : '#0A0A0B');
    if (knopf) { knopf.setAttribute('aria-pressed', String(hell)); knopf.setAttribute('aria-label', hell ? 'Dunkles Design' : 'Helles Design'); }
  };
  setzeModus(html.dataset.modus === 'hell', false);
  knopf?.addEventListener('click', () => {
    const hell = html.dataset.modus !== 'hell';
    setzeModus(hell, true);
    try { localStorage.setItem('kmc-modus', hell ? 'hell' : 'dunkel'); } catch (e) { /* privat: nur für diesen Besuch */ }
  });
  /* Fotos: erst einblenden, wenn sie wirklich geladen sind (vorher liegt das unscharfe Vorschaubild drunter) */
  document.querySelectorAll('img[data-foto]').forEach((img) => {
    const da = () => img.classList.add('ist-geladen');
    if (img.complete && img.naturalWidth) da(); else { img.addEventListener('load', da, { once: true }); img.addEventListener('error', da, { once: true }); }
  });
  const top = document.querySelector('.top');
  let letztesY = window.scrollY;
  if (top) {
    const f = () => {
      const y = window.scrollY;
      top.classList.toggle('is-scrolled', y > 8);
      top.classList.toggle('ist-weg', !ruhig && y > 400 && y > letztesY + 4 && !document.querySelector('.top:focus-within'));
      if (y < letztesY - 4 || y < 400) top.classList.remove('ist-weg');
      letztesY = y;
    };
    f(); window.addEventListener('scroll', f, { passive: true });
  }
  /* Liquid Glass: Lichtkante folgt Maus oder Finger */
  if (!ruhig) document.addEventListener('pointermove', (e) => {
    const b = e.target.closest?.('.btn, .dock a, .filter__seg button, .ask__pills button');
    if (!b) return;
    const r = b.getBoundingClientRect();
    b.style.setProperty('--mx', `${e.clientX - r.left}px`); b.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });
  /* Held: Video ruhiger abspielen, Leiste unten erst nach dem Held */
  const hv = document.querySelector('[data-held-video]');
  if (hv) { const r = () => { hv.playbackRate = 0.7; }; r(); hv.addEventListener('loadedmetadata', r); hv.addEventListener('play', r); }
  const held = document.querySelector('.held');
  if (held) new IntersectionObserver(([e]) => document.documentElement.classList.toggle('nach-held', !e.isIntersecting), { rootMargin: '-35% 0px 0px 0px' }).observe(held);
  else document.documentElement.classList.add('nach-held');
  /* Held: Zeilen fahren hoch, sobald die Seite steht */
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('ist-geladen')));
  /* Einblenden beim Scrollen */
  const zeigen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('ist-da'); zeigen.unobserve(e.target); zaehle(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
  document.querySelectorAll('[data-zeigen-kinder]').forEach((l) => [...l.children].forEach((k, i) => { k.setAttribute('data-zeigen', ''); k.style.setProperty('--i', i % 5); }));
  document.querySelectorAll('.sec .h2, .sec__head, .filter, .addr, .ask').forEach((el) => el.setAttribute('data-zeigen', ''));
  document.querySelectorAll('[data-zeigen], .car').forEach((el) => zeigen.observe(el));
  /* Preise zählen hoch, wenn das Auto ins Bild kommt */
  function zaehle(el) {
    const p = el.querySelector?.('[data-preis]');
    if (!p || ruhig || p.dataset.gezaehlt) return;
    p.dataset.gezaehlt = '1';
    const ziel = +p.dataset.preis; if (!ziel) return;
    const t0 = performance.now(), dauer = 1100;
    const schritt = (t) => { const x = Math.min(1, (t - t0) / dauer), e = 1 - Math.pow(1 - x, 4); p.textContent = Math.round(ziel * e / 50) * 50 === 0 && x < 1 ? '0 €' : (x < 1 ? Math.round(ziel * e / 10) * 10 : ziel).toLocaleString('de-DE') + ' €'; if (x < 1) requestAnimationFrame(schritt); };
    requestAnimationFrame(schritt);
  }
  /* Pause: Wörter werden beim Scrollen hell, Bild bewegt sich langsamer */
  const lesen = document.querySelector('[data-lesen]');
  const woerter = [];
  if (lesen) {
    const teile = (knoten) => [...knoten.childNodes].forEach((n) => {
      if (n.nodeType === 3) { const f = document.createDocumentFragment(); n.textContent.split(/(\s+)/).forEach((t) => { if (!t) return; if (/^\s+$/.test(t)) f.append(t); else { const s = document.createElement('span'); s.className = 'w'; s.textContent = t; f.append(s); woerter.push(s); } }); n.replaceWith(f); }
      else if (n.nodeType === 1) teile(n);
    });
    teile(lesen);
  }
  const para = document.querySelector('[data-parallaxe]');
  let geplant = false;
  const rolle = () => {
    geplant = false;
    const h = window.innerHeight;
    if (lesen && woerter.length) {
      const r = lesen.getBoundingClientRect();
      const x = ruhig ? 1 : Math.min(1, Math.max(0, (h * 0.85 - r.top) / (r.height + h * 0.35)));
      const n = Math.round(x * woerter.length);
      woerter.forEach((w, i) => w.classList.toggle('an', i < n));
    }
    if (para && !ruhig) {
      const r = para.parentElement.getBoundingClientRect();
      if (r.bottom > 0 && r.top < h) para.style.transform = `translate3d(0, ${((r.top + r.height / 2 - h / 2) * -0.12).toFixed(1)}px, 0)`;
    }
  };
  window.addEventListener('scroll', () => { if (!geplant) { geplant = true; requestAnimationFrame(rolle); } }, { passive: true });
  window.addEventListener('resize', rolle); rolle();
  /* Ablauf: Bild und Fortschritt folgen dem Schritt in der Mitte */
  const schritte = [...document.querySelectorAll('[data-schritt]')];
  if (schritte.length) {
    const bilder = [...document.querySelectorAll('[data-schritt-bild]')];
    const fort = document.querySelector('[data-fort]');
    const setze = (n) => {
      schritte.forEach((s, i) => s.classList.toggle('ist-an', i === n));
      bilder.forEach((b, i) => b.classList.toggle('ist-an', i === n));
      if (fort) fort.style.transform = `scaleX(${(n + 1) / schritte.length})`;
    };
    const so = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setze(+e.target.dataset.schritt); }), { rootMargin: '-45% 0px -45% 0px' });
    schritte.forEach((s) => so.observe(s));
  }
  /* Karte erst nach Klick (Daten gehen erst dann an Google) */
  document.querySelector('[data-karte-laden]')?.addEventListener('click', () => {
    const box = document.querySelector('[data-karte]');
    const f = document.createElement('iframe');
    f.src = box.dataset.karte; f.title = box.dataset.karteTitel; f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade'; f.allowFullscreen = true;
    const route = box.querySelector('.map__act .link');
    const adr = box.querySelector('.map__t')?.innerText.replace(/\s*\n\s*/g, ', ') || '';
    box.replaceChildren(f);
    if (route) { /* Route als eigene Leiste unter der Karte, nicht darüber */
      const l = document.createElement('div'); l.className = 'map__leiste';
      const t = document.createElement('span'); t.textContent = adr;
      l.append(t, route); box.append(l);
    }
    box.classList.replace('map--aus', 'map--an'); box.classList.add('map--live');
  });
  /* Bestand: Filter, Sortierung, drei zeigen + Mehr anzeigen */
  const raster = document.getElementById('fahrzeuge');
  const alleLink = document.querySelector('[data-alle]');
  if (raster) {
    const karten = [...raster.querySelectorAll('.car')];
    let art = 'Alle', sort = 'o', offen = false;
    const cmp = { o: (a, b) => a.dataset.o - b.dataset.o, pa: (a, b) => a.dataset.p - b.dataset.p, pd: (a, b) => b.dataset.p - a.dataset.p, km: (a, b) => a.dataset.km - b.dataset.km, ez: (a, b) => b.dataset.ez - a.dataset.ez };
    const zeig = (neuAb = -1) => {
      const liste = karten.filter((k) => art === 'Alle' || k.dataset.body === art).sort(cmp[sort]);
      karten.forEach((k) => { k.hidden = true; k.classList.remove('neu'); });
      liste.forEach((k, i) => {
        raster.appendChild(k); k.hidden = i >= 3 && !offen;
        k.classList.toggle('car--gross', i === 0); k.classList.toggle('car--halb', i === 1 || i === 2);
        const img = k.querySelector('.car__img img[data-foto]');
        if (img) img.sizes = i === 0 ? '(max-width:980px) 100vw, 720px' : '(max-width:600px) 100vw, (max-width:980px) 50vw, 410px';
        if (neuAb >= 0 && i >= neuAb && !k.hidden) { k.style.setProperty('--i', i - neuAb); k.classList.add('neu'); zaehle(k); }
      });
      document.querySelector('[data-leer]').hidden = liste.length > 0;
      if (alleLink) { /* „Alle ansehen“ führt auf die Bestandsseite, mit dem gewählten Filter */
        const q = new URLSearchParams(); if (art !== 'Alle') q.set('art', art); if (sort !== 'o') q.set('sort', sort);
        alleLink.href = 'bestand/' + (q.toString() ? '?' + q : '');
        alleLink.textContent = art === 'Alle' ? `Alle ${liste.length} Fahrzeuge ansehen` : `Alle ${liste.length} ${art === 'SUV' ? 'SUVs' : 'Fahrzeuge'} ansehen`;
        alleLink.parentElement.hidden = liste.length <= 3;
      }
    };
    const strich = document.querySelector('.filter__strich');
    const zieh = () => { const b = document.querySelector('[data-art][aria-pressed="true"]'); if (!strich || !b) return; strich.style.width = b.offsetWidth + 'px'; strich.style.transform = `translateX(${b.offsetLeft}px)`; };
    zieh(); window.addEventListener('resize', zieh);
    document.querySelectorAll('[data-art]').forEach((b, _, alle) => b.addEventListener('click', () => { art = b.dataset.art; alle.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); zieh(); zeig(0); }));
    document.querySelector('[data-sort]')?.addEventListener('change', (e) => { sort = e.target.value; zeig(0); });

  }
  /* Bestandsseite: alle Autos, Suche, Art, Kraftstoff, Preis, Sortierung; Stand steht im Link */
  const bs = document.querySelector('[data-bestand]');
  if (bs) {
    const raster = bs.querySelector('.cars--alle');
    const karten = [...raster.querySelectorAll('.car')];
    const form = bs.querySelector('[data-werkzeug]');
    const felder = [...bs.querySelectorAll('[data-feld]')];
    const artKnoepfe = [...bs.querySelectorAll('[data-art]')];
    const treffer = bs.querySelector('[data-treffer]');
    const leer = bs.querySelector('[data-leer]');
    const reset = bs.querySelector('.bs__status [data-reset]');
    const cmp = { o: (a, b) => a.dataset.o - b.dataset.o, pa: (a, b) => a.dataset.p - b.dataset.p, pd: (a, b) => b.dataset.p - a.dataset.p, km: (a, b) => a.dataset.km - b.dataset.km, ez: (a, b) => b.dataset.ez - a.dataset.ez };
    const leerStand = { art: 'Alle', q: '', fuel: '', max: '', sort: 'o' };
    const st = { ...leerStand };
    const url = new URLSearchParams(location.search);
    Object.keys(st).forEach((k) => { if (url.get(k)) st[k] = url.get(k); });
    if (!artKnoepfe.some((b) => b.dataset.art === st.art)) st.art = 'Alle';
    if (!cmp[st.sort]) st.sort = 'o';
    const anzeigen = () => {
      felder.forEach((f) => { f.value = st[f.dataset.feld]; });
      artKnoepfe.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.art === st.art)));
    };
    const zeig = (anim) => {
      const q = st.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const liste = karten.filter((k) => (st.art === 'Alle' || k.dataset.body === st.art)
        && (!st.fuel || k.dataset.fuel === st.fuel)
        && (!st.max || +k.dataset.p <= +st.max)
        && q.every((w) => k.dataset.q.includes(w))).sort(cmp[st.sort]);
      karten.forEach((k) => { k.hidden = true; k.classList.remove('neu'); });
      liste.forEach((k, i) => {
        raster.appendChild(k); k.hidden = false;
        if (anim) { k.style.setProperty('--i', Math.min(i, 6)); void k.offsetWidth; k.classList.add('neu'); zaehle(k); }
      });
      const n = liste.length, aktiv = Object.keys(leerStand).some((k) => k !== 'sort' && st[k] !== leerStand[k]);
      treffer.textContent = aktiv ? `${n} von ${karten.length} ${karten.length === 1 ? 'Fahrzeug' : 'Fahrzeugen'}` : `${n} ${n === 1 ? 'Fahrzeug' : 'Fahrzeuge'}`;
      leer.hidden = n > 0; raster.hidden = n === 0;
      reset.hidden = !aktiv;
      const neuUrl = new URLSearchParams(Object.entries(st).filter(([k, v]) => v !== leerStand[k]));
      history.replaceState(null, '', location.pathname + (neuUrl.toString() ? '?' + neuUrl : ''));
    };
    artKnoepfe.forEach((b) => b.addEventListener('click', () => { st.art = b.dataset.art; anzeigen(); zeig(true); }));
    let warte;
    felder.forEach((f) => f.addEventListener(f.tagName === 'INPUT' ? 'input' : 'change', () => {
      st[f.dataset.feld] = f.value;
      clearTimeout(warte); warte = setTimeout(() => zeig(f.tagName !== 'INPUT'), f.tagName === 'INPUT' ? 120 : 0);
    }));
    form.addEventListener('submit', (e) => { e.preventDefault(); bs.querySelector('[data-feld="q"]').blur(); });
    bs.querySelectorAll('[data-reset]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); Object.assign(st, leerStand); anzeigen(); zeig(true); }));
    anzeigen(); zeig(false);
  }
  /* Jetzt geöffnet? (Uhrzeit in Köln) */
  const tab = document.querySelector('[data-zeiten]');
  if (tab) {
    const Z = JSON.parse(tab.dataset.zeiten);
    const P = Object.fromEntries(new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((p) => [p.type, p.value]));
    const tag = { Mo: 1, Di: 2, Mi: 3, Do: 4, Fr: 5, Sa: 6, So: 0 }[P.weekday.replace('.', '')];
    const jetzt = P.hour.padStart(2, '0') + ':' + P.minute;
    const heute = Z.find((z) => z.d.includes(tag));
    const istOffen = heute && jetzt >= heute.v && jetzt < heute.b;
    const uhr = (t) => t.replace(':00', '') + ' Uhr';
    let text;
    if (istOffen) text = `Jetzt geöffnet · bis ${uhr(heute.b)}`;
    else if (heute && jetzt < heute.v) text = `Geschlossen · heute ab ${uhr(heute.v)}`;
    else {
      for (let i = 1; i < 8; i++) { const d = (tag + i) % 7, z = Z.find((x) => x.d.includes(d)); if (z) { text = `Geschlossen · ${i === 1 ? 'morgen' : ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][d]} ab ${uhr(z.v)}`; break; } }
    }
    const el = document.querySelector('[data-offen]');
    if (el && text) { el.querySelector('span').textContent = text; el.classList.toggle('ist-offen', !!istOffen); el.hidden = false; }
    tab.querySelectorAll('tr[data-tage]').forEach((tr) => tr.classList.toggle('heute', tr.dataset.tage.split(',').map(Number).includes(tag)));
  }
  /* Anfrage: fertige WhatsApp-Nachricht */
  const form = document.querySelector('[data-ask]');
  if (form) {
    let thema = 'Besichtigung';
    form.querySelectorAll('.ask__pills button').forEach((b, _, alle) => b.addEventListener('click', () => { thema = b.textContent; alle.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = (n) => form.elements[n].value.trim();
      const EMO = { Besichtigung: ['mir gern ein Auto bei Ihnen anschauen', '👀'], Probefahrt: ['gern eine Probefahrt machen', '🚗💨'], Gutachten: ['gern ein Kfz-Gutachten machen lassen', '📋'], Kennzeichen: ['gern ein Kennzeichen bei Ihnen holen', '🪪'], 'TÜV und AU': ['gern einen Termin für TÜV und AU machen', '🔧'] };
      const [was, emo] = EMO[thema] || [thema, '🙂'];
      const details = [f('auto') && `🚗 Fahrzeug: ${f('auto')}`, f('termin') && `📅 Wunschtermin: ${f('termin')}`, f('tel') && `📞 Rückruf gern unter: ${f('tel')}`].filter(Boolean);
      const txt = [form.dataset.hallo || 'Hallo 👋', '', `ich würde ${was} ${emo}`, ...(details.length ? ['', ...details] : []), '', 'Viele Grüße' + (f('name') ? `\n${f('name')}` : '')].join('\n');
      window.open(`https://wa.me/${form.dataset.ask}?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
    });
  }
  const vid = document.querySelector('[data-held-video]');
  if (vid && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { vid.removeAttribute('autoplay'); vid.pause(); }
  const bild = document.getElementById('dp-bild');
  document.querySelectorAll('.dp__thumbs button').forEach((b, _, alle) => b.addEventListener('click', () => {
    bild.src = b.dataset.src; bild.alt = b.dataset.alt;
    alle.forEach((x) => x.removeAttribute('aria-current'));
    b.setAttribute('aria-current', 'true');
  }));
})();
