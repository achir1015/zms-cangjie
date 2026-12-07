/**
 * Service Worker：讓線上版可以「建立捷徑／安裝到主畫面」並離線使用（電腦版、手機 App 不註冊）。
 * 策略：網路優先（拿到新版就更新快取），沒網路時用快取。教學語音第一次播放時才快取。
 * 改版時 CACHE 版本號要和 js/version.js 一起改，舊快取會被清掉。
 */
const CACHE = 'cj-1.0.0';
const CORE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'favicon.ico',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/favicon-32.png',
  'css/app.css',
  'css/keyboard.css',
  'js/version.js',
  'assets/data/cjdata.js',
  'assets/data/content.js',
  'js/ui.js',
  'js/platform.js',
  'js/store.js',
  'js/cj.js',
  'js/ime.js',
  'js/keyboard.js',
  'js/drill.js',
  'js/chart.js',
  'js/app.js',
  'js/pages/home.js',
  'js/pages/learn.js',
  'js/pages/practice.js',
  'js/pages/games.js',
  'js/pages/exam.js',
  'js/pages/pad.js',
  'js/pages/kit.js',
  'js/pages/report.js',
  'js/pages/admin.js',
  'js/lessons.js',
  'js/guide.js',
  'js/pages/space3d.js',
  'js/pages/kit3d.js',
  'vendor/three/three.module.min.js',
  'vendor/three/three.core.min.js',
  'kit/web/example.html',
  'kit/web/README.md',
  'kit/godot/README.md',
  'kit/LICENSE-rime-cangjie.txt',
  'kit/godot/addons/cangjie_ime/plugin.cfg',
  'kit/godot/addons/cangjie_ime/plugin.gd',
  'kit/godot/addons/cangjie_ime/cangjie_ime.gd',
  'kit/godot/addons/cangjie_ime/demo/demo.gd',
  'kit/godot/addons/cangjie_ime/demo/demo.tscn',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('version.json')) return;
  e.respondWith(fetch(e.request).then((resp) => {
    if (resp.ok) { const copy = resp.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return resp;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});
