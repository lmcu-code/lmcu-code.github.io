// KMC Motors · Bewegung und Bedienung. Ohne GSAP/Lenis (oder bei reduzierter Bewegung) bleibt alles lesbar und bedienbar.
addEventListener('DOMContentLoaded', () => {
  const $ = (id) => document.getElementById(id);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const G = window.gsap, ST = window.ScrollTrigger, fx = !!(G && ST) && !reduce;
  const nf = new Intl.NumberFormat('de-DE');
  const hd = $('hd'), start = !!$('hero');
  let lenis = null;

  /* Fahrzeugseite und Rest: nur Kopf und Schnellkontakt */
  const dock = document.querySelector('.dock');
  const basis = (y) => { if (start) hd.classList.toggle('solid', y > 40); dock?.classList.toggle('on', !start || y > innerHeight * .7); };
  if (!start) { basis(scrollY); addEventListener('scroll', () => basis(scrollY), { passive: true }); return; }

  const vid = document.querySelector('[data-held-video]');
  if (vid && reduce) { vid.removeAttribute('autoplay'); vid.pause(); }

  /* Jetzt geöffnet? (Zeit in Köln) */
  const Z = JSON.parse($('hours').dataset.zeiten);
  const P = Object.fromEntries(new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date()).map((p) => [p.type, p.value]));
  const wd = { Mo: 1, Di: 2, Mi: 3, Do: 4, Fr: 5, Sa: 6, So: 0 }[P.weekday.replace('.', '')];
  const hm = P.hour.padStart(2, '0') + ':' + P.minute;
  const heute = Z.find((z) => z.days.includes(wd));
  const offen = heute && heute.open && hm >= heute.open && hm < heute.close;
  const naechster = () => { for (let i = 1; i < 8; i++) { const d = (wd + i) % 7, z = Z.find((x) => x.days.includes(d) && x.open); if (z) return (i === 1 ? 'Morgen' : ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][d]) + ` ab ${z.open} Uhr`; } return ''; };
  $('dot').classList.toggle('on', !!offen);
  $('openTxt').textContent = offen ? `Jetzt geöffnet · bis ${heute.close} Uhr` : heute && heute.open && hm < heute.open ? `Heute ab ${heute.open} Uhr geöffnet` : `Gerade geschlossen · ${naechster()}`;
  document.querySelectorAll('#hours tr').forEach((tr) => tr.classList.toggle('today', tr.dataset.days.split(',').map(Number).includes(wd)));

  /* Großer Satz: Wörter leuchten nacheinander */
  const words = [...document.querySelectorAll('#say .wd')];
  const lightWords = (p) => { const n = Math.round(p * words.length); words.forEach((w, i) => w.classList.toggle('lit', i < n)); };
  if (!fx) lightWords(1);

  /* Bestand: Filter, Sortierung, drei zeigen + Mehr anzeigen */
  const grid = $('grid'), more = $('moreBtn'), cards = [...grid.querySelectorAll('.car')];
  let filter = 'Alle', sort = 'top', open = false;
  const cmp = { top: (a, b) => a.dataset.top - b.dataset.top || b.dataset.p - a.dataset.p, pa: (a, b) => a.dataset.p - b.dataset.p, pd: (a, b) => b.dataset.p - a.dataset.p, km: (a, b) => a.dataset.km - b.dataset.km, ez: (a, b) => b.dataset.ez - a.dataset.ez };
  function render(from = -1, flip = false) {
    const before = flip && !reduce ? new Map(cards.filter((c) => !c.classList.contains('hide')).map((c) => [c, c.getBoundingClientRect()])) : null;
    const list = cards.filter((c) => filter === 'Alle' || c.dataset.body === filter).sort(cmp[sort]);
    cards.forEach((c) => c.classList.add('hide'));
    list.forEach((c, i) => { grid.appendChild(c); c.classList.toggle('hide', i >= 3 && !open); c.classList.remove('fresh'); });
    grid.querySelector('.empty')?.remove();
    if (!list.length) grid.insertAdjacentHTML('beforeend', '<p class="empty">Gerade nichts in dieser Klasse. Oft kommt in wenigen Tagen etwas rein, rufen Sie gern an.</p>');
    list.forEach((c, i) => {
      if (c.classList.contains('hide')) return;
      const old = before?.get(c);
      if (before) {
        const now = c.getBoundingClientRect();
        if (old) c.animate([{ transform: `translate(${old.left - now.left}px, ${old.top - now.top}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.22,.8,.24,1)' });
        else c.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 120, easing: 'ease-out', fill: 'backwards' });
      } else if (from >= 0 && i >= from && !reduce) { c.classList.add('fresh'); c.style.setProperty('--d', (i - from) * 0.07 + 's'); }
    });
    more.parentElement.hidden = list.length <= 3;
    more.setAttribute('aria-expanded', String(open));
    more.textContent = open ? 'Weniger anzeigen' : `Mehr anzeigen · ${list.length - 3} weitere`;
    if (ST) ST.refresh();
  }
  $('seg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.b; $('seg').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); render(-1, true); });
  $('sort').addEventListener('change', (e) => { sort = e.target.value; render(-1, true); });
  more.addEventListener('click', () => { open = !open; render(open ? 3 : -1); if (!open) go('#bestand'); });

  /* Top-Auto: drei Stationen, Zahlen zählen hoch */
  const det = $('detail'), stopEls = det ? [...$('stops').children] : [], shots = det ? [...$('shots').children] : [];
  const tagNames = ['Front', 'Rad · rote Bremssättel', 'Heck'];
  const count = (el) => { if (!fx || !el) return; const end = +el.dataset.n, o = { v: 0 }; G.to(o, { v: end, duration: 1.4, ease: 'power3.out', onUpdate: () => (el.textContent = nf.format(Math.round(o.v))) }); };
  let cur = -1;
  const setStop = (i) => {
    if (i === cur) return; cur = i;
    stopEls.forEach((s, j) => s.classList.toggle('on', j === i));
    shots.forEach((s, j) => s.classList.toggle('on', j === i));
    [...$('dprog').children].forEach((d, j) => d.classList.toggle('on', j <= i));
    $('tagl').textContent = tagNames[i] || '';
    count(stopEls[i]?.querySelector('[data-n]'));
  };
  const pinDetail = det && fx && matchMedia('(min-width: 900px)').matches;
  if (det && !pinDetail) det.classList.add('still');

  /* Ablauf: Linie füllt sich */
  const stepEls = [...document.querySelectorAll('#steps li')];
  const stepFx = (p) => { $('trk').parentElement.style.setProperty('--p', (p * 100).toFixed(1) + '%'); stepEls.forEach((li, i) => li.classList.toggle('on', p > 0 && p >= i / Math.max(1, stepEls.length - 1) - 0.02)); };
  if (!fx) stepFx(1);

  /* Anfrage: baut eine fertige WhatsApp-Nachricht */
  let topic = 'Besichtigung';
  $('topics').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; topic = b.textContent; $('topics').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); });
  $('ask').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = (id) => $(id).value.trim();
    const txt = ['Hallo KMC Motors,', `es geht um: ${topic}.`, v('fCar') ? `Fahrzeug: ${v('fCar')}.` : '', v('fWhen') ? `Wunschtermin: ${v('fWhen')}.` : '', v('fTel') ? `Rückruf gern unter ${v('fTel')}.` : '', v('fName') ? `Viele Grüße, ${v('fName')}` : ''].filter(Boolean).join(' ');
    window.open(`https://wa.me/${$('ask').dataset.wa}?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
  });

  /* Scrollen */
  const go = (sel) => { const t = document.querySelector(sel); if (!t) return; lenis ? lenis.scrollTo(t, { offset: -76 }) : t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); };
  document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (!a || a.getAttribute('href').length < 2) return; if (!document.querySelector(a.getAttribute('href'))) return; e.preventDefault(); go(a.getAttribute('href')); });
  const odoMax = +(document.querySelector('#stops [data-n]') && stopEls[1]?.querySelector('[data-n]')?.dataset.n) || 100000, odoN = $('odoN'), odoBar = $('odoBar');
  const onScroll = (y) => {
    basis(y);
    const max = document.documentElement.scrollHeight - innerHeight, p = max > 0 ? Math.min(1, y / max) : 0;
    odoN.textContent = String(Math.round(p * odoMax)).padStart(6, '0');
    odoBar.style.setProperty('--p', (p * 100).toFixed(1) + '%');
    $('odo').classList.toggle('on', y > innerHeight * 0.6);
  };

  if (fx) {
    G.registerPlugin(ST);
    if (window.Lenis) {
      lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
      lenis.on('scroll', (e) => { ST.update(); onScroll(e.scroll); });
      G.ticker.add((t) => lenis.raf(t * 1000)); G.ticker.lagSmoothing(0);
    } else addEventListener('scroll', () => onScroll(scrollY), { passive: true });

    /* Held: Video zoomt leicht, Text zieht nach oben weg */
    G.to('#hv', { scale: 1.14, yPercent: 10, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } });
    G.to('.htx', { yPercent: -40, opacity: 0, ease: 'none', scrollTrigger: { trigger: '#hero', start: '35% top', end: '85% top', scrub: true } });

    /* Großer Satz: der Levante fährt aus dem Dunst heran (40 Bilder aus dem Held-Video) */
    const sc = { sheets: [0, 1, 2, 3, 4].map((i) => `assets/media/scrub/sheet${i}.jpg`), cols: 4, rows: 2, frames: 40, w: 800, h: 450 };
    const cv = $('scrub'), cx = cv.getContext('2d'), sheets = [];
    let need = 0, drawn = -1;
    const draw = () => {
      const per = sc.cols * sc.rows, img = sheets[Math.floor(need / per)];
      if (!img?.complete || !img.naturalWidth || need === drawn) return; drawn = need;
      const k = need % per, sx = (k % sc.cols) * sc.w, sy = Math.floor(k / sc.cols) * sc.h;
      const s = Math.max(cv.width / sc.w, cv.height / sc.h), dw = sc.w * s, dh = sc.h * s;
      cx.drawImage(img, sx, sy, sc.w, sc.h, (cv.width - dw) * 0.62, (cv.height - dh) * 0.6, dw, dh);
    };
    const size = () => { const r = Math.min(devicePixelRatio || 1, 1.5); cv.width = cv.clientWidth * r; cv.height = cv.clientHeight * r; drawn = -1; draw(); };
    new IntersectionObserver((es, o) => { if (!es[0].isIntersecting) return; o.disconnect(); sc.sheets.forEach((src, i) => { const im = new Image(); im.decoding = 'async'; im.onload = () => { drawn = -1; draw(); }; im.src = src; sheets[i] = im; }); }, { rootMargin: '150% 0px' }).observe($('saySec'));
    addEventListener('resize', size); size();
    ST.create({ trigger: '#saySec', start: 'top top', end: () => '+=' + innerHeight * (innerWidth < 780 ? 1.4 : 1.9), pin: '#saySec .pin', scrub: true,
      onUpdate: (s) => { need = Math.round(s.progress * (sc.frames - 1)); draw(); lightWords(Math.min(1, s.progress * 1.25)); $('sayBar').style.setProperty('--p', (s.progress * 100).toFixed(1) + '%'); } });

    /* Top-Auto: gepinnt, drei Stationen */
    if (pinDetail) {
      setStop(0);
      ST.create({ trigger: '#detail', start: 'top top', end: () => '+=' + innerHeight * 2.2, pin: '#detail .pin', scrub: true, onUpdate: (s) => setStop(s.progress < 0.34 ? 0 : s.progress < 0.68 ? 1 : 2) });
    } else if (det) {
      stopEls.forEach((s) => ST.create({ trigger: s, start: 'top 85%', once: true, onEnter: () => count(s.querySelector('[data-n]')) }));
    }

    ST.create({ trigger: '#steps', start: 'top 80%', end: 'top 35%', scrub: true, onUpdate: (s) => stepFx(s.progress) });
    addEventListener('load', () => ST.refresh());
  } else {
    $('saySec').classList.add('plain');
    addEventListener('scroll', () => onScroll(scrollY), { passive: true });
  }
  onScroll(scrollY);
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('ready')));
});
