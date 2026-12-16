/* Service worker – HUESA SMART FARM Crop Library. File này được sinh bởi tools/build_sw.py, không sửa tay. */
const VERSION = '0.3.3-76c938f7e3';
const CACHE = 'huesa-app-' + VERSION;
const PRECACHE = [
 "./",
 "css/app.css",
 "css/intro.css",
 "data/customers.json",
 "data/db-snapshot.json",
 "data/intro.json",
 "data/schema.json",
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
 "images/intro/p1-ruong-xa-lach-s.webp",
 "images/intro/p1-ruong-xa-lach.webp",
 "images/intro/p2-ca-chua-s.webp",
 "images/intro/p2-ca-chua.webp",
 "images/intro/p2-ca-rot-s.webp",
 "images/intro/p2-ca-rot.webp",
 "images/intro/p2-rau-la-s.webp",
 "images/intro/p2-rau-la.webp",
 "images/intro/p2-vuon-luong-s.webp",
 "images/intro/p2-vuon-luong.webp",
 "images/intro/p3-cay-con-s.webp",
 "images/intro/p3-cay-con.webp",
 "images/intro/p3-romain-s.webp",
 "images/intro/p3-romain.webp",
 "images/intro/p4-mang-cut-bo-s.webp",
 "images/intro/p4-mang-cut-bo.webp",
 "images/intro/p4-mang-cut-cay-s.webp",
 "images/intro/p4-mang-cut-cay.webp",
 "images/intro/p4-sau-rieng-cay-s.webp",
 "images/intro/p4-sau-rieng-cay.webp",
 "images/intro/p4-sau-rieng-mui-s.webp",
 "images/intro/p4-sau-rieng-mui.webp",
 "images/intro/p5-thung-rau-s.webp",
 "images/intro/p5-thung-rau.webp",
 "images/intro/p5-toan-canh-s.webp",
 "images/intro/p5-toan-canh.webp",
 "index.html",
 "js/app.js",
 "js/calc.js",
 "js/components.js",
 "js/config.js",
 "js/data.js",
 "js/intro.js",
 "js/products.js",
 "manifest.webmanifest"
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('huesa-app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const url = new URL(req.url);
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
