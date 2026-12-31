/* Aplicació: inici de sessió, menú segons el perfil i navegació entre vistes. */
const App = (() => {
  const { esc } = U;
  const V = window.Vistes;
  const $ = (id) => document.getElementById(id);

  // Menú i rutes de cada perfil. La primera ruta és la pàgina d'inici.
  const MENUS = {
    admin: [
      { items: [['panell', 'Panell'], ['jornada', 'La meva jornada'], ['identitat', 'Identitat del centre']] },
      { grup: "CRM d'empreses", items: [['crm/empreses', "Cartera d'empreses"], ['crm/prospeccio', 'Prospecció'], ['comunicacions', 'Comunicacions']] },
      { grup: 'Ofertes', items: [['ofertes', 'Ofertes']] },
      { grup: 'Alumnat', items: [['alumnat', 'Alumnat per cicle'], ['practiques', 'Acords'], ['seguiment', 'Seguiment']] },
      { grup: 'Sistema', items: [['festius', 'Calendari escolar'], ['usuaris', 'Usuaris'], ['dades', 'Origen de dades']] },
    ],
    alumne: [
      { items: [['les-meves-candidatures', 'Les meves candidatures'], ['ofertes-alumne', 'Ofertes per a mi'], ['el-meu-acord', 'El meu acord'], ['perfil', 'El meu perfil']] },
    ],
    alumne_pendent: [
      { items: [['perfil', 'El meu perfil']] },
    ],
    empresa: [
      { items: [['inici', 'Inici'], ['ofertes', 'Les nostres ofertes'], ['candidatures', 'Candidats'], ['alumnat-empresa', 'Alumnat en pràctiques'], ['dades-empresa', "Dades de l'empresa"]] },
    ],
    empresa_pendent: [
      { items: [['dades-empresa', "Dades de l'empresa"]] },
    ],
    tutor_centre: [
      { items: [['el-meu-alumnat', 'El meu alumnat'], ['candidatures', 'Candidatures'], ['ofertes', 'Ofertes']] },
    ],
  };

  const RUTES = {
    panell: ['Panell de coordinació', V.panell],
    jornada: ['La meva jornada', V.jornada],
    identitat: ['Identitat del centre', V.identitat],
    comunicacions: ['Comunicacions', V.comunicacions],
    'crm/prospeccio': ["Prospecció d'empreses", V.prospeccio],
    'crm/empreses': ["Cartera d'empreses", V.empreses],
    'crm/acollint': ['Empreses que acullen alumnat', V.acollint],
    'crm/empresa': ['Empresa', V.empresa],
    ofertes: ['Ofertes de pràctiques', V.ofertes],
    oferta: ['Oferta', V.oferta],
    candidatures: ['Candidatures', V.candidatures],
    alumnat: ['Alumnat per cicle', V.alumnat],
    alumne: ['Alumne/a', V.alumne],
    practiques: ['Acords', V.practiques],
    seguiment: ['Seguiment', V.seguiment],
    usuaris: ['Usuaris i accessos', V.usuaris],
    dades: ['Origen de dades', V.dades],
    'les-meves-candidatures': ['Les meves candidatures', V.mevesCandidatures],
    'ofertes-alumne': ['Ofertes per al meu cicle', V.ofertesAlumne],
    perfil: ['El meu perfil', V.perfil],
    inici: ['Inici', V.empresaInici],
    'alumnat-empresa': ['Alumnat en pràctiques', V.empresaAlumnat],
    'dades-empresa': ["Dades de l'empresa", V.empresaDades],
    'el-meu-alumnat': ['El meu alumnat', V.elMeuAlumnat],
    'el-meu-acord': ['El meu acord', V.elMeuAcord],
    calendari: ["Calendari de l'acord", V.calendari],
    festius: ['Calendari escolar', V.festius],
  };

  const menuActual = () => {
    const u = D.usuari;
    if (!u) return [];
    if (u.rol === 'empresa' && u.pendent) return MENUS.empresa_pendent;
    if (u.rol === 'alumne' && u.pendent) return MENUS.alumne_pendent;
    return MENUS[u.rol] || [];
  };
  const rutesPermeses = () => {
    const base = menuActual().flatMap((g) => g.items.map(([r]) => r));
    const fitxes = { admin: ['crm/empresa', 'oferta', 'alumne', 'calendari'], empresa: ['oferta', 'calendari'], tutor_centre: ['oferta', 'calendari'], alumne: ['calendari'] };
    return [...base, ...((D.usuari && !D.usuari.pendent && fitxes[D.usuari.rol]) || [])];
  };

  function titol(t) { $('titol').textContent = t; document.title = `${t} · GestITB`; }

  // ---------- Navegació ----------
  function pintar() {
    const u = D.usuari;
    if (!u) return;
    const hash = location.hash.replace(/^#\/?/, '');
    const parts = hash.split('/');
    let ruta = parts[0] === 'crm' ? `crm/${parts[1] || ''}` : parts[0];
    let param = parts[0] === 'crm' ? parts[2] : parts[1];
    const permeses = rutesPermeses();
    if (!permeses.includes(ruta)) {
      location.replace(`#/${permeses[0]}`);
      return;
    }
    const [t, vista] = RUTES[ruta];
    titol(t);
    document.querySelectorAll('#nav a').forEach((a) => {
      const actiu = a.dataset.ruta === ruta || (ruta === 'crm/empresa' && a.dataset.ruta === 'crm/empreses') || (ruta === 'oferta' && a.dataset.ruta === 'ofertes') || (ruta === 'alumne' && a.dataset.ruta === 'alumnat');
      a.classList.toggle('activo', actiu);
      if (actiu) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    const acc = $('acciones-cabecera');
    acc.innerHTML = '';
    (vista.acciones ? vista.acciones() : []).forEach((a) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'boton'; b.textContent = a.texto; b.onclick = a.accion;
      acc.appendChild(b);
    });
    const el = $('vista');
    const nou = el.cloneNode(false); // evita acumular escoltadors d'esdeveniments
    el.replaceWith(nou);
    try { vista(nou, param); } catch (err) { console.error(err); nou.innerHTML = `<p class="error">S'ha produït un error en mostrar aquesta pàgina: ${esc(err.message)}</p>`; }
    document.body.classList.remove('menu-obert');
    $('boton-menu').setAttribute('aria-expanded', 'false');
  }

  function refrescar() {
    const y = window.scrollY;
    pintar();
    window.scrollTo(0, y);
  }

  function muntarApp() {
    const u = D.usuari;
    $('entrada').hidden = true;
    $('app').hidden = false;
    $('nav').innerHTML = menuActual().map((g) => `${g.grup ? `<div class="grupo-menu">${esc(g.grup)}</div>` : ''}${g.items.map(([r, t]) => `<a href="#/${r}" data-ruta="${r}">${esc(t)}</a>`).join('')}`).join('');
    const nomRol = (V.NOMS_ROL || {})[u.rol] || u.rol;
    $('usuari').innerHTML = `<span class="qui"><strong>${esc(u.nom || u.email)}</strong><small>${esc(nomRol)}${u.pendent ? ' · pendent de validar' : ''}</small></span>
      ${IA.disponible() ? '<button type="button" class="boton mini" id="b-ia">Pregunta a la IA</button>' : ''}
      ${u.usuari_id ? '<button type="button" class="boton mini secundario" id="b-contrasenya">Contrasenya</button>' : ''}
      <button type="button" class="boton mini secundario" id="b-surt">Surt</button>`;
    $('b-surt').onclick = () => { IA.tancar(); D.sortir(); location.hash = ''; mostrarEntrada(); };
    if (IA.disponible()) $('b-ia').onclick = () => IA.obrir();
    if (u.usuari_id) $('b-contrasenya').onclick = () => formContrasenya();
    $('origen-dades').innerHTML = `${D.mode === 'demo' ? '<span class="chip chip-aviso"><span aria-hidden="true">!</span>Mode demostració</span>' : ''}<small>${esc(D.origen)}</small>`;
    pintar();
  }

  function formContrasenya() {
    const min = Regles.LONGITUD_MIN_CONTRASENYA;
    C.formulario({
      titulo: 'Canvia la contrasenya',
      intro: `Per entrar amb el correu <strong>${esc(D.usuari.email)}</strong>. Mínim ${min} caràcters.`,
      campos: [
        { clave: 'nova', titulo: 'Contrasenya nova', tipo: 'password', requerido: true, completo: true },
        { clave: 'repeteix', titulo: 'Repeteix-la', tipo: 'password', requerido: true, completo: true },
      ],
      textoGuardar: 'Canvia-la',
      alGuardar: async (v) => {
        if (v.nova !== v.repeteix) throw new Error('Les dues contrasenyes no coincideixen');
        await D.canviarContrasenya(D.usuari.usuari_id, v.nova);
        C.aviso('Contrasenya canviada');
      },
    });
  }

  // ---------- Pantalla d'entrada ----------
  function mostrarEntrada(missatge) {
    $('app').hidden = true;
    const el = $('entrada');
    el.hidden = false;
    const demo = D.mode === 'demo';
    const NOMS_ROL = V.NOMS_ROL || {};
    const DESC = {
      admin: 'Ho veu i ho gestiona tot: CRM, ofertes, alumnat, seguiment i usuaris.',
      alumne: "Veu les ofertes del seu cicle, s'hi apunta i segueix l'estat de les candidatures.",
      empresa: 'Gestiona les seves ofertes i candidats: finalistes, entrevistes i rebuigs.',
      tutor_centre: "Tutor/a de l'institut: segueix el seu alumnat (seguiment mensual, hores, candidatures).",
    };
    const ambGoogle = !demo && (window.CONFIG || {}).GOOGLE_CLIENT_ID;
    el.innerHTML = `
      <div class="caixa-entrada">
        <div class="marca gran"><span class="logo" aria-hidden="true">G</span><div><strong>GestITB</strong><small>Coordinació de pràctiques · ${esc((window.CONFIG || {}).NOM_CENTRE || '')}</small></div></div>
        <h1 class="titol-entrada">Inicia la sessió</h1>
        <div id="error-entrada" role="alert">${missatge ? `<div class="nota nota-critic">${missatge}</div>` : ''}</div>
        <form id="form-entrada" class="form-entrada" novalidate>
          <label class="campo" for="entrada-usuari"><span>Usuari (correu electrònic)</span>
            <input id="entrada-usuari" name="usuari" type="email" autocomplete="username" required autofocus></label>
          <label class="campo" for="entrada-contrasenya"><span>Contrasenya</span>
            <span class="amb-boto"><input id="entrada-contrasenya" name="contrasenya" type="password" autocomplete="current-password" required>
            <button type="button" class="enlace-boton" id="b-mostra" aria-pressed="false">Mostra</button></span></label>
          <button type="submit" class="boton" id="b-entra">Entra</button>
        </form>
        ${ambGoogle ? '<div class="separador-entrada"><span>o bé</span></div><div id="boto-google"></div>' : ''}
        ${demo ? `
          <details class="usuaris-prova">
            <summary>Usuaris de prova (mode demostració)</summary>
            <p class="tenue">Dades inventades. Tots tenen la contrasenya <code>demo1234</code>. Clica'n un per omplir el formulari.</p>
            <div class="perfils">${D.usuarisDemo().map((u) => `
              <button type="button" class="perfil-demo" data-email="${esc(u.email)}">
                <span class="rol">${esc(NOMS_ROL[u.rol] || u.rol)}</span>
                <strong>${esc(u.nom)}</strong>
                <small>${esc(DESC[u.rol] || '')}</small>
                <small class="tenue">${esc(u.email)}</small>
              </button>`).join('')}</div>
          </details>` : ''}
        <p class="alta-empresa">Sou una empresa? <button type="button" class="enlace-boton" id="b-alta">Doneu-vos d'alta</button>
          · Ets alumne/a? <button type="button" class="enlace-boton" id="b-alta-alumne">Dona't d'alta</button></p>
      </div>`;
    const form = $('form-entrada');
    const pass = $('entrada-contrasenya');
    $('b-mostra').onclick = (ev) => {
      const visible = pass.type === 'password';
      pass.type = visible ? 'text' : 'password';
      ev.target.textContent = visible ? 'Amaga' : 'Mostra';
      ev.target.setAttribute('aria-pressed', String(visible));
    };
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const boto = $('b-entra');
      boto.disabled = true; boto.textContent = 'Entrant…';
      try {
        await D.entrarAmbContrasenya(form.usuari.value, pass.value);
        location.hash = '';
        muntarApp();
      } catch (err) {
        $('error-entrada').innerHTML = `<div class="nota nota-critic">${esc(err.message)}</div>`;
        pass.value = ''; pass.focus();
        boto.disabled = false; boto.textContent = 'Entra';
      }
    };
    el.querySelectorAll('[data-email]').forEach((b) => {
      b.onclick = () => { form.usuari.value = b.dataset.email; pass.value = 'demo1234'; $('error-entrada').innerHTML = ''; $('b-entra').focus(); };
    });
    $('b-alta').onclick = () => formAltaEmpresa();
    $('b-alta-alumne').onclick = () => formAltaAlumne();
    if (ambGoogle) botoGoogle();
  }

  function formAltaEmpresa(email) {
    const demo = D.mode === 'demo';
    C.formulario({
      titulo: "Alta d'empresa",
      intro: `Ompliu les dades de l'empresa i del tutor/a. Si l'empresa ja ens va enviar el formulari, n'hi ha prou amb el CIF/NIF, el vostre nom i l'accés.
        Coordinació validarà l'alta i, a partir d'aleshores, podreu publicar ofertes i gestionar candidatures.${email ? ` Entrareu amb el compte <strong>${esc(email)}</strong>.` : ''}${demo ? ' (Mode demostració: les dades són inventades.)' : ''}`,
      campos: [
        { tipo: 'seccio', titulo: 'Accés al portal' },
        { clave: 'cif', titulo: "CIF/NIF de l'empresa", requerido: true },
        { clave: 'contacte', titulo: "Nom de qui fa l'alta", requerido: true },
        ...(email ? [] : [
          { clave: '_email', titulo: 'Correu (serà el vostre usuari)', tipo: 'email', requerido: true },
          { clave: '_contrasenya', titulo: `Contrasenya (mínim ${Regles.LONGITUD_MIN_CONTRASENYA} caràcters)`, tipo: 'password', requerido: true },
        ]),
        ...V.campsAltaEmpresa().filter((c) => c.clave !== 'contacte').map((c) => ({ ...c, requerido: false })),
      ],
      textoGuardar: "Sol·licita l'alta",
      alGuardar: async (v) => {
        const { _email, _contrasenya, ...dades } = v;
        if (email) await D.registrarEmpresa(dades, email);
        else await D.registrarEmpresa(dades, _email, _contrasenya);
        C.aviso("Accés sol·licitat. Coordinació el revisarà aviat.");
        location.hash = '';
        muntarApp();
      },
    });
  }

  function formAltaAlumne() {
    const demo = D.mode === 'demo';
    C.formulario({
      titulo: "Alta d'alumne/a",
      intro: `Omple el formulari de pràctiques de l'alumnat amb el teu correu de l'ITB (el que surt a la llista del teu cicle). Coordinació validarà l'alta i, a partir d'aleshores, podràs veure les ofertes del teu cicle i apuntar-t'hi. Sense aquest formulari no es pot fer cap acord de pràctiques.${demo ? ' (Mode demostració: fes servir el correu d\'un alumne/a de les dades de mostra.)' : ''}`,
      campos: [
        { tipo: 'seccio', titulo: 'Accés al portal' },
        { clave: '_email', titulo: "Correu de l'ITB (serà el teu usuari)", tipo: 'email', requerido: true },
        { clave: '_contrasenya', titulo: `Contrasenya (mínim ${Regles.LONGITUD_MIN_CONTRASENYA} caràcters)`, tipo: 'password', requerido: true },
        ...V.campsAltaAlumne(),
      ],
      textoGuardar: "Envia l'alta",
      alGuardar: async (v) => {
        const { _email, _contrasenya, ...dades } = v;
        await D.registrarAlumne(dades, _email, _contrasenya);
        C.aviso("Alta enviada. Coordinació la revisarà aviat.");
        location.hash = '';
        muntarApp();
      },
    });
  }

  // ---------- Inici de sessió amb Google (mode API) ----------
  function botoGoogle() {
    const cfg = window.CONFIG || {};
    const iniciar = () => {
      google.accounts.id.initialize({
        client_id: cfg.GOOGLE_CLIENT_ID,
        callback: async (resp) => {
          try {
            const u = await D.entrar(resp.credential);
            if (u.rol === 'sense_registre') {
              mostrarEntrada(`El compte <strong>${esc(u.email)}</strong> no està registrat al portal. Si sou una empresa, podeu donar-vos d'alta. Si sou alumne/a o tutor/a, contacteu amb coordinació perquè afegeixi aquest correu.`);
              $('b-alta').onclick = () => formAltaEmpresa(u.email);
              return;
            }
            muntarApp();
          } catch (err) { mostrarEntrada(esc(err.message)); }
        },
      });
      google.accounts.id.renderButton($('boto-google'), { theme: 'outline', size: 'large', text: 'signin_with', locale: 'ca' });
    };
    if (window.google && google.accounts) return iniciar();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = iniciar;
    document.head.appendChild(s);
  }

  // ---------- Arrencada ----------
  async function arrencar() {
    C.activarTips();
    $('boton-menu').onclick = () => {
      const obert = document.body.classList.toggle('menu-obert');
      $('boton-menu').setAttribute('aria-expanded', String(obert));
    };
    window.addEventListener('hashchange', pintar);
    try {
      const u = await D.iniciar();
      $('carregant').hidden = true;
      if (u && u.rol !== 'sense_registre') muntarApp(); else mostrarEntrada();
    } catch (err) {
      $('carregant').textContent = `No s'han pogut carregar les dades: ${err.message}`;
    }
  }

  return { arrencar, refrescar, titol };
})();

App.arrencar();
