"use strict";
/* Les données sont dans data/voeux.json et data/classements.json (chargées en fetch : servir via HTTP, voir README). */

var THEME_KEY = "amway-voeux-theme-v1";
function applyTheme(t){
  if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t);
  else document.documentElement.removeAttribute("data-theme");
  var isDark = t === "dark" || (!t && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
  var btn = document.getElementById("themeToggle");
  if (btn){
    btn.setAttribute("aria-checked", isDark ? "true" : "false");
    btn.title = isDark ? "Passer en mode jour" : "Passer en mode nuit";
  }
}
function initTheme(){
  var saved = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch(e){}
  applyTheme(saved);
  var btn = document.getElementById("themeToggle");
  var animT;
  if (btn){
    btn.addEventListener("click", function(ev){
      var cur = document.documentElement.getAttribute("data-theme");
      var isDark = cur === "dark" || (!cur && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
      var next = isDark ? "light" : "dark";
      try { localStorage.setItem(THEME_KEY, next); } catch(e){}

      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!reduce && document.startViewTransition){
        var rect = btn.getBoundingClientRect();
        var x = ev && ev.clientX ? ev.clientX : rect.left + rect.width / 2;
        var y = ev && ev.clientY ? ev.clientY : rect.top + rect.height / 2;
        var endR = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
        var vt = document.startViewTransition(function(){ applyTheme(next); });
        vt.ready.then(function(){
          document.documentElement.animate(
            { clipPath: ["circle(0px at " + x + "px " + y + "px)", "circle(" + endR + "px at " + x + "px " + y + "px)"] },
            { duration: 480, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" }
          );
        }).catch(function(){});
      } else {
        document.documentElement.classList.add("theme-anim");
        applyTheme(next);
        clearTimeout(animT);
        animT = setTimeout(function(){ document.documentElement.classList.remove("theme-anim"); }, 420);
      }
    });
  }
}
initTheme();

Promise.all([
  fetch("data/voeux.json").then(function(r){ if (!r.ok) throw new Error("HTTP " + r.status + " sur voeux.json"); return r.json(); }),
  fetch("data/classements.json").then(function(r){ return r.ok ? r.json() : []; }).catch(function(){ return []; }),
  fetch("data/photos.json").then(function(r){ return r.ok ? r.json() : {}; }).catch(function(){ return {}; }),
  fetch("data/locations.json").then(function(r){ return r.ok ? r.json() : {}; }).catch(function(){ return {}; }),
  fetch("data/city_photos.json").then(function(r){ return r.ok ? r.json() : {}; }).catch(function(){ return {}; }),
  fetch("data/meta.json").then(function(r){ return r.ok ? r.json() : null; }).catch(function(){ return null; })
])
  .then(function(res){ main(res[0], res[1] || [], res[2] || {}, res[3] || {}, res[4] || {}, res[5]); })
  .catch(function(e){
    document.getElementById("list").textContent = "Impossible de charger data/voeux.json (" + e.message + "). Servez le dossier avec un serveur HTTP : voir le README.";
  });

function main(D, CL_RAW, PHOTOS, LOCATIONS, CITY_PHOTOS, META){
var BY = {}; D.forEach(function(d){ BY[d.id] = d; });
function getPhoto(d){ return (d && d.e && PHOTOS[d.e]) ? PHOTOS[d.e] : null; }
function getLoc(d){
  if (!d) return null;
  var key = (d.e || "").trim() + "|" + (d.v || "").trim() + "|" + (d.p || "").trim();
  return LOCATIONS[key] || null;
}
function getCityPhoto(d){
  if (!d) return null;
  var key = (d.e || "").trim() + "|" + (d.v || "").trim() + "|" + (d.p || "").trim();
  return CITY_PHOTOS[key] || null;
}
function osmEmbedUrl(loc){
  // Zoom large pour situer la ville dans le pays / la région
  var dLat = loc.level === "country" ? 6.0 : 3.2;
  var dLon = loc.level === "country" ? 8.0 : 4.8;
  var minLon = (loc.lon - dLon).toFixed(4);
  var minLat = Math.max(-85, loc.lat - dLat).toFixed(4);
  var maxLon = (loc.lon + dLon).toFixed(4);
  var maxLat = Math.min(85, loc.lat + dLat).toFixed(4);
  return "https://www.openstreetmap.org/export/embed.html?bbox=" + minLon + "%2C" + minLat + "%2C" + maxLon + "%2C" + maxLat + "&layer=mapnik&marker=" + loc.lat + "%2C" + loc.lon;
}
function osmLinkUrl(loc){
  var z = loc.level === "country" ? 5 : 6;
  return "https://www.openstreetmap.org/?mlat=" + loc.lat + "&mlon=" + loc.lon + "#map=" + z + "/" + loc.lat + "/" + loc.lon;
}

function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
function norm(s){ return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase(); }
function fmtN(n){ return n.toLocaleString("fr-FR"); }
function linkify(s){
  return esc(s).replace(/((?:https?:\/\/|www\.)[^\s<]+[^\s<.,;:)\]"'])/g, function(u){
    var href = u.indexOf("http") === 0 ? u : "https://" + u;
    return '<a href="' + href + '" target="_blank" rel="noopener">' + u + '</a>';
  });
}
function wikiUrl(name){
  return "https://fr.wikipedia.org/wiki/" + encodeURIComponent(String(name).trim().replace(/\s+/g, "_"));
}
function schoolWikiUrl(d){
  var ph = getPhoto(d);
  if (ph && ph.wiki) return ph.wiki;
  return "https://fr.wikipedia.org/wiki/Sp%C3%A9cial:Recherche?search=" + encodeURIComponent(String(d.e || "").trim());
}
function classifyBudgetEur(raw){
  var s = norm(raw || "").trim();
  if (!s) return "Non précisé";
  if (/^(0|0\s*eur|0\s*euro|0\s*euros|aucun|aucune|aucuns|gratuit|gratuite|sans frais|exonere)/.test(s)) return "0 € (gratuit)";
  if (/\b(0\s*€|0\s*eur|0\s*euro|aucun frais|pas de frais|exemption|exoneration totale)\b/.test(s)) return "0 € (gratuit)";
  var rate = 1.0;
  if (/\b(aud|austral)/.test(s)) rate = 0.60;
  else if (/\b(cad|canad)/.test(s)) rate = 0.67;
  else if (/\b(nzd|neo[- ]zeland)/.test(s)) rate = 0.55;
  else if (/\b(usd|us\b|americain|etat-unis|etats-unis)/.test(s) || /\$/.test(s)) rate = 0.92;
  else if (/\b(gbp|livre)\b/.test(s) || /£/.test(s)) rate = 1.17;
  var cleaned = s.replace(/\b20\d{2}\b/g, "");
  var nums = (cleaned.match(/\d[\d\s.,]*/g) || []).map(function(m){
    return parseFloat(m.replace(/\s+/g, "").replace(",", "."));
  }).filter(function(n){ return !isNaN(n) && n > 0; });
  if (!nums.length) return "Non précisé";
  var eur = Math.max.apply(null, nums) * rate;
  if (eur <= 0) return "0 € (gratuit)";
  if (eur < 2000) return "< 2 000 €";
  if (eur <= 10000) return "2 000 – 10 000 €";
  return "> 10 000 €";
}
function classifyLangTest(raw){
  var s = norm(raw || "").trim();
  if (!s) return ["Non précisé"];
  var out = [];
  if (/\b(aucun|pas de test|sans test|non requis|pas obligatoire|pas necessaire|aucune certification|aucun diplome)\b/.test(s)){
    out.push("Aucun test requis");
  }
  if (/\btoeic\b/.test(s)) out.push("TOEIC suffisant");
  if (/\b(ielts|toefl)\b/.test(s)) out.push("IELTS / TOEFL requis");
  if (/\b(testdaf|goethe|dele|siele|jlpt|hsk|cambridge|dalf|delf|celi|cils|tcf|tef|duolingo)\b/.test(s)){
    out.push("Autre certification");
  }
  if (!out.length) out.push("Non précisé");
  return out;
}

/* Indexation des classements historiques */
var ETAPE_ORDER = {"2A": 1, "2B": 2, "1A": 3};
var HIST = {};
CL_RAW.forEach(function(r){
  if (!Array.isArray(r.voeu_ids)) return;
  r.voeu_ids.forEach(function(vid){
    if (!HIST[vid]) HIST[vid] = [];
    HIST[vid].push(r);
  });
});
Object.keys(HIST).forEach(function(vid){
  HIST[vid].sort(function(a, b){
    if (a.annee !== b.annee) return b.annee.localeCompare(a.annee);
    return (ETAPE_ORDER[a.etape] || 9) - (ETAPE_ORDER[b.etape] || 9);
  });
});

function latestHist(d){
  var list = d.hist || [];
  for (var i = 0; i < list.length; i++){
    if (list[i].rang_max != null) return list[i];
  }
  return list[0] || null;
}

/* Comparaison du rang utilisateur avec un rang max historique.
   Note : rang 1 = meilleur rang. Être <= rang_max signifie être au-dessus (admissible). */
function rankDiffInfo(rangMax, userRank){
  if (rangMax == null || userRank == null) return null;
  var diff = rangMax - userRank;
  if (diff > 0){
    return { cls: "ok", diff: diff, short: "Au-dessus (+" + diff + " pl.)", label: "Au-dessus du rang max", detail: "+" + diff + " place" + (diff > 1 ? "s" : "") + " de marge" };
  } else if (diff === 0){
    return { cls: "ok", diff: 0, short: "À égalité (0 pl.)", label: "À égalité avec le rang max", detail: "0 place de marge" };
  } else {
    var abs = Math.abs(diff);
    return { cls: "bad", diff: diff, short: "En dessous (−" + abs + " pl.)", label: "En dessous du rang max", detail: "−" + abs + " place" + (abs > 1 ? "s" : "") + " au-delà du dernier admis" };
  }
}

var TS_SHORT = {
  "Reconnaissance académique - semestre":"Semestre d'échange",
  "Reconnaissance académique - 3ème année complète":"3e année complète",
  "Unité d'expertise en contrat de professionnalisation":"Unité d'expertise · contrat pro"
};
var AFF_LABEL = {"1A":"Vœux 1A 2025-26","2A":"Vœux 2A 2026-27","2B":"Vœux 2B 2025-26","2C":"2C 2026-27"};
function yearLabel(y){ return y ? "20" + y.slice(0,2) + "-" + y.slice(2) : ""; }

D.forEach(function(d){
  var parts = [d.full, d.p, d.v, d.e, d.ts, d.tp, d.th.join(" "), d.lg.join(" ")];
  for (var k in d.f) parts.push(d.f[k]);
  d.hay = norm(parts.join(" \n "));
  d.isDD = /double/i.test(d.ts) || /double\s*dipl/i.test(d.t);
  d.fraisCat = classifyBudgetEur(d.f["Frais de scolarité chez partenaire"]);
  d.langTestCats = classifyLangTest(d.f["Tests de langue nécessaire"]);
  d.campus = d.f["Campus 2A"] ? d.f["Campus 2A"].trim() : "";
  d.t = d.t.replace(/\s*_\s*/g, " · ").replace(/\s{2,}/g, " ").trim();
  d.hist = HIST[d.id] || [];
  d.latest = latestHist(d);
});

var paysTotal = new Set(D.map(function(d){ return d.p; })).size;
var sub = document.getElementById("subtitle");
if (sub){
  var metaTxt = (META && META.source && META.updated) ? " · relevés sur " + META.source + " le " + META.updated : "";
  sub.textContent = D.length + " parcours · " + paysTotal + " pays" + metaTxt;
}

/* Profil utilisateur (rang, classement ordonné des favoris, notes, comparateur) */
var OLD_FAV_KEY = "amway-voeux-selection-v1";
var PROFILE_KEY = "amway-voeux-profile-v1";
var ONBOARD_KEY = "amway-voeux-onboarded-v1";
var MAX_CMP = 4;

function loadProfile(){
  var p = { name: "", level: "", rank: null, order: [], hidden: [], notes: {}, compare: [] };
  try {
    var raw = localStorage.getItem(PROFILE_KEY);
    if (raw){
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object"){
        if (typeof parsed.name === "string") p.name = parsed.name.trim().slice(0, 60);
        if (["1A","2A","2B","2C"].indexOf(parsed.level) >= 0) p.level = parsed.level;
        var r = parseInt(parsed.rank, 10);
        p.rank = (!isNaN(r) && r > 0) ? r : null;
        if (Array.isArray(parsed.order)) p.order = parsed.order.map(Number).filter(function(id){ return !!BY[id]; });
        if (Array.isArray(parsed.hidden)) p.hidden = parsed.hidden.map(Number).filter(function(id){ return !!BY[id]; });
        if (parsed.notes && typeof parsed.notes === "object") p.notes = parsed.notes;
        if (Array.isArray(parsed.compare)) p.compare = parsed.compare.map(Number).filter(function(id){ return !!BY[id]; }).slice(0, MAX_CMP);
      }
    } else {
      // Migration depuis l'ancienne sélection simple
      var old = JSON.parse(localStorage.getItem(OLD_FAV_KEY) || "[]");
      if (Array.isArray(old)) p.order = old.map(Number).filter(function(id){ return !!BY[id]; });
    }
  } catch(e){}
  // Dédupliquer l'ordre et masqués
  var seen = new Set();
  p.order = p.order.filter(function(id){ if (seen.has(id)) return false; seen.add(id); return true; });
  var seenH = new Set();
  p.hidden = p.hidden.filter(function(id){ if (seenH.has(id)) return false; seenH.add(id); return true; });
  return p;
}
var profile = loadProfile();
var fav = new Set(profile.order);
var hiddenSet = new Set(profile.hidden);

