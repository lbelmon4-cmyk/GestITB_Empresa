/**
 * GestITB · Portal de pràctiques — servidor a Google Apps Script.
 *
 * Funciona com a API JSON per al portal web:
 *  1. Identifica qui entra: amb usuari i contrasenya (pestanya Usuaris, columna «contrasenya»)
 *     o amb l'ID token d'"Inicia la sessió amb Google", que verifica amb Google.
 *  2. Identifica el perfil de l'usuari (Regles.resoldreUsuari).
 *  3. Retorna NOMÉS les dades que aquest perfil pot veure i valida cada canvi (Regles.gs).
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
        escriureFila_('Empreses', r.empresa);
        escriureFila_('Usuaris', r.usuari);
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
        escriureFila_('Usuaris', fila);
        return { ok: true };
      });
    }

    if (accio === 'registrarEmpresa') {
      return ambBloqueig_(function () {
        var tot = llegirTot_();
        var r = Regles.registrarEmpresa(tot, email, cos.dades || {});
        escriureFila_('Empreses', r.empresa);
        escriureFila_('Usuaris', r.usuari);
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
        var fila = Regles.autoritzarDesar(tot, usuari, cos.taula, cos.fila || {});
        if (!fila.id) fila.id = Regles.nouId(tot, cos.taula);
        var avisats = 0;
        if (cos.taula === 'Ofertes' && Regles.publicaOferta(fila)) {
          avisats = avisarNovaOferta_(tot, fila);
          fila.notificada = Regles.avuiIso();
        }
        escriureFila_(cos.taula, fila);
        var resposta = JSON.parse(JSON.stringify(fila));
        delete resposta.contrasenya; // el hash no surt mai del servidor
        return { fila: resposta, avisats: avisats };
      });
    }

    if (accio === 'esborrar') {
      return ambBloqueig_(function () {
        var tot = llegirTot_();
        var usuari = Regles.resoldreUsuari(tot, email);
        Regles.autoritzarEsborrar(tot, usuari, cos.taula, cos.id);
        esborrarFila_(cos.taula, cos.id);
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

function aText_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return v === null || v === undefined ? '' : String(v);
}

function llegirTot_() {
  var llibre = llibre_();
  var tot = {};
  Regles.TAULES.forEach(function (t) {
    var h = llibre.getSheetByName(t);
    if (!h || h.getLastRow() < 1) { tot[t] = []; return; }
    var valors = h.getDataRange().getValues();
    var cap = valors.shift().map(String);
    tot[t] = valors
      .filter(function (f) { return f.some(function (c) { return c !== ''; }); })
      .map(function (f) {
        var o = {};
        cap.forEach(function (c, i) { if (c) o[c] = aText_(f[i]); });
        return o;
      });
  });
  return tot;
}

function full_(taula) {
  if (Regles.TAULES.indexOf(taula) === -1) throw new Error('Taula desconeguda: ' + taula);
  var llibre = llibre_();
  var h = llibre.getSheetByName(taula);
  if (!h) { h = llibre.insertSheet(taula); h.getRange(1, 1).setValue('id'); h.setFrozenRows(1); }
  return h;
}

/** Insereix o actualitza (per id) una fila. Afegeix columnes noves si cal. */
function escriureFila_(taula, fila) {
  var h = full_(taula);
  var cap = h.getRange(1, 1, 1, Math.max(h.getLastColumn(), 1)).getValues()[0].map(String);
  Object.keys(fila).forEach(function (k) {
    if (cap.indexOf(k) === -1) { cap.push(k); h.getRange(1, cap.length).setValue(k).setFontWeight('bold'); }
  });
  var colId = cap.indexOf('id');
  var numFila = -1;
  if (h.getLastRow() > 1) {
    var ids = h.getRange(2, colId + 1, h.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(fila.id)) { numFila = i + 2; break; }
  }
  if (numFila === -1) numFila = h.getLastRow() + 1;
  var valors = cap.map(function (c) { return fila[c] !== undefined ? fila[c] : ''; });
  // S'escriu com a text perquè Sheets no converteixi dates, CIF o telèfons
  h.getRange(numFila, 1, 1, cap.length).setNumberFormat('@').setValues([valors]);
}

function esborrarFila_(taula, id) {
  var h = full_(taula);
  if (h.getLastRow() < 2) return;
  var cap = h.getRange(1, 1, 1, h.getLastColumn()).getValues()[0].map(String);
  var colId = cap.indexOf('id');
  var ids = h.getRange(2, colId + 1, h.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) { h.deleteRow(i + 2); return; }
  }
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
