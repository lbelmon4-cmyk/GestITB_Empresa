// FITXER GENERAT a partir de js/llibre.js amb scripts/construir.py. No l'editis aquí.
/*
 * Llibre: traductor entre el full de càlcul de coordinació (format de l'institut) i les taules del portal.
 * COMPARTIT entre el navegador (mode demostració) i Google Apps Script (es copia com a Llibre.gs).
 *
 * Pestanyes de l'institut (es llegeixen i s'escriuen respectant el seu format):
 *  - import_empresa  Empreses (respostes del formulari d'empreses). Només es llegeix.
 *  - form_alumnat    Respostes del formulari obligatori de l'alumnat (Google Forms). Només es llegeix.
 *  - Tutors          Tutors de pràctiques de l'institut. Capçalera a la fila 1.
 *  - SMX, ASIX, DAM, DAMv, DAWe, A3D
 *                    Alumnat i seguiment de cada cicle. Capçalera a la fila 3, dades des de la fila 4.
 *
 * Pestanyes pròpies del portal (es creen soles si no hi són; capçalera a la fila 1):
 *  - Ofertes, Candidatures, Usuaris, Interaccions, Seguiments, Documents
 *  - CRM_Empreses, CRM_Fases, CRM_Pendents, CRM_Comunicacions, Identitat_centre: relació amb les empreses.
 *    Cap d'aquestes no escriu mai a les pestanyes de l'institut.
 *  - Portal_Empreses, Portal_Alumnes, Portal_Practiques, Portal_Tutors: camps del portal que no
 *    tenen columna a les pestanyes de l'institut (etapa del CRM, conveni, hores, CV...).
 *
 * Les columnes es troben pel NOM de la capçalera, no per la posició: es poden moure o afegir-ne.
 * El portal només afegeix la columna «ID portal» (empreses i cicles) i «Correu» (Tutors) si no hi són.
 *
 * Interfície:
 *  - llegir(llibre) -> taules del portal. `llibre` = { nomPestanya: [[cel·la, ...], ...] } (valors,
 *    amb les dates ja convertides a text «aaaa-mm-dd»).
 *  - operacionsDesar(llibre, tot, taula, fila) -> [{ full, cel: [[fila1, col1, valor]], nouFull?, esborraFila? }]
 *  - operacionsEsborrar(llibre, tot, taula, id) -> el mateix.
 *  - aplicar(llibre, ops): aplica les operacions a la còpia en memòria (demo i servidor).
 * Un valor {data: 'aaaa-mm-dd'} vol dir «escriu-ho com a data».
 */
