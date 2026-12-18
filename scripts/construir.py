"""Prepara la carpeta apps-script/ per copiar-la (o pujar-la amb clasp) a Google Apps Script.

Copia js/regles.js com a apps-script/Regles.gs perquè el servidor apliqui
exactament les mateixes regles de permisos que el portal.

Ús:  python3 scripts/construir.py
"""
from pathlib import Path

ARREL = Path(__file__).resolve().parent.parent
origen = (ARREL / "js" / "regles.js").read_text(encoding="utf-8")
capcalera = "// FITXER GENERAT a partir de js/regles.js amb scripts/construir.py. No l'editis aquí.\n"
(ARREL / "apps-script" / "Regles.gs").write_text(capcalera + origen, encoding="utf-8")
print("apps-script/Regles.gs actualitzat")
