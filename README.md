# GestITB · Portal de coordinació de pràctiques

Portal web per gestionar les pràctiques (formació en empresa) de l'institut: CRM d'empreses, ofertes,
candidatures de l'alumnat, pràctiques i seguiment. Tota la interfície és en català.

Les dades viuen en un **Full de càlcul de Google** (una pestanya per taula). Mentre no està connectat,
el portal funciona en **mode demostració** amb dades inventades que surten de
[`data/GestITB_Practiques.xlsx`](data/GestITB_Practiques.xlsx).

## Inici de sessió

La pàgina d'inici és un formulari d'**usuari (correu) i contrasenya**. Les contrasenyes es desen a la columna
`contrasenya` de la pestanya `Usuaris`, mai en clar (`s1$sal$sha256`), i el servidor no les envia mai al navegador.
Admin les assigna a la fitxa de cada usuari (*Usuaris*) i cadascú pot canviar la seva amb el botó *Contrasenya*
de la capçalera. Després de 5 intents fallits seguits, el compte queda aturat 15 minuts.
Si es configura Google (vegeu més avall), sota el formulari també apareix «Inicia la sessió amb Google».

## Perfils

| Perfil | Com entra | Què pot fer |
|---|---|---|
| **Admin** (coordinació) | Usuari i contrasenya de la pestanya `Usuaris` (o Google) | Tot: panell, CRM, ofertes, candidatures, alumnat per cicle, pràctiques, seguiment, usuaris i dades |
| **Alumne/a** | Usuari i contrasenya si és a `Usuaris`; amb Google, el correu de la seva fitxa (`Alumnes.email`) | Veure les ofertes del seu cicle i apuntar-s'hi, seguir l'estat de les candidatures (entrevistes, motiu de rebuig), retirar-les i editar telèfon i CV |
| **Empresa** | Es dona d'alta des del portal triant correu i contrasenya (o amb Google); queda *Pendent* fins que admin la valida | Publicar i editar ofertes, veure candidats, marcar finalistes, agendar entrevistes, acceptar, rebutjar amb motiu, actualitzar les seves dades i afegir tutors |
| **Tutor/a d'empresa** | Usuari i contrasenya si és a `Usuaris`; amb Google, el correu de la seva fitxa (`Tutors.email`, tipus Empresa) | Consultar l'alumnat assignat, actualitzar hores, registrar el seguiment i consultar l'estat de les candidatures a les ofertes de l'empresa |

## Funcionalitats

- **Panell**: indicadors, alumnat per cicle i estat, tasques pendents (altes per validar, candidatures acceptades sense pràctica, pràctiques sense seguiment, convenis que caduquen, contactes vençuts), properes entrevistes i pràctiques que acaben aviat.
- **CRM d'empreses**: prospecció en format Kanban (arrossegar entre etapes), agenda de contactes, historial de contactes, alta/edició/baixa d'empreses, conveni i places, i llistat d'empreses que acullen alumnat ara mateix.
- **Ofertes**: admin i empreses publiquen ofertes triant l'empresa, el cicle o cicles i la descripció. L'oferta només la veu l'alumnat d'aquests cicles i, en publicar-la, se li **envia un correu** (en mode demostració es mostra el correu que s'enviaria).
- **Candidatures**: procés Enviada → En revisió → Entrevista → Finalista → Acceptada / Rebutjada / Retirada. Des d'una candidatura acceptada, admin crea la pràctica amb un clic.
- **Alumnat per cicle** (SMX, ASIX, DAM, DAMV, A3D, DAW): nom, correu, estat actual, empresa, tutor/a, tutor/a d'empresa, data d'inici i data final, amb cerca, filtres i exportació a CSV.
- **Pràctiques i seguiment**: progrés d'hores (amb avís de retard), incidències obertes i pràctiques sense seguiment recent.
- **Dades**: descàrrega de totes les dades en xlsx i, en mode demostració, càrrega d'un altre xlsx.

## Provar-ho (mode demostració)

```bash
python3 -m http.server 8000
# obre http://localhost:8000
```

També funciona obrint `index.html` directament (llavors fa servir la còpia incrustada `js/dades-demo.js`).
A la pantalla d'entrada escriu un dels quatre usuaris de prova amb la contrasenya `demo1234` (o obre *Usuaris de prova* i clica'n un per omplir el formulari). Els canvis es desen només en aquest navegador
(*Origen de dades › Torna a les dades de mostra* els esborra).

