/* Alumnat, pràctiques i seguiment (admin), vista del tutor/a d'empresa i de l'alumne/a. */
window.Vistes = window.Vistes || {};

(() => {
  const { esc } = U;
  const V = window.Vistes;
  const rol = () => (D.usuari || {}).rol;
  const MODALITATS = ['Formació en empresa', 'Dual intensiva', 'Dual general'];
  const ESTATS_PRACTICA = ["Pendent d'inici", 'En curs', 'Finalitzada', 'Cancel·lada'];
  const TIPUS_SEGUIMENT = ['Trucada', 'Correu', 'Visita presencial', 'Reunió en línia', "Informe del tutor/a d'empresa"];

  // ---------- Formularis ----------
  V.formAlumne = (a) => {
    const nou = !a;
    C.formulario({
      titulo: nou ? 'Nou alumne/a' : `Edita ${D.nomAlumne(a)}`,
      valores: a || { curs: '2026-2027' },
      campos: [
        { clave: 'nom', titulo: 'Nom', requerido: true },
        { clave: 'cognoms', titulo: 'Cognoms', requerido: true },
        { clave: 'email', titulo: 'Correu (compte de Google)', tipo: 'email', requerido: true, ayuda: "És el compte amb què l'alumne/a entra al portal." },
        { clave: 'telefon', titulo: 'Telèfon', tipo: 'tel' },
        { clave: 'cicle', titulo: 'Cicle', tipo: 'select', opciones: D.cicles(), requerido: true },
        { clave: 'grup', titulo: 'Grup' },
        { clave: 'curs', titulo: 'Curs' },
        { clave: 'tutor_centre_id', titulo: 'Tutor/a del centre', tipo: 'select', opciones: D.tutorsCentre().map((t) => ({ valor: t.id, texto: t.nom })) },
        { clave: 'dni', titulo: 'DNI/NIE' },
        { clave: 'data_naixement', titulo: 'Data de naixement', tipo: 'date' },
        { clave: 'cv_url', titulo: 'Enllaç al CV', tipo: 'url' },
        { clave: 'observacions', titulo: 'Observacions internes', tipo: 'textarea' },
      ],
      alGuardar: async (v) => {
        const d = await D.desar('Alumnes', { ...(a || {}), ...v });
        C.aviso(nou ? 'Alumne/a creat' : 'Canvis desats');
        if (nou) location.hash = `#/alumne/${d.id}`; else App.refrescar();
      },
      alBorrar: nou ? null : async () => {
        if (D.practiquesAlumne(a.id).length) throw new Error("Té pràctiques associades: elimina-les abans o deixa'l com està");
        await D.esborrar('Alumnes', a.id); C.aviso('Alumne/a eliminat'); location.hash = '#/alumnat';
      },
    });
  };

  V.formPractica = (p, defectes = {}) => {
    const nova = !p;
    const v0 = p || defectes;
    const empreses = U.ordenar(D.taula('Empreses').filter((e) => e.etapa_crm === 'Col·laboradora' || e.id === v0.empresa_id), 'nom');
    C.formulario({
      titulo: nova ? 'Nova pràctica' : `Pràctica de ${D.nomAlumneId(p.alumne_id)}`,
      valores: v0,
      campos: [
        { clave: 'alumne_id', titulo: 'Alumne/a', tipo: 'select', requerido: true, completo: true, opciones: U.ordenar(D.taula('Alumnes'), (a) => D.nomAlumne(a)).map((a) => ({ valor: a.id, texto: `${D.nomAlumne(a)} (${a.cicle})` })) },
        { clave: 'empresa_id', titulo: 'Empresa', tipo: 'select', requerido: true, opciones: empreses.map((e) => ({ valor: e.id, texto: e.nom })) },
        { clave: 'tutor_empresa_id', titulo: "Tutor/a d'empresa", tipo: 'select', opciones: D.taula('Tutors').filter((t) => t.tipus === 'Empresa').map((t) => ({ valor: t.id, texto: `${t.nom} · ${D.nomEmpresa(t.empresa_id)}` })), ayuda: "Ha de ser de l'empresa seleccionada." },
        { clave: 'tutor_centre_id', titulo: 'Tutor/a del centre', tipo: 'select', opciones: D.tutorsCentre().map((t) => ({ valor: t.id, texto: t.nom })) },
        { clave: 'estat', titulo: 'Estat', tipo: 'select', opciones: ESTATS_PRACTICA, requerido: true },
        { clave: 'data_inici', titulo: "Data d'inici", tipo: 'date' },
        { clave: 'data_fi', titulo: 'Data de fi', tipo: 'date' },
        { clave: 'hores_totals', titulo: 'Hores totals', tipo: 'number', min: 0 },
        { clave: 'hores_fetes', titulo: 'Hores fetes', tipo: 'number', min: 0 },
        { clave: 'modalitat', titulo: 'Modalitat', tipo: 'select', opciones: MODALITATS },
        { clave: 'presencialitat', titulo: 'Presencialitat', tipo: 'select', opciones: ['Presencial', 'Híbrida', 'Remota'] },
        { clave: 'horari', titulo: 'Horari' },
        { clave: 'nota_empresa', titulo: "Valoració de l'empresa", tipo: 'select', opciones: ['Apte', 'No apte'] },
        { clave: 'nota_final', titulo: 'Nota final', tipo: 'number', min: 0, max: 10 },
      ],
      alGuardar: async (v) => {
        await D.desar('Practiques', { ...(p || {}), ...v });
        C.aviso(nova ? 'Pràctica creada' : 'Pràctica desada');
        App.refrescar();
      },
      alBorrar: nova ? null : async () => { await D.esborrar('Practiques', p.id); C.aviso('Pràctica eliminada'); App.refrescar(); },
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
  let cicleActiu = 'SMX';
  V.alumnat = (el) => {
    const alumnes = D.taula('Alumnes');
    const cicles = D.cicles();
    const perCicle = U.agrupar(alumnes, 'cicle');
    if (cicleActiu !== 'Tots' && !cicles.includes(cicleActiu)) cicleActiu = cicles[0];
    const files = cicleActiu === 'Tots' ? alumnes : (perCicle[cicleActiu] || []);
    const comptes = U.agrupar(files, (a) => D.estatAlumne(a.id));
    el.innerHTML = `
      <div class="pestanyes" role="tablist" aria-label="Cicle">
        ${[...cicles, 'Tots'].map((c) => `<button type="button" role="tab" aria-selected="${c === cicleActiu}" class="pestanya ${c === cicleActiu ? 'activa' : ''}" data-cicle="${esc(c)}">${esc(c)} <span class="contador">${c === 'Tots' ? alumnes.length : (perCicle[c] || []).length}</span></button>`).join('')}
      </div>
      <p class="resum-estats">${D.ESTATS_ALUMNE.map((e) => `${C.chip(e)} <strong>${(comptes[e] || []).length}</strong>`).join(' ')}</p>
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
        { titulo: 'Estat', valor: (a) => D.estatAlumne(a.id), opciones: D.ESTATS_ALUMNE },
        { titulo: 'Grup', clave: 'grup', opciones: U.unicos(files, 'grup') },
        { titulo: 'Tutor/a', clave: 'tutor_centre_id', opciones: D.tutorsCentre().map((t) => ({ valor: t.id, texto: t.nom })) },
      ],
      alClicar: (a) => { location.hash = `#/alumne/${a.id}`; },
      columnas: [
        { clave: 'nom', titulo: 'Nom', html: (a) => `<a href="#/alumne/${a.id}"><strong>${esc(D.nomAlumne(a))}</strong></a>${cicleActiu === 'Tots' ? ` <small class="tenue">${esc(a.cicle)}</small>` : ''}`, texto: (a) => D.nomAlumne(a), orden: (a) => `${a.cognoms} ${a.nom}` },
        { clave: 'email', titulo: 'Correu', html: (a) => `<a href="mailto:${esc(a.email)}">${esc(a.email)}</a>` },
        { clave: 'estat', titulo: 'Estat actual', html: (a) => C.chip(D.estatAlumne(a.id)), texto: (a) => D.estatAlumne(a.id) },
        { clave: 'empresa', titulo: 'Empresa de pràctiques', html: (a) => { const p = viva(a); return p ? `<a href="#/crm/empresa/${p.empresa_id}">${esc(D.nomEmpresa(p.empresa_id))}</a>` : '<span class="tenue">—</span>'; }, texto: (a) => (viva(a) ? D.nomEmpresa(viva(a).empresa_id) : '') },
        { clave: 'tutor', titulo: 'Tutor/a', texto: (a) => D.nomTutor((viva(a) || {}).tutor_centre_id || a.tutor_centre_id) },
        { clave: 'tutor_empresa', titulo: "Tutor/a d'empresa", texto: (a) => (viva(a) ? D.nomTutor(viva(a).tutor_empresa_id) : '') },
        { clave: 'data_inici', titulo: 'Data inici', html: (a) => esc(viva(a) ? U.fmtFecha(viva(a).data_inici) : '—'), texto: (a) => (viva(a) || {}).data_inici || '' },
        { clave: 'data_fi', titulo: 'Data final', html: (a) => esc(viva(a) ? U.fmtFecha(viva(a).data_fi) : '—'), texto: (a) => (viva(a) || {}).data_fi || '' },
      ],
    });
  };
  V.alumnat.acciones = () => [{ texto: '+ Nou alumne/a', accion: () => V.formAlumne() }];

  // ---------- Fitxa d'alumne (admin) ----------
  V.alumne = (el, id) => {
    const a = D.perId('Alumnes', id);
    if (!a) { el.innerHTML = '<p>No s\'ha trobat l\'alumne/a.</p><p><a href="#/alumnat">Torna a l\'alumnat</a></p>'; return; }
    App.titol(D.nomAlumne(a));
    const practiques = U.ordenar(D.practiquesAlumne(id), 'data_inici', -1);
    const cands = U.ordenar(D.taula('Candidatures').filter((c) => c.alumne_id === id), 'data', -1);
    const pIds = new Set(practiques.map((p) => p.id));
    const seguiments = U.ordenar(D.taula('Seguiments').filter((s) => pIds.has(s.practica_id)), 'data', -1);
    const docs = D.taula('Documents').filter((d) => pIds.has(d.practica_id));
    el.innerHTML = `
      <p class="migas"><a href="#/alumnat">Alumnat</a> › ${esc(a.cicle)} › ${esc(D.nomAlumne(a))}</p>
      <div class="cabecera-ficha">
        <div>${C.chip(D.estatAlumne(id))} <span class="tenue">${esc(a.cicle)} · ${esc(a.grup)} · ${esc(a.curs)}</span></div>
        <div class="acciones">
          <button type="button" class="boton secundario" id="b-practica">+ Pràctica</button>
          <button type="button" class="boton" id="b-edita">Edita l'alumne/a</button>
        </div>
      </div>
      <div class="rejilla-2">
        ${C.tarjeta('Dades personals', C.ficha([
          ['Correu', `<a href="mailto:${esc(a.email)}">${esc(a.email)}</a>`], ['Telèfon', esc(a.telefon)], ['DNI/NIE', esc(a.dni)],
          ['Data de naixement', esc(a.data_naixement ? U.fmtFecha(a.data_naixement) : '')], ['Tutor/a del centre', esc(D.nomTutor(a.tutor_centre_id))],
          ['CV', a.cv_url ? `<a href="${esc(a.cv_url)}" target="_blank" rel="noopener">Obre el CV</a>` : ''], ['Observacions', esc(a.observacions)],
        ]))}
        ${C.tarjeta(`Candidatures (${cands.length})`, cands.length ? `<ul class="lista">${cands.map((c) => { const o = D.perId('Ofertes', c.oferta_id) || {}; return `<li>${C.chip(c.estat)} <a href="#/oferta/${c.oferta_id}">${esc(o.titol || '')}</a> <small class="tenue">${esc(D.nomEmpresa(o.empresa_id))} · ${esc(U.fmtFecha(c.data))}</small></li>`; }).join('')}</ul>` : '<p class="tenue">No s\'ha inscrit a cap oferta.</p>')}
      </div>
      ${C.tarjeta(`Pràctiques (${practiques.length})`, practiques.length ? practiques.map((p) => `
        <div class="bloc-practica">
          <div class="cabecera-ficha"><div><strong><a href="#/crm/empresa/${p.empresa_id}">${esc(D.nomEmpresa(p.empresa_id))}</a></strong> ${C.chip(p.estat)}</div>
          <div class="acciones"><button type="button" class="boton mini secundario" data-seguiment="${p.id}">+ Seguiment</button><button type="button" class="boton mini" data-practica="${p.id}">Edita</button></div></div>
          ${C.ficha([['Dates', `${esc(U.fmtFecha(p.data_inici))} – ${esc(U.fmtFecha(p.data_fi))}`], ['Hores', C.progreso(U.num(p.hores_fetes), U.num(p.hores_totals), p.estat === 'En curs' ? D.horesPrevistes(p) : undefined)],
            ["Tutor/a d'empresa", esc(D.nomTutor(p.tutor_empresa_id))], ['Tutor/a del centre', esc(D.nomTutor(p.tutor_centre_id))], ['Modalitat', esc(`${p.modalitat} · ${p.presencialitat}`)], ['Horari', esc(p.horari)],
            p.nota_final ? ['Nota', esc(`${p.nota_empresa} · ${p.nota_final}`)] : null])}
          <h3>Documentació</h3><ul class="docs">${docs.filter((d) => d.practica_id === p.id).map((d) => `<li>${C.chip(d.estat)} ${esc(d.document)} <small class="tenue">límit ${esc(U.fmtFecha(d.data_limit))}</small></li>`).join('') || '<li class="tenue">Sense documents</li>'}</ul>
        </div>`).join('') : '<p class="tenue">Encara no té cap pràctica.</p>')}
      ${C.tarjeta(`Seguiment (${seguiments.length})`, seguiments.length ? `<ol class="linea-tiempo">${seguiments.map((s) => `
        <li><div class="punto"></div><div><strong>${esc(U.fmtFecha(s.data))}</strong> · ${esc(s.tipus)} · ${esc(D.nomTutor(s.autor_id))} ${s.incidencia === 'Sí' ? C.chip(s.incidencia_resolta === 'Sí' ? 'Incidència resolta' : 'Incidència', s.incidencia_resolta === 'Sí' ? 'ok' : 'critico') : ''}
        <p>${esc(s.resum)}</p>${s.propera_accio ? `<small class="tenue">Propera acció: ${esc(s.propera_accio)}</small>` : ''}</div></li>`).join('')}</ol>` : '<p class="tenue">Sense seguiments.</p>')}`;
    el.querySelector('#b-edita').onclick = () => V.formAlumne(a);
    el.querySelector('#b-practica').onclick = () => V.formPractica(null, { alumne_id: a.id, tutor_centre_id: a.tutor_centre_id, estat: "Pendent d'inici", hores_totals: 400, hores_fetes: 0, modalitat: 'Formació en empresa', presencialitat: 'Presencial' });
    el.querySelectorAll('[data-practica]').forEach((b) => { b.onclick = () => V.formPractica(D.perId('Practiques', b.dataset.practica)); });
    el.querySelectorAll('[data-seguiment]').forEach((b) => { b.onclick = () => V.formSeguiment(D.perId('Practiques', b.dataset.seguiment)); });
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
        { clave: 'empresa', titulo: 'Empresa', texto: (p) => D.nomEmpresa(p.empresa_id) },
        { clave: 'estat', titulo: 'Estat', html: (p) => C.chip(p.estat) },
        { clave: 'data_inici', titulo: 'Inici', html: (p) => esc(U.fmtFecha(p.data_inici)), texto: (p) => p.data_inici },
        { clave: 'data_fi', titulo: 'Fi', html: (p) => esc(U.fmtFecha(p.data_fi)), texto: (p) => p.data_fi },
        { clave: 'hores', titulo: 'Hores', html: (p) => C.progreso(U.num(p.hores_fetes), U.num(p.hores_totals), p.estat === 'En curs' ? D.horesPrevistes(p) : undefined), texto: (p) => `${p.hores_fetes}/${p.hores_totals}`, orden: (p) => U.pct(U.num(p.hores_fetes), U.num(p.hores_totals)) },
        { clave: 'tutor_centre_id', titulo: 'Tutor/a centre', texto: (p) => D.nomTutor(p.tutor_centre_id) },
        { clave: 'tutor_empresa_id', titulo: 'Tutor/a empresa', texto: (p) => D.nomTutor(p.tutor_empresa_id) },
        { clave: 'seg', titulo: 'Darrer seguiment', html: (p) => { const s = D.darrerSeguiment(p.id); return s ? esc(U.relativo(s.data)) : '<span class="tenue">cap</span>'; }, texto: (p) => (D.darrerSeguiment(p.id) || {}).data || '' },
      ],
    });
  };
  V.practiques.acciones = () => [{ texto: '+ Nova pràctica', accion: () => V.formPractica(null, { estat: "Pendent d'inici", hores_totals: 400, hores_fetes: 0, modalitat: 'Formació en empresa', presencialitat: 'Presencial' }) }];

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

  // ======================= TUTOR/A D'EMPRESA =======================
  V.elMeuAlumnat = (el) => {
    const ps = U.ordenar(D.taula('Practiques'), (p) => `${{ 'En curs': 0, "Pendent d'inici": 1 }[p.estat] ?? 2}${p.data_inici}`);
    el.innerHTML = `
      <p class="intro">Alumnat que tens assignat com a tutor/a d'empresa. Pots actualitzar les hores fetes i registrar el seguiment.</p>
      <div class="graella-ofertes">${ps.map((p) => {
        const a = D.perId('Alumnes', p.alumne_id) || {};
        const segs = U.ordenar(D.taula('Seguiments').filter((s) => s.practica_id === p.id), 'data', -1);
        return `<article class="oferta">
          <header><h3>${esc(D.nomAlumne(a))}</h3>${C.chip(p.estat)}</header>
          <p class="empresa">${esc(a.cicle || '')} · <a href="mailto:${esc(a.email)}">${esc(a.email)}</a>${a.telefon ? ` · ${esc(a.telefon)}` : ''}</p>
          <ul class="dades-oferta">
            <li><span>Dates</span>${esc(U.fmtFecha(p.data_inici))} – ${esc(U.fmtFecha(p.data_fi))}</li>
            <li><span>Horari</span>${esc(p.horari || '—')}</li>
            <li><span>Tutor/a centre</span>${esc(D.nomTutor(p.tutor_centre_id))}</li>
          </ul>
          ${C.progreso(U.num(p.hores_fetes), U.num(p.hores_totals), p.estat === 'En curs' ? D.horesPrevistes(p) : undefined)}
          <details><summary>Seguiment (${segs.length})</summary><ol class="linea-tiempo">${segs.map((s) => `<li><div class="punto"></div><div><strong>${esc(U.fmtFecha(s.data))}</strong> · ${esc(s.tipus)}<p>${esc(s.resum)}</p></div></li>`).join('') || '<li class="tenue">Encara no hi ha seguiments.</li>'}</ol></details>
          ${p.estat === 'En curs' || p.estat === "Pendent d'inici" ? `<footer>
            <button type="button" class="boton mini secundario" data-hores="${p.id}">Actualitza hores</button>
            <button type="button" class="boton mini" data-seguiment="${p.id}">+ Seguiment</button></footer>` : ''}
        </article>`;
      }).join('') || '<p class="tenue">Ara mateix no tens alumnat assignat.</p>'}</div>`;
    el.querySelectorAll('[data-seguiment]').forEach((b) => { b.onclick = () => V.formSeguiment(D.perId('Practiques', b.dataset.seguiment)); });
    el.querySelectorAll('[data-hores]').forEach((b) => {
      b.onclick = () => {
        const p = D.perId('Practiques', b.dataset.hores);
        C.formulario({
          titulo: `Hores de ${D.nomAlumneId(p.alumne_id)}`,
          valores: p,
          campos: [{ clave: 'hores_fetes', titulo: `Hores fetes (de ${p.hores_totals})`, tipo: 'number', min: 0, max: U.num(p.hores_totals), requerido: true }],
          alGuardar: async (v) => { await D.desar('Practiques', { id: p.id, hores_fetes: v.hores_fetes }); C.aviso('Hores actualitzades'); App.refrescar(); },
        });
      };
    });
  };

  // ======================= ALUMNE/A =======================
  V.laMevaPractica = (el) => {
    const jo = D.taula('Alumnes')[0];
    const p = jo && D.practicaActual(jo.id);
    if (!p || p.estat === 'Cancel·lada') {
      el.innerHTML = `<p class="intro">Encara no tens cap pràctica assignada.</p><p><a class="boton" href="#/ofertes-alumne">Mira les ofertes per al teu cicle</a> <a class="boton secundario" href="#/les-meves-candidatures">Les meves candidatures</a></p>`;
      return;
    }
    const e = D.perId('Empreses', p.empresa_id) || {};
    const te = D.perId('Tutors', p.tutor_empresa_id) || {};
    const tc = D.perId('Tutors', p.tutor_centre_id) || {};
    const docs = D.taula('Documents').filter((d) => d.practica_id === p.id);
    el.innerHTML = `
      <div class="cabecera-ficha"><div><strong>${esc(e.nom || '')}</strong> ${C.chip(p.estat)}</div></div>
      <div class="rejilla-2">
        ${C.tarjeta('La meva pràctica', C.ficha([
          ['Empresa', esc(e.nom)], ['Adreça', esc([e.adreca, e.poblacio].filter(Boolean).join(', '))],
          ['Dates', `${esc(U.fmtFecha(p.data_inici))} – ${esc(U.fmtFecha(p.data_fi))}`], ['Horari', esc(p.horari)],
          ['Modalitat', esc(`${p.modalitat} · ${p.presencialitat}`)],
          ['Hores', C.progreso(U.num(p.hores_fetes), U.num(p.hores_totals), p.estat === 'En curs' ? D.horesPrevistes(p) : undefined)],
        ]))}
        ${C.tarjeta('Contactes', C.ficha([
          ["Tutor/a d'empresa", `${esc(te.nom || '—')}${te.email ? `<br><a href="mailto:${esc(te.email)}">${esc(te.email)}</a>` : ''}`],
          ['Tutor/a del centre', `${esc(tc.nom || '—')}${tc.email ? `<br><a href="mailto:${esc(tc.email)}">${esc(tc.email)}</a>` : ''}`],
        ]) + `<h3>Documentació</h3><ul class="docs">${docs.map((d) => `<li>${C.chip(d.estat)} ${esc(d.document)} <small class="tenue">límit ${esc(U.fmtFecha(d.data_limit))}</small></li>`).join('') || '<li class="tenue">Sense documents</li>'}</ul>`)}
      </div>`;
  };

  V.perfil = (el) => {
    const jo = D.taula('Alumnes')[0];
    if (!jo) { el.innerHTML = '<p>No s\'han trobat les teves dades.</p>'; return; }
    el.innerHTML = `${C.tarjeta('Les meves dades', C.ficha([
      ['Nom', esc(D.nomAlumne(jo))], ['Correu', esc(jo.email)], ['Cicle', esc(`${jo.cicle} · ${jo.grup}`)], ['Curs', esc(jo.curs)],
      ['Telèfon', esc(jo.telefon)], ['CV', jo.cv_url ? `<a href="${esc(jo.cv_url)}" target="_blank" rel="noopener">${esc(jo.cv_url)}</a>` : '<span class="alerta-text">Afegeix l\'enllaç al teu CV perquè les empreses el puguin veure</span>'],
    ]), '<button type="button" class="boton mini" id="b-edita">Edita</button>')}
      <p class="tenue">Si alguna altra dada no és correcta, avisa coordinació.</p>`;
    el.querySelector('#b-edita').onclick = () => C.formulario({
      titulo: 'Les meves dades',
      valores: jo,
      campos: [
        { clave: 'telefon', titulo: 'Telèfon', tipo: 'tel' },
        { clave: 'cv_url', titulo: 'Enllaç al CV (Drive, LinkedIn, portfoli…)', tipo: 'url', completo: true, ayuda: 'Assegura\'t que l\'enllaç es pot obrir sense permisos especials.' },
      ],
      alGuardar: async (v) => { await D.desar('Alumnes', { id: jo.id, ...v }); C.aviso('Dades desades'); App.refrescar(); },
    });
  };
})();
