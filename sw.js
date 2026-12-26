// Ontsleutelt de testversie in de browser. Zonder sleutel (alleen in de link) is er niets te lezen.
const basis = new URL("hub/", self.registration.scope).pathname, bak = new URL("d/", self.registration.scope).href;
const soort = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", json: "application/json", webmanifest: "application/manifest+json", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", webp: "image/webp", mp3: "audio/mpeg", mp4: "video/mp4", woff2: "font/woff2", woff: "font/woff", txt: "text/plain; charset=utf-8" };
const db = () => new Promise((ja, nee) => { const v = indexedDB.open("testpagina-astra", 1); v.onupgradeneeded = () => v.result.createObjectStore("s"); v.onsuccess = () => ja(v.result); v.onerror = () => nee(v.error); });
const lees = async () => { const d = await db(); try { return await new Promise((ja, nee) => { const v = d.transaction("s").objectStore("s").get("k"); v.onsuccess = () => ja(v.result); v.onerror = () => nee(v.error); }); } finally { d.close(); } };
const tekst = s => new TextEncoder().encode(s);
async function geef(pad) {
  const k = await lees(); if (!k) return new Response("Open eerst de testlink.", { status: 403 });
  const h = new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", k, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), tekst(pad)));
  const r = await fetch(bak + [...h].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 32), { cache: "no-cache" });
  if (!r.ok) return new Response("<!doctype html><meta charset=utf-8><title>Test</title><p style='font:18px system-ui;margin:3rem'>Dit onderdeel zit niet in de testversie. <a href='javascript:history.back()'>Terug</a></p>", { status: 404, headers: { "content-type": soort.html } });
  const b = new Uint8Array(await r.arrayBuffer());
  try {
    const uit = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.subarray(0, 12), additionalData: tekst(pad) }, await crypto.subtle.importKey("raw", k, "AES-GCM", false, ["decrypt"]), b.subarray(12));
    return new Response(uit, { headers: { "content-type": soort[pad.split(".").pop()] || "application/octet-stream", "cache-control": "no-store" } });
  } catch (_) { return new Response("Deze link klopt niet.", { status: 403 }); }
}
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || !u.pathname.startsWith(basis)) return;
  let pad = decodeURIComponent(u.pathname.slice(basis.length)); if (!pad || pad.endsWith("/")) pad += "index.html";
  e.respondWith(geef(pad));
});
