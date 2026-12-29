"""Genera dades inventades per al portal de pràctiques.

Crea data/GestITB_Practiques.xlsx (una pestanya per taula), llest per pujar a
Google Drive i obrir com a Full de càlcul de Google, i js/dades-demo.js amb les
mateixes dades perquè el portal funcioni encara que s'obri sense servidor web.

Ús:  python3 scripts/generar_dades.py
"""
import hashlib
import json
import random
import re
import unicodedata
from datetime import date, datetime, timedelta
from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill

random.seed(2026)
ARREL = Path(__file__).resolve().parent.parent
AVUI = date(2026, 12, 18)
CONTRASENYA_DEMO = "demo1234"  # contrasenya dels usuaris de prova

NOMS = ["Laia", "Marc", "Júlia", "Pol", "Martina", "Arnau", "Paula", "Biel", "Ona", "Jan",
        "Lucía", "Hugo", "Carla", "Àlex", "Noa", "Pau", "Aina", "Nil", "Sara", "Eric",
        "Clàudia", "Adrià", "Mireia", "Oriol", "Irene", "Gerard", "Emma", "David", "Nora", "Iker",
        "Alba", "Joan", "Berta", "Sergi", "Elena", "Roger", "Marina", "Víctor", "Abril", "Daniel",
        "Mar", "Àngel", "Laura", "Guillem", "Anna", "Bruno", "Judit", "Òscar"]
COGNOMS = ["Garcia", "Martí", "Puig", "Soler", "Vidal", "Ferrer", "Serra", "Roca", "Font", "Costa",
           "López", "Sánchez", "Pérez", "Romero", "Navarro", "Torres", "Gil", "Casas", "Mas", "Bosch",
           "Riera", "Prat", "Camps", "Vila", "Rovira", "Sala", "Pons", "Molina", "Ortega", "Delgado"]

CICLES = {
    "SMX": ("Sistemes Microinformàtics i Xarxes", ["Suport tècnic", "Sistemes i xarxes"]),
    "ASIX": ("Administració de Sistemes Informàtics en Xarxa", ["Sistemes i xarxes", "Ciberseguretat"]),
    "DAM": ("Desenvolupament d'Aplicacions Multiplataforma", ["Desenvolupament de programari", "Consultoria TIC"]),
    "DAMV": ("Desenvolupament d'Aplicacions Multiplataforma (perfil Videojocs i oci digital)", ["Videojocs", "Desenvolupament de programari"]),
    "A3D": ("Animacions 3D, Jocs i Entorns Interactius", ["Animació 3D", "Videojocs"]),
    "DAW": ("Desenvolupament d'Aplicacions Web", ["Desenvolupament de programari", "Agència digital"]),
}

# Dades de mostra reduïdes: només el cicle de DAW (10 empreses, 10 alumnes)
EMPRESES = [
    ("Nexum Software SL", "Desenvolupament de programari"), ("Bitàcola Apps SL", "Desenvolupament de programari"),
    ("Codeport Barcelona SL", "Desenvolupament de programari"), ("Llum Digital SCCL", "Agència digital"),
    ("Pixelària Studio SL", "Agència digital"), ("Marea Comunicació SL", "Agència digital"),
    ("Cloudia Systems SL", "Desenvolupament de programari"), ("Ritme Media SL", "Agència digital"),
]
# Empreses en prospecció (encara no col·laboren)
PROSPECTES = [
    ("Taller Web Gràcia SL", "Agència digital"), ("Innova Edtech SL", "Desenvolupament de programari"),
]
# Alumnat de DAW: 5 fent pràctiques, 2 pendents d'iniciar-les i 3 cercant (amb candidatures a ofertes)
TRAMS_ALUMNAT = ["en_curs"] * 5 + ["pendent"] * 2 + ["cercant"] * 3
# Empreses (per número) amb 2 tutors d'empresa
EMPRESES_DOS_TUTORS = {1, 3, 5}
# Estat de cada alumne/a (columna «Estat»), en el mateix ordre
ESTATS_ALUMNAT = ["Dual Intensiva", "Dual General", "Dual General - Projecte Innovació", "Dual General", "Dual General - Erasmus+",
                  "Dual Intensiva", "Dual General", "Pendent", "Pendent NUSS", "Pendent"]
ETAPES = ["Identificada", "Contactada", "Interessada", "Negociant conveni", "Col·laboradora", "Descartada"]
ORIGENS = ["Antic alumne", "Fira d'empreses", "LinkedIn", "Recomanació", "Borsa de treball", "L'empresa ens va contactar"]
POBLACIONS = ["Barcelona", "Barcelona", "Barcelona", "L'Hospitalet", "Badalona", "Sabadell", "Terrassa",
              "Sant Cugat", "Cornellà", "Mataró"]
CARRERS = ["c/ Pujades", "c/ Llacuna", "av. Diagonal", "c/ Bolívia", "c/ Tànger", "rambla de Catalunya",
           "c/ Aragó", "c/ Pallars", "c/ Roc Boronat", "passeig de Gràcia"]

TUTORS_CENTRE = [
    ("TC01", "Lluís Belmonte", "Informàtica"), ("TC02", "Montse Arnau", "Informàtica"),
]
DOCUMENTS = ["Acord de formació", "Pla d'activitats", "Fitxa de seguiment", "Avaluació de l'empresa", "Enquesta de satisfacció"]


def slug(text):
    taula = str.maketrans("àáèéíïòóúüçñ'·", "aaeeiioouucn  ")
    return "".join(c for c in text.lower().translate(taula) if c.isalnum())


def dni():
    n = random.randint(10_000_000, 99_999_999)
    return f"{n}{'TRWAGMYFPDXBNJZSQVHLCKE'[n % 23]}"


def tel():
    return f"6{random.randint(10, 99)} {random.randint(100, 999)} {random.randint(100, 999)}"


def iso(d):
    return d.isoformat() if d else ""


