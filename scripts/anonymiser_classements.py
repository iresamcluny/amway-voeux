"""Remplace dans data/classements.json et .csv les rangs qui permettraient de remonter à un élève.

- une seule place, un seul inscrit, ou un seul rang connu (rang min = rang max) : le rang max est publié
  en tranche de 10 (rang_min 41, rang_max 50, "tranche": true) ;
- deux inscrits : seul le rang max est publié.

À lancer après tout ajout de classements, avant de commiter. scripts/check_data.py refuse les données non anonymisées.
"""
import csv
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent / "data"


def anonymiser(r):
    """Rend (rang_min, rang_max, tranche) publiables pour une ligne de classement."""
    bas, haut, n = r.get("rang_min"), r.get("rang_max"), r.get("inscrits") or 0
    if haut is None:
        return None, None, False
    if n < 2 or r.get("places") == 1 or bas == haut or r.get("tranche"):
        debut = (haut - 1) // 10 * 10 + 1
        return debut, debut + 9, True
    return (None if n == 2 else bas), haut, False


def main():
    chemin = ROOT / "classements.json"
    lignes = json.loads(chemin.read_text(encoding="utf-8"))
    modifiees = 0
    for r in lignes:
        avant = (r.get("rang_min"), r.get("rang_max"), r.get("tranche", False))
        r["rang_min"], r["rang_max"], tranche = anonymiser(r)
        r.pop("tranche", None)
        if tranche:
            r["tranche"] = True
        modifiees += avant != (r["rang_min"], r["rang_max"], tranche)
    corps = ",\n".join(json.dumps(r, ensure_ascii=False) for r in lignes)
    chemin.write_text("[\n" + corps + "\n]\n", encoding="utf-8")

    colonnes = ["annee", "etape", "code", "nom", "places", "inscrits", "rang_min", "rang_max", "tranche"]
    with (ROOT / "classements.csv").open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, colonnes, extrasaction="ignore", lineterminator="\n")
        w.writeheader()
        w.writerows(lignes)
    print(f"{modifiees} lignes anonymisées sur {len(lignes)}")


if __name__ == "__main__":
    main()