function saveProfile(){
  fav = new Set(profile.order);
  hiddenSet = new Set(profile.hidden);
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    localStorage.setItem(OLD_FAV_KEY, JSON.stringify(profile.order));
  } catch(e){}
  updateHeaderBadges();
}
var saveProfT;
function saveProfileDebounced(){
  clearTimeout(saveProfT);
  saveProfT = setTimeout(saveProfile, 300);
}
function syncNotePill(id){
  var li = document.querySelector('[data-li="' + id + '"] .r-meta');
  if (!li) return;
  var text = profile.notes[id] ? String(profile.notes[id]).trim() : "";
  var pill = li.querySelector(".note-pill");
  if (text){
    if (!pill){
      pill = document.createElement("span");
      pill.className = "note-pill";
      pill.textContent = "Note";
      li.appendChild(pill);
    }
    pill.title = text;
  } else if (pill){
    pill.remove();
  }
}

function updateHeaderBadges(){
  var pb = document.getElementById("profileBtnLabel");
  if (pb){
    var parts = [];
    parts.push(profile.name ? profile.name : "Profil");
    if (profile.rank != null) parts.push("#" + profile.rank);
    pb.textContent = parts.join(" · ");
  }
  var cc = document.getElementById("cmpCount");
  if (cc){ cc.textContent = profile.compare.length; cc.hidden = !profile.compare.length; }
}

function accessCat(d){
  if (!d.latest || d.latest.rang_max == null) return "Sans historique";
  if (profile.rank == null) return "Rang non saisi";
  return profile.rank <= d.latest.rang_max ? "Dans les rangs" : "Hors rang";
}

var FACETS = [
  {k:"acc", label:"Accessibilité (vs mon rang)", get:function(d){return [accessCat(d)];}, order:["Dans les rangs","Hors rang","Sans historique","Rang non saisi"]},
  {k:"aff", label:"Affectation", get:function(d){return d.aff;}, fmt:function(v){return AFF_LABEL[v]||v;}, order:["1A","2A","2B","2C"]},
  {k:"p", label:"Pays", get:function(d){return [d.p];}, show:8},
  {k:"ts", label:"Type de parcours suivi", get:function(d){return [d.ts];}},
  {k:"dd", label:"Double diplôme", get:function(d){return [d.isDD ? "Oui" : "Non"];}, order:["Oui","Non"]},
  {k:"lg", label:"Langue d'enseignement", get:function(d){return d.lg;}},
  {k:"ltest", label:"Test de langue requis", get:function(d){return d.langTestCats;}, order:["Aucun test requis","TOEIC suffisant","IELTS / TOEFL requis","Autre certification","Non précisé"]},
  {k:"th", label:"Thème", get:function(d){return d.th;}, show:8},
  {k:"frais", label:"Budget frais estimé (€)", get:function(d){return [d.fraisCat];}, order:["0 € (gratuit)","< 2 000 €","2 000 – 10 000 €","> 10 000 €","Non précisé"]},
  {k:"s", label:"Nombre de semestres", get:function(d){return d.s ? [String(d.s)] : [];}, fmt:function(v){return v + " semestre" + (v > 1 ? "s" : "");}, order:["1","2","3","4"], fold:true},
  {k:"y", label:"Année de départ", get:function(d){return [d.y];}, fmt:yearLabel, order:["2627","2728"], fold:true},
  {k:"campus", label:"Campus 2A", get:function(d){return d.campus ? [d.campus] : [];}, fold:true},
  {k:"tp", label:"Type de parcours", get:function(d){return [d.tp];}, fold:true}
];

var state = {q:"", dest:"all", onlyFav:false, showHidden:false, sharedSel:null, sort:"pays", cur:null, sel:{}, expanded:{}};
FACETS.forEach(function(f){ state.sel[f.k] = new Set(); });
var current = [];

/* Sauvegarde / restauration des filtres dans l'URL */
function syncUrl(){
  var params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  if (state.dest !== "all") params.set("dest", state.dest);
  if (state.onlyFav) params.set("fav", "1");
  if (state.sort !== "pays") params.set("sort", state.sort);
  FACETS.forEach(function(f){
    var arr = Array.from(state.sel[f.k]);
    if (arr.length) params.set("f_" + f.k, arr.join("|"));
  });
  var qs = params.toString();
  var newUrl = location.pathname + (qs ? "?" + qs : "") + location.hash;
  try { history.replaceState(null, "", newUrl); } catch(e){}
}

function loadFiltersFromUrl(){
  var params = new URLSearchParams(location.search);
  var q = params.get("q");
  if (q){ state.q = q; document.getElementById("q").value = q; }
  var dest = params.get("dest");
  if (dest === "fr" || dest === "ext") state.dest = dest;
  if (params.get("fav") === "1") state.onlyFav = true;
  var selParam = params.get("sel");
  if (selParam){
    var ids = selParam.split(",").map(Number).filter(function(id){ return !!BY[id]; });
    if (ids.length) state.sharedSel = ids;
  }
  var sort = params.get("sort");
  if (sort && ["pays","places","rang_asc","rang_desc","nom","site"].indexOf(sort) >= 0){
    state.sort = sort;
    document.getElementById("sort").value = sort;
  }
  FACETS.forEach(function(f){
    var val = params.get("f_" + f.k);
    if (val){
      val.split("|").forEach(function(v){ if (v) state.sel[f.k].add(v); });
    }
  });
}

function matches(d, except){
  if (state.sharedSel && state.sharedSel.indexOf(d.id) < 0) return false;
  if (!state.showHidden && !state.sharedSel && hiddenSet.has(d.id)) return false;
  if (state.onlyFav && !fav.has(d.id)) return false;
  if (state.dest === "fr" && d.p !== "France") return false;
  if (state.dest === "ext" && d.p === "France") return false;
  if (state.q){
    var toks = norm(state.q).split(/\s+/).filter(Boolean);
    for (var i = 0; i < toks.length; i++) if (d.hay.indexOf(toks[i]) < 0) return false;
  }
  for (var j = 0; j < FACETS.length; j++){
    var f = FACETS[j]; if (f.k === except) continue;
    var s = state.sel[f.k]; if (!s.size) continue;
    var vals = f.get(d), ok = false;
    for (var m = 0; m < vals.length; m++) if (s.has(vals[m])) { ok = true; break; }
    if (!ok) return false;
  }
  return true;
}

var ALLVALS = {};
function computeAllVals(){
  FACETS.forEach(function(f){
    var c = {}; D.forEach(function(d){ f.get(d).forEach(function(v){ c[v] = (c[v]||0) + 1; }); });
    var keys = Object.keys(c);
    if (f.order) keys.sort(function(a,b){ return f.order.indexOf(a) - f.order.indexOf(b); });
    else keys.sort(function(a,b){ return c[b] - c[a] || a.localeCompare(b, "fr"); });
    ALLVALS[f.k] = keys;
  });
}
computeAllVals();

function renderRankQuick(){
  var el = document.getElementById("rankQuick");
  if (!el) return;
  if (profile.rank != null){
    el.className = "rank-quick";
    el.innerHTML = '<span>Mon rang : <b>' + esc(fmtN(profile.rank)) + '</b></span><button type="button" class="linkbtn" id="editRankQuick">Modifier</button>';
  } else {
    el.className = "rank-quick empty";
    el.innerHTML = '<span>Rang non renseigné</span><button type="button" class="linkbtn" id="editRankQuick">Saisir</button>';
  }
  document.getElementById("editRankQuick").addEventListener("click", openProfileModal);
}

