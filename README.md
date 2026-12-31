# GestITB · Portal de coordinació de pràctiques

Portal web per gestionar les pràctiques (formació en empresa) de l'institut: CRM d'empreses, ofertes,
candidatures de l'alumnat, pràctiques i seguiment. Tota la interfície és en català.

La base de dades és el **full de coordinació de pràctiques de l'institut** (un Full de càlcul de Google).
Mentre no està connectat, el portal funciona en **mode demostració** amb dades inventades en el mateix format,
a [`data/GestITB_Practiques.xlsx`](data/GestITB_Practiques.xlsx).

## El full de coordinació (base de dades)

| Pestanya | Què hi ha | Com la fa servir el portal |
|---|---|---|
| `import_empresa` | Empreses (respostes del formulari d'empreses) | Lectura i escriptura: l'alta d'empresa des del portal hi afegeix una fila i admin o la mateixa empresa en poden modificar les dades (s'escriuen a totes les files de l'empresa). Una empresa amb N tutors d'empresa omple el formulari N vegades: les files amb el mateix CIF/NIF són la mateixa empresa i cada fila aporta un tutor/a. |
| `form_alumnat` | Formulari de l'alumnat (respostes del formulari de Google) | Lectura i escriptura: l'alta d'alumne/a des del portal hi afegeix (o actualitza) la resposta i l'alumne/a o admin la poden modificar. Sense resposta completa no es pot fer cap acord. És obligatori: sense el formulari complet l'alumne/a no es pot apuntar a ofertes. Es relaciona amb l'alumne/a pel correu. |
| `Tutors` | Tutors de pràctiques de l'institut | Llegeix noms, cicles i hores. Afegeix la columna `Correu` per poder entrar al portal. |
| `SMX`, `ASIX`, `DAM`, `DAMv`, `DAWe`, `A3D` | Alumnat de cada cicle: marques, estat, nota, tutor/a, empresa, tutor/a d'empresa, dates i seguiment mensual (A/T) | L'alumnat ve donat: el portal **no hi crea files**. En una fila existent només escriu les columnes A a H (de Dossier a Alta SBID), Estat i de la R en endavant; **mai de la J a la Q** (Alumne, Correu, Grup, Formulari, RAs no superats, Nota i Faltes), que venen d'altres fulls. Les empreses no veuen RAs, Nota ni Faltes. La fila canvia en crear l'acord (Estat, Empresa, Tutors, Tutor empresa, Data inici i Data fi), quan s'accepta el calendari (Data inici i Data fi del calendari), amb l'alta a sBID i amb el seguiment mensual F/P/A. Només l'alumnat amb el formulari complet pot tenir acord. Cada acord (pràctica) ha de tenir obligatòriament un/a tutor/a de l'institut (`Tutors`) i un/a tutor/a d'empresa (de l'empresa triada, `import_empresa`). |
| `Ofertes`, `Candidatures`, `Usuaris`, `Interaccions`, `Seguiments`, `Festius` (calendari escolar), `Calendaris` (calendari de cada acord) | Pestanyes pròpies del portal | Es creen soles si no hi són. |
| `CRM_Empreses`, `CRM_Fases`, `CRM_Pendents`, `CRM_Comunicacions`, `Identitat_centre` | Empreses candidates i perfils, canvis de fase amb l'evidència, pendents, correus i respostes, i versions de la identitat del centre | Es creen soles el primer cop que s'hi desa. No afegeixen ni canvien cap columna de les altres pestanyes. |
| `Portal_Empreses`, `Portal_Alumnes`, `Portal_Practiques`, `Portal_Tutors` | Camps del portal que no tenen columna a l'Excel (etapa del CRM, conveni, hores totals, signatures del REF 05 i REF 06, CV…) | Es creen soles. |

