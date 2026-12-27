"""Calcule data/cout_vie.json : une note sur 5 du coût de la vie (loyer compris) par destination.

3/5 = une ville moyenne française. Plus la note est haute, plus la ville est chère.

Sources (relevées le 27 décembre 2026) :
- Numbeo, indice « Cost of Living Plus Rent » par ville (page Europe en cours, classement 2024 ailleurs) ;
- UNEF, budget étudiant mensuel 2026 et loyers 2024, ramenés à la même échelle pour la France
  (Toulouse 1 236 € = 45,8 et Paris 1 618 € = 60,5 ; vérifié sur Lyon et Bordeaux, à un ou deux points près).
Une ville absente de ces sources est estimée d'après son pays et des villes comparables (« estime »: true).

Usage : corriger ou ajouter une ligne ci-dessous, puis `py scripts/cout_de_la_vie.py`.
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent / "data"
REFERENCE = 44.0  # ville moyenne française : environ 1 190 € par mois pour un étudiant


def unef(euros):
    return 45.8 + (euros - 1236) * (60.5 - 45.8) / (1618 - 1236)


def loyer(euros):
    """Loyer UNEF 2024 -> budget 2026, d'après Pau, Limoges, Saint-Étienne, Lille et Toulouse."""
    return unef(1080 + (euros - 379) * 1.1)


