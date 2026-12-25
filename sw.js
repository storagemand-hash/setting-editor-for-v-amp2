// Macht die Webseiten-Fassung ohne Internet benutzbar. Immer zuerst das Netz, der Vorrat nur, wenn es fehlt:
// So bleibt nie eine alte Fassung hängen. Mit start.sh wird diese Datei nicht benutzt.
// tests/server_test.py prüft, dass die Liste vollständig ist.
const VORRAT = 'vamp2-editor';
const DATEIEN = ['index.html', 'style.css', 'log.js', 'app.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png',
  'geraet/abgleich.js', 'geraet/geraet.js', 'geraet/simulator.js', 'geraet/verbindung.js',
  'protokoll/datei.js', 'protokoll/global.js', 'protokoll/namen.js', 'protokoll/preset.js', 'protokoll/sysex.js',
  'sprache/hilfe.js', 'sprache/texte.js',
  'ui/app.js', 'ui/bilder.js', 'ui/geraetefenster.js', 'ui/regler.js', 'ui/verwaltung.js',
  'zustand/bibliothek.js', 'zustand/editor.js', 'zustand/einstellungen.js', 'zustand/sicherungen.js', 'zustand/tempo.js'];
const adresse = (d) => new URL(d, registration.scope).href;
addEventListener('install', (e) => e.waitUntil(caches.open(VORRAT).then((c) => c.addAll(DATEIEN.map((d) => new Request(adresse(d), { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(clients.claim()));
addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); u.search = ''; if (u.href === registration.scope) u.href = adresse('index.html');
  if (e.request.method !== 'GET' || !DATEIEN.some((d) => adresse(d) === u.href)) return;
  e.respondWith((async () => {
    const vorrat = await caches.open(VORRAT);
    try { const r = await fetch(e.request); if (r.ok) await vorrat.put(u.href, r.clone()); return r; }
    catch (f) { const r = await vorrat.match(u.href); if (r) return r; throw f; }
  })());
});