Les columnes es troben **pel nom de la capçalera** (fila 1, o fila 3 a les pestanyes dels cicles), així que es poden
reordenar o afegir-ne de noves. El portal només hi afegeix la columna `ID portal` (empreses i cicles) per identificar
cada fila encara que canviï el correu o el CIF. El codi que tradueix el full a les dades del portal és [`js/llibre.js`](js/llibre.js),
el mateix al navegador i al servidor.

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
| **Alumne/a** | Usuari i contrasenya si és a `Usuaris`; amb Google, el correu de la columna «Correu» del seu cicle | Donar-se d'alta (queda *Pendent* fins que admin la valida), omplir i modificar el formulari, veure les ofertes del seu cicle i apuntar-s'hi (només amb el formulari complet), seguir l'estat de les candidatures, afegir el CV i consultar *El meu acord* (calendari, documentació i seguiment) |
| **Empresa** | Es dona d'alta des del portal (amb un CIF/NIF nou crea l'empresa a `import_empresa`; amb un de conegut només demana accés); queda *Pendent* fins que admin la valida | Modificar les seves dades i tutors, proposar ofertes (amb requeriments; admin les valida i les publica), gestionar candidatures (en procés, entrevista, finalista, seleccionat/da, rebutjada), consultar el seu alumnat i acordar-ne el calendari |
| **Tutor/a de l'institut** (pestanya `Tutors`) | Usuari i contrasenya si és a `Usuaris` (rol `tutor_centre`); amb Google, el correu de la columna «Correu» de `Tutors` | Consultar l'alumnat que té assignat a la columna «Tutors» dels cicles, marcar el seguiment mensual, actualitzar hores, afegir notes i consultar les candidatures del seu alumnat |

## Funcionalitats