def main():
    # Tutors (centre + empresa)
    tutors = [{"id": i, "nom": n, "tipus": "Centre", "departament": d, "empresa_id": "",
               "email": f"{slug(n.split()[0])}.{slug(n.split()[1])}@itb.cat", "telefon": tel()}
              for i, n, d in TUTORS_CENTRE]

    # Empreses col·laboradores
    empreses = []
    for k, (nom, sector) in enumerate(EMPRESES, 1):
        eid = f"E{k:02d}"
        r = random.random()
        if r < 0.70:
            estat, vig = "Signat", AVUI + timedelta(days=random.randint(-20, 700))
        elif r < 0.88:
            estat, vig = "Pendent de signatura", None
        else:
            estat, vig = "Caducat", AVUI - timedelta(days=random.randint(10, 200))
        if estat == "Signat" and vig < AVUI:
            estat = "Caducat"
        contacte = f"{random.choice(NOMS)} {random.choice(COGNOMS)}"
        domini = slug(nom.split()[0]) + ".cat"
        empreses.append({
            "id": eid, "nom": nom, "cif": f"B{random.randint(10_000_000, 99_999_999)}",
            "sector": sector, "adreca": f"{random.choice(CARRERS)}, {random.randint(1, 250)}",
            "poblacio": random.choice(POBLACIONS), "contacte": contacte,
            "email": f"rrhh@{domini}", "telefon": f"93 {random.randint(100, 999)} {random.randint(10, 99)} {random.randint(10, 99)}",
            "places": random.choice([1, 2, 2, 3, 3, 4]), "conveni_estat": estat,
            "conveni_num": f"CONV-{2024 + random.randint(0, 2)}-{k:03d}" if estat != "Pendent de signatura" else "",
            "conveni_vigencia": iso(vig), "valoracio": random.choice([3, 4, 4, 5, 5, ""]),
            "web": f"https://www.{domini}", "descripcio": "", "etapa_crm": "Col·laboradora",
            "origen": random.choice(ORIGENS), "responsable_id": random.choice(TUTORS_CENTRE)[0],
            "proper_contacte": iso(AVUI + timedelta(days=random.randint(-10, 90))) if random.random() < 0.4 else "",
            "data_alta": iso(AVUI - timedelta(days=random.randint(20, 100)) if k > len(EMPRESES) - 3
                             else date(2023, 9, 1) + timedelta(days=random.randint(0, 800))), "observacions": "",
        })
        # Un tutor/a d'empresa per empresa
        tutors.append({"id": f"TE{k:02d}", "nom": contacte, "tipus": "Empresa", "departament": sector,
                       "empresa_id": eid, "email": f"{slug(contacte.split()[0])}@{domini}", "telefon": tel()})
        # Algunes empreses tenen 2 tutors: han omplert el formulari d'empreses 2 vegades (2 files a import_empresa)
        if k in EMPRESES_DOS_TUTORS:
            nom2 = f"{random.choice(NOMS)} {random.choice(COGNOMS)}"
            tutors.append({"id": f"TE{k:02d}b", "nom": nom2, "tipus": "Empresa", "departament": sector,
                           "empresa_id": eid, "email": f"{slug(nom2.split()[0])}@{domini}", "telefon": tel()})

    # Empreses en prospecció
    for k, (nom, sector) in enumerate(PROSPECTES, len(EMPRESES) + 1):
        etapa = ["Contactada", "Interessada"][(k - len(EMPRESES) - 1) % 2]
        domini = slug(nom.split()[0]) + ".cat"
        empreses.append({
            "id": f"E{k:02d}", "nom": nom, "cif": f"B{random.randint(10_000_000, 99_999_999)}" if random.random() < 0.6 else "",
            "sector": sector, "adreca": f"{random.choice(CARRERS)}, {random.randint(1, 250)}" if random.random() < 0.7 else "",
            "poblacio": random.choice(POBLACIONS), "contacte": f"{random.choice(NOMS)} {random.choice(COGNOMS)}" if etapa != "Identificada" else "",
            "email": f"info@{domini}", "telefon": f"93 {random.randint(100, 999)} {random.randint(10, 99)} {random.randint(10, 99)}",
            "places": random.choice([1, 2, 3]) if etapa in ("Interessada", "Negociant conveni") else 0,
            "conveni_estat": "Pendent de signatura" if etapa == "Negociant conveni" else "Sense conveni",
            "conveni_num": "", "conveni_vigencia": "", "valoracio": "", "web": f"https://www.{domini}", "descripcio": "",
            "etapa_crm": etapa, "origen": random.choice(ORIGENS), "responsable_id": random.choice(TUTORS_CENTRE)[0],
            "proper_contacte": iso(AVUI + timedelta(days=random.randint(-15, 40))) if etapa != "Descartada" else "",
            "data_alta": iso(AVUI - timedelta(days=random.randint(5, 120))),
            "observacions": "Aquest curs no pot acollir alumnat" if etapa == "Descartada" else "",
        })

    # Interaccions del CRM (registre de contactes amb empreses)
    interaccions = []
    for e in empreses:
        n = {"Identificada": 0, "Contactada": 1, "Interessada": 2, "Negociant conveni": 3, "Descartada": 2}.get(e["etapa_crm"], random.randint(1, 3))
        d = date.fromisoformat(e["data_alta"]) if e["etapa_crm"] != "Col·laboradora" else AVUI - timedelta(days=random.randint(60, 200))
        for j in range(n):
            d = min(AVUI, d + timedelta(days=random.randint(3, 25)))
            interaccions.append({
                "id": f"I{len(interaccions) + 1:04d}", "empresa_id": e["id"], "data": iso(d),
                "tipus": random.choice(["Trucada", "Correu", "Reunió", "Visita", "LinkedIn"]),
                "autor_id": e["responsable_id"],
                "resum": random.choice([
                    "Primer contacte, s'envia el dossier del cicle.", "Mostren interès en perfils de 2n curs.",
                    "Demanen informació sobre la formació en empresa i els horaris.", "Reunió amb RRHH per veure les places disponibles.",
                    "S'envia l'esborrany de conveni.", "Seguiment del curs actual, valoració positiva.",
                    "Proposen acollir un alumne més el proper trimestre.",
                ]) if e["etapa_crm"] != "Descartada" or j == 0 else "Indiquen que aquest curs no poden acollir alumnat.",
                "resultat": random.choice(["Positiu", "Neutre", "Positiu", "Sense resposta"]),
            })

    # Alumnat
    alumnes, usats = [], set()
    grups = {"SMX": ["SMX2A", "SMX2B"], "ASIX": ["ASIX2A"], "DAM": ["DAM2A"], "DAMV": ["DAMV2A"], "A3D": ["A3D2A"], "DAW": ["DAW2A"]}
    tutor_cicle = {c: ["TC01", "TC02"] for c in CICLES}
    for k in range(1, len(TRAMS_ALUMNAT) + 1):
        while True:
            nom, c1, c2 = random.choice(NOMS), random.choice(COGNOMS), random.choice(COGNOMS)
            if (nom, c1, c2) not in usats:
                usats.add((nom, c1, c2))
                break
        cicle = "DAW"
        alumnes.append({
            "id": f"A{k:03d}", "nom": nom, "cognoms": f"{c1} {c2}", "dni": dni(),
            "email": f"{slug(nom)}.{slug(c1)}{k}@alumnes.itb.cat", "telefon": tel(),
            "cicle": cicle, "grup": random.choice(grups[cicle]), "curs": "2026-2027",
            "tutor_centre_id": tutor_cicle[cicle][0 if k <= 6 else 1], "estat_full": ESTATS_ALUMNAT[k - 1],
            "data_naixement": iso(date(random.randint(2000, 2007), random.randint(1, 12), random.randint(1, 28))),
            "cv_url": "",
            "observacions": random.choice(["", "", "", "", "Necessita empresa a prop de Sabadell", "Busca horari de tarda",
                                           "Interessat en ciberseguretat", "Portfoli de projectes 3D molt complet",
                                           "Exempt parcialment per experiència laboral"]),
        })

    # Pràctiques
    places_lliures = {e["id"]: e["places"] for e in empreses}
    practiques, seguiments, documents = [], [], []
    for a, tram in zip(alumnes, TRAMS_ALUMNAT):
        if tram == "cercant":
            continue  # alumne/a encara sense plaça: busca entre les ofertes
        sectors = CICLES[a["cicle"]][1]
        candidates = [e for e in empreses if e["etapa_crm"] == "Col·laboradora" and e["sector"] in sectors and places_lliures[e["id"]] > 0]
        if not candidates:
            continue
        e = random.choice(candidates)
        places_lliures[e["id"]] -= 1
        hores = random.choice([350, 400, 500])
        if tram == "finalitzada":
            ini = date(2026, 3, 2) + timedelta(days=random.randint(0, 20)); fi = ini + timedelta(days=random.randint(80, 100))
            fetes, estat = hores, "Finalitzada"
        elif tram == "en_curs":
            ini = date(2026, 10, 1) + timedelta(days=random.randint(0, 45)); fi = ini + timedelta(days=random.randint(85, 120))
            prop = (AVUI - ini).days / max((fi - ini).days, 1)
            fetes = max(0, min(hores, round(hores * prop * random.uniform(0.65, 1.1) / 5) * 5))
            estat = "En curs"
        elif tram == "pendent":
            ini = date(2027, 3, 1) + timedelta(days=random.randint(0, 30)); fi = ini + timedelta(days=random.randint(80, 100))
            fetes, estat = 0, "Pendent d'inici"
        else:
            ini = date(2026, 10, 5); fi = ini + timedelta(days=100)
            fetes, estat = random.randint(20, 120), "Cancel·lada"
        # Si l'empresa té més d'un tutor/a, es reparteix l'alumnat
        tutor_emp = min((t for t in tutors if t["empresa_id"] == e["id"]),
                        key=lambda t: sum(1 for q in practiques if q["tutor_empresa_id"] == t["id"]))
        p = {
            "id": f"P{len(practiques) + 1:03d}", "alumne_id": a["id"], "empresa_id": e["id"], "tutor_centre_id": a["tutor_centre_id"],
            "tutor_empresa_id": tutor_emp["id"], "modalitat": a["estat_full"],
            "data_inici": iso(ini), "data_fi": iso(fi), "hores_totals": hores, "hores_fetes": fetes,
            "horari": random.choice(["Dl-Dv 9:00-14:00", "Dl-Dv 8:00-15:00", "Dl-Dj 15:00-20:00", "Dl-Dv 9:00-13:00 + 15:00-17:00"]),
            "presencialitat": random.choice(["Presencial", "Presencial", "Híbrida", "Remota"]), "estat": estat,
            "nota_empresa": random.choice(["Apte", "Apte", "Apte", "No apte"]) if estat == "Finalitzada" else "",
            "nota_final": round(random.uniform(6, 10), 1) if estat == "Finalitzada" else "",
        }
        practiques.append(p)

        # Seguiments
        if estat in ("En curs", "Finalitzada", "Cancel·lada"):
            limit = min(fi, AVUI)
            d = ini + timedelta(days=random.randint(3, 10))
            n_abans = len(seguiments)
            while d <= limit:
                incid = random.random() < 0.12
                seguiments.append({
                    "id": f"S{len(seguiments) + 1:04d}", "practica_id": p["id"], "data": iso(d),
                    "tipus": random.choices(["Trucada", "Correu", "Visita presencial", "Reunió en línia"], weights=[3, 3, 2, 2])[0],
                    "autor_id": p["tutor_centre_id"],
                    "resum": random.choice([
                        "Adaptació correcta, bona actitud.", "Revisió del pla d'activitats amb el tutor d'empresa.",
                        "L'alumne participa en un projecte real amb l'equip.", "S'acorden tasques per al mes vinent.",
                        "Seguiment d'hores i assistència sense incidències.", "Bona valoració del tutor d'empresa.",
                    ]) if not incid else random.choice([
                        "Faltes d'assistència no justificades.", "L'alumne fa tasques no previstes al pla.",
                        "Problemes de transport, s'estudia canviar l'horari.", "L'empresa no té tutor disponible aquesta setmana.",
                    ]),
                    "incidencia": "Sí" if incid else "No",
                    "incidencia_resolta": ("Sí" if random.random() < 0.5 else "No") if incid else "",
                    "propera_accio": random.choice(["", "", "Trucar d'aquí a 2 setmanes", "Visita presencial", "Revisar hores"]),
                })
                d += timedelta(days=random.randint(12, 40))
            if estat == "En curs" and random.random() < 0.2 and len(seguiments) > n_abans:
                seguiments.pop()  # deixa algunes pràctiques sense seguiment recent

        # Documents
        for j, nom_doc in enumerate(DOCUMENTS):
            if estat == "Finalitzada":
                st = random.choices(["Validat", "Lliurat"], weights=[9, 1])[0]
            elif estat == "En curs":
                st = "Validat" if j < 2 and random.random() < 0.8 else ("Lliurat" if j < 3 and random.random() < 0.5 else "Pendent")
            elif estat == "Pendent d'inici":
                st = "Lliurat" if j == 0 and random.random() < 0.4 else "Pendent"
            else:
                st = "No s'aplica" if j > 1 else "Validat"
            limit_doc = ini - timedelta(days=7) if j < 2 else (ini + timedelta(days=45) if j == 2 else fi + timedelta(days=10))
            documents.append({
                "id": f"D{len(documents) + 1:04d}", "practica_id": p["id"], "document": nom_doc, "estat": st,
                "data_limit": iso(limit_doc),
                "data_lliurament": iso(min(limit_doc, AVUI) - timedelta(days=random.randint(0, 6))) if st in ("Lliurat", "Validat") else "",
                "enllac": "",
            })

    # Ofertes de pràctiques
    cicles_de_sector = {}
    for c, (_, secs) in CICLES.items():
        for sec in secs:
            cicles_de_sector.setdefault(sec, []).append(c)
    TITOLS = {
        "Desenvolupament de programari": ["Desenvolupament backend Java", "Desenvolupament d'apps mòbils", "Programació full stack"],
        "Agència digital": ["Desenvolupament web front-end", "Maquetació i WordPress"],
        "Sistemes i xarxes": ["Tècnic/a de sistemes", "Administració de xarxes"],
        "Ciberseguretat": ["Analista SOC júnior", "Bastionatge i auditoria"],
        "Suport tècnic": ["Suport informàtic a usuaris", "Tècnic/a de microinformàtica"],
        "Consultoria TIC": ["Consultoria ERP", "Anàlisi de dades i BI"],
        "Videojocs": ["Programació de videojocs amb Unity", "Gameplay programmer"],
        "Animació 3D": ["Modelatge i animació 3D", "Artista tècnic/a 3D"],
    }
    ofertes, oferta_de_empresa = [], {}
    for e in empreses:
        if e["etapa_crm"] not in ("Col·laboradora", "Negociant conveni"):
            continue
        for _ in range(1):
            estat = random.choices(["Publicada", "Tancada", "Esborrany"], weights=[7, 2, 1])[0]
            if e["etapa_crm"] == "Negociant conveni":
                estat = "Pendent de validar"  # l'ha creada l'empresa i espera que l'admin la validi
            ini = date(2027, 3, 1) + timedelta(days=random.choice([0, 7, 14]))
            o = {
                "id": f"O{len(ofertes) + 1:03d}", "empresa_id": e["id"],
                "titol": random.choice(TITOLS.get(e["sector"], ["Pràctiques al departament TIC"])),
                "descripcio": "Incorporació a l'equip per participar en projectes reals amb un tutor/a assignat. Es valorarà la proactivitat i les ganes d'aprendre.",
                "requeriments": random.choice(["HTML, CSS i JavaScript. Es valora React.", "Git i una mica de PHP o Python.",
                                               "Nivell B1 d'anglès. Es valora experiència amb WordPress.", ""]),
                "cicles": "DAW", "places": random.choice([1, 1, 2, 3]),
                "data_inici": iso(ini), "data_fi": iso(ini + timedelta(days=95)),
                "horari": random.choice(["Dl-Dv 9:00-14:00", "Dl-Dv 8:00-15:00", "Dl-Dj 15:00-20:00"]),
                "presencialitat": random.choice(["Presencial", "Presencial", "Híbrida"]), "ubicacio": e["poblacio"],
                "estat": estat, "data_publicacio": iso(AVUI - timedelta(days=random.randint(3, 60))) if estat in ("Publicada", "Tancada") else "",
                "data_limit": iso(AVUI + timedelta(days=random.randint(-5, 45))) if estat == "Publicada" else "",
            }
            o["notificada"] = o["data_publicacio"]
            ofertes.append(o)
            oferta_de_empresa.setdefault(e["id"], []).append(o)

    # Candidatures de l'alumnat
    MOTIUS = ["El perfil no encaixa amb les tecnologies del projecte.", "Hem cobert la plaça amb una altra candidatura.",
              "L'horari no és compatible.", "Busquem més experiència en l'àrea."]
    candidatures = []

    def nova_candidatura(a, o, estat, data):
        entrevista = ""
        if estat in ("Entrevista", "Finalista", "Seleccionat/da") or (estat == "Rebutjada" and random.random() < 0.4):
            dia = (AVUI + timedelta(days=random.randint(1, 15))) if estat == "Entrevista" else data + timedelta(days=random.randint(3, 12))
            entrevista = f"{iso(dia)}T{random.choice(['09:30', '10:00', '11:30', '12:00', '16:00'])}"
        candidatures.append({
            "id": f"C{len(candidatures) + 1:04d}", "oferta_id": o["id"], "alumne_id": a["id"], "data": iso(data),
            "estat": estat, "missatge": random.choice(["", "M'interessa molt el projecte.", "Tinc el portfoli al CV.", "Disponibilitat total d'horari."]),
            "notes_empresa": "" if estat == "Presentada" else random.choice(["", "Bon perfil", "Entrevista feta", "Encaixa amb l'equip"]),
            "entrevista_data": entrevista,
            "entrevista_lloc": random.choice(["Oficines de l'empresa", "Google Meet", "Microsoft Teams"]) if entrevista else "",
            "motiu_rebuig": random.choice(MOTIUS) if estat == "Rebutjada" else "",
            "data_actualitzacio": iso(data + timedelta(days=random.randint(0, 10))),
        })

    practica_de = {p["alumne_id"]: p for p in practiques if p["estat"] in ("En curs", "Pendent d'inici")}
    finalitzats = {p["alumne_id"] for p in practiques if p["estat"] == "Finalitzada"}
    for a in alumnes:
        afins = [o for o in ofertes if a["cicle"] in o["cicles"].split(";") and o["estat"] in ("Publicada", "Tancada")]
        p = practica_de.get(a["id"])
        if p:
            propies = [o for o in oferta_de_empresa.get(p["empresa_id"], []) if o["estat"] in ("Publicada", "Tancada")]
            if propies:
                nova_candidatura(a, propies[0], "Seleccionat/da", AVUI - timedelta(days=random.randint(30, 90)))
            altres = [o for o in afins if o["empresa_id"] != p["empresa_id"]]
            for o in random.sample(altres, k=min(1, len(altres))):
                nova_candidatura(a, o, "Rebutjada", AVUI - timedelta(days=random.randint(30, 90)))
        elif a["id"] not in finalitzats:
            publicades = [o for o in afins if o["estat"] == "Publicada"]
            for o in random.sample(publicades, k=min(random.randint(1, 3), len(publicades))):
                nova_candidatura(a, o, random.choices(["Presentada", "En procés", "Entrevista", "Finalista", "Rebutjada"], weights=[4, 3, 2, 2, 1])[0],
                                 AVUI - timedelta(days=random.randint(1, 40)))

    # Usuaris de demostració: un per perfil (canvieu-los per comptes de Google reals)
    cand_per_alumne = {}
    for c in candidatures:
        cand_per_alumne.setdefault(c["alumne_id"], []).append(c)
    alumne_demo = max((a for a in alumnes if a["id"] not in practica_de and a["id"] not in finalitzats),
                      key=lambda a: len({c["estat"] for c in cand_per_alumne.get(a["id"], [])}))

    # Que l'alumne/a de prova tingui candidatures en tots els estats principals
    estats_demo = {c["estat"] for c in cand_per_alumne.get(alumne_demo["id"], [])}
    ja = {c["oferta_id"] for c in cand_per_alumne.get(alumne_demo["id"], [])}
    lliures = [o for o in ofertes if alumne_demo["cicle"] in o["cicles"].split(";") and o["estat"] in ("Publicada", "Tancada") and o["id"] not in ja]
    for estat in ["Entrevista", "Rebutjada", "Presentada"]:
        if estat not in estats_demo and lliures:
            nova_candidatura(alumne_demo, lliures.pop(0), estat, AVUI - timedelta(days=random.randint(5, 30)))

    def pes_empresa(e):
        ofs = {o["id"] for o in oferta_de_empresa.get(e["id"], [])}
        return (sum(1 for c in candidatures if c["oferta_id"] in ofs), sum(1 for p in practiques if p["empresa_id"] == e["id"]))
    empresa_demo = max((e for e in empreses if e["etapa_crm"] == "Col·laboradora"), key=pes_empresa)
    # Una oferta nova de l'empresa de demostració que espera la validació de l'admin
    ini = date(2027, 3, 8)
    ofertes.append({
        "id": f"O{len(ofertes) + 1:03d}", "empresa_id": empresa_demo["id"], "titol": "Desenvolupament back-end amb PHP",
        "descripcio": "Manteniment i noves funcionalitats de les aplicacions internes de l'empresa.",
        "requeriments": "PHP i SQL. Es valora Laravel.", "cicles": "DAW", "places": 1,
        "data_inici": iso(ini), "data_fi": iso(ini + timedelta(days=95)), "horari": "Dl-Dv 9:00-14:00",
        "presencialitat": "Híbrida", "ubicacio": empresa_demo["poblacio"], "estat": "Pendent de validar",
        "data_publicacio": "", "data_limit": "", "notificada": "",
    })
    # Tutor/a de pràctiques de l'institut (pestanya Tutors) amb més alumnat
    tutor_demo = max((t for t in tutors if t["tipus"] == "Centre"), key=lambda t: sum(1 for a in alumnes if a["tutor_centre_id"] == t["id"]))
    # Tutor/a de l'empresa de demostració (import_empresa) amb més alumnat
    tutor_emp_demo = max((t for t in tutors if t["tipus"] == "Empresa" and t["empresa_id"] == empresa_demo["id"]),
                         key=lambda t: sum(1 for p in practiques if p["tutor_empresa_id"] == t["id"]))
    tutor_emp_demo["email"] = "tutor.empresa.demo@example.com"
    usuaris = [
        {"email": "admin.demo@example.com", "rol": "admin", "ref_id": "", "nom": "Coordinació de pràctiques"},
        {"email": "alumne.demo@example.com", "rol": "alumne", "ref_id": alumne_demo["id"], "nom": f"{alumne_demo['nom']} {alumne_demo['cognoms']}"},
        {"email": "empresa.demo@example.com", "rol": "empresa", "ref_id": empresa_demo["id"], "nom": empresa_demo["nom"]},
        {"email": "tutor.demo@example.com", "rol": "tutor_centre", "ref_id": tutor_demo["id"], "nom": tutor_demo["nom"]},
    ]
    for k, u in enumerate(usuaris, 1):
        sal = hashlib.sha256(f"gestitb-{u['email']}".encode()).hexdigest()[:16]
        hash_ = hashlib.sha256(f"{sal}:{CONTRASENYA_DEMO}".encode()).hexdigest()
        u.update({"id": f"U{k:03d}", "estat": "Actiu", "data_alta": iso(AVUI), "contrasenya": f"s1${sal}${hash_}"})

    cicles = [{"codi": c, "nom": n, "sectors_afins": "; ".join(s)} for c, (n, s) in CICLES.items()]

    taules = {
        "Empreses": empreses, "Interaccions": interaccions, "Alumnes": alumnes, "Tutors": tutors,
        "Practiques": practiques, "Seguiments": seguiments, "Ofertes": ofertes,
        "Candidatures": candidatures, "Usuaris": usuaris,
    }
    exportar_format_institut(taules, tutor_demo)


