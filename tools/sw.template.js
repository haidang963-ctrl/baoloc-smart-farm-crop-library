/* Service worker – BAO LOC SMART FARM Crop Library. File này được sinh bởi tools/build_sw.py, không sửa tay. */
const VERSION = '__VERSION__';
const CACHE = 'crop-library-' + VERSION;
const PRECACHE = __PRECACHE__;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('crop-library-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const url = new URL(req.url);
  // Thư mục huesa/ là app HUESA SMART FARM riêng, có service worker riêng: không xử lý ở đây.
  if (url.pathname.includes('/huesa/')) return;
  // Trang: trả bản đã lưu ngay (mở được khi offline), cập nhật ngầm.
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('./index.html').then(hit => {
      const net = fetch(req).then(r => { if (r.ok) caches.open(CACHE).then(c => c.put('./index.html', r.clone())); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  // Dữ liệu JSON: ưu tiên mạng để nhận dữ liệu mới, mất mạng thì dùng bản đã lưu.
  if (url.pathname.includes('/data/')) {
    e.respondWith(fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return r; })
      .catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  // Giao diện, ảnh, phông: lấy từ bộ nhớ trước.
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
    return r;
  })));
});