function renderFacets(){
  renderRankQuick();
  var h = "";
  FACETS.forEach(function(f){
    if (f.k === "acc" && profile.rank == null) return; // affiché seulement si un rang est renseigné
    var pool = D.filter(function(d){ return matches(d, f.k); });
    var cnt = {}; pool.forEach(function(d){ f.get(d).forEach(function(v){ cnt[v] = (cnt[v]||0) + 1; }); });
    var keys = ALLVALS[f.k];
    if (!keys.length) return;
    var lim = f.show && !state.expanded[f.k] ? f.show : keys.length;
    var shown = keys.filter(function(v, i){ return i < lim || state.sel[f.k].has(v); });
    var inner = "";
    if (f.k === "p"){
      inner += '<div class="seg" role="group" aria-label="Destination">' +
        [["all","Toutes"],["fr","France"],["ext","Étranger"]].map(function(o){
          return '<button type="button" data-dest="' + o[0] + '" aria-pressed="' + (state.dest === o[0]) + '">' + o[1] + '</button>';
        }).join("") + '</div>';
    }
    shown.forEach(function(v){
      var n = cnt[v] || 0, on = state.sel[f.k].has(v), id = "f-" + f.k + "-" + keys.indexOf(v);
      inner += '<label class="opt' + (n ? "" : " zero") + '" for="' + id + '"><input type="checkbox" id="' + id + '" data-f="' + f.k + '" data-v="' + esc(v) + '"' + (on ? " checked" : "") + '>' +
           '<span class="lab">' + esc(f.fmt ? f.fmt(v) : v) + '</span><span class="cnt">' + n + '</span></label>';
    });
    if (f.show && keys.length > f.show){
      inner += '<button type="button" class="linkbtn more" data-more="' + f.k + '">' + (state.expanded[f.k] ? "Afficher moins" : "Afficher les " + keys.length) + '</button>';
    }
    if (f.fold){
      var hasSel = state.sel[f.k].size > 0;
      var badge = hasSel ? ' <span class="num" style="color:var(--accent);font-size:12px">(' + state.sel[f.k].size + ')</span>' : '';
      h += '<details class="facet-det"' + (hasSel ? " open" : "") + '><summary><span>' + esc(f.label) + badge + '</span></summary><div class="facet-body">' + inner + '</div></details>';
    } else {
      h += '<div class="facet"><h3>' + esc(f.label) + '</h3>' + inner + '</div>';
    }
  });
  document.getElementById("facets").innerHTML = h;
}

function activeChips(){
  var c = [];
  if (state.q) c.push({t:"« " + state.q + " »", act:"q"});
  if (state.onlyFav) c.push({t:"Ma sélection", act:"fav"});
  if (state.dest !== "all") c.push({t:state.dest === "fr" ? "France" : "Étranger", act:"dest"});
  FACETS.forEach(function(f){ state.sel[f.k].forEach(function(v){ c.push({t:f.label + " : " + (f.fmt ? f.fmt(v) : v), act:"f", f:f.k, v:v}); }); });
  return c;
}

function sortList(a){
  var s = state.sort;
  a.sort(function(x, y){
    if (s === "pays") return x.p.localeCompare(y.p, "fr") || x.t.localeCompare(y.t, "fr");
    if (s === "places") return (y.pl||0) - (x.pl||0) || x.t.localeCompare(y.t, "fr");
    if (s === "rang_asc"){
      var ax = x.latest && x.latest.rang_max != null ? x.latest.rang_max : 999999;
      var ay = y.latest && y.latest.rang_max != null ? y.latest.rang_max : 999999;
      return ax - ay || x.t.localeCompare(y.t, "fr");
    }
    if (s === "rang_desc"){
      var bx = x.latest && x.latest.rang_max != null ? x.latest.rang_max : -1;
      var by = y.latest && y.latest.rang_max != null ? y.latest.rang_max : -1;
      return by - bx || x.t.localeCompare(y.t, "fr");
    }
    if (s === "nom") return x.t.localeCompare(y.t, "fr");
    return x.id - y.id;
  });
  return a;
}

var STAR = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6-4.5-4.2 6.1-.8z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
var CMP_ICO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/></svg>';

function hlText(str){
  var s = String(str || "");
  if (!state.q) return esc(s);
  var toks = norm(state.q).split(/\s+/).filter(function(t){ return t.length >= 2; });
  if (!toks.length) return esc(s);
  var ns = norm(s);
  var ranges = [];
  toks.forEach(function(tok){
    var idx = 0;
    while ((idx = ns.indexOf(tok, idx)) >= 0){
      ranges.push([idx, idx + tok.length]);
      idx += tok.length;
    }
  });
  if (!ranges.length) return esc(s);
  ranges.sort(function(a, b){ return a[0] - b[0]; });
  var merged = [ranges[0]];
  for (var i = 1; i < ranges.length; i++){
    var last = merged[merged.length - 1];
    if (ranges[i][0] <= last[1]) last[1] = Math.max(last[1], ranges[i][1]);
    else merged.push(ranges[i]);
  }
  var out = "", pos = 0;
  merged.forEach(function(r){
    out += esc(s.slice(pos, r[0])) + '<mark class="hl">' + esc(s.slice(r[0], r[1])) + '</mark>';
    pos = r[1];
  });
  out += esc(s.slice(pos));
  return out;
}

function itemHTML(d){
  var meta = '<span class="tag' + (d.isDD ? " dd" : "") + '">' + esc(TS_SHORT[d.ts] || d.ts) + '</span>';
  if (d.s) meta += '<span>' + d.s + ' sem.</span>';
  if (d.pl != null) meta += '<span class="num">' + d.pl + ' place' + (d.pl > 1 ? "s" : "") + '</span>';
  if (d.lg.length) meta += '<span>' + esc(d.lg.join(" / ")) + '</span>';
  d.aff.forEach(function(a){ meta += '<span class="aff" title="' + esc(AFF_LABEL[a]||a) + '">' + esc(a) + '</span>'; });
  if (d.latest && d.latest.rang_max != null){
    var rd = rankDiffInfo(d.latest.rang_max, profile.rank);
    meta += '<span class="rank-pill" title="Rang max ' + esc(d.latest.annee + " " + d.latest.etape) + '">Rang max ' + d.latest.rang_max + '</span>';
    if (rd) meta += '<span class="rank-pill ' + rd.cls + '">' + esc(rd.short) + '</span>';
  }
  if (d.latest && d.latest.places != null && d.latest.inscrits != null && d.latest.inscrits < d.latest.places){
    var libres = d.latest.places - d.latest.inscrits;
    meta += '<span class="tension-pill" title="' + d.latest.inscrits + ' inscrits pour ' + d.latest.places + ' places en ' + esc(d.latest.annee) + '">Non complet (' + libres + ' libre' + (libres > 1 ? "s" : "") + ')</span>';
  }
  if (profile.notes[d.id] && String(profile.notes[d.id]).trim()){
    meta += '<span class="note-pill" title="' + esc(profile.notes[d.id]) + '">Note</span>';
  }
  var on = fav.has(d.id);
  var isHid = hiddenSet.has(d.id);
  var inCmp = profile.compare.indexOf(d.id) >= 0;
  var ordIdx = profile.order.indexOf(d.id);
  var ph = getPhoto(d);
  var thumb = ph && ph.img ? '<img class="r-thumb logo-mode" src="' + esc(ph.img) + '" alt="' + esc(ph.alt || d.e) + '" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : '';
  return '<li class="item' + (state.cur === d.id ? " cur" : "") + (isHid ? " is-hidden" : "") + '" data-li="' + d.id + '">' +
    thumb +
    '<button type="button" class="row" data-id="' + d.id + '">' +
      '<span class="r-title">' + (ordIdx >= 0 ? '<span class="aff" style="margin-right:6px">#' + (ordIdx + 1) + '</span>' : '') + hlText(d.t) + '</span>' +
      '<span class="r-sub">' + hlText([d.e, d.v + (state.sort === "pays" ? "" : ", " + d.p)].filter(Boolean).join(" · ")) + '</span>' +
      '<span class="r-meta">' + meta + '</span>' +
    '</button>' +
    '<div class="row-acts">' +
      '<button type="button" class="star" data-star="' + d.id + '" aria-pressed="' + on + '" aria-label="' + (on ? "Retirer de ma sélection" : "Ajouter à ma sélection") + '" title="' + (on ? "Retirer de ma sélection" : "Ajouter à ma sélection") + '">' + STAR + '</button>' +
      '<button type="button" class="row-cmp" data-cmp="' + d.id + '" aria-pressed="' + inCmp + '" aria-label="' + (inCmp ? "Retirer du comparateur" : "Ajouter au comparateur") + '" title="' + (inCmp ? "Retirer du comparateur" : "Ajouter au comparateur") + '">' + CMP_ICO + '</button>' +
    '</div></li>';
}

function renderList(){
  current = sortList(D.filter(function(d){ return matches(d); }));
  var places = 0, pays = new Set();
  current.forEach(function(d){ places += d.pl || 0; pays.add(d.p); });
  document.getElementById("stats").innerHTML =
    '<span><b>' + current.length + '</b>vœu' + (current.length > 1 ? "x" : "") + '</span>' +
    '<span><b>' + fmtN(places) + '</b>places</span>' +
    '<span><b>' + pays.size + '</b>pays</span>';
  var ch = activeChips();
  document.getElementById("chips").innerHTML = ch.map(function(c, i){
    return '<button type="button" class="chip" data-chip="' + i + '" aria-label="Retirer le filtre ' + esc(c.t) + '">' + esc(c.t) +
      '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2"/></svg></button>';
  }).join("");
  document.getElementById("chips").hidden = !ch.length;
  var nA = ch.length;
  document.getElementById("nActive").textContent = nA ? "(" + nA + ")" : "";
  document.getElementById("reset").disabled = !nA;

  var h = "";
  if (state.sharedSel){
    h += '<div class="shared-banner">' +
         '<span>Affichage d\'une <b>sélection partagée</b> (' + state.sharedSel.length + ' vœux)</span>' +
         '<span style="display:flex;gap:6px"><button class="btn" type="button" data-adopt-shared>Importer</button><button class="btn" type="button" data-clear-shared>Fermer</button></span>' +
         '</div>';
  }
  if (!current.length){
    h += '<div class="empty"><p>Aucun vœu ne correspond à ces critères.</p><button class="btn" type="button" data-reset>Effacer les filtres</button></div>';
  } else if (state.sort === "pays"){
    var g = null, buf = [];
    var flush = function(){ if (g !== null){ h += '<div class="group"><span>' + esc(g) + '</span><span>' + buf.length + '</span></div><ul class="items">' + buf.map(itemHTML).join("") + '</ul>'; } };
    current.forEach(function(d){ if (d.p !== g){ flush(); g = d.p; buf = []; } buf.push(d); });
    flush();
  } else {
    h += '<ul class="items" style="padding-top:8px">' + current.map(itemHTML).join("") + '</ul>';
  }
  document.getElementById("list").innerHTML = h;
  document.getElementById("favCount").textContent = fav.size;
  var fb = document.getElementById("favFilter");
  fb.setAttribute("aria-pressed", state.onlyFav); fb.classList.toggle("on", state.onlyFav);
  var hf = document.getElementById("hiddenFilter");
  if (hf){
    hf.hidden = !hiddenSet.size;
    document.getElementById("hiddenCount").textContent = hiddenSet.size;
    hf.setAttribute("aria-pressed", state.showHidden);
    hf.classList.toggle("on", state.showHidden);
  }
  document.getElementById("copyFav").hidden = !fav.size;
}

function render(){
  renderFacets();
  renderList();
  syncUrl();
}

