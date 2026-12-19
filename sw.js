const CACHE = "verificador-v1";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== "shared-list").map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);

  // Lista recebida pelo botão "Compartilhar" do Android
  if (req.method === "POST" && url.pathname.endsWith("/share-target")) {
    e.respondWith((async () => {
      let text = "";
      try {
        const fd = await req.formData();
        const f = fd.get("list");
        if (f && typeof f !== "string") text = await f.text();
        else text = [fd.get("text"), fd.get("title")].find(x => typeof x === "string" && x.trim()) || "";
        const c = await caches.open("shared-list");
        await c.put("shared-list", new Response(text));
      } catch (err) {}
      return Response.redirect(new URL("./?shared=1", self.registration.scope).href, 303);
    })());
    return;
  }

  // Páginas do próprio app: rede primeiro, cache como reserva (funciona sem internet só para abrir)
  if (req.method === "GET" && url.origin === location.origin) {
    e.respondWith(
      fetch(req)
        .then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); return r; })
        .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match("index.html")))
    );
  }
});
