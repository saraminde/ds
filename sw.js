// 오프라인 실행용: 같은 출처 파일을 처음 받을 때 캐시하고, 이후엔 캐시에서 바로 불러옵니다.
const CACHE = 'ss-player-v2';
self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin || req.headers.has('range')) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    const okToCache = r => r && r.ok && (req.mode==='navigate' || !/text\/html/i.test(r.headers.get('content-type')||''));
    if (hit) { fetch(req).then(r => { if (okToCache(r)) cache.put(req, r.clone()); }).catch(() => {}); return hit; }
    try { const r = await fetch(req); if (okToCache(r)) cache.put(req, r.clone()); return r; }
    catch (err) { return Response.error(); }
  })());
});
