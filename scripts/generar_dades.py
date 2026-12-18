"""Genera dades inventades per al portal de pràctiques.

Crea data/GestITB_Practiques.xlsx (una pestanya per taula), llest per pujar a
Google Drive i obrir com a Full de càlcul de Google, i js/dades-demo.js amb les
mateixes dades perquè el portal funcioni encara que s'obri sense servidor web.

Ús:  python3 scripts/generar_dades.py
"""
import hashlib
import json
import random
from datetime import date, timedelta
from pathlib import Path

from openpyxl import Workbook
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

EMPRESES = [
    ("Nexum Software SL", "Desenvolupament de programari"), ("Bitàcola Apps SL", "Desenvolupament de programari"),
    ("Codeport Barcelona SL", "Desenvolupament de programari"), ("Llum Digital SCCL", "Agència digital"),
    ("Pixelària Studio SL", "Agència digital"), ("Marea Comunicació SL", "Agència digital"),
    ("Xarxa Segura SL", "Ciberseguretat"), ("Escut Cyber SL", "Ciberseguretat"),
    ("Datacentre Vallès SA", "Sistemes i xarxes"), ("Fibranet Telecom SL", "Sistemes i xarxes"),
    ("Servitec Informàtica SL", "Suport tècnic"), ("Reparaclick SL", "Suport tècnic"),
    ("Consultoria Àgora TIC SL", "Consultoria TIC"), ("Grup Dàlia Consulting SA", "Consultoria TIC"),
    ("BotigaVerda SL", "Comerç electrònic"), ("Mercat Online BCN SL", "Comerç electrònic"),
    ("Ajuntament de Sant Feliu (TIC)", "Sistemes i xarxes"), ("Hospital Demo (Informàtica)", "Suport tècnic"),
    ("Cloudia Systems SL", "Desenvolupament de programari"), ("Ritme Media SL", "Agència digital"),
    ("Logística Mediterrània SA", "Consultoria TIC"), ("Kernel Lab SL", "Ciberseguretat"),
    ("Pixel Forge Games SL", "Videojocs"), ("Lúdic Barcelona SL", "Videojocs"), ("Drac Interactive SL", "Videojocs"),
    ("Animatek 3D SL", "Animació 3D"), ("Estudi Volum SL", "Animació 3D"), ("Render Mediterrani SL", "Animació 3D"),
]
# Empreses en prospecció (encara no col·laboren)
PROSPECTES = [
    ("Quàntic Robotics SL", "Desenvolupament de programari"), ("Vermut Creatiu SL", "Agència digital"),
    ("Hostalnet SL", "Sistemes i xarxes"), ("Ciberdefensa Ibèrica SA", "Ciberseguretat"),
    ("Taller Web Gràcia SL", "Agència digital"), ("Realitat Virtual Lab SL", "Animació 3D"),
    ("Innova Edtech SL", "Desenvolupament de programari"), ("Suport 24h SL", "Suport tècnic"),
    ("Clúster Fintech BCN", "Consultoria TIC"), ("Indie Cat Games SL", "Videojocs"),
    ("Arquitectura Núvol SL", "Sistemes i xarxes"), ("GameForge Studio SL", "Desenvolupament de programari"),
    ("Mobilitat Verda SA", "Consultoria TIC"), ("Seguretat Pime SL", "Ciberseguretat"),
]
ETAPES = ["Identificada", "Contactada", "Interessada", "Negociant conveni", "Col·laboradora", "Descartada"]
ORIGENS = ["Antic alumne", "Fira d'empreses", "LinkedIn", "Recomanació", "Borsa de treball", "L'empresa ens va contactar"]
POBLACIONS = ["Barcelona", "Barcelona", "Barcelona", "L'Hospitalet", "Badalona", "Sabadell", "Terrassa",
              "Sant Cugat", "Cornellà", "Mataró"]
CARRERS = ["c/ Pujades", "c/ Llacuna", "av. Diagonal", "c/ Bolívia", "c/ Tànger", "rambla de Catalunya",
           "c/ Aragó", "c/ Pallars", "c/ Roc Boronat", "passeig de Gràcia"]

