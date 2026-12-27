"""Vérifie data/voeux.json et data/classements.json : JSON valide, ids uniques, clés attendues."""
import json, sys, pathlib

from anonymiser_classements import anonymiser

root = pathlib.Path(__file__).resolve().parent.parent / "data"
errors = []

# 1. voeux.json
voeux_path = root / "voeux.json"
data = json.loads(voeux_path.read_text(encoding="utf-8"))
REQUIRED = ["id", "t", "y", "p", "e", "aff"]
ids = set()
for i, v in enumerate(data):
    if v.get("id") in ids:
        errors.append(f"voeux.json : id en double : {v.get('id')}")
    ids.add(v.get("id"))
    for k in REQUIRED:
        if k not in v:
            errors.append(f"voeux.json #{i} (id {v.get('id')}) : clé manquante « {k} »")
print(f"voeux.json : {len(data)} vœux, {len({v.get('p') for v in data})} pays")

# 2. classements.json (optionnel mais vérifié s'il existe)
cl_path = root / "classements.json"
if cl_path.exists():
    cl = json.loads(cl_path.read_text(encoding="utf-8"))
    CL_REQ = ["annee", "etape", "code", "nom", "places", "inscrits", "voeu_ids"]
    for i, r in enumerate(cl):
        for k in CL_REQ:
            if k not in r:
                errors.append(f"classements.json #{i} ({r.get('code')}) : clé manquante « {k} »")
        for vid in r.get("voeu_ids", []):
            if vid not in ids:
                errors.append(f"classements.json #{i} ({r.get('code')}) : voeu_id inconnu {vid}")
    for i, r in enumerate(cl):
        if (r.get("rang_min"), r.get("rang_max"), r.get("tranche", False)) != anonymiser(r):
            errors.append(f"classements.json #{i} ({r.get('code')}) : rang d'un élève identifiable, lancer scripts/anonymiser_classements.py")
    linked = sum(1 for r in cl if r.get("voeu_ids"))
    covered = len({vid for r in cl for vid in r.get("voeu_ids", [])})
    print(f"classements.json : {len(cl)} entrées, {linked} reliées ({covered} vœux couverts)")

# 3. cout_vie.json : une note par destination
lieux = {l["label"] for l in json.loads((root / "locations.json").read_text(encoding="utf-8")).values()}
vie = json.loads((root / "cout_vie.json").read_text(encoding="utf-8"))
errors += [f"cout_vie.json : pas de note pour {l} (voir scripts/cout_de_la_vie.py)" for l in sorted(lieux - set(vie))]
errors += [f"cout_vie.json : note hors de 1 à 5 pour {l}" for l, x in vie.items() if not 1 <= x["note"] <= 5]

if errors:
    print("\n".join(errors))
    sys.exit(1)
print("OK")
