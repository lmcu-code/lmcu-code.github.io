// KMC Motors · Studio: Kopfzeile beim Scrollen, Bestand ausklappen, Held-Video, Bildwechsel auf der Fahrzeugseite
(() => {
  const top = document.querySelector('.top');
  if (top) {
    const f = () => top.classList.toggle('is-scrolled', window.scrollY > 8);
    f(); window.addEventListener('scroll', f, { passive: true });
  }
  /* Bestand: Filter, Sortierung, drei zeigen + Mehr anzeigen */
  const raster = document.getElementById('fahrzeuge');
  const mehrBtn = document.querySelector('[data-mehr]');
  if (raster) {
    const karten = [...raster.querySelectorAll('.car')];
    let art = 'Alle', sort = 'o', offen = false;
    const cmp = { o: (a, b) => a.dataset.o - b.dataset.o, pa: (a, b) => a.dataset.p - b.dataset.p, pd: (a, b) => b.dataset.p - a.dataset.p, km: (a, b) => a.dataset.km - b.dataset.km, ez: (a, b) => b.dataset.ez - a.dataset.ez };
    const zeig = (neuAb = -1) => {
      const liste = karten.filter((k) => art === 'Alle' || k.dataset.body === art).sort(cmp[sort]);
      karten.forEach((k) => { k.hidden = true; k.classList.remove('neu'); });
      liste.forEach((k, i) => { raster.appendChild(k); k.hidden = i >= 3 && !offen; if (neuAb >= 0 && i >= neuAb && !k.hidden) k.classList.add('neu'); });
      document.querySelector('[data-leer]').hidden = liste.length > 0;
      if (mehrBtn) {
        mehrBtn.parentElement.hidden = liste.length <= 3;
        mehrBtn.setAttribute('aria-expanded', String(offen));
        mehrBtn.textContent = offen ? 'Weniger anzeigen' : `Mehr anzeigen · ${liste.length - 3} ${liste.length - 3 === 1 ? 'weiteres Fahrzeug' : 'weitere Fahrzeuge'}`;
      }
    };
    document.querySelectorAll('[data-art]').forEach((b, _, alle) => b.addEventListener('click', () => { art = b.dataset.art; alle.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); zeig(0); }));
    document.querySelector('[data-sort]')?.addEventListener('change', (e) => { sort = e.target.value; zeig(0); });
    mehrBtn?.addEventListener('click', () => { offen = !offen; zeig(offen ? 3 : -1); if (!offen) raster.closest('.sec').scrollIntoView({ behavior: 'smooth' }); });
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
      const txt = ['Hallo KMC Motors,', `es geht um: ${thema}.`, f('auto') ? `Fahrzeug: ${f('auto')}.` : '', f('termin') ? `Wunschtermin: ${f('termin')}.` : '', f('tel') ? `Rückruf gern unter ${f('tel')}.` : '', f('name') ? `Viele Grüße, ${f('name')}` : ''].filter(Boolean).join(' ');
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
