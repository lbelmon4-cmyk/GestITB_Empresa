/*
 * «Pregunta a la IA» (només admin): obre l'assistent local de l'estació (Open WebUI) amb una pregunta preparada
 * segons la pantalla. El portal no parla amb la IA ni en rep res: només obre un enllaç en una pestanya nova, i per
 * això no cal cap clau. La pregunta viatja a l'adreça (i queda a l'historial del navegador): no hi pot anar cap
 * dada personal. Els textos preparats només porten cicle, modalitat i hores.
 */
const IA = (() => {
  const { esc } = U;
  const CLAU_ENLLAC = 'gestitb-ia-enllac';
  const ENLLAC_PER_DEFECTE = 'http://localhost:3000/';
  const EQUIP_PROPI = ['localhost', '127.0.0.1', '[::1]'];

  // ---------- Enllaç de l'assistent (es desa només en aquest navegador) ----------
  /** Valida l'enllaç i en deixa només l'adreça i l'assistent. */
  function netejarEnllac(text) {
    let u;
    try { u = new URL(String(text || '').trim() || ENLLAC_PER_DEFECTE); } catch (e) { throw new Error("L'enllaç de l'assistent no és vàlid"); }
    if (!/^https?:$/.test(u.protocol) || !EQUIP_PROPI.includes(u.hostname)) {
      throw new Error("L'enllaç ha de començar per http://localhost:3000, perquè la pregunta no surti d'aquest ordinador");
    }
    const net = new URL('/', u.origin);
    const model = u.searchParams.get('models') || u.searchParams.get('model');
    if (model) net.searchParams.set('model', model);
    return net.href;
  }
  function enllac() {
    try { return netejarEnllac(localStorage.getItem(CLAU_ENLLAC)); } catch (e) { return ENLLAC_PER_DEFECTE; }
  }
  const teAssistent = (href) => new URL(href).searchParams.has('model');
  function adreca(href, pregunta) {
    const u = new URL(href);
    u.searchParams.set('q', pregunta);
    return u.href;
  }

  // ---------- Preguntes segons la pantalla ----------
  // Només valors coneguts o números: el text lliure del full podria portar noms.
  const modalitat = (m) => Object.keys(Regles.HORES_PER_DEFECTE).find((x) => String(m || '').indexOf(x) === 0) || '';
  const cicle = (c) => (D.CICLES.includes(c) ? c : '');
  const enter = (v) => (/^\d{1,4}$/.test(String(v ?? '').trim()) ? Number(v) : 0);

  function preguntes(ruta, id) {
    const general = [
      'Quines diferències hi ha entre la dual general i la dual intensiva?',
      'Quins passos i documents calen abans que un alumne comenci les pràctiques?',
    ];
    if (ruta === 'calendari') {
      const p = D.perId('Practiques', id);
      if (!p) return general;
      const c = Vistes.calendariDe(p.id) || {};
      const m = modalitat(p.modalitat);
      const hores = enter(c.hores_totals) || enter(p.hores_totals) || Regles.HORES_PER_DEFECTE[m] || 0;
      const dades = [m || 'Pràctiques', cicle((D.perId('Alumnes', p.alumne_id) || {}).cicle), hores ? `${hores} hores en total` : '',
        enter(c.hores_dia) ? `${enter(c.hores_dia)} hores al dia` : ''].filter(Boolean).join(', ');
      return [
        `${dades}: quines condicions ha de complir l'horari?`,
        `${dades}: es poden fer hores en festius, caps de setmana o vacances escolars?`,
        `${dades}: què cal fer si s'ha de canviar el calendari amb les pràctiques començades?`,
      ];
    }
    if (ruta === 'alumne') {
      const a = D.perId('Alumnes', id) || {};
      const dades = [cicle(a.cicle) && `del cicle ${cicle(a.cicle)}`, modalitat(a.modalitat) && `en ${modalitat(a.modalitat)}`].filter(Boolean).join(' ');
      const qui = `un alumne${dades ? ` ${dades}` : ''}`;
      return [
        `Quins requisits ha de complir ${qui} per començar les pràctiques?`,
        `Quina exempció pot demanar ${qui} si té experiència laboral?`,
        `Què cal fer si ${qui} vol canviar d'empresa?`,
      ];
    }
    if (ruta === 'practiques') {
      return ['Quins passos calen per fer un acord de dual general?', 'Quins passos calen per fer un conveni de dual intensiva?', "Què cal fer per acabar un acord abans d'hora?"];
    }
    if (ruta === 'crm/empresa' || ruta === 'crm/empreses' || ruta === 'crm/prospeccio') {
      return ["Què necessita una empresa per homologar-se i acollir alumnat?", "Quines obligacions té l'empresa durant les pràctiques?", "Quins requisits ha de complir el tutor o tutora d'empresa?"];
    }
    if (ruta === 'oferta' || ruta === 'ofertes') {
      return ["Quines condicions ha de complir una oferta de pràctiques?", 'Es poden fer pràctiques en remot, i amb quines condicions?'];
    }
    if (ruta === 'seguiment') {
      return ["Quin seguiment ha de fer el tutor o tutora de l'institut durant les pràctiques?", "Què cal fer si hi ha una incidència amb l'empresa?"];
    }
    if (ruta === 'festius') return ['Es poden fer pràctiques en festius o durant les vacances escolars?'];
    return general;
  }

  // ---------- Fre a les dades personals ----------
  const net = (s) => ` ${U.normaliza(s).replace(/[^a-z0-9]+/g, ' ').trim()} `;
  /** Què hi ha de personal al text (o '' si no s'hi ha trobat res). És una ajuda: no ho pot detectar tot. */
  function dadaPersonal(text) {
    if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(text)) return 'un correu electrònic';
    if (/(^|[^a-z0-9])([xyz][ .-]?)?\d{1,2}[ .]?\d{3}[ .]?\d{3}[ -]?[a-z](?![a-z0-9])/i.test(text)) return 'un DNI o NIE';
    if (/(\d[ ./-]?){9,}/.test(text)) return 'un telèfon o un número identificatiu';
    const t = net(text);
    const noms = [];
    D.taula('Alumnes').forEach((a) => {
      const cognoms = String(a.cognoms || '').trim();
      noms.push(`${a.nom} ${cognoms}`, `${a.nom} ${cognoms.split(/\s+/)[0]}`, cognoms.includes(' ') ? cognoms : '');
    });
    D.taula('Tutors').forEach((x) => noms.push(x.nom));
    D.taula('Empreses').forEach((e) => noms.push(e.contacte, e.resp_nom));
    // Un sol mot (p. ex. «Mar») donaria falsos avisos
    return noms.some((n) => { const k = net(n); return k.trim().includes(' ') && t.includes(k); }) ? "el nom d'una persona del portal" : '';
  }

  // ---------- Finestra ----------
  function obrir() {
    const parts = location.hash.replace(/^#\/?/, '').split('/');
    const crm = parts[0] === 'crm';
    const llista = preguntes(crm ? `crm/${parts[1] || ''}` : parts[0], crm ? parts[2] : parts[1]);
    const actual = enllac();
    C.ventana('Pregunta a la IA', `
      <p class="tenue">Obre l'assistent de l'estació en una pestanya nova, amb la pregunta escrita. Només funciona des del navegador de l'estació.</p>
      <div class="preguntes-ia">${llista.map((q) => `<button type="button" class="boton mini secundario" data-pregunta="${esc(q)}">${esc(q)}</button>`).join('')}</div>
      <label class="campo" for="ia-pregunta"><span>Pregunta</span><textarea id="ia-pregunta" rows="4">${esc(llista[0])}</textarea>
        <small>No hi escriguis noms, DNI, correus ni telèfons: la pregunta queda a l'historial del navegador.</small></label>
      <div id="ia-error" role="alert"></div>
      <div class="acciones"><button type="button" class="boton" id="ia-obre">Obre la IA</button>
        <button type="button" class="boton secundario" id="ia-copia">Copia la pregunta</button></div>
      <details class="config-ia" ${teAssistent(actual) ? '' : 'open'}><summary>Tria l'assistent</summary>
        <p class="tenue">Es fa una sola vegada. A l'Open WebUI: Espai de treball › Models, menú ⋯ de l'assistent, «Copiar l'enllaç». Enganxa'l aquí. Es desa només en aquest navegador.
          Sense aquest enllaç s'obre el model que l'Open WebUI tingui per defecte.</p>
        <label class="campo" for="ia-enllac"><span>Enllaç de l'assistent</span><input id="ia-enllac" type="text" inputmode="url" value="${esc(actual)}"></label>
      </details>`);
    const $ = (id) => document.getElementById(id);
    const text = $('ia-pregunta');
    const mostrarError = (m) => { $('ia-error').innerHTML = m ? `<div class="nota nota-critic">${esc(m)}</div>` : ''; };
    document.querySelectorAll('[data-pregunta]').forEach((b) => { b.onclick = () => { text.value = b.dataset.pregunta; mostrarError(''); text.focus(); }; });
    /** Retorna la pregunta si es pot fer servir; si no, llança l'error que cal mostrar. */
    const preguntaValida = () => {
      const q = text.value.trim();
      if (!q) throw new Error('Escriu la pregunta');
      const trobat = dadaPersonal(q);
      if (trobat) throw new Error(`Sembla que la pregunta porta ${trobat}. Treu-ho i torna-ho a provar.`);
      return q;
    };
    $('ia-obre').onclick = () => {
      try {
        const q = preguntaValida();
        const desti = netejarEnllac($('ia-enllac').value);
        try { localStorage.setItem(CLAU_ENLLAC, desti); } catch (e) { /* sense espai: caldrà tornar-lo a enganxar */ }
        mostrarError('');
        window.open(adreca(desti, q), '_blank', 'noopener,noreferrer');
      } catch (err) { mostrarError(err.message); }
    };
    $('ia-copia').onclick = async () => {
      let q;
      try { q = preguntaValida(); } catch (err) { mostrarError(err.message); return; }
      mostrarError('');
      try { await navigator.clipboard.writeText(q); C.aviso('Pregunta copiada'); } catch (e) { text.select(); mostrarError("No s'ha pogut copiar. Copia el text seleccionat amb Ctrl+C."); }
    };
    text.focus();
  }

  const disponible = () => !!D.usuari && D.usuari.rol === 'admin' && !D.usuari.pendent;
  return { obrir, disponible, preguntes, dadaPersonal, netejarEnllac };
})();
