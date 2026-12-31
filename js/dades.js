/*
 * Capa de dades i sessió.
 *
 * Dos modes amb la mateixa interfície:
 *  - "demo": sense servidor. Les dades surten de l'xlsx de mostra (o de js/dades-demo.js si el
 *    portal s'obre sense servidor web). S'entra amb un usuari de prova de cada perfil i els canvis
 *    es desen en aquest navegador. Aplica les mateixes regles de permisos que el servidor.
 *  - "api": CONFIG.API_URL apunta a l'aplicació web d'Apps Script, que llegeix i escriu el Full
 *    de càlcul de Google, comprova l'inici de sessió amb Google i filtra les dades segons el perfil.
 */
const D = (() => {
  const CFG = window.CONFIG || {};
  const mode = CFG.API_URL ? 'api' : 'demo';
  const CLAU_DADES = 'gestitb-demo-llibre-v9'; // v9: calendaris modificables i dies lliures propis
  try { ['gestitb-demo-dades-v1', 'gestitb-demo-dades-v2'].forEach((k) => localStorage.removeItem(k)); } catch (e) { /* res */ }
  const CLAU_SESSIO = mode === 'demo' ? 'gestitb-demo-sessio' : 'gestitb-token';

  let llibre = null; // (només demo) el full de càlcul: { pestanya: [[cel·les]] }
  let tot = null; // (només demo) totes les taules del portal, llegides del llibre amb Llibre.llegir
  let vista = {}; // taules que aquest usuari pot veure
  let idx = {};
  let usuari = null;
  let origen = '';
  let darrerAvis = null; // correu de nova oferta enviat (api) o simulat (demo) en el darrer desament
  let crmDisponible = mode === 'demo'; // l'Apps Script publicat ja coneix les pestanyes del CRM?
  let darrerAcord = null; // correu de nou acord enviat (api) o simulat (demo) en el darrer desament

  // ---------- Utilitats internes ----------
  const aText = (v) => {
    if (v == null) return '';
    if (v instanceof Date) return U.iso(v);
    return String(v);
  };
  const netejar = (dades) => {
    const o = {};
    Regles.TAULES.forEach((t) => {
      o[t] = (dades[t] || []).map((f) => {
        const r = {};
        Object.keys(f).forEach((k) => { if (k && !k.startsWith('__')) r[k] = aText(f[k]); });
        return r;
      }).filter((f) => Object.values(f).some((v) => v !== ''));
    });
    return o;
  };
  const indexar = (dades) => {
    vista = dades;
    idx = {};
    Regles.TAULES.forEach((t) => {
      vista[t] = vista[t] || [];
      idx[t] = new Map(vista[t].map((f) => [f.id || f.codi, f]));
    });
  };

  // ---------- Lectura i escriptura d'xlsx (SheetJS) ----------
  const pad = (n) => String(n).padStart(2, '0');
  const dataText = (d) => (d.getHours() || d.getMinutes()
    ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
    : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
  /** xlsx -> { pestanya: [[cel·les]] } amb les dates com a text */
  function llegirLlibre(buffer) {
    if (typeof XLSX === 'undefined') throw new Error("No s'ha carregat el lector d'xlsx");
    const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
    const l = {};
    wb.SheetNames.forEach((n) => {
      l[n] = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', raw: true, blankrows: true })
        .map((fila) => fila.map((v) => (v instanceof Date ? dataText(v) : v)));
    });
    if (!Object.keys(Llibre.FULLS_CICLE).some((c) => l[Llibre.FULLS_CICLE[c]]) && !l.import_empresa) {
      throw new Error("El fitxer no té les pestanyes del full de coordinació (import_empresa, form_alumnat, Tutors, SMX, DAM…)");
    }
    return l;
  }

  function exportarXlsx() {
    const wb = XLSX.utils.book_new();
    if (mode === 'demo') {
      Object.keys(llibre).forEach((n) => {
        const aoa = llibre[n].map((fila) => fila.map((v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00`) : v)));
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa.length ? aoa : [['']], { cellDates: true }), n.slice(0, 31));
      });
    } else {
      Regles.TAULES.forEach((t) => {
        const files = (vista[t] || []).map((f) => { const o = {}; Object.keys(f).forEach((k) => { if (k[0] !== '_') o[k] = f[k]; }); return o; });
        XLSX.utils.book_append_sheet(wb, files.length ? XLSX.utils.json_to_sheet(files) : XLSX.utils.aoa_to_sheet([['id']]), t);
      });
    }
    XLSX.writeFile(wb, `GestITB_Practiques-${U.iso(U.hoy())}.xlsx`);
  }

  // ---------- Mode demo ----------
  async function carregarDemo() {
    const desat = localStorage.getItem(CLAU_DADES);
    if (desat) {
      const g = JSON.parse(desat);
      llibre = g.llibre; origen = g.origen || 'Dades desades en aquest navegador';
    } else {
      try {
        const r = await fetch(CFG.XLSX_DEMO, { cache: 'no-store' });
        if (!r.ok) throw new Error(r.status);
        llibre = llegirLlibre(await r.arrayBuffer());
        origen = `Fitxer ${CFG.XLSX_DEMO.split('/').pop()}`;
      } catch (e) {
        // Obert amb file:// o sense l'xlsx: fa servir la còpia incrustada
        llibre = JSON.parse(JSON.stringify(window.LLIBRE_DEMO || {}));
        origen = 'Dades de mostra incrustades';
      }
    }
    tot = Llibre.llegir(llibre);
  }
  const persistir = () => {
    origen = `${origen.replace(/ \(amb canvis\)$/, '')} (amb canvis)`;
    try { localStorage.setItem(CLAU_DADES, JSON.stringify({ origen, llibre })); } catch (e) { /* sense espai */ }
  };
  /** Demo: aplica unes operacions al llibre i torna a llegir les taules. */
  const aplicarOps = (ops) => { Llibre.aplicar(llibre, ops); tot = Llibre.llegir(llibre); persistir(); };
  const recalcular = () => indexar(Regles.vistaDades(tot, usuari));

  // ---------- Mode API (Apps Script) ----------
  async function api(accio, carrega = {}) {
    const token = sessionStorage.getItem(CLAU_SESSIO);
    const r = await fetch(CFG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // evita la petició prèvia CORS
      body: JSON.stringify({ ...carrega, accio, token }),
    });
    const j = await r.json();
    if (j.error) {
      const err = new Error(j.error);
      if (j.sessioCaducada) { sessionStorage.removeItem(CLAU_SESSIO); err.sessioCaducada = true; }
      throw err;
    }
    return j;
  }

  // ---------- Interfície pública ----------
  /** Recupera la sessió desada (si n'hi ha) i carrega les dades. Retorna l'usuari o null. */
  async function iniciar() {
    if (mode === 'demo') {
      await carregarDemo();
      const email = localStorage.getItem(CLAU_SESSIO);
      if (!email) return null;
      usuari = Regles.resoldreUsuari(tot, email);
      if (usuari.rol === 'sense_registre' || usuari.rol === 'bloquejat') { usuari = null; return null; }
      recalcular();
      return usuari;
    }
    if (!sessionStorage.getItem(CLAU_SESSIO)) return null;
    try { return await recarregar(); } catch (e) { return null; }
  }

  async function recarregar() {
    if (mode === 'demo') { recalcular(); return usuari; }
    const r = await api('sessio');
    usuari = r.usuari; origen = 'Full de càlcul de Google';
    crmDisponible = !!(r.dades && r.dades.CRM_Fases);
    indexar(netejar(r.dades || {}));
    return usuari;
  }

  /** Demo: entra amb el correu d'un usuari de prova. API: rep un token (ID token de Google o de sessió). */
  async function entrar(credencial) {
    if (mode === 'demo') {
      localStorage.setItem(CLAU_SESSIO, credencial);
      usuari = Regles.resoldreUsuari(tot, credencial);
      recalcular();
      return usuari;
    }
    sessionStorage.setItem(CLAU_SESSIO, credencial);
    return recarregar();
  }

  // ---------- Contrasenyes ----------
  async function sha256Hex(txt) {
    if (!(window.crypto && crypto.subtle)) throw new Error('Aquest navegador no permet comprovar contrasenyes (cal obrir el portal amb https)');
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  async function hashContrasenya(nova) {
    const sal = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
    return Regles.formatContrasenya(sal, await sha256Hex(Regles.textHash(sal, nova)));
  }
  const ERROR_CREDENCIALS = 'Usuari o contrasenya incorrectes';

  /** Entra amb correu i contrasenya (pestanya Usuaris). */
  async function entrarAmbContrasenya(email, contrasenya) {
    email = String(email || '').trim().toLowerCase();
    if (!email || !contrasenya) throw new Error("Escriu l'usuari i la contrasenya");
    if (mode === 'demo') {
      const c = Regles.usuariAmbContrasenya(tot, email);
      if (!c || await sha256Hex(Regles.textHash(c.sal, contrasenya)) !== c.hash) throw new Error(ERROR_CREDENCIALS);
      const u = await entrar(email);
      if (u.rol === 'bloquejat') { sortir(); throw new Error('El teu compte està bloquejat. Contacta amb coordinació.'); }
      return u;
    }
    const r = await api('entrar', { email, contrasenya });
    return entrar(r.token);
  }

  /** Canvia (o assigna, si ets admin) la contrasenya d'un registre d'Usuaris. */
  async function canviarContrasenya(usuariId, nova) {
    if (mode === 'demo') {
      const reg = Regles.autoritzarContrasenya(tot, usuari, usuariId, nova);
      reg.contrasenya = await hashContrasenya(nova);
      aplicarOps(Llibre.operacionsDesar(llibre, tot, 'Usuaris', reg));
      recalcular();
      return;
    }
    await api('canviarContrasenya', { id: usuariId, contrasenya: nova });
    await recarregar();
  }

  function sortir() {
    (mode === 'demo' ? localStorage : sessionStorage).removeItem(CLAU_SESSIO);
    usuari = null; indexar({});
    if (mode === 'api' && window.google && google.accounts) google.accounts.id.disableAutoSelect();
  }

  async function desar(taula, fila) {
    let desada;
    darrerAvis = null; darrerAcord = null;
    const acordNou = taula === 'Practiques' && !(tot || vista).Practiques.some((p) => (fila.id && p.id === fila.id) || p.alumne_id === fila.alumne_id);
    if (mode === 'demo') {
      desada = Regles.autoritzarDesar(tot, usuari, taula, { ...fila });
      if (acordNou) darrerAcord = Regles.correuNouAcord(tot, desada, location.href.split('#')[0]);
      if (!desada.id) desada.id = Regles.nouId(tot, taula);
      if (taula === 'Ofertes' && Regles.publicaOferta(desada)) {
        // A la demo no s'envia res: es mostra el correu que s'enviaria
        darrerAvis = Regles.correuNovaOferta(tot, desada, location.href.split('#')[0]);
        desada.notificada = Regles.avuiIso();
      }
      aplicarOps(Llibre.operacionsDesar(llibre, tot, taula, desada));
      recalcular();
    } else {
      const r = await api('desar', { taula, fila });
      desada = r.fila;
      darrerAvis = r.avisats ? { enviat: true, total: r.avisats } : null;
      darrerAcord = r.acordAvisats !== undefined ? { enviat: true, total: r.acordAvisats } : null;
      await recarregar();
    }
    return perId(taula, desada.id) || desada;
  }

  const AVIS_SERVIDOR = "Falta actualitzar l'Apps Script del full de càlcul: fins llavors, aquí es pot consultar però no desar.";
  /** Desa diversos registres del CRM alhora ([{taula, fila}]): o tots o cap. Retorna els ids. */
  async function desarLot(files) {
    if (!crmDisponible) throw new Error(AVIS_SERVIDOR);
    if (mode === 'demo') {
      const r = Regles.desarLot(llibre, tot, usuari, files);
      aplicarOps(r.ops);
      recalcular();
      return r.ids;
    }
    const r = await api('desarLot', { files });
    await recarregar();
    return r.ids;
  }

  async function esborrar(taula, id) {
    if (mode === 'demo') {
      Regles.autoritzarEsborrar(tot, usuari, taula, id);
      aplicarOps(Llibre.operacionsEsborrar(llibre, tot, taula, id));
      recalcular();
    } else {
      await api('esborrar', { taula, id });
      await recarregar();
    }
  }

  /** Alta d'empresa des del portal (queda pendent de validació). */
  async function registrarEmpresa(dades, email, contrasenya) {
    if (contrasenya !== undefined && String(contrasenya).length < Regles.LONGITUD_MIN_CONTRASENYA) {
      throw new Error(`La contrasenya ha de tenir com a mínim ${Regles.LONGITUD_MIN_CONTRASENYA} caràcters`);
    }
    if (mode === 'demo') {
      email = String(email || '').trim().toLowerCase();
      const r = Regles.registrarEmpresa(tot, email, dades);
      if (contrasenya) r.usuari.contrasenya = await hashContrasenya(contrasenya);
      if (r.empresa) aplicarOps(Llibre.operacionsDesar(llibre, tot, 'Empreses', r.empresa));
      aplicarOps(Llibre.operacionsDesar(llibre, tot, 'Usuaris', r.usuari));
      return entrar(email);
    }
    if (contrasenya) { // alta amb usuari i contrasenya (sense compte de Google)
      await api('registrarEmpresa', { dades, email, contrasenya });
      return entrarAmbContrasenya(email, contrasenya);
    }
    await api('registrarEmpresa', { dades });
    return recarregar();
  }

  /** Alta d'alumne/a des del portal: formulari + fila al cicle + usuari (queda pendent de validació). */
  async function registrarAlumne(dades, email, contrasenya) {
    if (String(contrasenya || '').length < Regles.LONGITUD_MIN_CONTRASENYA) {
      throw new Error(`La contrasenya ha de tenir com a mínim ${Regles.LONGITUD_MIN_CONTRASENYA} caràcters`);
    }
    email = String(email || '').trim().toLowerCase();
    if (mode === 'demo') {
      const r = Regles.registrarAlumne(tot, email, dades);
      r.usuari.contrasenya = await hashContrasenya(contrasenya);
      aplicarOps(Llibre.operacionsDesar(llibre, tot, 'Alumnes', r.alumne));
      aplicarOps(Llibre.operacionsDesar(llibre, tot, 'Usuaris', r.usuari));
      return entrar(email);
    }
    await api('registrarAlumne', { dades, email, contrasenya });
    return entrarAmbContrasenya(email, contrasenya);
  }

  async function importarXlsx(fitxer) {
    if (mode !== 'demo') throw new Error('Amb el full de Google connectat, edita les dades directament a Drive');
    const nou = llegirLlibre(await fitxer.arrayBuffer());
    // Si el fitxer encara no té les pestanyes del portal, es conserven les actuals (usuaris, ofertes…)
    Llibre.NATIVES.concat(Object.values(Llibre.EXTRES)).forEach((n) => { if (!nou[n] && llibre && llibre[n]) nou[n] = llibre[n]; });
    llibre = nou;
    tot = Llibre.llegir(llibre);
    origen = `Fitxer ${fitxer.name}`;
    localStorage.setItem(CLAU_DADES, JSON.stringify({ origen, llibre }));
    if (usuari) { usuari = Regles.resoldreUsuari(tot, usuari.email); recalcular(); }
  }

  async function restablirDemo() {
    localStorage.removeItem(CLAU_DADES);
    await carregarDemo();
    if (usuari) { usuari = Regles.resoldreUsuari(tot, usuari.email); recalcular(); }
  }

  const usuarisDemo = () => (mode === 'demo' && tot ? tot.Usuaris.filter((u) => u.estat === 'Actiu') : []);

  // ---------- Consultes i dades derivades ----------
  const taula = (n) => vista[n] || [];
  const perId = (n, id) => (idx[n] && idx[n].get(id)) || null;

  const nomAlumne = (a) => (a ? `${a.nom} ${a.cognoms}`.trim() : '—');
  const nomAlumneId = (id) => nomAlumne(perId('Alumnes', id));
  const nomTutor = (id) => (perId('Tutors', id) || {}).nom || '—';
  const nomEmpresa = (id) => (perId('Empreses', id) || {}).nom || '—';

  const practiquesAlumne = (id) => taula('Practiques').filter((p) => p.alumne_id === id);
  const practiquesEmpresa = (id) => taula('Practiques').filter((p) => p.empresa_id === id);

  const ORDRE_PRACTICA = { 'En curs': 0, "Pendent d'inici": 1, 'Finalitzada': 2, 'Cancel·lada': 3 };
  /** La pràctica que defineix la situació actual de l'alumne (la vigent o la més recent). */
  const practicaActual = (alumneId) => U.ordenar(practiquesAlumne(alumneId),
    (p) => `${ORDRE_PRACTICA[p.estat] ?? 9}-${String(9e12 - (U.fecha(p.data_inici) || 0) / 1000).padStart(14, '0')}`)[0] || null;

  const ESTATS_ALUMNE = ['Sense empresa', 'En procés de selecció', "Pendent d'inici", 'En pràctiques', 'Finalitzades'];
  function estatAlumne(alumneId) {
    const p = practicaActual(alumneId);
    if (p && p.estat === 'En curs') return 'En pràctiques';
    if (p && p.estat === 'Finalitzada') return 'Finalitzades';
    if (p && p.estat === "Pendent d'inici") return "Pendent d'inici";
    const actives = taula('Candidatures').some((c) => c.alumne_id === alumneId && !Regles.ESTATS_CANDIDATURA_TANCATS.includes(c.estat));
    return actives ? 'En procés de selecció' : 'Sense empresa';
  }

  const CICLES = ['SMX', 'ASIX', 'DAM', 'DAMV', 'A3D', 'DAW'];
  const cicles = () => [...new Set([...CICLES, ...taula('Cicles').map((c) => c.codi).filter(Boolean)])];

  const placesOcupades = (empresaId) => practiquesEmpresa(empresaId).filter((p) => p.estat === 'En curs' || p.estat === "Pendent d'inici").length;
  const darrerSeguiment = (practicaId) => U.ordenar(taula('Seguiments').filter((s) => s.practica_id === practicaId), 'data', -1)[0] || null;

  /** Hores que haurien de dur fetes avui, repartides de manera lineal. */
  function horesPrevistes(p) {
    const total = U.num(p.hores_totals);
    const durada = U.dias(p.data_inici, p.data_fi);
    const passats = U.dias(p.data_inici, U.hoy());
    if (!durada || passats === null) return 0;
    return Math.round(total * Math.min(1, Math.max(0, passats / durada)));
  }

  const tutorsCentre = () => taula('Tutors').filter((x) => x.tipus === 'Centre');
  const candidaturesOferta = (id) => taula('Candidatures').filter((c) => c.oferta_id === id);

  return {
    get mode() { return mode; }, get crmDisponible() { return crmDisponible; }, AVIS_SERVIDOR, get usuari() { return usuari; }, get origen() { return origen; }, get darrerAvis() { return darrerAvis; }, get darrerAcord() { return darrerAcord; },
    ESTATS_ALUMNE, CICLES, cicles,
    iniciar, recarregar, entrar, entrarAmbContrasenya, canviarContrasenya, sortir, desar, desarLot, esborrar, registrarEmpresa, registrarAlumne, importarXlsx, exportarXlsx, restablirDemo, usuarisDemo,
    taula, perId, nomAlumne, nomAlumneId, nomTutor, nomEmpresa, practiquesAlumne, practiquesEmpresa, practicaActual, estatAlumne,
    placesOcupades, darrerSeguiment, horesPrevistes, tutorsCentre, candidaturesOferta,
  };
})();