var Llibre = (function () {
  // Codi del cicle al portal -> nom de la pestanya
  var FULLS_CICLE = { SMX: 'SMX', ASIX: 'ASIX', DAM: 'DAM', DAMV: 'DAMv', DAW: 'DAWe', A3D: 'A3D' };
  var CICLES = [
    { codi: 'SMX', nom: 'Sistemes Microinformàtics i Xarxes' },
    { codi: 'ASIX', nom: 'Administració de Sistemes Informàtics en Xarxa' },
    { codi: 'DAM', nom: "Desenvolupament d'Aplicacions Multiplataforma" },
    { codi: 'DAMV', nom: "Desenvolupament d'Aplicacions Multiplataforma (videojocs)" },
    { codi: 'DAW', nom: "Desenvolupament d'Aplicacions Web" },
    { codi: 'A3D', nom: 'Animacions 3D, Jocs i Entorns Interactius' },
  ];
  var MESOS = [['set', 'Sept.'], ['oct', 'Oct.'], ['nov', 'Nov.'], ['des', 'Des.'], ['gen', 'Gen.'], ['feb', 'Febr.'],
    ['mar', 'Març'], ['abr', 'Abril'], ['mai', 'Maig'], ['jun', 'Juny'], ['jul', 'Jul.']];

  var F_EMPRESES = 'import_empresa';
  var F_FORM = 'form_alumnat';
  var F_TUTORS = 'Tutors';
  var ID_PORTAL = 'ID portal';
  var ESTATS_CANDIDATURA_ANTICS = { 'Enviada': 'Presentada', 'En revisió': 'En procés', 'Acceptada': 'Seleccionat/da', 'Retirada': 'Rebutjada' };
  var NATIVES = ['Interaccions', 'Seguiments', 'Documents', 'Ofertes', 'Candidatures', 'Usuaris', 'Festius', 'Calendaris',
    'CRM_Empreses', 'CRM_Fases', 'CRM_Pendents', 'CRM_Comunicacions', 'Identitat_centre'];
  var EXTRES = { Empreses: 'Portal_Empreses', Alumnes: 'Portal_Alumnes', Practiques: 'Portal_Practiques', Tutors: 'Portal_Tutors' };

  // ---- Correspondència camp del portal -> capçalera de l'institut
  var MAPA_EMPRESA = {
    id: ID_PORTAL, data_alta: 'Marca de temps', contacte: 'Nom i cognoms', email: 'Correu electrònic', telefon_contacte: 'Telèfon',
    cif: 'CIF/NIF', nom: 'Nom', tipus: 'Tipus', poblacio: 'Ubicació', codi_postal: 'Codi Postal', via: 'Via', numero: 'Número',
    resta_adreca: "Resta de l'adreça (Escala/pis/porta/ . . .)", telefon: 'Telèfon #2', ccae: "Codi CCAE de l'activitat econòmica",
    centre_treball: 'Centre de treball', ct_nom: 'Nom #2', ct_via: 'Via #2', ct_numero: 'Numero', ct_codi_postal: 'Codi Postal #2',
    ct_resta: "Resta de l'adreça (Escala/pis/porta/ . . .) #2",
    resp_nom: 'Nom i cognoms #2', resp_carrec: 'Càrrec', resp_dni: 'DNI', resp_email: 'Correu electrònic #2', resp_telefon: 'Telèfon #3',
    resp_extensio: 'Extensió telefònica', observacions: 'Observacions', mateixa_persona: 'Responsable i Tutor són la mateixa persona?',
    tutor_nom: 'Nom i cognoms #3', tutor_carrec: 'Càrrec #2', tutor_dni: 'DNI #2', tutor_email: 'Correu electrònic #3',
    tutor_telefon: 'Telèfon #4', tutor_extensio: 'Extensió telefònica #2',
  };
  // Camps d'import_empresa: els de l'empresa (iguals a totes les seves files) i els del tutor/a (un per fila)
  var CAMPS_TUTOR_IMPORT = ['tutor_nom', 'tutor_carrec', 'tutor_dni', 'tutor_email', 'tutor_telefon', 'tutor_extensio'];
  var CAMPS_EMPRESA_IMPORT = Object.keys(MAPA_EMPRESA).filter(function (k) {
    return k !== 'id' && k !== 'data_alta' && CAMPS_TUTOR_IMPORT.indexOf(k) === -1;
  });
  var CAMPS_EXTRA_EMPRESA = ['sector', 'places', 'conveni_estat', 'conveni_num', 'conveni_vigencia', 'valoracio', 'web', 'descripcio',
    'etapa_crm', 'origen', 'responsable_id', 'proper_contacte'];

  var MAPA_FORM = {
    form_data: 'Marca de temps', form_email: 'Adreça electrònica', proteccio_dades: 'Informació relativa sobre la protecció de dades.',
    dni: 'DNI/NIF (amb lletra 12345678A)', form_nom: 'Nom', form_cognoms: 'Cognoms', data_naixement: 'Data de naixement',
    adreca: 'Adreça', codi_postal: 'Codi Postal', poblacio: 'Població', telefon: 'Telèfon - Important per oferta de treball',
    mail_personal: "Mail - Ha de ser un mail habitual que no sigui el correu de l'ITB", dnie: 'Tens DNIe o certificat digital?',
    alta_ss: "Estàs donat d'alta a la seguretat social per alguna feina de caps de setmana, o altres",
    prestacio: 'Cobres alguna prestació (incapacitat, orfandat, atur o altres)', nuss: 'Núm. Segurerat Social (N.U.S.S.)',
    estudis_actuals: 'Estudis Actuals', estudis_procedencia: 'Estudis de procedència (aprovats)',
    guia_proteccio: 'Tenint en compte la normativa de protecció de dades. Has de llegir la guia de protecció de dades que trobaràs a students.itb.cat',
    tipus_practiques: 'Quin tipus de pràctiques prefereixes?',
    nivell_catala: 'Nivell que pots acreditar amb titulació / certificació oficial [Català]',
    nivell_castella: 'Nivell que pots acreditar amb titulació / certificació oficial [Castellà]',
    nivell_angles: 'Nivell que pots acreditar amb titulació / certificació oficial [Anglès]',
    altres_idiomes: 'Altres idiomes', desplacament: 'Mitjà de desplaçament per a fer les pràctiques',
    tasques: 'Tens alguna preferència per a realitzar determinades TASQUES durant les pràctiques? En cas afirmatiu, indicar quines',
    empresa_coneguda: "Coneixes alguna empresa on fer les pràctiques? En cas afirmatiu, indica el nom de la persona de contacte i de l'empresa",
    borsa_treball: "T'agradaria estar a la borsa de treball del centre?",
  };
  // Camps del formulari que l'alumnat ha d'omplir obligatòriament
  var FORM_OBLIGATORIS = ['proteccio_dades', 'dni', 'form_nom', 'form_cognoms', 'data_naixement', 'adreca', 'codi_postal', 'poblacio',
    'telefon', 'mail_personal', 'dnie', 'alta_ss', 'prestacio', 'nuss', 'estudis_actuals', 'estudis_procedencia', 'guia_proteccio',
    'tipus_practiques', 'nivell_catala', 'nivell_castella', 'nivell_angles', 'desplacament', 'borsa_treball'];
  var FORM_CAMPS = Object.keys(MAPA_FORM).filter(function (k) { return k !== 'form_data' && k !== 'form_email'; });

  var BOOLEANS_CICLE = { dossier: 'Dossier', repeteix: 'Repeteix', abandona: 'Abandona', digital: 'Digital', alumne_2n: 'Alumne 2º',
    info_alum: 'Info alum', docs_dig: 'DOCs DIG', alta_sbid: 'Alta SBID' };
  // Columnes J (índex 9) a Q (índex 16) de les pestanyes dels cicles: només lectura en les files existents
  var COL_CICLE_NOMES_LECTURA = [9, 16];
  var NOMES_LECTURA_CICLE = ['nom', 'email', 'grup', 'ras1', 'ras2', 'nota', 'faltes', 'formulari'];
  var MAPA_ALUMNE_CICLE = {
    id: ID_PORTAL, modalitat: 'Estat', nom: 'Alumne', email: 'Correu', grup: 'Grup', formulari: 'Formulari', ras1: 'RAs1 No Sup.',
    ras2: 'RAs2 No Sup.', nota: 'Nota', faltes: 'Faltes', projecte_empresa: 'Projecte Innovació Empresa',
    projecte_nom: 'Projecte Innovació Nom', contactes_empresa: 'Contactes empresa',
  };
  MESOS.forEach(function (m) { MAPA_ALUMNE_CICLE['seg_' + m[0] + '_a'] = m[1] + ' A'; MAPA_ALUMNE_CICLE['seg_' + m[0] + '_t'] = m[1] + ' T'; });
  var CAMPS_EXTRA_ALUMNE = ['cv_url', 'observacions', 'curs'];
  var CAMPS_PRACTICA_CICLE = ['Empresa', 'NIF', 'Tutor empresa', 'Tlf. Tutor', 'Correu Tutor', 'Data inici', 'Data fi', 'Supera fi'];
  // Seguiment de l'acord: REF 05 i REF 06 signats per les 3 parts (data de la signatura)
  var CAMPS_SIGNATURES = ['ref05_alumne', 'ref05_empresa', 'ref05_institut', 'ref06_alumne', 'ref06_empresa', 'ref06_institut'];
  var CAMPS_EXTRA_PRACTICA = ['hores_totals', 'hores_fetes', 'horari', 'presencialitat', 'nota_empresa', 'nota_final', 'estat_manual']
    .concat(CAMPS_SIGNATURES);
  var CAMPS_TUTOR = ['id', 'nom', 'tipus', 'departament', 'empresa_id', 'email', 'telefon', 'carrec', 'cicles', 'hores_total', 'hores_reunio'];

  // ---------------------------------------------------------------- utilitats
  function text(v) {
    if (v === null || v === undefined) return '';
    if (v === true) return 'Sí';
    if (v === false) return 'No';
    return String(v).trim();
  }
  function norm(v) { return text(v).toLowerCase(); }
  function h(v) { return text(v).replace(/\s+/g, ' ').trim(); }
  function slug(v) {
    return norm(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  }
  function siNo(v) {
    if (v === true) return 'Sí';
    var t = norm(v);
    return t === 'sí' || t === 'si' || t === 'true' || t === 'verdadero' || t === 'x' || t === '1' ? 'Sí' : 'No';
  }
  function esData(v) { return /^\d{4}-\d{2}-\d{2}/.test(text(v)); }
  function data(v) { var t = text(v); return esData(t) ? t.slice(0, 10) : t; }
  function avui() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function ara() { var d = new Date(); return avui() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function codiCicle(nomFull) {
    var t = norm(nomFull).replace(/\s+/g, '');
    var m = { smx: 'SMX', asix: 'ASIX', asixc: 'ASIX', dam: 'DAM', damv: 'DAMV', daw: 'DAW', dawe: 'DAW', a3d: 'A3D' };
    return m[t] || '';
  }
  function fullDeCicle(codi) { return FULLS_CICLE[String(codi).toUpperCase()] || ''; }
  function fullsCicle(llibre) {
    return Object.keys(llibre).filter(function (n) { return codiCicle(n) && n !== F_TUTORS; });
  }

  /** Capçalera d'una pestanya: { fila: índex (0) de la fila de capçalera, cols: {clau: índex columna (0)}, amplada } */
  function capcalera(llibre, nomFull) {
    var aoa = llibre[nomFull] || [];
    var esCicle = !!codiCicle(nomFull) && nomFull !== F_TUTORS;
    var fila = esCicle ? 2 : 0;
    var cols = {};
    var amplada = 0;
    for (var r = 0; r <= fila; r++) amplada = Math.max(amplada, (aoa[r] || []).length);
    var vistes = {};
    var mesActual = '';
    for (var c = 0; c < amplada; c++) {
      var clau = h((aoa[fila] || [])[c]);
      if (esCicle) {
        var mes = h((aoa[1] || [])[c]);
        if (mes && MESOS.some(function (m) { return m[1] === mes; })) mesActual = mes;
        if ((clau === 'A' || clau === 'T') && mesActual) clau = mesActual + ' ' + clau;
        else if (!clau) clau = h((aoa[0] || [])[c]);
      }
      if (!clau) continue;
      vistes[clau] = (vistes[clau] || 0) + 1;
      if (vistes[clau] > 1) clau = clau + ' #' + vistes[clau];
      cols[clau] = c;
    }
    return { fila: fila, cols: cols, amplada: amplada };
  }

  /** Files de dades d'una pestanya com a objectes {clau: valor, __fila: número de fila (1)} */
  function files(llibre, nomFull, campClau) {
    var aoa = llibre[nomFull] || [];
    var cap = capcalera(llibre, nomFull);
    var sortida = [];
    for (var r = cap.fila + 1; r < aoa.length; r++) {
      var o = { __fila: r + 1 };
      var algun = false;
      Object.keys(cap.cols).forEach(function (k) {
        var v = (aoa[r] || [])[cap.cols[k]];
        o[k] = v === undefined || v === null ? '' : v;
        if (o[k] !== '' && o[k] !== false) algun = true;
      });
      if (campClau && !text(o[campClau])) continue;
      if (algun) sortida.push(o);
    }
    return sortida;
  }

  function taulaNativa(llibre, nomFull) {
    return files(llibre, nomFull).map(function (o) {
      var f = {};
      Object.keys(o).forEach(function (k) { if (k !== '__fila' && k.indexOf(' #') === -1) f[k] = text(o[k]); });
      return f;
    }).filter(function (f) { return f.id; });
  }
  /**
   * Files d'import_empresa agrupades per empresa (mateix CIF/NIF o, si no en té, mateix nom).
   * Una empresa amb N tutors d'empresa omple el formulari N vegades: N files, una per tutor/a.
   * Retorna [{id, files:[...]}] i idPerFila {número de fila: id de l'empresa}.
   */
  function grupsEmpreses(llibre) {
    var grups = [], perClau = {}, idPerFila = {};
    files(llibre, F_EMPRESES).forEach(function (o) {
      // El CIF/NIF es compara sense espais, guions ni punts (B-12.345.678 = B12345678)
      var clau = slug(o['CIF/NIF']).replace(/-/g, '') || slug(o.Nom) || ('r' + o.__fila);
      var g = perClau[clau];
      if (!g) { g = perClau[clau] = { clau: clau, files: [] }; grups.push(g); }
      g.files.push(o);
    });
    grups.forEach(function (g) {
      var ambId = g.files.filter(function (o) { return text(o[ID_PORTAL]); })[0];
      g.id = ambId ? text(ambId[ID_PORTAL]) : 'E-' + g.clau;
      g.files.forEach(function (o) { idPerFila[o.__fila] = g.id; });
    });
    return { grups: grups, idPerFila: idPerFila };
  }
  function perId(llista) { var m = {}; llista.forEach(function (f) { m[f.id] = f; }); return m; }

  // ---------------------------------------------------------------- lectura
  function llegir(llibre) {
    var tot = { Cicles: CICLES.map(function (c) { return { codi: c.codi, nom: c.nom, full: FULLS_CICLE[c.codi] }; }) };
    NATIVES.forEach(function (t) { tot[t] = taulaNativa(llibre, t); });
    // Estats de candidatura antics -> estats actuals
    tot.Candidatures.forEach(function (c) { if (ESTATS_CANDIDATURA_ANTICS[c.estat]) c.estat = ESTATS_CANDIDATURA_ANTICS[c.estat]; });
    var extres = {};
    Object.keys(EXTRES).forEach(function (t) { extres[t] = perId(taulaNativa(llibre, EXTRES[t])); });

    // --- Empreses (import_empresa)
    var empreses = [];
    var perCif = {}, perNom = {};
    var tutorsImport = []; // [{fila, empresa_id}] un per fila d'import_empresa
    grupsEmpreses(llibre).grups.forEach(function (g) {
      // Dades de l'empresa: la resposta més recent (l'última fila), completada amb les anteriors
      var e = {};
      g.files.slice().reverse().forEach(function (o) {
        Object.keys(MAPA_EMPRESA).forEach(function (k) { if (!e[k]) e[k] = text(o[MAPA_EMPRESA[k]]); });
      });
      if (!e.nom && !e.cif) return;
      e.data_alta = data(text(g.files[0][MAPA_EMPRESA.data_alta]) || e.data_alta);
      e.id = g.id;
      e.adreca = [[e.via, e.numero].filter(Boolean).join(' '), e.resta_adreca].filter(Boolean).join(', ');
      e._origen = 'institut';
      e._files = g.files.length;
      empreses.push(e);
      g.files.forEach(function (o) { tutorsImport.push({ o: o, empresa_id: g.id }); });
    });
    // Empreses que surten a les pestanyes dels cicles però no a import_empresa
    var anomenades = [];
    fullsCicle(llibre).forEach(function (fc) {
      files(llibre, fc).forEach(function (o) { if (text(o.Empresa)) anomenades.push({ nom: text(o.Empresa), cif: text(o.NIF) }); });
    });
    var indexar = function () {
      perCif = {}; perNom = {};
      empreses.forEach(function (e) { if (e.cif) perCif[slug(e.cif)] = e; perNom[slug(e.nom)] = e; });
    };
    indexar();
    anomenades.forEach(function (a) {
      if ((a.cif && perCif[slug(a.cif)]) || perNom[slug(a.nom)]) return;
      var e = { id: 'E-' + (slug(a.cif) || slug(a.nom)), nom: a.nom, cif: a.cif, _origen: 'cicle' };
      empreses.push(e);
      indexar();
    });
    var trobaEmpresa = function (nom, cif) {
      return (cif && perCif[slug(cif)]) || perNom[slug(nom)] || null;
    };

    // --- Tutors de l'institut (pestanya Tutors)
    var tutors = [];
    var tutorsPerNom = {};
    files(llibre, F_TUTORS, 'Tutor@s').forEach(function (o) {
      var t = { id: 'TC-' + slug(o['Tutor@s']), nom: text(o['Tutor@s']), tipus: 'Centre', email: text(o.Correu).toLowerCase(),
        cicles: text(o.Cicles), hores_total: text(o.Hores_total), hores_reunio: text(o['Hores reunió']),
        estudiants: text(o['Estudiants tutoritzats']), departament: 'Informàtica', empresa_id: '', telefon: '', _origen: 'institut' };
      tutors.push(t); tutorsPerNom[slug(t.nom)] = t;
    });
    var tutorCentre = function (nom) {
      if (!text(nom)) return '';
      var k = slug(nom);
      if (!tutorsPerNom[k]) {
        var t = { id: 'TC-' + k, nom: text(nom), tipus: 'Centre', email: '', cicles: '', departament: 'Informàtica', empresa_id: '', _origen: 'cicle' };
        tutors.push(t); tutorsPerNom[k] = t;
      }
      return tutorsPerNom[k].id;
    };
    // Tutors d'empresa: de import_empresa i de les pestanyes dels cicles
    var tutorsEmpresa = {};
    var afegeixTutorEmpresa = function (nom, email, tel, empresaId, carrec, origen) {
      if (!text(nom) && !text(email)) return '';
      var id = 'TE-' + (slug(email) || slug(nom + '-' + empresaId));
      if (!tutorsEmpresa[id]) {
        tutorsEmpresa[id] = { id: id, nom: text(nom), tipus: 'Empresa', email: norm(email), telefon: text(tel), empresa_id: empresaId || '',
          carrec: text(carrec), departament: '', _origen: origen };
        tutors.push(tutorsEmpresa[id]);
      }
      var t = tutorsEmpresa[id];
      if (!t.telefon && tel) t.telefon = text(tel);
      if (!t.empresa_id && empresaId) t.empresa_id = empresaId;
      return id;
    };
    // Un tutor/a d'empresa per cada fila d'import_empresa (N files de la mateixa empresa = N tutors)
    tutorsImport.forEach(function (x) {
      var o = x.o;
      afegeixTutorEmpresa(o[MAPA_EMPRESA.tutor_nom], o[MAPA_EMPRESA.tutor_email], o[MAPA_EMPRESA.tutor_telefon], x.empresa_id,
        o[MAPA_EMPRESA.tutor_carrec], 'import_empresa');
    });

    // --- Formularis de l'alumnat (es queda la resposta més recent de cada correu)
    var formularis = {};
    files(llibre, F_FORM).forEach(function (o) {
      var f = { __fila: o.__fila };
      Object.keys(MAPA_FORM).forEach(function (k) { f[k] = text(o[MAPA_FORM[k]]); });
      f.form_data = text(o[MAPA_FORM.form_data]);
      f.data_naixement = data(f.data_naixement);
      var clau = norm(f.form_email);
      if (clau) formularis[clau] = f;
    });

    // --- Alumnat i pràctiques (pestanyes dels cicles)
    var alumnes = [], practiques = [], idsAlumnes = {};
    fullsCicle(llibre).forEach(function (fc) {
      var cicle = codiCicle(fc);
      files(llibre, fc).forEach(function (o) {
        if (!text(o.Alumne) && !text(o.Correu)) return;
        var a = {};
        Object.keys(MAPA_ALUMNE_CICLE).forEach(function (k) { a[k] = text(o[MAPA_ALUMNE_CICLE[k]]); });
        Object.keys(BOOLEANS_CICLE).forEach(function (k) { a[k] = siNo(o[BOOLEANS_CICLE[k]]); });
        a.email = norm(a.email);
        if (!a.id) a.id = a.email ? 'A-' + slug(a.email) : 'A-' + slug(fc) + '-' + o.__fila;
        if (idsAlumnes[a.id]) a.id = a.id + '-' + slug(fc) + '-' + o.__fila; // el mateix correu en dues files
        idsAlumnes[a.id] = true;
        a.cicle = cicle; a.cognoms = '';
        a.tutor_centre_id = tutorCentre(o.Tutors);
        a._full = fc; a._fila = o.__fila;
        var form = formularis[a.email] || formularis[norm(a.formulari)] || null;
        FORM_CAMPS.forEach(function (k) { a[k] = form ? form[k] : ''; });
        a.form_data = form ? form.form_data : '';
        a.formulari_complet = form && FORM_OBLIGATORIS.every(function (k) { return text(form[k]); }) ? 'Sí' : 'No';
        var x = extres.Alumnes[a.id] || {};
        CAMPS_EXTRA_ALUMNE.forEach(function (k) { a[k] = text(x[k]); });
        alumnes.push(a);

        if (text(o.Empresa)) {
          var emp = trobaEmpresa(o.Empresa, o.NIF);
          var p = { id: 'P-' + a.id, alumne_id: a.id, empresa_id: emp ? emp.id : '', empresa_nom: text(o.Empresa), nif: text(o.NIF),
            tutor_centre_id: a.tutor_centre_id, modalitat: a.modalitat, data_inici: data(o['Data inici']), data_fi: data(o['Data fi']),
            supera_fi: siNo(o['Supera fi']), tutor_empresa_nom: text(o['Tutor empresa']), tutor_empresa_telefon: text(o['Tlf. Tutor']),
            tutor_empresa_email: norm(o['Correu Tutor']) };
          p.tutor_empresa_id = afegeixTutorEmpresa(o['Tutor empresa'], o['Correu Tutor'], o['Tlf. Tutor'], p.empresa_id, '', 'cicle');
          var xp = extres.Practiques[p.id] || {};
          CAMPS_EXTRA_PRACTICA.forEach(function (k) { p[k] = text(xp[k]); });
          p.estat = estatPractica(p, a);
          practiques.push(p);
        }
      });
    });

    // Tutors creats des del portal (sense fila a l'Excel) i camps extra dels tutors
    Object.keys(extres.Tutors).forEach(function (id) {
      var x = extres.Tutors[id];
      var t = tutors.filter(function (q) { return q.id === id; })[0];
      if (!t) { t = { id: id, _origen: 'portal' }; CAMPS_TUTOR.forEach(function (k) { if (k !== 'id') t[k] = text(x[k]); }); tutors.push(t); }
      else CAMPS_TUTOR.forEach(function (k) { if (k !== 'id' && text(x[k]) && !t[k]) t[k] = text(x[k]); });
      t.email = norm(t.email);
    });

    // Camps del CRM de les empreses
    var ambPractiques = {};
    practiques.forEach(function (p) { if (p.empresa_id) ambPractiques[p.empresa_id] = true; });
    empreses.forEach(function (e) {
      var x = extres.Empreses[e.id] || {};
      CAMPS_EXTRA_EMPRESA.forEach(function (k) { e[k] = text(x[k]); });
      if (!e.etapa_crm) e.etapa_crm = ambPractiques[e.id] ? 'Col·laboradora' : (e._origen === 'institut' ? 'Interessada' : 'Identificada');
      if (!e.conveni_estat) e.conveni_estat = ambPractiques[e.id] ? 'Signat' : 'Sense conveni';
      if (!e.origen) e.origen = e._origen === 'institut' ? 'Formulari d\'empreses' : (e._origen === 'cicle' ? 'Pestanya del cicle' : 'Portal');
      e.telefon = e.telefon || e.telefon_contacte || '';
    });

    tot.Empreses = empreses;
    tot.Tutors = tutors;
    tot.Alumnes = alumnes;
    tot.Practiques = practiques;
    return tot;
  }

  function estatPractica(p, a) {
    if (p.estat_manual) return p.estat_manual;
    if (a && a.abandona === 'Sí') return 'Cancel·lada';
    var hui = avui();
    if (p.data_inici && hui < p.data_inici) return "Pendent d'inici";
    if (p.data_fi && hui > p.data_fi) return 'Finalitzada';
    return 'En curs';
  }

  // ---------------------------------------------------------------- escriptura
  /** Ajudant per construir operacions sobre una pestanya concreta. */
  function Escriptor(llibre, ops) {
    var pendents = {}; // full -> files afegides en aquesta tanda
    var capsAfegides = {};
    function op(full) {
      var o = ops.filter(function (x) { return x.full === full && !x.esborraFila; })[0];
      if (!o) { o = { full: full, cel: [] }; ops.push(o); }
      return o;
    }
    function columna(full, clau, crear) {
      var cap = capcalera(llibre, full);
      if (cap.cols[clau] !== undefined) return cap.cols[clau];
      capsAfegides[full] = capsAfegides[full] || {};
      if (capsAfegides[full][clau] !== undefined) return capsAfegides[full][clau];
      if (!crear) return -1;
      var col = cap.amplada + Object.keys(capsAfegides[full]).length;
      capsAfegides[full][clau] = col;
      op(full).cel.push([cap.fila + 1, col + 1, clau.replace(/ #\d+$/, '')]);
      return col;
    }
    function novaFila(full) {
      var aoa = llibre[full] || [];
      var cap = capcalera(llibre, full);
      var darrera = cap.fila;
      for (var r = aoa.length - 1; r > cap.fila; r--) {
        if ((aoa[r] || []).some(function (v) { return v !== '' && v !== null && v !== undefined && v !== false; })) { darrera = r; break; }
      }
      pendents[full] = (pendents[full] || 0) + 1;
      return darrera + 1 + pendents[full];
    }
    function escriu(full, fila, valors, crearCols) {
      var o = op(full);
      var cicle = codiCicle(full) && full !== F_TUTORS;
      var filaExistent = cicle && (llibre[full] && llibre[full][fila - 1] || []).some(function (v) { return v !== '' && v !== null && v !== undefined && v !== false; });
      Object.keys(valors).forEach(function (clau) {
        var col = columna(full, clau, crearCols !== false || clau === ID_PORTAL);
        if (col < 0) return;
        // Pestanyes dels cicles: en una fila que ja existeix, el portal no toca les columnes J a Q
        // (Alumne, Correu, Grup, Formulari, RAs no superats, Nota i Faltes), que venen d'altres fulls
        if (filaExistent && col >= COL_CICLE_NOMES_LECTURA[0] && col <= COL_CICLE_NOMES_LECTURA[1]) return;
        o.cel.push([fila, col + 1, valors[clau]]);
      });
    }
    function assegurarFull(full, capcaleres) {
      if (llibre[full]) return;
      if (!ops.some(function (x) { return x.full === full && x.nouFull; })) {
        ops.unshift({ full: full, nouFull: true, cel: capcaleres.map(function (c, i) { return [1, i + 1, c]; }) });
      }
      llibre[full] = [capcaleres.slice()];
    }
    return { escriu: escriu, novaFila: novaFila, assegurarFull: assegurarFull };
  }

  function valorData(v) { var t = text(v); return esData(t) ? { data: t.slice(0, 10) } : t; }
  function valorBool(v) { return siNo(v) === 'Sí'; }

  /** Desa (afegeix o actualitza per id) una fila en una pestanya de format simple (capçalera a la fila 1). */
  function desarSimple(llibre, w, full, fila, camps) {
    camps = camps || Object.keys(fila).filter(function (k) { return k.charAt(0) !== '_'; });
    if (camps.indexOf('id') === -1) camps.unshift('id');
    w.assegurarFull(full, camps);
    var existent = files(llibre, full).filter(function (o) { return text(o.id) === text(fila.id); })[0];
    var num = existent ? existent.__fila : w.novaFila(full);
    var valors = {};
    camps.forEach(function (k) { if (fila[k] !== undefined) valors[k] = text(fila[k]); });
    w.escriu(full, num, valors, true);
  }

  /** Resposta de l'alumne/a a form_alumnat: s'actualitza la més recent del seu correu o se n'afegeix una. */
  function desarFormulari(llibre, w, a, email) {
    email = norm(email);
    if (!email) throw new Error("L'alumne/a necessita un correu per desar el formulari");
    var respostes = files(llibre, F_FORM).filter(function (o) { return norm(o[MAPA_FORM.form_email]) === email; });
    var vf = {};
    FORM_CAMPS.forEach(function (k) { if (a[k] !== undefined) vf[MAPA_FORM[k]] = k === 'data_naixement' ? valorData(a[k]) : text(a[k]); });
    if (respostes.length) w.escriu(F_FORM, respostes[respostes.length - 1].__fila, vf, false);
    else {
      if (!llibre[F_FORM]) throw new Error('No hi ha la pestanya form_alumnat al full de càlcul');
      vf[MAPA_FORM.form_data] = ara(); vf[MAPA_FORM.form_email] = email;
      w.escriu(F_FORM, w.novaFila(F_FORM), vf, false);
    }
  }

  function operacionsDesar(llibre, tot, taula, fila) {
    var ops = [];
    var w = Escriptor(llibre, ops);
    if (NATIVES.indexOf(taula) !== -1) {
      desarSimple(llibre, w, taula, fila);
      // Calendari acceptat: les seves dates passen a ser les de l'acord (Data inici i Data fi de la fila de l'alumne/a)
      if (taula === 'Calendaris' && fila.estat === 'Acceptat') {
        var pc = (tot.Practiques || []).filter(function (x) { return x.id === fila.practica_id; })[0];
        var alc = pc && (tot.Alumnes || []).filter(function (x) { return x.id === pc.alumne_id; })[0];
        if (alc) w.escriu(alc._full, alc._fila, { 'Data inici': valorData(fila.data_inici), 'Data fi': valorData(fila.data_fi) }, false);
        // i les hores totals del calendari passen a ser les de l'acord
        if (pc && text(fila.hores_totals)) desarSimple(llibre, w, EXTRES.Practiques, { id: pc.id, hores_totals: fila.hores_totals }, ['id', 'hores_totals']);
      }
      return ops;
    }

    // Alta d'algú que no surt a cap pestanya de cicle: només es desa la resposta a form_alumnat
    if (taula === 'Alumnes' && fila._nomesFormulari) { desarFormulari(llibre, w, fila, fila.email); return ops; }

    if (taula === 'Empreses') {
      var e = fila;
      // Dades de l'empresa: a import_empresa, a totes les files de l'empresa (una per tutor/a)
      var grup = grupsEmpreses(llibre).grups.filter(function (g) { return g.id === e.id; })[0];
      var dadesE = {};
      if (e._dadesEmpresa) CAMPS_EMPRESA_IMPORT.forEach(function (k) { if (e[k] !== undefined) dadesE[MAPA_EMPRESA[k]] = text(e[k]); });
      if (grup) {
        if (Object.keys(dadesE).length) grup.files.forEach(function (o) { w.escriu(F_EMPRESES, o.__fila, dadesE, false); });
      } else if (Object.keys(dadesE).length) {
        // Empresa nova: una fila a import_empresa (amb el primer tutor/a, si n'hi ha)
        if (!llibre[F_EMPRESES]) throw new Error('No hi ha la pestanya import_empresa al full de càlcul');
        CAMPS_TUTOR_IMPORT.forEach(function (k) { if (e[k] !== undefined) dadesE[MAPA_EMPRESA[k]] = text(e[k]); });
        dadesE[MAPA_EMPRESA.data_alta] = ara();
        dadesE[ID_PORTAL] = e.id;
        w.escriu(F_EMPRESES, w.novaFila(F_EMPRESES), dadesE, false);
      }
      // Seguiment del CRM: a la pestanya del portal
      if (CAMPS_EXTRA_EMPRESA.some(function (k) { return e[k] !== undefined; })) {
        var x = { id: e.id };
        CAMPS_EXTRA_EMPRESA.forEach(function (k) { if (e[k] !== undefined) x[k] = e[k]; });
        desarSimple(llibre, w, EXTRES.Empreses, x, ['id'].concat(CAMPS_EXTRA_EMPRESA));
      }
      return ops;
    }

    if (taula === 'Alumnes') {
      var a = fila;
      var existentA = (tot.Alumnes || []).filter(function (x) { return x.id === a.id; })[0];
      var full = a._full || (existentA && existentA._full) || fullDeCicle(a.cicle);
      if (!full) throw new Error('Cicle desconegut: ' + a.cicle);
      if (existentA && a.cicle !== undefined && existentA.cicle !== a.cicle) throw new Error('Per canviar de cicle, mou la fila de l\'alumne/a a la pestanya del cicle nou');
      if (!llibre[full]) throw new Error('No hi ha la pestanya ' + full + ' al full de càlcul');
      var numA = existentA ? existentA._fila : w.novaFila(full);
      var va = {};
      // En una fila existent només s'escriuen les cel·les que canvien, i mai les columnes de només lectura
      // (nom, correu, grup, RAs no superats, nota i faltes: poden venir d'un altre full amb fórmules)
      var canvia = function (k, v) { return !existentA || (NOMES_LECTURA_CICLE.indexOf(k) === -1 && text(existentA[k]) !== text(v)); };
      Object.keys(MAPA_ALUMNE_CICLE).forEach(function (k) { if (a[k] !== undefined && canvia(k, a[k])) va[MAPA_ALUMNE_CICLE[k]] = text(a[k]); });
      if (a.cognoms && !existentA) va.Alumne = (text(a.nom) + ' ' + text(a.cognoms)).trim();
      Object.keys(BOOLEANS_CICLE).forEach(function (k) { if (a[k] !== undefined && canvia(k, a[k])) va[BOOLEANS_CICLE[k]] = valorBool(a[k]); });
      var tc = (tot.Tutors || []).filter(function (t) { return t.id === a.tutor_centre_id; })[0];
      if (a.tutor_centre_id !== undefined && canvia('tutor_centre_id', a.tutor_centre_id)) va.Tutors = tc ? tc.nom : '';
      va[ID_PORTAL] = a.id;
      w.escriu(full, numA, va, false);
      // Formulari de l'alumnat (form_alumnat): s'actualitza la resposta més recent o se n'afegeix una
      if (a._formulari) desarFormulari(llibre, w, a, a.email || (existentA && existentA.email));
      var xa = { id: a.id };
      CAMPS_EXTRA_ALUMNE.forEach(function (k) { if (a[k] !== undefined) xa[k] = a[k]; });
      var teExtres = files(llibre, EXTRES.Alumnes).some(function (o) { return text(o.id) === a.id; });
      if (teExtres || CAMPS_EXTRA_ALUMNE.some(function (k) { return text(a[k]); })) {
        desarSimple(llibre, w, EXTRES.Alumnes, xa, ['id'].concat(CAMPS_EXTRA_ALUMNE));
      }
      return ops;
    }

    if (taula === 'Practiques') {
      var p = fila;
      var al = (tot.Alumnes || []).filter(function (x) { return x.id === p.alumne_id; })[0];
      if (!al) throw new Error('Alumne/a no trobat');
      var altra = (tot.Practiques || []).filter(function (x) { return x.alumne_id === al.id && x.id !== p.id; })[0];
      if (altra) throw new Error('Aquest alumne/a ja té una pràctica. Al full de càlcul cada alumne/a en té una (edita-la).');
      p.id = 'P-' + al.id;
      var emp = (tot.Empreses || []).filter(function (x) { return x.id === p.empresa_id; })[0];
      var te = (tot.Tutors || []).filter(function (x) { return x.id === p.tutor_empresa_id; })[0];
      var tcp = (tot.Tutors || []).filter(function (x) { return x.id === p.tutor_centre_id; })[0];
      var vp = {
        Empresa: emp ? emp.nom : text(p.empresa_nom), NIF: emp ? text(emp.cif) : text(p.nif),
        'Tutor empresa': te ? te.nom : text(p.tutor_empresa_nom), 'Tlf. Tutor': te ? text(te.telefon) : text(p.tutor_empresa_telefon),
        'Correu Tutor': te ? text(te.email) : text(p.tutor_empresa_email),
        'Data inici': valorData(p.data_inici), 'Data fi': valorData(p.data_fi),
      };
      if (p.tutor_centre_id !== undefined) vp.Tutors = tcp ? tcp.nom : '';
      if (p.modalitat !== undefined) vp.Estat = text(p.modalitat);
      vp[ID_PORTAL] = al.id;
      w.escriu(al._full, al._fila, vp, false);
      var xp = { id: p.id };
      CAMPS_EXTRA_PRACTICA.forEach(function (k) { if (p[k] !== undefined) xp[k] = p[k]; });
      if (p.estat !== undefined) {
        var calculat = estatPractica({ data_inici: p.data_inici, data_fi: p.data_fi }, al);
        xp.estat_manual = p.estat && p.estat !== calculat ? p.estat : '';
      }
      desarSimple(llibre, w, EXTRES.Practiques, xp, ['id'].concat(CAMPS_EXTRA_PRACTICA));
      return ops;
    }

    if (taula === 'Tutors') {
      var t = fila;
      if (!t.id) t.id = t.tipus === 'Centre' ? 'TC-' + slug(t.nom) : 'TE-' + (slug(t.email) || slug(t.nom + '-' + t.empresa_id));
      var existentT = (tot.Tutors || []).filter(function (x) { return x.id === t.id; })[0];
      if (t.tipus === 'Centre') {
        var filaT = files(llibre, F_TUTORS, 'Tutor@s').filter(function (o) { return 'TC-' + slug(o['Tutor@s']) === t.id; })[0];
        var numT = filaT ? filaT.__fila : w.novaFila(F_TUTORS);
        var vt = { 'Tutor@s': text(t.nom), Correu: text(t.email) };
        if (t.cicles !== undefined) vt.Cicles = text(t.cicles);
        if (t.hores_total !== undefined) vt.Hores_total = text(t.hores_total);
        if (t.hores_reunio !== undefined) vt['Hores reunió'] = text(t.hores_reunio);
        w.escriu(F_TUTORS, numT, vt, true);
        return ops;
      }
      // Tutor d'empresa: s'actualitza on surt (import_empresa i files dels cicles); si no surt enlloc, a Portal_Tutors
      var escrit = false;
      if (existentT) {
        var idPerFila = grupsEmpreses(llibre).idPerFila;
        files(llibre, F_EMPRESES).forEach(function (o) {
          var id = 'TE-' + (slug(o[MAPA_EMPRESA.tutor_email]) || slug(text(o[MAPA_EMPRESA.tutor_nom]) + '-' + idPerFila[o.__fila]));
          if (id === t.id) {
            w.escriu(F_EMPRESES, o.__fila, { 'Nom i cognoms #3': text(t.nom), 'Càrrec #2': text(t.carrec), 'Correu electrònic #3': text(t.email), 'Telèfon #4': text(t.telefon) }, false);
            escrit = true;
          }
        });
        fullsCicle(llibre).forEach(function (fc) {
          files(llibre, fc).forEach(function (o) {
            if (!text(o.Empresa)) return;
            var em = norm(o['Correu Tutor']);
            if ((em && 'TE-' + slug(em) === t.id) || (!em && existentT.nom && slug(o['Tutor empresa']) === slug(existentT.nom))) {
              w.escriu(fc, o.__fila, { 'Tutor empresa': text(t.nom), 'Tlf. Tutor': text(t.telefon), 'Correu Tutor': text(t.email) }, false);
              escrit = true;
            }
          });
        });
      }
      // Tutor/a nou d'una empresa d'import_empresa: s'omple la fila sense tutor/a o es duplica una fila de l'empresa
      var grupT = !existentT && grupsEmpreses(llibre).grups.filter(function (g) { return g.id === t.empresa_id; })[0];
      if (grupT) {
        var vte = {};
        vte[MAPA_EMPRESA.tutor_nom] = text(t.nom); vte[MAPA_EMPRESA.tutor_carrec] = text(t.carrec);
        vte[MAPA_EMPRESA.tutor_email] = text(t.email); vte[MAPA_EMPRESA.tutor_telefon] = text(t.telefon);
        var lliure = grupT.files.filter(function (o) { return !text(o[MAPA_EMPRESA.tutor_nom]) && !text(o[MAPA_EMPRESA.tutor_email]); })[0];
        if (lliure) { w.escriu(F_EMPRESES, lliure.__fila, vte, false); return ops; }
        var model = grupT.files[0];
        var copiaE = {};
        var capE = capcalera(llibre, F_EMPRESES);
        Object.keys(capE.cols).forEach(function (k) {
          if (CAMPS_TUTOR_IMPORT.some(function (c) { return MAPA_EMPRESA[c] === k; })) return;
          copiaE[k] = model[k];
        });
        copiaE[MAPA_EMPRESA.data_alta] = ara();
        Object.keys(vte).forEach(function (k) { copiaE[k] = vte[k]; });
        w.escriu(F_EMPRESES, w.novaFila(F_EMPRESES), copiaE, false);
        return ops;
      }
      var xt = {};
      CAMPS_TUTOR.forEach(function (k) { if (t[k] !== undefined) xt[k] = t[k]; });
      if (!escrit || (existentT && existentT._origen === 'portal')) desarSimple(llibre, w, EXTRES.Tutors, xt, CAMPS_TUTOR);
      return ops;
    }
    throw new Error('Taula no vàlida: ' + taula);
  }

  function operacionsEsborrar(llibre, tot, taula, id) {
    var ops = [];
    var w = Escriptor(llibre, ops);
    var esborraFilaSimple = function (full) {
      var o = files(llibre, full).filter(function (x) { return text(x.id) === text(id); })[0];
      if (o) ops.push({ full: full, esborraFila: o.__fila, cel: [] });
    };
    if (NATIVES.indexOf(taula) !== -1) { esborraFilaSimple(taula); return ops; }
    if (taula === 'Practiques') {
      var p = (tot.Practiques || []).filter(function (x) { return x.id === id; })[0];
      var al = p && (tot.Alumnes || []).filter(function (x) { return x.id === p.alumne_id; })[0];
      if (!al) return ops;
      var buit = {};
      CAMPS_PRACTICA_CICLE.forEach(function (k) { buit[k] = k === 'Supera fi' ? false : ''; });
      w.escriu(al._full, al._fila, buit, false);
      esborraFilaSimple(EXTRES.Practiques);
      return ops;
    }
    if (taula === 'Empreses') { esborraFilaSimple(EXTRES.Empreses); return ops; }
    if (taula === 'Alumnes') {
      var a = (tot.Alumnes || []).filter(function (x) { return x.id === id; })[0];
      if (a) ops.push({ full: a._full, esborraFila: a._fila, cel: [] });
      esborraFilaSimple(EXTRES.Alumnes);
      return ops;
    }
    if (taula === 'Tutors') {
      var t = (tot.Tutors || []).filter(function (x) { return x.id === id; })[0];
      if (t && t.tipus === 'Centre' && t._origen === 'institut') {
        var ot = files(llibre, F_TUTORS, 'Tutor@s').filter(function (x) { return 'TC-' + slug(x['Tutor@s']) === id; })[0];
        if (ot) ops.push({ full: F_TUTORS, esborraFila: ot.__fila, cel: [] });
      } else if (t && t._origen === 'import_empresa') {
        // Es treu la seva fila d'import_empresa (si l'empresa en té més) o es buida la secció del tutor/a
        var grupE = grupsEmpreses(llibre).grups.filter(function (g) { return g.id === t.empresa_id; })[0];
        var delTutor = (grupE ? grupE.files : []).filter(function (o) {
          return 'TE-' + (slug(o[MAPA_EMPRESA.tutor_email]) || slug(text(o[MAPA_EMPRESA.tutor_nom]) + '-' + grupE.id)) === id;
        });
        delTutor.forEach(function (o, i) {
          if (grupE.files.length - i > 1) ops.push({ full: F_EMPRESES, esborraFila: o.__fila, cel: [] });
          else {
            var buitT = {};
            CAMPS_TUTOR_IMPORT.forEach(function (c) { buitT[MAPA_EMPRESA[c]] = ''; });
            w.escriu(F_EMPRESES, o.__fila, buitT, false);
          }
        });
      } else if (t && t._origen !== 'portal') {
        throw new Error("Aquest tutor surt a les pestanyes dels cicles: canvia'l a l'acord");
      }
      esborraFilaSimple(EXTRES.Tutors);
      return ops;
    }
    throw new Error('Taula no vàlida: ' + taula);
  }

  /** Aplica les operacions a la còpia en memòria del llibre. */
  function aplicar(llibre, ops) {
    // Primer les escriptures i després els esborraments (de baix a dalt)
    ops.forEach(function (o) {
      if (o.esborraFila) return;
      if (!llibre[o.full]) llibre[o.full] = [];
      var aoa = llibre[o.full];
      o.cel.forEach(function (c) {
        var r = c[0] - 1, col = c[1] - 1;
        while (aoa.length <= r) aoa.push([]);
        while (aoa[r].length <= col) aoa[r].push('');
        var v = c[2];
        aoa[r][col] = v && typeof v === 'object' && v.data !== undefined ? v.data : v;
      });
    });
    ops.filter(function (o) { return o.esborraFila; }).sort(function (a, b) { return b.esborraFila - a.esborraFila; }).forEach(function (o) {
      if (llibre[o.full]) llibre[o.full].splice(o.esborraFila - 1, 1);
    });
    return llibre;
  }

  return {
    llegir: llegir, operacionsDesar: operacionsDesar, operacionsEsborrar: operacionsEsborrar, aplicar: aplicar,
    capcalera: capcalera, CICLES: CICLES, FULLS_CICLE: FULLS_CICLE, MESOS: MESOS, MAPA_FORM: MAPA_FORM,
    FORM_CAMPS: FORM_CAMPS, FORM_OBLIGATORIS: FORM_OBLIGATORIS, CAMPS_EMPRESA_IMPORT: CAMPS_EMPRESA_IMPORT,
    CAMPS_TUTOR_IMPORT: CAMPS_TUTOR_IMPORT, CAMPS_SIGNATURES: CAMPS_SIGNATURES, MAPA_EMPRESA: MAPA_EMPRESA, BOOLEANS_CICLE: BOOLEANS_CICLE, NATIVES: NATIVES, EXTRES: EXTRES,
    estatPractica: estatPractica,
  };
})();
