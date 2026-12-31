/**
 * GestITB · Portal de pràctiques — servidor a Google Apps Script.
 *
 * Funciona com a API JSON per al portal web:
 *  1. Identifica qui entra: amb usuari i contrasenya (pestanya Usuaris, columna «contrasenya»)
 *     o amb l'ID token d'"Inicia la sessió amb Google", que verifica amb Google.
 *  2. Identifica el perfil de l'usuari (Regles.resoldreUsuari).
 *  3. Retorna NOMÉS les dades que aquest perfil pot veure i valida cada canvi (Regles.gs).
 *
 * Base de dades: el full de càlcul de coordinació de l'institut (import_empresa, form_alumnat, Tutors i
 * una pestanya per cicle). Llibre.gs el tradueix a les taules del portal i hi escriu respectant el format.
 *
 * Configuració (Configuració del projecte > Propietats de l'script):
 *  - GOOGLE_CLIENT_ID  ID de client OAuth (el mateix que js/config.js). Obligatori.
 *  - SHEET_ID          ID del Full de càlcul. Opcional si l'script està vinculat al full.
 *  - URL_PORTAL        Adreça del portal, per incloure-la als correus de noves ofertes.
 *
 * Desplegament: Implementa > Implementació nova > Aplicació web
 *   Executa com a: Jo · Qui hi té accés: Qualsevol usuari
 * (L'accés real el controla aquest codi: sense un inici de sessió vàlid no es retorna res.)
 *
 * Contrasenyes: un admin les assigna des del portal (Usuaris > fitxa) i cadascú pot canviar la seva.
 * Mai es desen en clar: «s1$sal$sha256(sal:contrasenya)». Després de 5 intents fallits seguits
 * el compte queda aturat 15 minuts.
 */

