# NFC-Karte KMC Motors

- `nfc-karte.html`: Druckvorlage, 85,6 × 54 mm (Scheckkarte) + 3 mm Beschnitt = 91,6 × 60 mm, Vorder- und Rückseite.
- `qr-k.svg`: QR-Code auf https://kmcmotors.de/k (gleiche Adresse wie der NFC-Chip).
- Chip: NTAG213 reicht. Beschreiben mit `https://kmcmotors.de/k`, danach sperren (sonst kann jeder mit einer App den Chip überschreiben).
- Ziel der Weiterleitung ändern: nur die Seite `k/` (gebaut aus studio/bauen.mjs, `kartenseite()`), nie den Chip.
- Google-Bewertungslink: in konfiguration.json als `bewertungLink` eintragen, sobald das Google-Profil bestätigt ist.
