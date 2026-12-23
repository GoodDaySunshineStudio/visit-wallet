var CACHE = 'visit-wallet-mvp1-v48';
// v48 (draft): home-screen trial and trial-ended line link now says "Buy or enter code" instead of "I have a code".
// v47 (draft): welcome page "Already bought? Enter your code" link to /app/#unlock, shown once unlocking works.
//          Also v47 (draft): backup reminders now mention saving a copy before clearing browser cookies and other site data, or switching devices.
// v46 (draft): v4 explainer video, English captions file (off by default), and "Have you ever sat" transcript opening.
//          Also v46 (draft): Gumroad buy link and Product ID wired in, store opened 2026-12-22.
// v44: cream app background with stronger control borders. Same network-first rules as v43.
// v43: remove the top-left yellow glow from the homepage. Same network-first rules as v42.
// v42 (draft): same network-first rules as v41, plus ?welcome=1 stays on the homepage.
// Pages, styles and scripts come from the internet first (the saved copy is
// only for offline or very slow internet), so a new version shows up right away instead of an old saved page.
// This file stays at /sw.js on purpose: phones that already have Visit Wallet
// are registered to this exact address, so they update it instead of ending up with two.
// Records live in localStorage. Nothing in this file ever reads, changes, or erases them.

// The small core that must be saved before this version takes over (kept small so it installs fast).
var CORE = [
  '/',
  '/landing.css',
  '/manifest.json',
  '/app/',
  '/app/styles.css',
  '/app/store.js',
  '/app/unlock.js',
  '/app/app.js'
];
// Nice to have offline. Saved in the background after this version takes over.
var EXTRAS = [
  '/about.html',
  '/privacy.html',
  '/terms.html',
  '/refund.html',
  '/404.html',
  '/media/visit-wallet-explainer-poster.jpg',
  '/icons/icon.svg',
  '/icons/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/og-card.png'
];

self.addEventListener('install', function (event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(CORE.map(function (u) { return new Request(u, { cache: 'no-cache' }); }));
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        // Only old copies of the website files are removed. Records live in
        // localStorage, which this never touches.
        if (key !== CACHE) return caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
  // Not waited on, so it never slows anything down. If it gets cut off, pages are saved as people visit them.
  caches.open(CACHE).then(function (cache) {
    return Promise.all(EXTRAS.map(function (u) { return cache.add(u).catch(function () { /* later */ }); }));
  });
});

// Short names people may have saved. Answered from the files with .html.
var ALIASES = { '/about': '/about.html', '/privacy': '/privacy.html', '/terms': '/terms.html', '/refund': '/refund.html' };

function offlinePage(url) {
  var path = ALIASES[url.pathname] || url.pathname;
  return caches.match(path, { ignoreSearch: true }).then(function (hit) {
    if (hit) return hit;
    return caches.match(path.indexOf('/app') === 0 ? '/app/' : '/');
  });
}

// Internet first. If the internet fails, or is very slow, use the saved copy.
function networkFirst(req, key, fallback, waitMs) {
  return new Promise(function (resolve) {
    var done = false;
    function finish(res) { if (!done && res) { done = true; resolve(res); } }
    var timer = setTimeout(function () {
      // Slow internet: show the saved copy if there is one, and keep waiting for the internet otherwise.
      fallback().then(function (hit) { if (hit) finish(hit); });
    }, waitMs);
    fetch(req).then(function (res) {
      clearTimeout(timer);
      if (res && res.ok && res.type === 'basic') {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { return cache.put(key, copy); }).catch(function () {});
      }
      finish(res);
    }).catch(function () {
      clearTimeout(timer);
      fallback().then(function (hit) { finish(hit || Response.error()); });
    });
  });
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  // Other websites (like the Cloudflare visit counter) go straight to the network.
  // We never cache or answer for them, so if they can't load, nothing here breaks.
  if (url.origin !== self.location.origin) return;
  // The video streams straight from the website (it is large and loads in pieces).
  if (url.pathname.indexOf('/media/') === 0 && /\.mp4$/i.test(url.pathname)) return;

  if (req.mode === 'navigate') {
    // Pages: always the newest from the internet. Saved copy only when offline (or very slow).
    var key = url.search ? null : (ALIASES[url.pathname] || url.pathname);
    event.respondWith(networkFirst(req, key || req, function () { return offlinePage(url); }, 6000));
    return;
  }

  // Pictures never change in place: saved copy first.
  if (/\.(png|jpe?g|svg|webp|gif)$/i.test(url.pathname)) {
    event.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { return cache.put(req, copy); }).catch(function () {});
        }
        return res;
      });
    }));
    return;
  }

  // Styles, scripts, manifest: internet first too, so a new page never runs with an old script.
  event.respondWith(networkFirst(req, req, function () { return caches.match(req, { ignoreSearch: true }); }, 6000));
});