# ---------------------------------------------------------------------------
# Escriptura en el format del full de coordinació de l'institut (data/plantilla_coordinacio.xlsx)
FULL_CICLE = {"SMX": "SMX", "ASIX": "ASIX", "DAM": "DAM", "DAMV": "DAMv", "DAW": "DAWe", "A3D": "A3D"}
CICLE_TUTORS = {"SMX": "SMX", "ASIX": "ASIXc", "DAM": "DAM", "DAMV": "DAMv", "DAW": "DAWe", "A3D": "A3D"}
MESOS = ["Sept.", "Oct.", "Nov.", "Des.", "Gen.", "Febr.", "Març", "Abril", "Maig", "Juny", "Jul."]


def jslug(text):
    """El mateix que slug() de js/llibre.js (per calcular els identificadors)."""
    t = unicodedata.normalize("NFD", str(text).strip().lower())
    t = "".join(c for c in t if not ("\u0300" <= c <= "\u036f"))
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")[:40]


def capcalera(ws, fila):
    """{clau: columna} com capcalera() de js/llibre.js."""
    cols, vistes, mes = {}, {}, ""
    for c in range(1, ws.max_column + 1):
        clau = re.sub(r"\s+", " ", str(ws.cell(fila, c).value or "")).strip()
        if fila == 3:
            m = re.sub(r"\s+", " ", str(ws.cell(2, c).value or "")).strip()
            if m in MESOS:
                mes = m
            if clau in ("A", "T") and mes:
                clau = f"{mes} {clau}"
            elif not clau:
                clau = re.sub(r"\s+", " ", str(ws.cell(1, c).value or "")).strip()
        if not clau:
            continue
        vistes[clau] = vistes.get(clau, 0) + 1
        if vistes[clau] > 1:
            clau = f"{clau} #{vistes[clau]}"
        cols[clau] = c
    return cols