Usuaris de prova (pestanya `Usuaris`): `admin.demo@example.com`, `alumne.demo@example.com`,
`empresa.demo@example.com` i `tutor.empresa.demo@example.com`. Contrasenya de tots: `demo1234`. Canvia'ls per comptes reals quan connectis el full.

## Estructura

```
index.html               Pàgina única del portal
css/estils.css           Estils (clar i fosc, mòbil)
js/config.js             Configuració: URL de l'API i ID de client de Google (buits = mode demostració)
js/regles.js             Permisos i validacions per perfil (compartit amb el servidor)
js/dades.js              Capa de dades: xlsx de mostra o API d'Apps Script, i sessió
js/components.js         Taules amb filtres, formularis, etiquetes d'estat…
js/vistes-*.js           Pantalles (CRM, ofertes, alumnat, panell…)
js/app.js                Entrada, menú per perfil i navegació
apps-script/             Servidor per a Google Apps Script (Codi.gs, Regles.gs, appsscript.json)
data/GestITB_Practiques.xlsx  Dades de mostra (plantilla per al Full de Google)
scripts/generar_dades.py Regenera l'xlsx i js/dades-demo.js amb dades inventades
scripts/construir.py     Copia js/regles.js a apps-script/Regles.gs
```

## Connectar-ho al Full de càlcul de Google

1. **Full de càlcul.** Puja `data/GestITB_Practiques.xlsx` a Drive, obre'l amb Fulls de càlcul de Google i desa'l com a Full de Google (Fitxer › Desa com a Full de càlcul de Google). Esborra les dades inventades que no vulguis, però **mantén les pestanyes i la primera fila** (noms de columna).
2. **Admins.** A la pestanya `Usuaris`, posa el teu correu amb rol `admin` i estat `Actiu`. Per entrar amb contrasenya, copia-hi la columna `contrasenya` d'un usuari de prova (serà `demo1234`) i canvia-la des del portal en entrar.
3. **Apps Script.** Al full: Extensions › Apps Script. Crea els fitxers `Codi.gs` i `Regles.gs` amb el contingut de la carpeta `apps-script/` (abans executa `python3 scripts/construir.py`). A Configuració del projecte activa «Mostra el fitxer de manifest» i enganxa `appsscript.json`.
4. **Inici de sessió amb Google (opcional).** Si només voleu usuari i contrasenya, salta't aquest pas i deixa `GOOGLE_CLIENT_ID` buit. Si no, a [Google Cloud Console](https://console.cloud.google.com/apis/credentials) crea un *ID de client OAuth* de tipus «Aplicació web» i afegeix a *Orígens de JavaScript autoritzats* l'adreça on publicaràs el portal (i `http://localhost:8000` per provar-ho).
5. **Propietats de l'script** (Configuració del projecte): `GOOGLE_CLIENT_ID` = l'ID del pas anterior; `URL_PORTAL` = l'adreça del portal (surt als correus).
6. **Implementa** › Implementació nova › Aplicació web. *Executa com a:* Jo. *Qui hi té accés:* Qualsevol usuari. Autoritza els permisos (full, correu i connexions externes) i copia l'URL.
7. **`js/config.js`**: posa l'URL a `API_URL` i l'ID de client a `GOOGLE_CLIENT_ID`.
8. **Publica el portal** en un allotjament estàtic (Netlify, Cloudflare Pages, Firebase Hosting o GitHub Pages; amb un repositori privat, GitHub Pages necessita un pla de pagament).

A partir d'aquí cadascú entra amb el seu usuari i contrasenya (o amb Google, si està configurat). Amb Google, l'alumnat i els tutors d'empresa es
reconeixen pel correu de la seva fitxa; les empreses es donen d'alta des del portal i admin les valida a *Usuaris*.

**Correus de noves ofertes.** S'envien des del compte que ha implementat l'script, en còpia oculta i en grups de 50.
Google limita els destinataris diaris: uns 100 amb un compte de Gmail i 1.500 amb Google Workspace.

## Privadesa

El servidor (Apps Script) és qui decideix què veu cadascú: l'alumnat només rep les seves dades i les ofertes del seu
cicle, les empreses només les seves ofertes, candidats i alumnat (sense DNI ni observacions internes), i els tutors
d'empresa només el seu alumnat. Tot i així, el Full de càlcul conté dades personals: no el comparteixis i mantén el
repositori privat.

## Regenerar les dades de mostra

```bash
pip install openpyxl
python3 scripts/generar_dades.py
```