function doPost(e) {
  try {
    var cos = JSON.parse(e.postData.contents || '{}');
    var accio = cos.accio;
    if (accio === 'entrar') return json_({ token: entrarAmbContrasenya_(cos.email, cos.contrasenya) });
    if (accio === 'registrarEmpresa' && !cos.token) { // alta amb usuari i contrasenya (sense compte de Google)
      return ambBloqueig_(function () {
        var nouEmail = String(cos.email || '').trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(nouEmail)) throw new Error('Escriu un correu electrònic vàlid');
        if (String(cos.contrasenya || '').length < Regles.LONGITUD_MIN_CONTRASENYA) throw new Error('La contrasenya ha de tenir com a mínim ' + Regles.LONGITUD_MIN_CONTRASENYA + ' caràcters');
        var tot = llegirTot_();
        var r = Regles.registrarEmpresa(tot, nouEmail, cos.dades || {});
        var sal = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
        r.usuari.contrasenya = Regles.formatContrasenya(sal, sha256Hex_(Regles.textHash(sal, cos.contrasenya)));
        if (r.empresa) tot = desarTaula_(tot, 'Empreses', r.empresa);
        desarTaula_(tot, 'Usuaris', r.usuari);
        return { ok: true };
      });
    }
    if (accio === 'registrarAlumne' && !cos.token) { // alta d'alumne/a amb usuari i contrasenya
      return ambBloqueig_(function () {
        var nouEmail = String(cos.email || '').trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(nouEmail)) throw new Error('Escriu un correu electrònic vàlid');
        if (String(cos.contrasenya || '').length < Regles.LONGITUD_MIN_CONTRASENYA) throw new Error('La contrasenya ha de tenir com a mínim ' + Regles.LONGITUD_MIN_CONTRASENYA + ' caràcters');
        var tot = llegirTot_();
        var r = Regles.registrarAlumne(tot, nouEmail, cos.dades || {});
        var sal = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
        r.usuari.contrasenya = Regles.formatContrasenya(sal, sha256Hex_(Regles.textHash(sal, cos.contrasenya)));
        tot = desarTaula_(tot, 'Alumnes', r.alumne);
        desarTaula_(tot, 'Usuaris', r.usuari);
        return { ok: true };
      });
    }
    var email = verificarToken_(cos.token);

    if (accio === 'canviarContrasenya') {
      return ambBloqueig_(function () {
        var tot = llegirTot_();
        var usuari = Regles.resoldreUsuari(tot, email);
        var fila = Regles.autoritzarContrasenya(tot, usuari, cos.id, cos.contrasenya);
        var sal = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
        fila.contrasenya = Regles.formatContrasenya(sal, sha256Hex_(Regles.textHash(sal, cos.contrasenya)));
        desarTaula_(tot, 'Usuaris', fila);
        return { ok: true };
      });
    }

    if (accio === 'registrarEmpresa') {
      return ambBloqueig_(function () {
        var tot = llegirTot_();
        var r = Regles.registrarEmpresa(tot, email, cos.dades || {});
        if (r.empresa) tot = desarTaula_(tot, 'Empreses', r.empresa);
        desarTaula_(tot, 'Usuaris', r.usuari);
        return { ok: true };
      });
    }

    if (accio === 'sessio') {
      var tot = llegirTot_();
      var usuari = Regles.resoldreUsuari(tot, email);
      if (usuari.rol === 'bloquejat') return json_({ error: 'El teu compte està bloquejat. Contacta amb coordinació.' });
      return json_({ usuari: usuari, dades: Regles.vistaDades(tot, usuari) });
    }

    if (accio === 'desar') {
      return ambBloqueig_(function () {
        var tot = llegirTot_();
        var usuari = Regles.resoldreUsuari(tot, email);
        var f0 = cos.fila || {};
        var acordNou = cos.taula === 'Practiques' && !tot.Practiques.some(function (p) { return (f0.id && p.id === f0.id) || p.alumne_id === f0.alumne_id; });
        var fila = Regles.autoritzarDesar(tot, usuari, cos.taula, cos.fila || {});
        if (!fila.id) fila.id = Regles.nouId(tot, cos.taula);
        var avisats = 0;
        if (cos.taula === 'Ofertes' && Regles.publicaOferta(fila)) {
          avisats = avisarNovaOferta_(tot, fila);
          fila.notificada = Regles.avuiIso();
        }
        desarTaula_(tot, cos.taula, fila);
        // Acord nou: correu a l'alumne/a i a l'empresa
        // (connexió amb Drive pendent: aquí es crearà la carpeta de l'acord quan es connecti)
        var resposta = { fila: { id: fila.id }, avisats: avisats };
        if (acordNou) resposta.acordAvisats = avisarNouAcord_(tot, fila);
        // Només es retorna l'id: el portal torna a demanar les dades filtrades pel seu perfil
        return resposta;
      });
    }

    // Diversos desaments del CRM en una sola petició: o es desen tots o cap
    if (accio === 'desarLot') {
      return ambBloqueig_(function () {
        var tot = llegirTot_();
        var r = Regles.desarLot(LLIBRE_, tot, Regles.resoldreUsuari(tot, email), cos.files);
        aplicarOps_(r.ops);
        return { ids: r.ids };
      });
    }

    if (accio === 'esborrar') {
      return ambBloqueig_(function () {
        var tot = llegirTot_();
        var usuari = Regles.resoldreUsuari(tot, email);
        Regles.autoritzarEsborrar(tot, usuari, cos.taula, cos.id);
        aplicarOps_(Llibre.operacionsEsborrar(LLIBRE_, tot, cos.taula, cos.id));
        return { ok: true };
      });
    }

    return json_({ error: 'Acció desconeguda' });
  } catch (err) {
    return json_({ error: err.message || String(err), sessioCaducada: !!err.sessio });
  }
}

function doGet() {
  return json_({ ok: true, missatge: 'API del portal GestITB. Fes servir el portal web per accedir-hi.' });
}

// ---------------------------------------------------------------------------

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function ambBloqueig_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    return json_(fn());
  } finally {
    lock.releaseLock();
  }
}