- **Panell**: indicadors, alumnat per cicle i estat, tasques pendents (altes per validar, candidatures acceptades sense pràctica, pràctiques sense seguiment, convenis que caduquen, contactes vençuts), properes entrevistes i pràctiques que acaben aviat.
- **La meva jornada**: cua amb els esborranys, respostes, seguiments, reunions, candidatures, convenis i revisions pendents, per responsable. Cada pendent obre el seu mòdul i desapareix quan es resol.
- **Identitat del centre**: qüestionari (propòsit, perfils, modalitats, to, signatura, límits i fonts) amb un esborrany i versions aprovades que ja no es modifiquen. Les plantilles de correu fan servir la versió vigent.
- **Cartera d'empreses**: empreses d'`import_empresa` i empreses candidates (a `CRM_Empreses`), amb filtres per perfil, fase i relació amb el centre. Quan una candidata omple el formulari, el portal suggereix la coincidència i es poden vincular.
- **Prospecció**: tauler per fases (Lead, Primer contacte enviat, Contacte, Reunió, Proposta enviada, Proposta acceptada, Formalitzada, Tancada sense acord). Cada canvi demana data, responsable i evidència. Mentre una empresa no té cap canvi registrat, la fase surt de l'etapa antiga de `Portal_Empreses`.
- **Comunicacions**: esborrany a partir d'una plantilla, revisió, obertura a Gmail i registre de l'enviament (una sola vegada), respostes vinculades al fil i recordatoris que s'aturen quan responen. **El portal no envia aquests correus ni llegeix cap bústia**: s'envien des del Gmail de cadascú i les respostes es registren a mà.
- **Ofertes**: admin i empreses publiquen ofertes triant l'empresa, el cicle o cicles i la descripció. L'oferta només la veu l'alumnat d'aquests cicles i, en publicar-la, se li **envia un correu** (en mode demostració es mostra el correu que s'enviaria).
- **Candidatures**: Presentada → En procés → Entrevista → Finalista → Seleccionat/da / Rebutjada. Des d'una candidatura seleccionada, admin crea l'acord amb un clic.
- **Acords**: en crear-ne un s'envia un correu a l'alumne/a i a l'empresa. Hores totals per acord (per defecte 515 en Dual General i 1000 en Dual Intensiva).
- **Calendari de l'acord**: es genera amb les hores per dia (4, 5 o 8) saltant els festius del *Calendari escolar* i les vacances o festius propis de l'acord, que es marquen clicant els dies. Quan l'empresa i l'institut l'han acceptat, les seves dates passen a ser les de l'acord. Es pot modificar després (canvis durant les pràctiques): llavors l'han de tornar a acceptar tots dos i, mentrestant, l'acord manté les dates de l'últim calendari acceptat.
- **Seguiment de l'acord**: alta a sBID i REF 05 / REF 06 signats per l'alumne/a, l'empresa i l'institut.
- **Google Drive (pendent)**: on s'hauran de crear les carpetes dels acords i pujar-hi el calendari acceptat i els documents signats, el portal mostra l'avís «Connexió amb Drive pendent».
- **Alumnat per cicle** (SMX, ASIX, DAM, DAMV, A3D, DAW): nom, correu, estat actual, empresa, tutor/a, tutor/a d'empresa, data d'inici, data final i estat del formulari, amb cerca, filtres i exportació a CSV. La fitxa mostra les dades de la pestanya del cicle, el formulari i el seguiment mensual.
- **Pràctiques i seguiment**: progrés d'hores (amb avís de retard), incidències obertes i pràctiques sense seguiment recent.
- **Pregunta a la IA** (només admin, sempre activat): xat en un panell del portal. Només funciona des del navegador de l'estació, amb el servei d'IA instal·lat (vegeu més avall). La conversa no es desa.
  - **Dades i llistes** (*qui és el tutor d'empresa de…*, *quins acords tenen coses pendents*, *quines pràctiques acaben aviat*): les busca el portal al full i les contesta ell mateix, sense IA. Si el nom coincideix amb més d'un registre, demana quin és; si no hi és, ho diu.
  - **Preguntes de criteri** (*revisa aquest acord*, *pot fer 8 hores al dia?*): el portal fa les comprovacions i la IA de l'estació interpreta la normativa. La IA rep codis en lloc dels noms, i només cicle, modalitat, estat, dates, hores, horari, calendari i tràmits pendents. Mai DNI, NUSS, adreces, correus, telèfons, notes ni observacions.
- **Dades**: descàrrega de totes les dades en xlsx i, en mode demostració, càrrega d'un altre xlsx.

## Provar-ho (mode demostració)

```bash
python3 -m http.server 8000
# obre http://localhost:8000
```

També funciona obrint `index.html` directament (llavors fa servir la còpia incrustada `js/dades-demo.js`).
A la pantalla d'entrada escriu un dels cinc usuaris de prova amb la contrasenya `demo1234` (o obre *Usuaris de prova* i clica'n un per omplir el formulari). Els canvis es desen només en aquest navegador
(*Origen de dades › Torna a les dades de mostra* els esborra).

Usuaris de prova (pestanya `Usuaris`): `admin.demo@example.com`, `alumne.demo@example.com`,
`empresa.demo@example.com`, `tutor.demo@example.com` (tutor/a de l'institut, pestanya `Tutors`) i
`tutor.empresa.demo@example.com` (tutor/a d'empresa, `import_empresa`). Contrasenya de tots: `demo1234`. Canvia'ls per comptes reals quan connectis el full.

## Estructura

```
index.html               Pàgina única del portal
css/estils.css           Estils (clar i fosc, mòbil)
js/config.js             Configuració: URL de l'API i ID de client de Google (buits = mode demostració)
js/llibre.js             Lectura i escriptura del full de coordinació (compartit amb el servidor)
js/regles.js             Permisos i validacions per perfil (compartit amb el servidor)
js/dades.js              Capa de dades: xlsx de mostra o API d'Apps Script, i sessió
js/components.js         Taules amb filtres, formularis, etiquetes d'estat…
js/crm.js                Consultes del CRM: fases, pendents, coincidències i plantilles de correu
js/vistes-*.js           Pantalles (CRM, ofertes, alumnat, panell…)
js/consultes.js          Consultes del xat: troba registres, fa llistes i comprovacions, i prepara les dades sense noms per a la IA
js/ia.js                 Botó «Pregunta a la IA» (admin): preguntes preparades i enllaç a l'assistent local
js/app.js                Entrada, menú per perfil i navegació
estacio/servei_ia.py     Servei de l'estació que passa les preguntes del portal a l'Open WebUI i en guarda la clau
apps-script/             Servidor per a Google Apps Script (Codi.gs, Llibre.gs, Regles.gs, appsscript.json)
data/GestITB_Practiques.xlsx  Dades de mostra inventades, en el format del full de coordinació
data/plantilla_coordinacio.xlsx  Plantilla buida del full de coordinació (base del generador)
scripts/generar_dades.py Regenera l'xlsx i js/dades-demo.js amb dades inventades
scripts/construir.py     Copia js/llibre.js i js/regles.js a apps-script/ i actualitza les versions (?v=…) d'index.html: executa'l abans de publicar qualsevol canvi de js/ o css/
```

## Connectar-ho al Full de càlcul de Google

1. **Full de càlcul.** Fes servir el full de coordinació de l'institut (el Full de Google on arriben les respostes dels formularis). No cal canviar-hi res: el portal crea les pestanyes que li falten.
2. **Admins.** Crea la pestanya `Usuaris` amb les columnes `id, email, rol, ref_id, nom, estat, data_alta, contrasenya` i posa-hi el teu correu amb rol `admin` i estat `Actiu`. Per entrar amb contrasenya, copia-hi el valor de `contrasenya` d'un usuari de prova (serà `demo1234`) i canvia-la des del portal en entrar. Als tutors, afegeix-los el correu a la columna `Correu` de la pestanya `Tutors`.
3. **Apps Script.** Al full: Extensions › Apps Script. Crea els fitxers `Codi.gs`, `Llibre.gs` i `Regles.gs` amb el contingut de la carpeta `apps-script/` (abans executa `python3 scripts/construir.py`). A Configuració del projecte activa «Mostra el fitxer de manifest» i enganxa `appsscript.json`.
4. **Inici de sessió amb Google (opcional).** Si només voleu usuari i contrasenya, salta't aquest pas i deixa `GOOGLE_CLIENT_ID` buit. Si no, a [Google Cloud Console](https://console.cloud.google.com/apis/credentials) crea un *ID de client OAuth* de tipus «Aplicació web» i afegeix a *Orígens de JavaScript autoritzats* l'adreça on publicaràs el portal (i `http://localhost:8000` per provar-ho).
5. **Propietats de l'script** (Configuració del projecte): `GOOGLE_CLIENT_ID` = l'ID del pas anterior; `URL_PORTAL` = l'adreça del portal (surt als correus).
6. **Implementa** › Implementació nova › Aplicació web. *Executa com a:* Jo. *Qui hi té accés:* Qualsevol usuari. Autoritza els permisos (full, correu i connexions externes) i copia l'URL.
7. **`js/config.js`**: posa l'URL a `API_URL`, l'ID de client a `GOOGLE_CLIENT_ID` i els enllaços dels formularis de Google a `URL_FORMULARI_ALUMNAT` i `URL_FORMULARI_EMPRESES`.
8. **Publica el portal** en un allotjament estàtic (Netlify, Cloudflare Pages, Firebase Hosting o GitHub Pages; amb un repositori privat, GitHub Pages necessita un pla de pagament).

A partir d'aquí cadascú entra amb el seu usuari i contrasenya (o amb Google, si està configurat). Amb Google, l'alumnat i els tutors es
reconeixen pel correu del full; les empreses demanen accés des del portal i admin les valida a *Usuaris*.

**Correus de noves ofertes.** S'envien des del compte que ha implementat l'script, en còpia oculta i en grups de 50.
Google limita els destinataris diaris: uns 100 amb un compte de Gmail i 1.500 amb Google Workspace.

## Actualitzar l'Apps Script

Quan canvia la carpeta `apps-script/`, cal copiar els fitxers a l'editor (Extensions › Apps Script), desar i publicar-los a
*Implementa › Gestiona les implementacions › Edita (llapis) › Versió: Versió nova › Implementa*. Així l'URL no canvia. Fins que no es fa,
les pantalles del CRM avisen que només es poden consultar.

## La IA de l'estació

El portal és públic i no pot guardar claus. `estacio/servei_ia.py` corre a l'estació, desa la clau de l'Open WebUI en un
fitxer que només pot llegir el teu usuari i només accepta peticions fetes des de l'adreça del portal. No desa ni registra res.

1. A l'Open WebUI, activa les claus API al tauler d'administració i crea'n una al teu compte.
2. A l'estació: `python3 servei_ia.py installa`, i enganxa-hi la clau.

`python3 servei_ia.py comprova` diu si tot respon i `desinstalla` ho treu tot. Si el portal canvia d'adreça, cal canviar `ORIGEN` al fitxer.

## Privadesa

El servidor (Apps Script) és qui decideix què veu cadascú: l'alumnat només rep les seves dades i les ofertes del seu
cicle, les empreses només les seves ofertes, candidats i alumnat (sense DNI ni observacions internes), i els tutors
d'empresa només el seu alumnat. Tot i així, el Full de càlcul conté dades personals: no el comparteixis i mantén el
repositori privat.

## Regenerar les dades de mostra

Les dades de mostra són poques perquè es vegi tot clar: només el cicle de DAW, amb 10 empreses (8 col·laboradores
i 2 en prospecció) i 10 alumnes (5 fent pràctiques, 2 amb la pràctica pendent d'iniciar i 3 cercant empresa amb
candidatures a ofertes). Es poden canviar al principi de `scripts/generar_dades.py`.

```bash
pip install openpyxl
python3 scripts/generar_dades.py
```
