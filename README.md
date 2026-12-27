# Vœux de mobilité AMWay

Outil de tri et d'aide au choix des vœux de mobilité (France et étranger) relevés sur le site AMWay de l'ENSAM : filtres intelligents, recherche plein texte avec surlignage, classements historiques, fiches détaillées avec carte et photo du lieu, comparateur et profil personnel conservé uniquement sur votre PC.

Site statique, sans étape de build : HTML + CSS + JavaScript + fichiers JSON/CSV. Seuls les avis demandent PHP sur le serveur ; sans PHP, le reste du site fonctionne.

## Structure

```text
index.html            structure de la page et modales (accueil, profil, comparateur)
css/style.css         styles (thèmes clair/sombre, responsive desktop et mobile)
js/app.js             logique : filtres, tri, recherche, fiches, profil, notes, comparateur
data/voeux.json       les vœux, un par ligne (diffs Git lisibles)
data/classements.json classements historiques (2023-24 et 2025-26) reliés aux vœux
data/classements.csv  même historique au format CSV tabulaire
data/locations.json   coordonnées géographiques pour la mini-carte OSM
data/city_photos.json photos Wikipédia cliquables des villes / lieux
data/photos.json      logos officiels (via domaine) et liens Wikipédia des écoles
scripts/check_data.py vérification des données (validité, rangs anonymisés)
scripts/cout_de_la_vie.py calcule data/cout_vie.json (notes, sources et estimations)
api/, admin/          avis : API publique et page de validation (PHP + SQLite)
scripts/anonymiser_classements.py remplace par une tranche de 10 les rangs qui désigneraient un élève
scripts/update_from_amway.py resynchronise les vœux depuis amway.ensam.eu
icones/drapeaux/      drapeaux des pays, tirés de flag-icons 7.10.0 (licence MIT)
manifest.json, sw.js  installation sur téléphone et mode hors ligne
deploy/               exemple de vhost Apache et script de déploiement
```

## Fonctionnalités

- **Modale de bienvenue (1re visite)** : demande seulement son **rang**, et son année si on veut (avec mention explicite que tout reste conservé uniquement sur l'appareil, dans le navigateur).
- **Profil local (`localStorage`)** :
  - rang de l'utilisateur (affiché dans l'en-tête et le panneau de filtres) ;
  - **classement ordonné** de sa sélection (`↑` / `↓`, retrait, accès rapide à la fiche et au comparateur) ;
  - **notes personnelles** sur n'importe quel vœu (**même sans l'ajouter à sa sélection**) via le bouton **`Note`** dans chaque fiche, avec pastille **Note** en direct dans la liste ;
  - **export / import JSON**, **export CSV** et copie texte.
- **Classements historiques & écart vs mon rang** :
  - données issues des campagnes **`2025-26 · 2A`**, **`2023-24 · 2A`**, **`2023-24 · 2B`** et **`2023-24 · 1A`** (340 entrées, 235 vœux couverts) ;
  - le rang n'est comparé qu'à la **même étape** (1A, 2A, 2B) ; le rang d'une autre étape est affiché sans verdict ;
  - **anonymat** : tranche de 10 (« 41 à 50 ») pour une seule place, un seul inscrit ou un seul rang connu ; rang max seul pour deux inscrits ;
  - pastilles colorées **Au-dessus (+N pl.)** / **À égalité (0 pl.)** / **En dessous (−N pl.)** dans la liste, le profil et le comparateur ;
  - tableau complet de toutes les campagnes disponibles dans chaque fiche détaillée ;
  - tris **Rang max (plus sélectif)** et **Rang max (plus accessible)**.
- **Comparateur côte à côte** : compare jusqu'à **4 vœux** (bouton rapide sur chaque ligne de la liste, dans la fiche et dans le profil), avec raccourci **Charger mon Top 4**.
- **Fiches détaillées enrichies** :
  - **mini-carte OpenStreetMap** situant la ville dans son pays ;
  - **photo cliquable du lieu** ouvrant la page Wikipédia correspondante ;
  - **liens Wikipédia** classés dans l'ordre : **Université · Ville · Pays** ;
  - **logo officiel** de l'école affiché dans la liste et dans le comparateur.
- **Filtres étendus & ergonomiques** :
  - triés par ordre d'importance (Accessibilité vs mon rang, Affectation, Pays, Type de parcours suivi, Double diplôme, Langue, Thème, Frais de scolarité, puis filtres secondaires repliables : Nombre de semestres, Année de départ, Campus 2A, Type de parcours) ;
  - **languette à chevron** sur le bord du panneau pour replier / rouvrir les filtres sur desktop (état mémorisé) ;
  - recherche plein texte insensible aux accents avec **surlignage** dans la liste ;
  - sauvegarde automatique des filtres et du tri dans l'URL + bouton **Partager**.
