/*
 * «Pregunta a la IA» (només admin): xat amb l'assistent de l'estació en un panell del portal.
 * El portal és públic i no guarda cap clau: parla amb un petit servei de l'estació (estacio/servei_ia.py), que té la
 * clau de l'Open WebUI i només accepta peticions des del portal. Si no respon, la pregunta es pot fer en una pestanya nova.
 * Les dades del full les busca el portal (js/consultes.js). A la IA només hi arriben, quan cal, dades sense noms.
 */
const IA = (() => {
  const { esc } = U;
  const CLAU_ENLLAC = 'gestitb-ia-enllac';
  const ENLLAC_PER_DEFECTE = 'http://localhost:3000/';
  const SERVEI = 'http://localhost:8770';
  const MAX_CONVERSA = 12; // missatges anteriors que s'envien amb cada pregunta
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
  /** Números i correus que identifiquen algú (o '' si no n'hi ha). */
  function identificador(text) {
    if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(text)) return 'un correu electrònic';
    if (/(^|[^a-z0-9])([xyz][ .-]?)?\d{1,2}[ .]?\d{3}[ .]?\d{3}[ -]?[a-z](?![a-z0-9])/i.test(text)) return 'un DNI o NIE';
    if (/(\d[ ./-]?){9,}/.test(text)) return 'un telèfon o un número identificatiu';
    return '';
  }
  /** Què hi ha de personal al text (o '' si no s'hi ha trobat res). És una ajuda: no ho pot detectar tot. */
  function dadaPersonal(text) {
    const id = identificador(text);
    if (id) return id;
    return Consultes.mencions(text).length ? 'un nom que surt al portal' : '';
  }

  const obrirPestanya = (url) => { window.open(url, '_blank', 'noopener,noreferrer'); };

  // ---------- Resposta de la IA ----------
  /** Markdown bàsic a HTML. Tot el text s'escapa primer: la resposta no pot posar cap etiqueta a la pàgina. */
  function aHtml(text) {
    const linia = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    const out = [];
    let llista = '';
    const tanca = () => { if (llista) { out.push(`</${llista}>`); llista = ''; } };
    String(text).split('\n').forEach((l) => {
      const punt = l.match(/^\s*(?:([-*•])|(\d+)[.)])\s+(.*)$/);
      if (punt) {
        const tipus = punt[1] ? 'ul' : 'ol';
        if (llista !== tipus) { tanca(); out.push(tipus === 'ol' ? `<ol start="${Number(punt[2])}">` : '<ul>'); llista = tipus; }
        out.push(`<li>${linia(punt[3])}</li>`);
        return;
      }
      if (!l.trim()) return; // una línia buida no talla la numeració
      tanca();
      const titol = l.match(/^#{1,6}\s+(.*)$/);
      out.push(titol ? `<p><strong>${esc(titol[1].replace(/\*\*/g, ''))}</strong></p>` : `<p>${linia(l)}</p>`);
    });
    tanca();
    return out.join('');
  }

  /** Envia la conversa al servei de l'estació i crida rebut({text | fonts}) a mesura que arriba la resposta. */
  async function demanar(missatges, rebut, senyal) {
    const r = await fetch(`${SERVEI}/pregunta`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit', signal: senyal, body: JSON.stringify({ missatges }),
    });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `Error ${r.status}`);
    const lector = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let pendent = '';
    let acabat = false;
    for (;;) {
      const { value, done } = await lector.read();
      if (done) break;
      const linies = (pendent + value).split('\n');
      pendent = linies.pop();
      linies.filter(Boolean).forEach((l) => {
        const d = JSON.parse(l);
        if (d.error) throw new Error(d.error);
        if (d.fi) acabat = true; else rebut(d);
      });
    }
    if (!acabat) throw new Error("La resposta s'ha tallat");
  }

  // ---------- Panell ----------
  // És fora de #vista: es pot canviar de pantalla del portal sense perdre la conversa. No es desa enlloc.
  let panell = null; // { el, conversa (el que veu la IA, sense noms), control, codis, darrer }

  function pantalla() {
    const parts = location.hash.replace(/^#\/?/, '').split('/');
    const crm = parts[0] === 'crm';
    return { ruta: crm ? `crm/${parts[1] || ''}` : parts[0], id: crm ? parts[2] : parts[1] };
  }
  function preguntesPantalla() {
    const { ruta, id } = pantalla();
    const generals = preguntes(ruta, id);
    const ent = Consultes.obert(ruta, id);
    if (ent && ent.tipus === 'alumne') return ["Qui és el tutor d'empresa d'aquest alumne?", 'Revisa aquest acord', generals[0]];
    if (ent) return ["Quins alumnes té aquesta empresa?", ...generals.slice(0, 2)];
    if (['panell', 'practiques', 'seguiment', 'alumnat'].includes(ruta)) return ['Quins acords tenen coses pendents?', 'Quines pràctiques acaben aviat?', 'Quins alumnes estan sense empresa?', generals[0]];
    return generals;
  }

  function tancar() {
    if (!panell) return;
    if (panell.control) panell.control.abort();
    panell.el.remove();
    panell = null;
    document.body.classList.remove('amb-ia');
    window.removeEventListener('hashchange', pintarSuggeriments);
  }

  function pintarSuggeriments() {
    const caixa = panell.el.querySelector('.preguntes-ia');
    caixa.innerHTML = preguntesPantalla().map((q) => `<button type="button" class="boton mini secundario">${esc(q)}</button>`).join('');
    const text = panell.el.querySelector('textarea');
    caixa.querySelectorAll('button').forEach((b) => { b.onclick = () => { text.value = b.textContent; text.focus(); }; });
  }

  function obrir() {
    if (panell) { panell.el.querySelector('textarea').focus(); return; }
    const el = document.createElement('aside');
    el.id = 'panell-ia';
    el.className = 'panell-ia';
    el.setAttribute('aria-label', 'Pregunta a la IA');
    el.innerHTML = `<header><h2>Pregunta a la IA</h2>
        <button type="button" class="boton mini secundario" data-nova hidden>Conversa nova</button>
        <button type="button" class="cerrar" data-tanca aria-label="Tanca">✕</button></header>
      <div class="cos-ia">
        <div data-estat role="status"></div>
        <div class="conversa-ia" aria-live="polite"></div>
        <div class="preguntes-ia"></div>
        <details class="config-ia"><summary>Fes la pregunta en una pestanya nova</summary>
          <p class="tenue">Per a quan el xat del portal no respongui. A l'Open WebUI: Espai de treball › Models, menú ⋯ de l'assistent, «Copiar l'enllaç». Enganxa'l aquí una sola vegada; es desa només en aquest navegador.</p>
          <label class="campo" for="ia-enllac"><span>Enllaç de l'assistent</span><input id="ia-enllac" type="text" inputmode="url" value="${esc(enllac())}"></label>
          <button type="button" class="boton mini secundario" data-pestanya>Obre en una pestanya nova</button></details>
      </div>
      <form class="escriu-ia">
        <div data-error role="alert"></div>
        <label for="ia-pregunta" class="ocult-visual">Pregunta</label>
        <textarea id="ia-pregunta" rows="3" placeholder="Escriu la pregunta" maxlength="4000"></textarea>
        <div class="acciones"><small class="tenue">Els noms del portal no arriben a la IA.</small>
          <button type="submit" class="boton">Envia</button></div>
      </form>`;
    document.body.appendChild(el);
    document.body.classList.add('amb-ia');
    panell = { el, conversa: [], control: null, codis: Consultes.codis(), darrer: null };
    const aquest = panell;
    const $ = (s) => el.querySelector(s);
    const text = $('textarea');
    const envia = $('[type=submit]');
    const xat = $('.conversa-ia');
    const mostrarError = (m) => { $('[data-error]').innerHTML = m ? `<div class="nota nota-critic">${esc(m)}</div>` : ''; };
    /** Pregunta per a una pestanya nova: allà no es poden canviar els noms per codis. Llança l'error que cal mostrar. */
    const preguntaValida = () => {
      const q = text.value.trim();
      if (!q) throw new Error('Escriu la pregunta');
      const trobat = dadaPersonal(q);
      if (trobat) throw new Error(`Sembla que la pregunta porta ${trobat}. Treu-ho i torna-ho a provar.`);
      return q;
    };

    async function comprovar() {
      const estat = $('[data-estat]');
      estat.innerHTML = '<p class="tenue">Connectant amb la IA de l\'estació… Si el navegador demana permís per accedir a les aplicacions d\'aquest dispositiu, permet-ho.</p>';
      try {
        const r = await fetch(`${SERVEI}/estat`, { credentials: 'omit', cache: 'no-store' });
        if (!r.ok) throw new Error(r.status);
        const d = await r.json();
        estat.innerHTML = `<p class="tenue">Assistent: <strong>${esc(d.assistent)}</strong>. Pot equivocar-se: comprova les dades importants.</p>`;
      } catch (e) {
        estat.innerHTML = `<div class="nota nota-aviso"><strong>No s'ha pogut connectar amb la IA.</strong> Comprova que ets al navegador de l'estació, que el servei d'IA hi està instal·lat i que has permès l'accés a les aplicacions del dispositiu. Mentrestant pots fer la pregunta en una pestanya nova.
          <p><button type="button" class="boton mini" data-torna>Torna-ho a provar</button></p></div>`;
        estat.querySelector('[data-torna]').onclick = comprovar;
        $('.config-ia').open = true;
      }
    }

    /** Afegeix la pregunta i un requadre per a la resposta. */
    function nouTorn(q, html) {
      const bloc = document.createElement('div');
      bloc.innerHTML = `<div class="missatge-ia meu">${esc(q)}</div><div class="missatge-ia">${html}</div>`;
      xat.appendChild(bloc);
      bloc.scrollIntoView({ block: 'start' });
      text.value = '';
      $('[data-nova]').hidden = false;
      $('.preguntes-ia').hidden = true;
      return bloc;
    }

    async function preguntar(q = text.value.trim(), opcions = {}) {
      if (!q) { mostrarError('Escriu la pregunta'); return; }
      const id = identificador(q);
      if (id) { mostrarError(`Sembla que la pregunta porta ${id}. Treu-ho i torna-ho a provar.`); return; }
      mostrarError('');
      const r = Consultes.analitzar(q, { ...pantalla(), darrer: aquest.darrer, codis: aquest.codis, ...opcions });
      if (r.tipus === 'triar') {
        const bloc = nouTorn(q, `<p>Hi ha més d'un registre que coincideix amb «${esc(r.mencio)}». Quin vols dir?</p><div class="tria-ia">${r.candidats.map((c, i) => `<button type="button" class="boton mini secundario" data-tria="${i}">${esc(c.nom)} <small>${esc(Consultes.descripcio(c))}</small></button>`).join('')}</div>`);
        bloc.querySelectorAll('[data-tria]').forEach((b) => {
          b.onclick = () => { if (aquest.control) return; bloc.remove(); preguntar(q, { ...opcions, triats: { ...opcions.triats, [Consultes.clau(r.mencio)]: r.candidats[b.dataset.tria] } }); };
        });
        return;
      }
      if (r.tipus === 'desconegut') {
        const bloc = nouTorn(q, `<p>No he trobat «${esc(r.nom)}» al portal. Comprova com està escrit al full, amb nom i cognom.</p><button type="button" class="boton mini secundario" data-general>No és un nom: pregunta-ho a la IA</button>`);
        bloc.querySelector('[data-general]').onclick = () => { if (aquest.control) return; bloc.remove(); preguntar(q, { ...opcions, segur: true }); };
        return;
      }
      if (r.ent || r.tipus === 'ia') aquest.darrer = r.ent;
      if (r.tipus === 'local') { nouTorn(q, `${r.html}<small class="tenue">Dades del portal, sense IA.</small>`); return; }
      await preguntarIA(q, r);
    }

    async function preguntarIA(q, r) {
      const missatges = [...aquest.conversa, { rol: 'user', text: r.text }];
      const bloc = nouTorn(q, '<p class="tenue">Pensant…</p>');
      if (r.html) bloc.lastElementChild.insertAdjacentHTML('beforebegin', `<div class="missatge-ia comprovat-ia">${r.html}<small class="tenue">Comprovat pel portal, sense IA.</small></div>`);
      const caixa = bloc.lastElementChild;
      const pinta = (t) => aHtml(aquest.codis.restaura(t));
      envia.textContent = 'Atura';
      const control = new AbortController();
      aquest.control = control;
      let resposta = '';
      let fonts = [];
      try {
        await demanar(missatges, (d) => {
          if (d.fonts) fonts = d.fonts;
          if (d.text) { resposta += d.text; caixa.innerHTML = pinta(resposta); }
        }, control.signal);
        if (!resposta.trim()) throw new Error('La IA no ha respost res');
        if (fonts.length) caixa.insertAdjacentHTML('beforeend', `<details class="fonts-ia"><summary>Documents consultats (${fonts.length})</summary><ul>${fonts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></details>`);
        aquest.conversa = [...missatges, { rol: 'assistant', text: resposta }].slice(-MAX_CONVERSA);
      } catch (err) {
        if (control.signal.aborted) {
          caixa.innerHTML = `${pinta(resposta)}<p class="tenue">Aturada.</p>`;
        } else {
          // Un TypeError és que no s'ha pogut arribar al servei
          caixa.innerHTML = `${pinta(resposta)}<div class="nota nota-critic">${esc(err instanceof TypeError ? "No s'ha pogut connectar amb la IA de l'estació." : err.message)}</div>`;
          if (!text.value) text.value = q;
        }
      }
      if (aquest.control === control) { aquest.control = null; envia.textContent = 'Envia'; }
    }

    $('form').onsubmit = (e) => { e.preventDefault(); if (aquest.control) aquest.control.abort(); else preguntar(); };
    text.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!aquest.control) preguntar(); } };
    $('[data-tanca]').onclick = tancar;
    $('[data-nova]').onclick = () => { tancar(); obrir(); };
    $('[data-pestanya]').onclick = () => {
      try {
        const q = preguntaValida();
        const desti = netejarEnllac($('#ia-enllac').value);
        try { localStorage.setItem(CLAU_ENLLAC, desti); } catch (e) { /* sense espai: caldrà tornar-lo a enganxar */ }
        mostrarError('');
        obrirPestanya(adreca(desti, q));
      } catch (err) { mostrarError(err.message); }
    };
    window.addEventListener('hashchange', pintarSuggeriments);
    pintarSuggeriments();
    text.value = preguntesPantalla()[0];
    text.focus();
    comprovar();
  }

  const disponible = () => !!D.usuari && D.usuari.rol === 'admin' && !D.usuari.pendent;
  return { obrir, tancar, disponible, aHtml, preguntes, dadaPersonal, netejarEnllac };
})();
