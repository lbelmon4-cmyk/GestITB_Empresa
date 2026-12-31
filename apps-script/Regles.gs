// FITXER GENERAT a partir de js/regles.js amb scripts/construir.py. No l'editis aquí.
/*
 * Regles d'accés i validació, COMPARTIDES entre el navegador (mode demostració)
 * i el servidor de Google Apps Script (es copia com a Regles.gs amb scripts/construir.py).
 *
 * El servidor és qui mana: encara que algú manipuli el navegador, només rep les dades
 * que el seu perfil pot veure i només pot modificar el que aquestes regles permeten.
 *
 * Perfils:
 *  - admin           Coordinació. Ho veu i ho pot fer tot. Es dona d'alta a la pestanya Usuaris.
 *  - alumne          Es reconeix pel seu correu a la pestanya Alumnes (o a Usuaris).
 *  - empresa         Es dona d'alta des del portal i queda Pendent fins que coordinació la valida.
 *  - tutor_centre    Tutor/a de l'institut. Es reconeix pel seu correu a la pestanya Tutors.
 * El tutor/a d'empresa no entra al portal: és una dada de l'acord (secció tutor/a d'import_empresa).
 */
var Regles = (function () {
  var TAULES = ['Empreses', 'Interaccions', 'Alumnes', 'Tutors', 'Practiques', 'Seguiments', 'Documents', 'Ofertes', 'Candidatures', 'Usuaris', 'Cicles',
    'Festius', 'Calendaris', 'CRM_Empreses', 'CRM_Fases', 'CRM_Pendents', 'CRM_Comunicacions', 'Identitat_centre'];
  var PREFIXOS = { Empreses: 'E', Interaccions: 'I', Alumnes: 'A', Tutors: 'T', Practiques: 'P', Seguiments: 'S', Documents: 'D', Ofertes: 'O', Candidatures: 'C', Usuaris: 'U',
    Festius: 'F', Calendaris: 'K', CRM_Empreses: 'CE', CRM_Fases: 'CF', CRM_Pendents: 'CP', CRM_Comunicacions: 'CM', Identitat_centre: 'IC' };
  var AMPLADES = { Empreses: 2, Alumnes: 3, Practiques: 3, Tutors: 2, Ofertes: 3, Usuaris: 3, Interaccions: 4, Seguiments: 4, Documents: 4, Candidatures: 4, Festius: 3, Calendaris: 3,
    CRM_Empreses: 4, CRM_Fases: 4, CRM_Pendents: 4, CRM_Comunicacions: 4 };
  var CODIS_CICLE = ['SMX', 'ASIX', 'DAM', 'DAMV', 'A3D', 'DAW'];
  // Dies del calendari escolar que no es treballa
  var TIPUS_FESTIU = ['Festiu', 'Vacances', 'Festiu no laboral'];
  // Hores per dia que es poden triar al calendari de l'acord
  var HORES_DIA = [4, 5, 8];
  // Hores totals per defecte segons la modalitat (es poden canviar a cada acord)
  var HORES_PER_DEFECTE = { 'Dual General': 515, 'Dual Intensiva': 1000 };
  // Camps del formulari de l'alumnat (form_alumnat) i de l'empresa (import_empresa): vénen de Llibre
  var campsFormulari = function () { return Llibre.FORM_CAMPS; };
  var campsEmpresa = function () { return Llibre.CAMPS_EMPRESA_IMPORT; };

  var ESTATS_CANDIDATURA = ['Presentada', 'En procés', 'Entrevista', 'Finalista', 'Seleccionat/da', 'Rebutjada'];
  var ESTATS_CANDIDATURA_TANCATS = ['Seleccionat/da', 'Rebutjada'];
  // Estats que l'empresa pot posar a les candidatures de les seves ofertes
  var ESTATS_CANDIDATURA_EMPRESA = ['En procés', 'Entrevista', 'Finalista', 'Seleccionat/da', 'Rebutjada'];
  // L'oferta que crea l'empresa queda «Pendent de validar» fins que l'admin la publica
  var ESTATS_OFERTA = ['Esborrany', 'Pendent de validar', 'Publicada', 'Tancada'];
  var ESTATS_OFERTA_EMPRESA = ['Esborrany', 'Pendent de validar'];
  var ROLS = ['admin', 'alumne', 'empresa', 'tutor_centre'];
  var esTutor = function (u) { return u && u.rol === 'tutor_centre'; };

  // Camps que cada perfil pot veure d'altres taules
  var CAMPS_EMPRESA_PUBLICS = ['id', 'nom', 'sector', 'poblacio', 'adreca', 'web', 'descripcio'];
  var CAMPS_ALUMNE_PER_EMPRESA = ['id', 'nom', 'cognoms', 'email', 'telefon', 'cicle', 'grup', 'curs', 'cv_url'];
  var CAMPS_ALUMNE_PER_TUTOR = CAMPS_ALUMNE_PER_EMPRESA.concat(['modalitat', 'tutor_centre_id', 'formulari_complet', 'mail_personal',
    'tipus_practiques', 'nivell_catala', 'nivell_castella', 'nivell_angles', 'altres_idiomes', 'desplacament', 'tasques', 'empresa_coneguda',
    'dossier', 'repeteix', 'abandona', 'digital', 'alumne_2n', 'info_alum', 'docs_dig', 'alta_sbid', 'ras1', 'ras2', 'nota', 'faltes',
    'projecte_empresa', 'projecte_nom', 'contactes_empresa']);
  ['set', 'oct', 'nov', 'des', 'gen', 'feb', 'mar', 'abr', 'mai', 'jun', 'jul'].forEach(function (m) { CAMPS_ALUMNE_PER_TUTOR.push('seg_' + m + '_a', 'seg_' + m + '_t'); });
  var CAMPS_SEGUIMENT_MENSUAL = CAMPS_ALUMNE_PER_TUTOR.filter(function (c) { return c.indexOf('seg_') === 0; });
  var CAMPS_TUTOR_PUBLICS = ['id', 'nom', 'tipus', 'email', 'telefon', 'empresa_id', 'departament'];
  var CAMPS_CANDIDATURA_PER_ALUMNE = ['id', 'oferta_id', 'alumne_id', 'data', 'estat', 'missatge', 'entrevista_data', 'entrevista_lloc', 'motiu_rebuig', 'data_actualitzacio'];

  function avuiIso() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function norm(e) { return String(e || '').trim().toLowerCase(); }
  function text(v) { return v === null || v === undefined ? '' : String(v); }
  function error(msg) { var e = new Error(msg); e.permis = true; return e; }
  function triar(fila, camps) {
    var o = {};
    camps.forEach(function (c) { if (fila[c] !== undefined) o[c] = fila[c]; });
    return o;
  }
  function perId(llista, id) {
    for (var i = 0; i < llista.length; i++) if (String(llista[i].id) === String(id)) return llista[i];
    return null;
  }
  function buit() {
    var o = {};
    TAULES.forEach(function (t) { o[t] = []; });
    return o;
  }
  function copia(o) { return JSON.parse(JSON.stringify(o)); }
  function slug(v) {
    return norm(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  }
  function clauCif(v) { return text(v).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function correuValid(e) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(text(e).trim()); }
  function esData(v) { return /^\d{4}-\d{2}-\d{2}$/.test(text(v)); }

  /** Dies del calendari d'un acord: «2027-03-01=5;2027-03-02=5» -> [{data, hores}] ordenats. */
  function diesCalendari(txt) {
    return text(txt).split(';').map(function (x) {
      var p = x.split('=');
      return { data: text(p[0]).trim(), hores: Number(p[1]) || 0 };
    }).filter(function (d) { return esData(d.data) && d.hores > 0; }).sort(function (a, b) { return a.data < b.data ? -1 : 1; });
  }
  /** Dies sense pràctiques propis d'un acord (vacances de l'empresa, festius locals...): «YYYY-MM-DD=Tipus;...». */
  function diesLliures(txt) {
    return text(txt).split(';').map(function (x) {
      var p = x.split('=');
      return { data: text(p[0]).trim(), tipus: text(p.slice(1).join('=')).trim() };
    }).filter(function (d) { return esData(d.data) && TIPUS_FESTIU.indexOf(d.tipus) !== -1; }).sort(function (a, b) { return a.data < b.data ? -1 : 1; });
  }
  function resumCalendari(txt) {
    var d = diesCalendari(txt);
    return { dies: d.length, hores: d.reduce(function (s, x) { return s + x.hores; }, 0), inici: d.length ? d[0].data : '', fi: d.length ? d[d.length - 1].data : '' };
  }

  function ciclesOferta(o) { return text(o.cicles).split(/[;,]/).map(function (c) { return c.trim().toUpperCase(); }).filter(Boolean); }
  function ofertaPerCicle(o, cicle) {
    var c = ciclesOferta(o);
    return !c.length || c.indexOf(String(cicle).toUpperCase()) !== -1;
  }

  function nouId(tot, taula) {
    var max = 0;
    var patro = new RegExp('^' + (PREFIXOS[taula] || 'X') + '(\\d+)$');
    (tot[taula] || []).forEach(function (f) {
      var m = patro.exec(String(f.id));
      if (m && Number(m[1]) > max) max = Number(m[1]);
    });
    var n = String(max + 1);
    while (n.length < (AMPLADES[taula] || 3)) n = '0' + n;
    return (PREFIXOS[taula] || 'X') + n;
  }

  /** Qui és aquest correu? Retorna { email, rol, ref_id, nom, pendent } */
  function resoldreUsuari(tot, email) {
    email = norm(email);
    var u = { email: email, rol: 'sense_registre', ref_id: '', nom: '' };
    if (!email) return u;
    var reg = (tot.Usuaris || []).filter(function (x) { return norm(x.email) === email; })[0];
    if (reg) {
      if (reg.estat === 'Bloquejat') { u.rol = 'bloquejat'; return u; }
      if (ROLS.indexOf(reg.rol) === -1) return u; // perfil que ja no existeix (p. ex. l'antic tutor_empresa)
      u.rol = reg.rol; u.ref_id = text(reg.ref_id); u.nom = text(reg.nom); u.usuari_id = reg.id;
      // Alumne/a que es va donar d'alta abans de sortir a la pestanya del cicle: s'enllaça pel correu
      if (u.rol === 'alumne' && !perId(tot.Alumnes || [], u.ref_id)) {
        var aa = (tot.Alumnes || []).filter(function (x) { return norm(x.email) === email; })[0];
        if (aa) u.ref_id = aa.id;
      }
      u.pendent = reg.estat === 'Pendent';
      return u;
    }
    var a = (tot.Alumnes || []).filter(function (x) { return norm(x.email) === email; })[0];
    if (a) { u.rol = 'alumne'; u.ref_id = a.id; u.nom = a.nom + ' ' + a.cognoms; return u; }
    var t = (tot.Tutors || []).filter(function (x) { return norm(x.email) === email; })[0];
    if (t && t.tipus === 'Centre') { u.rol = 'tutor_centre'; u.ref_id = t.id; u.nom = t.nom; return u; }
    return u;
  }

  /** Dades que pot veure cada perfil. */
  function vistaDades(tot, u) {
    if (u.rol === 'admin' && !u.pendent) return senseContrasenyes(tot);
    var v = buit();
    v.Cicles = tot.Cicles || [];
    var ids = function (llista, camp) { var s = {}; llista.forEach(function (f) { s[f[camp]] = true; }); return s; };

    v.Festius = tot.Festius || [];
    if (u.rol === 'alumne') {
      var jo = perId(tot.Alumnes, u.ref_id);
      if (!jo) return v;
      if (u.pendent) { v.Alumnes = [jo]; return v; } // fins que coordinació validi l'alta només veu les seves dades
      v.Alumnes = [jo];
      v.Candidatures = tot.Candidatures.filter(function (c) { return c.alumne_id === jo.id; })
        .map(function (c) { return triar(c, CAMPS_CANDIDATURA_PER_ALUMNE); });
      var lesMeves = ids(v.Candidatures, 'oferta_id');
      // Només veu les ofertes publicades per al seu cicle (i aquelles on ja s'ha inscrit)
      v.Ofertes = tot.Ofertes.filter(function (o) { return (o.estat === 'Publicada' && ofertaPerCicle(o, jo.cicle)) || lesMeves[o.id]; })
        .map(function (o) { var c = copia(o); delete c.notificada; return c; });
      v.Practiques = tot.Practiques.filter(function (p) { return p.alumne_id === jo.id; });
      var pIds = ids(v.Practiques, 'id');
      v.Documents = tot.Documents.filter(function (d) { return pIds[d.practica_id]; });
      v.Calendaris = (tot.Calendaris || []).filter(function (c) { return pIds[c.practica_id]; });
      var eIds = ids(v.Ofertes.concat(v.Practiques), 'empresa_id');
      v.Empreses = tot.Empreses.filter(function (e) { return eIds[e.id]; }).map(function (e) { return triar(e, CAMPS_EMPRESA_PUBLICS); });
      var tIds = {}; tIds[jo.tutor_centre_id] = true;
      v.Practiques.forEach(function (p) { tIds[p.tutor_centre_id] = true; tIds[p.tutor_empresa_id] = true; });
      v.Tutors = tot.Tutors.filter(function (t) { return tIds[t.id]; }).map(function (t) { return triar(t, CAMPS_TUTOR_PUBLICS); });
      return v;
    }

    if (u.rol === 'empresa') {
      var emp = perId(tot.Empreses, u.ref_id);
      if (!emp) return v;
      v.Empreses = [emp];
      if (u.pendent) return v; // fins que coordinació la validi només veu les seves dades
      v.Ofertes = tot.Ofertes.filter(function (o) { return o.empresa_id === emp.id; });
      var oIds = ids(v.Ofertes, 'id');
      v.Candidatures = tot.Candidatures.filter(function (c) { return oIds[c.oferta_id]; });
      v.Practiques = tot.Practiques.filter(function (p) { return p.empresa_id === emp.id; });
      var pIds2 = ids(v.Practiques, 'id');
      v.Documents = tot.Documents.filter(function (d) { return pIds2[d.practica_id]; });
      v.Calendaris = (tot.Calendaris || []).filter(function (c) { return pIds2[c.practica_id]; });
      var aIds = ids(v.Candidatures.concat(v.Practiques), 'alumne_id');
      v.Alumnes = tot.Alumnes.filter(function (a) { return aIds[a.id]; }).map(function (a) { return triar(a, CAMPS_ALUMNE_PER_EMPRESA); });
      var tc = ids(v.Practiques, 'tutor_centre_id');
      v.Tutors = tot.Tutors.filter(function (t) { return t.empresa_id === emp.id || tc[t.id]; }).map(function (t) { return triar(t, CAMPS_TUTOR_PUBLICS); });
      return v;
    }

    if (esTutor(u)) {
      var tutor = perId(tot.Tutors, u.ref_id);
      if (!tutor) return v;
      // Tutor/a de l'institut (pestanya Tutors): el seu alumnat i els acords on és tutor/a.
      var meus = {};
      tot.Alumnes.forEach(function (a) { if (a.tutor_centre_id === tutor.id) meus[a.id] = true; });
      v.Practiques = tot.Practiques.filter(function (p) { return p.tutor_empresa_id === tutor.id || p.tutor_centre_id === tutor.id || meus[p.alumne_id]; });
      v.Practiques.forEach(function (p) { meus[p.alumne_id] = true; });
      var pIds3 = ids(v.Practiques, 'id');
      v.Seguiments = tot.Seguiments.filter(function (s) { return pIds3[s.practica_id]; });
      v.Documents = tot.Documents.filter(function (d) { return pIds3[d.practica_id]; });
      v.Calendaris = (tot.Calendaris || []).filter(function (c) { return pIds3[c.practica_id]; });
      // Candidatures del seu alumnat i de les ofertes de la seva empresa (només lectura, sense notes internes)
      v.Candidatures = tot.Candidatures.filter(function (c) {
        var o = perId(tot.Ofertes, c.oferta_id);
        return meus[c.alumne_id] || (tutor.empresa_id && o && o.empresa_id === tutor.empresa_id);
      }).map(function (c) { return triar(c, CAMPS_CANDIDATURA_PER_ALUMNE); });
      var oIds2 = ids(v.Candidatures, 'oferta_id');
      v.Ofertes = tot.Ofertes.filter(function (o) { return oIds2[o.id] || (tutor.empresa_id && o.empresa_id === tutor.empresa_id); })
        .map(function (o) { var c = copia(o); delete c.notificada; return c; });
      var aIds2 = ids(v.Practiques.concat(v.Candidatures), 'alumne_id');
      v.Alumnes = tot.Alumnes.filter(function (a) { return aIds2[a.id] || meus[a.id]; })
        .map(function (a) { return triar(a, meus[a.id] ? CAMPS_ALUMNE_PER_TUTOR : CAMPS_ALUMNE_PER_EMPRESA); });
      var eIds2 = ids(v.Ofertes.concat(v.Practiques), 'empresa_id'); eIds2[tutor.empresa_id] = true;
      v.Empreses = tot.Empreses.filter(function (e) { return eIds2[e.id]; }).map(function (e) { return triar(e, CAMPS_EMPRESA_PUBLICS); });
      var tIds2 = ids(v.Practiques, 'tutor_centre_id'); tIds2[tutor.id] = true;
      v.Practiques.forEach(function (p) { tIds2[p.tutor_empresa_id] = true; });
      v.Tutors = tot.Tutors.filter(function (t) { return tIds2[t.id]; }).map(function (t) { return triar(t, CAMPS_TUTOR_PUBLICS); });
      return v;
    }
    return v;
  }

  function validarCandidatura(c) {
    if (c.estat === 'Rebutjada' && !text(c.motiu_rebuig).trim()) throw error('Indica el motiu del rebuig');
    if (c.estat === 'Entrevista' && !text(c.entrevista_data).trim()) throw error("Indica la data i l'hora de l'entrevista");
  }

  function validarOferta(o) {
    if (!text(o.titol).trim()) throw error("L'oferta necessita un títol");
    if (!o.empresa_id) throw error("Selecciona l'empresa de l'oferta");
    if (!ciclesOferta(o).length) throw error('Marca almenys un cicle');
    if (ESTATS_OFERTA.indexOf(o.estat) === -1) o.estat = 'Esborrany';
    if (o.estat === 'Publicada' && !o.data_publicacio) o.data_publicacio = avuiIso();
  }

  /** Cada acord (pràctica) ha de tenir un/a tutor/a de l'institut i un/a tutor/a de la mateixa empresa. */
  function validarPractica(tot, p, abans) {
    if (!p.alumne_id) throw error("Selecciona l'alumne/a");
    var al = perId(tot.Alumnes || [], p.alumne_id);
    if (!al) throw error('Alumne/a no trobat');
    // Sense alta a la plataforma (registre complet a form_alumnat) no hi pot haver acord nou.
    // Els acords que ja hi havia al full es poden continuar editant (seguiment, signatures...).
    if (al.formulari_complet !== 'Sí' && (!abans || abans.alumne_id !== p.alumne_id)) {
      throw error("Aquest alumne/a no s'ha donat d'alta a la plataforma (no té el registre complet a form_alumnat): no es pot fer l'acord");
    }
    if (!p.empresa_id) throw error("Selecciona l'empresa");
    var tc = perId(tot.Tutors || [], p.tutor_centre_id);
    if (!tc || tc.tipus !== 'Centre') throw error("Assigna un/a tutor/a de l'institut (pestanya Tutors)");
    var te = perId(tot.Tutors || [], p.tutor_empresa_id);
    if (!te || te.tipus !== 'Empresa') throw error("Assigna un/a tutor/a d'empresa (import_empresa)");
    if (te.empresa_id !== p.empresa_id) throw error("El tutor/a d'empresa ha de ser de l'empresa de l'acord");
    if (!text(p.data_inici) || !text(p.data_fi)) throw error("Indica la data d'inici i la data de fi");
    if (text(p.data_fi) < text(p.data_inici)) throw error("La data de fi no pot ser anterior a la data d'inici");
    // L'acord viu a la fila de l'alumne/a del cicle: només n'hi pot haver un per alumne/a
    if ((tot.Practiques || []).some(function (x) { return x.alumne_id === p.alumne_id && x.id !== p.id; })) {
      throw error("Aquest alumne/a ja té un acord: edita'l en lloc de crear-ne un altre");
    }
    if (!text(p.modalitat)) throw error("Indica l'estat de l'alumne/a");
  }

  /**
   * Comprova si l'usuari pot desar aquesta fila i retorna la fila definitiva
   * (fusionada amb l'existent i només amb els camps permesos).
   */
  function autoritzarDesar(tot, u, taula, fila) {
    if (TAULES.indexOf(taula) === -1 || taula === 'Cicles') throw error('Taula no vàlida');
    var existent = fila.id ? perId(tot[taula], fila.id) : null;
    if (fila.id && !existent && u.rol !== 'admin') throw error('No existeix el registre');
    var base = existent ? copia(existent) : {};
    fila = copia(fila);
    Object.keys(fila).forEach(function (k) { if (k.charAt(0) === '_') delete fila[k]; }); // camps interns (fila de l'Excel...)
    if (taula === 'Usuaris') { fila = copia(fila); delete fila.contrasenya; delete fila.te_contrasenya; } // la contrasenya només es canvia amb autoritzarContrasenya
    var aplicar = function (camps) { camps.forEach(function (c) { if (fila[c] !== undefined) base[c] = text(fila[c]); }); return base; };
    var algun = function (camps) { return camps.some(function (c) { return fila[c] !== undefined; }); };

    if (taula === 'Calendaris') {
      if (u.pendent) throw error('El teu compte està pendent de validació per part de coordinació');
      return desarCalendari(tot, u, existent, fila);
    }

    if (u.rol === 'admin' && !u.pendent) {
      if (CAMPS_CRM[taula]) return desarCrm(tot, u, taula, existent, fila);
      if (taula === 'Alumnes') {
        // Alta: es crea la fila a la pestanya del cicle i la resposta a form_alumnat
        if (!existent) throw error("L'alumnat ve donat a les pestanyes dels cicles: el portal no hi afegeix files");
        // De l'alumnat existent, el portal no modifica nom, correu, grup, RAs no superats, nota ni faltes:
        // només el formulari (form_alumnat), el seguiment mensual i l'alta a sBID
        var permesos = ['id', 'alta_sbid', 'cv_url', 'observacions'].concat(CAMPS_SEGUIMENT_MENSUAL, campsFormulari());
        Object.keys(fila).forEach(function (k) { if (permesos.indexOf(k) === -1) delete fila[k]; });
        if (algun(campsFormulari())) base._formulari = true;
      }
      if (taula === 'Empreses') {
        if (!existent) return novaEmpresa(tot, fila);
        delete fila.cif; // el CIF/NIF agrupa les files de l'empresa a import_empresa
        if (algun(campsEmpresa())) base._dadesEmpresa = true;
      }
      if (taula === 'Festius') {
        if (!esData(fila.data || base.data)) throw error('Indica la data');
        if (TIPUS_FESTIU.indexOf(fila.tipus || base.tipus) === -1) throw error('Tria el tipus de dia');
        var dataF = text(fila.data || base.data);
        if ((tot.Festius || []).some(function (x) { return text(x.data) === dataF && x.id !== base.id; })) throw error('Aquest dia ja és al calendari escolar');
      }
      Object.keys(fila).forEach(function (k) { base[k] = text(fila[k]); });
      if (taula === 'Candidatures') { validarCandidatura(base); base.data_actualitzacio = avuiIso(); }
      if (taula === 'Ofertes') validarOferta(base);
      if (taula === 'Practiques') validarPractica(tot, base, existent);
      return base;
    }
    if (u.pendent) throw error('El teu compte està pendent de validació per part de coordinació');

    if (u.rol === 'alumne') {
      var jo = perId(tot.Alumnes, u.ref_id);
      if (taula === 'Candidatures') {
        if (existent) throw error("L'estat de la candidatura el porta l'empresa");
        if (jo.formulari_complet !== 'Sí') throw error("Abans d'apuntar-te a una oferta has d'omplir el formulari de pràctiques de l'alumnat");
        var oferta = perId(tot.Ofertes, fila.oferta_id);
        if (!oferta || oferta.estat !== 'Publicada') throw error("L'oferta no està oberta");
        if (oferta.data_limit && oferta.data_limit < avuiIso()) throw error("El termini d'inscripció d'aquesta oferta ha acabat");
        if (!ofertaPerCicle(oferta, jo.cicle)) throw error('Aquesta oferta no és per al teu cicle');
        var repetida = tot.Candidatures.some(function (c) { return c.alumne_id === jo.id && c.oferta_id === oferta.id; });
        if (repetida) throw error('Ja estàs inscrit/a en aquesta oferta');
        return { oferta_id: oferta.id, alumne_id: jo.id, data: avuiIso(), estat: 'Presentada', missatge: text(fila.missatge), notes_empresa: '',
          entrevista_data: '', entrevista_lloc: '', motiu_rebuig: '', data_actualitzacio: avuiIso() };
      }
      if (taula === 'Alumnes' && existent && existent.id === jo.id) {
        // Pot modificar el seu formulari (form_alumnat) i el CV
        if (algun(campsFormulari())) base._formulari = true;
        return aplicar(['cv_url'].concat(campsFormulari()));
      }
      throw error('No tens permís per fer aquesta acció');
    }

    if (u.rol === 'empresa') {
      var emp = perId(tot.Empreses, u.ref_id);
      if (!emp) throw error("No s'ha trobat l'empresa");
      if (taula === 'Ofertes') {
        if (existent && existent.empresa_id !== emp.id) throw error("No és una oferta de la teva empresa");
        if (existent && ESTATS_OFERTA_EMPRESA.indexOf(existent.estat) === -1) {
          // Un cop validada per l'admin, l'empresa només la pot tancar
          if (fila.estat !== 'Tancada') throw error("Aquesta oferta ja està validada: només la pots tancar. Per canviar-la, parla amb coordinació.");
          aplicar(['estat']);
          return base;
        }
        aplicar(['titol', 'descripcio', 'requeriments', 'cicles', 'places', 'data_inici', 'data_fi', 'horari', 'presencialitat', 'ubicacio', 'estat', 'data_limit']);
        base.empresa_id = emp.id;
        if (ESTATS_OFERTA_EMPRESA.indexOf(base.estat) === -1) base.estat = 'Pendent de validar';
        validarOferta(base);
        return base;
      }
      if (taula === 'Empreses' && existent && existent.id === emp.id) {
        // Les seves dades d'import_empresa (el CIF/NIF no: és el que agrupa les seves files)
        aplicar(campsEmpresa().filter(function (c) { return c !== 'cif'; }));
        base._dadesEmpresa = true;
        return base;
      }
      if (taula === 'Candidatures' && existent) {
        var of = perId(tot.Ofertes, existent.oferta_id);
        if (!of || of.empresa_id !== emp.id) throw error("Aquesta candidatura no és d'una oferta teva");
        if (fila.estat && ESTATS_CANDIDATURA_EMPRESA.indexOf(fila.estat) === -1) throw error('Estat no permès');
        aplicar(['estat', 'notes_empresa', 'entrevista_data', 'entrevista_lloc', 'motiu_rebuig']);
        validarCandidatura(base);
        base.data_actualitzacio = avuiIso();
        return base;
      }
      if (taula === 'Tutors') {
        if (existent && existent.empresa_id !== emp.id) throw error('Aquest tutor/a no és de la teva empresa');
        aplicar(['nom', 'email', 'telefon', 'carrec']);
        base.tipus = 'Empresa'; base.empresa_id = emp.id;
        if (!text(base.nom).trim() || !text(base.email).trim()) throw error('Indica el nom i el correu (compte de Google) del tutor/a');
        return base;
      }
      throw error('No tens permís per fer aquesta acció');
    }

    if (esTutor(u)) {
      var esMeva = function (p) {
        if (!p) return false;
        var al = perId(tot.Alumnes, p.alumne_id);
        return p.tutor_empresa_id === u.ref_id || p.tutor_centre_id === u.ref_id || (al && al.tutor_centre_id === u.ref_id);
      };
      if (taula === 'Practiques' && existent && esMeva(existent)) {
        if (fila.hores_fetes !== undefined) {
          var h = Number(fila.hores_fetes);
          var max = Number(existent.hores_totals || 0);
          if (isNaN(h) || h < 0 || (max && h > max)) throw error('Les hores fetes han de ser entre 0 i ' + (max || 'el total'));
          base.hores_fetes = String(h);
        }
        // Control de les signatures dels REF 05 i REF 06
        Llibre.CAMPS_SIGNATURES.forEach(function (c) {
          if (fila[c] === undefined) return;
          if (text(fila[c]) && !esData(fila[c])) throw error('La signatura ha de ser una data');
          base[c] = text(fila[c]);
        });
        return base;
      }
      if (taula === 'Alumnes' && existent && (existent.tutor_centre_id === u.ref_id || tot.Practiques.some(function (p) { return p.alumne_id === existent.id && esMeva(p); }))) {
        if (fila.alta_sbid !== undefined) base.alta_sbid = fila.alta_sbid === 'Sí' ? 'Sí' : 'No';
        // Seguiment mensual de la pestanya del cicle (F fet, P pendent, A avisat)
        CAMPS_SEGUIMENT_MENSUAL.forEach(function (c) {
          if (fila[c] === undefined) return;
          var val = text(fila[c]).toUpperCase();
          if (['', 'F', 'P', 'A'].indexOf(val) === -1) throw error('Els valors del seguiment són F, P o A');
          base[c] = val;
        });
        return base;
      }
      if (taula === 'Seguiments' && !existent) {
        var p = perId(tot.Practiques, fila.practica_id);
        if (!esMeva(p)) throw error("No ets tutor/a d'aquesta pràctica");
        if (!text(fila.resum).trim()) throw error('Escriu un resum');
        var tu = perId(tot.Tutors, u.ref_id) || {};
        return { practica_id: p.id, data: text(fila.data) || avuiIso(), tipus: tu.tipus === 'Centre' ? 'Seguiment del tutor/a' : "Informe del tutor/a d'empresa", autor_id: u.ref_id,
          resum: text(fila.resum), incidencia: fila.incidencia === 'Sí' ? 'Sí' : 'No', incidencia_resolta: fila.incidencia === 'Sí' ? 'No' : '', propera_accio: text(fila.propera_accio) };
      }
      throw error('No tens permís per fer aquesta acció');
    }
    throw error('No tens permís per fer aquesta acció');
  }

  /** Empresa nova: una fila a import_empresa (amb el primer tutor/a). */
  function novaEmpresa(tot, dades) {
    var cif = clauCif(dades.cif);
    if (!cif) throw error("Indica el CIF/NIF de l'empresa");
    if (!text(dades.nom).trim()) throw error("Indica el nom de l'empresa");
    if ((tot.Empreses || []).some(function (e) { return clauCif(e.cif) === cif; })) throw error('Ja hi ha una empresa amb aquest CIF/NIF');
    var e = { id: 'E-' + cif.toLowerCase(), _dadesEmpresa: true };
    campsEmpresa().concat(Llibre.CAMPS_TUTOR_IMPORT).forEach(function (k) { if (dades[k] !== undefined) e[k] = text(dades[k]).trim(); });
    if (e.tutor_email) e.tutor_email = norm(e.tutor_email);
    ['etapa_crm', 'origen', 'sector', 'web'].forEach(function (k) { if (dades[k] !== undefined) e[k] = text(dades[k]); });
    return e;
  }

  /**
   * Calendari d'un acord. El preparen l'empresa i l'institut (admin o tutor/a de l'institut) i l'accepten tots dos;
   * un cop acceptat queda bloquejat. Qualsevol canvi treu les acceptacions.
   */
  function desarCalendari(tot, u, existent, fila) {
    var p = perId(tot.Practiques || [], fila.practica_id || (existent && existent.practica_id));
    if (!p) throw error("No s'ha trobat l'acord");
    var al = perId(tot.Alumnes || [], p.alumne_id);
    var esMeu = (u.rol === 'admin' && !u.pendent) || (u.rol === 'empresa' && p.empresa_id === u.ref_id)
      || (u.rol === 'tutor_centre' && (p.tutor_centre_id === u.ref_id || (al && al.tutor_centre_id === u.ref_id)));
    if (!esMeu) throw error("No pots modificar el calendari d'aquest acord");
    existent = existent || (tot.Calendaris || []).filter(function (c) { return c.practica_id === p.id; })[0] || null;
    // Un calendari acceptat es pot modificar (canvis durant les pràctiques): torna a quedar pendent de les dues acceptacions
    var part = u.rol === 'empresa' ? 'empresa' : 'institut';
    var c = existent ? copia(existent) : { id: 'K-' + p.id, practica_id: p.id, estat: 'Esborrany', acceptat_empresa: '', acceptat_institut: '' };
    var canviat = false;
    ['hores_totals', 'hores_dia', 'dies_setmana', 'dies', 'dies_lliures'].forEach(function (k) {
      if (fila[k] !== undefined && text(fila[k]) !== text(c[k])) { c[k] = text(fila[k]); canviat = true; }
    });
    if (!existent && !canviat) throw error('El calendari no té cap dia');
    diesCalendari(c.dies).forEach(function (d) { if (d.hores > 12) throw error('Un dia no pot tenir més de 12 hores'); });
    var lliures = {};
    diesLliures(c.dies_lliures).forEach(function (d) { lliures[d.data] = true; });
    if (diesCalendari(c.dies).some(function (d) { return lliures[d.data]; })) throw error('Un dia de vacances o festiu no pot tenir hores de pràctiques');
    var eraAcceptat = existent && existent.estat === 'Acceptat';
    if (text(c.hores_totals) && !(Number(c.hores_totals) > 0)) throw error('Les hores totals han de ser un número');
    if (canviat) {
      c.acceptat_empresa = ''; c.acceptat_institut = '';
      if (eraAcceptat) c.modificacions = String((Number(c.modificacions) || 0) + 1);
    }
    var r = resumCalendari(c.dies);
    c.data_inici = r.inici; c.data_fi = r.fi; c.hores_planificades = String(r.hores); c.total_dies = String(r.dies);
    if (fila.accepta === 'Sí') {
      if (!r.dies) throw error('El calendari no té cap dia');
      c['acceptat_' + part] = avuiIso();
    } else if (fila.accepta === 'No') c['acceptat_' + part] = '';
    c.estat = c.acceptat_empresa && c.acceptat_institut ? 'Acceptat' : (c.acceptat_empresa || c.acceptat_institut ? 'Proposat' : 'Esborrany');
    c.data_actualitzacio = avuiIso();
    return c;
  }

  /** Correu a l'alumne/a i a l'empresa quan es crea un acord. */
  function correuNouAcord(tot, p, urlPortal) {
    var al = perId(tot.Alumnes || [], p.alumne_id) || {};
    var emp = perId(tot.Empreses || [], p.empresa_id) || {};
    var te = perId(tot.Tutors || [], p.tutor_empresa_id) || {};
    var tc = perId(tot.Tutors || [], p.tutor_centre_id) || {};
    var destinataris = [al.email, emp.email, te.email].map(norm).filter(function (e, i, l) { return correuValid(e) && l.indexOf(e) === i; });
    var assumpte = 'Acord de pràctiques: ' + (al.nom || '') + ' a ' + (emp.nom || '');
    var cos = [
      'Hola,', '',
      "S'ha creat l'acord de pràctiques:", '',
      '  Alumne/a: ' + (al.nom || '—') + (al.cicle ? ' (' + al.cicle + ')' : ''),
      '  Empresa: ' + (emp.nom || '—'),
      "  Tutor/a de l'institut: " + (tc.nom || '—') + (tc.email ? ' · ' + tc.email : ''),
      "  Tutor/a d'empresa: " + (te.nom || '—') + (te.email ? ' · ' + te.email : ''),
      '  Modalitat: ' + (p.modalitat || '—'),
      '  Dates previstes: del ' + (p.data_inici || '—') + ' al ' + (p.data_fi || '—'), '',
      "El següent pas és preparar el calendari de l'acord entre l'empresa i l'institut" + (urlPortal ? ' des del portal: ' + urlPortal : ' des del portal.'), '',
      'Coordinació de pràctiques',
    ].join('\n');
    return { destinataris: destinataris, assumpte: assumpte, cos: cos };
  }

  /**
   * Un alumne/a es dona d'alta des del portal: omple el formulari i tria el cicle.
   * Es crea la seva fila al cicle, la resposta a form_alumnat i l'usuari (Pendent fins que coordinació el valida).
   */
  function registrarAlumne(tot, email, dades) {
    email = norm(email);
    if ((tot.Usuaris || []).some(function (x) { return norm(x.email) === email; })) throw error('Aquest correu ja està registrat al portal');
    // L'alumnat ve donat a les pestanyes dels cicles: el portal no hi crea files. Cal que el correu hi sigui.
    var a = (tot.Alumnes || []).filter(function (x) { return norm(x.email) === email; })[0];
    var falten = Llibre.FORM_OBLIGATORIS.filter(function (k) { return !text(dades[k]).trim(); });
    if (falten.length) throw error('Omple tots els camps obligatoris del formulari');
    // Es desa la resposta a form_alumnat (la fila del cicle no es toca)
    // Si no surt a cap pestanya de cicle: es desa només el formulari i coordinació en veu l'avís
    var fila = a ? { id: a.id, _formulari: true } : { email: email, _nomesFormulari: true };
    campsFormulari().forEach(function (k) { if (dades[k] !== undefined) fila[k] = text(dades[k]); });
    var nom = a ? a.nom : (text(dades.form_nom) + ' ' + text(dades.form_cognoms)).trim();
    return { alumne: fila, usuari: { id: nouId(tot, 'Usuaris'), email: email, rol: 'alumne', ref_id: a ? a.id : '', nom: nom, estat: 'Pendent', data_alta: avuiIso() } };
  }

  function autoritzarEsborrar(tot, u, taula, id) {
    var f = perId(tot[taula] || [], id);
    if (!f) throw error('No existeix el registre');
    if (taula === 'Alumnes') throw error("L'alumnat no s'esborra des del portal: es treu del full de coordinació");
    if (u.rol === 'admin' && !u.pendent) return CAMPS_CRM[taula] ? esborrarCrm(tot, taula, f) : true;
    if (u.rol === 'empresa' && !u.pendent) {
      if (taula === 'Ofertes' && f.empresa_id === u.ref_id) {
        if (tot.Candidatures.some(function (c) { return c.oferta_id === id; })) throw error("L'oferta ja té candidatures: tanca-la en lloc d'esborrar-la");
        return true;
      }
      if (taula === 'Tutors' && f.empresa_id === u.ref_id) {
        if (tot.Practiques.some(function (p) { return p.tutor_empresa_id === id; })) throw error('Aquest tutor/a té alumnat assignat');
        return true;
      }
    }
    throw error('No tens permís per esborrar això');
  }

  /** Alta d'una empresa des del portal. Retorna les files a crear. */
  /**
   * Una empresa demana accés al portal. L'empresa ha de ser a import_empresa (formulari d'empreses):
   * es busca pel CIF/NIF. Retorna l'usuari a crear (queda Pendent fins que coordinació el valida).
   */
  function registrarEmpresa(tot, email, dades) {
    email = norm(email);
    var u = resoldreUsuari(tot, email);
    if (u.rol !== 'sense_registre') throw error('Aquest compte ja està registrat');
    var clau = function (v) { return text(v).toUpperCase().replace(/[^A-Z0-9]/g, ''); };
    var cif = clau(dades.cif);
    if (!cif) throw error("Indica el CIF/NIF de l'empresa");
    var empresa = (tot.Empreses || []).filter(function (e) { return e._origen === 'institut' && clau(e.cif) === cif; })[0];
    var nova = null;
    if (!empresa) {
      // Empresa nova: es dona d'alta a import_empresa amb les dades del formulari del portal
      if (!text(dades.nom).trim()) throw error("Aquest CIF/NIF no és al portal: omple les dades de l'empresa per donar-la d'alta");
      nova = novaEmpresa(tot, Object.assign({}, dades, { etapa_crm: 'Interessada', origen: 'Alta des del portal' }));
      if (!nova.email) nova.email = email;
      empresa = nova;
    }
    if ((tot.Usuaris || []).some(function (x) { return x.rol === 'empresa' && x.ref_id === empresa.id && x.estat !== 'Bloquejat'; })) {
      throw error("Aquesta empresa ja té un compte al portal. Contacteu amb coordinació si necessiteu un altre accés.");
    }
    var nom = text(dades.contacte).trim();
    return { empresa: nova, usuari: { id: nouId(tot, 'Usuaris'), email: email, rol: 'empresa', ref_id: empresa.id, nom: empresa.nom + (nom ? ' (' + nom + ')' : ''), estat: 'Pendent', data_alta: avuiIso() } };
  }

  // ======================= CRM, comunicacions i identitat del centre (només admin) =======================
  // Tot es desa en pestanyes pròpies: res d'això no escriu a import_empresa, form_alumnat ni als cicles.
  var FASES = ['Lead', 'Primer contacte enviat', 'Contacte', 'Reunió', 'Proposta enviada', 'Proposta acceptada', 'Formalitzada', 'Tancada sense acord'];
  // Etapa antiga (Portal_Empreses) -> fase, per a les empreses que encara no tenen cap canvi de fase registrat
  var FASE_ETAPA = { 'Identificada': 'Lead', 'Contactada': 'Primer contacte enviat', 'Interessada': 'Contacte', 'Negociant conveni': 'Proposta enviada',
    'Col·laboradora': 'Formalitzada', 'Descartada': 'Tancada sense acord' };
  var PERFILS = ['Sistemes', 'Desenvolupament', 'A3D i DAMv'];
  var TIPUS_PENDENT = ['Seguiment', 'Reunió', 'Tasca'];
  var ESTATS_PENDENT = ['Obert', 'Pausat', 'Fet'];
  var CANALS = ['Correu', 'Trucada', 'Reunió', 'Visita', 'LinkedIn', 'Formulari', 'Altres'];
  var CAMPS_CRM = {
    CRM_Empreses: ['id', 'empresa_id', 'nom', 'cif', 'perfil', 'activitat', 'poblacio', 'web', 'contacte', 'carrec', 'email', 'telefon', 'places', 'origen',
      'responsable_id', 'notes', 'data_alta'],
    CRM_Fases: ['id', 'empresa_id', 'fase', 'fase_anterior', 'data', 'responsable_id', 'evidencia', 'canal', 'comunicacio_id', 'cita', 'participants', 'places',
      'confirmat_per', 'pendent_firmar', 'referencia', 'reprendre', 'registrat_per', 'registrat_el'],
    CRM_Pendents: ['id', 'empresa_id', 'tipus', 'titol', 'data', 'hora', 'participants', 'responsable_id', 'estat', 'comunicacio_id', 'notes', 'creat_per',
      'data_creacio', 'data_tancament'],
    CRM_Comunicacions: ['id', 'empresa_id', 'fil_id', 'sentit', 'plantilla', 'destinatari', 'assumpte', 'cos', 'estat', 'responsable_id', 'identitat_versio',
      'tipus_resposta', 'data_rebuda', 'revisat_per', 'revisat_data', 'enviat_per', 'enviat_data', 'creat_per', 'data_creacio', 'data_actualitzacio'],
    Identitat_centre: ['id', 'versio', 'estat', 'proposit', 'perfils', 'modalitats', 'to', 'signatura', 'limits', 'fonts', 'creat_per', 'data_creacio',
      'data_actualitzacio', 'aprovat_per', 'aprovat_data'],
  };
  var TAULES_LOT = Object.keys(CAMPS_CRM).concat(['Interaccions', 'Empreses']);

  /** Nom d'empresa comparable: sense accents, puntuació ni forma jurídica. */
  function clauNom(v) { return slug(v).replace(/-(s-?l-?u?|s-?a-?u?|s-?c-?p|s-?c-?c-?l)$/, '').replace(/-/g, ''); }
  function numId(f) { var m = /(\d+)$/.exec(text(f.id)); return m ? Number(m[1]) : 0; }
  /** Id de l'empresa i de les candidates que s'hi han vinculat (la seva activitat és la mateixa). */
  function idsEmpresa(tot, id) {
    return [String(id)].concat((tot.CRM_Empreses || []).filter(function (x) { return x.empresa_id && x.empresa_id === id; }).map(function (x) { return x.id; }));
  }
  function historialFases(tot, id) {
    var l = idsEmpresa(tot, id);
    return (tot.CRM_Fases || []).filter(function (f) { return l.indexOf(f.empresa_id) !== -1; }).sort(function (a, b) { return numId(a) - numId(b); });
  }
  function faseActual(tot, id) {
    var h = historialFases(tot, id);
    if (h.length) return h[h.length - 1].fase;
    var e = perId(tot.Empreses || [], id);
    return (e && FASE_ETAPA[e.etapa_crm]) || 'Lead';
  }

  function desarCrm(tot, u, taula, existent, fila) {
    if (fila.id && !existent) throw error('No existeix el registre');
    var b = {};
    CAMPS_CRM[taula].forEach(function (c) { b[c] = text(existent ? existent[c] : ''); });
    var posa = function (camps) { camps.forEach(function (c) { if (fila[c] !== undefined) b[c] = text(fila[c]).trim(); }); };
    var cal = function (c, msg) { if (!text(b[c]).trim()) throw error(msg); };
    var qui = text(u.nom) || u.email;
    var avui = avuiIso();
    var calEmpresa = function () { if (!perId(tot.Empreses || [], b.empresa_id) && !perId(tot.CRM_Empreses || [], b.empresa_id)) throw error("No s'ha trobat l'empresa"); };
    var calResponsable = function () { var t = perId(tot.Tutors || [], b.responsable_id); if (!t || t.tipus !== 'Centre') throw error('Assigna un responsable del centre'); };

    if (taula === 'CRM_Empreses') {
      posa(CAMPS_CRM.CRM_Empreses.filter(function (c) { return c !== 'id' && c !== 'data_alta'; }));
      if (!existent) b.data_alta = avui;
      if (b.empresa_id && !perId(tot.Empreses || [], b.empresa_id)) throw error("No s'ha trobat l'empresa a import_empresa");
      if (b.perfil.split(';').some(function (p) { return p && PERFILS.indexOf(p) === -1; })) throw error('Perfil no vàlid');
      b.email = norm(b.email);
      if (b.email && !correuValid(b.email)) throw error('El correu no és vàlid');
      if (b.web && !/^https?:\/\//i.test(b.web)) b.web = 'https://' + b.web;
      if (!b.empresa_id) {
        cal('nom', "Indica el nom de l'empresa");
        var cif = clauCif(b.cif), cn = clauNom(b.nom);
        var igual = (tot.Empreses || []).concat((tot.CRM_Empreses || []).filter(function (x) { return x.id !== b.id && !x.empresa_id; }))
          .filter(function (e) { return (cif && clauCif(e.cif) === cif) || (cn && clauNom(e.nom) === cn); })[0];
        // En desvincular o editar una candidata, la coincidència amb import_empresa es resol vinculant-la
        if (igual && !existent) throw error('Aquesta empresa ja és a la cartera: ' + igual.nom);
      }
      return b;
    }

    if (taula === 'CRM_Fases') {
      if (existent) throw error("L'historial de fases no es modifica: registra un canvi nou");
      posa(CAMPS_CRM.CRM_Fases.filter(function (c) { return ['id', 'fase_anterior', 'registrat_per', 'registrat_el'].indexOf(c) === -1; }));
      calEmpresa(); calResponsable();
      if (FASES.indexOf(b.fase) === -1) throw error('Tria una fase');
      b.data = b.data || avui;
      if (!esData(b.data)) throw error('La data no és vàlida');
      if (b.data > avui) throw error('La data del canvi de fase no pot ser futura');
      b.fase_anterior = faseActual(tot, b.empresa_id);
      if (b.fase_anterior === b.fase) throw error("L'empresa ja és a la fase «" + b.fase + '»');
      cal('evidencia', b.fase === 'Tancada sense acord' ? 'Indica el motiu' : "Indica l'evidència del canvi");
      if (b.fase === 'Reunió') cal('cita', 'Indica el dia i l\'hora de la reunió');
      if (b.fase === 'Proposta acceptada') cal('confirmat_per', "Indica qui ha confirmat l'acceptació");
      if (b.fase === 'Formalitzada') cal('referencia', "Indica la referència de l'acord");
      b.registrat_per = qui; b.registrat_el = avui;
      return b;
    }

    if (taula === 'CRM_Pendents') {
      posa(['tipus', 'titol', 'data', 'hora', 'participants', 'responsable_id', 'estat', 'notes']);
      if (!existent) { posa(['empresa_id', 'comunicacio_id']); b.creat_per = qui; b.data_creacio = avui; b.estat = b.estat || 'Obert'; }
      if (b.empresa_id) calEmpresa();
      cal('titol', 'Indica què cal fer');
      if (!esData(b.data)) throw error('Indica la data');
      if (TIPUS_PENDENT.indexOf(b.tipus) === -1) throw error('Tipus de pendent no vàlid');
      if (ESTATS_PENDENT.indexOf(b.estat) === -1) throw error('Estat de pendent no vàlid');
      if (b.estat === 'Obert') calResponsable();
      b.data_tancament = b.estat === 'Fet' ? (b.data_tancament || avui) : '';
      return b;
    }

    if (taula === 'CRM_Comunicacions') {
      b.data_actualitzacio = avui;
      if (!existent) {
        posa(['empresa_id', 'fil_id', 'sentit', 'responsable_id']);
        b.creat_per = qui; b.data_creacio = avui;
        if (b.sentit !== 'Rebuda') b.sentit = 'Sortida';
      }
      calEmpresa();
      if (b.fil_id) {
        var arrel = perId(tot.CRM_Comunicacions || [], b.fil_id);
        var real = function (id) { var v = perId(tot.CRM_Empreses || [], id); return (v && v.empresa_id) || id; };
        if (!arrel || real(arrel.empresa_id) !== real(b.empresa_id)) {
          throw error("El fil no és d'aquesta empresa");
        }
      }
      if (b.sentit === 'Rebuda') {
        posa(['assumpte', 'cos', 'tipus_resposta', 'data_rebuda', 'responsable_id']);
        cal('cos', 'Escriu un resum de la resposta');
        b.data_rebuda = b.data_rebuda || avui;
        if (!esData(b.data_rebuda) || b.data_rebuda > avui) throw error('La data de la resposta no és vàlida');
        if (['Humana', 'Automàtica'].indexOf(b.tipus_resposta) === -1) b.tipus_resposta = 'Humana';
        b.estat = (fila.estat || b.estat) === 'Atesa' ? 'Atesa' : 'Rebuda';
        return b;
      }
      if (b.estat === 'Enviat') throw error('Aquest enviament ja està registrat i no es pot canviar');
      var abans = b.estat;
      var canviat = ['destinatari', 'assumpte', 'cos'].some(function (c) { return fila[c] !== undefined && text(fila[c]).trim() !== text(b[c]).trim(); });
      posa(['plantilla', 'destinatari', 'assumpte', 'cos', 'responsable_id']);
      if (!existent) {
        // La versió de la identitat la posa el servidor: la que és vigent en crear l'esborrany
        var vig = identitatVigent(tot);
        b.identitat_versio = vig ? vig.versio : '';
      }
      if (canviat || !abans) { b.estat = 'Esborrany'; b.revisat_per = ''; b.revisat_data = ''; }
      if (fila.estat === 'Revisat' && b.estat !== 'Revisat') {
        if (!correuValid(b.destinatari)) throw error('Indica un correu de destinatari vàlid');
        cal('assumpte', "Falta l'assumpte"); cal('cos', 'Falta el text');
        var buits = (b.assumpte + '\n' + b.cos).match(/\[[^\]\n]+\]/);
        if (buits) throw error('Queda text per completar: ' + buits[0]);
        b.estat = 'Revisat'; b.revisat_per = qui; b.revisat_data = avui;
      } else if (fila.estat === 'Enviat') {
        if (canviat || b.estat !== 'Revisat') throw error("Abans de registrar l'enviament cal revisar el text");
        posa(['enviat_data']);
        b.enviat_data = b.enviat_data || avui;
        if (!esData(b.enviat_data) || b.enviat_data > avui) throw error("La data d'enviament no és vàlida");
        b.estat = 'Enviat'; b.enviat_per = qui;
      }
      return b;
    }

    // Identitat del centre: un sol esborrany i versions aprovades que ja no es toquen
    if (existent && existent.estat === 'Aprovada') throw error('Una versió aprovada no es modifica: crea un esborrany nou');
    if (!existent) {
      if ((tot.Identitat_centre || []).some(function (x) { return x.estat === 'Esborrany'; })) throw error('Ja hi ha un esborrany: edita\'l');
      b.creat_per = qui; b.data_creacio = avui; b.estat = 'Esborrany';
    }
    posa(['proposit', 'perfils', 'modalitats', 'to', 'signatura', 'limits', 'fonts']);
    b.data_actualitzacio = avui;
    if (fila.estat === 'Aprovada') {
      ['proposit', 'perfils', 'modalitats', 'to', 'signatura', 'limits'].forEach(function (c) { cal(c, 'Respon totes les preguntes abans d\'aprovar (només les fonts són opcionals)'); });
      var vigent = identitatVigent(tot);
      b.versio = String((vigent ? Number(vigent.versio) : 0) + 1);
      b.estat = 'Aprovada'; b.aprovat_per = qui; b.aprovat_data = avui;
    }
    return b;
  }

  function identitatVigent(tot) {
    return (tot.Identitat_centre || []).filter(function (x) { return x.estat === 'Aprovada'; })
      .sort(function (a, b) { return Number(b.versio) - Number(a.versio); })[0] || null;
  }

  function esborrarCrm(tot, taula, f) {
    if (taula === 'CRM_Fases') {
      var h = historialFases(tot, f.empresa_id);
      // Es mira des de l'empresa vinculada, si n'hi ha
      var vinc = perId(tot.CRM_Empreses || [], f.empresa_id);
      if (vinc && vinc.empresa_id) h = historialFases(tot, vinc.empresa_id);
      if (h[h.length - 1].id !== f.id) throw error("Només es pot desfer l'últim canvi de fase");
    }
    if (taula === 'CRM_Comunicacions' && f.estat === 'Enviat') throw error("Un enviament registrat no s'esborra");
    if (taula === 'CRM_Comunicacions' && (tot.CRM_Comunicacions || []).some(function (c) { return c.fil_id === f.id; })) throw error('Aquest missatge té respostes al fil');
    if (taula === 'Identitat_centre' && f.estat === 'Aprovada') throw error("Una versió aprovada no s'esborra");
    if (taula === 'CRM_Empreses') {
      if (f.empresa_id) throw error("Aquesta fitxa està vinculada a una empresa: desvincula-la abans");
      if (['CRM_Fases', 'CRM_Pendents', 'CRM_Comunicacions', 'Interaccions'].some(function (t) { return (tot[t] || []).some(function (x) { return x.empresa_id === f.id; }); })) {
        throw error("Aquesta empresa té activitat: tanca-la sense acord en lloc d'esborrar-la");
      }
    }
    return true;
  }

  /** Diversos desaments del CRM alhora: o es desen tots o cap. Retorna { ops, ids } sense tocar `llibre`. */
  function desarLot(llibre, tot, u, files) {
    if (!files || !files.length || files.length > 100) throw error('No hi ha res per desar');
    var l = copia(llibre), ops = [], ids = [];
    files.forEach(function (x) {
      if (TAULES_LOT.indexOf(x.taula) === -1) throw error('Taula no vàlida');
      var fila = x.fila || {};
      if (x.taula === 'Empreses') { // d'una empresa, el CRM només pot canviar la data del proper contacte (Portal_Empreses)
        if (!perId(tot.Empreses || [], fila.id)) throw error("No s'ha trobat l'empresa");
        fila = triar(fila, ['id', 'proper_contacte']);
      }
      var f = autoritzarDesar(tot, u, x.taula, fila);
      if (!f.id) f.id = nouId(tot, x.taula);
      var o = Llibre.operacionsDesar(l, tot, x.taula, f);
      Llibre.aplicar(l, o);
      tot = Llibre.llegir(l);
      ops = ops.concat(o); ids.push(f.id);
    });
    return { ops: ops, ids: ids };
  }

  // ---------- Contrasenyes ----------
  // Es desen a la columna «contrasenya» de la pestanya Usuaris com a «s1$sal$sha256(sal + contrasenya)».
  // Mai s'envien al navegador: vistaDades les treu i només s'indica si l'usuari en té (te_contrasenya).
  var LONGITUD_MIN_CONTRASENYA = 8;

  function senseContrasenyes(tot) {
    var v = {};
    Object.keys(tot).forEach(function (t) { v[t] = tot[t]; });
    v.Usuaris = (tot.Usuaris || []).map(function (x) {
      var c = copia(x);
      c.te_contrasenya = x.contrasenya ? 'Sí' : 'No';
      delete c.contrasenya;
      return c;
    });
    return v;
  }

  /** Registre d'Usuaris per entrar amb correu i contrasenya (o null). */
  function usuariAmbContrasenya(tot, email) {
    email = norm(email);
    var reg = (tot.Usuaris || []).filter(function (x) { return norm(x.email) === email; })[0];
    if (!reg || !text(reg.contrasenya)) return null;
    var parts = text(reg.contrasenya).split('$');
    if (parts.length !== 3 || parts[0] !== 's1') return null;
    return { registre: reg, sal: parts[1], hash: parts[2] };
  }

  /** Text a resumir (SHA-256) per obtenir el hash d'una contrasenya. */
  function textHash(sal, contrasenya) { return sal + ':' + text(contrasenya); }
  function formatContrasenya(sal, hashHex) { return 's1$' + sal + '$' + hashHex; }

  /** Qui pot canviar la contrasenya d'un registre d'Usuaris: admin (qualsevol) o el mateix usuari. */
  function autoritzarContrasenya(tot, u, usuariId, nova) {
    var reg = perId(tot.Usuaris, usuariId);
    if (!reg) throw error("Aquest compte no és a la pestanya Usuaris");
    var esAdmin = u.rol === 'admin' && !u.pendent;
    if (!esAdmin && u.usuari_id !== reg.id) throw error('Només pots canviar la teva contrasenya');
    if (text(nova).length < LONGITUD_MIN_CONTRASENYA) throw error('La contrasenya ha de tenir com a mínim ' + LONGITUD_MIN_CONTRASENYA + ' caràcters');
    return copia(reg);
  }

  /** Aquest desament publica l'oferta per primer cop? (per avisar l'alumnat per correu) */
  function publicaOferta(oferta) {
    return oferta.estat === 'Publicada' && !oferta.notificada;
  }

  /** Correu d'avís de nova oferta per a l'alumnat dels cicles de l'oferta. */
  function correuNovaOferta(tot, oferta, urlPortal) {
    var empresa = perId(tot.Empreses, oferta.empresa_id) || {};
    var cicles = ciclesOferta(oferta);
    var destinataris = tot.Alumnes.filter(function (a) {
      if (!a.email || !ofertaPerCicle(oferta, a.cicle)) return false;
      // No cal avisar qui ja té la pràctica assignada o acabada
      return !tot.Practiques.some(function (p) { return p.alumne_id === a.id && ['En curs', "Pendent d'inici", 'Finalitzada'].indexOf(p.estat) !== -1; });
    }).map(function (a) { return a.email; });
    var assumpte = 'Nova oferta de pràctiques: ' + oferta.titol + ' (' + (empresa.nom || '') + ')';
    var linies = [
      'Hola,', '',
      "S'ha publicat una nova oferta de pràctiques per a " + (cicles.length ? cicles.join(', ') : 'tots els cicles') + ':', '',
      '  ' + oferta.titol,
      '  Empresa: ' + (empresa.nom || '—') + (empresa.poblacio ? ' (' + empresa.poblacio + ')' : ''),
      oferta.data_inici ? '  Dates: del ' + oferta.data_inici + ' al ' + (oferta.data_fi || '—') : '',
      oferta.horari ? '  Horari: ' + oferta.horari + (oferta.presencialitat ? ' · ' + oferta.presencialitat : '') : '',
      oferta.data_limit ? '  Inscripció fins al: ' + oferta.data_limit : '', '',
      text(oferta.descripcio), '',
      text(oferta.requeriments) ? 'Requeriments: ' + text(oferta.requeriments) : '', '',
      "Pots veure l'oferta i inscriure-t'hi des del portal de pràctiques" + (urlPortal ? ': ' + urlPortal : '.'), '',
      'Coordinació de pràctiques',
    ].filter(function (l) { return l !== null; });
    var net = [];
    linies.forEach(function (l) { if (l !== '' || net[net.length - 1] !== '') net.push(l); });
    return { destinataris: destinataris, assumpte: assumpte, cos: net.join('\n') };
  }

  return {
    FASES: FASES, PERFILS: PERFILS, CANALS: CANALS, TIPUS_PENDENT: TIPUS_PENDENT, idsEmpresa: idsEmpresa, historialFases: historialFases, faseActual: faseActual,
    identitatVigent: identitatVigent, clauNom: clauNom, clauCif: clauCif, desarLot: desarLot,
    TAULES: TAULES, ROLS: ROLS, ESTATS_CANDIDATURA: ESTATS_CANDIDATURA, ESTATS_CANDIDATURA_TANCATS: ESTATS_CANDIDATURA_TANCATS,
    ESTATS_CANDIDATURA_EMPRESA: ESTATS_CANDIDATURA_EMPRESA, ESTATS_OFERTA_EMPRESA: ESTATS_OFERTA_EMPRESA,
    TIPUS_FESTIU: TIPUS_FESTIU, HORES_DIA: HORES_DIA, HORES_PER_DEFECTE: HORES_PER_DEFECTE, CODIS_CICLE: CODIS_CICLE,
    diesCalendari: diesCalendari, diesLliures: diesLliures, resumCalendari: resumCalendari, correuNouAcord: correuNouAcord, registrarAlumne: registrarAlumne,
    ESTATS_OFERTA: ESTATS_OFERTA, nouId: nouId, resoldreUsuari: resoldreUsuari, vistaDades: vistaDades,
    autoritzarDesar: autoritzarDesar, autoritzarEsborrar: autoritzarEsborrar, registrarEmpresa: registrarEmpresa,
    usuariAmbContrasenya: usuariAmbContrasenya, textHash: textHash, formatContrasenya: formatContrasenya,
    autoritzarContrasenya: autoritzarContrasenya, LONGITUD_MIN_CONTRASENYA: LONGITUD_MIN_CONTRASENYA,
    ciclesOferta: ciclesOferta, ofertaPerCicle: ofertaPerCicle, publicaOferta: publicaOferta, correuNovaOferta: correuNovaOferta, avuiIso: avuiIso,
  };
})();
