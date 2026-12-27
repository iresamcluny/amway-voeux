"""Synchronise data/voeux.json, data/meta.json et les liens de data/classements.json depuis https://amway.ensam.eu/datas/getamway.json."""
import datetime
import json
import pathlib
import re
import unicodedata
import urllib.request

URL = "https://amway.ensam.eu/datas/getamway.json"
ROOT = pathlib.Path(__file__).resolve().parent.parent / "data"

COUNTRY_MAP = {
    "ALLEMAGNE": "Allemagne",
    "ARGENTINE": "Argentine",
    "AUSTRALIE": "Australie",
    "BRESIL": "Brésil",
    "CANADA": "Canada",
    "CHILI": "Chili",
    "CHINE": "Chine",
    "COLOMBIE": "Colombie",
    "COREE": "Corée du Sud",
    "COREE DU SUD": "Corée du Sud",
    "ESPAGNE": "Espagne",
    "ETATS-UNIS": "États-Unis",
    "FRANCE": "France",
    "GRECE": "Grèce",
    "HONGRIE": "Hongrie",
    "INDE": "Inde",
    "ITALIE": "Italie",
    "JAPON": "Japon",
    "MALAISIE": "Malaisie",
    "MAROC": "Maroc",
    "MEXIQUE": "Mexique",
    "NORVEGE": "Norvège",
    "NOUVELLE-ZELANDE": "Nouvelle-Zélande",
    "PANAMA": "Panama",
    "POLOGNE": "Pologne",
    "REPUBLIQUE TCHEQUE": "République tchèque",
    "ROUMANIE": "Roumanie",
    "ROYAUME-UNI": "Royaume-Uni",
    "SUEDE": "Suède",
    "TUNISIE": "Tunisie",
    "TURQUIE": "Turquie",
}

TP_MAP = {
    "Ingénieur : obligation période industrielle de 6 mois": "Ingénieur · stage 6 mois",
    "Recherche : obligation période industrielle de 10 semaines": "Recherche · stage 10 sem.",
    "Semestre 8 à l'étranger": "Semestre 8 à l'étranger",
    "Ingénieur 3e année en alternance": "Ingénieur 3A · alternance",
}

AFF_CODE = {
    "2C 2026/2027": "2C",
    "Voeux 1A 2025/2026": "1A",
    "Voeux 2A 2026/2027": "2A",
    "Voeux 2B 2025/2026": "2B",
}

FR_MONTHS = [
    "", "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre"
]

def norm(s: str) -> str:
    s = re.sub(r"^\d{4}-", "", str(s or "").strip())
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").lower()
    s = re.sub(r"\ben contrat (de professionnalisation|d alternance)( ou sous statut d etudiant)?\b", "", s)
    s = re.sub(r"\b(itineriare|itineraire|parcours)\b", "", s)
    s = re.sub(r"[^a-z0-9]+", " ", s).strip()
    return s

def split_clean(s: str):
    if not s:
        return []
    return [x.strip() for x in re.split(r"\s*/\s*|\s*,\s*", s) if x.strip()]

def fmt_lang(s: str):
    out = []
    for x in split_clean(s):
        x_low = x.lower()
        out.append(x_low[:1].upper() + x_low[1:])
    # Deduplicate preserving order
    seen = set()
    res = []
    for x in out:
        if x not in seen:
            seen.add(x)
            res.append(x)
    return res

def aff_code_from_label(lbl: str) -> str:
    if lbl in AFF_CODE:
        return AFF_CODE[lbl]
    m = re.search(r"\b(1A|2A|2B|2C)\b", lbl or "")
    return m.group(1) if m else ""

