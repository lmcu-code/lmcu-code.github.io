#!/usr/bin/env node
// Livegang in einem Schritt: Domain eintragen, Indexierung an, alles neu bauen.
//   node tools/livegang.mjs https://kmcmotors.de
// Danach committen und pushen. Zurück in den Vorschau-Modus: node tools/livegang.mjs --aus
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const arg = process.argv[2];
if (!arg) { console.error('Aufruf: node tools/livegang.mjs https://kmcmotors.de   (oder --aus)'); process.exit(1); }
const cfg = JSON.parse(fs.readFileSync('konfiguration.json', 'utf8'));
cfg.seo = cfg.seo || {};
if (arg === '--aus') {
  cfg.domain = 'https://lmcu-code.github.io';
  cfg.seo.indexieren = false;
} else {
  if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/.test(arg)) { console.error('Domain bitte als https://name.de ohne Schrägstrich am Ende'); process.exit(1); }
  cfg.domain = arg;
  cfg.seo.indexieren = true;
  fs.writeFileSync('CNAME', arg.replace('https://', '') + '\n');
}
fs.writeFileSync('konfiguration.json', JSON.stringify(cfg, null, 2) + '\n');
if (arg === '--aus' && fs.existsSync('CNAME')) fs.unlinkSync('CNAME');
execFileSync('node', ['studio/bauen.mjs', '.', '.', 'studio/bestand.json'], { stdio: 'inherit' });
// Impressum und Datenschutz kommen aus dem Editor-Bau: nur den robots-Eintrag mitziehen
for (const f of ['impressum.html', 'datenschutz.html']) {
  if (!fs.existsSync(f)) continue;
  const t = fs.readFileSync(f, 'utf8').replace(/<meta name="robots" content="[^"]*">/, `<meta name="robots" content="${cfg.seo.indexieren ? 'index, follow' : 'noindex'}">`);
  fs.writeFileSync(f, t);
}
console.log(cfg.seo.indexieren ? `LIVE: ${cfg.domain} (indexierbar, robots.txt offen, Sitemap + llms.txt)` : 'Vorschau-Modus: noindex, robots.txt gesperrt');