/* Fiche détaillée */
var LONG = ["Description Parcours/Description Programme","Procédure de sélection","Particularités","Diplôme(s) obtenu(s)","Tests de langue nécessaire","Frais de scolarité chez partenaire","Autres possibilités de financement"];
var SEC_TITLE = {
  "Description Parcours/Description Programme":"Description du programme",
  "Procédure de sélection":"Procédure de sélection",
  "Particularités":"Particularités",
  "Diplôme(s) obtenu(s)":"Diplôme(s) obtenu(s)",
  "Tests de langue nécessaire":"Tests de langue",
  "Frais de scolarité chez partenaire":"Frais de scolarité chez le partenaire",
  "Autres possibilités de financement":"Autres possibilités de financement"
};
var LINKS = [["Site web établissement partenaire","Site de l'établissement partenaire"],["Site web du parcours","Site du parcours"],["Lien présentations","Présentations Arts et Métiers"]];
var USED = ["Parcours","Campus 2A","Début du séjour d'études","Responsable parcours","Responsable(s) Admin"].concat(LONG, LINKS.map(function(l){return l[0];}));

function fmtDate(s){
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)){ var p = s.split("-"); return new Date(+p[0], +p[1]-1, +p[2]).toLocaleDateString("fr-FR", {day:"numeric", month:"long", year:"numeric"}); }
  return s;
}
function people(s){
  var out = [], re = /([^\/,;()\n]+?)\s*\(([^()\s]+@[^()\s]+)\)/g, m;
  while ((m = re.exec(s))) out.push({n:m[1].trim(), e:m[2]});
  return out.length ? out : null;
}

function renderDetail(){
  var el = document.getElementById("detail");
  var d = BY[state.cur];
  if (!d){
    el.innerHTML = '<div class="d-inner"><p class="hint">Choisissez un vœu dans la liste pour afficher sa fiche complète.</p></div>';
    return;
  }
  var f = d.f, idx = current.indexOf(d), on = fav.has(d.id), isHid = hiddenSet.has(d.id), inCmp = profile.compare.indexOf(d.id) >= 0;
  var curNote = profile.notes[d.id] ? String(profile.notes[d.id]) : "";
  var hasNote = !!curNote.trim();
  var h = '<div class="d-inner">';
  h += '<div class="d-bar">' +
       '<button class="btn close-detail" type="button" data-close>← Liste</button>' +
       '<button class="btn' + (on ? " on" : "") + '" type="button" data-star="' + d.id + '" aria-pressed="' + on + '">' + STAR + (on ? "Dans ma sélection" : "Ajouter") + '</button>' +
       '<button class="btn' + (inCmp ? " cmp-on" : "") + '" type="button" data-cmp="' + d.id + '" aria-pressed="' + inCmp + '">' + (inCmp ? "✓ Comparé" : "Comparer") + '</button>' +
       '<button class="btn' + (hasNote ? " note-on" : "") + '" type="button" data-note-toggle="' + d.id + '" aria-expanded="' + hasNote + '">' + (hasNote ? "Note ✓" : "Note") + '</button>' +
       '<button class="btn' + (isHid ? " hide-on" : "") + '" type="button" data-hide="' + d.id + '" aria-pressed="' + isHid + '" title="Masquer ce vœu de la liste principale">' + (isHid ? "Réafficher" : "Masquer") + '</button>' +
       '<button class="btn" type="button" data-copy="' + d.id + '">Copier</button>' +
       '<span class="sp"></span>' +
       '<button class="btn" type="button" data-step="-1"' + (idx > 0 ? "" : " disabled") + ' aria-label="Vœu précédent">←</button>' +
       '<span class="hint num">' + (idx >= 0 ? (idx + 1) + " / " + current.length : "hors filtre") + '</span>' +
       '<button class="btn" type="button" data-step="1"' + (idx >= 0 && idx < current.length - 1 ? "" : " disabled") + ' aria-label="Vœu suivant">→</button>' +
       '</div>';
  h += '<div class="d-note-box" id="dNoteBox"' + (hasNote ? '' : ' hidden') + '>' +
       '<div class="d-note-head"><span>Ma note personnelle (locale)</span>' +
       '<button class="linkbtn" type="button" data-note-clear="' + d.id + '">Effacer</button></div>' +
       '<textarea id="dNoteInput" data-detail-note="' + d.id + '" placeholder="Écrivez une note sur ce vœu (même sans l\'ajouter à votre sélection)…">' + esc(curNote) + '</textarea>' +
       '</div>';
  h += '<p class="eyebrow">Vœu n° ' + d.id + ' sur le site · départ ' + esc(yearLabel(d.y)) + '</p>';
  h += '<h2 class="d-title">' + esc(d.t) + '</h2>';
  h += '<p class="d-where"><b>' + esc(d.e) + '</b>' + (d.v ? " · " + esc(d.v) : "") + " · " + esc(d.p) + '</p>';

  // Aperçu carte (ville dans le pays) + photo cliquable du lieu
  var loc = getLoc(d);
  var cp = getCityPhoto(d);
  var schoolWiki = schoolWikiUrl(d);
  var countCards = (loc ? 1 : 0) + (cp && cp.img ? 1 : 0);
  if (countCards){
    var gridCls = countCards === 2 ? "media-grid" : "media-grid single";
    h += '<div class="' + gridCls + '">';
    if (loc){
      h += '<figure class="map-card">' +
           '<iframe class="map-frame" loading="lazy" title="Carte : ' + esc(loc.label) + '" src="' + esc(osmEmbedUrl(loc)) + '"></iframe>' +
           '<figcaption><span>' + esc(loc.label) + '</span><a href="' + esc(osmLinkUrl(loc)) + '" target="_blank" rel="noopener">OpenStreetMap ↗</a></figcaption>' +
           '</figure>';
    }
    if (cp && cp.img){
      var cpLink = cp.wiki || (d.v ? wikiUrl(d.v) : wikiUrl(d.p));
      h += '<figure class="place-card">' +
           '<a class="place-link" href="' + esc(cpLink) + '" target="_blank" rel="noopener" title="Ouvrir ' + esc(cp.alt || d.v || d.p) + ' sur Wikipédia">' +
           '<img class="place-photo" src="' + esc(cp.img) + '" alt="' + esc(cp.alt || d.v || d.p) + '" loading="lazy" referrerpolicy="no-referrer" onerror="this.closest(\'figure\').hidden=true">' +
           '</a>' +
           '<figcaption><span>' + esc(cp.alt || d.v || d.p) + '</span><a href="' + esc(cpLink) + '" target="_blank" rel="noopener">Wikipédia ↗</a></figcaption>' +
           '</figure>';
    }
    h += '</div>';
  }

  // Liens Wikipédia dans l'ordre exact : Université · Ville · Pays
  var wikiBtns = [];
  if (d.e) wikiBtns.push('<a class="wiki-link" href="' + esc(schoolWiki) + '" target="_blank" rel="noopener">Wikipédia · ' + esc(d.e) + ' ↗</a>');
  if (d.v) wikiBtns.push('<a class="wiki-link" href="' + esc(wikiUrl(d.v)) + '" target="_blank" rel="noopener">Wikipédia · ' + esc(d.v) + ' ↗</a>');
  if (d.p) wikiBtns.push('<a class="wiki-link" href="' + esc(wikiUrl(d.p)) + '" target="_blank" rel="noopener">Wikipédia · ' + esc(d.p) + ' ↗</a>');
  if (wikiBtns.length) h += '<div class="wiki-row">' + wikiBtns.join("") + '</div>';

  // Bandeau comparaison rang utilisateur vs dernier rang max
  if (d.latest && d.latest.rang_max != null){
    var rd = rankDiffInfo(d.latest.rang_max, profile.rank);
    if (rd){
      h += '<div class="rank-banner ' + rd.cls + '">' +
           '<span><b>' + esc(rd.label) + '</b> · ' + esc(rd.detail) + ' (votre rang : <b>#' + esc(fmtN(profile.rank)) + '</b> vs rang max <b>' + d.latest.rang_max + '</b>)</span>' +
           '<span class="hint">' + esc(d.latest.annee + " · " + d.latest.etape) + '</span>' +
           '</div>';
    } else {
      h += '<div class="rank-banner">' +
           '<span>Dernier rang max connu : <b>' + d.latest.rang_max + '</b> (' + esc(d.latest.annee + " · " + d.latest.etape) + ')</span>' +
           '<button type="button" class="linkbtn" data-open-profile>Renseigner mon rang</button>' +
           '</div>';
    }
  }

  var facts = [];
  facts.push(["Places", d.pl != null ? String(d.pl) : "—", true]);
  facts.push(["Semestres", d.s ? String(d.s) : "—", true]);
  if (d.cl) facts.push(["Classement à dépasser", d.cl, true]);
  facts.push(["Type de parcours suivi", d.ts]);
  facts.push(["Type de parcours", d.tp]);
  facts.push(["Affectation", d.aff.map(function(a){ return AFF_LABEL[a]||a; }).join(", ")]);
  facts.push(["Langue d'enseignement", d.lg.join(" / ") || "—"]);
  if (f["Début du séjour d'études"]) facts.push(["Début du séjour", fmtDate(f["Début du séjour d'études"])]);
  if (f["Campus 2A"]) facts.push(["Campus 2A", f["Campus 2A"]]);
  if (f["Frais de scolarité chez partenaire"] && f["Frais de scolarité chez partenaire"].length <= 60) facts.push(["Frais chez le partenaire", f["Frais de scolarité chez partenaire"]]);
  h += '<dl class="facts">' + facts.map(function(x){ return '<div class="fact"><dt>' + esc(x[0]) + '</dt><dd' + (x[2] ? ' class="big"' : '') + '>' + esc(x[1]) + '</dd></div>'; }).join("") + '</dl>';
  if (d.th.length) h += '<div class="themes">' + d.th.map(function(t){ return '<span class="tag">' + esc(t) + '</span>'; }).join("") + '</div>';

  // Tableau complet des classements historiques
  if (d.hist.length){
    h += '<section class="sec"><h3>Classements des années précédentes</h3>' +
         '<div class="tbl-wrap"><table class="hist-tbl"><thead><tr>' +
         '<th>Campagne</th><th class="num">Places</th><th class="num">Inscrits</th><th class="num">Rang min</th><th class="num">Rang max</th>' +
         (profile.rank != null ? '<th>Vs mon rang (#' + esc(fmtN(profile.rank)) + ')</th>' : '') +
         '</tr></thead><tbody>';
    d.hist.forEach(function(r){
      var rd2 = rankDiffInfo(r.rang_max, profile.rank);
      h += '<tr>' +
           '<td>' + esc(r.annee + " · " + r.etape) + '</td>' +
           '<td class="num">' + (r.places != null ? r.places : "—") + '</td>' +
           '<td class="num">' + (r.inscrits != null ? r.inscrits : "—") + '</td>' +
           '<td class="num">' + (r.rang_min != null ? r.rang_min : "—") + '</td>' +
           '<td class="num"><b>' + (r.rang_max != null ? r.rang_max : "—") + '</b></td>' +
           (profile.rank != null ? '<td>' + (rd2 ? '<span class="rank-pill ' + rd2.cls + '">' + esc(rd2.short) + '</span>' : "—") + '</td>' : '') +
           '</tr>';
    });
    h += '</tbody></table></div>' +
         '<p class="hint">Données indicatives issues des campagnes précédentes. Un rang plus petit est meilleur (rang 1 = premier de la promo).</p></section>';
  }

  if (f["Parcours"]){
    h += '<h3 class="sec" style="border:0;padding:0;margin:14px 0 8px;font:600 15px/1.2 var(--f-display)">Déroulé du parcours</h3><ol class="steps">' +
      f["Parcours"].split("=>").map(function(s){ s = s.trim(); var ext = !/Arts et Métiers|ENSAM/i.test(s); return '<li' + (ext ? ' class="ext"' : '') + '><span>' + esc(s) + '</span></li>'; }).join("") + '</ol>';
  }

  LONG.forEach(function(k){
    var v = f[k]; if (!v) return;
    if (k === "Frais de scolarité chez partenaire" && v.length <= 60) return;
    h += '<section class="sec"><h3>' + esc(SEC_TITLE[k]) + '</h3><p>' + linkify(v) + '</p></section>';
  });

  var ppl = [["Responsable parcours","Responsable du parcours"],["Responsable(s) Admin","Responsable(s) administratif(s)"]];
  var ch = "";
  ppl.forEach(function(p){
    var v = f[p[0]]; if (!v) return;
    var list = people(v);
    if (list) list.forEach(function(x){ ch += '<div class="contact"><small>' + esc(p[1]) + '</small><span>' + esc(x.n) + ' · <a href="mailto:' + esc(x.e) + '">' + esc(x.e) + '</a></span></div>'; });
    else ch += '<div class="contact"><small>' + esc(p[1]) + '</small><span>' + linkify(v) + '</span></div>';
  });
  if (ch) h += '<section class="sec"><h3>Contacts</h3><div class="contacts">' + ch + '</div></section>';

  var lk = "";
  LINKS.forEach(function(l){ var v = f[l[0]]; if (v) lk += '<div><small>' + esc(l[1]) + '</small>' + linkify(v) + '</div>'; });
  if (d.e) lk += '<div><small>Wikipédia (université)</small><a href="' + esc(schoolWiki) + '" target="_blank" rel="noopener">' + esc(schoolWiki) + '</a></div>';
  if (d.v) lk += '<div><small>Wikipédia (ville)</small><a href="' + esc(wikiUrl(d.v)) + '" target="_blank" rel="noopener">' + esc(wikiUrl(d.v)) + '</a></div>';
  if (d.p) lk += '<div><small>Wikipédia (pays)</small><a href="' + esc(wikiUrl(d.p)) + '" target="_blank" rel="noopener">' + esc(wikiUrl(d.p)) + '</a></div>';
  if (lk) h += '<section class="sec"><h3>Liens</h3><div class="links">' + lk + '</div></section>';

  Object.keys(f).forEach(function(k){
    if (USED.indexOf(k) >= 0) return;
    h += '<section class="sec"><h3>' + esc(k) + '</h3><p>' + linkify(f[k]) + '</p></section>';
  });
  h += '<p class="hint" style="margin-top:18px">Intitulé exact sur le site : ' + esc(d.full) + '</p>';
  h += '</div>';
  el.innerHTML = h;
  el.scrollTop = 0;
}