N, U = "Numbeo", "UNEF"
MESURES = {
    # Allemagne, Europe
    "Aix-la-Chapelle, Allemagne": (44.0, N), "Dresde, Allemagne": (44.5, N), "Karlsruhe, Allemagne": (47.4, N), "Mannheim, Allemagne": (45.8, N),
    "Barcelone, Espagne": (46.9, N), "Bilbao, Espagne": (40.2, N), "Madrid, Espagne": (45.6, N), "Valence, Espagne": (37.7, N),
    "Athènes, Grèce": (37.3, N), "Budapest, Hongrie": (32.1, N), "Milan, Italie": (55.9, N), "Naples, Italie": (41.3, N), "Turin, Italie": (40.4, N),
    "Trondheim, Norvège": (58.7, N), "Łódź, Pologne": (30.1, N), "Bucarest, Roumanie": (30.9, N), "Brno, République tchèque": (35.3, N),
    "Bristol, Royaume-Uni": (53.1, N), "Cardiff, Royaume-Uni": (45.8, N), "Glasgow, Royaume-Uni": (52.0, N), "Londres, Royaume-Uni": (77.2, N), "Édimbourg, Royaume-Uni": (56.5, N),
    "Lund, Suède": (44.8, N), "Stockholm, Suède": (56.0, N), "Ankara, Turquie": (23.6, N), "Istanbul, Turquie": (27.8, N),
    # Reste du monde
    "Buenos Aires, Argentine": (19.6, N), "Brisbane, Australie": (55.6, N), "Melbourne, Australie": (56.9, N), "Sydney, Australie": (66.2, N),
    "Belo Horizonte, Brésil": (22.6, N), "Brasilia, Brésil": (24.4, N), "Fortaleza, Brésil": (22.4, N), "Rio de Janeiro, Brésil": (26.2, N), "São Paulo, Brésil": (27.8, N),
    "Montréal, Canada": (49.3, N), "Québec, Canada": (48.5, N), "Toronto, Canada": (61.4, N),
    "Nankin - Nanjing, Chine": (22.6, N), "Pékin, Chine": (32.0, N), "Shanghai, Chine": (36.7, N),
    "Bogota, Colombie": (21.5, N), "Medellín, Colombie": (22.8, N), "Tokyo, Japon": (44.1, N),
    "Casablanca, Maroc": (22.4, N), "Rabat, Maroc": (22.5, N), "Guadalajara, Mexique": (31.6, N), "Mexico, Mexique": (36.7, N),
    "Auckland, Nouvelle-Zélande": (57.0, N), "Panama, Panama": (37.6, N), "Tunis, Tunisie": (18.7, N), "Atlanta, États-Unis": (64.7, N), "États-Unis": (54.3, N),
    # France
    "Paris, France": (60.5, N), "Toulouse, France": (45.8, N), "Bordeaux, France": (unef(1321), U), "Aix-en-Provence, France": (unef(1292), U),
    "Lille, France": (unef(1236), U), "Chambéry, France": (unef(1219), U), "Metz, France": (loyer(467), U), "Angers, France": (loyer(443), U),
    "Besançon, France": (loyer(412), U), "Poitiers, France": (loyer(395), U),
}
# Estimations : (indice, d'après quoi)
ESTIMEES = {
    "Córdoba, Argentine": (19, "Buenos Aires"), "Mendoza, Argentine": (19, "Buenos Aires"), "Pilar, Argentine": (20, "Buenos Aires"), "Santa Fe, Argentine": (18, "Buenos Aires"),
    "Belém, Brésil": (21, "Fortaleza"), "Campinas, Brésil": (25, "São Paulo"), "Guaratinguetá, Brésil": (20, "les villes moyennes du Brésil"), "Itajubá, Brésil": (19, "les villes moyennes du Brésil"),
    "Manaus, Brésil": (21, "Fortaleza"), "Natal, Brésil": (21, "Fortaleza"), "Recife, Brésil": (22, "Fortaleza"), "Salvador de Bahia, Brésil": (22, "Fortaleza"), "São Carlos, Brésil": (21, "les villes moyennes du Brésil"), "Vitória, Brésil": (23, "Belo Horizonte"),
    "Lévis, Canada": (47, "Québec"), "Rimouski, Canada": (44, "Québec"), "Sherbrooke, Canada": (44, "Québec"), "Valparaiso, Chili": (26, "Santiago"),
    "Chongqing, Chine": (20, "Chengdu"), "Harbin, Chine": (19, "Chengdu"), "Xi'an, Chine": (20, "Chengdu et Wuhan"),
    "Baranquilla, Colombie": (19.5, "Cali"), "Pereira, Colombie": (18, "Cali"), "Daejeon, Corée du Sud": (39, "la moyenne de la Corée du Sud"),
    "Valladolid, Espagne": (34, "la moyenne de l'Espagne"), "Kanpur, Inde": (13, "Lucknow"), "Bari, Italie": (38, "Naples"), "Lecce, Italie": (35, "Naples"), "Pise, Italie": (42, "Turin et Bologne"),
    "Kyōto, Japon": (32, "Osaka"), "Tsu City, Japon": (30, "Osaka"), "Seri Iskandar, Malaisie": (19, "la moyenne de la Malaisie"),
    "Meknès, Maroc": (18.3, "la moyenne du Maroc"), "Sala Al Jadida, Maroc": (20, "Rabat"), "Mérida, Mexique": (28, "Querétaro"),
    "Cranfield, Royaume-Uni": (48, "la moyenne du Royaume-Uni"), "Kirkwall (Îles Orcades), Royaume-Uni": (45, "Aberdeen"), "Lancaster, Royaume-Uni": (45.5, "Liverpool"), "Loughborough, Royaume-Uni": (46, "Nottingham"), "Southampton, Royaume-Uni": (49, "Bristol"),
    "Linköping, Suède": (42, "Uppsala"), "Trollhättan, Suède": (40, "la moyenne de la Suède"), "College Station - Texas, États-Unis": (50, "Houston"),
    "Cachan, France": (unef(1489), "Créteil (UNEF)"), "Gif-sur-Yvette, France": (unef(1375), "Orsay (UNEF)"), "Palaiseau (Paris-Saclay), France": (unef(1375), "Orsay (UNEF)"), "Saclay, France": (unef(1375), "Orsay (UNEF)"),
    "Châlons-en-Champagne, France": (40, "les villes les moins chères du classement UNEF"), "Chalon-sur-Saône, France": (40, "les villes les moins chères du classement UNEF"), "Cluny, France": (40, "les villes les moins chères du classement UNEF"),
    "Laval, France": (40, "les villes les moins chères du classement UNEF"), "Yutz, France": (42, "Metz (UNEF)"), "Lanvéoc, France": (loyer(428), "Brest (UNEF)"),
}


def note(indice):
    ecart = indice / REFERENCE - 1
    brute = 3 + ecart * (5.3 if ecart > 0 else 4)
    return min(5, max(1, int(brute * 2 + 0.5) / 2))


def main():
    lieux = {l["label"] for l in json.loads((ROOT / "locations.json").read_text(encoding="utf-8")).values()}
    sortie = {}
    for lieu, (indice, source) in MESURES.items():
        sortie[lieu] = {"note": note(indice), "source": source}
    for lieu, (indice, base) in ESTIMEES.items():
        sortie[lieu] = {"note": note(indice), "estime": True, "source": base}
    inconnus, manquants = set(sortie) - lieux, lieux - set(sortie)
    if inconnus or manquants:
        raise SystemExit(f"Lieux inconnus : {sorted(inconnus)}\nLieux sans note : {sorted(manquants)}")
    lignes = ",\n".join(f"{json.dumps(k, ensure_ascii=False)}: {json.dumps(sortie[k], ensure_ascii=False)}" for k in sorted(sortie))
    (ROOT / "cout_vie.json").write_text("{\n" + lignes + "\n}\n", encoding="utf-8")
    print(f"{len(sortie)} lieux notés, dont {len(ESTIMEES)} estimés")


if __name__ == "__main__":
    main()
