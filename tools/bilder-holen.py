#!/usr/bin/env python3
"""Holt die Inseratsfotos aus studio/bestand.json einmalig von mobile.de und legt sie als WebP
in mehreren Breiten unter assets/autos/ ab (schneller, und die Seite hängt nicht mehr an mobile.de).
Schreibt assets/autos/bilder.json mit Maßen, Breiten und einem winzigen Vorschaubild je Auto.
Läuft in GitHub Actions (.github/workflows/bilder.yml)."""
import base64, io, json, os, sys, urllib.request
from PIL import Image

REPO = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
AUS = os.path.join(REPO, 'assets', 'autos')
BREITEN = [480, 800, 1200, 1600]
os.makedirs(AUS, exist_ok=True)
autos = json.load(open(os.path.join(REPO, 'studio', 'bestand.json'), encoding='utf-8'))['cars']
idx_pfad = os.path.join(AUS, 'bilder.json')
idx = json.load(open(idx_pfad)) if os.path.exists(idx_pfad) else {}

def lade(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (KMC-Website Bildabgleich)'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()

neu = 0
for a in autos:
    url = a.get('img')
    if not url:
        continue
    eintrag = idx.get(a['id'])
    if eintrag and eintrag.get('quelle') == url and all(os.path.exists(os.path.join(AUS, f"{a['id']}-{w}.webp")) for w in eintrag['breiten']):
        continue
    try:
        im = Image.open(io.BytesIO(lade(url))).convert('RGB')
    except Exception as e:  # ein kaputtes Bild soll den Rest nicht aufhalten
        print('FEHLER', a['id'], e)
        continue
    breiten = [w for w in BREITEN if w <= im.width] or [im.width]
    for w in breiten:
        h = round(im.height * w / im.width)
        im.resize((w, h), Image.LANCZOS).save(os.path.join(AUS, f"{a['id']}-{w}.webp"), 'WEBP', quality=74, method=6)
    klein = im.resize((24, max(1, round(im.height * 24 / im.width))), Image.LANCZOS)
    puf = io.BytesIO(); klein.save(puf, 'WEBP', quality=40)
    farbe = '#%02x%02x%02x' % im.resize((1, 1), Image.LANCZOS).getpixel((0, 0))
    idx[a['id']] = {'quelle': url, 'w': im.width, 'h': im.height, 'breiten': breiten,
                    'lqip': 'data:image/webp;base64,' + base64.b64encode(puf.getvalue()).decode(), 'farbe': farbe}
    neu += 1
    print('ok', a['id'], im.size, breiten)

json.dump(idx, open(idx_pfad, 'w'), indent=1, ensure_ascii=False)
print(f'{neu} neu, {len(idx)} insgesamt')