/* Modale Profil & Classement */
function renderProfileModal(){
  var body = document.getElementById("profileBody");
  var within = 0, totalHist = 0;
  if (profile.rank != null){
    D.forEach(function(d){
      if (d.latest && d.latest.rang_max != null){
        totalHist++;
        if (profile.rank <= d.latest.rang_max) within++;
      }
    });
  }
  var h = '<div class="prof-grid">';
  h += '<div class="prof-box">' +
       '<h3>Mon profil &amp; classement</h3>' +
       '<form class="rank-form" id="rankForm">' +
       '<input type="text" id="nameInput" maxlength="60" placeholder="Nom / prénom" value="' + esc(profile.name || "") + '" aria-label="Mon nom">' +
       '<input type="number" id="rankInput" min="1" max="5000" step="1" placeholder="Rang (ex. 350)" value="' + (profile.rank != null ? profile.rank : "") + '" aria-label="Mon rang">' +
       '<button class="btn primary" type="submit">Enregistrer</button>' +
       (profile.rank != null || profile.name ? '<button class="btn" type="button" id="rankClear">Effacer</button>' : '') +
       '</form>' +
       '<p class="hint" style="margin:0">' + (profile.rank != null ? (within + " / " + totalHist + " vœux avec historique sont dans vos rangs (≤ rang max).") : "Saisissez votre rang pour voir l'écart sur chaque vœu.") + '</p>' +
       '</div>';

  h += '<div class="prof-box">' +
       '<h3>Sauvegarde &amp; export</h3>' +
       '<div class="export-row">' +
       '<button class="btn" type="button" id="shareSel">Partager sélection</button>' +
       '<button class="btn" type="button" id="expJson">Exporter JSON</button>' +
       '<button class="btn" type="button" id="expCsv">Exporter CSV</button>' +
       '<button class="btn" type="button" id="impJson">Importer JSON</button>' +
       '<button class="btn" type="button" id="profCopy">Copier texte</button>' +
       '</div>' +
       '<p class="hint" style="margin:0">Exportez ou partagez votre sélection par lien (?sel=...) pour la montrer à un parrain ou un ami.</p>' +
       '</div>';
  h += '</div>';

  h += '<div><h3 style="font:600 16px/1.2 var(--f-display);margin:0 0 10px">Classement de mes vœux (' + profile.order.length + ')</h3>';
  if (!profile.order.length){
    h += '<p class="hint">Aucun vœu dans votre sélection pour l\'instant. Cliquez sur l\'étoile d\'un vœu dans la liste pour l\'ajouter ici.</p>';
  } else {
    h += '<ol class="pref-list">';
    profile.order.forEach(function(id, i){
      var d = BY[id]; if (!d) return;
      var rd = d.latest && d.latest.rang_max != null ? rankDiffInfo(d.latest.rang_max, profile.rank) : null;
      var inCmp = profile.compare.indexOf(id) >= 0;
      var note = profile.notes[id] || "";
      h += '<li class="pref-item" draggable="true" data-pref="' + id + '">' +
           '<span class="pref-drag" aria-hidden="true" title="Glisser pour réordonner">⠿</span>' +
           '<div class="pref-num">' + (i + 1) + '</div>' +
           '<div class="pref-main">' +
             '<button type="button" class="pref-title" data-pref-open="' + id + '">' + esc(d.t) + '</button>' +
             '<div class="pref-meta">' +
               '<span>' + esc(d.e + (d.v ? " · " + d.v : "") + " · " + d.p) + '</span>' +
               (d.pl != null ? '<span class="num">' + d.pl + ' pl.</span>' : '') +
               (d.latest && d.latest.rang_max != null ? '<span class="rank-pill">Rang max ' + d.latest.rang_max + ' (' + esc(d.latest.annee) + ')</span>' : '') +
               (rd ? '<span class="rank-pill ' + rd.cls + '">' + esc(rd.short) + '</span>' : '') +
             '</div>' +
             '<textarea class="pref-note" data-pref-note="' + id + '" placeholder="Note personnelle (pourquoi ce vœu, points à vérifier…)">' + esc(note) + '</textarea>' +
           '</div>' +
           '<div class="pref-acts">' +
             '<div class="row-btns">' +
               '<button class="btn" type="button" data-pref-move="-1" data-pref-id="' + id + '"' + (i === 0 ? " disabled" : "") + ' title="Monter">↑</button>' +
               '<button class="btn" type="button" data-pref-move="1" data-pref-id="' + id + '"' + (i === profile.order.length - 1 ? " disabled" : "") + ' title="Descendre">↓</button>' +
             '</div>' +
             '<div class="row-btns">' +
               '<button class="btn' + (inCmp ? " cmp-on" : "") + '" type="button" data-pref-cmp="' + id + '" title="Comparer">' + (inCmp ? "✓ Cmp" : "Cmp") + '</button>' +
               '<button class="btn" type="button" data-pref-del="' + id + '" title="Retirer">×</button>' +
             '</div>' +
           '</div>' +
           '</li>';
    });
    h += '</ol>';
  }
  h += '</div>';
  body.innerHTML = h;

  document.getElementById("rankForm").addEventListener("submit", function(e){
    e.preventDefault();
    var nm = document.getElementById("nameInput").value.trim().slice(0, 60);
    var val = parseInt(document.getElementById("rankInput").value, 10);
    profile.name = nm;
    profile.rank = (!isNaN(val) && val > 0) ? val : null;
    saveProfile();
    computeAllVals();
    render();
    renderDetail();
    renderProfileModal();
    toast("Profil enregistré" + (profile.name ? " (" + profile.name + ")" : "") + (profile.rank != null ? " · #" + profile.rank : ""));
  });
  var rc = document.getElementById("rankClear");
  if (rc) rc.addEventListener("click", function(){
    profile.name = "";
    profile.rank = null;
    state.sel.acc.clear();
    saveProfile();
    render();
    renderDetail();
    renderProfileModal();
    toast("Profil réinitialisé");
  });
  document.getElementById("shareSel").addEventListener("click", function(){
    if (!profile.order.length){ toast("Ajoutez d'abord des vœux à votre sélection"); return; }
    var url = location.origin + location.pathname + "?sel=" + profile.order.join(",");
    copy(url, "Lien de sélection copié");
  });
  document.getElementById("expJson").addEventListener("click", exportJSON);
  document.getElementById("expCsv").addEventListener("click", exportCSV);
  document.getElementById("impJson").addEventListener("click", function(){ document.getElementById("importFile").click(); });
  document.getElementById("profCopy").addEventListener("click", function(){ copy(favText(), "Sélection copiée"); });
}

