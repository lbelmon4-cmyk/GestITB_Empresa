#!/usr/bin/env python3
"""Servei d'IA del portal GestITB, per a l'estació (només biblioteca estàndard de Python).

El portal és una pàgina pública i no pot guardar cap clau. Aquest servei corre a l'estació, guarda la clau de
l'Open WebUI en un fitxer que només pot llegir el teu usuari i passa les preguntes del portal a l'assistent:

    portal (navegador de l'estació)  ->  aquest servei (127.0.0.1:8770)  ->  Open WebUI (localhost:3000)

- Només escolta en aquest ordinador i només accepta peticions fetes des de l'adreça del portal.
- Només sap fer una cosa: preguntar a l'assistent triat. No desa ni registra les preguntes ni les respostes.

Ús:  python3 servei_ia.py installa      demana la clau, tria l'assistent i deixa el servei en marxa
     python3 servei_ia.py comprova      diu si tot respon
     python3 servei_ia.py desinstalla   atura el servei i esborra la clau d'aquest ordinador
"""
import getpass
import json
import os
import shutil
import subprocess
import sys
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = 8770
ORIGEN = "https://lbelmon4-cmyk.github.io"
OPEN_WEBUI = "http://localhost:3000"
ASSISTENT = "empresa_ITB"
CONFIG = Path(os.environ.get("XDG_CONFIG_HOME") or Path.home() / ".config") / "gestitb-ia" / "config.json"
PROGRAMA = Path.home() / ".local" / "share" / "gestitb-ia" / "servei_ia.py"
UNITAT = Path.home() / ".config" / "systemd" / "user" / "gestitb-ia.service"
MAX_COS = 200_000
MAX_MISSATGES = 40
MAX_TEXT = 12_000

# Sense servidor intermediari: la clau i les preguntes no surten de l'estació
OBRIDOR = urllib.request.build_opener(urllib.request.ProxyHandler({}))


class ErrorIA(Exception):
    """Error amb un text que es pot ensenyar a qui pregunta."""


def crida(cfg, cami, dades=None, temps=20):
    req = urllib.request.Request(
        cfg["open_webui"] + cami, data=None if dades is None else json.dumps(dades).encode(),
        headers={"Authorization": f"Bearer {cfg['clau']}", "Content-Type": "application/json"})
    try:
        return OBRIDOR.open(req, timeout=temps)
    except urllib.error.HTTPError as e:
        if e.code in (401, 403):
            raise ErrorIA("L'Open WebUI no accepta la clau. Torna a executar «installa» amb una clau nova.") from None
        raise ErrorIA(f"L'Open WebUI ha respost amb l'error {e.code}. Comprova que el model està engegat.") from None
    except OSError:
        raise ErrorIA("L'Open WebUI no respon. Comprova que està engegat.") from None


def llista_models(cfg):
    with crida(cfg, "/api/models") as r:
        try:
            return json.load(r)["data"]
        except (ValueError, KeyError, TypeError):
            raise ErrorIA("L'Open WebUI ha donat una resposta inesperada.") from None


def missatges_valids(cos):
    ms = cos.get("missatges") if isinstance(cos, dict) else None
    if not isinstance(ms, list) or not 0 < len(ms) <= MAX_MISSATGES:
        raise ValueError
    nets = []
    for m in ms:
        # Les instruccions són les de l'assistent: des del portal no se'n poden enviar d'altres
        if not isinstance(m, dict) or m.get("rol") not in ("user", "assistant"):
            raise ValueError
        text = m.get("text")
        if not isinstance(text, str) or not text.strip() or len(text) > MAX_TEXT:
            raise ValueError
        nets.append({"role": m["rol"], "content": text})
    if nets[-1]["role"] != "user":
        raise ValueError
    return nets


def noms_fonts(sources):
    noms = []
    for s in sources if isinstance(sources, list) else []:
        if not isinstance(s, dict):
            continue
        metas = [m for m in s.get("metadata") or [] if isinstance(m, dict)]
        for nom in [m.get("name") for m in metas] or [(s.get("source") or {}).get("name")]:
            if isinstance(nom, str) and nom not in noms:
                noms.append(nom)
    return noms


