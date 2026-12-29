/*
 * Altes des del portal (empreses i alumnat), calendari de l'acord, calendari escolar (festius),
 * seguiment de l'acord (sBID i REF 05 / REF 06) i «El meu acord» de l'alumne/a.
 *
 * Drive encara no està connectat: allà on caldrà crear la carpeta de l'acord o pujar-hi fitxers
 * es mostra un avís (V.avisDrive).
 */
window.Vistes = window.Vistes || {};

(() => {
  const { esc } = U;
  const V = window.Vistes;
  const rol = () => (D.usuari || {}).rol;
  const esInstitut = () => rol() === 'admin' || rol() === 'tutor_centre';

  // ---------- Avís: punt on s'ha de connectar amb Drive ----------
  V.avisDrive = (que) => `<div class="nota nota-drive" role="note"><strong>Connexió amb Drive pendent.</strong> ${esc(que)}
    Aquest pas es connectarà amb Google Drive més endavant.</div>`;

  // ======================= EMPRESES (import_empresa) =======================
  const TIPUS_EMPRESA = ['Empresa privada', 'Empresa pública', 'Entitat sense ànim de lucre', 'Cooperativa', 'Autònom/a'];
  const campsEmpresa = (ambCif) => [
    { tipo: 'seccio', titulo: "Dades de l'empresa" },
    { clave: 'nom', titulo: "Nom de l'empresa", requerido: true, completo: true },
    ...(ambCif ? [{ clave: 'cif', titulo: 'CIF/NIF', requerido: true }] : []),
    { clave: 'tipus', titulo: 'Tipus', lista: TIPUS_EMPRESA },
    { clave: 'ccae', titulo: "Codi CCAE de l'activitat econòmica" },
    { clave: 'telefon', titulo: "Telèfon de l'empresa", tipo: 'tel' },
    { clave: 'via', titulo: 'Via (carrer, avinguda…)', completo: true },
    { clave: 'numero', titulo: 'Número' },
    { clave: 'resta_adreca', titulo: "Resta de l'adreça (escala, pis, porta…)" },
    { clave: 'codi_postal', titulo: 'Codi postal' },
    { clave: 'poblacio', titulo: 'Població (ubicació)' },
    { tipo: 'seccio', titulo: 'Centre de treball' },
    { clave: 'centre_treball', titulo: 'Centre de treball', tipo: 'select', opciones: ['El mateix', 'Diferent'], defecto: 'El mateix' },
    { clave: 'ct_nom', titulo: 'Nom del centre (si és diferent)' },
    { clave: 'ct_via', titulo: 'Via del centre' },
    { clave: 'ct_numero', titulo: 'Número' },
    { clave: 'ct_codi_postal', titulo: 'Codi postal' },
    { clave: 'ct_resta', titulo: "Resta de l'adreça" },
    { tipo: 'seccio', titulo: 'Persona de contacte' },
    { clave: 'contacte', titulo: 'Nom i cognoms', requerido: true },
    { clave: 'email', titulo: 'Correu electrònic', tipo: 'email', requerido: true },
    { clave: 'telefon_contacte', titulo: 'Telèfon', tipo: 'tel' },
    { tipo: 'seccio', titulo: "Responsable de l'empresa (signa el conveni)" },
    { clave: 'resp_nom', titulo: 'Nom i cognoms' },
    { clave: 'resp_carrec', titulo: 'Càrrec' },
    { clave: 'resp_dni', titulo: 'DNI' },
    { clave: 'resp_email', titulo: 'Correu electrònic', tipo: 'email' },
    { clave: 'resp_telefon', titulo: 'Telèfon', tipo: 'tel' },
    { clave: 'mateixa_persona', titulo: 'Responsable i tutor/a són la mateixa persona?', tipo: 'select', opciones: ['No', 'Sí'], defecto: 'No' },
    { clave: 'observacions', titulo: 'Observacions', tipo: 'textarea' },
  ];
  const campsPrimerTutor = [
    { tipo: 'seccio', titulo: "Tutor/a de l'empresa", ayuda: 'Si en teniu més, els podreu afegir després des de «Dades de l\'empresa».' },
    { clave: 'tutor_nom', titulo: 'Nom i cognoms', requerido: true },
    { clave: 'tutor_carrec', titulo: 'Càrrec' },
    { clave: 'tutor_dni', titulo: 'DNI' },
    { clave: 'tutor_email', titulo: 'Correu electrònic', tipo: 'email', requerido: true },
    { clave: 'tutor_telefon', titulo: 'Telèfon', tipo: 'tel' },
  ];
  V.campsAltaEmpresa = () => [...campsEmpresa(false), ...campsPrimerTutor];

  /** Alta (admin) o modificació (admin o la mateixa empresa) de les dades d'import_empresa. */
  V.formDadesEmpresa = (e) => {
    const nova = !e;
    C.formulario({
      titulo: nova ? 'Nova empresa' : `Dades de ${e.nom}`,
      intro: nova
        ? "Es crea una fila nova a la pestanya <strong>import_empresa</strong>, igual que si l'empresa hagués omplert el formulari."
        : "Es desa a la pestanya <strong>import_empresa</strong>, a totes les files de l'empresa (una per tutor/a). El CIF/NIF no es pot canviar.",
      valores: e || {},
      campos: nova ? [...campsEmpresa(true), ...campsPrimerTutor] : campsEmpresa(false),
      textoGuardar: nova ? "Dona d'alta l'empresa" : 'Desa les dades',
      alGuardar: async (v) => {
        const desada = await D.desar('Empreses', nova ? v : { id: e.id, ...v });
        C.aviso(nova ? 'Empresa donada d\'alta a import_empresa' : 'Dades desades a import_empresa');
        if (nova && desada && desada.id) location.hash = `#/crm/empresa/${desada.id}`; else App.refrescar();
      },
    });
  };

  /** Tutor/a d'empresa (una fila d'import_empresa per tutor/a). */
  V.formTutorImport = (empresa, t) => {
    C.formulario({
      titulo: t ? `Edita ${t.nom}` : `Nou tutor/a de ${empresa.nom}`,
      intro: "Cada tutor/a és una fila de la pestanya <strong>import_empresa</strong>. En afegir-ne un, es duplica la fila de l'empresa amb les dades del tutor/a nou.",
      valores: t || {},
      campos: [
        { clave: 'nom', titulo: 'Nom i cognoms', requerido: true, completo: true },
        { clave: 'carrec', titulo: 'Càrrec' },
        { clave: 'email', titulo: 'Correu electrònic', tipo: 'email', requerido: true },
        { clave: 'telefon', titulo: 'Telèfon', tipo: 'tel' },
      ],
      alGuardar: async (v) => {
        await D.desar('Tutors', { ...(t || {}), ...v, tipus: 'Empresa', empresa_id: empresa.id });
        C.aviso('Tutor/a desat a import_empresa'); App.refrescar();
      },
      alBorrar: t ? async () => { await D.esborrar('Tutors', t.id); C.aviso('Tutor/a eliminat'); App.refrescar(); } : null,
    });
  };

  // ======================= ALUMNAT (pestanya del cicle + form_alumnat) =======================
  const SI_NO = ['Sí', 'No'];
  const NIVELLS = ['Cap', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'Nadiu'];
  const campsFormulari = (amb) => {
    const req = (k) => Llibre.FORM_OBLIGATORIS.includes(k);
    return [
      { tipo: 'seccio', titulo: 'Dades personals' },
      { clave: 'form_nom', titulo: 'Nom', requerido: true },
      { clave: 'form_cognoms', titulo: 'Cognoms', requerido: true },
      ...(amb.cicle ? [
        { clave: 'cicle', titulo: 'Cicle', tipo: 'select', requerido: true, opciones: Regles.CODIS_CICLE },
        { clave: 'grup', titulo: 'Grup', ayuda: 'Ex.: DAW2A' },
      ] : []),
      { clave: 'dni', titulo: 'DNI/NIF (amb lletra 12345678A)', requerido: req('dni') },
      { clave: 'data_naixement', titulo: 'Data de naixement', tipo: 'date', requerido: req('data_naixement') },
      { clave: 'adreca', titulo: 'Adreça', requerido: req('adreca'), completo: true },
      { clave: 'codi_postal', titulo: 'Codi postal', requerido: req('codi_postal') },
      { clave: 'poblacio', titulo: 'Població', requerido: req('poblacio') },
      { clave: 'telefon', titulo: 'Telèfon (important per a les ofertes)', tipo: 'tel', requerido: req('telefon') },
      { clave: 'mail_personal', titulo: "Correu habitual (que no sigui el de l'ITB)", tipo: 'email', requerido: req('mail_personal') },
      { tipo: 'seccio', titulo: 'Situació' },
      { clave: 'dnie', titulo: 'Tens DNIe o certificat digital?', tipo: 'select', opciones: SI_NO, requerido: req('dnie') },
      { clave: 'alta_ss', titulo: "Estàs d'alta a la Seguretat Social per alguna feina?", tipo: 'select', opciones: SI_NO, requerido: req('alta_ss') },
      { clave: 'prestacio', titulo: 'Cobres alguna prestació (incapacitat, orfandat, atur…)?', tipo: 'select', opciones: SI_NO, requerido: req('prestacio') },
      { clave: 'nuss', titulo: 'Núm. de la Seguretat Social (NUSS)', requerido: req('nuss') },
      { clave: 'estudis_actuals', titulo: 'Estudis actuals', requerido: req('estudis_actuals') },
      { clave: 'estudis_procedencia', titulo: 'Estudis de procedència (aprovats)', requerido: req('estudis_procedencia') },
      { tipo: 'seccio', titulo: 'Preferències' },
      { clave: 'tipus_practiques', titulo: 'Quin tipus de pràctiques prefereixes?', lista: ['Dual', 'FCT intensiva', 'Indiferent'], requerido: req('tipus_practiques') },
      { clave: 'nivell_catala', titulo: 'Nivell acreditat de català', tipo: 'select', opciones: NIVELLS, requerido: req('nivell_catala') },
      { clave: 'nivell_castella', titulo: 'Nivell acreditat de castellà', tipo: 'select', opciones: NIVELLS, requerido: req('nivell_castella') },
      { clave: 'nivell_angles', titulo: "Nivell acreditat d'anglès", tipo: 'select', opciones: NIVELLS, requerido: req('nivell_angles') },
      { clave: 'altres_idiomes', titulo: 'Altres idiomes' },
      { clave: 'desplacament', titulo: 'Mitjà de desplaçament', lista: ['Transport públic', 'Cotxe', 'Moto', 'Bicicleta', 'A peu'], requerido: req('desplacament') },
      { clave: 'tasques', titulo: 'Preferència de tasques durant les pràctiques', tipo: 'textarea' },
      { clave: 'empresa_coneguda', titulo: 'Coneixes alguna empresa on fer les pràctiques? (nom i persona de contacte)', tipo: 'textarea' },
      { clave: 'borsa_treball', titulo: "T'agradaria estar a la borsa de treball del centre?", tipo: 'select', opciones: SI_NO, requerido: req('borsa_treball') },
      { tipo: 'seccio', titulo: 'Protecció de dades' },
      { clave: 'proteccio_dades', titulo: 'Informació sobre la protecció de dades', tipo: 'select', opciones: ['Accepto'], requerido: req('proteccio_dades'), completo: true },
      { clave: 'guia_proteccio', titulo: 'Has llegit la guia de protecció de dades de students.itb.cat?', tipo: 'select', opciones: ["L'he llegida"], requerido: req('guia_proteccio'), completo: true },
    ];
  };
  V.campsAltaAlumne = () => campsFormulari({});

  /** Omplir o modificar el formulari (form_alumnat) d'un alumne/a de les pestanyes dels cicles (admin o el mateix alumne/a). */
  V.formAlumne = (a) => {
    C.formulario({
      titulo: `Formulari de ${D.nomAlumne(a)}`,
      intro: `Es desa a la pestanya <strong>form_alumnat</strong> (resposta de ${esc(a.email)}). La fila de la pestanya del cicle no es canvia.`,
      valores: a,
      campos: campsFormulari({}),
      textoGuardar: 'Desa el formulari',
      alGuardar: async (v) => { await D.desar('Alumnes', { id: a.id, ...v }); C.aviso('Formulari desat'); App.refrescar(); },
    });
  };

  // ======================= CALENDARI ESCOLAR (pestanya Festius) =======================
  const festiusPerData = () => {
    const m = {};
    D.taula('Festius').forEach((f) => { if (f.data) m[U.iso(f.data)] = f; });
    return m;
  };

  const formFestiu = (f) => C.formulario({
    titulo: f ? 'Edita el dia' : 'Nou dia sense activitat',
    valores: f || { tipus: 'Festiu' },
    campos: [
      { clave: 'data', titulo: 'Data', tipo: 'date', requerido: true },
      { clave: 'tipus', titulo: 'Tipus', tipo: 'select', opciones: Regles.TIPUS_FESTIU, requerido: true },
      { clave: 'descripcio', titulo: 'Descripció', completo: true, ayuda: 'Ex.: Nadal, Setmana Santa, festa local…' },
    ],
    alGuardar: async (v) => { await D.desar('Festius', { ...(f || {}), ...v }); C.aviso('Dia desat'); App.refrescar(); },
    alBorrar: f ? async () => { await D.esborrar('Festius', f.id); C.aviso('Dia eliminat'); App.refrescar(); } : null,
  });

  V.festius = (el) => {
    const fs = D.taula('Festius');
    el.innerHTML = `<p class="intro">Dies que no es treballa a les pràctiques (pestanya <strong>Festius</strong>). Els calendaris dels acords se'ls salten automàticament.
      Afegeix també els períodes de vacances dia a dia o amb «+ Període».</p><div id="t-festius"></div>`;
    C.tabla(el.querySelector('#t-festius'), {
      id: 'festius', filas: fs, exportar: 'festius', ordenInicial: { clave: 'data', dir: 1 },
      buscar: (f) => `${f.descripcio} ${f.tipus}`,
      filtros: [{ titulo: 'Tipus', clave: 'tipus', opciones: Regles.TIPUS_FESTIU }],
      alClicar: (f) => formFestiu(f),
      vacio: 'Encara no hi ha cap dia. Afegeix els festius i les vacances del curs.',
      columnas: [
        { clave: 'data', titulo: 'Data', html: (f) => esc(U.fmtFecha(f.data)), texto: (f) => f.data },
        { clave: 'dia', titulo: 'Dia', texto: (f) => (U.fecha(f.data) ? U.fecha(f.data).toLocaleDateString('ca-ES', { weekday: 'long' }) : '') },
        { clave: 'tipus', titulo: 'Tipus', html: (f) => `<span class="dia-mostra dia-${classeTipus(f.tipus)}"></span> ${esc(f.tipus)}`, texto: (f) => f.tipus },
        { clave: 'descripcio', titulo: 'Descripció' },
      ],
    });
  };
  V.festius.acciones = () => [
    { texto: '+ Període', accion: () => C.formulario({
      titulo: 'Nou període sense activitat',
      intro: 'Es crea un dia per a cada data del període (de dilluns a divendres).',
      valores: { tipus: 'Vacances' },
      campos: [
        { clave: 'des_de', titulo: 'Des del', tipo: 'date', requerido: true },
        { clave: 'fins_a', titulo: 'Fins al', tipo: 'date', requerido: true },
        { clave: 'tipus', titulo: 'Tipus', tipo: 'select', opciones: Regles.TIPUS_FESTIU, requerido: true },
        { clave: 'descripcio', titulo: 'Descripció', completo: true },
      ],
      alGuardar: async (v) => {
        const ja = festiusPerData();
        const dies = rang(v.des_de, v.fins_a).filter((d) => !esCapDeSetmana(d) && !ja[d]);
        if (dies.length > 60) throw new Error('El període és massa llarg (màxim 60 dies laborables)');
        for (const d of dies) await D.desar('Festius', { data: d, tipus: v.tipus, descripcio: v.descripcio });
        C.aviso(`${dies.length} dia(es) afegit(s)`); App.refrescar();
      },
    }) },
    { texto: '+ Dia', accion: () => formFestiu() },
  ];

  // ======================= CALENDARI DE L'ACORD =======================
  const DIES_SETMANA = [['1', 'Dl'], ['2', 'Dt'], ['3', 'Dc'], ['4', 'Dj'], ['5', 'Dv'], ['6', 'Ds']];
  const MESOS = ['Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny', 'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre'];
  const classeTipus = (t) => ({ Festiu: 'festiu', Vacances: 'vacances', 'Festiu no laboral': 'nolaboral' }[t] || 'festiu');
  const esCapDeSetmana = (d) => { const x = U.fecha(d).getDay(); return x === 0 || x === 6; };
  const mesDies = (d, n) => { const x = U.fecha(d); x.setDate(x.getDate() + n); return U.iso(x); };
  function rang(des, fins) {
    const out = [];
    for (let d = U.iso(des); d && d <= U.iso(fins) && out.length < 800; d = mesDies(d, 1)) out.push(d);
    return out;
  }
  const textDies = (mapa) => Object.keys(mapa).filter((d) => mapa[d] > 0).sort().map((d) => `${d}=${mapa[d]}`).join(';');
  const mapaDies = (txt) => { const m = {}; Regles.diesCalendari(txt).forEach((d) => { m[d.data] = d.hores; }); return m; };
  const mapaLliures = (txt) => { const m = {}; Regles.diesLliures(txt).forEach((d) => { m[d.data] = d.tipus; }); return m; };
  const textLliures = (mapa) => Object.keys(mapa).filter((d) => mapa[d]).sort().map((d) => `${d}=${mapa[d]}`).join(';');
  // Dies sense pràctiques: els del calendari escolar i els propis de l'acord (vacances de l'empresa, festius locals...)
  const lliuresDe = (propis) => {
    const m = festiusPerData();
    Object.keys(propis || {}).forEach((d) => { m[d] = { data: d, tipus: propis[d], descripcio: "Propi d'aquest acord", propi: true }; });
    return m;
  };

  /** Calendari proposat: a partir de la data d'inici, els dies triats de la setmana, saltant festius, fins a les hores totals. */
  function generar({ inici, hores_totals: total, hores_dia: hd, dies_setmana: ds, lliures }) {
    const festius = lliuresDe(lliures);
    const setmana = String(ds || '1;2;3;4;5').split(';');
    const mapa = {};
    let acumulat = 0;
    for (let d = U.iso(inici), i = 0; d && acumulat < Number(total) && i < 800; d = mesDies(d, 1), i++) {
      if (!setmana.includes(String(U.fecha(d).getDay())) || festius[d]) continue;
      mapa[d] = Number(hd);
      acumulat += Number(hd);
    }
    return mapa;
  }

  const calendariDe = (practicaId) => D.taula('Calendaris').find((c) => c.practica_id === practicaId) || null;
  V.calendariDe = calendariDe;
  V.chipCalendari = (practicaId) => {
    const c = calendariDe(practicaId);
    if (!c) return C.chip('Sense calendari', 'neutro');
    return c.estat === 'Acceptat' ? C.chip('Calendari acceptat', 'ok') : c.estat === 'Proposat' ? C.chip('Calendari per acceptar', 'aviso') : C.chip('Calendari en preparació', 'info');
  };

  /** Graella de mesos com el model del centre: cada dia amb les hores o el tipus de festiu. */
  function graella(mapa, desDe, finsA, editable, propis) {
    const festius = lliuresDe(propis);
    const ini = U.fecha(desDe), fi = U.fecha(finsA);
    let html = '';
    for (let y = ini.getFullYear(), m = ini.getMonth(); y < fi.getFullYear() || (y === fi.getFullYear() && m <= fi.getMonth()); m === 11 ? (m = 0, y++) : m++) {
      const primer = new Date(y, m, 1);
      const offset = (primer.getDay() + 6) % 7; // dilluns = 0
      const diesMes = new Date(y, m + 1, 0).getDate();
      let cel = '<span class="cap">Dl</span><span class="cap">Dt</span><span class="cap">Dc</span><span class="cap">Dj</span><span class="cap">Dv</span><span class="cap">Ds</span><span class="cap">Dg</span>';
      cel += '<span></span>'.repeat(offset);
      let horesMes = 0;
      for (let n = 1; n <= diesMes; n++) {
        const d = `${y}-${String(m + 1).padStart(2, '0')}-${String(n).padStart(2, '0')}`;
        const f = festius[d];
        const h = mapa[d] || 0;
        horesMes += h;
        const classe = f ? `dia-${classeTipus(f.tipus)}` : h ? `dia-h${Regles.HORES_DIA.includes(h) ? h : 'x'}` : esCapDeSetmana(d) ? 'dia-cap' : '';
        const tip = f ? `${f.tipus}${f.descripcio ? `: ${f.descripcio}` : ''}` : h ? `${h} hores` : '';
        const clicable = editable && (!f || f.propi);
        cel += clicable
          ? `<button type="button" class="dia ${classe}${f && f.propi ? ' dia-propi' : ''}" data-dia="${d}" ${tip ? `data-tip="${esc(tip)}"` : ''} aria-label="${n} ${MESOS[m]}: ${h ? `${h} hores` : 'sense pràctiques'}">${n}</button>`
          : `<span class="dia ${classe}${f && f.propi ? ' dia-propi' : ''}" ${tip ? `data-tip="${esc(tip)}"` : ''}>${n}</span>`;
      }
      html += `<div class="mes"><h4>${MESOS[m]} ${y} <small class="tenue">${horesMes ? `${horesMes} h` : ''}</small></h4><div class="dies">${cel}</div></div>`;
    }
    return `<div class="calendari-mesos">${html}</div>`;
  }
  const llegenda = () => `<ul class="llegenda-calendari">
    <li><span class="dia-mostra dia-festiu"></span>Festiu</li><li><span class="dia-mostra dia-vacances"></span>Vacances</li>
    <li><span class="dia-mostra dia-nolaboral"></span>Festiu no laboral</li>
    <li><span class="dia-mostra dia-vacances dia-propi"></span>Amb vora: vacances o festiu propi d'aquest acord</li>
    ${Regles.HORES_DIA.map((h) => `<li><span class="dia-mostra dia-h${h}"></span>Centre de treball ${h} hores</li>`).join('')}</ul>`;

  let esborrany = null; // { practicaId, dies (mapa), hores_totals, hores_dia, dies_setmana, inici }

  V.calendari = (el, practicaId) => {
    const p = D.perId('Practiques', practicaId);
    if (!p) { el.innerHTML = "<p>No s'ha trobat l'acord.</p>"; return; }
    const a = D.perId('Alumnes', p.alumne_id) || {};
    App.titol(`Calendari · ${D.nomAlumne(a)}`);
    const c = calendariDe(p.id);
    const bloquejat = c && c.estat === 'Acceptat';
    const potEditar = esInstitut() || rol() === 'empresa';
    const part = rol() === 'empresa' ? 'empresa' : 'institut';
    if (!esborrany || esborrany.practicaId !== p.id) {
      esborrany = {
        practicaId: p.id, dies: mapaDies(c ? c.dies : ''), lliures: mapaLliures(c ? c.dies_lliures : ''), mode: 'hores',
        hores_totals: (c && c.hores_totals) || p.hores_totals || Regles.HORES_PER_DEFECTE[Object.keys(Regles.HORES_PER_DEFECTE).find((x) => (p.modalitat || '').indexOf(x) === 0)] || '',
        hores_dia: (c && c.hores_dia) || '5', dies_setmana: (c && c.dies_setmana) || '1;2;3;4;5',
        inici: (c && c.data_inici) || p.data_inici || U.iso(U.hoy()), canviat: false,
      };
    }
    const e = esborrany;
    const r = Regles.resumCalendari(textDies(e.dies));
    const nPropis = Object.keys(e.lliures).length;
    const total = Number(e.hores_totals) || 0;
    // La graella va del primer al darrer dia amb hores o marcat com a vacances/festiu propi (o des de la data d'inici)
    const extrems = [r.inici, r.fi, ...Object.keys(e.lliures), U.iso(e.inici)].filter(Boolean).sort();
    const desDe = extrems[0] || U.iso(U.hoy());
    const finsA = extrems[extrems.length - 1] > desDe ? extrems[extrems.length - 1] : mesDies(desDe, 90);
    const acceptat = (qui) => (c && c[`acceptat_${qui}`] ? `${C.chip('Acceptat', 'ok')} <small class="tenue">${esc(U.fmtFecha(c[`acceptat_${qui}`]))}</small>` : C.chip('Pendent', 'aviso'));
    const tornar = rol() === 'admin' ? `#/alumne/${a.id}` : rol() === 'empresa' ? '#/alumnat-empresa' : rol() === 'alumne' ? '#/el-meu-acord' : '#/el-meu-alumnat';
    el.innerHTML = `
      <p class="migas"><a href="${tornar}">Torna</a> › Calendari de l'acord</p>
      <div class="cabecera-ficha">
        <div>${V.chipCalendari(p.id)} <span class="tenue">${esc(D.nomAlumne(a))} · ${esc(p.empresa_nom || D.nomEmpresa(p.empresa_id))} · ${esc(p.modalitat || '')}</span></div>
        <div class="acciones">
          ${potEditar && e.canviat ? '<button type="button" class="boton" id="b-desa">Desa els canvis</button>' : ''}
          ${potEditar && c && !e.canviat && !(c[`acceptat_${part}`]) ? `<button type="button" class="boton" id="b-accepta">Accepta el calendari (${part === 'empresa' ? 'empresa' : 'institut'})</button>` : ''}
          ${potEditar && c && !e.canviat && c[`acceptat_${part}`] ? '<button type="button" class="boton secundario" id="b-retira">Retira la meva acceptació</button>' : ''}
        </div>
      </div>
      ${bloquejat ? `<div class="nota nota-ok"><strong>Calendari acceptat per l'empresa i l'institut.</strong> Les seves dates són les de l'acord.
        ${potEditar ? " Si hi ha algun canvi durant les pràctiques, es pot modificar: llavors l'empresa i l'institut l'han de tornar a acceptar." : ''}</div>
        ${V.avisDrive("Aquí el calendari acceptat es pujarà a la carpeta de Drive de l'acord.")}` : ''}
      ${!bloquejat && c && c.estat === 'Proposat' ? `<div class="nota nota-aviso">Falta que ${c.acceptat_empresa ? "l'institut" : "l'empresa"} l'accepti. Qualsevol canvi treu les acceptacions.</div>` : ''}
      ${!bloquejat && c && Number(c.modificacions) ? `<div class="nota nota-aviso">Calendari modificat després d'haver-se acceptat (${esc(c.modificacions)} ${Number(c.modificacions) === 1 ? 'vegada' : 'vegades'}). L'empresa i l'institut l'han de tornar a acceptar; mentrestant l'acord manté les dates de l'últim calendari acceptat.</div>` : ''}
      ${e.canviat ? `<div class="nota nota-aviso">Tens canvis sense desar.${bloquejat ? " En desar-los, el calendari s'haurà de tornar a acceptar." : ''}</div>` : ''}
      <div class="rejilla-2">
        ${C.tarjeta('Resum', C.ficha([
          ['Hores totals', esc(total || '—')], ['Hores planificades', esc(r.hores)], ['Hores pendents', `<span class="${total && total - r.hores > 0 ? 'alerta-text' : ''}">${esc(total ? total - r.hores : '—')}</span>`],
          ['Total de dies', esc(r.dies)], ["Data d'inici", esc(U.fmtFecha(r.inici))], ['Data de fi', esc(U.fmtFecha(r.fi))],
          ['Vacances i festius propis', esc(nPropis ? `${nPropis} dia(es)` : '—')],
          ['Empresa', acceptat('empresa')], ['Institut', acceptat('institut')],
        ]))}
        ${potEditar ? C.tarjeta('Prepara el calendari', `
          <div class="rejilla-campos form-calendari">
            <label class="campo"><span>Hores totals</span><input type="number" id="k-total" min="1" step="1" value="${esc(e.hores_totals)}"></label>
            <label class="campo"><span>Hores per dia</span><select id="k-hd">${Regles.HORES_DIA.map((h) => `<option ${String(h) === String(e.hores_dia) ? 'selected' : ''}>${h}</option>`).join('')}</select></label>
            <label class="campo"><span>Data d'inici</span><input type="date" id="k-inici" value="${esc(U.iso(e.inici))}"></label>
            <fieldset class="campo completo"><legend>Dies de la setmana</legend><div class="checks">${DIES_SETMANA.map(([v, t]) => `<label class="check"><input type="checkbox" name="k-ds" value="${v}" ${e.dies_setmana.split(';').includes(v) ? 'checked' : ''}> ${t}</label>`).join('')}</div></fieldset>
          </div>
          <fieldset class="campo completo"><legend>En clicar un dia</legend><div class="checks">${[['hores', `Canvia les hores (${Regles.HORES_DIA.join(', ')} o cap)`], ...Regles.TIPUS_FESTIU.map((t) => [t, `Marca'l com a ${t.toLowerCase()}`])].map(([v, t]) => `<label class="check"><input type="radio" name="k-mode" value="${esc(v)}" ${e.mode === v ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div></fieldset>
          <p class="tenue">«Genera» omple els dies a partir de la data d'inici fins a arribar a les hores totals, saltant els festius del calendari escolar i les vacances i festius propis d'aquest acord.
          Per afegir vacances o festius només d'aquest acord, tria-ho a «En clicar un dia» i clica els dies (un altre clic el treu). Els festius del calendari escolar no es poden treure des d'aquí.</p>`,
          '<button type="button" class="boton secundario" id="b-genera">Genera</button>') : C.tarjeta('Calendari', `<p class="tenue">${rol() === 'alumne' ? "El calendari el preparen l'empresa i l'institut." : 'Només el poden modificar l\'empresa i l\'institut.'}</p>`)}
      </div>
      <section class="tarjeta"><header><h2>Dies de pràctiques</h2></header>${llegenda()}${graella(e.dies, desDe, finsA, potEditar, e.lliures)}</section>`;

    if (!potEditar) return;
    const llegirControls = () => {
      e.hores_totals = el.querySelector('#k-total').value;
      e.hores_dia = el.querySelector('#k-hd').value;
      e.inici = el.querySelector('#k-inici').value;
      e.dies_setmana = [...el.querySelectorAll('input[name=k-ds]:checked')].map((x) => x.value).join(';');
      e.mode = (el.querySelector('input[name=k-mode]:checked') || {}).value || 'hores';
    };
    el.querySelectorAll('input[name=k-mode]').forEach((r2) => { r2.onchange = () => { e.mode = r2.value; }; });
    el.querySelector('#b-genera').onclick = () => {
      llegirControls();
      if (!(Number(e.hores_totals) > 0)) { C.aviso('Indica les hores totals', 'error'); return; }
      if (!e.inici) { C.aviso("Indica la data d'inici", 'error'); return; }
      if (!e.dies_setmana) { C.aviso('Marca almenys un dia de la setmana', 'error'); return; }
      e.dies = generar(e);
      e.canviat = true;
      App.refrescar();
    };
    el.querySelectorAll('[data-dia]').forEach((b) => {
      b.onclick = () => {
        llegirControls();
        const d = b.dataset.dia;
        if (e.mode !== 'hores') {
          // Vacances o festiu propi: el dia deixa de tenir hores (un altre clic amb el mateix tipus el treu)
          if (e.lliures[d] === e.mode) delete e.lliures[d]; else { e.lliures[d] = e.mode; delete e.dies[d]; }
          e.canviat = true;
          App.refrescar();
          return;
        }
        if (e.lliures[d]) { delete e.lliures[d]; e.canviat = true; App.refrescar(); return; }
        const opcions = [0, ...Regles.HORES_DIA];
        const ara = e.dies[b.dataset.dia] || 0;
        const seg = opcions[(opcions.indexOf(ara) + 1) % opcions.length] ?? 0;
        if (seg) e.dies[b.dataset.dia] = seg; else delete e.dies[b.dataset.dia];
        e.canviat = true;
        App.refrescar();
      };
    });
    const desa = async (extra) => {
      const desat = await D.desar('Calendaris', {
        ...(c ? { id: c.id } : {}), practica_id: p.id, hores_totals: e.hores_totals, hores_dia: e.hores_dia,
        dies_setmana: e.dies_setmana, dies: textDies(e.dies), dies_lliures: textLliures(e.lliures), ...extra,
      });
      esborrany = null;
      return desat;
    };
    const bd = el.querySelector('#b-desa');
    if (bd) bd.onclick = async () => { try { llegirControls(); await desa({}); C.aviso('Calendari desat'); App.refrescar(); } catch (err) { C.aviso(err.message, 'error'); } };
    const ba = el.querySelector('#b-accepta');
    if (ba) ba.onclick = async () => {
      if (!confirm("Acceptar el calendari? Quan l'acceptin l'empresa i l'institut, les seves dates passaran a ser les de l'acord.")) return;
      try {
        const k = await desa({ accepta: 'Sí' });
        if (k && k.estat === 'Acceptat') {
          C.ventana('Calendari acceptat', `<p>L'empresa i l'institut han acceptat el calendari. Si més endavant es modifica, l'hauran de tornar a acceptar.</p>
            <p>L'acord passa a tenir aquestes dates: del <strong>${esc(U.fmtFecha(k.data_inici))}</strong> al <strong>${esc(U.fmtFecha(k.data_fi))}</strong>.</p>
            ${V.avisDrive("Aquí el calendari acceptat es pujarà a la carpeta de Drive de l'acord.")}`);
        } else C.aviso("Calendari acceptat. Falta l'acceptació de l'altra part.");
        App.refrescar();
      } catch (err) { C.aviso(err.message, 'error'); }
    };
    const br = el.querySelector('#b-retira');
    if (br) br.onclick = async () => { try { await desa({ accepta: 'No' }); C.aviso('Acceptació retirada'); App.refrescar(); } catch (err) { C.aviso(err.message, 'error'); } };
  };

  // ======================= SEGUIMENT DE L'ACORD =======================
  const PARTS = [['alumne', 'Alumne/a'], ['empresa', 'Empresa'], ['institut', 'Institut']];
  const DOCS = [['ref05', 'REF 05'], ['ref06', 'REF 06']];
  const signats = (p) => Llibre.CAMPS_SIGNATURES.filter((k) => p[k]).length;
  V.resumDocumentacio = (p) => {
    const a = D.perId('Alumnes', p.alumne_id) || {};
    const n = signats(p) + (a.alta_sbid === 'Sí' ? 1 : 0);
    const total = Llibre.CAMPS_SIGNATURES.length + 1;
    return C.chip(`${n}/${total}`, n === total ? 'ok' : n ? 'aviso' : 'neutro');
  };

  /** Targeta de control: alta a sBID, REF 05 i REF 06 signats per les 3 parts, calendari i carpeta de Drive. */
  V.seguimentAcord = (p, editable) => {
    const a = D.perId('Alumnes', p.alumne_id) || {};
    const check = (clau, valor, text) => (editable
      ? `<label class="check"><input type="checkbox" data-control="${clau}" data-acord="${p.id}" ${valor ? 'checked' : ''}> ${text}</label>`
      : `<span>${valor ? '✓' : '○'} ${text}</span>`);
    const totSignat = signats(p) === Llibre.CAMPS_SIGNATURES.length;
    return `<div class="seguiment-acord">
      <div class="fila-control"><strong>Alta a sBID</strong> ${check('alta_sbid', a.alta_sbid === 'Sí', a.alta_sbid === 'Sí' ? "L'alumne/a és d'alta" : "Pendent d'alta")}</div>
      ${DOCS.map(([doc, nom]) => `<div class="fila-control"><strong>${nom} signat</strong>
        ${PARTS.map(([part, t]) => { const k = `${doc}_${part}`; return check(k, p[k], `${t}${p[k] ? ` <small class="tenue">${esc(U.fmtFecha(p[k]))}</small>` : ''}`); }).join(' ')}</div>`).join('')}
      <div class="fila-control"><strong>Calendari</strong> ${V.chipCalendari(p.id)} <a href="#/calendari/${p.id}">${editable || rol() === 'empresa' ? 'Obre el calendari' : 'Consulta el calendari'}</a></div>
      ${V.avisDrive(totSignat
    ? "Els documents estan signats per les 3 parts: aquí es pujaran a la carpeta de Drive de l'acord."
    : "Aquí hi haurà l'enllaç a la carpeta de Drive de l'acord, on es guardaran el calendari acceptat i els documents signats.")}
    </div>`;
  };
  /** Activa les caselles de la targeta de seguiment. */
  V.activarSeguimentAcord = (el) => {
    el.querySelectorAll('[data-control]').forEach((ch) => {
      ch.onchange = async () => {
        const p = D.perId('Practiques', ch.dataset.acord);
        try {
          if (ch.dataset.control === 'alta_sbid') await D.desar('Alumnes', { id: p.alumne_id, alta_sbid: ch.checked ? 'Sí' : 'No' });
          else await D.desar('Practiques', { id: p.id, [ch.dataset.control]: ch.checked ? U.iso(U.hoy()) : '' });
          C.aviso('Seguiment de l\'acord desat');
        } catch (err) { C.aviso(err.message, 'error'); }
        App.refrescar();
      };
    });
  };

  // ======================= EL MEU ACORD (alumne/a) =======================
  V.elMeuAcord = (el) => {
    const jo = D.taula('Alumnes')[0];
    const p = jo && D.practicaActual(jo.id);
    if (!p) {
      el.innerHTML = `<p class="intro">Encara no tens cap acord de pràctiques. Quan coordinació el creï, el veuràs aquí.</p>
        <p><a href="#/ofertes-alumne">Mira les ofertes per al teu cicle</a></p>`;
      return;
    }
    const te = D.perId('Tutors', p.tutor_empresa_id);
    const k = calendariDe(p.id);
    el.innerHTML = `
      <div class="rejilla-2">
        ${C.tarjeta("L'acord", C.ficha([
          ['Empresa', esc(p.empresa_nom || D.nomEmpresa(p.empresa_id))], ['Modalitat', C.chip(p.modalitat)],
          ['Dates', `${esc(U.fmtFecha(p.data_inici))} – ${esc(U.fmtFecha(p.data_fi))}`],
          ["Tutor/a de l'institut", esc(D.nomTutor(p.tutor_centre_id))],
          ["Tutor/a d'empresa", esc([te ? te.nom : p.tutor_empresa_nom, te ? te.email : p.tutor_empresa_email].filter(Boolean).join(' · '))],
          ['Calendari', `${V.chipCalendari(p.id)} <a href="#/calendari/${p.id}">Consulta'l</a>${k && k.estat === 'Acceptat' ? ` <small class="tenue">${esc(k.total_dies)} dies · ${esc(k.hores_planificades)} hores</small>` : ''}`],
        ]))}
        ${C.tarjeta('Documentació i seguiment', V.seguimentAcord(p, false))}
      </div>
      ${C.tarjeta('Seguiment mensual', V.graellaSeguiment(jo, false))}`;
  };

  // ======================= AVÍS EN CREAR UN ACORD =======================
  V.avisNouAcord = (p) => {
    const a = D.darrerAcord;
    const correu = a && a.enviat
      ? `<p>S'ha enviat el correu de l'acord a ${a.total} adreça(es) (alumne/a i empresa).</p>`
      : a ? `<p>${a.destinataris.length ? `Amb el full de Google connectat, s'enviaria aquest correu a <strong>${a.destinataris.map(esc).join(', ')}</strong>.` : "No hi ha cap correu de l'alumne/a ni de l'empresa per avisar."}</p>
        <p class="tenue">Mode demostració: no s'ha enviat cap correu.</p>
        <div class="correu"><p><strong>Assumpte:</strong> ${esc(a.assumpte)}</p><pre>${esc(a.cos)}</pre></div>` : '';
    C.ventana('Acord creat', `${correu}
      ${V.avisDrive("Aquí es crearà la carpeta de Drive de l'acord, on es guardaran el calendari acceptat i els documents signats.")}
      <p><a class="boton" href="#/calendari/${esc(p.id)}" data-cerrar>Prepara el calendari</a></p>`);
  };
})();
