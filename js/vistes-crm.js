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
  const opcionsTutors = CRM.responsables;
  const avui = () => U.iso(U.hoy());
  V.sectors = sectors;

  /** Propera acció oberta de l'empresa: què cal fer i quan. */
  const properaAccio = (e) => { const p = CRM.pendents(e)[0]; return p ? `${V.chipData(p.data)} ${esc(p.titol)}` : '<span class="tenue">—</span>'; };

  const conveni = (e) => {
    let html = C.chip(e.conveni_estat || 'Sense conveni');
    if (e.conveni_estat === 'Signat' && e.conveni_vigencia) {
      const n = U.diasDesdeHoy(e.conveni_vigencia);
      html += n <= 60 ? ` <small class="alerta-text">caduca ${esc(U.relativo(e.conveni_vigencia))}</small>` : ` <small class="tenue">fins al ${esc(U.fmtFecha(e.conveni_vigencia))}</small>`;
    }
    return html;
  };
  V.conveni = conveni;

  const ciclesEmpresa = CRM.cicles;
  const alumnatActual = (empresaId, ambPendents) => D.practiquesEmpresa(empresaId)
    .filter((p) => p.estat === 'En curs' || (ambPendents && p.estat === "Pendent d'inici"));

  // ---------- Formularis ----------
  // Les dades de l'empresa vénen de la pestanya import_empresa (formulari d'empreses) i només es llegeixen.
  // Des del portal només es porta el seguiment del CRM.
  function formEmpresa(e, enDesar) {
    C.formulario({
      titulo: `Seguiment CRM · ${e.nom}`,
      intro: "Les dades de l'empresa surten de la pestanya <strong>import_empresa</strong> i aquí només es poden consultar. Aquí es desa el seguiment del CRM. La fase es canvia amb «Canvia la fase».",
      valores: e,
      campos: [
        { clave: 'responsable_id', titulo: 'Responsable al centre', tipo: 'select', opciones: opcionsTutors() },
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

  // ---------- Perfil i empreses candidates (pestanya CRM_Empreses) ----------
  const campsCandidata = () => [
    { clave: 'nom', titulo: "Nom de l'empresa", requerido: true, completo: true },
    { clave: 'cif', titulo: 'CIF/NIF (si el saps)' }, { clave: 'poblacio', titulo: 'Població' },
    { clave: 'perfil', titulo: 'Perfil', tipo: 'checks', opciones: Regles.PERFILS },
    { clave: 'activitat', titulo: 'Activitat', lista: sectors() }, { clave: 'web', titulo: 'Web' },
    { clave: 'contacte', titulo: 'Persona de contacte' }, { clave: 'carrec', titulo: 'Càrrec' },
    { clave: 'email', titulo: 'Correu', tipo: 'email' }, { clave: 'telefon', titulo: 'Telèfon', tipo: 'tel' },
    { clave: 'origen', titulo: 'Origen', lista: ORIGENS }, { clave: 'responsable_id', titulo: 'Responsable al centre', tipo: 'select', opciones: opcionsTutors() },
    { clave: 'places', titulo: 'Places possibles', tipo: 'number', min: 0 }, { clave: 'notes', titulo: 'Notes', tipo: 'textarea' },
  ];
  function formCandidata(c) {
    C.formulario({
      titulo: c ? `Edita ${c.nom}` : 'Registra una empresa candidata',
      intro: "Es desa a la pestanya <strong>CRM_Empreses</strong>. No toca <strong>import_empresa</strong>: quan l'empresa ompli el formulari, el portal suggerirà vincular-les.",
      valores: c || { responsable_id: CRM.jo() },
      campos: campsCandidata(),
      alGuardar: async (v) => {
        const [id] = await D.desarLot([{ taula: 'CRM_Empreses', fila: { ...(c ? { id: c.id } : {}), ...v } }]);
        C.aviso('Empresa candidata desada');
        if (c) App.refrescar(); else location.hash = `#/crm/empresa/${id}`;
      },
      alBorrar: c ? async () => { await D.esborrar('CRM_Empreses', c.id); C.aviso('Candidata eliminada'); location.hash = '#/crm/empreses'; } : null,
    });
  }
  function formPerfil(e) {
    const f = CRM.vinculades(e.id)[0];
    const triats = CRM.perfils(e).filter((p) => p !== CRM.SENSE_PERFIL);
    C.formulario({
      titulo: `Perfil · ${e.nom}`,
      intro: "Si no en marques cap, es dedueix dels cicles i del sector.",
      valores: { perfil: triats.join(';') },
      campos: [{ clave: 'perfil', titulo: 'Perfils que busca', tipo: 'checks', opciones: Regles.PERFILS }],
      alGuardar: async (v) => {
        const altres = CRM.vinculades(e.id).slice(1).map((x) => ({ taula: 'CRM_Empreses', fila: { id: x.id, perfil: '' } }));
        await D.desarLot([{ taula: 'CRM_Empreses', fila: { ...(f ? { id: f.id } : { empresa_id: e.id }), perfil: v.perfil } }, ...altres]);
        C.aviso('Perfil desat'); App.refrescar();
      },
    });
  }

  // ---------- Canvi de fase (amb evidència) ----------
  const EVIDENCIA = {
    'Lead': 'Per què torna a ser un lead?', 'Primer contacte enviat': 'Què s\'ha enviat i on', 'Contacte': 'Quina resposta hi ha hagut', 'Reunió': 'Com s\'ha confirmat la cita',
    'Proposta enviada': 'Quina proposta s\'ha enviat', 'Proposta acceptada': 'Com consta l\'acceptació', 'Formalitzada': 'Què s\'ha signat', 'Tancada sense acord': 'Motiu',
  };
  function formFase(e, fase, defectes = {}) {
    const actual = CRM.fase(e);
    if (!fase) {
      C.formulario({
        titulo: `Canvia la fase · ${e.nom}`,
        intro: `Fase actual: ${C.chip(actual)}`,
        campos: [{ clave: 'fase', titulo: 'Fase nova', tipo: 'select', requerido: true, completo: true, opciones: Regles.FASES.filter((f) => f !== actual) }],
        textoGuardar: 'Continua',
        alGuardar: async (v) => formFase(e, v.fase, defectes),
      });
      return;
    }
    const tancada = fase === 'Tancada sense acord';
    const extres = {
      'Primer contacte enviat': [{ clave: 'canal', titulo: 'Canal', tipo: 'select', opciones: Regles.CANALS, defecto: 'Correu' }],
      'Contacte': [{ clave: 'canal', titulo: 'Canal', tipo: 'select', opciones: Regles.CANALS, defecto: 'Correu' }],
      'Reunió': [{ clave: 'cita', titulo: 'Dia i hora de la reunió', tipo: 'datetime-local', requerido: true }, { clave: 'participants', titulo: 'Participants' }],
      'Proposta enviada': [{ clave: 'places', titulo: 'Places proposades', tipo: 'number', min: 0, defecto: e.places }],
      'Proposta acceptada': [{ clave: 'confirmat_per', titulo: 'Qui ha confirmat', requerido: true }, { clave: 'places', titulo: 'Places acceptades', tipo: 'number', min: 0, defecto: e.places }, { clave: 'pendent_firmar', titulo: 'Què falta firmar', completo: true }],
      'Formalitzada': [{ clave: 'referencia', titulo: "Referència de l'acord o conveni", requerido: true, defecto: e.conveni_num }],
      'Tancada sense acord': [{ clave: 'reprendre', titulo: 'Reprendre el contacte el', tipo: 'date', min: avui() }],
    }[fase] || [];
    C.formulario({
      titulo: `${actual} → ${fase} · ${e.nom}`,
      intro: defectes._proposta ? 'El portal proposa aquest canvi de fase pel que acabes de registrar. Si no toca, cancel·la: el registre ja està desat.' : '',
      valores: { data: avui(), responsable_id: e.responsable_id || CRM.jo(), ...defectes },
      campos: [
        { clave: 'data', titulo: 'Data', tipo: 'date', requerido: true, max: avui() },
        { clave: 'responsable_id', titulo: 'Responsable', tipo: 'select', opciones: opcionsTutors(), requerido: true },
        ...extres,
        { clave: 'evidencia', titulo: EVIDENCIA[fase], tipo: 'textarea', requerido: true },
        ...(tancada || fase === 'Reunió' ? [] : [{ clave: '_titol', titulo: 'Proper pas (opcional)' }, { clave: '_data', titulo: 'Quan', tipo: 'date' }]),
      ],
      textoGuardar: 'Registra el canvi',
      alGuardar: async (v) => {
        const { _titol, _data, ...dades } = v;
        if (!!_titol !== !!_data) throw new Error('Per al proper pas, indica què cal fer i quan');
        const lot = [{ taula: 'CRM_Fases', fila: { ...dades, empresa_id: e.id, fase, comunicacio_id: defectes.comunicacio_id || '' } }];
        const pendent = (x) => lot.push({ taula: 'CRM_Pendents', fila: { empresa_id: e.id, responsable_id: v.responsable_id, ...x } });
        if (_titol) pendent({ tipus: 'Seguiment', titol: _titol, data: _data });
        if (fase === 'Reunió') pendent({ tipus: 'Reunió', titol: 'Reunió', data: v.cita.slice(0, 10), hora: v.cita.slice(11, 16), participants: v.participants, notes: v.evidencia });
        if (tancada) {
          CRM.pendents(e).filter((p) => !p._llegat).forEach((p) => lot.push({ taula: 'CRM_Pendents', fila: { id: p.id, estat: 'Pausat' } }));
          if (v.reprendre) pendent({ tipus: 'Seguiment', titol: 'Reprendre el contacte', data: v.reprendre });
        }
        await D.desarLot(lot);
        C.aviso(`${e.nom} → ${fase}`); App.refrescar();
      },
    });
  }
  /** Proposa avançar de fase després d'un enviament, una resposta o un contacte. Mai la canvia sola ni la fa recular. */
  V.proposaFase = (e, fase, defectes) => {
    const actual = CRM.fase(e);
    if (!fase || actual === 'Formalitzada') return;
    if (actual !== 'Tancada sense acord' && Regles.FASES.indexOf(fase) <= Regles.FASES.indexOf(actual)) return;
    formFase(e, fase, { ...Object.fromEntries(Object.entries(defectes).filter(([, x]) => x)), _proposta: true });
  };

  function formInteraccio(empresa, i, pendentId) {
    const nova = !i;
    const oberts = nova ? CRM.pendents(empresa) : [];
    const pendent = oberts.find((p) => p.id === pendentId);
    const actual = CRM.fase(empresa);
    C.formulario({
      titulo: nova ? `Registra un contacte amb ${empresa.nom}` : 'Edita el contacte',
      valores: i || { data: avui(), tipus: pendent && pendent.tipus === 'Reunió' ? 'Reunió' : 'Trucada', resultat: 'Positiu', autor_id: (pendent && pendent.responsable_id) || empresa.responsable_id || CRM.jo() },
      campos: [
        { clave: 'data', titulo: 'Data', tipo: 'date', requerido: true },
        { clave: 'tipus', titulo: 'Tipus', tipo: 'select', opciones: TIPUS_CONTACTE, requerido: true },
        { clave: 'autor_id', titulo: 'Qui', tipo: 'select', opciones: opcionsTutors() },
        { clave: 'resultat', titulo: 'Resultat', tipo: 'select', opciones: RESULTATS },
        { clave: 'resum', titulo: 'Resum', tipo: 'textarea', requerido: true },
        ...(nova ? [
          ...(oberts.length ? [{ clave: '_resol', titulo: 'Resol el pendent', tipo: 'select', completo: true, defecto: pendentId || '', opciones: oberts.map((p) => ({ valor: p.id, texto: `${p.titol} (${U.fmtFecha(p.data)})` })) }] : []),
          { clave: '_titol', titulo: 'Proper pas' },
          { clave: '_data', titulo: 'Quan', tipo: 'date' },
          { clave: '_fase', titulo: 'Fase', tipo: 'select', opciones: Regles.FASES, defecto: actual, requerido: true, completo: true, ayuda: 'Si la canvies, tot seguit se\'n demanaran les dades.' },
        ] : []),
      ],
      alGuardar: async (v) => {
        const { _resol, _titol, _data, _fase, ...dades } = v;
        if (!nova) await D.desar('Interaccions', { ...i, ...dades });
        else {
          if (!!_titol !== !!_data) throw new Error('Per al proper pas, indica què cal fer i quan');
          const lot = [{ taula: 'Interaccions', fila: { ...dades, empresa_id: empresa.id } }];
          if (_resol) lot.push(CRM.resoldre(_resol));
          if (_titol) lot.push({ taula: 'CRM_Pendents', fila: { empresa_id: empresa.id, tipus: 'Seguiment', titol: _titol, data: _data, responsable_id: v.autor_id } });
          await D.desarLot(lot);
        }
        C.aviso('Contacte registrat');
        App.refrescar();
        if (nova && _fase !== actual) formFase(empresa, _fase, { evidencia: v.resum, data: v.data, responsable_id: v.autor_id, canal: v.tipus });
      },
      alBorrar: nova ? null : async () => { await D.esborrar('Interaccions', i.id); C.aviso('Contacte eliminat'); App.refrescar(); },
    });
  }

  V.formInteraccio = formInteraccio;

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

  // ---------- Prospecció (tauler per fases) ----------
  const filtre = { q: '', perfil: '', responsable: '', vencuts: false, tancades: false };
  const vencuda = (e) => CRM.pendents(e).some((p) => U.diasDesdeHoy(p.data) < 0);

  V.prospeccio = (el) => {
    const empreses = CRM.empreses().map((e) => ({ e, fase: CRM.fase(e), perfils: CRM.perfils(e) }));
    const enProspeccio = empreses.filter((x) => !CRM.TANCADES.includes(x.fase));
    const vencudes = empreses.filter((x) => x.fase !== 'Tancada sense acord' && vencuda(x.e));
    const agenda = U.ordenar(CRM.totsPendents().filter((p) => p.empresa_id && U.diasDesdeHoy(p.data) <= 14), 'data');
    const compta = (...f) => empreses.filter((x) => f.includes(x.fase)).length;

    el.innerHTML = `${CRM.avisServidor()}
      <div class="kpis">
        ${C.kpi('En prospecció', enProspeccio.length, 'encara no formalitzades')}
        ${C.kpi('Amb resposta', compta('Contacte', 'Reunió'), 'en contacte o amb reunió')}
        ${C.kpi('Amb proposta', compta('Proposta enviada', 'Proposta acceptada'), 'enviada o acceptada')}
        ${C.kpi('Accions vençudes', vencudes.length, vencudes.length ? '<span class="alerta-text">cal revisar l\'agenda</span>' : 'tot al dia')}
      </div>
      <p class="tenue">Cada targeta obre la fitxa de l'empresa. En canviar-la de fase, el portal en demana l'evidència.</p>
      <div class="herramientas">
        <input type="search" id="pq" placeholder="Cerca empresa, contacte, població…" value="${esc(filtre.q)}" aria-label="Cerca">
        <select id="pperfil" aria-label="Perfil"><option value="">Perfil: tots</option>${[...Regles.PERFILS, CRM.SENSE_PERFIL].map((s) => `<option ${s === filtre.perfil ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
        <select id="presp" aria-label="Responsable"><option value="">Responsable: tots</option>${opcionsTutors().map((o) => `<option value="${o.valor}" ${o.valor === filtre.responsable ? 'selected' : ''}>${esc(o.texto)}</option>`).join('')}</select>
        <label class="check"><input type="checkbox" id="pvenc" ${filtre.vencuts ? 'checked' : ''}> Només amb accions vençudes</label>
        <label class="check"><input type="checkbox" id="pcol" ${filtre.tancades ? 'checked' : ''}> Mostra formalitzades i tancades</label>
      </div>
      <div class="kanban" id="kanban"></div>
      ${C.tarjeta('Agenda (vençuts i propers 14 dies)', agenda.length ? `<ul class="agenda">${agenda.map((p) => { const e = CRM.empresa(p.empresa_id); return e ? `
          <li>${V.chipData(p.data)} <a href="#/crm/empresa/${e.id}">${esc(e.nom)}</a> ${esc(p.titol)} <span class="tenue">${esc(D.nomTutor(p.responsable_id))}</span>
          <button type="button" class="boton mini secundario" data-contacte="${e.id}" data-pendent="${esc(p.id)}">Registra què ha passat</button></li>` : ''; }).join('')}</ul>`
        : '<p class="tenue">No hi ha res programat per a les properes dues setmanes.</p>')}`;

    const pintar = () => {
      let llista = empreses.filter(({ e }) => U.coincide(`${e.nom} ${e.contacte} ${e.poblacio} ${e.sector}`, filtre.q));
      if (filtre.perfil) llista = llista.filter((x) => x.perfils.includes(filtre.perfil));
      if (filtre.responsable) llista = llista.filter((x) => x.e.responsable_id === filtre.responsable);
      if (filtre.vencuts) llista = llista.filter((x) => vencuda(x.e));
      const fases = Regles.FASES.filter((x) => filtre.tancades || !CRM.TANCADES.includes(x));
      const grups = U.agrupar(llista, 'fase');
      el.querySelector('#kanban').innerHTML = fases.map((fase) => `
        <div class="columna" data-fase="${esc(fase)}">
          <header>${C.chip(fase)}<span class="contador">${(grups[fase] || []).length}</span></header>
          <div class="tarjetas">
            ${U.ordenar(grups[fase] || [], (x) => (CRM.pendents(x.e)[0] || {}).data || '9999').map(({ e, perfils }) => {
              const ult = CRM.darrerContacte(e.id);
              const seguent = CRM.TANCADES.includes(fase) ? '' : Regles.FASES[Regles.FASES.indexOf(fase) + 1];
              return `<article class="ficha-kanban" draggable="true" data-id="${e.id}">
                <a href="#/crm/empresa/${e.id}" draggable="false"><strong>${esc(e.nom)}</strong></a>
                <small>${esc(perfils.join(', '))}${e._candidata ? ' · candidata' : ''}</small>
                <small class="propera">${properaAccio(e)}</small>
                <small>${ult ? `Darrer contacte: ${esc(U.relativo(ult.data))}` : 'Sense contactes'}${e.responsable_id ? ` · ${esc(D.nomTutor(e.responsable_id))}` : ''}</small>
                <div class="pie">
                  <button type="button" class="boton mini secundario" data-contacte="${e.id}">+ Contacte</button>
                  ${seguent ? `<button type="button" class="boton mini" data-avanca="${e.id}" data-a="${esc(seguent)}">${esc(seguent)} →</button>` : ''}
                </div>
              </article>`;
            }).join('') || '<p class="tenue vacio-col">Encara no hi ha registres</p>'}
          </div>
        </div>`).join('');
    };
    pintar();

    el.querySelector('#pq').addEventListener('input', U.debounce((ev) => { filtre.q = ev.target.value; pintar(); }));
    el.querySelector('#pperfil').addEventListener('change', (ev) => { filtre.perfil = ev.target.value; pintar(); });
    el.querySelector('#presp').addEventListener('change', (ev) => { filtre.responsable = ev.target.value; pintar(); });
    el.querySelector('#pvenc').addEventListener('change', (ev) => { filtre.vencuts = ev.target.checked; pintar(); });
    el.querySelector('#pcol').addEventListener('change', (ev) => { filtre.tancades = ev.target.checked; pintar(); });

    el.addEventListener('click', (ev) => {
      const c = ev.target.closest('[data-contacte]');
      if (c) formInteraccio(CRM.empresa(c.dataset.contacte), null, c.dataset.pendent);
      const a = ev.target.closest('[data-avanca]');
      if (a) formFase(CRM.empresa(a.dataset.avanca), a.dataset.a);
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
      const e = CRM.empresa(ev.dataTransfer.getData('text/plain'));
      if (e && CRM.fase(e) !== col.dataset.fase) formFase(e, col.dataset.fase);
    });
  };
  V.prospeccio.acciones = () => [{ texto: '+ Empresa candidata', accion: () => formCandidata() }];

  // ---------- Cartera d'empreses (import_empresa i candidates) ----------
  const mail = (m) => (m ? `<a href="mailto:${esc(m)}">${esc(m)}</a>` : '');
  const vincula = (boto, c, e) => {
    if (!confirm(`Vincular «${c.nom}» amb «${e.nom}»? La seva activitat passarà a sortir a la fitxa de ${e.nom}. Es pot desfer.`)) return;
    V.accioBoto(boto, async () => {
      await D.desarLot([{ taula: 'CRM_Empreses', fila: { id: c.id, empresa_id: e.id } }]);
      C.aviso('Empreses vinculades');
      if (location.hash === '#/crm/empreses') App.refrescar(); else location.hash = `#/crm/empresa/${e.id}`;
    });
  };
  const coincidencies = (l) => (l.length ? `<div class="nota nota-aviso"><strong>Possibles coincidències</strong><ul class="lista">${l.map((s) => `<li><a href="#/crm/empresa/${s.c.id}">${esc(s.c.nom)}</a> (candidata) i <a href="#/crm/empresa/${s.e.id}">${esc(s.e.nom)}</a> <small>${esc(s.motiu)}</small>
    <button type="button" class="boton mini" data-vincula="${s.c.id}" data-amb="${s.e.id}">Són la mateixa: vincula-les</button></li>`).join('')}</ul></div>` : '');
  const clicVincula = (ev) => { const b = ev.target.closest('[data-vincula]'); if (b) vincula(b, D.perId('CRM_Empreses', b.dataset.vincula), D.perId('Empreses', b.dataset.amb)); };

  V.empreses = (el) => {
    const empreses = CRM.empreses();
    el.innerHTML = `${CRM.avisServidor()}<p class="tenue">Empreses d'<strong>import_empresa</strong> i empreses candidates que encara no han omplert el formulari.</p>
      ${coincidencies(CRM.suggeriments())}<div id="t-empreses"></div>`;
    el.addEventListener('click', clicVincula);
    C.tabla(el.querySelector('#t-empreses'), {
      id: 'empreses',
      filas: empreses,
      exportar: 'empreses',
      ordenInicial: { clave: 'nom', dir: 1 },
      buscar: (e) => `${e.nom} ${e.cif} ${e.contacte} ${e.email} ${e.poblacio} ${e.tipus} ${e.resp_nom} ${ciclesEmpresa(e.id).join(' ')} ${tutorsDe(e).map((t) => t.nom).join(' ')} ${e.observacions}`,
      filtros: [
        { titulo: 'Perfil', valor: (e) => CRM.perfils(e), opciones: [...Regles.PERFILS, CRM.SENSE_PERFIL] },
        { titulo: 'Fase', valor: (e) => CRM.fase(e), opciones: Regles.FASES },
        { titulo: "Relació amb l'ITB", valor: (e) => CRM.relacio(e), opciones: ['Amb estades actives', 'Amb estades previstes o acabades', 'Sense estades'] },
        { titulo: 'Cicle', valor: (e) => ciclesEmpresa(e.id), opciones: D.cicles() },
        { titulo: 'Tipus', clave: 'tipus', opciones: U.unicos(empreses, 'tipus') },
        { titulo: 'Ubicació', clave: 'poblacio', opciones: U.unicos(empreses, 'poblacio') },
      ],
      alClicar: (e) => { location.hash = `#/crm/empresa/${e.id}`; },
      columnas: [
        { clave: 'nom', titulo: 'Nom', html: (e) => `<a href="#/crm/empresa/${e.id}"><strong>${esc(e.nom)}</strong></a>${e._candidata ? '<br><small class="tenue">Candidata</small>' : e._origen === 'cicle' ? '<br><small class="tenue">Només a la pestanya del cicle</small>' : ''}` },
        { clave: 'perfil', titulo: 'Perfil', texto: (e) => CRM.perfils(e).join(', ') },
        { clave: 'fase', titulo: 'Fase', html: (e) => C.chip(CRM.fase(e)), texto: (e) => CRM.fase(e), orden: (e) => Regles.FASES.indexOf(CRM.fase(e)) },
        { clave: 'relacio', titulo: 'Relació', texto: (e) => CRM.relacio(e) },
        { clave: 'propera', titulo: 'Propera acció', html: properaAccio, texto: (e) => { const p = CRM.pendents(e)[0]; return p ? `${p.data} ${p.titol}` : ''; } },
        { clave: 'cicles', titulo: 'Cicles', texto: (e) => ciclesEmpresa(e.id).join(', ') },
        { clave: 'contacte', titulo: 'Persona de contacte', html: (e) => `${esc(e.contacte)}${e.email ? `<br><small>${mail(e.email)}</small>` : ''}${e.telefon_contacte ? `<br><small>${esc(e.telefon_contacte)}</small>` : ''}`, texto: (e) => [e.contacte, e.email, e.telefon_contacte].filter(Boolean).join(' ') },
        { clave: 'cif', titulo: 'CIF/NIF' },
        { clave: 'tutor_nom', titulo: 'Tutors', html: (e) => tutorsDe(e).map((t) => `${esc(t.nom)}${t.email ? `<br><small>${mail(t.email)}</small>` : ''}`).join('<br>') || '<span class="tenue">—</span>', texto: (e) => tutorsDe(e).map((t) => t.nom).join('; ') },
        { clave: 'tipus', titulo: 'Tipus' },
        { clave: 'poblacio', titulo: 'Ubicació', texto: (e) => [e.poblacio, e.codi_postal].filter(Boolean).join(' · ') },
        { clave: 'adreca', titulo: 'Adreça' },
        { clave: 'telefon', titulo: 'Telèfon' },
        { clave: 'ccae', titulo: 'CCAE' },
        { clave: 'resp_nom', titulo: 'Responsable', html: (e) => `${esc(e.resp_nom)}${e.resp_carrec ? `<br><small class="tenue">${esc(e.resp_carrec)}</small>` : ''}`, texto: (e) => [e.resp_nom, e.resp_carrec].filter(Boolean).join(' ') },
        { clave: 'data_alta', titulo: 'Marca de temps', html: (e) => esc(U.fmtFecha(e.data_alta)), texto: (e) => e.data_alta },
      ],
    });
  };

  V.empreses.acciones = () => [{ texto: '+ Empresa candidata', accion: () => formCandidata() }, { texto: '+ Alta a import_empresa', accion: () => V.formDadesEmpresa() }];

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
    const e = CRM.empresa(id);
    if (!e) { el.innerHTML = '<p>No s\'ha trobat l\'empresa. Potser s\'ha eliminat.</p><p><a href="#/crm/empreses">Torna a la cartera</a></p>'; return; }
    if (e.id !== id) { location.replace(`#/crm/empresa/${e.id}`); return; } // candidata ja vinculada
    const cand = e._candidata;
    App.titol(e.nom);
    const activitat = CRM.activitat(id);
    const fases = CRM.fases(id);
    const oberts = CRM.pendents(e);
    const pausats = CRM.de('CRM_Pendents', id).filter((p) => p.estat === 'Pausat');
    const correus = CRM.comunicacions(id).filter((c) => ['Esborrany', 'Revisat', 'Rebuda'].includes(c.estat));
    const vinculades = CRM.vinculades(id).filter((f) => f.nom);
    const responsableFase = (f) => [D.nomTutor(f.responsable_id), f.canal, f.cita && `cita: ${U.fmtDataHora(f.cita)}`, f.participants, f.places && `${f.places} places`,
      f.confirmat_per && `confirmat per ${f.confirmat_per}`, f.pendent_firmar && `falta firmar: ${f.pendent_firmar}`, f.referencia && `ref. ${f.referencia}`, f.reprendre && `reprendre el ${U.fmtFecha(f.reprendre)}`].filter(Boolean).join(' · ');
    const practiques = U.ordenar(D.practiquesEmpresa(id), 'data_inici', -1);
    const tutors = D.taula('Tutors').filter((t) => t.empresa_id === id);
    // Tutors d'empresa del formulari: una fila d'import_empresa per tutor/a
    const tutorsImp = tutors.filter((t) => t._origen === 'import_empresa');
    const ofertes = D.taula('Ofertes').filter((o) => o.empresa_id === id);
    const ocupades = D.placesOcupades(id);
    const usuari = D.taula('Usuaris').find((u) => u.rol === 'empresa' && u.ref_id === id);

    el.innerHTML = `
      <p class="migas"><a href="#/crm/empreses">Cartera d'empreses</a> › ${esc(e.nom)}</p>
      ${CRM.avisServidor()}${coincidencies(CRM.suggeriments().filter((s) => s.c.id === id || s.e.id === id))}
      <div class="cabecera-ficha">
        <div>${C.chip(CRM.fase(e))} ${cand ? C.chip('Candidata', 'neutro') : C.chip(e.conveni_estat || 'Sense conveni')} <span>${esc(CRM.perfils(e).join(', '))} · ${esc(CRM.relacio(e))}</span> ${e.sector ? `<span class="tenue">${esc(e.sector)}</span>` : ''}
          ${usuari ? `<span class="tenue">· Accés al portal: ${C.chip(usuari.estat)}</span>` : ''}</div>
        <div class="acciones">
          ${cand ? '' : '<button type="button" class="boton secundario" id="b-oferta">+ Publica oferta</button>'}
          <button type="button" class="boton secundario" id="b-contacte">Registra contacte</button>
          <button type="button" class="boton secundario" id="b-correu">Prepara un correu</button>
          <button type="button" class="boton secundario" id="b-dades">Edita les dades</button>
          ${cand ? '' : '<button type="button" class="boton secundario" id="b-edita">Seguiment CRM</button>'}
          <button type="button" class="boton" id="b-fase">Canvia la fase</button>
        </div>
      </div>
      <div class="rejilla-2">
        ${C.tarjeta(`Pendents (${oberts.length})`, (oberts.length ? `<ul class="pendents">${oberts.map((p) => `<li class="pendent"><div><strong>${esc(p.titol)}</strong> ${V.chipData(p.data)}<br><small class="tenue">${esc([p.tipus, p.hora, p.participants, p.responsable_id ? D.nomTutor(p.responsable_id) : 'sense responsable'].filter(Boolean).join(' · '))}</small></div><div class="acciones">${V.botonsPendent(p, e)}</div></li>`).join('')}</ul>` : '<p class="tenue">No hi ha cap pendent obert.</p>')
          + (pausats.length ? `<details><summary>Aturats (${pausats.length})</summary><ul class="lista">${pausats.map((p) => `<li>${esc(p.titol)} <small class="tenue">${esc(U.fmtFecha(p.data))}</small> <button type="button" class="enlace-boton" data-repren="${p.id}">Reprèn</button></li>`).join('')}</ul></details>` : ''), '<button type="button" class="boton mini secundario" id="b-pendent">+ Pendent</button>')}
        ${C.tarjeta('Fases', fases.length ? `<ol class="linea-tiempo">${[...fases].reverse().map((f, n) => `<li><div class="punto"></div><div><strong>${esc(U.fmtFecha(f.data))}</strong> · ${esc(f.fase_anterior)} → ${C.chip(f.fase)}<p>${esc(f.evidencia)}</p><small class="tenue">${esc(responsableFase(f))}</small>${n === 0 ? ` <button type="button" class="enlace-boton" data-desfes="${f.id}">Desfés</button>` : ''}</div></li>`).join('')}</ol>` : `<p class="tenue">Fase inicial: ${esc(CRM.fase(e))}. Encara no s'ha registrat cap canvi.</p>`)}
      </div>
      ${correus.length ? C.tarjeta(`Correus en curs (${correus.length})`, `<ul class="lista">${correus.map((c) => `<li>${C.chip(c.estat)} <a href="#/comunicacions/${c.id}">${esc(c.assumpte || '(sense assumpte)')}</a></li>`).join('')}</ul>`) : ''}
      <div class="rejilla-2">
        ${cand ? C.tarjeta('Empresa candidata · CRM_Empreses', C.ficha([
          ['Nom', esc(e.nom)], ['CIF/NIF', esc(e.cif)], ['Activitat', esc(e.activitat)], ['Població', esc(e.poblacio)],
          ['Web', e.web ? `<a href="${esc(e.web)}" target="_blank" rel="noopener">${esc(e.web)}</a>` : ''],
          ['Contacte', esc([e.contacte, e.carrec, e.telefon].filter(Boolean).join(' · ')) + (e.email ? `<br>${mail(e.email)}` : '')],
          ['Places possibles', esc(e.places)], ['Origen', esc(e.origen)], ['Responsable al centre', esc(D.nomTutor(e.responsable_id))], ['Notes', esc(e.notes)], ['Registrada', esc(U.fmtFecha(e.data_alta))],
        ]) + "<p class=\"tenue\">Quan ompli el formulari d'empreses, el portal suggerirà vincular-la amb la seva fila d'import_empresa.</p>") : `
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
          ['Perfil', `${esc(CRM.perfils(e).join(', '))} <button type="button" class="enlace-boton" id="b-perfil">Canvia</button>`], ['Responsable al centre', esc(D.nomTutor(e.responsable_id))],
          vinculades.length && ['Vinculada amb', vinculades.map((f) => `${esc(f.nom)} <button type="button" class="enlace-boton" data-desvincula="${f.id}">Desvincula</button>`).join('<br>')],
          ['Origen', esc(e.origen)], ['Sector', esc(e.sector)], ['Web', e.web ? `<a href="${esc(e.web)}" target="_blank" rel="noopener">${esc(e.web)}</a>` : ''],
          ['Notes', esc(e.descripcio)],
        ]))}
        ${C.tarjeta('Conveni i places', C.ficha([
          ['Estat', conveni(e)], ['Núm. de conveni', esc(e.conveni_num)], ['Vigència', esc(e.conveni_vigencia ? U.fmtFecha(e.conveni_vigencia) : '')],
          ['Places ofertes', esc(U.num(e.places))], ['Ocupades / reservades', esc(ocupades)],
          ['Lliures', U.num(e.places) - ocupades > 0 ? `<strong>${U.num(e.places) - ocupades}</strong>` : '0'],
          ['Valoració', e.valoracio ? `<span aria-label="${U.num(e.valoracio)} de 5">${'★'.repeat(U.num(e.valoracio))}${'☆'.repeat(5 - U.num(e.valoracio))}</span>` : ''],
        ]) + `<h3>Tutors d'empresa</h3>${tutors.length ? `<ul class="lista">${tutors.map((t) => `<li><a href="#" data-tutor="${t.id}">${esc(t.nom)}</a> <small class="tenue">${esc([t.email, t.telefon].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul>` : '<p class="tenue">No hi ha tutors registrats.</p>'}
          <button type="button" class="boton mini secundario" id="b-tutor">+ Afegeix tutor/a</button>`)}`}
      </div>
      ${cand ? '' : `
      ${C.tarjeta(`Ofertes (${ofertes.length})`, ofertes.length ? `<ul class="lista">${U.ordenar(ofertes, 'data_publicacio', -1).map((o) => `<li><a href="#/oferta/${o.id}">${esc(o.titol)}</a> ${C.chip(o.estat)} <small class="tenue">${esc(Regles.ciclesOferta(o).join(', '))} · ${D.candidaturesOferta(o.id).length} candidatures</small></li>`).join('')}</ul>` : '<p class="tenue">Encara no hi ha ofertes.</p>')}
      ${C.tarjeta(`Alumnat en aquesta empresa (${practiques.length})`, practiques.length ? `<div class="tabla-envoltorio"><table class="tabla"><thead><tr><th>Alumne/a</th><th>Cicle</th><th>Estat</th><th>Dates</th><th>Hores</th><th>Tutor/a centre</th></tr></thead><tbody>
        ${practiques.map((p) => { const a = D.perId('Alumnes', p.alumne_id); return `<tr><td><a href="#/alumne/${p.alumne_id}">${esc(D.nomAlumne(a))}</a></td><td>${esc(a ? a.cicle : '')}</td><td>${C.chip(p.estat)}</td>
          <td>${esc(U.fmtFecha(p.data_inici))} – ${esc(U.fmtFecha(p.data_fi))}</td><td>${C.progreso(U.num(p.hores_fetes), U.num(p.hores_totals), p.estat === 'En curs' ? D.horesPrevistes(p) : undefined)}</td><td>${esc(D.nomTutor(p.tutor_centre_id))}</td></tr>`; }).join('')}
        </tbody></table></div>` : '<p class="tenue">Aquesta empresa encara no ha acollit alumnat.</p>')}`}
      ${C.tarjeta(`Historial (${activitat.length})`, activitat.length ? `<ol class="linea-tiempo">${activitat.map(({ data, tipus, r }) => {
          const cos = {
            contacte: () => `${esc(r.tipus)} · ${esc(D.nomTutor(r.autor_id))} ${C.chip(r.resultat)}<p>${esc(r.resum)}</p><button type="button" class="enlace-boton" data-interaccio="${r.id}">Edita</button>`,
            correu: () => `${r.sentit === 'Rebuda' ? 'Resposta rebuda' : 'Correu enviat'} · ${esc(D.nomTutor(r.responsable_id))}<p><a href="#/comunicacions/${r.id}">${esc(r.assumpte || '(sense assumpte)')}</a></p>`,
            fase: () => `Fase: ${C.chip(r.fase)}<p>${esc(r.evidencia)}</p>`,
          }[tipus]();
          return `<li><div class="punto"></div><div><strong>${esc(U.fmtFecha(data))}</strong> · ${cos}</div></li>`;
        }).join('')}</ol>`
        : '<p class="tenue">Encara no hi ha cap activitat registrada.</p>')}`;

    const clic = (sel, fn) => { const b = el.querySelector(sel); if (b) b.onclick = fn; };
    clic('#b-edita', () => formEmpresa(e));
    clic('#b-fase', () => formFase(e));
    clic('#b-contacte', () => formInteraccio(e));
    clic('#b-correu', () => V.formEsborrany(null, { empresa_id: e.id }));
    clic('#b-pendent', () => V.formPendent(null, { empresa_id: e.id, tipus: 'Seguiment', responsable_id: e.responsable_id || CRM.jo() }));
    clic('#b-perfil', () => formPerfil(e));
    clic('#b-tutor', () => (e._origen === 'institut' ? V.formTutorImport(e) : formTutorEmpresa(e)));
    clic('#b-dades', () => (cand ? formCandidata(e) : V.formDadesEmpresa(e)));
    clic('#b-oferta', () => V.formOferta(null, { empresa_id: e.id }));
    el.addEventListener('click', (ev) => {
      V.clicPendent(ev); clicVincula(ev);
      const des = ev.target.closest('[data-desfes]');
      if (des && confirm("Desfer l'últim canvi de fase? S'esborrarà de l'historial.")) V.accioBoto(des, async () => { await D.esborrar('CRM_Fases', des.dataset.desfes); C.aviso('Canvi de fase desfet'); App.refrescar(); });
      const rep = ev.target.closest('[data-repren]');
      if (rep) V.accioBoto(rep, async () => { await D.desarLot([{ taula: 'CRM_Pendents', fila: { id: rep.dataset.repren, estat: 'Obert' } }]); C.aviso('Pendent reprès'); App.refrescar(); });
      const dv = ev.target.closest('[data-desvincula]');
      if (dv) V.accioBoto(dv, async () => { await D.desarLot([{ taula: 'CRM_Empreses', fila: { id: dv.dataset.desvincula, empresa_id: '' } }]); C.aviso('Tornen a ser dues empreses'); App.refrescar(); });
    });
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