def main():
    req = urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0"})
    raw = urllib.request.urlopen(req, timeout=25).read().decode("utf-8", errors="replace")
    txt = raw.strip().split("=", 1)[1].strip().rstrip(";")
    data = json.loads(txt)

    aff_by_id = {
        a["affectation_id"]: aff_code_from_label(a["affectation_libelle"])
        for a in data.get("affectation_liste", [])
    }
    detail_by_id = {d["bloc_id"]: d for d in data.get("parcours_detail", [])}

    # Preserve existing IDs where titles match
    old_path = ROOT / "voeux.json"
    old_voeux = json.loads(old_path.read_text(encoding="utf-8")) if old_path.exists() else []
    old_id_by_key = {}
    max_id = 0
    for v in old_voeux:
        max_id = max(max_id, int(v.get("id", 0)))
        k = (norm(v.get("full", "")), (v.get("p") or "").lower())
        old_id_by_key.setdefault(k, v["id"])

    # Merge duplicate bloc_ids or identical (full, pays, etablissement)
    merged = {}
    for row in data.get("parcours_ligne", []):
        bid = row.get("bloc_id")
        det = detail_by_id.get(bid, {})
        full = (det.get("detail_titre") or row.get("ligne_parcours_libelle") or "").strip()
        if not full:
            continue
        p_raw = (det.get("detail_pays") or row.get("ligne_pays_libelle") or "").strip().upper()
        p = COUNTRY_MAP.get(p_raw, p_raw.title())
        e = (det.get("detail_etablissement") or row.get("ligne_etablissement") or "").strip()
        dedup_key = (full.lower(), p.lower(), e.lower())

        affs = []
        for aid in row.get("filter_affectation") or []:
            code = aff_by_id.get(aid, "")
            if code and code not in affs:
                affs.append(code)
        if not affs and det.get("detail_affectation_libelles"):
            for part in str(det["detail_affectation_libelles"]).split("/"):
                code = aff_code_from_label(part.strip())
                if code and code not in affs:
                    affs.append(code)

        if dedup_key in merged:
            # Combine affectations if duplicated across listings
            for a in affs:
                if a not in merged[dedup_key]["aff"]:
                    merged[dedup_key]["aff"].append(a)
            continue

        m_y = re.match(r"^(\d{4})-(.*)$", full)
        y = m_y.group(1) if m_y else ""
        t = (m_y.group(2) if m_y else full).strip()
        tp_raw = (det.get("detail_typedeparcours") or row.get("ligne_type_parcours_libelle") or "").strip()
        tp = TP_MAP.get(tp_raw, tp_raw)
        ts = (det.get("detail_parcours_suivi_libelle") or row.get("ligne_parcours_suivi_libelle") or "").strip()
        th = split_clean(det.get("detail_theme_libelles") or row.get("ligne_theme_libelles") or "")
        lg = fmt_lang(det.get("detail_langue_ens") or row.get("filter_langue_libelles") or "")
        s = row.get("ligne_nbre_semestre")
        pl = row.get("ligne_nombre_place")
        cl = str(row["ligne_rang"]) if row.get("ligne_rang") is not None else ""

        f = {}
        FIELD_MAP = [
            ("Campus 2A", "detail_campus_2A"),
            ("Parcours", "detail_parcours_description"),
            ("Description Parcours/Description Programme", "detail_programme_description"),
            ("Tests de langue nécessaire", "detail_tests_langue_necessaire"),
            ("Début du séjour d'études", "detail_debut_sejour_etudes"),
            ("Frais de scolarité chez partenaire", "detail_frais_scolarite_partenaire"),
            ("Autres possibilités de financement", "detail_autres_possibilités_financement"),
            ("Procédure de sélection", "detail_procedure_selection"),
            ("Particularités", "detail_particularites"),
            ("Diplôme(s) obtenu(s)", "detail_diplomes_obtenus_supplement"),
            ("Responsable parcours", "detail_responsable_parcours_mail"),
            ("Responsable(s) Admin", "detail_responsables_admin_mails"),
            ("Site web établissement partenaire", "detail_siteweb_etablissement_partenaire"),
            ("Site web du parcours", "detail_siteweb_parcours"),
            ("Lien présentations", "detail_lien_presentations"),
        ]
        for dst_k, src_k in FIELD_MAP:
            val = det.get(src_k)
            if val is not None:
                val = str(val).strip()
                if val:
                    f[dst_k] = val

        # Assign stable ID if matched in previous file
        lk = (norm(full), p.lower())
        vid = old_id_by_key.get(lk)
        if vid is None:
            max_id += 1
            vid = max_id

        merged[dedup_key] = {
            "id": vid,
            "t": t,
            "full": full,
            "y": y,
            "p": p,
            "v": (det.get("detail_ville_libelle") or "").strip(),
            "e": e,
            "aff": affs,
            "tp": tp,
            "ts": ts,
            "th": th,
            "lg": lg,
            "s": s,
            "pl": pl,
            "cl": cl,
            "f": f,
        }

    # Ensure strictly unique IDs even if two new/renamed items collided on normalized old key
    used_ids = set()
    voeux_out = list(merged.values())
    for item in voeux_out:
        if item["id"] in used_ids:
            max_id += 1
            item["id"] = max_id
        used_ids.add(item["id"])

    # Sort cleanly by pays then titre
    voeux_out.sort(key=lambda x: (x["p"].lower(), x["t"].lower()))

    # Write one vœu per line for readable Git diffs
    lines = ["["]
    for i, item in enumerate(voeux_out):
        comma = "," if i < len(voeux_out) - 1 else ""
        lines.append(json.dumps(item, ensure_ascii=False) + comma)
    lines.append("]")
    old_path.write_text("\n".join(lines) + "\n", encoding="utf-8")

    # Update data/meta.json with refresh date
    dt_raw = (data.get("version") or {}).get("dt_refresh") or datetime.date.today().isoformat()
    dt = datetime.date.fromisoformat(dt_raw[:10])
    updated_fr = f"{dt.day} {FR_MONTHS[dt.month]} {dt.year}"
    meta_path = ROOT / "meta.json"
    meta_path.write_text(json.dumps({"source": "amway.ensam.eu", "updated": updated_fr}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Re-link data/classements.json to updated voeux IDs
    cl_path = ROOT / "classements.json"
    if cl_path.exists():
        by_norm = {}
        for v in voeux_out:
            by_norm.setdefault(norm(v["t"]), []).append(v["id"])
        MANUAL = {
            "FITE_DE_S9_TUD_ME_2425": "semestre 9 tu dresden",
            "FITE_DE_S8_GIM_RWTH_ME_2425": "semestre 8 rwth aix la chapelle aachen",
            "FITE_FR_DD_UPS_PA_2_2425": "sortants double diplome universite paris saclay modelisation et simulation en mecanique des structures et systemes couples",
            "FITE_MR_BME_BIOMECH_PA_2_2425": "mr pa biomechanics",
        }
        cl = json.loads(cl_path.read_text(encoding="utf-8"))
        for r in cl:
            ids = by_norm.get(norm(r.get("nom", "")), [])
            if not ids and r.get("code") in MANUAL:
                ids = by_norm.get(MANUAL[r["code"]], [])
            r["voeu_ids"] = ids
        cl_lines = ["["]
        for i, r in enumerate(cl):
            comma = "," if i < len(cl) - 1 else ""
            cl_lines.append(json.dumps(r, ensure_ascii=False) + comma)
        cl_lines.append("]")
        cl_path.write_text("\n".join(cl_lines) + "\n", encoding="utf-8")

    print(f"UPDATED voeux.json: {len(voeux_out)} vœux (depuis {len(data.get('parcours_ligne', []))} lignes brutes AMWay)")
    print(f"UPDATED meta.json: {updated_fr}")

if __name__ == "__main__":
    main()