def respon(cfg, missatges):
    """Genera els trossos de la resposta: {"fonts": [...]}, {"text": "..."} i {"fi": true}."""
    peticio = {"model": cfg["model"], "messages": missatges, "stream": True,
               # En aquest mode l'Open WebUI busca ell mateix a la base de coneixement de l'assistent
               "params": {"function_calling": "legacy"}}
    with crida(cfg, "/api/chat/completions", peticio, 300) as r:
        for linia in r:
            linia = linia.strip()
            if not linia.startswith(b"data:"):
                continue
            tros = linia[5:].strip()
            if tros == b"[DONE]":
                break
            try:
                d = json.loads(tros)
            except ValueError:
                continue
            if d.get("error"):
                raise ErrorIA("El model ha donat un error. Comprova que està engegat.")
            if d.get("sources"):
                yield {"fonts": noms_fonts(d["sources"])}
            for c in d.get("choices") or []:
                text = (c.get("delta") or {}).get("content")
                if text:
                    yield {"text": text}
    yield {"fi": True}


class Peticio(BaseHTTPRequestHandler):
    cfg = {}
    timeout = 330

    def log_message(self, *args):
        pass  # no es registra res

    def permesa(self):
        # Host: evita que una altra web arribi aquí amb un nom de domini que apunti a aquest ordinador
        return (self.headers.get("Origin") == self.cfg["origen"]
                and self.headers.get("Host") in (f"localhost:{self.cfg['port']}", f"127.0.0.1:{self.cfg['port']}"))

    def cap(self, codi, tipus="application/json"):
        self.send_response(codi)
        if self.permesa():
            self.send_header("Access-Control-Allow-Origin", self.cfg["origen"])
        self.send_header("Vary", "Origin")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Type", tipus)

    def envia(self, codi, dades):
        cos = json.dumps(dades).encode()
        self.cap(codi)
        self.send_header("Content-Length", str(len(cos)))
        self.end_headers()
        self.wfile.write(cos)

    def do_OPTIONS(self):
        self.cap(204 if self.permesa() else 403)
        if self.permesa():
            self.send_header("Access-Control-Allow-Methods", "GET, POST")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        if not self.permesa():
            return self.envia(403, {"error": "Origen no permès"})
        if self.path != "/estat":
            return self.envia(404, {"error": "No existeix"})
        return self.envia(200, {"ok": True, "assistent": self.cfg.get("nom") or self.cfg["model"]})

    def do_POST(self):
        self.close_connection = True
        if not self.permesa():
            return self.envia(403, {"error": "Origen no permès"})
        if self.path != "/pregunta":
            return self.envia(404, {"error": "No existeix"})
        # Demanar JSON obliga el navegador a consultar abans si l'origen és permès
        if (self.headers.get("Content-Type") or "").split(";")[0].strip() != "application/json":
            return self.envia(415, {"error": "Cal JSON"})
        try:
            mida = int(self.headers.get("Content-Length") or 0)
            if not 0 < mida <= MAX_COS:
                return self.envia(413, {"error": "La conversa és massa llarga. Comença'n una de nova."})
            missatges = missatges_valids(json.loads(self.rfile.read(mida)))
        except ValueError:
            return self.envia(400, {"error": "La pregunta no és vàlida o la conversa és massa llarga."})
        self.cap(200, "application/x-ndjson")
        self.send_header("Connection", "close")
        self.end_headers()
        try:
            try:
                for tros in respon(self.cfg, missatges):
                    self.escriu(tros)
            except ErrorIA as e:
                self.escriu({"error": str(e)})
            except (BrokenPipeError, ConnectionResetError):
                raise
            except OSError:
                self.escriu({"error": "S'ha tallat la connexió amb la IA."})
        except (BrokenPipeError, ConnectionResetError):
            pass  # el portal ha aturat la resposta

    def escriu(self, dades):
        self.wfile.write(json.dumps(dades).encode() + b"\n")
        self.wfile.flush()