/* Modale Comparateur */
function renderCompareModal(){
  var body = document.getElementById("compareBody");
  var items = profile.compare.map(function(id){ return BY[id]; }).filter(Boolean);
  if (!items.length){
    body.innerHTML = '<p class="hint">Aucun vœu sélectionné pour la comparaison. Cliquez sur « Comparer » dans une fiche ou dans votre profil, ou cliquez sur « Charger mon Top 4 ».</p>';
    return;
  }
  var rows = [
    ["Établissement", function(d){ return esc(d.e || "—"); }],
    ["Lieu", function(d){ return esc((d.v ? d.v + ", " : "") + d.p); }],
    ["Type", function(d){ return esc(d.ts); }],
    ["Parcours", function(d){ return esc(d.tp); }],
    ["Places", function(d){ return '<span class="num">' + (d.pl != null ? d.pl : "—") + '</span>'; }],
    ["Semestres", function(d){ return '<span class="num">' + (d.s || "—") + '</span>'; }],
    ["Début du séjour", function(d){ return d.f["Début du séjour d'études"] ? esc(fmtDate(d.f["Début du séjour d'études"])) : "—"; }],
    ["Langue(s)", function(d){ return esc(d.lg.join(" / ") || "—"); }],
    ["Campus 2A", function(d){ return esc(d.campus || "—"); }],
    ["Budget estimé (€)", function(d){ return esc(d.fraisCat || "Non précisé"); }],
    ["Frais de scolarité", function(d){ return esc(d.f["Frais de scolarité chez partenaire"] || "Non précisé"); }],
    ["Tests de langue", function(d){ return esc(d.f["Tests de langue nécessaire"] || "—"); }],
    ["Rang min / max (récent)", function(d){
      if (!d.latest) return "—";
      var r = d.latest;
      return '<span class="num">' + (r.rang_min != null ? r.rang_min : "?") + " – " + (r.rang_max != null ? r.rang_max : "?") + '</span> <small class="hint">(' + esc(r.annee + " " + r.etape) + ')</small>';
    }],
    ["Places / Inscrits (récent)", function(d){
      if (!d.latest) return "—";
      var r = d.latest;
      var libres = (r.places != null && r.inscrits != null) ? (r.places - r.inscrits) : null;
      return '<span class="num">' + r.inscrits + " / " + r.places + '</span>' + (libres != null ? ' <small class="hint">(' + (libres > 0 ? "+" + libres + " libres" : libres === 0 ? "complet" : libres) + ')</small>' : '');
    }],
    ["Vs mon rang" + (profile.rank ? " (#" + profile.rank + ")" : ""), function(d){
      if (!d.latest || d.latest.rang_max == null) return "—";
      var rd = rankDiffInfo(d.latest.rang_max, profile.rank);
      if (!rd) return '<span class="hint">Rang non saisi</span>';
      return '<span class="rank-pill ' + rd.cls + '">' + esc(rd.short) + '</span>';
    }],
    ["Wikipédia", function(d){
      var sw = schoolWikiUrl(d);
      var ls = [];
      if (d.e) ls.push('<a href="' + esc(sw) + '" target="_blank" rel="noopener">' + esc(d.e) + '</a>');
      if (d.v) ls.push('<a href="' + esc(wikiUrl(d.v)) + '" target="_blank" rel="noopener">' + esc(d.v) + '</a>');
      if (d.p) ls.push('<a href="' + esc(wikiUrl(d.p)) + '" target="_blank" rel="noopener">' + esc(d.p) + '</a>');
      return ls.join(" · ") || "—";
    }]
  ];

  var h = '<div class="cmp-wrap"><table class="cmp-tbl"><thead><tr><th>Critère</th>';
  items.forEach(function(d){
    var ph = getPhoto(d);
    var img = ph && ph.img ? '<img class="cmp-thumb logo-mode" src="' + esc(ph.img) + '" alt="' + esc(ph.alt || d.e) + '" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : '';
    h += '<th><div class="cmp-head-cell">' + img + '<span>' + esc(d.t) + '</span>' +
         '<div class="cmp-head-actions">' +
         '<button class="btn" type="button" data-cmp-open="' + d.id + '">Fiche</button>' +
         '<button class="btn" type="button" data-cmp-del="' + d.id + '">Retirer</button>' +
         '</div></div></th>';
  });
  h += '</tr></thead><tbody>';
  var diffOnlyEl = document.getElementById("cmpDiffOnly");
  var diffOnly = diffOnlyEl && diffOnlyEl.checked;
  rows.forEach(function(row){
    var cells = items.map(function(d){ return row[1](d); });
    if (diffOnly && items.length > 1){
      var plain = cells.map(function(c){ return c.replace(/<[^>]+>/g, "").trim(); });
      if (plain.every(function(v){ return v === plain[0]; })) return;
    }
    h += '<tr><th>' + esc(row[0]) + '</th>';
    cells.forEach(function(c){ h += '<td>' + c + '</td>'; });
    h += '</tr>';
  });
  h += '</tbody></table></div>';
  body.innerHTML = h;
}

/* Vue Carte globale (Leaflet) */
var leafletMap = null, leafletLayer = null;
function renderGlobalMap(){
  var el = document.getElementById("globalMap");
  var subEl = document.getElementById("mapSubtitle");
  if (!el) return;
  if (typeof L === "undefined"){
    el.innerHTML = '<p class="hint" style="padding:20px">La bibliothèque cartographique Leaflet n\'a pas pu être chargée (connexion hors ligne ?).</p>';
    return;
  }
  if (!leafletMap){
    leafletMap = L.map(el, { scrollWheelZoom: true }).setView([28, 8], 2);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap'
    }).addTo(leafletMap);
    leafletLayer = L.layerGroup().addTo(leafletMap);
  } else {
    leafletLayer.clearLayers();
  }

  // Grouper les vœux filtrés par coordonnée arrondie
  var groups = {};
  var mappedCount = 0;
  current.forEach(function(d){
    var loc = getLoc(d);
    if (!loc) return;
    mappedCount++;
    var gk = loc.lat.toFixed(3) + "," + loc.lon.toFixed(3);
    if (!groups[gk]) groups[gk] = { lat: loc.lat, lon: loc.lon, label: loc.label, items: [] };
    groups[gk].items.push(d);
  });

  var bounds = [];
  Object.keys(groups).forEach(function(gk){
    var g = groups[gk];
    bounds.push([g.lat, g.lon]);
    var anyFav = g.items.some(function(d){ return fav.has(d.id); });
    var anyOk = profile.rank != null && g.items.some(function(d){ return d.latest && d.latest.rang_max != null && profile.rank <= d.latest.rang_max; });
    var anyBad = profile.rank != null && g.items.some(function(d){ return d.latest && d.latest.rang_max != null && profile.rank > d.latest.rang_max; });
    var color = anyFav ? "#b47600" : (anyOk ? "#0f6e3f" : (anyBad ? "#a63232" : "#0a6a65"));
    var r = Math.min(14, 6 + g.items.length * 1.4);
    var m = L.circleMarker([g.lat, g.lon], {
      radius: r,
      color: "#ffffff",
      weight: 2,
      fillColor: color,
      fillOpacity: 0.9
    }).addTo(leafletLayer);

    var pop = '<div class="map-popup"><b>' + esc(g.label) + ' (' + g.items.length + ')</b><ul>';
    g.items.slice(0, 12).forEach(function(d){
      var rd = d.latest && d.latest.rang_max != null ? rankDiffInfo(d.latest.rang_max, profile.rank) : null;
      var meta = [d.pl != null ? d.pl + " pl." : "", d.latest && d.latest.rang_max != null ? "rang max " + d.latest.rang_max : "", rd ? rd.short : ""].filter(Boolean).join(" · ");
      pop += '<li><button type="button" data-map-open="' + d.id + '">' + esc(d.t) + '</button>' + (meta ? '<small>' + esc(meta) + '</small>' : '') + '</li>';
    });
    if (g.items.length > 12) pop += '<li><small>+ ' + (g.items.length - 12) + ' autres vœux…</small></li>';
    pop += '</ul></div>';
    m.bindPopup(pop);
  });

  if (subEl){
    subEl.textContent = mappedCount + " vœu" + (mappedCount > 1 ? "x" : "") + " sur " + Object.keys(groups).length + " destination" + (Object.keys(groups).length > 1 ? "s" : "") + (profile.rank != null ? " · vert = dans vos rangs, rouge = hors rang, or = sélection" : " · or = sélection, pétrole = autre");
  }

  setTimeout(function(){
    leafletMap.invalidateSize();
    if (bounds.length === 1) leafletMap.setView(bounds[0], 6);
    else if (bounds.length > 1) leafletMap.fitBounds(bounds, { padding: [36, 36], maxZoom: 7 });
  }, 60);
}

var lastModalFocus = null;
function openModal(id){
  var m = document.getElementById(id);
  if (!m) return;
  lastModalFocus = document.activeElement;
  m.hidden = false;
  if (id === "profileModal") renderProfileModal();
  if (id === "compareModal") renderCompareModal();
  if (id === "mapModal") renderGlobalMap();
  var focusables = m.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])');
  if (focusables.length){
    setTimeout(function(){ focusables[0].focus(); }, 20);
  }
}
function closeModal(id){
  var m = document.getElementById(id);
  if (!m || m.hidden) return;
  m.hidden = true;
  if (lastModalFocus && typeof lastModalFocus.focus === "function"){
    try { lastModalFocus.focus(); } catch(e){}
  }
  lastModalFocus = null;
}
function openProfileModal(){ openModal("profileModal"); }

function toggleCompare(id){
  var idx = profile.compare.indexOf(id);
  if (idx >= 0){
    profile.compare.splice(idx, 1);
    toast("Retiré du comparateur");
  } else {
    if (profile.compare.length >= MAX_CMP){
      toast("Maximum " + MAX_CMP + " vœux dans le comparateur");
      return;
    }
    profile.compare.push(id);
    toast("Ajouté au comparateur (" + profile.compare.length + "/" + MAX_CMP + ")");
  }
  saveProfile();
  renderList();
  if (state.cur === id) renderDetail();
  if (!document.getElementById("profileModal").hidden) renderProfileModal();
  if (!document.getElementById("compareModal").hidden) renderCompareModal();
}

