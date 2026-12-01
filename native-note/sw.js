/* NativeNote AI — PWA 설치용 최소 서비스워커
   오프라인 캐싱은 하지 않고 항상 네트워크에서 받아옵니다(구버전 캐시 방지). */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  e.respondWith(fetch(e.request));
});
