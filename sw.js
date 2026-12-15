/* Service worker – BAO LOC SMART FARM Crop Library. File này được sinh bởi tools/build_sw.py, không sửa tay. */
const VERSION = '0.1.0-88db33807b-h1';
const CACHE = 'crop-library-' + VERSION;
const PRECACHE = [
 "./",
 "css/app.css",
 "data/crops/BRA-PAK-001.json",
 "data/crops/COR-SAT-001.json",
 "data/crops/LET-LOL-001.json",
 "data/crops/LET-ROM-001.json",
 "data/crops/SOL-LYC-001.json",
 "data/crops/index.json",
 "data/customers.json",
 "data/images.json",
 "data/nutrition.json",
 "data/nutrition_map.json",
 "data/schema.json",
 "data/settings.json",
 "data/sources.json",
 "fonts/be-vietnam-pro-latin-400-italic.woff2",
 "fonts/be-vietnam-pro-latin-400-normal.woff2",
 "fonts/be-vietnam-pro-latin-500-normal.woff2",
 "fonts/be-vietnam-pro-latin-600-normal.woff2",
 "fonts/be-vietnam-pro-latin-700-normal.woff2",
 "fonts/be-vietnam-pro-latin-800-normal.woff2",
 "fonts/be-vietnam-pro-vietnamese-400-italic.woff2",
 "fonts/be-vietnam-pro-vietnamese-400-normal.woff2",
 "fonts/be-vietnam-pro-vietnamese-500-normal.woff2",
 "fonts/be-vietnam-pro-vietnamese-600-normal.woff2",
 "fonts/be-vietnam-pro-vietnamese-700-normal.woff2",
 "fonts/be-vietnam-pro-vietnamese-800-normal.woff2",
 "fonts/fonts.css",
 "icons/apple-touch-icon.png",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "icons/icon-maskable-512.png",
 "images/BRA-PAK-001-1.webp",
 "images/BRA-PAK-001-t.webp",
 "images/COR-SAT-001-1.webp",
 "images/COR-SAT-001-t.webp",
 "images/LET-LOL-001-1.webp",
 "images/LET-LOL-001-t.webp",
 "images/LET-ROM-001-1.webp",
 "images/LET-ROM-001-t.webp",
 "images/SOL-LYC-001-1.webp",
 "images/SOL-LYC-001-t.webp",
 "index.html",
 "js/app.js",
 "js/calc.js",
 "js/components.js",
 "js/data.js",
 "manifest.webmanifest"
];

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
