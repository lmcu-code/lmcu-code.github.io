// KMC Motors · Assistent mit Sprachmodell (optional)
// Cloudflare Worker, der freie Fragen an Claude schickt. Der API-Schlüssel bleibt im Worker, nie im Browser.
//
// Einrichten (ca. 10 Minuten):
//   1. Cloudflare-Konto → Workers & Pages → „Worker erstellen“, diesen Code einfügen, speichern.
//   2. Unter Einstellungen → Variablen: Secret ANTHROPIC_API_KEY (von console.anthropic.com) anlegen.
//   3. Die Worker-Adresse (https://….workers.dev) in konfiguration.json eintragen:
//        "assistent": { "endpoint": "https://kmc-assistent.DEIN-NAME.workers.dev" }
//      und die Seite neu bauen. Ab dann beantwortet das Modell alle Fragen, die die lokale Logik nicht kennt.
//   4. Datenschutzerklärung ergänzen: Fragen im Assistenten werden an Cloudflare und Anthropic übermittelt.
const SEITE = 'https://lmcu-code.github.io'; // später die eigene Domain
const MODELL = 'claude-haiku-5-5';
const MAX_PRO_MINUTE = 12; // grobe Bremse je IP

const zaehler = new Map();
export default {
  async fetch(req, env) {
    const herkunft = req.headers.get('origin') || '';
    const cors = { 'access-control-allow-origin': herkunft === SEITE ? SEITE : 'null', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type', vary: 'origin' };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST' || herkunft !== SEITE) return new Response('nein', { status: 403, headers: cors });

    const ip = req.headers.get('cf-connecting-ip') || '?';
    const minute = Math.floor(Date.now() / 60000);
    const z = zaehler.get(ip); const n = z && z.m === minute ? z.n + 1 : 1;
    zaehler.set(ip, { m: minute, n });
    if (n > MAX_PRO_MINUTE) return Response.json({ antwort: 'Kurz durchatmen, bitte gleich noch einmal fragen.' }, { headers: cors });

    let frage = '', verlauf = [];
    try { ({ frage = '', verlauf = [] } = await req.json()); } catch { return new Response('kaputt', { status: 400, headers: cors }); }
    frage = String(frage).slice(0, 300);
    if (!frage.trim()) return Response.json({ antwort: '' }, { headers: cors });

    const wissen = await fetch(`${SEITE}/assets/studio/wissen.json`, { cf: { cacheTtl: 300 } }).then((r) => r.json());
    const system = `Du bist der Assistent auf der Website von ${wissen.betrieb.name} (Gebrauchtwagenhändler, ${wissen.betrieb.strasse}, ${wissen.betrieb.plz} ${wissen.betrieb.ort}).
Antworte kurz (höchstens 3 Sätze), freundlich, per Sie, auf Deutsch, außer der Kunde schreibt Türkisch oder Englisch.
Nutze NUR die Daten unten. Erfinde nichts: keine Preise, Ausstattung, Finanzierung, Rabatte, Termine oder Zusagen, die nicht in den Daten stehen.
Wenn du etwas nicht sicher weißt, sag das und verweise auf WhatsApp ${wissen.betrieb.whatsapp} oder Telefon ${wissen.betrieb.telefon}.
Antworte als JSON: {"antwort": "…", "autos": ["fahrzeug-id", …]} – autos nur mit IDs aus den Daten, höchstens 3, sonst leer.
DATEN: ${JSON.stringify({ betrieb: wissen.betrieb, leistungen: wissen.leistungen, autos: wissen.autos.map(({ bild, bildExtern, url, ...a }) => a) })}`;
    const messages = [...verlauf.slice(-8).map((m) => ({ role: m.rolle === 'kunde' ? 'user' : 'assistant', content: String(m.text || '').slice(0, 600) })).filter((m) => m.content), { role: 'user', content: frage }];
    while (messages.length && messages[0].role !== 'user') messages.shift();

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODELL, max_tokens: 400, system, messages }),
    });
    if (!r.ok) return new Response('modell', { status: 502, headers: cors });
    const text = (await r.json()).content?.map((c) => c.text || '').join('') || '';
    let out;
    try { out = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch { out = { antwort: text, autos: [] }; }
    const ids = new Set(wissen.autos.map((a) => a.id));
    return Response.json({ antwort: String(out.antwort || '').slice(0, 1200), autos: (out.autos || []).filter((id) => ids.has(id)).slice(0, 3) }, { headers: cors });
  },
};