def a_data(v):
    return date.fromisoformat(v) if v else None


def festius_mostra():
    """Calendari escolar de mostra (curs 2026-2027): festius, vacances i dies de lliure disposició."""
    dies = [("2026-10-12", "Festiu", "Festa nacional d'Espanya"), ("2026-12-07", "Festiu no laboral", "Dia de lliure disposició"),
            ("2026-12-08", "Festiu", "La Immaculada"), ("2026-12-25", "Festiu", "Nadal"), ("2027-01-01", "Festiu", "Cap d'any"),
            ("2027-01-06", "Festiu", "Reis"), ("2027-02-08", "Festiu no laboral", "Dia de lliure disposició"),
            ("2027-03-29", "Festiu", "Dilluns de Pasqua"), ("2027-05-17", "Festiu", "Segona Pasqua (festa local)"),
            ("2027-06-24", "Festiu", "Sant Joan")]
    for inici, fi, nom in [("2026-12-21", "2027-01-07", "Vacances de Nadal"), ("2027-03-22", "2027-03-26", "Vacances de Setmana Santa")]:
        d = date.fromisoformat(inici)
        while d <= date.fromisoformat(fi):
            if d.weekday() < 5 and iso(d) not in [x[0] for x in dies]:
                dies.append((iso(d), "Vacances", nom))
            d += timedelta(days=1)
    dies.sort()
    return [{"id": f"F{k:03d}", "data": d, "tipus": t, "descripcio": n} for k, (d, t, n) in enumerate(dies, 1)]


