var CACHE = "atheer-v64";
var ASSETS = [
  "./",
  "./index.html",
  "./css/styles.css?v=46",
  "./js/firebase-config.js?v=1",
  "./js/auth.js?v=1",
  "./js/pricing.js?v=9",
  "./js/data.js?v=26",
  "./js/cart.js?v=9",
  "./js/order-status.js?v=1",
  "./js/inventory.js?v=1",
  "./js/orders.js?v=2",
  "./js/app.js?v=28",
  "./assets/favicon.svg",
  "./fonts/ArefRuqaa-Regular-Arabic.woff2",
  "./fonts/ArefRuqaa-Regular-Latin.woff2",
  "./fonts/ArefRuqaa-Regular-LatinExt.woff2",
  "./fonts/ArefRuqaa-Bold-Arabic.woff2",
  "./fonts/ArefRuqaa-Bold-Latin.woff2",
  "./fonts/ArefRuqaa-Bold-LatinExt.woff2",
  "./manifest.webmanifest",
  "./public/images/perfumes/hero.jpg",
  "./public/images/perfumes/size-20.jpg",
  "./public/images/perfumes/size-30.jpg",
  "./public/images/perfumes/size-40.jpg",
  "./public/images/perfumes/gucci-flora.jpg",
  "./public/images/perfumes/gucci-bloom.png",
  "./public/images/perfumes/gucci-guilty.jpg",
  "./public/images/perfumes/dior-sauvage.jpg",
  "./public/images/perfumes/dior-miss.jpg",
  "./public/images/perfumes/dior-jadore.jpg?v=2",
  "./public/images/perfumes/armani-acqua.jpg",
  "./public/images/perfumes/armani-si.jpg",
  "./public/images/perfumes/armani-code.jpg?v=2"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (key) { return key !== CACHE; }).map(function (key) {
          return caches.delete(key);
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request).then(function (response) {
      var copy = response.clone();
      caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
      return response;
    }).catch(function () {
      return caches.match(event.request);
    })
  );
});