- **Thème clair / sombre** : interrupteur coulissant soleil / lune dans l'en-tête avec animation de transition circulaire (View Transitions API + fallback CSS).
- **Optimisations mobile** : en-tête et barre de résumé compacts, barre d'actions collante (`← Liste`) dans la fiche, zones tactiles élargies, hauteur `100dvh`, anti-zoom iOS Safari (`font-size: 16px` sur les champs) et modales adaptées.

## Raccourcis clavier

| Touche | Action |
|---|---|
| `/` | Focus sur la barre de recherche |
| `k`, `←`, `↑` | Vœu précédent |
| `j`, `→`, `↓` | Vœu suivant |
| `Échap` | Fermer la modale, le tiroir mobile ou la boîte de copie |

## Coût de la vie

Note sur 5, loyer compris : **3/5 = une ville moyenne française**, 5/5 = très cher. Elle vient de l'indice Numbeo par ville et, pour la France, de l'enquête UNEF. Les villes absentes de ces sources sont estimées et marquées comme telles. Méthode, valeurs et sources : `scripts/cout_de_la_vie.py`.

## Avis et retours d'expérience

Un visiteur envoie un avis depuis une fiche ; il n'apparaît qu'après validation dans le panneau d'administration (`/admin/`, lien « Espace admin » en bas des filtres). Les avis sont dans `/var/lib/amway/avis.sqlite`, hors du dossier servi : **à sauvegarder**. Un avis reste attaché au même parcours d'une année sur l'autre.

Sur le serveur, une seule fois :

```bash
sudo apt install libapache2-mod-php php-sqlite3 php-mbstring
sudo -u www-data php /var/www/amway/admin/creer.php prenom   # crée un admin, ou change son mot de passe
```

La page `/admin/` doit être servie en HTTPS. En local : `AMWAY_DONNEES=/tmp php -S localhost:8000`.

## Charte graphique

Celle de MyTBK (`iresamcluny/mytbk-v2`, `resources/css/app.css`) : gris neutres, violet I-Resam en accent, dégradé I-Resam sur les boutons principaux, polices du système, feuilles posées sur un socle gris. Les couleurs sont des jetons en tête de `css/style.css`, en clair et en sombre.

## Lancer en local

Les données sont chargées en `fetch`, la page ne fonctionne donc pas en double-cliquant sur `index.html` (`file://`). Servir le dossier :

```powershell
py -m http.server 8000
```

puis ouvrir <http://localhost:8000>.

## Confidentialité

Seul un avis envoyé volontairement part vers le serveur (note, année, texte, nom ou buque facultatif). Une empreinte salée de l'adresse IP sert à limiter les envois en masse ; elle ne compte plus après une heure et elle est effacée à l'envoi suivant. Le reste ne quitte pas l'appareil : le nom, le rang, la sélection ordonnée, les notes, le comparateur, le thème et l'état des filtres sont stockés **uniquement en local dans votre navigateur** (`localStorage`).

## Modifier et vérifier les données

- `data/voeux.json` : un vœu par ligne. Clés principales : `id`, `t` (titre), `y` (année), `p` (pays), `v` (ville), `e` (établissement), `aff` (affectations : 1A, 2A, 2B, 2C), `tp`/`ts` (type de parcours), `th` (thématiques), `lg` (langues), `pl` (places), `f` (fiche : champs libres).
- `data/classements.json` / `data/classements.csv` : rangs historiques (`annee`, `etape`, `code`, `nom`, `places`, `inscrits`, `rang_min`, `rang_max`, `voeu_ids`).

Après une modification :

```powershell
py scripts/check_data.py
node --check js/app.js
```

## Déployer

Le site est servi par Apache (document root = ce dossier). Voir `deploy/amway.conf` et `deploy/deploy.sh` :

```bash
DEPLOY_HOST=utilisateur@serveur sh deploy/deploy.sh
```

## Source des données

- Vœux : recopiés depuis `amway.ensam.eu` le 21 décembre 2026 (date à jour dans `data/meta.json`).
- Classements historiques : campagnes `2023-24` (1A, 2A, 2B) et `2025-26` (2A), fournis à titre indicatif.
- Cartes et médias : OpenStreetMap, Wikipédia / Wikimedia et icônes de domaines officiels des écoles partenaires.

Les données peuvent évoluer : vérifier chaque fiche sur le site officiel avant de formuler ses vœux. Projet non officiel, sans lien avec l'ENSAM.