TUTORS_CENTRE = [
    ("TC01", "Lluís Belmonte", "Informàtica"), ("TC02", "Montse Arnau", "Informàtica"),
    ("TC03", "Jordi Ribas", "Informàtica"), ("TC04", "Núria Pujol", "Informàtica"),
    ("TC05", "Carles Domènech", "Videojocs i Animació"), ("TC06", "Rosa Comas", "Videojocs i Animació"),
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

    # Empreses en prospecció
    for k, (nom, sector) in enumerate(PROSPECTES, len(EMPRESES) + 1):
        etapa = random.choices(ETAPES[:4] + ETAPES[5:], weights=[4, 4, 3, 2, 1])[0]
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
    tutor_cicle = {"DAM": ["TC01", "TC02"], "DAW": ["TC03"], "ASIX": ["TC04", "TC02"], "SMX": ["TC03", "TC04"], "DAMV": ["TC05"], "A3D": ["TC06", "TC05"]}
    for k in range(1, 81):
        while True:
            nom, c1, c2 = random.choice(NOMS), random.choice(COGNOMS), random.choice(COGNOMS)
            if (nom, c1, c2) not in usats:
                usats.add((nom, c1, c2))
                break
        cicle = random.choices(list(CICLES), weights=[12, 10, 12, 14, 10, 9])[0]
        alumnes.append({
            "id": f"A{k:03d}", "nom": nom, "cognoms": f"{c1} {c2}", "dni": dni(),
            "email": f"{slug(nom)}.{slug(c1)}{k}@alumnes.itb.cat", "telefon": tel(),
            "cicle": cicle, "grup": random.choice(grups[cicle]), "curs": "2026-2027",
            "tutor_centre_id": random.choice(tutor_cicle[cicle]),
            "data_naixement": iso(date(random.randint(2000, 2007), random.randint(1, 12), random.randint(1, 28))),
            "cv_url": "",
            "observacions": random.choice(["", "", "", "", "Necessita empresa a prop de Sabadell", "Busca horari de tarda",
                                           "Interessat en ciberseguretat", "Portfoli de projectes 3D molt complet",
                                           "Exempt parcialment per experiència laboral"]),
        })

    # Pràctiques
    places_lliures = {e["id"]: e["places"] for e in empreses}
    practiques, seguiments, documents = [], [], []
    for a in alumnes:
        if random.random() < 0.15:
            continue  # alumne/a encara sense plaça
        sectors = CICLES[a["cicle"]][1]
        candidates = [e for e in empreses if e["etapa_crm"] == "Col·laboradora" and e["sector"] in sectors and places_lliures[e["id"]] > 0]
        if not candidates:
            continue
        e = random.choice(candidates)
        places_lliures[e["id"]] -= 1
        tram = random.choices(["finalitzada", "en_curs", "pendent", "cancel"], weights=[15, 50, 30, 4])[0]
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
        tutor_emp = next(t for t in tutors if t["empresa_id"] == e["id"])
        p = {
            "id": f"P{len(practiques) + 1:03d}", "alumne_id": a["id"], "empresa_id": e["id"], "tutor_centre_id": a["tutor_centre_id"],
            "tutor_empresa_id": tutor_emp["id"], "modalitat": random.choice(["Formació en empresa", "Formació en empresa", "Dual intensiva"]),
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
        for _ in range(random.choice([1, 1, 2])):
            estat = random.choices(["Publicada", "Tancada", "Esborrany"], weights=[7, 2, 1])[0]
            if e["etapa_crm"] == "Negociant conveni":
                estat = "Esborrany"
            ini = date(2027, 3, 1) + timedelta(days=random.choice([0, 7, 14]))
            o = {
                "id": f"O{len(ofertes) + 1:03d}", "empresa_id": e["id"],
                "titol": random.choice(TITOLS.get(e["sector"], ["Pràctiques al departament TIC"])),
                "descripcio": "Incorporació a l'equip per participar en projectes reals amb un tutor/a assignat. Es valorarà la proactivitat i les ganes d'aprendre.",
                "cicles": ";".join(cicles_de_sector.get(e["sector"], [])), "places": random.choice([1, 1, 2, 3]),
                "data_inici": iso(ini), "data_fi": iso(ini + timedelta(days=95)),
                "horari": random.choice(["Dl-Dv 9:00-14:00", "Dl-Dv 8:00-15:00", "Dl-Dj 15:00-20:00"]),
                "presencialitat": random.choice(["Presencial", "Presencial", "Híbrida"]), "ubicacio": e["poblacio"],
                "estat": estat, "data_publicacio": iso(AVUI - timedelta(days=random.randint(3, 60))) if estat != "Esborrany" else "",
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
        if estat in ("Entrevista", "Finalista", "Acceptada") or (estat == "Rebutjada" and random.random() < 0.4):
            dia = (AVUI + timedelta(days=random.randint(1, 15))) if estat == "Entrevista" else data + timedelta(days=random.randint(3, 12))
            entrevista = f"{iso(dia)}T{random.choice(['09:30', '10:00', '11:30', '12:00', '16:00'])}"
        candidatures.append({
            "id": f"C{len(candidatures) + 1:04d}", "oferta_id": o["id"], "alumne_id": a["id"], "data": iso(data),
            "estat": estat, "missatge": random.choice(["", "M'interessa molt el projecte.", "Tinc el portfoli al CV.", "Disponibilitat total d'horari."]),
            "notes_empresa": "" if estat == "Enviada" else random.choice(["", "Bon perfil", "Entrevista feta", "Encaixa amb l'equip"]),
            "entrevista_data": entrevista,
            "entrevista_lloc": random.choice(["Oficines de l'empresa", "Google Meet", "Microsoft Teams"]) if entrevista else "",
            "motiu_rebuig": random.choice(MOTIUS) if estat == "Rebutjada" else "",
            "data_actualitzacio": iso(data + timedelta(days=random.randint(0, 10))),
        })

    practica_de = {p["alumne_id"]: p for p in practiques if p["estat"] in ("En curs", "Pendent d'inici")}
    finalitzats = {p["alumne_id"] for p in practiques if p["estat"] == "Finalitzada"}
    for a in alumnes:
        afins = [o for o in ofertes if a["cicle"] in o["cicles"].split(";") and o["estat"] != "Esborrany"]
        p = practica_de.get(a["id"])
        if p:
            propies = [o for o in oferta_de_empresa.get(p["empresa_id"], []) if o["estat"] != "Esborrany"]
            if propies:
                nova_candidatura(a, propies[0], "Acceptada", AVUI - timedelta(days=random.randint(30, 90)))
            altres = [o for o in afins if o["empresa_id"] != p["empresa_id"]]
            for o in random.sample(altres, k=min(1, len(altres))):
                nova_candidatura(a, o, random.choice(["Rebutjada", "Retirada"]), AVUI - timedelta(days=random.randint(30, 90)))
        elif a["id"] not in finalitzats:
            publicades = [o for o in afins if o["estat"] == "Publicada"]
            for o in random.sample(publicades, k=min(random.randint(0, 3), len(publicades))):
                nova_candidatura(a, o, random.choices(["Enviada", "En revisió", "Entrevista", "Finalista", "Rebutjada"], weights=[4, 3, 2, 2, 1])[0],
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
    lliures = [o for o in ofertes if alumne_demo["cicle"] in o["cicles"].split(";") and o["estat"] != "Esborrany" and o["id"] not in ja]
    for estat in ["Entrevista", "Rebutjada", "Retirada"]:
        if estat not in estats_demo and lliures:
            nova_candidatura(alumne_demo, lliures.pop(0), estat, AVUI - timedelta(days=random.randint(5, 30)))

    def pes_empresa(e):
        ofs = {o["id"] for o in oferta_de_empresa.get(e["id"], [])}
        return (sum(1 for c in candidatures if c["oferta_id"] in ofs), sum(1 for p in practiques if p["empresa_id"] == e["id"]))
    empresa_demo = max((e for e in empreses if e["etapa_crm"] == "Col·laboradora"), key=pes_empresa)
    tutor_demo = next(t for t in tutors if t["empresa_id"] == empresa_demo["id"])
    usuaris = [
        {"email": "admin.demo@example.com", "rol": "admin", "ref_id": "", "nom": "Coordinació de pràctiques"},
        {"email": "alumne.demo@example.com", "rol": "alumne", "ref_id": alumne_demo["id"], "nom": f"{alumne_demo['nom']} {alumne_demo['cognoms']}"},
        {"email": "empresa.demo@example.com", "rol": "empresa", "ref_id": empresa_demo["id"], "nom": empresa_demo["nom"]},
        {"email": "tutor.empresa.demo@example.com", "rol": "tutor_empresa", "ref_id": tutor_demo["id"], "nom": tutor_demo["nom"]},
    ]
    for k, u in enumerate(usuaris, 1):
        sal = hashlib.sha256(f"gestitb-{u['email']}".encode()).hexdigest()[:16]
        hash_ = hashlib.sha256(f"{sal}:{CONTRASENYA_DEMO}".encode()).hexdigest()
        u.update({"id": f"U{k:03d}", "estat": "Actiu", "data_alta": iso(AVUI), "contrasenya": f"s1${sal}${hash_}"})

    cicles = [{"codi": c, "nom": n, "sectors_afins": "; ".join(s)} for c, (n, s) in CICLES.items()]

    taules = {
        "Empreses": empreses, "Interaccions": interaccions, "Alumnes": alumnes, "Tutors": tutors,
        "Practiques": practiques, "Seguiments": seguiments, "Documents": documents, "Ofertes": ofertes,
        "Candidatures": candidatures, "Usuaris": usuaris, "Cicles": cicles,
    }

    # Còpia incrustada per al mode demostració
    with open(ARREL / "js" / "dades-demo.js", "w", encoding="utf-8") as f:
        f.write("// Generat per scripts/generar_dades.py. Dades inventades.\n")
        f.write("window.DADES_DEMO = " + json.dumps(taules, ensure_ascii=False, indent=0) + ";\n")

    # Llibre Excel per a Google Drive
    wb = Workbook()
    wb.remove(wb.active)
    for nom, files in taules.items():
        cols = list(files[0])
        cols = [c for c in cols if c == "id"] + [c for c in cols if c != "id"]
        ws = wb.create_sheet(nom)
        ws.append(cols)
        for c in ws[1]:
            c.font = Font(bold=True, color="FFFFFF")
            c.fill = PatternFill("solid", fgColor="1B64BE")
        for fila in files:
            ws.append([fila[c] for c in cols])
        for i, c in enumerate(cols, 1):
            ample = max(len(str(c)), *(len(str(fl[c])) for fl in files))
            ws.column_dimensions[ws.cell(1, i).column_letter].width = min(ample + 2, 50)
        ws.freeze_panes = "A2"
    wb.save(ARREL / "data" / "GestITB_Practiques.xlsx")
    for nom, files in taules.items():
        print(f"{nom}: {len(files)} files")


if __name__ == "__main__":
    main()
