/* Alumnat, pràctiques i seguiment (admin), vista del tutor/a d'empresa i de l'alumne/a. */
window.Vistes = window.Vistes || {};

(() => {
  const { esc } = U;
  const V = window.Vistes;
  const rol = () => (D.usuari || {}).rol;
  const ESTATS_PRACTICA = ["Pendent d'inici", 'En curs', 'Finalitzada', 'Cancel·lada'];
  const TIPUS_SEGUIMENT = ['Trucada', 'Correu', 'Visita presencial', 'Reunió en línia', "Informe del tutor/a d'empresa"];

  // ---------- Formularis ----------
  // L'alumnat viu a la pestanya del seu cicle (SMX, ASIX, DAM, DAMv, DAWe, A3D) del full de coordinació.
  const FLAGS = [['dossier', 'Dossier'], ['repeteix', 'Repeteix'], ['abandona', 'Abandona'], ['digital', 'Digital'], ['alumne_2n', 'Alumne 2n'],
    ['info_alum', 'Info alum'], ['docs_dig', 'DOCs DIG'], ['alta_sbid', 'Alta SBID']];
  V.FLAGS_ALUMNE = FLAGS;
  // Estats de l'alumne/a (columna «Estat» de la pestanya del cicle)
  const ESTATS_FULL = ['Pendent', 'Pendent NUSS', 'Dual Intensiva', 'Dual General', 'Dual General - Projecte Innovació',
    'Dual General - Erasmus+', 'Exempt', 'Renuncia', 'Renuncia Proposta'];
  V.ESTATS_FULL = ESTATS_FULL;
  // Desplegable d'estats (si la fila ja en té un altre, també surt perquè no es perdi)
  const opcionsEstat = (actual) => (actual && !ESTATS_FULL.includes(actual) ? [...ESTATS_FULL, actual] : ESTATS_FULL);
  V.formAlumne = (a) => {
    const nou = !a;
    const valors = { ...(a || {}) };
    valors._flags = FLAGS.filter(([k]) => (a || {})[k] === 'Sí').map(([k]) => k).join(';');
    C.formulario({
      titulo: nou ? 'Nou alumne/a' : `Edita ${D.nomAlumne(a)}`,
      intro: `Es desa a la pestanya del cicle al full de coordinació. ${nou ? '' : 'Les dades personals (DNI, telèfon, adreça…) surten del formulari de l\'alumnat (form_alumnat) i no es canvien des d\'aquí.'}`,
      valores: valors,
      campos: [
        { clave: 'nom', titulo: 'Alumne/a (nom i cognoms)', requerido: true, completo: true },
        { clave: 'email', titulo: 'Correu', tipo: 'email', requerido: true, ayuda: "És el correu amb què l'alumne/a entra al portal i el que es busca a form_alumnat." },
        ...(nou ? [{ clave: 'cicle', titulo: 'Cicle', tipo: 'select', opciones: D.cicles(), requerido: true }] : []),
        { clave: 'grup', titulo: 'Grup' },
        { clave: 'modalitat', titulo: 'Estat', tipo: 'select', opciones: opcionsEstat(valors.modalitat) },
        { clave: 'tutor_centre_id', titulo: 'Tutor/a', tipo: 'select', opciones: D.tutorsCentre().map((t) => ({ valor: t.id, texto: t.nom })) },
        { clave: '_flags', titulo: 'Marques', tipo: 'checks', opciones: FLAGS.map(([valor, texto]) => ({ valor, texto })), completo: true },
        { clave: 'ras1', titulo: 'RAs1 no superats', tipo: 'number', min: 0 },
        { clave: 'ras2', titulo: 'RAs2 no superats', tipo: 'number', min: 0 },
        { clave: 'nota', titulo: 'Nota', tipo: 'number', min: 0, max: 10 },
        { clave: 'faltes', titulo: 'Faltes', tipo: 'number', min: 0 },
        { clave: 'projecte_empresa', titulo: 'Projecte innovació: empresa' },
        { clave: 'projecte_nom', titulo: 'Projecte innovació: nom' },
        { clave: 'contactes_empresa', titulo: 'Contactes empresa', completo: true },
        { clave: 'cv_url', titulo: 'Enllaç al CV', tipo: 'url' },
        { clave: 'observacions', titulo: 'Observacions internes (portal)', tipo: 'textarea' },
      ],
      alGuardar: async (v) => {
        const { _flags, ...dades } = v;
        const marcades = String(_flags || '').split(';');
        FLAGS.forEach(([k]) => { dades[k] = marcades.includes(k) ? 'Sí' : 'No'; });
        const d = await D.desar('Alumnes', { ...(a || {}), ...dades });
        C.aviso(nou ? 'Alumne/a afegit a la pestanya del cicle' : 'Canvis desats');
        if (nou) location.hash = `#/alumne/${d.id}`; else App.refrescar();
      },
      alBorrar: nou ? null : async () => {
        if (!confirm(`S'esborrarà la fila de ${D.nomAlumne(a)} de la pestanya ${a.cicle} del full de coordinació. Continuar?`)) return;
        await D.esborrar('Alumnes', a.id); C.aviso('Alumne/a eliminat'); location.hash = '#/alumnat';
      },
      textoBorrar: 'Esborra la fila',
    });
  };

  // Tutors d'empresa d'una empresa: primer el/la del formulari d'empreses (import_empresa)
  const ORDRE_ORIGEN = { import_empresa: 0, cicle: 1, portal: 2 };
  const tutorsDeLEmpresa = (empresaId) => U.ordenar(D.taula('Tutors').filter((t) => t.tipus === 'Empresa' && empresaId && t.empresa_id === empresaId),
    (t) => `${ORDRE_ORIGEN[t._origen] ?? 3}-${t.nom}`);
  const opcioTutorEmpresa = (t) => ({ valor: t.id, texto: `${t.nom}${t.email ? ` · ${t.email}` : ''}${t._origen === 'import_empresa' ? ' (import_empresa)' : ''}` });

  /**
   * Pràctica = acord amb una empresa. Cada acord té obligatòriament
   * un/a tutor/a de l'institut (pestanya Tutors) i un/a tutor/a d'empresa (import_empresa).
   */
  V.formPractica = (p, defectes = {}) => {
    const nova = !p;
    const v0 = { ...(p || defectes) };
    const empreses = U.ordenar(D.taula('Empreses'), 'nom');
    if (v0.empresa_id && !tutorsDeLEmpresa(v0.empresa_id).some((t) => t.id === v0.tutor_empresa_id)) {
      v0.tutor_empresa_id = (tutorsDeLEmpresa(v0.empresa_id)[0] || {}).id || '';
    }
    const senseP = D.taula('Alumnes').filter((a) => !D.practiquesAlumne(a.id).length || a.id === v0.alumne_id);
    C.formulario({
      titulo: nova ? 'Nova pràctica' : `Pràctica de ${D.nomAlumneId(p.alumne_id)}`,
      intro: "Es desa a la fila de l'alumne/a a la pestanya del cicle (Empresa, NIF, Tutors, Tutor empresa, dates…). Cada acord ha de tenir un/a tutor/a de l'institut i un/a tutor/a d'empresa.",
      valores: v0,
      campos: [
        { clave: 'alumne_id', titulo: 'Alumne/a', tipo: 'select', requerido: true, completo: true, opciones: U.ordenar(senseP, (a) => D.nomAlumne(a)).map((a) => ({ valor: a.id, texto: `${D.nomAlumne(a)} (${a.cicle})` })) },
        { clave: 'empresa_id', titulo: 'Empresa', tipo: 'select', requerido: true, completo: true, opciones: [{ valor: '', texto: "— Tria l'empresa —" }, ...empreses.map((e) => ({ valor: e.id, texto: e.nom }))] },
        { clave: 'tutor_centre_id', titulo: "Tutor/a de l'institut", tipo: 'select', requerido: true, ayuda: 'De la pestanya Tutors.',
          opciones: [{ valor: '', texto: '— Tria el tutor/a —' }, ...U.ordenar(D.tutorsCentre(), 'nom').map((t) => ({ valor: t.id, texto: t.nom }))] },
        { clave: 'tutor_empresa_id', titulo: "Tutor/a d'empresa", tipo: 'select', requerido: true, ayuda: "Del formulari de l'empresa (import_empresa).",
          opciones: [{ valor: '', texto: v0.empresa_id ? '— Tria el tutor/a —' : "— Primer tria l'empresa —" }, ...tutorsDeLEmpresa(v0.empresa_id).map(opcioTutorEmpresa)] },
        { clave: 'data_inici', titulo: "Data d'inici", tipo: 'date' },
        { clave: 'data_fi', titulo: 'Data de fi', tipo: 'date' },
        { clave: 'modalitat', titulo: "Estat de l'alumne/a", tipo: 'select', opciones: opcionsEstat(v0.modalitat) },
        { clave: 'estat', titulo: 'Situació', tipo: 'select', opciones: ESTATS_PRACTICA, ayuda: 'Es calcula amb les dates i la marca «Abandona»; canvia-la només per forçar-la.' },
        { clave: 'hores_totals', titulo: 'Hores totals', tipo: 'number', min: 0 },
        { clave: 'hores_fetes', titulo: 'Hores fetes', tipo: 'number', min: 0 },
        { clave: 'presencialitat', titulo: 'Presencialitat', tipo: 'select', opciones: ['Presencial', 'Híbrida', 'Remota'] },
        { clave: 'horari', titulo: 'Horari' },
        { clave: 'nota_empresa', titulo: "Valoració de l'empresa", tipo: 'select', opciones: ['Apte', 'No apte'] },
        { clave: 'nota_final', titulo: 'Nota final', tipo: 'number', min: 0, max: 10 },
      ],
      alGuardar: async (v) => {
        const dades = { ...(p || {}), ...v };
        const te = D.perId('Tutors', v.tutor_empresa_id);
        if (!te || te.empresa_id !== v.empresa_id) throw new Error("El tutor/a d'empresa ha de ser de l'empresa triada");
        delete dades.tutor_empresa_nom; delete dades.tutor_empresa_telefon; delete dades.tutor_empresa_email;
        await D.desar('Practiques', dades);
        C.aviso(nova ? 'Pràctica creada' : 'Pràctica desada');
        App.refrescar();
      },
      alBorrar: nova ? null : async () => { await D.esborrar('Practiques', p.id); C.aviso("Pràctica eliminada (s'han buidat les columnes de la pràctica)"); App.refrescar(); },
    });
    // En canviar d'empresa, la llista de tutors d'empresa es refà amb els d'aquella empresa
    const selEmp = document.getElementById('campo-empresa_id');
    const selTe = document.getElementById('campo-tutor_empresa_id');
    const ajudaTe = selTe && selTe.parentElement.querySelector('small');
    const refesTutors = () => {
      const llista = tutorsDeLEmpresa(selEmp.value);
      const actual = selTe.value;
      const buida = !selEmp.value ? "— Primer tria l'empresa —" : llista.length ? '— Tria el tutor/a —' : 'Aquesta empresa no té tutor/a';
      selTe.innerHTML = `<option value="">${esc(buida)}</option>${llista.map(opcioTutorEmpresa).map((o) => `<option value="${esc(o.valor)}">${esc(o.texto)}</option>`).join('')}`;
      selTe.value = llista.some((t) => t.id === actual) ? actual : (llista[0] || {}).id || '';
      if (ajudaTe) ajudaTe.textContent = selEmp.value && !llista.length
        ? "Aquesta empresa no té tutor/a al formulari d'empreses. Afegeix-lo des de la fitxa de l'empresa."
        : "Del formulari de l'empresa (import_empresa).";
    };
    if (selEmp && selTe) { selEmp.addEventListener('change', refesTutors); if (selEmp.value && !tutorsDeLEmpresa(selEmp.value).length) refesTutors(); }
  };

  // ---------- Seguiment mensual (columnes Sept. … Jul. de la pestanya del cicle) ----------
  const MESOS = Llibre.MESOS;
  const VALORS_SEG = { F: 'Fet', P: 'Pendent', A: 'Avisat (mail, tlfn)' };
  const celSeg = (v) => (v ? `<span class="seg seg-${esc(v.toLowerCase())}" title="${esc(VALORS_SEG[v] || v)}">${esc(v)}</span>` : '<span class="tenue">·</span>');
  V.graellaSeguiment = (a, editable) => `
    <div class="tabla-envoltorio"><table class="tabla graella-seg" data-alumne="${esc(a.id)}">
      <thead><tr><th></th>${MESOS.map(([, m]) => `<th>${esc(m)}</th>`).join('')}</tr></thead>
      <tbody>${[['a', 'Alumne/a (A)'], ['t', 'Tutor/a empresa (T)']].map(([qui, nom]) => `<tr><th scope="row">${nom}</th>${MESOS.map(([k]) => {
        const camp = `seg_${k}_${qui}`;
        const v = a[camp] || '';
        return `<td>${editable ? `<select data-camp="${camp}" aria-label="${esc(nom)} · ${esc(k)}"><option value=""></option>${Object.keys(VALORS_SEG).map((x) => `<option ${x === v ? 'selected' : ''}>${x}</option>`).join('')}</select>` : celSeg(v)}</td>`;
      }).join('')}</tr>`).join('')}</tbody>
    </table></div>
    <p class="tenue llegenda-seg">F: fet · P: pendent · A: avisat (mail, tlfn)</p>`;
  V.activarGraellaSeguiment = (el) => {
    el.querySelectorAll('.graella-seg select').forEach((s) => {
      s.addEventListener('change', async () => {
        const id = s.closest('table').dataset.alumne;
        try { await D.desar('Alumnes', { id, [s.dataset.camp]: s.value }); C.aviso('Seguiment mensual desat'); } catch (err) { C.aviso(err.message, 'error'); App.refrescar(); }
      });
    });
  };

  V.formSeguiment = (practica, s) => {
    const esTutorEmpresa = rol() === 'tutor_empresa';
    C.formulario({
      titulo: `Seguiment de ${D.nomAlumneId(practica.alumne_id)}`,
      valores: s || { data: U.iso(U.hoy()), tipus: esTutorEmpresa ? "Informe del tutor/a d'empresa" : 'Trucada', incidencia: 'No', autor_id: practica.tutor_centre_id },
      campos: [
        { clave: 'data', titulo: 'Data', tipo: 'date', requerido: true },
        ...(esTutorEmpresa ? [] : [
          { clave: 'tipus', titulo: 'Tipus', tipo: 'select', opciones: TIPUS_SEGUIMENT },
          { clave: 'autor_id', titulo: 'Qui', tipo: 'select', opciones: D.taula('Tutors').filter((t) => t.tipus === 'Centre' || t.id === practica.tutor_empresa_id).map((t) => ({ valor: t.id, texto: t.nom })) },
        ]),
        { clave: 'resum', titulo: 'Com va? (resum)', tipo: 'textarea', requerido: true },
        { clave: 'incidencia', titulo: 'Hi ha alguna incidència?', tipo: 'select', opciones: ['No', 'Sí'], requerido: true },
        ...(esTutorEmpresa ? [] : [{ clave: 'incidencia_resolta', titulo: 'Incidència resolta', tipo: 'select', opciones: ['No', 'Sí'] }]),
        { clave: 'propera_accio', titulo: 'Propera acció', completo: true },
      ],
      alGuardar: async (v) => {
        await D.desar('Seguiments', { ...(s || {}), ...v, practica_id: practica.id });
        C.aviso('Seguiment registrat'); App.refrescar();
      },
      alBorrar: s && rol() === 'admin' ? async () => { await D.esborrar('Seguiments', s.id); C.aviso('Seguiment eliminat'); App.refrescar(); } : null,
    });
  };

  // ---------- Alumnat per cicle (admin) ----------
  let cicleActiu = null;
  V.alumnat = (el) => {
    const alumnes = D.taula('Alumnes');
    const cicles = D.cicles();
    const perCicle = U.agrupar(alumnes, 'cicle');
    // Per defecte, el primer cicle que té alumnat
    if (cicleActiu !== 'Tots' && !cicles.includes(cicleActiu)) cicleActiu = cicles.find((c) => (perCicle[c] || []).length) || cicles[0];
    const files = cicleActiu === 'Tots' ? alumnes : (perCicle[cicleActiu] || []);
    const comptes = U.agrupar(files, (a) => a.modalitat || '');
    el.innerHTML = `
      <div class="pestanyes" role="tablist" aria-label="Cicle">
        ${[...cicles, 'Tots'].map((c) => `<button type="button" role="tab" aria-selected="${c === cicleActiu}" class="pestanya ${c === cicleActiu ? 'activa' : ''}" data-cicle="${esc(c)}">${esc(c)} <span class="contador">${c === 'Tots' ? alumnes.length : (perCicle[c] || []).length}</span></button>`).join('')}
      </div>
      <p class="resum-estats">${opcionsEstat().concat(Object.keys(comptes).filter((e) => e && !ESTATS_FULL.includes(e))).filter((e) => (comptes[e] || []).length)
    .map((e) => `${C.chip(e)} <strong>${comptes[e].length}</strong>`).join(' ')}${(comptes[''] || []).length ? ` <span class="tenue">Sense estat</span> <strong>${comptes[''].length}</strong>` : ''}</p>
      <div id="t-alumnat"></div>`;
    el.querySelectorAll('[data-cicle]').forEach((b) => { b.onclick = () => { cicleActiu = b.dataset.cicle; App.refrescar(); }; });
    const pa = (a) => D.practicaActual(a.id);
    const viva = (a) => { const p = pa(a); return p && p.estat !== 'Cancel·lada' ? p : null; };
    C.tabla(el.querySelector('#t-alumnat'), {
      id: `alumnat-${cicleActiu}`,
      filas: files,
      exportar: `alumnat-${cicleActiu}`,
      ordenInicial: { clave: 'nom', dir: 1 },
      buscar: (a) => `${D.nomAlumne(a)} ${a.email} ${a.grup} ${viva(a) ? D.nomEmpresa(viva(a).empresa_id) : ''}`,
      filtros: [
        { titulo: 'Estat', clave: 'modalitat', opciones: opcionsEstat().concat(U.unicos(files, 'modalitat').filter((e) => e && !ESTATS_FULL.includes(e))) },
        { titulo: 'Situació', valor: (a) => D.estatAlumne(a.id), opciones: D.ESTATS_ALUMNE },
        { titulo: 'Grup', clave: 'grup', opciones: U.unicos(files, 'grup') },
        { titulo: 'Tutor/a', clave: 'tutor_centre_id', opciones: D.tutorsCentre().map((t) => ({ valor: t.id, texto: t.nom })) },
        { titulo: 'Formulari', valor: (a) => (a.formulari_complet === 'Sí' ? 'Complet' : a.form_data ? 'Incomplet' : 'No omplert'), opciones: ['Complet', 'Incomplet', 'No omplert'] },
      ],
      alClicar: (a) => { location.hash = `#/alumne/${a.id}`; },
      columnas: [
        { clave: 'nom', titulo: 'Nom', html: (a) => `<a href="#/alumne/${a.id}"><strong>${esc(D.nomAlumne(a))}</strong></a>${cicleActiu === 'Tots' ? ` <small class="tenue">${esc(a.cicle)}</small>` : ''}`, texto: (a) => D.nomAlumne(a) },
        { clave: 'email', titulo: 'Correu', html: (a) => `<a href="mailto:${esc(a.email)}">${esc(a.email)}</a>` },
        { clave: 'modalitat', titulo: 'Estat', html: (a) => C.chip(a.modalitat), texto: (a) => a.modalitat || '' },
        { clave: 'situacio', titulo: 'Situació', html: (a) => C.chip(D.estatAlumne(a.id)), texto: (a) => D.estatAlumne(a.id) },
        { clave: 'empresa', titulo: 'Empresa de pràctiques', html: (a) => { const p = viva(a); return p ? (p.empresa_id ? `<a href="#/crm/empresa/${p.empresa_id}">${esc(D.nomEmpresa(p.empresa_id))}</a>` : esc(p.empresa_nom)) : '<span class="tenue">—</span>'; }, texto: (a) => (viva(a) ? viva(a).empresa_nom || D.nomEmpresa(viva(a).empresa_id) : '') },
        { clave: 'tutor', titulo: 'Tutor/a', texto: (a) => D.nomTutor((viva(a) || {}).tutor_centre_id || a.tutor_centre_id) },
        { clave: 'tutor_empresa', titulo: "Tutor/a d'empresa", texto: (a) => (viva(a) ? viva(a).tutor_empresa_nom || D.nomTutor(viva(a).tutor_empresa_id) : '') },
        { clave: 'data_inici', titulo: 'Data inici', html: (a) => esc(viva(a) ? U.fmtFecha(viva(a).data_inici) : '—'), texto: (a) => (viva(a) || {}).data_inici || '' },
        { clave: 'data_fi', titulo: 'Data final', html: (a) => esc(viva(a) ? U.fmtFecha(viva(a).data_fi) : '—'), texto: (a) => (viva(a) || {}).data_fi || '' },
        { clave: 'formulari', titulo: 'Formulari', html: (a) => V.estatFormulari(a), texto: (a) => (a.formulari_complet === 'Sí' ? 'Complet' : a.form_data ? 'Incomplet' : 'No omplert') },
      ],
    });
  };
  V.alumnat.acciones = () => [{ texto: '+ Nou alumne/a', accion: () => V.formAlumne() }];

  // ---------- Formulari de l'alumnat (form_alumnat) ----------
  const ETIQUETES_FORM = {
    dni: 'DNI/NIF', form_nom: 'Nom', form_cognoms: 'Cognoms', data_naixement: 'Data de naixement', adreca: 'Adreça', codi_postal: 'Codi postal',
    poblacio: 'Població', telefon: 'Telèfon', mail_personal: 'Correu habitual', dnie: 'DNIe o certificat digital', alta_ss: 'Alta a la Seguretat Social',
    prestacio: 'Cobra alguna prestació', nuss: 'NUSS', estudis_actuals: 'Estudis actuals', estudis_procedencia: 'Estudis de procedència',
    tipus_practiques: 'Tipus de pràctiques preferit', nivell_catala: 'Català', nivell_castella: 'Castellà', nivell_angles: 'Anglès',
    altres_idiomes: 'Altres idiomes', desplacament: 'Desplaçament', tasques: 'Preferència de tasques', empresa_coneguda: 'Coneix alguna empresa',
    borsa_treball: 'Borsa de treball', proteccio_dades: 'Protecció de dades', guia_proteccio: 'Guia de protecció de dades',
  };
  const urlFormulari = () => (window.CONFIG || {}).URL_FORMULARI_ALUMNAT || '';
  V.estatFormulari = (a) => (a.formulari_complet === 'Sí' ? C.chip('Formulari complet', 'ok')
    : a.form_data ? C.chip('Formulari incomplet', 'aviso') : C.chip('Sense formulari', 'critico'));
  V.fitxaFormulari = (a) => {
    if (!a.form_data) {
      return `<p>${V.estatFormulari(a)}</p><p class="tenue">No hi ha cap resposta a <strong>form_alumnat</strong> amb el correu ${esc(a.email)}.</p>`;
    }
    const falten = Llibre.FORM_OBLIGATORIS.filter((k) => !a[k]);
    return `<p>${V.estatFormulari(a)} <small class="tenue">Resposta del ${esc(U.fmtFecha(a.form_data))}</small></p>
      ${falten.length ? `<p class="alerta-text">Falta: ${falten.map((k) => esc(ETIQUETES_FORM[k] || k)).join(', ')}</p>` : ''}
      ${C.ficha(Object.keys(ETIQUETES_FORM).filter((k) => a[k] !== undefined).map((k) => [ETIQUETES_FORM[k], esc(k === 'data_naixement' && a[k] ? U.fmtFecha(a[k]) : a[k])]))}`;
  };
  const fitxaCicle = (a) => C.ficha([
    ['Correu', `<a href="mailto:${esc(a.email)}">${esc(a.email)}</a>`], ['Cicle i grup', esc(`${a.cicle} · ${a.grup}`)], ['Estat', C.chip(a.modalitat)],
    ['Tutor/a', esc(D.nomTutor(a.tutor_centre_id))],
    ['Marques', FLAGS.filter(([k]) => a[k] === 'Sí').map(([, t]) => `<span class="marca-full">${esc(t)}</span>`).join(' ') || '<span class="tenue">cap</span>'],
    ['RAs no superats', esc(`RAs1: ${a.ras1 || 0} · RAs2: ${a.ras2 || 0}`)], ['Nota', esc(a.nota)], ['Faltes', esc(a.faltes)],
    ['Projecte innovació', esc([a.projecte_empresa, a.projecte_nom].filter(Boolean).join(' · '))], ['Contactes empresa', esc(a.contactes_empresa)],
    ['CV', a.cv_url ? `<a href="${esc(a.cv_url)}" target="_blank" rel="noopener">Obre el CV</a>` : ''], ['Observacions', esc(a.observacions)],
  ]);
  V.fitxaCicle = fitxaCicle;

  // ---------- Fitxa d'alumne (admin) ----------
  V.alumne = (el, id) => {
    const a = D.perId('Alumnes', id);
    if (!a) { el.innerHTML = '<p>No s\'ha trobat l\'alumne/a.</p><p><a href="#/alumnat">Torna a l\'alumnat</a></p>'; return; }
    App.titol(D.nomAlumne(a));
    const practiques = U.ordenar(D.practiquesAlumne(id), 'data_inici', -1);
    const cands = U.ordenar(D.taula('Candidatures').filter((c) => c.alumne_id === id), 'data', -1);
    const pIds = new Set(practiques.map((p) => p.id));
    const seguiments = U.ordenar(D.taula('Seguiments').filter((s) => pIds.has(s.practica_id)), 'data', -1);
    el.innerHTML = `
      <p class="migas"><a href="#/alumnat">Alumnat</a> › ${esc(a.cicle)} › ${esc(D.nomAlumne(a))}</p>
      <div class="cabecera-ficha">
        <div>${C.chip(a.modalitat)} ${C.chip(D.estatAlumne(id))} ${V.estatFormulari(a)} <span class="tenue">${esc(a.cicle)} · ${esc(a.grup)} · fila ${esc(a._fila)} de la pestanya ${esc(a._full)}</span></div>
        <div class="acciones">
          ${practiques.length ? '' : '<button type="button" class="boton secundario" id="b-practica">+ Pràctica</button>'}
          <button type="button" class="boton" id="b-edita">Edita l'alumne/a</button>
        </div>
      </div>
      <div class="rejilla-2">
        ${C.tarjeta(`Pestanya ${esc(a._full || a.cicle)}`, fitxaCicle(a))}
        ${C.tarjeta('Formulari de l\'alumnat (form_alumnat)', V.fitxaFormulari(a))}
      </div>
      ${C.tarjeta('Seguiment mensual', V.graellaSeguiment(a, true))}
      ${C.tarjeta('Pràctica', practiques.length ? practiques.map((p) => `
        <div class="bloc-practica">
          <div class="cabecera-ficha"><div><strong>${p.empresa_id ? `<a href="#/crm/empresa/${p.empresa_id}">${esc(D.nomEmpresa(p.empresa_id))}</a>` : esc(p.empresa_nom)}</strong> ${C.chip(p.estat)}</div>
          <div class="acciones"><button type="button" class="boton mini secundario" data-seguiment="${p.id}">+ Seguiment</button><button type="button" class="boton mini" data-practica="${p.id}">Edita</button></div></div>
          ${C.ficha([['Dates', `${esc(U.fmtFecha(p.data_inici))} – ${esc(U.fmtFecha(p.data_fi))}`], ['NIF', esc(p.nif)],
            ['Hores', p.hores_totals ? C.progreso(U.num(p.hores_fetes), U.num(p.hores_totals), p.estat === 'En curs' ? D.horesPrevistes(p) : undefined) : '<span class="tenue">—</span>'],
            ['Tutor/a empresa', esc([p.tutor_empresa_nom, p.tutor_empresa_telefon, p.tutor_empresa_email].filter(Boolean).join(' · '))], ['Tutor/a', esc(D.nomTutor(p.tutor_centre_id))],
            ['Presencialitat', esc(p.presencialitat)], ['Horari', esc(p.horari)], ['Supera fi', esc(p.supera_fi)],
            p.nota_final ? ['Nota', esc(`${p.nota_empresa} · ${p.nota_final}`)] : null])}
        </div>`).join('') : '<p class="tenue">Encara no té empresa assignada.</p>')}
      <div class="rejilla-2">
        ${C.tarjeta(`Candidatures (${cands.length})`, cands.length ? `<ul class="lista">${cands.map((c) => { const o = D.perId('Ofertes', c.oferta_id) || {}; return `<li>${C.chip(c.estat)} <a href="#/oferta/${c.oferta_id}">${esc(o.titol || '')}</a> <small class="tenue">${esc(D.nomEmpresa(o.empresa_id))} · ${esc(U.fmtFecha(c.data))}</small></li>`; }).join('')}</ul>` : '<p class="tenue">No s\'ha inscrit a cap oferta.</p>')}
        ${C.tarjeta(`Notes de seguiment (${seguiments.length})`, seguiments.length ? `<ol class="linea-tiempo">${seguiments.map((s) => `
          <li><div class="punto"></div><div><strong>${esc(U.fmtFecha(s.data))}</strong> · ${esc(s.tipus)} · ${esc(D.nomTutor(s.autor_id))} ${s.incidencia === 'Sí' ? C.chip(s.incidencia_resolta === 'Sí' ? 'Incidència resolta' : 'Incidència', s.incidencia_resolta === 'Sí' ? 'ok' : 'critico') : ''}
          <p>${esc(s.resum)}</p>${s.propera_accio ? `<small class="tenue">Propera acció: ${esc(s.propera_accio)}</small>` : ''}</div></li>`).join('')}</ol>` : '<p class="tenue">Sense notes.</p>')}
      </div>`;
    el.querySelector('#b-edita').onclick = () => V.formAlumne(a);
    const bp = el.querySelector('#b-practica');
    if (bp) bp.onclick = () => V.formPractica(null, { alumne_id: a.id, tutor_centre_id: a.tutor_centre_id, modalitat: a.modalitat, presencialitat: 'Presencial' });
    el.querySelectorAll('[data-practica]').forEach((b) => { b.onclick = () => V.formPractica(D.perId('Practiques', b.dataset.practica)); });
    el.querySelectorAll('[data-seguiment]').forEach((b) => { b.onclick = () => V.formSeguiment(D.perId('Practiques', b.dataset.seguiment)); });
    V.activarGraellaSeguiment(el);
  };

  // ---------- Pràctiques (admin) ----------
  V.practiques = (el) => {
    const ps = D.taula('Practiques');
    el.innerHTML = '<div id="t-practiques"></div>';
    C.tabla(el.querySelector('#t-practiques'), {
      id: 'practiques', filas: ps, exportar: 'practiques', ordenInicial: { clave: 'data_fi', dir: 1 },
      buscar: (p) => `${D.nomAlumneId(p.alumne_id)} ${D.nomEmpresa(p.empresa_id)} ${D.nomTutor(p.tutor_centre_id)} ${D.nomTutor(p.tutor_empresa_id)}`,
      filtros: [
        { titulo: 'Estat', clave: 'estat', opciones: ESTATS_PRACTICA },
        { titulo: 'Cicle', valor: (p) => (D.perId('Alumnes', p.alumne_id) || {}).cicle, opciones: D.cicles() },
        { titulo: 'Tutor/a', clave: 'tutor_centre_id', opciones: D.tutorsCentre().map((t) => ({ valor: t.id, texto: t.nom })) },
      ],
      alClicar: (p) => V.formPractica(p),
      columnas: [
        { clave: 'alumne', titulo: 'Alumne/a', html: (p) => `<a href="#/alumne/${p.alumne_id}">${esc(D.nomAlumneId(p.alumne_id))}</a> <small class="tenue">${esc((D.perId('Alumnes', p.alumne_id) || {}).cicle || '')}</small>`, texto: (p) => D.nomAlumneId(p.alumne_id) },
        { clave: 'empresa', titulo: 'Empresa', texto: (p) => p.empresa_nom || D.nomEmpresa(p.empresa_id) },
        { clave: 'estat', titulo: 'Estat', html: (p) => C.chip(p.estat) },
        { clave: 'data_inici', titulo: 'Inici', html: (p) => esc(U.fmtFecha(p.data_inici)), texto: (p) => p.data_inici },
        { clave: 'data_fi', titulo: 'Fi', html: (p) => esc(U.fmtFecha(p.data_fi)), texto: (p) => p.data_fi },
        { clave: 'hores', titulo: 'Hores', html: (p) => C.progreso(U.num(p.hores_fetes), U.num(p.hores_totals), p.estat === 'En curs' ? D.horesPrevistes(p) : undefined), texto: (p) => `${p.hores_fetes}/${p.hores_totals}`, orden: (p) => U.pct(U.num(p.hores_fetes), U.num(p.hores_totals)) },
        { clave: 'tutor_centre_id', titulo: 'Tutor/a centre', texto: (p) => D.nomTutor(p.tutor_centre_id) },
        { clave: 'tutor_empresa_nom', titulo: 'Tutor/a empresa', texto: (p) => p.tutor_empresa_nom || D.nomTutor(p.tutor_empresa_id) },
        { clave: 'seg', titulo: 'Darrer seguiment', html: (p) => { const s = D.darrerSeguiment(p.id); return s ? esc(U.relativo(s.data)) : '<span class="tenue">cap</span>'; }, texto: (p) => (D.darrerSeguiment(p.id) || {}).data || '' },
      ],
    });
  };
  V.practiques.acciones = () => [{ texto: '+ Nova pràctica', accion: () => V.formPractica(null, { presencialitat: 'Presencial' }) }];

  // ---------- Seguiment (admin) ----------
  V.seguiment = (el) => {
    const enCurs = D.taula('Practiques').filter((p) => p.estat === 'En curs');
    const senseSeg = enCurs.filter((p) => { const s = D.darrerSeguiment(p.id); return !s || U.diasDesdeHoy(s.data) < -30; });
    const ambRetard = enCurs.filter((p) => U.num(p.hores_fetes) < D.horesPrevistes(p) * 0.85);
    const incidencies = D.taula('Seguiments').filter((s) => s.incidencia === 'Sí' && s.incidencia_resolta !== 'Sí');
    const llista = (titol, files, detall) => C.tarjeta(`${titol} (${files.length})`, files.length ? `<ul class="lista">${files.map((x) => `<li>${detall(x)}</li>`).join('')}</ul>` : '<p class="tenue">Res pendent.</p>');
    const enllacP = (p) => `<a href="#/alumne/${p.alumne_id}">${esc(D.nomAlumneId(p.alumne_id))}</a> <small class="tenue">${esc(D.nomEmpresa(p.empresa_id))}</small>`;
    const darrers = U.ordenar(D.taula('Seguiments'), 'data', -1).slice(0, 40);
    el.innerHTML = `
      <div class="kpis">
        ${C.kpi('Pràctiques en curs', enCurs.length, '')}
        ${C.kpi('Sense seguiment > 30 dies', senseSeg.length, senseSeg.length ? '<span class="alerta-text">cal contactar</span>' : 'tot al dia')}
        ${C.kpi('Incidències obertes', incidencies.length, '')}
        ${C.kpi("Retard d'hores", ambRetard.length, 'per sota del 85% del previst')}
      </div>
      <div class="rejilla-3">
        ${llista('Sense seguiment recent', senseSeg, (p) => `${enllacP(p)} <button type="button" class="boton mini secundario" data-seguiment="${p.id}">+ Seguiment</button>`)}
        ${llista('Incidències obertes', incidencies, (s) => { const p = D.perId('Practiques', s.practica_id) || {}; return `${enllacP(p)}<br><small>${esc(U.fmtFecha(s.data))}: ${esc(s.resum)}</small> <button type="button" class="enlace-boton" data-edita-seg="${s.id}">Marca com a resolta</button>`; })}
        ${llista("Amb retard d'hores", ambRetard, (p) => `${enllacP(p)}<br>${C.progreso(U.num(p.hores_fetes), U.num(p.hores_totals), D.horesPrevistes(p))}`)}
      </div>
      ${C.tarjeta('Darrers seguiments', darrers.length ? `<ol class="linea-tiempo">${darrers.map((s) => { const p = D.perId('Practiques', s.practica_id) || {}; return `
        <li><div class="punto"></div><div><strong>${esc(U.fmtFecha(s.data))}</strong> · ${enllacP(p)} · ${esc(s.tipus)} · ${esc(D.nomTutor(s.autor_id))} ${s.incidencia === 'Sí' ? C.chip(s.incidencia_resolta === 'Sí' ? 'Incidència resolta' : 'Incidència', s.incidencia_resolta === 'Sí' ? 'ok' : 'critico') : ''}
        <p>${esc(s.resum)}</p></div></li>`; }).join('')}</ol>` : '<p class="tenue">Sense seguiments.</p>')}`;
    el.querySelectorAll('[data-seguiment]').forEach((b) => { b.onclick = () => V.formSeguiment(D.perId('Practiques', b.dataset.seguiment)); });
    el.querySelectorAll('[data-edita-seg]').forEach((b) => {
      b.onclick = async () => { await D.desar('Seguiments', { id: b.dataset.editaSeg, incidencia_resolta: 'Sí' }); C.aviso('Incidència marcada com a resolta'); App.refrescar(); };
    });
  };

  // ======================= TUTOR/A (pestanya Tutors) =======================
  V.elMeuAlumnat = (el) => {
    const tutorId = D.usuari.ref_id;
    const meus = U.ordenar(D.taula('Alumnes').filter((a) => a.tutor_centre_id === tutorId), (a) => `${a.cicle} ${a.nom}`);
    const altres = D.taula('Practiques').filter((p) => !meus.some((a) => a.id === p.alumne_id));
    const cicles = U.unicos(meus, 'cicle');
    el.innerHTML = `
      <p class="intro">${rol() === 'tutor_centre'
    ? `Alumnat que tens assignat com a tutor/a de l'institut (columna «Tutors» de les pestanyes dels cicles): ${meus.length + altres.length}. Pots marcar el seguiment mensual, actualitzar les hores i afegir notes de seguiment.`
    : `Alumnat en pràctiques a la teva empresa que tens assignat com a tutor/a d'empresa: ${altres.length}. Pots actualitzar les hores i afegir notes de seguiment.`}</p>
      ${cicles.length > 1 ? `<p class="resum-estats">${cicles.map((c) => `<span class="marca-full">${esc(c)}: ${meus.filter((a) => a.cicle === c).length}</span>`).join(' ')}</p>` : ''}
      <div class="llista-tutor">${[...meus.map((a) => ({ a, p: D.practicaActual(a.id) })), ...altres.map((p) => ({ a: D.perId('Alumnes', p.alumne_id) || {}, p }))].map(({ a, p }) => `
        <article class="tarjeta alumne-tutor">
          <header class="cabecera-ficha"><div><h3>${esc(D.nomAlumne(a))}</h3>
            <small class="tenue">${esc(a.cicle || '')} · ${esc(a.grup || '')} · <a href="mailto:${esc(a.email)}">${esc(a.email)}</a>${a.telefon ? ` · ${esc(a.telefon)}` : ''}</small></div>
            <div>${a.formulari_complet ? V.estatFormulari(a) : ''} ${p ? C.chip(p.estat) : C.chip('Sense empresa')}</div></header>
          ${p ? `<ul class="dades-oferta">
            <li><span>Empresa</span>${esc(p.empresa_nom || D.nomEmpresa(p.empresa_id))}</li>
            <li><span>Dates</span>${esc(U.fmtFecha(p.data_inici))} – ${esc(U.fmtFecha(p.data_fi))}</li>
            <li><span>Tutor/a de l'institut</span>${esc(D.nomTutor(p.tutor_centre_id) || '—')}</li>
            <li><span>Tutor/a d'empresa</span>${esc([D.perId('Tutors', p.tutor_empresa_id) ? D.nomTutor(p.tutor_empresa_id) : p.tutor_empresa_nom, p.tutor_empresa_telefon].filter(Boolean).join(' · ') || '—')}</li>
          </ul>${p.hores_totals ? C.progreso(U.num(p.hores_fetes), U.num(p.hores_totals), p.estat === 'En curs' ? D.horesPrevistes(p) : undefined) : ''}` : ''}
          ${a.seg_set_a !== undefined ? `<h4>Seguiment mensual</h4>${V.graellaSeguiment(a, a.tutor_centre_id === tutorId)}` : ''}
          ${p ? `<details><summary>Notes de seguiment (${D.taula('Seguiments').filter((s) => s.practica_id === p.id).length})</summary><ol class="linea-tiempo">${U.ordenar(D.taula('Seguiments').filter((s) => s.practica_id === p.id), 'data', -1).map((s) => `<li><div class="punto"></div><div><strong>${esc(U.fmtFecha(s.data))}</strong> · ${esc(s.tipus)}<p>${esc(s.resum)}</p></div></li>`).join('') || '<li class="tenue">Encara no hi ha notes.</li>'}</ol></details>
          <footer class="acciones">
            <button type="button" class="boton mini secundario" data-hores="${p.id}">Actualitza hores</button>
            <button type="button" class="boton mini" data-seguiment="${p.id}">+ Nota de seguiment</button></footer>` : ''}
        </article>`).join('') || '<p class="tenue">Ara mateix no tens alumnat assignat.</p>'}</div>`;
    V.activarGraellaSeguiment(el);
    el.querySelectorAll('[data-seguiment]').forEach((b) => { b.onclick = () => V.formSeguiment(D.perId('Practiques', b.dataset.seguiment)); });
    el.querySelectorAll('[data-hores]').forEach((b) => {
      b.onclick = () => {
        const p = D.perId('Practiques', b.dataset.hores);
        C.formulario({
          titulo: `Hores de ${D.nomAlumneId(p.alumne_id)}`,
          valores: p,
          campos: [{ clave: 'hores_fetes', titulo: p.hores_totals ? `Hores fetes (de ${p.hores_totals})` : 'Hores fetes', tipo: 'number', min: 0, ...(p.hores_totals ? { max: U.num(p.hores_totals) } : {}), requerido: true }],
          alGuardar: async (v) => { await D.desar('Practiques', { id: p.id, hores_fetes: v.hores_fetes }); C.aviso('Hores actualitzades'); App.refrescar(); },
        });
      };
    });
  };

  // ======================= ALUMNE/A =======================
  V.perfil = (el) => {
    const jo = D.taula('Alumnes')[0];
    if (!jo) { el.innerHTML = '<p>No s\'han trobat les teves dades.</p>'; return; }
    const url = urlFormulari();
    el.innerHTML = `
      ${jo.formulari_complet !== 'Sí' ? `<div class="nota nota-critic"><strong>Has d'omplir el formulari de pràctiques de l'alumnat.</strong> És obligatori i, fins que no estigui complet, no et podràs apuntar a cap oferta.
        ${url ? `<a class="boton mini" href="${esc(url)}" target="_blank" rel="noopener">Omple el formulari</a>` : 'Demana l\'enllaç a coordinació.'}
        <br><small>Fes servir el correu <strong>${esc(jo.email)}</strong>. Quan l'enviïs, apareixerà aquí.</small></div>` : ''}
      <div class="rejilla-2">
        ${C.tarjeta('Les meves dades', C.ficha([
          ['Nom', esc(D.nomAlumne(jo))], ['Correu', esc(jo.email)], ['Cicle', esc(`${jo.cicle} · ${jo.grup}`)], ['Tutor/a', esc(D.nomTutor(jo.tutor_centre_id))],
          ['CV', jo.cv_url ? `<a href="${esc(jo.cv_url)}" target="_blank" rel="noopener">${esc(jo.cv_url)}</a>` : '<span class="alerta-text">Afegeix l\'enllaç al teu CV perquè les empreses el puguin veure</span>'],
        ]), '<button type="button" class="boton mini" id="b-edita">Afegeix o canvia el CV</button>')}
        ${C.tarjeta('Formulari de pràctiques', V.fitxaFormulari(jo))}
      </div>
      <p class="tenue">Si alguna dada no és correcta, torna a enviar el formulari o avisa coordinació.</p>`;
    el.querySelector('#b-edita').onclick = () => C.formulario({
      titulo: 'El meu CV',
      valores: jo,
      campos: [{ clave: 'cv_url', titulo: 'Enllaç al CV (Drive, LinkedIn, portfoli…)', tipo: 'url', completo: true, ayuda: 'Assegura\'t que l\'enllaç es pot obrir sense permisos especials.' }],
      alGuardar: async (v) => { await D.desar('Alumnes', { id: jo.id, ...v }); C.aviso('Dades desades'); App.refrescar(); },
    });
  };
})();