/* Export / Import */
function downloadFile(filename, content, mime){
  var blob = new Blob([content], {type: mime});
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  setTimeout(function(){ document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
}
function exportJSON(){
  var payload = {
    version: 1,
    exported_at: new Date().toISOString(),
    name: profile.name,
    level: profile.level,
    rank: profile.rank,
    order: profile.order,
    hidden: profile.hidden,
    notes: profile.notes,
    compare: profile.compare,
    filters_url: location.search
  };
  downloadFile("amway-profil.json", JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
  toast("Profil exporté en JSON");
}
function csvCell(v){
  var s = String(v == null ? "" : v);
  return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function exportCSV(){
  var head = ["Ordre","ID","Titre","Etablissement","Ville","Pays","Type","Places","Semestres","Langues","Rang_min_recent","Rang_max_recent","Campagne","Mon_rang","Ecart_vs_rang","Note"];
  var lines = [head.join(",")];
  profile.order.forEach(function(id, i){
    var d = BY[id]; if (!d) return;
    var r = d.latest;
    var ecart = (r && r.rang_max != null && profile.rank != null) ? (r.rang_max - profile.rank) : "";
    lines.push([
      i + 1, d.id, d.t, d.e, d.v, d.p, d.ts, d.pl != null ? d.pl : "", d.s || "", d.lg.join(" / "),
      r && r.rang_min != null ? r.rang_min : "",
      r && r.rang_max != null ? r.rang_max : "",
      r ? r.annee + " " + r.etape : "",
      profile.rank != null ? profile.rank : "",
      ecart,
      profile.notes[id] || ""
    ].map(csvCell).join(","));
  });
  downloadFile("amway-selection.csv", "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8");
  toast("Sélection exportée en CSV");
}

/* Texte copiable */
function ficheText(d){
  var L = [d.full, d.e + (d.v ? " · " + d.v : "") + " · " + d.p, ""];
  L.push("Places : " + (d.pl != null ? d.pl : "—") + " | Semestres : " + (d.s || "—") + (d.cl ? " | Classement à dépasser : " + d.cl : ""));
  if (d.latest && d.latest.rang_max != null){
    var rd = rankDiffInfo(d.latest.rang_max, profile.rank);
    L.push("Dernier rang max (" + d.latest.annee + " " + d.latest.etape + ") : " + d.latest.rang_max + (rd ? " (" + rd.short + ")" : ""));
  }
  L.push("Type de parcours suivi : " + d.ts);
  L.push("Type de parcours : " + d.tp);
  L.push("Affectation : " + d.aff.map(function(a){ return AFF_LABEL[a]||a; }).join(", "));
  L.push("Langue(s) : " + d.lg.join(" / "));
  L.push("Thèmes : " + d.th.join(", "));
  var sw = schoolWikiUrl(d);
  if (d.e) L.push("Wikipédia université : " + sw);
  if (d.v) L.push("Wikipédia ville : " + wikiUrl(d.v));
  if (d.p) L.push("Wikipédia pays : " + wikiUrl(d.p));
  for (var k in d.f){ L.push(""); L.push(k + " :"); L.push(d.f[k]); }
  return L.join("\n");
}
function favText(){
  var a = profile.order.map(function(id){ return BY[id]; }).filter(Boolean);
  var meta = [];
  if (profile.name) meta.push(profile.name);
  meta.push(a.length + " vœux");
  if (profile.rank != null) meta.push("mon rang : #" + profile.rank);
  var head = "Ma sélection AMWay (" + meta.join(", ") + ")\n\n";
  return head + a.map(function(d, i){
    var rd = d.latest && d.latest.rang_max != null ? rankDiffInfo(d.latest.rang_max, profile.rank) : null;
    var rInfo = d.latest && d.latest.rang_max != null ? " · Rang max " + d.latest.rang_max + (rd ? " [" + rd.short + "]" : "") : "";
    var note = profile.notes[d.id] ? "\n   Note : " + profile.notes[d.id] : "";
    return (i + 1) + ". " + d.full + "\n   " + d.e + " · " + d.p + " · " + d.ts + " · " + (d.s || "?") + " sem. · " + (d.pl != null ? d.pl : "?") + " places" + rInfo + note;
  }).join("\n");
}
var toastT;
function toast(msg){ var t = document.getElementById("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(function(){ t.classList.remove("show"); }, 2000); }
function copy(text, ok){
  var fallback = function(){ var b = document.getElementById("copybox"); document.getElementById("copyText").value = text; b.classList.add("show"); var ta = document.getElementById("copyText"); ta.focus(); ta.select(); };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function(){ toast(ok); }, fallback);
    else fallback();
  } catch(e){ fallback(); }
}

/* Navigation */
var wide = window.matchMedia("(min-width: 1101px)");
function openSheet(on){
  document.getElementById("detail").classList.toggle("open", on);
  document.getElementById("scrim").classList.toggle("on", on && !wide.matches);
}
function select(id, fromHash){
  if (!BY[id]) return;
  state.cur = id;
  if (!fromHash && location.hash !== "#v-" + id) location.hash = "v-" + id;
  document.querySelectorAll(".item.cur").forEach(function(e){ e.classList.remove("cur"); });
  var li = document.querySelector('[data-li="' + id + '"]');
  if (li){ li.classList.add("cur"); li.scrollIntoView({block:"nearest"}); }
  renderDetail();
  if (!wide.matches) openSheet(true);
}
function step(n){
  var i = current.indexOf(BY[state.cur]);
  var j = i < 0 ? 0 : i + n;
  if (current[j]) select(current[j].id);
}
function fromHash(){
  var m = /^#v-(\d+)$/.exec(location.hash);
  if (m && BY[+m[1]]) select(+m[1], true);
  else if (!wide.matches) openSheet(false);
}
function toggleFav(id){
  var idx = profile.order.indexOf(id);
  if (idx >= 0) profile.order.splice(idx, 1);
  else profile.order.push(id);
  saveProfile();
  render();
  if (state.cur === id) renderDetail();
}

/* Événements */
var qT;
document.getElementById("q").addEventListener("input", function(e){
  clearTimeout(qT); var v = e.target.value;
  qT = setTimeout(function(){ state.q = v.trim(); render(); }, 120);
});
document.getElementById("sort").addEventListener("change", function(e){ state.sort = e.target.value; renderList(); syncUrl(); });
document.getElementById("facets").addEventListener("change", function(e){
  var t = e.target; if (!t.dataset.f) return;
  var s = state.sel[t.dataset.f]; if (t.checked) s.add(t.dataset.v); else s.delete(t.dataset.v);
  render();
});
document.getElementById("facets").addEventListener("click", function(e){
  var b = e.target.closest("button"); if (!b) return;
  if (b.dataset.more){ state.expanded[b.dataset.more] = !state.expanded[b.dataset.more]; renderFacets(); }
  if (b.dataset.dest){ state.dest = b.dataset.dest; render(); }
});
function resetAll(){
  state.q = ""; document.getElementById("q").value = ""; state.dest = "all"; state.onlyFav = false;
  FACETS.forEach(function(f){ state.sel[f.k].clear(); });
  render();
}
document.getElementById("reset").addEventListener("click", resetAll);
document.getElementById("favFilter").addEventListener("click", function(){ state.onlyFav = !state.onlyFav; render(); });
document.getElementById("hiddenFilter").addEventListener("click", function(){ state.showHidden = !state.showHidden; render(); });
document.getElementById("cmpDiffOnly").addEventListener("change", renderCompareModal);
document.getElementById("copyFav").addEventListener("click", function(){ copy(favText(), "Sélection copiée"); });
document.getElementById("copyLink").addEventListener("click", function(){ syncUrl(); copy(location.href, "Lien filtré copié"); });
document.getElementById("copyClose").addEventListener("click", function(){ document.getElementById("copybox").classList.remove("show"); });
document.getElementById("openProfile").addEventListener("click", openProfileModal);
document.getElementById("openCompare").addEventListener("click", function(){ openModal("compareModal"); });
document.getElementById("openMap").addEventListener("click", function(){ openModal("mapModal"); });
document.getElementById("globalMap").addEventListener("click", function(e){
  var b = e.target.closest("[data-map-open]");
  if (b){ closeModal("mapModal"); select(+b.dataset.mapOpen); }
});
document.getElementById("cmpLoadTop").addEventListener("click", function(){
  profile.compare = profile.order.slice(0, MAX_CMP);
  saveProfile();
  renderCompareModal();
  if (state.cur) renderDetail();
  toast(profile.compare.length ? "Top " + profile.compare.length + " chargé" : "Ta sélection est vide");
});
document.getElementById("cmpClear").addEventListener("click", function(){
  profile.compare = [];
  saveProfile();
  renderCompareModal();
  if (state.cur) renderDetail();
});

document.querySelectorAll("[data-close-modal]").forEach(function(b){
  b.addEventListener("click", function(){ closeModal(b.dataset.closeModal); });
});
document.querySelectorAll(".modal").forEach(function(m){
  m.addEventListener("click", function(e){
    if (e.target === m){
      if (m.id === "welcomeModal") markOnboarded();
      closeModal(m.id);
    }
  });
});

function markOnboarded(){
  try { localStorage.setItem(ONBOARD_KEY, "1"); } catch(e){}
}
document.getElementById("welcomeForm").addEventListener("submit", function(e){
  e.preventDefault();
  var nm = document.getElementById("welcomeNameInput").value.trim().slice(0, 60);
  var lvlEl = document.getElementById("welcomeLevelInput");
  var lvl = lvlEl ? lvlEl.value : "";
  var val = parseInt(document.getElementById("welcomeRankInput").value, 10);
  var changed = false;
  if (nm){ profile.name = nm; changed = true; }
  if (["1A","2A","2B","2C"].indexOf(lvl) >= 0){
    profile.level = lvl;
    state.sel.aff.clear();
    state.sel.aff.add(lvl);
    changed = true;
  }
  if (!isNaN(val) && val > 0){ profile.rank = val; changed = true; }
  if (changed){
    saveProfile();
    computeAllVals();
    render();
    renderDetail();
    var msg = nm ? "Bienvenue " + nm + " !" : "Profil enregistré";
    if (lvl) msg += " · " + lvl;
    if (!isNaN(val) && val > 0) msg += " · Rang #" + val;
    toast(msg);
  }
  markOnboarded();
  closeModal("welcomeModal");
});
document.getElementById("welcomeSkip").addEventListener("click", function(){
  markOnboarded();
  closeModal("welcomeModal");
});

document.getElementById("profileBody").addEventListener("click", function(e){
  var b = e.target.closest("button"); if (!b) return;
  if (b.dataset.prefOpen){
    var id = +b.dataset.prefOpen;
    closeModal("profileModal");
    select(id);
  } else if (b.dataset.prefMove){
    var id2 = +b.dataset.prefId, dir = +b.dataset.prefMove;
    var i = profile.order.indexOf(id2), j = i + dir;
    if (i >= 0 && j >= 0 && j < profile.order.length){
      var tmp = profile.order[i]; profile.order[i] = profile.order[j]; profile.order[j] = tmp;
      saveProfile();
      render();
      renderProfileModal();
    }
  } else if (b.dataset.prefCmp){
    toggleCompare(+b.dataset.prefCmp);
  } else if (b.dataset.prefDel){
    var id3 = +b.dataset.prefDel;
    var k = profile.order.indexOf(id3);
    if (k >= 0){ profile.order.splice(k, 1); saveProfile(); render(); if (state.cur === id3) renderDetail(); renderProfileModal(); }
  }
});
document.getElementById("profileBody").addEventListener("input", function(e){
  var ta = e.target;
  if (ta.dataset && ta.dataset.prefNote){
    var nid = +ta.dataset.prefNote;
    var val = ta.value;
    if (val.trim()) profile.notes[nid] = val;
    else delete profile.notes[nid];
    saveProfileDebounced();
    syncNotePill(nid);
  }
});

/* Drag & Drop natif pour réordonner les vœux dans la modale Profil */
var dragId = null;
var profBody = document.getElementById("profileBody");
profBody.addEventListener("dragstart", function(e){
  var li = e.target.closest(".pref-item");
  if (!li) return;
  dragId = +li.dataset.pref;
  li.classList.add("dragging");
  try { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(dragId)); } catch(err){}
});
profBody.addEventListener("dragover", function(e){
  if (dragId == null) return;
  var li = e.target.closest(".pref-item");
  if (!li || +li.dataset.pref === dragId) return;
  e.preventDefault();
  profBody.querySelectorAll(".drag-over").forEach(function(el){ el.classList.remove("drag-over"); });
  li.classList.add("drag-over");
});
profBody.addEventListener("dragleave", function(e){
  var li = e.target.closest(".pref-item");
  if (li && !li.contains(e.relatedTarget)) li.classList.remove("drag-over");
});
profBody.addEventListener("drop", function(e){
  if (dragId == null) return;
  var li = e.target.closest(".pref-item");
  if (!li) return;
  e.preventDefault();
  var targetId = +li.dataset.pref;
  if (targetId !== dragId){
    var fromIdx = profile.order.indexOf(dragId);
    var toIdx = profile.order.indexOf(targetId);
    if (fromIdx >= 0 && toIdx >= 0){
      var moved = profile.order.splice(fromIdx, 1)[0];
      profile.order.splice(toIdx, 0, moved);
      saveProfile();
      render();
      renderProfileModal();
      toast("Ordre mis à jour");
    }
  }
  dragId = null;
});
profBody.addEventListener("dragend", function(){
  dragId = null;
  profBody.querySelectorAll(".dragging,.drag-over").forEach(function(el){ el.classList.remove("dragging", "drag-over"); });
});

document.getElementById("compareBody").addEventListener("click", function(e){
  var b = e.target.closest("button"); if (!b) return;
  if (b.dataset.cmpOpen){ closeModal("compareModal"); select(+b.dataset.cmpOpen); }
  else if (b.dataset.cmpDel){ toggleCompare(+b.dataset.cmpDel); }
});

document.getElementById("importFile").addEventListener("change", function(e){
  var file = e.target.files && e.target.files[0]; if (!file) return;
  var reader = new FileReader();
  reader.onload = function(){
    try {
      var data = JSON.parse(String(reader.result));
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Format invalide");
      profile.name = typeof data.name === "string" ? data.name.trim().slice(0, 60) : "";
      if (["1A","2A","2B","2C"].indexOf(data.level) >= 0) profile.level = data.level;
      var r = parseInt(data.rank, 10);
      profile.rank = (!isNaN(r) && r > 0 && r <= 10000) ? r : null;
      if (Array.isArray(data.order)){
        var seenO = new Set();
        profile.order = data.order.map(Number).filter(function(id){
          if (!BY[id] || seenO.has(id)) return false;
          seenO.add(id);
          return true;
        });
      }
      if (Array.isArray(data.hidden)){
        var seenH = new Set();
        profile.hidden = data.hidden.map(Number).filter(function(id){
          if (!BY[id] || seenH.has(id)) return false;
          seenH.add(id);
          return true;
        });
      }
      if (data.notes && typeof data.notes === "object" && !Array.isArray(data.notes)){
        var cleanNotes = {};
        Object.keys(data.notes).forEach(function(k){
          var id = Number(k);
          var v = data.notes[k];
          if (BY[id] && typeof v === "string" && v.trim()){
            cleanNotes[id] = v.slice(0, 2000);
          }
        });
        profile.notes = cleanNotes;
      }
      if (Array.isArray(data.compare)){
        var seenC = new Set();
        profile.compare = data.compare.map(Number).filter(function(id){
          if (!BY[id] || seenC.has(id)) return false;
          seenC.add(id);
          return true;
        }).slice(0, MAX_CMP);
      }
      saveProfile();
      computeAllVals();
      render();
      renderDetail();
      if (!document.getElementById("profileModal").hidden) renderProfileModal();
      toast("Profil importé (" + profile.order.length + " vœux)");
    } catch(err){
      toast("Erreur d'import : " + err.message);
    }
    e.target.value = "";
  };
  reader.readAsText(file, "utf-8");
});

document.getElementById("chips").addEventListener("click", function(e){
  var b = e.target.closest("[data-chip]"); if (!b) return;
  var c = activeChips()[+b.dataset.chip]; if (!c) return;
  if (c.act === "q"){ state.q = ""; document.getElementById("q").value = ""; }
  else if (c.act === "fav") state.onlyFav = false;
  else if (c.act === "dest") state.dest = "all";
  else state.sel[c.f].delete(c.v);
  render();
});
document.getElementById("list").addEventListener("click", function(e){
  if (e.target.closest("[data-adopt-shared]")){
    if (state.sharedSel){
      state.sharedSel.forEach(function(id){
        if (profile.order.indexOf(id) < 0 && BY[id]) profile.order.push(id);
      });
      saveProfile();
      state.sharedSel = null;
      state.onlyFav = true;
      render();
      toast("Sélection partagée ajoutée à vos favoris");
    }
    return;
  }
  if (e.target.closest("[data-clear-shared]")){
    state.sharedSel = null;
    try {
      var u = new URL(location.href);
      u.searchParams.delete("sel");
      history.replaceState(null, "", u.pathname + u.search + u.hash);
    } catch(err){}
    render();
    return;
  }
  var s = e.target.closest("[data-star]"); if (s){ toggleFav(+s.dataset.star); return; }
  var c = e.target.closest("[data-cmp]"); if (c){ toggleCompare(+c.dataset.cmp); return; }
  var r = e.target.closest("[data-id]"); if (r){ select(+r.dataset.id); return; }
  if (e.target.closest("[data-reset]")) resetAll();
});
document.getElementById("detail").addEventListener("click", function(e){
  var b = e.target.closest("button"); if (!b) return;
  if (b.dataset.star){ toggleFav(+b.dataset.star); }
  else if (b.dataset.cmp){ toggleCompare(+b.dataset.cmp); }
  else if (b.dataset.noteToggle){
    var box = document.getElementById("dNoteBox");
    var ta = document.getElementById("dNoteInput");
    if (box){
      var show = box.hidden;
      box.hidden = !show;
      b.setAttribute("aria-expanded", show ? "true" : "false");
      if (show && ta) ta.focus();
    }
  }
  else if (b.dataset.noteClear){
    var nid = +b.dataset.noteClear;
    delete profile.notes[nid];
    saveProfile();
    renderList();
    renderDetail();
    toast("Note effacée");
  }
  else if (b.dataset.hide){
    var hid = +b.dataset.hide;
    var hIdx = profile.hidden.indexOf(hid);
    if (hIdx >= 0){
      profile.hidden.splice(hIdx, 1);
      toast("Vœu réaffiché");
    } else {
      profile.hidden.push(hid);
      toast("Vœu masqué (retrouvable via « Afficher les masqués »)");
    }
    saveProfile();
    render();
    renderDetail();
  }
  else if (b.dataset.copy){ copy(ficheText(BY[+b.dataset.copy]), "Fiche copiée"); }
  else if (b.dataset.step){ step(+b.dataset.step); }
  else if (b.hasAttribute("data-open-profile")){ openProfileModal(); }
  else if (b.hasAttribute("data-close")){ openSheet(false); }
});
document.getElementById("detail").addEventListener("input", function(e){
  var ta = e.target;
  if (ta.dataset && ta.dataset.detailNote){
    var nid = +ta.dataset.detailNote;
    var val = ta.value;
    if (val.trim()) profile.notes[nid] = val;
    else delete profile.notes[nid];
    saveProfileDebounced();
    syncNotePill(nid);
    var tbtn = document.querySelector('#detail [data-note-toggle="' + nid + '"]');
    if (tbtn){
      var has = !!val.trim();
      tbtn.classList.toggle("note-on", has);
      tbtn.textContent = has ? "Note ✓" : "Note";
    }
  }
});
var FILTERS_COLLAPSED_KEY = "amway-voeux-filters-collapsed-v1";
var appEl = document.querySelector(".app");
var mobileQ = window.matchMedia("(max-width: 760px)");
var edgeToggle = document.getElementById("filtersEdgeToggle");
function syncEdgeToggle(){
  if (!edgeToggle) return;
  var col = appEl.classList.contains("filters-collapsed");
  edgeToggle.title = col ? "Afficher les filtres" : "Replier les filtres";
  edgeToggle.setAttribute("aria-expanded", col ? "false" : "true");
}
function setFiltersCollapsed(col){
  appEl.classList.toggle("filters-collapsed", col);
  try { localStorage.setItem(FILTERS_COLLAPSED_KEY, col ? "1" : "0"); } catch(e){}
  syncEdgeToggle();
}
try {
  if (localStorage.getItem(FILTERS_COLLAPSED_KEY) === "1" && !mobileQ.matches){
    appEl.classList.add("filters-collapsed");
  }
} catch(e){}
syncEdgeToggle();

document.getElementById("scrim").addEventListener("click", function(){ openSheet(false); document.getElementById("filters").classList.remove("open"); this.classList.remove("on"); });
document.getElementById("openFilters").addEventListener("click", function(){
  if (mobileQ.matches){
    document.getElementById("filters").classList.add("open");
    document.getElementById("scrim").classList.add("on");
  } else {
    setFiltersCollapsed(!appEl.classList.contains("filters-collapsed"));
  }
});
document.getElementById("closeFilters").addEventListener("click", function(){
  if (mobileQ.matches){
    document.getElementById("filters").classList.remove("open");
    document.getElementById("scrim").classList.remove("on");
  } else {
    setFiltersCollapsed(true);
  }
});
if (edgeToggle){
  edgeToggle.addEventListener("click", function(){
    setFiltersCollapsed(!appEl.classList.contains("filters-collapsed"));
  });
}
document.addEventListener("keydown", function(e){
  var openM = document.querySelector(".modal:not([hidden])");
  if (openM && e.key === "Tab"){
    var focusables = Array.prototype.slice.call(openM.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'));
    if (focusables.length){
      var first = focusables[0], last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first){
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last){
        e.preventDefault();
        first.focus();
      }
    }
    return;
  }
  var tag = (e.target.tagName || "").toLowerCase();
  if (e.key === "Escape"){
    document.getElementById("copybox").classList.remove("show");
    document.getElementById("filters").classList.remove("open");
    if (!document.getElementById("welcomeModal").hidden) markOnboarded();
    closeModal("welcomeModal");
    closeModal("profileModal");
    closeModal("compareModal");
    closeModal("mapModal");
    if (!wide.matches) openSheet(false);
    document.getElementById("scrim").classList.remove("on");
    return;
  }
  if (tag === "input" || tag === "textarea" || tag === "select" || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "/"){ e.preventDefault(); document.getElementById("q").focus(); }
  else if (e.key === "j" || e.key === "ArrowUp" || e.key === "ArrowLeft"){ e.preventDefault(); step(-1); }
  else if (e.key === "k" || e.key === "ArrowDown" || e.key === "ArrowRight"){ e.preventDefault(); step(1); }
});
window.addEventListener("hashchange", fromHash);
wide.addEventListener && wide.addEventListener("change", function(){ document.getElementById("scrim").classList.remove("on"); });

updateHeaderBadges();
loadFiltersFromUrl();
render();
if (/^#v-\d+$/.test(location.hash)) fromHash();
else if (current.length){ state.cur = current[0].id; renderDetail(); var li = document.querySelector('[data-li="' + state.cur + '"]'); if (li) li.classList.add("cur"); }
else renderDetail();

// Première visite : inviter l'utilisateur à renseigner son classement
var alreadyOnboarded = false;
try { alreadyOnboarded = localStorage.getItem(ONBOARD_KEY) === "1"; } catch(e){}
if (!alreadyOnboarded && profile.rank == null && !profile.name && !state.sharedSel){
  openModal("welcomeModal");
  setTimeout(function(){
    var inp = document.getElementById("welcomeNameInput");
    if (inp) inp.focus();
  }, 50);
}

// Mode hors-ligne (PWA Service Worker)
if ("serviceWorker" in navigator && (location.protocol === "http:" || location.protocol === "https:")){
  window.addEventListener("load", function(){
    navigator.serviceWorker.register("./sw.js").catch(function(){});
  });
}
}