# ---------- Ordres ----------
def llegeix_config():
    try:
        return json.loads(CONFIG.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        sys.exit("Encara no està instal·lat. Executa: python3 servei_ia.py installa")


def desa_config(cfg):
    CONFIG.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    temporal = CONFIG.with_suffix(".nou")
    temporal.unlink(missing_ok=True)
    fd = os.open(temporal, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(cfg, f)
    temporal.replace(CONFIG)


def tria_assistent(models):
    # Els assistents tenen un model base a sota; els models sols, no
    propis = [m for m in models if (m.get("info") or {}).get("base_model_id")]
    for m in propis:
        if ASSISTENT.lower() in (str(m.get("name")).lower(), str(m["id"]).lower()):
            return m
    if not propis:
        sys.exit("L'Open WebUI no té cap assistent visible amb aquesta clau. Crea'l primer i torna-ho a provar.")
    for i, m in enumerate(propis, 1):
        print(f"  {i}. {m.get('name') or m['id']}")
    tria = input("Escriu el número de l'assistent: ").strip()
    if not tria.isdigit() or not 1 <= int(tria) <= len(propis):
        sys.exit("No és cap número de la llista. Torna-ho a provar.")
    return propis[int(tria) - 1]


def systemctl(*args):
    return subprocess.run(["systemctl", "--user", *args], capture_output=True, text=True)


def installa():
    if os.geteuid() == 0:
        sys.exit("Executa-ho amb el teu usuari, sense sudo.")
    print("Clau de l'Open WebUI: enganxa-la i prem Retorn (no es veurà mentre l'escrius).")
    clau = getpass.getpass("Clau: ").strip()
    if not clau:
        sys.exit("No has escrit cap clau.")
    cfg = {"clau": clau, "open_webui": OPEN_WEBUI, "origen": ORIGEN, "port": PORT}
    model = tria_assistent(llista_models(cfg))
    cfg.update(model=model["id"], nom=model.get("name") or model["id"])
    desa_config(cfg)
    PROGRAMA.parent.mkdir(parents=True, exist_ok=True)
    if Path(__file__).resolve() != PROGRAMA.resolve():
        shutil.copyfile(__file__, PROGRAMA)
    UNITAT.parent.mkdir(parents=True, exist_ok=True)
    UNITAT.write_text(f"""[Unit]
Description=Servei d'IA del portal GestITB

[Service]
ExecStart=/usr/bin/env python3 -I "{PROGRAMA}" executa
Restart=on-failure
RestartSec=5
NoNewPrivileges=yes

[Install]
WantedBy=default.target
""", encoding="utf-8")
    for ordre in (("daemon-reload",), ("enable", "gestitb-ia"), ("restart", "gestitb-ia")):
        r = systemctl(*ordre)
        if r.returncode:
            sys.exit(f"No s'ha pogut engegar el servei: {r.stderr.strip()}")
    print(f"Fet. Assistent: {cfg['nom']}. El servei s'engegarà sol quan iniciïs la sessió a l'estació.")
    print("Ja pots tornar al portal i prémer «Pregunta a la IA».")


def comprova():
    cfg = llegeix_config()
    req = urllib.request.Request(f"http://127.0.0.1:{cfg['port']}/estat", headers={"Origin": cfg["origen"]})
    try:
        OBRIDOR.open(req, timeout=5).close()
        print("Servei: en marxa")
    except OSError:
        print("Servei: aturat. Engega'l amb: systemctl --user restart gestitb-ia")
    ids = [m.get("id") for m in llista_models(cfg)]
    print("Open WebUI: respon")
    print(f"Assistent «{cfg['nom']}»: {'disponible' if cfg['model'] in ids else 'no es troba; torna a executar «installa»'}")


def desinstalla():
    systemctl("disable", "--now", "gestitb-ia")
    for f in (UNITAT, CONFIG, PROGRAMA):
        f.unlink(missing_ok=True)
    systemctl("daemon-reload")
    print("Servei desinstal·lat. Esborra també la clau a l'Open WebUI.")


def executa():
    Peticio.cfg = llegeix_config()
    ThreadingHTTPServer(("127.0.0.1", Peticio.cfg["port"]), Peticio).serve_forever()


if __name__ == "__main__":
    ordres = {"installa": installa, "comprova": comprova, "desinstalla": desinstalla, "executa": executa}
    if len(sys.argv) != 2 or sys.argv[1] not in ordres:
        sys.exit(__doc__)
    try:
        ordres[sys.argv[1]]()
    except ErrorIA as e:
        sys.exit(str(e))
    except KeyboardInterrupt:
        sys.exit("\nAturat.")
