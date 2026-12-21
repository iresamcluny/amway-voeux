/* Service Worker minimal : met en cache l'application et les JSON pour consultation hors ligne. */
var CACHE = "amway-voeux-v1";
var ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/style.css",
  "./js/app.js",
  "./data/voeux.json",
  "./data/classements.json",
  "./data/locations.json",
  "./data/photos.json",
  "./data/city_photos.json",
  "./data/meta.json"
];

self.addEventListener("install", function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(c){ return c.addAll(ASSETS); }).then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function(e){
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  // Stratégie network-first uniquement pour les fichiers de l'app (même origine)
  if (url.origin !== location.origin) return;
  e.respondWith(
    fetch(req).then(function(res){
      if (res && res.ok){
        var clone = res.clone();
        caches.open(CACHE).then(function(c){ c.put(req, clone); });
      }
      return res;
    }).catch(function(){
      return caches.match(req).then(function(hit){ return hit || caches.match("./index.html"); });
    })
  );
});