function sha256Hex_(txt) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, txt, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

var DURADA_SESSIO_ = 21600; // 6 hores (màxim de CacheService)
var MAX_INTENTS_ = 5;

/** Comprova usuari i contrasenya i retorna un token de sessió («S.» + aleatori). */
function entrarAmbContrasenya_(email, contrasenya) {
  email = String(email || '').trim().toLowerCase();
  var cache = CacheService.getScriptCache();
  var clauIntents = 'int_' + Utilities.base64EncodeWebSafe(email);
  var intents = Number(cache.get(clauIntents) || 0);
  if (intents >= MAX_INTENTS_) throw new Error("Massa intents fallits. Torna-ho a provar d'aquí a 15 minuts.");
  var c = Regles.usuariAmbContrasenya(llegirTot_(), email);
  if (!c || sha256Hex_(Regles.textHash(c.sal, contrasenya)) !== c.hash) {
    cache.put(clauIntents, String(intents + 1), 900);
    Utilities.sleep(500);
    throw new Error('Usuari o contrasenya incorrectes');
  }
  if (c.registre.estat === 'Bloquejat') throw new Error('El teu compte està bloquejat. Contacta amb coordinació.');
  cache.remove(clauIntents);
  var token = 'S.' + Utilities.getUuid() + Utilities.getUuid();
  cache.put('ses_' + token, email, DURADA_SESSIO_);
  return token;
}

/** Verifica el token (de sessió amb contrasenya o ID token de Google) i retorna el correu. */
function verificarToken_(token) {
  if (!token) { var e0 = new Error('Inicia la sessió'); e0.sessio = true; throw e0; }
  var cache = CacheService.getScriptCache();
  if (String(token).indexOf('S.') === 0) {
    var deSessio = cache.get('ses_' + token);
    if (!deSessio) { var e3 = new Error('La sessió ha caducat. Torna a iniciar la sessió.'); e3.sessio = true; throw e3; }
    return deSessio;
  }
  var clau = 'tok_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token));
  var enCache = cache.get(clau);
  if (enCache) return enCache;

  var resp = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
  if (resp.getResponseCode() !== 200) { var e1 = new Error('La sessió ha caducat. Torna a iniciar la sessió.'); e1.sessio = true; throw e1; }
  var info = JSON.parse(resp.getContentText());
  var clientId = PropertiesService.getScriptProperties().getProperty('GOOGLE_CLIENT_ID');
  if (!clientId || info.aud !== clientId) throw new Error('Aquest inici de sessió no és per a aquest portal');
  if (String(info.email_verified) !== 'true') throw new Error('El correu del compte de Google no està verificat');
  var restant = Number(info.exp) - Math.floor(Date.now() / 1000);
  if (restant <= 0) { var e2 = new Error('La sessió ha caducat. Torna a iniciar la sessió.'); e2.sessio = true; throw e2; }
  var email = String(info.email).toLowerCase();
  cache.put(clau, email, Math.min(restant, 21600));
  return email;
}

function llibre_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

var LLIBRE_ = null; // còpia en memòria del full de càlcul ({ pestanya: [[valors]] }) d'aquesta petició

function aText_(v) {
  if (v instanceof Date) {
    var tz = Session.getScriptTimeZone();
    var hora = Utilities.formatDate(v, tz, 'HH:mm');
    return Utilities.formatDate(v, tz, 'yyyy-MM-dd') + (hora !== '00:00' ? ' ' + hora : '');
  }
  return v === null || v === undefined ? '' : v;
}

/** Llegeix totes les pestanyes i les tradueix a les taules del portal (Llibre.gs). */
function llegirTot_() {
  LLIBRE_ = {};
  llibre_().getSheets().forEach(function (h) {
    if (h.getLastRow() < 1) { LLIBRE_[h.getName()] = []; return; }
    LLIBRE_[h.getName()] = h.getDataRange().getValues().map(function (fila) { return fila.map(aText_); });
  });
  return Llibre.llegir(LLIBRE_);
}

