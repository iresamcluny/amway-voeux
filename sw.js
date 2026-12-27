/* Service Worker minimal : met en cache l'application et les JSON pour consultation hors ligne. */
var CACHE = "amway-voeux-v4";
var ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./favicon.svg",
  "./icones/icone-192.png",
  "./css/style.css",
  "./js/app.js",
  "./data/voeux.json",
  "./data/classements.json",
  "./data/locations.json",
  "./data/photos.json",
  "./data/city_photos.json",
  "./data/meta.json",
  "./data/cout_vie.json"
].concat("ar au br ca cl cn co cz de es fr gb gr hu in it jp kr ma mx my no nz pa pl ro se tn tr us".split(" ").map(function(c){ return "./icones/drapeaux/" + c + ".png"; }));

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
  // Jamais en cache : les avis et l'administration
  if (/\/(api|admin)\//.test(url.pathname)) return;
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
