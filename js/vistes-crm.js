/* CRM d'empreses (admin): prospecció, alta/edició/baixa, fitxa i empreses que acullen alumnat. */
window.Vistes = window.Vistes || {};

(() => {
  const { esc } = U;
  const V = window.Vistes;

  const SECTORS_BASE = ['Desenvolupament de programari', 'Agència digital', 'Sistemes i xarxes', 'Ciberseguretat', 'Suport tècnic',
    'Consultoria TIC', 'Videojocs', 'Animació 3D', 'Comerç electrònic', 'Administració pública'];
  const ORIGENS = ['Antic alumne', "Fira d'empreses", 'LinkedIn', 'Recomanació', 'Borsa de treball', "L'empresa ens va contactar", 'Alta des del portal', 'Altres'];
  const TIPUS_CONTACTE = ['Trucada', 'Correu', 'Reunió', 'Visita', 'LinkedIn', 'Altres'];
  const RESULTATS = ['Positiu', 'Neutre', 'Sense resposta', 'Negatiu'];
  const CONVENIS = ['Sense conveni', 'Pendent de signatura', 'Signat', 'Caducat'];

  const sectors = () => [...new Set([...SECTORS_BASE, ...U.unicos(D.taula('Empreses'), 'sector')])].sort((a, b) => a.localeCompare(b, 'ca'));
  const tutorsDe = (e) => D.taula('Tutors').filter((t) => t.empresa_id === e.id && t._origen === 'import_empresa');
  const opcionsTutors = () => D.tutorsCentre().map((t) => ({ valor: t.id, texto: t.nom }));
  V.sectors = sectors;

  const properContacte = (e) => {
    if (!e.proper_contacte) return '<span class="tenue">—</span>';
    const n = U.diasDesdeHoy(e.proper_contacte);
    const to = n < 0 ? 'critico' : n <= 7 ? 'aviso' : 'neutro';
    return `<span class="chip chip-${to}" data-tip="${esc(U.fmtFecha(e.proper_contacte))}"><span aria-hidden="true">${n < 0 ? '!' : '◷'}</span>${esc(U.relativo(e.proper_contacte))}</span>`;
  };

  const conveni = (e) => {
    let html = C.chip(e.conveni_estat || 'Sense conveni');
    if (e.conveni_estat === 'Signat' && e.conveni_vigencia) {
      const n = U.diasDesdeHoy(e.conveni_vigencia);
      html += n <= 60 ? ` <small class="alerta-text">caduca ${esc(U.relativo(e.conveni_vigencia))}</small>` : ` <small class="tenue">fins al ${esc(U.fmtFecha(e.conveni_vigencia))}</small>`;
    }
    return html;
  };
  V.conveni = conveni;

  // Cicles amb què treballa una empresa: els de l'alumnat amb acord i els de les seves ofertes
  const ciclesEmpresa = (empresaId) => [...new Set([
    ...D.practiquesEmpresa(empresaId).map((p) => (D.perId('Alumnes', p.alumne_id) || {}).cicle),
    ...D.taula('Ofertes').filter((o) => o.empresa_id === empresaId).flatMap((o) => Regles.ciclesOferta(o)),
  ].filter(Boolean))];
  const alumnatActual = (empresaId, ambPendents) => D.practiquesEmpresa(empresaId)
    .filter((p) => p.estat === 'En curs' || (ambPendents && p.estat === "Pendent d'inici"));

  // ---------- Formularis ----------
  // Les dades de l'empresa vénen de la pestanya import_empresa (formulari d'empreses) i només es llegeixen.
  // Des del portal només es porta el seguiment del CRM.
  function formEmpresa(e, enDesar) {
    C.formulario({
      titulo: `Seguiment CRM · ${e.nom}`,
      intro: "Les dades de l'empresa surten de la pestanya <strong>import_empresa</strong> i aquí només es poden consultar. Aquí es desa el seguiment del CRM.",
      valores: e,
      campos: [
        { clave: 'etapa_crm', titulo: 'Etapa CRM', tipo: 'select', opciones: D.ETAPES_CRM, requerido: true },
        { clave: 'responsable_id', titulo: 'Responsable al centre', tipo: 'select', opciones: opcionsTutors() },
        { clave: 'proper_contacte', titulo: 'Proper contacte', tipo: 'date' },
        { clave: 'origen', titulo: 'Origen del contacte', lista: ORIGENS },
        { clave: 'sector', titulo: 'Sector', lista: sectors() },
        { clave: 'web', titulo: 'Web', tipo: 'url' },
        { clave: 'places', titulo: 'Places ofertes', tipo: 'number', min: 0 },
        { clave: 'conveni_estat', titulo: 'Conveni', tipo: 'select', opciones: CONVENIS },
        { clave: 'conveni_num', titulo: 'Núm. de conveni' },
        { clave: 'conveni_vigencia', titulo: 'Vigència del conveni', tipo: 'date' },
        { clave: 'valoracio', titulo: 'Valoració (1-5)', tipo: 'number', min: 1, max: 5 },
        { clave: 'descripcio', titulo: 'Notes del CRM', tipo: 'textarea' },
      ],
      alGuardar: async (v) => {
        const desada = await D.desar('Empreses', { id: e.id, ...v });
        C.aviso('Seguiment desat');
        (enDesar || App.refrescar)(desada);
      },
    });
  }
  V.formEmpresa = formEmpresa;

  function formInteraccio(empresa, i) {
    const nova = !i;
    C.formulario({
      titulo: nova ? `Registra un contacte amb ${empresa.nom}` : 'Edita el contacte',
      valores: i || { data: U.iso(U.hoy()), tipus: 'Trucada', resultat: 'Positiu', autor_id: empresa.responsable_id },
      campos: [
        { clave: 'data', titulo: 'Data', tipo: 'date', requerido: true },
        { clave: 'tipus', titulo: 'Tipus', tipo: 'select', opciones: TIPUS_CONTACTE, requerido: true },
        { clave: 'autor_id', titulo: 'Qui', tipo: 'select', opciones: opcionsTutors() },
        { clave: 'resultat', titulo: 'Resultat', tipo: 'select', opciones: RESULTATS },
        { clave: 'resum', titulo: 'Resum', tipo: 'textarea', requerido: true },
        ...(nova ? [
          { clave: '_etapa', titulo: "Mou a l'etapa", tipo: 'select', opciones: D.ETAPES_CRM, defecto: empresa.etapa_crm },
          { clave: '_proper', titulo: 'Proper contacte', tipo: 'date', defecto: '' },
        ] : []),
      ],
      alGuardar: async (v) => {
        const { _etapa, _proper, ...dades } = v;
        await D.desar('Interaccions', { ...(i || {}), ...dades, empresa_id: empresa.id });
        if (nova) {
          const canvis = {};
          if (_etapa && _etapa !== empresa.etapa_crm) canvis.etapa_crm = _etapa;
          if (_proper !== undefined && _proper !== empresa.proper_contacte) canvis.proper_contacte = _proper;
          if (Object.keys(canvis).length) await D.desar('Empreses', { id: empresa.id, ...canvis });
        }
        C.aviso('Contacte registrat');
        App.refrescar();
      },
      alBorrar: nova ? null : async () => { await D.esborrar('Interaccions', i.id); C.aviso('Contacte eliminat'); App.refrescar(); },
    });
  }

  function formTutorEmpresa(empresa, t) {
    C.formulario({
      titulo: t ? `Edita ${t.nom}` : `Nou tutor/a de ${empresa.nom}`,
      valores: t || {},
      intro: 'El tutor/a entrarà al portal amb aquest compte de Google i hi veurà el seu alumnat.',
      campos: [
        { clave: 'nom', titulo: 'Nom i cognoms', requerido: true, completo: true },
        { clave: 'email', titulo: 'Correu (compte de Google)', tipo: 'email', requerido: true },
        { clave: 'telefon', titulo: 'Telèfon', tipo: 'tel' },
        { clave: 'departament', titulo: 'Departament / càrrec' },
      ],
      alGuardar: async (v) => {
        await D.desar('Tutors', { ...(t || {}), ...v, tipus: 'Empresa', empresa_id: empresa.id });
        C.aviso('Tutor/a desat'); App.refrescar();
      },
      alBorrar: t ? async () => { await D.esborrar('Tutors', t.id); C.aviso('Tutor/a eliminat'); App.refrescar(); } : null,
    });
  }
  V.formTutorEmpresa = formTutorEmpresa;

  // ---------- Prospecció (embut tipus Kanban) ----------
  const filtre = { q: '', sector: '', responsable: '', vencuts: false, collaboradores: false };

  V.prospeccio = (el) => {
    const empreses = D.taula('Empreses');
    const enProspeccio = empreses.filter((e) => !['Col·laboradora', 'Descartada'].includes(e.etapa_crm));
    const vencuts = empreses.filter((e) => e.proper_contacte && U.diasDesdeHoy(e.proper_contacte) < 0 && e.etapa_crm !== 'Descartada');
    const calentes = empreses.filter((e) => ['Interessada', 'Negociant conveni'].includes(e.etapa_crm));
    const noves = empreses.filter((e) => e.etapa_crm === 'Col·laboradora' && U.diasDesdeHoy(e.data_alta) > -120);
    const agenda = U.ordenar(empreses.filter((e) => e.proper_contacte && e.etapa_crm !== 'Descartada' && U.diasDesdeHoy(e.proper_contacte) <= 14), 'proper_contacte');

    el.innerHTML = `
      <div class="kpis">
        ${C.kpi('En prospecció', enProspeccio.length, 'empreses que encara no col·laboren')}
        ${C.kpi('Interessades o negociant', calentes.length, 'a prop de col·laborar')}
        ${C.kpi('Contactes vençuts', vencuts.length, vencuts.length ? '<span class="alerta-text">cal revisar l\'agenda</span>' : 'tot al dia')}
        ${C.kpi('Noves col·laboradores', noves.length, 'darrers 4 mesos')}
      </div>
      <div class="herramientas">
        <input type="search" id="pq" placeholder="Cerca empresa, contacte, població…" value="${esc(filtre.q)}" aria-label="Cerca">
        <select id="psector" aria-label="Sector"><option value="">Sector: tots</option>${sectors().map((s) => `<option ${s === filtre.sector ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
        <select id="presp" aria-label="Responsable"><option value="">Responsable: tots</option>${opcionsTutors().map((o) => `<option value="${o.valor}" ${o.valor === filtre.responsable ? 'selected' : ''}>${esc(o.texto)}</option>`).join('')}</select>
        <label class="check"><input type="checkbox" id="pvenc" ${filtre.vencuts ? 'checked' : ''}> Només contactes vençuts</label>
        <label class="check"><input type="checkbox" id="pcol" ${filtre.collaboradores ? 'checked' : ''}> Mostra les col·laboradores</label>
      </div>
      <div class="kanban" id="kanban"></div>
      ${C.tarjeta('Agenda de contactes (vençuts i propers 14 dies)', agenda.length ? `<ul class="agenda">${agenda.map((e) => `
          <li>${properContacte(e)} <a href="#/crm/empresa/${e.id}">${esc(e.nom)}</a> ${C.chip(e.etapa_crm)}
          <span class="tenue">${esc(D.nomTutor(e.responsable_id))}</span>
          <button type="button" class="boton mini secundario" data-contacte="${e.id}">Registra contacte</button></li>`).join('')}</ul>`
        : '<p class="tenue">No hi ha contactes programats per a les properes dues setmanes.</p>')}`;

    const pintar = () => {
      let llista = empreses.filter((e) => U.coincide(`${e.nom} ${e.contacte} ${e.poblacio} ${e.sector} ${e.observacions}`, filtre.q));
      if (filtre.sector) llista = llista.filter((e) => e.sector === filtre.sector);
      if (filtre.responsable) llista = llista.filter((e) => e.responsable_id === filtre.responsable);
      if (filtre.vencuts) llista = llista.filter((e) => e.proper_contacte && U.diasDesdeHoy(e.proper_contacte) < 0);
      const etapes = D.ETAPES_CRM.filter((x) => filtre.collaboradores || x !== 'Col·laboradora');
      const grups = U.agrupar(llista, (e) => e.etapa_crm || 'Identificada');
      el.querySelector('#kanban').innerHTML = etapes.map((etapa) => `
        <div class="columna" data-etapa="${esc(etapa)}">
          <header>${C.chip(etapa)}<span class="contador">${(grups[etapa] || []).length}</span></header>
          <div class="tarjetas">
            ${U.ordenar(grups[etapa] || [], (e) => e.proper_contacte || '9999').map((e) => {
              const ult = D.darreraInteraccio(e.id);
              const seguent = D.ETAPES_CRM[D.ETAPES_CRM.indexOf(etapa) + 1];
              const potAvancar = seguent && !['Col·laboradora', 'Descartada'].includes(etapa) && seguent !== 'Descartada';
              return `<article class="ficha-kanban" draggable="true" data-id="${e.id}">
                <a href="#/crm/empresa/${e.id}"><strong>${esc(e.nom)}</strong></a>
                <small>${esc(e.sector || 'Sense sector')} · ${esc(e.poblacio || '—')}</small>
                <small>Resp.: ${esc(D.nomTutor(e.responsable_id))}</small>
                <div class="pie">${properContacte(e)}<small class="tenue">${ult ? `darrer: ${esc(U.relativo(ult.data))}` : 'sense contactes'}</small></div>
                <div class="pie">
                  <button type="button" class="boton mini secundario" data-contacte="${e.id}">+ Contacte</button>
                  ${potAvancar ? `<button type="button" class="boton mini" data-avanca="${e.id}" data-a="${esc(seguent)}" data-tip="Mou a «${esc(seguent)}»">${esc(seguent)} →</button>` : ''}
                </div>
              </article>`;
            }).join('') || '<p class="tenue vacio-col">Arrossega-hi una empresa</p>'}
          </div>
        </div>`).join('');
    };
    pintar();

    const moure = async (id, etapa) => {
      const e = D.perId('Empreses', id);
      if (!e || e.etapa_crm === etapa) return;
      await D.desar('Empreses', { id, etapa_crm: etapa });
      C.aviso(`${e.nom} → ${etapa}${etapa === 'Col·laboradora' && e.conveni_estat !== 'Signat' ? '. Recorda registrar el conveni.' : ''}`);
      App.refrescar();
    };

    el.querySelector('#pq').addEventListener('input', U.debounce((ev) => { filtre.q = ev.target.value; pintar(); }));
    el.querySelector('#psector').addEventListener('change', (ev) => { filtre.sector = ev.target.value; pintar(); });
    el.querySelector('#presp').addEventListener('change', (ev) => { filtre.responsable = ev.target.value; pintar(); });
    el.querySelector('#pvenc').addEventListener('change', (ev) => { filtre.vencuts = ev.target.checked; pintar(); });
    el.querySelector('#pcol').addEventListener('change', (ev) => { filtre.collaboradores = ev.target.checked; pintar(); });

    el.addEventListener('click', (ev) => {
      const c = ev.target.closest('[data-contacte]');
      if (c) formInteraccio(D.perId('Empreses', c.dataset.contacte));
      const a = ev.target.closest('[data-avanca]');
      if (a) moure(a.dataset.avanca, a.dataset.a);
    });
    // Arrossegar i deixar anar entre columnes
    const kb = el.querySelector('#kanban');
    kb.addEventListener('dragstart', (ev) => { const f = ev.target.closest('.ficha-kanban'); if (f) { ev.dataTransfer.setData('text/plain', f.dataset.id); f.classList.add('arrastrando'); } });
    kb.addEventListener('dragend', (ev) => { const f = ev.target.closest('.ficha-kanban'); if (f) f.classList.remove('arrastrando'); });
    kb.addEventListener('dragover', (ev) => { const col = ev.target.closest('.columna'); if (col) { ev.preventDefault(); col.classList.add('soltar'); } });
    kb.addEventListener('dragleave', (ev) => { const col = ev.target.closest('.columna'); if (col && !col.contains(ev.relatedTarget)) col.classList.remove('soltar'); });
    kb.addEventListener('drop', (ev) => {
      const col = ev.target.closest('.columna'); if (!col) return;
      ev.preventDefault(); col.classList.remove('soltar');
      moure(ev.dataTransfer.getData('text/plain'), col.dataset.etapa);
    });
  };

  // ---------- Llistat d'empreses (pestanya import_empresa, només lectura) ----------
  const mail = (m) => (m ? `<a href="mailto:${esc(m)}">${esc(m)}</a>` : '');
  V.empreses = (el) => {
    const empreses = D.taula('Empreses');
    el.innerHTML = `<p class="tenue">Empreses de la pestanya <strong>import_empresa</strong>. Les altes i els canvis de dades des del portal s'hi desen; el seguiment del CRM es porta a la fitxa de cada empresa.</p><div id="t-empreses"></div>`;
    C.tabla(el.querySelector('#t-empreses'), {
      id: 'empreses',
      filas: empreses,
      exportar: 'empreses',
      ordenInicial: { clave: 'nom', dir: 1 },
      buscar: (e) => `${e.nom} ${e.cif} ${e.contacte} ${e.email} ${e.poblacio} ${e.tipus} ${e.resp_nom} ${tutorsDe(e).map((t) => t.nom).join(' ')} ${e.observacions}`,
      filtros: [
        { titulo: 'Tipus', clave: 'tipus', opciones: U.unicos(empreses, 'tipus') },
        { titulo: 'Ubicació', clave: 'poblacio', opciones: U.unicos(empreses, 'poblacio') },
        { titulo: 'Etapa CRM', clave: 'etapa_crm', opciones: D.ETAPES_CRM },
        { titulo: 'Cicle', valor: (e) => ciclesEmpresa(e.id), opciones: D.cicles() },
        { titulo: 'Acull alumnat', valor: (e) => (alumnatActual(e.id).length ? 'Sí' : 'No'), opciones: ['Sí', 'No'] },
      ],
      alClicar: (e) => { location.hash = `#/crm/empresa/${e.id}`; },
      columnas: [
        { clave: 'data_alta', titulo: 'Marca de temps', html: (e) => esc(U.fmtFecha(e.data_alta)), texto: (e) => e.data_alta },
        { clave: 'nom', titulo: 'Nom', html: (e) => `<a href="#/crm/empresa/${e.id}"><strong>${esc(e.nom)}</strong></a>${e._origen === 'cicle' ? '<br><small class="tenue">Només a la pestanya del cicle</small>' : ''}` },
        { clave: 'cif', titulo: 'CIF/NIF' },
        { clave: 'tutor_nom', titulo: 'Tutors', html: (e) => tutorsDe(e).map((t) => `${esc(t.nom)}${t.email ? `<br><small>${mail(t.email)}</small>` : ''}`).join('<br>') || '<span class="tenue">—</span>', texto: (e) => tutorsDe(e).map((t) => t.nom).join('; ') },
        { clave: 'tipus', titulo: 'Tipus' },
        { clave: 'poblacio', titulo: 'Ubicació', texto: (e) => [e.poblacio, e.codi_postal].filter(Boolean).join(' · ') },
        { clave: 'adreca', titulo: 'Adreça' },
        { clave: 'telefon', titulo: 'Telèfon' },
        { clave: 'ccae', titulo: 'CCAE' },
        { clave: 'contacte', titulo: 'Persona de contacte', html: (e) => `${esc(e.contacte)}${e.email ? `<br><small>${mail(e.email)}</small>` : ''}${e.telefon_contacte ? `<br><small>${esc(e.telefon_contacte)}</small>` : ''}`, texto: (e) => `${e.contacte} ${e.email} ${e.telefon_contacte}`.trim() },
        { clave: 'resp_nom', titulo: 'Responsable', html: (e) => `${esc(e.resp_nom)}${e.resp_carrec ? `<br><small class="tenue">${esc(e.resp_carrec)}</small>` : ''}`, texto: (e) => `${e.resp_nom} ${e.resp_carrec}`.trim() },
        { clave: 'cicles', titulo: 'Cicles', texto: (e) => ciclesEmpresa(e.id).join(', ') },
        { clave: 'etapa_crm', titulo: 'Etapa CRM', html: (e) => C.chip(e.etapa_crm) },
      ],
    });
  };

  V.empreses.acciones = () => [{ texto: '+ Nova empresa', accion: () => V.formDadesEmpresa() }];

  // ---------- Empreses que acullen alumnat ----------
  let ambPendents = false;
  V.acollint = (el) => {
    const files = D.taula('Empreses').map((e) => ({ e, ps: alumnatActual(e.id, ambPendents) })).filter((x) => x.ps.length);
    const total = files.reduce((n, x) => n + x.ps.length, 0);
    const senseSeguiment = files.flatMap((x) => x.ps).filter((p) => {
      if (p.estat !== 'En curs') return false;
      const s = D.darrerSeguiment(p.id);
      return !s || U.diasDesdeHoy(s.data) < -30;
    });
    el.innerHTML = `
      <div class="kpis">
        ${C.kpi('Empreses acollint', files.length, ambPendents ? 'en curs o a punt de començar' : 'amb pràctiques en curs')}
        ${C.kpi('Alumnat a empresa', total, '')}
        ${C.kpi('Sense seguiment > 30 dies', senseSeguiment.length, senseSeguiment.length ? '<span class="alerta-text">pràctiques a revisar</span>' : 'tot al dia', 'seguiment')}
      </div>
      <div class="herramientas"><label class="check"><input type="checkbox" id="incl" ${ambPendents ? 'checked' : ''}> Inclou també les pràctiques pendents d'inici</label></div>
      <div id="t-acollint"></div>`;
    el.querySelector('#incl').addEventListener('change', (ev) => { ambPendents = ev.target.checked; App.refrescar(); });
    const ciclesDe = (x) => U.unicos(x.ps.map((p) => D.perId('Alumnes', p.alumne_id) || {}), 'cicle').join(', ');
    C.tabla(el.querySelector('#t-acollint'), {
      id: 'acollint',
      filas: files,
      exportar: 'empreses-acollint-alumnat',
      ordenInicial: { clave: 'empresa', dir: 1 },
      buscar: (x) => `${x.e.nom} ${x.e.sector} ${x.e.poblacio} ${x.ps.map((p) => D.nomAlumneId(p.alumne_id)).join(' ')}`,
      filtros: [
        { titulo: 'Sector', valor: (x) => x.e.sector, opciones: U.unicos(files.map((x) => x.e), 'sector') },
        { titulo: 'Cicles', valor: ciclesDe, opciones: U.unicos(files.map((x) => ({ c: ciclesDe(x) })), 'c') },
      ],
      alClicar: (x) => { location.hash = `#/crm/empresa/${x.e.id}`; },
      columnas: [
        { clave: 'empresa', titulo: 'Empresa', html: (x) => `<a href="#/crm/empresa/${x.e.id}"><strong>${esc(x.e.nom)}</strong></a><br><small class="tenue">${esc(x.e.sector)} · ${esc(x.e.poblacio)}</small>`, texto: (x) => x.e.nom },
        { clave: 'n', titulo: 'Núm. alumnes', clase: 'num', texto: (x) => x.ps.length },
        { clave: 'alumnes', titulo: 'Alumnat', orden: false,
          html: (x) => x.ps.map((p) => { const a = D.perId('Alumnes', p.alumne_id); return `<div><a href="#/alumne/${p.alumne_id}">${esc(D.nomAlumne(a))}</a> <small class="tenue">${esc(a ? a.cicle : '')}</small> ${p.estat !== 'En curs' ? C.chip(p.estat) : ''}</div>`; }).join(''),
          texto: (x) => x.ps.map((p) => `${D.nomAlumneId(p.alumne_id)} (${(D.perId('Alumnes', p.alumne_id) || {}).cicle || ''})`).join(' | ') },
        { clave: 'cicles', titulo: 'Cicles', texto: ciclesDe },
        { clave: 'tutor', titulo: "Tutor/a d'empresa", orden: false, texto: (x) => U.unicos(x.ps.map((p) => ({ n: D.nomTutor(p.tutor_empresa_id) })), 'n').join(', ') },
        { clave: 'fi', titulo: 'Propera finalització', html: (x) => { const f = U.ordenar(x.ps, 'data_fi')[0]; return f ? `${esc(U.fmtFecha(f.data_fi))}<br><small class="tenue">${esc(U.relativo(f.data_fi))}</small>` : '—'; }, texto: (x) => (U.ordenar(x.ps, 'data_fi')[0] || {}).data_fi },
        { clave: 'conveni', titulo: 'Conveni', html: (x) => conveni(x.e), texto: (x) => `${x.e.conveni_estat} ${x.e.conveni_vigencia}`.trim() },
        { clave: 'contacte', titulo: 'Contacte', html: (x) => `${esc(x.e.contacte)}<br><small>${esc(x.e.telefon)}</small>`, texto: (x) => `${x.e.contacte} ${x.e.telefon} ${x.e.email}`.trim() },
      ],
    });
  };

  // ---------- Fitxa d'empresa ----------
  V.empresa = (el, id) => {
    const e = D.perId('Empreses', id);
    if (!e) { el.innerHTML = '<p>No s\'ha trobat l\'empresa. Potser s\'ha eliminat.</p><p><a href="#/crm/empreses">Torna al llistat</a></p>'; return; }
    App.titol(e.nom);
    const interaccions = U.ordenar(D.taula('Interaccions').filter((i) => i.empresa_id === id), 'data', -1);
    const practiques = U.ordenar(D.practiquesEmpresa(id), 'data_inici', -1);
    const tutors = D.taula('Tutors').filter((t) => t.empresa_id === id);
    // Tutors d'empresa del formulari: una fila d'import_empresa per tutor/a
    const tutorsImp = tutors.filter((t) => t._origen === 'import_empresa');
    const ofertes = D.taula('Ofertes').filter((o) => o.empresa_id === id);
    const ocupades = D.placesOcupades(id);
    const usuari = D.taula('Usuaris').find((u) => u.rol === 'empresa' && u.ref_id === id);

    el.innerHTML = `
      <p class="migas"><a href="#/crm/empreses">Empreses</a> › ${esc(e.nom)}</p>
      <div class="cabecera-ficha">
        <div>${C.chip(e.etapa_crm)} ${C.chip(e.conveni_estat || 'Sense conveni')} ${e.sector ? `<span class="tenue">${esc(e.sector)}</span>` : ''}
          ${usuari ? `<span class="tenue">· Accés al portal: ${C.chip(usuari.estat)}</span>` : ''}</div>
        <div class="acciones">
          <button type="button" class="boton secundario" id="b-oferta">+ Publica oferta</button>
          <button type="button" class="boton secundario" id="b-contacte">Registra contacte</button>
          <button type="button" class="boton secundario" id="b-dades">Edita les dades</button>
          <button type="button" class="boton" id="b-edita">Seguiment CRM</button>
        </div>
      </div>
      <div class="rejilla-2">
        ${C.tarjeta("Dades de l'empresa · import_empresa", C.ficha([
          ['Nom', esc(e.nom)], ['CIF/NIF', esc(e.cif)], ['Tipus', esc(e.tipus)],
          ['Adreça', esc([e.adreca, e.codi_postal, e.poblacio].filter(Boolean).join(', '))],
          ['Telèfon', e.telefon ? `<a href="tel:${esc(e.telefon.replace(/\s/g, ''))}">${esc(e.telefon)}</a>` : ''],
          ['Codi CCAE', esc(e.ccae)], ['Centre de treball', esc([e.centre_treball, e.ct_nom, [e.ct_via, e.ct_numero].filter(Boolean).join(' '), e.ct_resta, e.ct_codi_postal].filter(Boolean).join(' · '))],
          ['Formulari omplert per', esc([e.contacte, e.telefon_contacte].filter(Boolean).join(' · ')) + (e.email ? `<br>${mail(e.email)}` : '')],
          ['Marca de temps', esc(U.fmtFecha(e.data_alta))],
          ['Responsable', esc([e.resp_nom, e.resp_carrec, e.resp_dni].filter(Boolean).join(' · ')) + (e.resp_email ? `<br>${mail(e.resp_email)}` : '') + (e.resp_telefon ? `<br>${esc(e.resp_telefon)}${e.resp_extensio ? ` (ext. ${esc(e.resp_extensio)})` : ''}` : '')],
          ['Responsable i tutor/a són la mateixa persona?', esc(e.mateixa_persona)],
          [tutorsImp.length > 1 ? `Tutors (${tutorsImp.length} files del formulari)` : 'Tutor/a', tutorsImp.map((t) => esc([t.nom, t.carrec].filter(Boolean).join(' · ')) + (t.email ? `<br>${mail(t.email)}` : '') + (t.telefon ? `<br>${esc(t.telefon)}` : '')).join('<hr class="sep-tutor">')],
          ['Observacions', esc(e.observacions)],
        ]) + (e._origen === 'cicle' ? `<p class="nota nota-aviso">Aquesta empresa només surt a les pestanyes dels cicles: encara no ha omplert el formulari d'empreses (import_empresa).</p>` : ''))}
        ${C.tarjeta('Seguiment CRM', C.ficha([
          ['Etapa', C.chip(e.etapa_crm)], ['Responsable al centre', esc(D.nomTutor(e.responsable_id))], ['Proper contacte', properContacte(e)],
          ['Origen', esc(e.origen)], ['Sector', esc(e.sector)], ['Web', e.web ? `<a href="${esc(e.web)}" target="_blank" rel="noopener">${esc(e.web)}</a>` : ''],
          ['Notes', esc(e.descripcio)],
        ]))}
        ${C.tarjeta('Conveni i places', C.ficha([
          ['Estat', conveni(e)], ['Núm. de conveni', esc(e.conveni_num)], ['Vigència', esc(e.conveni_vigencia ? U.fmtFecha(e.conveni_vigencia) : '')],
          ['Places ofertes', esc(U.num(e.places))], ['Ocupades / reservades', esc(ocupades)],
          ['Lliures', U.num(e.places) - ocupades > 0 ? `<strong>${U.num(e.places) - ocupades}</strong>` : '0'],
          ['Valoració', e.valoracio ? `<span aria-label="${U.num(e.valoracio)} de 5">${'★'.repeat(U.num(e.valoracio))}${'☆'.repeat(5 - U.num(e.valoracio))}</span>` : ''],
        ]) + `<h3>Tutors d'empresa</h3>${tutors.length ? `<ul class="lista">${tutors.map((t) => `<li><a href="#" data-tutor="${t.id}">${esc(t.nom)}</a> <small class="tenue">${esc([t.email, t.telefon].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul>` : '<p class="tenue">No hi ha tutors registrats.</p>'}
          <button type="button" class="boton mini secundario" id="b-tutor">+ Afegeix tutor/a</button>`)}
      </div>
      ${C.tarjeta(`Ofertes (${ofertes.length})`, ofertes.length ? `<ul class="lista">${U.ordenar(ofertes, 'data_publicacio', -1).map((o) => `<li><a href="#/oferta/${o.id}">${esc(o.titol)}</a> ${C.chip(o.estat)} <small class="tenue">${esc(Regles.ciclesOferta(o).join(', '))} · ${D.candidaturesOferta(o.id).length} candidatures</small></li>`).join('')}</ul>` : '<p class="tenue">Encara no hi ha ofertes.</p>')}
      ${C.tarjeta(`Alumnat en aquesta empresa (${practiques.length})`, practiques.length ? `<div class="tabla-envoltorio"><table class="tabla"><thead><tr><th>Alumne/a</th><th>Cicle</th><th>Estat</th><th>Dates</th><th>Hores</th><th>Tutor/a centre</th></tr></thead><tbody>
        ${practiques.map((p) => { const a = D.perId('Alumnes', p.alumne_id); return `<tr><td><a href="#/alumne/${p.alumne_id}">${esc(D.nomAlumne(a))}</a></td><td>${esc(a ? a.cicle : '')}</td><td>${C.chip(p.estat)}</td>
          <td>${esc(U.fmtFecha(p.data_inici))} – ${esc(U.fmtFecha(p.data_fi))}</td><td>${C.progreso(U.num(p.hores_fetes), U.num(p.hores_totals), p.estat === 'En curs' ? D.horesPrevistes(p) : undefined)}</td><td>${esc(D.nomTutor(p.tutor_centre_id))}</td></tr>`; }).join('')}
        </tbody></table></div>` : '<p class="tenue">Aquesta empresa encara no ha acollit alumnat.</p>')}
      ${C.tarjeta(`Historial de contactes (${interaccions.length})`, interaccions.length ? `<ol class="linea-tiempo">${interaccions.map((i) => `
          <li><div class="punto"></div><div><strong>${esc(U.fmtFecha(i.data))}</strong> · ${esc(i.tipus)} · ${esc(D.nomTutor(i.autor_id))} ${C.chip(i.resultat)}
          <p>${esc(i.resum)}</p><button type="button" class="enlace-boton" data-interaccio="${i.id}">Edita</button></div></li>`).join('')}</ol>`
        : '<p class="tenue">Encara no hi ha contactes registrats.</p>', '<button type="button" class="boton mini" id="b-contacte2">+ Registra contacte</button>')}`;

    el.querySelector('#b-edita').onclick = () => formEmpresa(e);
    el.querySelector('#b-contacte').onclick = () => formInteraccio(e);
    el.querySelector('#b-contacte2').onclick = () => formInteraccio(e);
    el.querySelector('#b-tutor').onclick = () => (e._origen === 'institut' ? V.formTutorImport(e) : formTutorEmpresa(e));
    el.querySelector('#b-dades').onclick = () => V.formDadesEmpresa(e);
    el.querySelector('#b-oferta').onclick = () => V.formOferta(null, { empresa_id: e.id });
    el.querySelectorAll('[data-interaccio]').forEach((b) => { b.onclick = () => formInteraccio(e, D.perId('Interaccions', b.dataset.interaccio)); });
    el.querySelectorAll('[data-tutor]').forEach((b) => {
      b.onclick = (ev) => {
        ev.preventDefault();
        const t = D.perId('Tutors', b.dataset.tutor);
        if (t._origen === 'import_empresa') V.formTutorImport(e, t); else formTutorEmpresa(e, t);
      };
    });
  };
})();