def full_simple(wb, nom, files, cols):
    ws = wb.create_sheet(nom)
    ws.append(cols)
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF")
        c.fill = PatternFill("solid", fgColor="1B64BE")
    for f in files:
        ws.append([("" if f.get(c) is None else str(f.get(c))) for c in cols])
    for i, c in enumerate(cols, 1):
        ample = max([len(str(c))] + [len(str(f.get(c, ""))) for f in files])
        ws.column_dimensions[ws.cell(1, i).column_letter].width = min(ample + 2, 50)
    ws.freeze_panes = "A2"


def exportar_format_institut(t, tutor_demo):
    wb = load_workbook(ARREL / "data" / "plantilla_coordinacio.xlsx")
    tutor = {x["id"]: x for x in t["Tutors"]}
    alumne = {a["id"]: a for a in t["Alumnes"]}
    empresa = {e["id"]: e for e in t["Empreses"]}
    practica = {p["alumne_id"]: p for p in t["Practiques"]}
    # Identificadors tal com els calcula js/llibre.js
    id_tutor = {x["id"]: ("TC-" + jslug(x["nom"])) if x["tipus"] == "Centre" else ("TE-" + jslug(x["email"])) for x in t["Tutors"]}
    id_practica = {p["id"]: "P-" + p["alumne_id"] for p in t["Practiques"]}

    # --- Tutors de l'institut (pestanya Tutors): noms, hores, cicles i correu
    ws = wb["Tutors"]
    cap = capcalera(ws, 1)
    col_correu = ws.max_column + 1
    for c in range(1, ws.max_column + 1):
        if not ws.cell(1, c).value and c > 13:
            col_correu = c
            break
    ws.cell(1, col_correu, "Correu").font = Font(bold=True)
    centre = [x for x in t["Tutors"] if x["tipus"] == "Centre"]
    for r in range(2, ws.max_row + 1):
        for c in (cap["Tutor@s"], cap["Hores_total"], cap["Hores reunió"], cap["Cicles"], col_correu):
            ws.cell(r, c).value = None
        for c in range(8, 14):  # resultats calculats de la fórmula FILTER (es recalculen a Google)
            if r > 2:
                ws.cell(r, c).value = None
    for i, x in enumerate(centre, 2):
        cicles = sorted({a["cicle"] for a in t["Alumnes"] if a["tutor_centre_id"] == x["id"]})
        ws.cell(i, cap["Tutor@s"], x["nom"])
        ws.cell(i, cap["Hores_total"], len([a for a in t["Alumnes"] if a["tutor_centre_id"] == x["id"]]) * 2)
        ws.cell(i, cap["Hores reunió"], 1)
        ws.cell(i, cap["Cicles"], ", ".join(CICLE_TUTORS[c] for c in cicles))
        ws.cell(i, col_correu, "tutor.demo@example.com" if x["id"] == tutor_demo["id"] else x["email"])

    # --- Empreses (import_empresa)
    ws = wb["import_empresa"]
    cap = capcalera(ws, 1)
    col_id = ws.max_column + 1
    ws.cell(1, col_id, "ID portal").font = Font(bold=True)
    r = 2
    for e in t["Empreses"]:
        # Una fila per tutor/a d'empresa: si n'hi ha N, l'empresa ha omplert el formulari N vegades
        tes = [x for x in t["Tutors"] if x["tipus"] == "Empresa" and x["empresa_id"] == e["id"]] or [None]
        carrer, num = (e["adreca"].rsplit(", ", 1) + [""])[:2]
        resp = f"{random.choice(NOMS)} {random.choice(COGNOMS)} {random.choice(COGNOMS)}"
        v = {
            "Marca de temps": datetime.fromisoformat(e["data_alta"]) + timedelta(hours=random.randint(8, 19), minutes=random.randint(0, 59)),
            "Nom i cognoms": e["contacte"], "Correu electrònic": e["email"], "Telèfon": tel(), "CIF/NIF": e["cif"], "Nom": e["nom"],
            "Tipus": random.choice(["Empresa privada", "Empresa privada", "Empresa privada", "Autònom/a", "Entitat sense ànim de lucre"]),
            "Ubicació": e["poblacio"], "Codi Postal": f"08{random.randint(0, 99):03d}", "Via": carrer, "Número": num,
            "Resta de l'adreça (Escala/pis/porta/ . . .)": random.choice(["", "1r 2a", "Planta 3", "Local"]), "Telèfon #2": e["telefon"],
            "Codi CCAE de l'activitat econòmica": random.choice(["6201", "6202", "6203", "6209", "6311", "5821", "5911", "7311"]),
            "Centre de treball": random.choice(["El mateix", "El mateix", "Diferent"]),
            "Nom i cognoms #2": resp, "Càrrec": random.choice(["Gerent", "Director/a", "Administrador/a", "CEO"]), "DNI": dni(),
            "Correu electrònic #2": f"direccio@{e['email'].split('@')[1]}", "Telèfon #3": e["telefon"], "Extensió telefònica": "",
            "Observacions": random.choice(["", "", "Preferència per alumnat de 2n curs", "Contactar per correu"]),
            "Responsable i Tutor són la mateixa persona?": "No",
        }
        if v["Centre de treball"] == "Diferent":
            v.update({"Nom #2": f"Oficina {e['poblacio']}", "Via #2": random.choice(CARRERS), "Numero": str(random.randint(1, 200)),
                      "Codi Postal #2": f"08{random.randint(0, 99):03d}"})
        for n, te in enumerate(tes):
            if te:
                v.update({"Nom i cognoms #3": te["nom"], "Càrrec #2": random.choice(["Responsable tècnic/a", "Cap de projecte", "Recursos humans"]),
                          "DNI #2": dni(), "Correu electrònic #3": te["email"], "Telèfon #4": te["telefon"]})
            if n:
                v["Marca de temps"] = v["Marca de temps"] + timedelta(days=random.randint(1, 20))
            for k, val in v.items():
                ws.cell(r, cap[k], val)
            ws.cell(r, col_id, e["id"])
            r += 1

    # --- Formulari de l'alumnat (form_alumnat): la majoria l'han omplert
    ws = wb["form_alumnat"]
    cap = capcalera(ws, 1)
    alumne_demo = next(u for u in t["Usuaris"] if u["rol"] == "alumne")["ref_id"]
    forms = {}
    r = 2
    for a in t["Alumnes"]:
        # L'alumnat que busca empresa (i s'apunta a ofertes) té el formulari complet
        if a["id"] != alumne_demo and a["id"] in practica and random.random() < 0.12:
            continue  # encara no l'ha omplert
        incomplet = a["id"] != alumne_demo and a["id"] in practica and random.random() < 0.08
        v = {
            "Marca de temps": datetime(2026, 9, random.randint(10, 30), random.randint(8, 21), random.randint(0, 59)),
            "Adreça electrònica": a["email"], "Informació relativa sobre la protecció de dades.": "Accepto",
            "DNI/NIF (amb lletra 12345678A)": a["dni"], "Nom": a["nom"], "Cognoms": a["cognoms"],
            "Data de naixement": a_data(a["data_naixement"]), "Adreça": f"{random.choice(CARRERS)}, {random.randint(1, 250)}",
            "Codi Postal": f"08{random.randint(0, 99):03d}", "Població": random.choice(POBLACIONS),
            "Telèfon - Important per oferta de treball": a["telefon"],
            "Mail - Ha de ser un mail habitual que no sigui el correu de l'ITB": f"{slug(a['nom'])}.{slug(a['cognoms'].split()[0])}@gmail.com",
            "Tens DNIe o certificat digital?": random.choice(["Sí", "No"]),
            "Estàs donat d'alta a la seguretat social per alguna feina de caps de setmana, o altres": random.choice(["No", "No", "Sí"]),
            "Cobres alguna prestació (incapacitat, orfandat, atur o altres)": random.choice(["No", "No", "No", "Sí"]),
            "Núm. Segurerat Social (N.U.S.S.)": "" if incomplet else f"08{random.randint(10**9, 10**10 - 1)}",
            "Estudis Actuals": CICLES[a["cicle"]][0],
            "Estudis de procedència (aprovats)": random.choice(["ESO", "Batxillerat", "CFGM SMX", "CFGS ASIX", "Prova d'accés"]),
            "Tenint en compte la normativa de protecció de dades. Has de llegir la guia de protecció de dades que trobaràs a students.itb.cat": "L'he llegida",
            "Quin tipus de pràctiques prefereixes?": random.choice(["Dual", "FCT intensiva", "Indiferent"]),
            "Nivell que pots acreditar amb titulació / certificació oficial [Català]": random.choice(["B2", "C1", "C2", "Cap"]),
            "Nivell que pots acreditar amb titulació / certificació oficial [Castellà]": random.choice(["Nadiu", "C1", "Cap"]),
            "Nivell que pots acreditar amb titulació / certificació oficial [Anglès]": random.choice(["A2", "B1", "B2", "C1", "Cap"]),
            "Altres idiomes": random.choice(["", "", "Francès A2", "Alemany A1"]),
            "Mitjà de desplaçament per a fer les pràctiques": random.choice(["Transport públic", "Transport públic", "Bicicleta", "Cotxe", "A peu"]),
            "Tens alguna preferència per a realitzar determinades TASQUES durant les pràctiques? En cas afirmatiu, indicar quines":
                random.choice(["", "", "Desenvolupament web", "Sistemes i xarxes", "Ciberseguretat", "Modelatge 3D"]),
            "Coneixes alguna empresa on fer les pràctiques? En cas afirmatiu, indica el nom de la persona de contacte i de l'empresa": "",
            "T'agradaria estar a la borsa de treball del centre?": random.choice(["Sí", "Sí", "No"]),
        }
        for k, val in v.items():
            ws.cell(r, cap[k], val)
        forms[a["id"]] = True
        r += 1

    # --- Pestanyes dels cicles: alumnat, pràctica i seguiment mensual
    files_cicle = {}
    for a in sorted(t["Alumnes"], key=lambda a: (a["grup"], a["cognoms"], a["nom"])):
        files_cicle.setdefault(FULL_CICLE[a["cicle"]], []).append(a)
    for nom_full, llista in files_cicle.items():
        ws = wb[nom_full]
        ws.cell(2, 10, nom_full)  # títol de la pestanya (a la plantilla posa DAWe a totes)
        cap = capcalera(ws, 3)
        col_id = ws.max_column + 1
        ws.cell(3, col_id, "ID portal").font = Font(bold=True)
        for r, a in enumerate(llista, 4):
            p = practica.get(a["id"])
            v = {
                "Dossier": random.random() < 0.8, "Repeteix": random.random() < 0.05, "Abandona": bool(p and p["estat"] == "Cancel·lada"),
                "Digital": random.random() < 0.9, "Alumne 2º": True, "Info alum": a["id"] in forms, "DOCs DIG": random.random() < 0.7,
                "Alta SBID": bool(p) and random.random() < 0.85,
                "Estat": a["estat_full"],
                "Alumne": f"{a['nom']} {a['cognoms']}", "Correu": a["email"], "Grup": a["grup"],
                "Formulari": a["email"] if a["id"] in forms else "", "RAs1 No Sup.": random.choice([0, 0, 0, 1, 2]),
                "RAs2 No Sup.": random.choice([0, 0, 0, 1]), "Nota": round(random.uniform(5, 9.8), 2), "Faltes": random.randint(0, 25),
                "Tutors": tutor[a["tutor_centre_id"]]["nom"], "Supera fi": False,
            }
            if p:
                e = empresa[p["empresa_id"]]
                te = tutor[p["tutor_empresa_id"]]
                v.update({"Empresa": e["nom"], "NIF": e["cif"], "Tutor empresa": te["nom"], "Tlf. Tutor": te["telefon"], "Correu Tutor": te["email"],
                          "Data inici": a_data(p["data_inici"]), "Data fi": a_data(p["data_fi"])})
                inici = a_data(p["data_inici"])
                for i, mes in enumerate(MESOS):
                    any_mes, num_mes = (2026, 9 + i) if i < 4 else (2027, i - 3)
                    if date(any_mes, num_mes, 1) > AVUI or date(any_mes, num_mes, 28) < inici:
                        continue
                    v[f"{mes} A"] = random.choices(["F", "P", "A"], weights=[8, 1, 1])[0]
                    v[f"{mes} T"] = random.choices(["F", "P", "A"], weights=[7, 2, 1])[0]
            for k, val in v.items():
                ws.cell(r, cap[k], val)
            ws.cell(r, col_id, a["id"])

    # --- Pestanyes pròpies del portal
    for x in t["Interaccions"]:
        x["autor_id"] = id_tutor.get(x["autor_id"], x["autor_id"])
    for x in t["Seguiments"]:
        x["practica_id"] = id_practica[x["practica_id"]]
        x["autor_id"] = id_tutor.get(x["autor_id"], x["autor_id"])
    for u in t["Usuaris"]:
        if u["rol"] == "tutor_centre":
            u["ref_id"] = id_tutor[u["ref_id"]]
    camps_crm = ["id", "sector", "places", "conveni_estat", "conveni_num", "conveni_vigencia", "valoracio", "web", "descripcio",
                 "etapa_crm", "origen", "responsable_id", "proper_contacte"]
    for e in t["Empreses"]:
        e["responsable_id"] = id_tutor.get(e["responsable_id"], e["responsable_id"])
    full_simple(wb, "Ofertes", t["Ofertes"], list(t["Ofertes"][0]))
    full_simple(wb, "Candidatures", t["Candidatures"], list(t["Candidatures"][0]))
    full_simple(wb, "Usuaris", t["Usuaris"], ["id", "email", "rol", "ref_id", "nom", "estat", "data_alta", "contrasenya"])
    full_simple(wb, "Interaccions", t["Interaccions"], list(t["Interaccions"][0]))
    full_simple(wb, "Seguiments", t["Seguiments"], list(t["Seguiments"][0]))
    full_simple(wb, "Portal_Empreses", t["Empreses"], camps_crm)
    # Seguiment de l'acord: signatures del REF 05 i REF 06 (alumne, empresa i institut)
    signatures = ["ref05_alumne", "ref05_empresa", "ref05_institut", "ref06_alumne", "ref06_empresa", "ref06_institut"]
    ordre = sorted(t["Practiques"], key=lambda p: p["data_inici"])
    for k, p in enumerate(ordre):
        n = 6 if k < 2 else (3 if k < 4 else 0)
        for j, camp in enumerate(signatures):
            p[camp] = iso(date.fromisoformat(p["data_inici"]) + timedelta(days=j)) if j < n and p["data_inici"] <= iso(AVUI) else ""
    full_simple(wb, "Portal_Practiques", [dict(p, id=id_practica[p["id"]]) for p in t["Practiques"]],
                ["id", "hores_totals", "hores_fetes", "horari", "presencialitat", "nota_empresa", "nota_final"] + signatures)

    # Calendari escolar (mostra, curs 2026-2027): dies sense pràctiques
    festius = festius_mostra()
    full_simple(wb, "Festius", festius, ["id", "data", "tipus", "descripcio"])
    # Calendaris de dos acords que encara no han començat: un per acceptar (l'empresa ja l'ha acceptat) i un en preparació
    dies_lliures = {f["data"] for f in festius}
    futurs = [p for p in ordre if p["data_inici"] > iso(AVUI)][:2]
    calendaris = []
    for k, p in enumerate(futurs):
        hores_dia, total = 5, (515 if "General" in p["modalitat"] else 1000)
        d, acumulat, dies = date.fromisoformat(p["data_inici"]), 0, []
        while acumulat < total:
            if d.weekday() < 5 and iso(d) not in dies_lliures:
                dies.append(f"{iso(d)}={hores_dia}")
                acumulat += hores_dia
            d += timedelta(days=1)
        calendaris.append({
            "id": "K-" + id_practica[p["id"]], "practica_id": id_practica[p["id"]], "estat": "Proposat" if k == 0 else "Esborrany",
            "hores_totals": total, "hores_dia": hores_dia, "dies_setmana": "1;2;3;4;5", "dies": ";".join(dies),
            "data_inici": dies[0].split("=")[0], "data_fi": dies[-1].split("=")[0], "hores_planificades": acumulat, "total_dies": len(dies),
            "acceptat_empresa": iso(AVUI) if k == 0 else "", "acceptat_institut": "", "data_actualitzacio": iso(AVUI),
        })
    full_simple(wb, "Calendaris", calendaris, ["id", "practica_id", "estat", "hores_totals", "hores_dia", "dies_setmana", "dies",
                                              "data_inici", "data_fi", "hores_planificades", "total_dies", "acceptat_empresa",
                                              "acceptat_institut", "data_actualitzacio", "dies_lliures", "modificacions"])
    full_simple(wb, "Portal_Alumnes", [a for a in t["Alumnes"] if a["observacions"]], ["id", "cv_url", "observacions", "curs"])
    desti = ARREL / "data" / "GestITB_Practiques.xlsx"
    wb.save(desti)

    # Còpia incrustada (per obrir index.html sense servidor): el llibre com a {pestanya: [[valors]]}
    wb2 = load_workbook(desti)
    llibre = {}
    for ws in wb2.worksheets:
        files = []
        for fila in ws.iter_rows(values_only=True):
            out = []
            for v in fila:
                if isinstance(v, datetime):
                    v = v.strftime("%Y-%m-%d %H:%M") if (v.hour or v.minute) else v.strftime("%Y-%m-%d")
                elif isinstance(v, date):
                    v = v.isoformat()
                elif isinstance(v, str) and v.startswith("="):
                    v = ""
                elif v is None:
                    v = ""
                out.append(v)
            files.append(out)
        llibre[ws.title] = files
    with open(ARREL / "js" / "dades-demo.js", "w", encoding="utf-8") as f:
        f.write("// Generat per scripts/generar_dades.py. Dades inventades en el format del full de coordinació.\n")
        f.write("window.LLIBRE_DEMO = " + json.dumps(llibre, ensure_ascii=False, separators=(",", ":")) + ";\n")
    for nom in wb2.sheetnames:
        print(f"{nom}: {wb2[nom].max_row} files")


if __name__ == "__main__":
    main()
