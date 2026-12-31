"""Prepara el portal per publicar-lo.

1. A index.html posa a cada script i full d'estils propi una versió (?v=…) calculada del contingut: quan un
   fitxer canvia, el navegador el torna a baixar en lloc de fer servir la còpia desada.
2. Prepara la carpeta apps-script/ per copiar-la (o pujar-la amb clasp) a Google Apps Script.

Copia js/regles.js (permisos) i js/llibre.js (lectura i escriptura del full de càlcul)
com a apps-script/Regles.gs i apps-script/Llibre.gs: el servidor fa servir el mateix codi que el portal.

Ús:  python3 scripts/construir.py
"""
import hashlib
import re
from pathlib import Path

ARREL = Path(__file__).resolve().parent.parent
for js, gs in (("regles.js", "Regles.gs"), ("llibre.js", "Llibre.gs")):
    origen = (ARREL / "js" / js).read_text(encoding="utf-8")
    capcalera = f"// FITXER GENERAT a partir de js/{js} amb scripts/construir.py. No l'editis aquí.\n"
    (ARREL / "apps-script" / gs).write_text(capcalera + origen, encoding="utf-8")
    print(f"apps-script/{gs} actualitzat")

index = ARREL / "index.html"


def amb_versio(m):
    versio = hashlib.sha256((ARREL / m[2]).read_bytes()).hexdigest()[:10]
    return f'{m[1]}{m[2]}?v={versio}"'


html = index.read_text(encoding="utf-8")
index.write_text(re.sub(r'((?:src|href)=")((?:js|css)/[^"?]+)(?:\?v=[^"]*)?"', amb_versio, html), encoding="utf-8")
print("index.html: versions actualitzades")