/** Desa una fila i retorna les taules tornades a llegir (per encadenar diversos desaments en una petició). */
function desarTaula_(tot, taula, fila) {
  var ops = Llibre.operacionsDesar(LLIBRE_, tot, taula, fila);
  aplicarOps_(ops);
  Llibre.aplicar(LLIBRE_, ops);
  return Llibre.llegir(LLIBRE_);
}

/** Correu a l'alumne/a i a l'empresa (contacte i tutor/a) quan es crea un acord. Retorna quantes adreces s'han avisat. */
function avisarNouAcord_(tot, practica) {
  var url = PropertiesService.getScriptProperties().getProperty('URL_PORTAL') || '';
  var correu = Regles.correuNouAcord(tot, practica, url);
  if (!correu.destinataris.length) return 0;
  if (MailApp.getRemainingDailyQuota() < correu.destinataris.length) return 0;
  MailApp.sendEmail({ to: correu.destinataris.join(','), subject: correu.assumpte, body: correu.cos, name: 'Coordinació de pràctiques' });
  return correu.destinataris.length;
}

function pestanyesPortal_() {
  return Llibre.NATIVES.concat(Object.keys(Llibre.EXTRES).map(function (k) { return Llibre.EXTRES[k]; }));
}

/** Escriu al full de càlcul les operacions calculades per Llibre.gs. */
function aplicarOps_(ops) {
  var llibre = llibre_();
  var portal = pestanyesPortal_();
  ops.forEach(function (o) {
    if (o.esborraFila) return;
    var h = llibre.getSheetByName(o.full);
    if (!h) { h = llibre.insertSheet(o.full); h.setFrozenRows(1); }
    var delPortal = portal.indexOf(o.full) !== -1;
    o.cel.forEach(function (c) {
      var rang = h.getRange(c[0], c[1]);
      var v = c[2];
      if (v && typeof v === 'object' && v.data !== undefined) {
        var p = String(v.data).split('-');
        rang.setValue(v.data ? new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])) : '');
      } else if (typeof v === 'string' && (delPortal || /^[+0]\d/.test(v))) {
        // Text tal qual (CIF, telèfons, dates del portal...) perquè Sheets no el converteixi
        rang.setNumberFormat('@').setValue(v);
      } else if (typeof v === 'string' && /^-?\d+([.,]\d+)?$/.test(v)) {
        rang.setValue(Number(v.replace(',', '.')));
      } else {
        rang.setValue(v);
      }
    });
  });
  ops.filter(function (o) { return o.esborraFila; })
    .sort(function (a, b) { return b.esborraFila - a.esborraFila; })
    .forEach(function (o) { var h = llibre.getSheetByName(o.full); if (h) h.deleteRow(o.esborraFila); });
  SpreadsheetApp.flush();
}

/**
 * Envia l'avís de nova oferta a l'alumnat dels cicles de l'oferta.
 * Va en còpia oculta (CCO) en grups de 50 perquè ningú vegi el correu dels altres.
 * Quota diària de Google: 100 destinataris amb Gmail, 1.500 amb Google Workspace.
 */
function avisarNovaOferta_(tot, oferta) {
  var url = PropertiesService.getScriptProperties().getProperty('URL_PORTAL') || '';
  var correu = Regles.correuNovaOferta(tot, oferta, url);
  var llista = correu.destinataris;
  if (!llista.length) return 0;
  if (MailApp.getRemainingDailyQuota() < llista.length) {
    throw new Error('No queda quota diària de correu per avisar ' + llista.length + ' alumnes. Publica l\'oferta demà o avisa per un altre mitjà.');
  }
  for (var i = 0; i < llista.length; i += 50) {
    MailApp.sendEmail({
      to: Session.getEffectiveUser().getEmail(),
      bcc: llista.slice(i, i + 50).join(','),
      subject: correu.assumpte,
      body: correu.cos,
      name: 'Coordinació de pràctiques',
    });
  }
  return llista.length;
}
