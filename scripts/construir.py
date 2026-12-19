"""Prepara la carpeta apps-script/ per copiar-la (o pujar-la amb clasp) a Google Apps Script.

Copia js/regles.js (permisos) i js/llibre.js (lectura i escriptura del full de càlcul)
com a apps-script/Regles.gs i apps-script/Llibre.gs: el servidor fa servir el mateix codi que el portal.

Ús:  python3 scripts/construir.py
"""
from pathlib import Path

ARREL = Path(__file__).resolve().parent.parent
for js, gs in (("regles.js", "Regles.gs"), ("llibre.js", "Llibre.gs")):
    origen = (ARREL / "js" / js).read_text(encoding="utf-8")
    capcalera = f"// FITXER GENERAT a partir de js/{js} amb scripts/construir.py. No l'editis aquí.\n"
    (ARREL / "apps-script" / gs).write_text(capcalera + origen, encoding="utf-8")
    print(f"apps-script/{gs} actualitzat")
