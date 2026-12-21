/* Service worker voor "Samen"
   ---------------------------
   Doel: de app opstarten als een app (ook even zonder internet),
   ZONDER ooit oude lijstdata te tonen.

   Daarom twee regels:
   1. Verzoeken naar Supabase gaan ALTIJD rechtstreeks naar het netwerk.
      Nooit cachen: een lijstje dat achterloopt is erger dan geen lijstje.
   2. De app zelf (html, manifest, iconen) komt uit de cache als het
      netwerk niet bereikbaar is.

   Versienummer ophogen als je de app wijzigt, anders blijven mensen
   de oude versie zien.                                                    */

const CACHE_NAAM = "samen-v1";

const APP_BESTANDEN = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
];

/* Bij installatie: de app-bestanden alvast opslaan. */
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NAAM)
      .then((cache) => cache.addAll(APP_BESTANDEN))
      .then(() => self.skipWaiting())
      .catch(() => { /* lukt het niet, dan werkt de app gewoon online */ })
  );
});

/* Bij activatie: oude versies opruimen. */
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((namen) => Promise.all(
        namen.filter((n) => n !== CACHE_NAAM).map((n) => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);

  // Regel 1: data-verzoeken nooit uit de cache serveren.
  const isData = url.pathname.includes("/rest/v1/")
              || url.hostname.endsWith("supabase.co");
  if (isData || e.request.method !== "GET") {
    return; // laat de browser het normaal afhandelen
  }

  // Regel 2: app-bestanden -- eerst netwerk, anders cache.
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const kopie = res.clone();
        caches.open(CACHE_NAAM).then((c) => c.put(e.request, kopie)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match("./index.html")))
  );
});
