/* Ofertes i candidatures: publicació (admin i empresa), inscripció (alumne) i gestió del procés de selecció. */
window.Vistes = window.Vistes || {};

(() => {
  const { esc } = U;
  const V = window.Vistes;
  const rol = () => (D.usuari || {}).rol;
  const potGestionar = () => rol() === 'admin' || rol() === 'empresa';
  const PRESENCIALITAT = ['Presencial', 'Híbrida', 'Remota'];

  const ciclesText = (o) => { const c = Regles.ciclesOferta(o); return c.length ? c.join(', ') : 'Tots els cicles'; };
  const actives = (cs) => cs.filter((c) => !Regles.ESTATS_CANDIDATURA_TANCATS.includes(c.estat));

  // ---------- Avís per correu en publicar ----------
  function mostrarAvis() {
    const a = D.darrerAvis;
    if (!a) return;
    if (a.enviat) { C.aviso(`Oferta publicada. S'ha avisat per correu ${a.total} alumne(s).`); return; }
    C.ventana('Avís per correu a l\'alumnat', `
      <p>Oferta publicada. ${a.destinataris.length
        ? `Amb el full de Google connectat, ara s'enviaria aquest correu a <strong>${a.destinataris.length} alumne(s)</strong> dels cicles de l'oferta (en còpia oculta).`
        : "No hi ha alumnat d'aquests cicles pendent de pràctiques, així que no s'enviaria cap correu."}</p>
      <p class="tenue">Mode demostració: no s'ha enviat cap correu.</p>
      ${a.destinataris.length ? `<details><summary>Destinataris</summary><p class="tenue">${a.destinataris.map(esc).join(', ')}</p></details>` : ''}
      <div class="correu"><p><strong>Assumpte:</strong> ${esc(a.assumpte)}</p><pre>${esc(a.cos)}</pre></div>`);
  }

  // ---------- Formulari d'oferta ----------
  V.formOferta = (o, defectes = {}) => {
    const nova = !o;
    const esAdmin = rol() === 'admin';
    const empreses = U.ordenar(D.taula('Empreses'), 'nom');
    const v0 = o || { estat: esAdmin ? 'Publicada' : 'Pendent de validar', places: 1, presencialitat: 'Presencial', ...defectes };
    const estats = esAdmin ? Regles.ESTATS_OFERTA : Regles.ESTATS_OFERTA_EMPRESA;
    C.formulario({
      titulo: nova ? 'Nova oferta de pràctiques' : `Edita l'oferta «${o.titol}»`,
      intro: esAdmin
        ? "En publicar-la, l'oferta apareix a l'alumnat dels cicles marcats i se li envia un avís per correu."
        : "Coordinació revisarà l'oferta. Quan la validi, es publicarà i s'avisarà per correu l'alumnat dels cicles marcats.",
      valores: v0,
      campos: [
        ...(esAdmin ? [{ clave: '_empresa', titulo: 'Empresa', requerido: true, completo: true, lista: empreses.map((e) => e.nom),
          defecto: v0.empresa_id ? D.nomEmpresa(v0.empresa_id) : '',
          ayuda: "Escriu per cercar-la entre les empreses de la pestanya import_empresa." }] : []),
        { clave: 'titol', titulo: "Títol de l'oferta", requerido: true, completo: true },
        { clave: 'cicles', titulo: 'Cicle/s', tipo: 'checks', opciones: D.cicles(), requerido: true },
        { clave: 'descripcio', titulo: "Descripció de l'oferta", tipo: 'textarea', requerido: true, ayuda: 'Tasques, tecnologies, què es valorarà…' },
        { clave: 'requeriments', titulo: 'Requeriments', tipo: 'textarea', ayuda: "Coneixements, idiomes, carnet de conduir… el que ha de complir l'alumne/a." },
        { clave: 'places', titulo: 'Places', tipo: 'number', min: 1 },
        { clave: 'presencialitat', titulo: 'Presencialitat', tipo: 'select', opciones: PRESENCIALITAT },
        { clave: 'data_inici', titulo: "Data d'inici", tipo: 'date' },
        { clave: 'data_fi', titulo: 'Data de fi', tipo: 'date' },
        { clave: 'horari', titulo: 'Horari', ayuda: 'Ex.: Dl-Dv 9:00-14:00' },
        { clave: 'ubicacio', titulo: 'Ubicació' },
        { clave: 'data_limit', titulo: "Inscripció fins al", tipo: 'date' },
        { clave: 'estat', titulo: 'Estat', tipo: 'select', opciones: estats, requerido: true,
          ayuda: esAdmin ? "«Esborrany» i «Pendent de validar» no les veu l'alumnat; «Publicada» l'envia a l'alumnat; «Tancada» deixa d'admetre inscripcions."
            : "«Esborrany» la guarda sense enviar-la; «Pendent de validar» l'envia a coordinació perquè la publiqui." },
      ],
      textoGuardar: nova ? 'Desa l\'oferta' : 'Desa',
      alGuardar: async (v) => {
        const { _empresa, ...dades } = v;
        if (esAdmin) {
          const nom = String(_empresa || '').trim();
          let e = empreses.find((x) => U.normaliza(x.nom) === U.normaliza(nom));
          if (!e) throw new Error(`«${nom}» no és a la llista d'empreses. Tria'n una de la llista (si és nova, primer ha d'omplir el formulari d'empreses).`);
          dades.empresa_id = e.id;
        }
        const desada = await D.desar('Ofertes', { ...(o || {}), ...dades });
        if (D.darrerAvis) mostrarAvis();
        else C.aviso(!esAdmin && dades.estat === 'Pendent de validar' ? "Oferta enviada a coordinació perquè la validi" : nova ? 'Oferta creada' : 'Oferta desada');
        if (nova) location.hash = `#/oferta/${desada.id}`; else App.refrescar();
      },
      alBorrar: nova ? null : async () => { await D.esborrar('Ofertes', o.id); C.aviso('Oferta eliminada'); location.hash = '#/ofertes'; },
      textoBorrar: "Elimina l'oferta",
    });
  };

  // ---------- Llistat d'ofertes (admin, empresa, tutor d'empresa) ----------
  V.ofertes = (el) => {
    const ofertes = D.taula('Ofertes');
    const cands = D.taula('Candidatures');
    const publicades = ofertes.filter((o) => o.estat === 'Publicada');
    el.innerHTML = `
      <div class="kpis">
        ${C.kpi('Ofertes publicades', publicades.length, `${ofertes.length} en total`)}
        ${C.kpi('Candidatures actives', actives(cands).length, 'en procés de selecció', rol() === 'admin' ? '' : 'candidatures')}
        ${C.kpi('Entrevistes programades', cands.filter((c) => c.estat === 'Entrevista' && U.diasDesdeHoy(c.entrevista_data) >= 0).length, '')}
        ${C.kpi('Finalistes', cands.filter((c) => c.estat === 'Finalista').length, '')}
      </div>
      <div id="t-ofertes"></div>`;
    C.tabla(el.querySelector('#t-ofertes'), {
      id: 'ofertes',
      filas: ofertes,
      exportar: 'ofertes',
      ordenInicial: { clave: 'data_publicacio', dir: -1 },
      buscar: (o) => `${o.titol} ${D.nomEmpresa(o.empresa_id)} ${o.cicles} ${o.descripcio} ${o.requeriments || ''}`,
      filtros: [
        { titulo: 'Estat', clave: 'estat', opciones: Regles.ESTATS_OFERTA },
        { titulo: 'Cicle', valor: (o) => o.cicles, opciones: U.unicos(ofertes, 'cicles') },
        ...(rol() === 'admin' ? [{ titulo: 'Empresa', clave: 'empresa_id', opciones: U.unicos(ofertes, 'empresa_id').map((id) => ({ valor: id, texto: D.nomEmpresa(id) })) }] : []),
      ],
      alClicar: (o) => { location.hash = `#/oferta/${o.id}`; },
      columnas: [
        { clave: 'titol', titulo: 'Oferta', html: (o) => `<a href="#/oferta/${o.id}"><strong>${esc(o.titol)}</strong></a>${rol() === 'admin' ? `<br><small class="tenue">${esc(D.nomEmpresa(o.empresa_id))}</small>` : ''}` },
        ...(rol() === 'admin' ? [{ clave: 'empresa', titulo: 'Empresa', texto: (o) => D.nomEmpresa(o.empresa_id), clase: 'ocultar-movil' }] : []),
        { clave: 'cicles', titulo: 'Cicles', texto: ciclesText },
        { clave: 'estat', titulo: 'Estat', html: (o) => C.chip(o.estat) },
        { clave: 'places', titulo: 'Places', clase: 'num' },
        { clave: 'data_inici', titulo: 'Inici', texto: (o) => o.data_inici, html: (o) => esc(U.fmtFecha(o.data_inici)) },
        { clave: 'data_limit', titulo: 'Inscripció fins', html: (o) => (o.data_limit ? `${esc(U.fmtFecha(o.data_limit))}${o.estat === 'Publicada' && U.diasDesdeHoy(o.data_limit) < 0 ? ' <small class="alerta-text">termini acabat</small>' : ''}` : '—'), texto: (o) => o.data_limit },
        { clave: 'cand', titulo: 'Candidatures (actives/total)', clase: 'num', texto: (o) => { const cs = D.candidaturesOferta(o.id); return `${actives(cs).length}/${cs.length}`; }, orden: (o) => D.candidaturesOferta(o.id).length },
      ],
    });
  };
  V.ofertes.acciones = () => (potGestionar() ? [{ texto: '+ Nova oferta', accion: () => V.formOferta() }] : []);

  // ---------- Accions sobre candidatures ----------
  function accions(c) {
    if (!potGestionar()) return '';
    const b = (accio, text, classe = 'secundario') => `<button type="button" class="boton mini ${classe}" data-accio="${accio}" data-id="${c.id}">${text}</button>`;
    const out = [];
    const tancada = Regles.ESTATS_CANDIDATURA_TANCATS.includes(c.estat);
    if (c.estat === 'Presentada') out.push(b('proces', 'En procés'));
    if (!tancada) out.push(b('entrevista', c.entrevista_data ? 'Canvia entrevista' : 'Agenda entrevista'));
    if (!tancada && c.estat !== 'Finalista') out.push(b('finalista', '★ Finalista'));
    if (!tancada) out.push(b('selecciona', 'Selecciona', ''));
    if (c.estat !== 'Rebutjada') out.push(b('rebutja', 'Rebutja', 'peligro'));
    if (rol() === 'admin' && c.estat === 'Seleccionat/da' && !D.taula('Practiques').some((p) => p.alumne_id === c.alumne_id && p.empresa_id === (D.perId('Ofertes', c.oferta_id) || {}).empresa_id)) {
      out.push(b('practica', 'Crea l\'acord', ''));
    }
    return `<div class="acciones-fila">${out.join('')}</div>`;
  }

  async function canvia(c, canvis, missatge) {
    try {
      await D.desar('Candidatures', { id: c.id, ...canvis });
      C.aviso(missatge);
      App.refrescar();
    } catch (err) { C.aviso(err.message, 'error'); }
  }

  function executarAccio(accio, id) {
    const c = D.perId('Candidatures', id);
    if (!c) return;
    const nom = D.nomAlumneId(c.alumne_id);
    if (accio === 'proces') return canvia(c, { estat: 'En procés' }, `${nom}: en procés`);
    if (accio === 'finalista') return canvia(c, { estat: 'Finalista' }, `${nom} marcat/da com a finalista`);
    if (accio === 'selecciona') {
      if (!confirm(`Seleccionar ${nom}? Coordinació en crearà l'acord.`)) return;
      return canvia(c, { estat: 'Seleccionat/da' }, `${nom}: seleccionat/da`);
    }
    if (accio === 'entrevista') {
      return C.formulario({
        titulo: `Entrevista amb ${nom}`,
        intro: "L'alumne/a veurà la data i el lloc al seu apartat «Les meves candidatures».",
        valores: { entrevista_data: c.entrevista_data, entrevista_lloc: c.entrevista_lloc, notes_empresa: c.notes_empresa },
        campos: [
          { clave: 'entrevista_data', titulo: 'Data i hora', tipo: 'datetime-local', requerido: true },
          { clave: 'entrevista_lloc', titulo: 'Lloc o enllaç de la videotrucada', completo: true },
          ...(rol() !== 'alumne' ? [{ clave: 'notes_empresa', titulo: "Notes internes (no les veu l'alumne/a)", tipo: 'textarea' }] : []),
        ],
        textoGuardar: "Agenda l'entrevista",
        alGuardar: async (v) => {
          await D.desar('Candidatures', { id: c.id, ...v, estat: c.estat === 'Finalista' ? 'Finalista' : 'Entrevista' });
          C.aviso(`Entrevista agendada: ${U.fmtDataHora(v.entrevista_data)}`);
          App.refrescar();
        },
      });
    }
    if (accio === 'rebutja') {
      return C.formulario({
        titulo: `Rebutja la candidatura de ${nom}`,
        intro: "L'alumne/a veurà el motiu. Escriu-lo amb respecte i, si pots, amb algun consell.",
        valores: { motiu_rebuig: c.motiu_rebuig },
        campos: [{ clave: 'motiu_rebuig', titulo: 'Motiu del rebuig', tipo: 'textarea', requerido: true }],
        textoGuardar: 'Rebutja',
        alGuardar: async (v) => { await D.desar('Candidatures', { id: c.id, estat: 'Rebutjada', motiu_rebuig: v.motiu_rebuig }); C.aviso('Candidatura rebutjada'); App.refrescar(); },
      });
    }
    if (accio === 'practica' && V.formPractica) {
      const o = D.perId('Ofertes', c.oferta_id) || {};
      const a = D.perId('Alumnes', c.alumne_id) || {};
      const tutorEmp = D.taula('Tutors').find((t) => t.empresa_id === o.empresa_id);
      return V.formPractica(null, {
        alumne_id: c.alumne_id, empresa_id: o.empresa_id, tutor_centre_id: a.tutor_centre_id, tutor_empresa_id: tutorEmp ? tutorEmp.id : '',
        data_inici: o.data_inici, data_fi: o.data_fi, horari: o.horari, presencialitat: o.presencialitat,
        modalitat: 'Dual General', hores_totals: 400, hores_fetes: 0, estat: "Pendent d'inici",
      });
    }
  }

  const delegarAccions = (el) => el.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-accio]');
    if (b) executarAccio(b.dataset.accio, b.dataset.id);
  });

  const columnesCandidatura = (ambOferta) => [
    { clave: 'alumne', titulo: 'Alumne/a', html: (c) => { const a = D.perId('Alumnes', c.alumne_id) || {}; return `${rol() === 'admin' ? `<a href="#/alumne/${c.alumne_id}"><strong>${esc(D.nomAlumne(a))}</strong></a>` : `<strong>${esc(D.nomAlumne(a))}</strong>`}<br><small class="tenue">${esc(a.cicle || '')} · ${a.email ? `<a href="mailto:${esc(a.email)}">${esc(a.email)}</a>` : ''}</small>${a.cv_url ? ` · <a href="${esc(a.cv_url)}" target="_blank" rel="noopener">CV</a>` : ''}`; }, texto: (c) => D.nomAlumneId(c.alumne_id) },
    ...(ambOferta ? [{ clave: 'oferta', titulo: 'Oferta', html: (c) => { const o = D.perId('Ofertes', c.oferta_id) || {}; return `<a href="#/oferta/${c.oferta_id}">${esc(o.titol || '')}</a>${rol() === 'admin' ? `<br><small class="tenue">${esc(D.nomEmpresa(o.empresa_id))}</small>` : ''}`; }, texto: (c) => (D.perId('Ofertes', c.oferta_id) || {}).titol }] : []),
    { clave: 'cicle', titulo: 'Cicle', texto: (c) => (D.perId('Alumnes', c.alumne_id) || {}).cicle },
    { clave: 'data', titulo: 'Data', html: (c) => esc(U.fmtFecha(c.data)), texto: (c) => c.data },
    { clave: 'estat', titulo: 'Estat', html: (c) => C.chip(c.estat) },
    { clave: 'entrevista_data', titulo: 'Entrevista', html: (c) => (c.entrevista_data ? `${esc(U.fmtDataHora(c.entrevista_data))}<br><small class="tenue">${esc(c.entrevista_lloc)}</small>` : '—'), texto: (c) => `${c.entrevista_data} ${c.entrevista_lloc}`.trim() },
    { clave: 'notes', titulo: 'Missatge / notes', orden: false, html: (c) => [c.missatge ? `<small>«${esc(c.missatge)}»</small>` : '', c.notes_empresa ? `<small class="tenue">Nota: ${esc(c.notes_empresa)}</small>` : '', c.motiu_rebuig ? `<small class="alerta-text">Motiu: ${esc(c.motiu_rebuig)}</small>` : ''].filter(Boolean).join('<br>') || '—', texto: (c) => [c.missatge, c.notes_empresa, c.motiu_rebuig].filter(Boolean).join(' | ') },
    ...(potGestionar() ? [{ clave: 'accions', titulo: 'Accions', orden: false, exportar: false, html: accions }] : []),
  ];

  // L'empresa només pot editar l'oferta mentre no està validada; després només la pot tancar
  const botoEdita = (o) => {
    if (rol() === 'admin') return '<button type="button" class="boton secundario" id="b-edita">Edita l\'oferta</button>';
    if (rol() !== 'empresa') return '';
    if (Regles.ESTATS_OFERTA_EMPRESA.includes(o.estat)) return '<button type="button" class="boton secundario" id="b-edita">Edita l\'oferta</button>';
    return o.estat === 'Publicada' ? '<button type="button" class="boton secundario" id="b-tanca">Tanca l\'oferta</button>' : '';
  };

  // ---------- Fitxa d'oferta amb les seves candidatures ----------
  V.oferta = (el, id) => {
    const o = D.perId('Ofertes', id);
    if (!o) { el.innerHTML = '<p>No s\'ha trobat l\'oferta.</p><p><a href="#/ofertes">Torna a les ofertes</a></p>'; return; }
    App.titol(o.titol);
    const cs = D.candidaturesOferta(id);
    const per = U.agrupar(cs, 'estat');
    el.innerHTML = `
      <p class="migas"><a href="#/ofertes">Ofertes</a> › ${esc(o.titol)}</p>
      <div class="cabecera-ficha">
        <div>${C.chip(o.estat)} <span class="tenue">${esc(D.nomEmpresa(o.empresa_id))} · ${esc(ciclesText(o))}</span></div>
        <div class="acciones">${rol() === 'admin' && o.estat === 'Pendent de validar' ? '<button type="button" class="boton" id="b-valida">Valida i publica</button>' : ''}${botoEdita(o)}</div>
      </div>
      <div class="rejilla-2">
        ${C.tarjeta("Detalls de l'oferta", C.ficha([
          ['Empresa', rol() === 'admin' ? `<a href="#/crm/empresa/${o.empresa_id}">${esc(D.nomEmpresa(o.empresa_id))}</a>` : esc(D.nomEmpresa(o.empresa_id))],
          ['Cicles', esc(ciclesText(o))], ['Places', esc(o.places)], ['Dates', `${esc(U.fmtFecha(o.data_inici))} – ${esc(U.fmtFecha(o.data_fi))}`],
          ['Horari', esc(o.horari)], ['Presencialitat', esc(o.presencialitat)], ['Ubicació', esc(o.ubicacio)],
          ['Publicada', esc(o.data_publicacio ? U.fmtFecha(o.data_publicacio) : '')], ['Inscripció fins al', esc(o.data_limit ? U.fmtFecha(o.data_limit) : '')],
        ]) + `<h3>Descripció</h3><p class="text-llarg">${esc(o.descripcio) || '<span class="tenue">—</span>'}</p>`
          + `<h3>Requeriments</h3><p class="text-llarg">${esc(o.requeriments) || '<span class="tenue">—</span>'}</p>`)}
        ${C.tarjeta('Procés de selecció', `<ul class="embut">${Regles.ESTATS_CANDIDATURA.map((e) => `<li>${C.chip(e)}<strong>${(per[e] || []).length}</strong></li>`).join('')}</ul>`)}
      </div>
      <section class="tarjeta"><header><h2>Candidatures (${cs.length})</h2></header><div id="t-cand"></div></section>`;
    const be = el.querySelector('#b-edita');
    if (be) be.onclick = () => V.formOferta(o);
    const bt = el.querySelector('#b-tanca');
    if (bt) bt.onclick = async () => {
      if (!confirm("Tancar l'oferta? Ja no admetrà més inscripcions.")) return;
      try { await D.desar('Ofertes', { id: o.id, estat: 'Tancada' }); C.aviso('Oferta tancada'); App.refrescar(); } catch (err) { C.aviso(err.message, 'error'); }
    };
    const bv = el.querySelector('#b-valida');
    if (bv) bv.onclick = async () => {
      if (!confirm("Validar l'oferta? Es publicarà i s'avisarà per correu l'alumnat dels cicles marcats.")) return;
      try {
        await D.desar('Ofertes', { id: o.id, estat: 'Publicada' });
        if (D.darrerAvis) mostrarAvis(); else C.aviso('Oferta validada i publicada');
        App.refrescar();
      } catch (err) { C.aviso(err.message, 'error'); }
    };
    C.tabla(el.querySelector('#t-cand'), {
      id: `cand-${id}`, filas: cs, exportar: `candidatures-${o.id}`, ordenInicial: { clave: 'data', dir: -1 },
      buscar: (c) => `${D.nomAlumneId(c.alumne_id)} ${c.estat} ${c.missatge}`,
      filtros: [{ titulo: 'Estat', clave: 'estat', opciones: Regles.ESTATS_CANDIDATURA }],
      vacio: "Encara no s'hi ha inscrit ningú.",
      columnas: columnesCandidatura(false),
    });
    delegarAccions(el);
  };

  // ---------- Totes les candidatures ----------
  V.candidatures = (el) => {
    const cs = D.taula('Candidatures');
    const ofertes = D.taula('Ofertes');
    const entrevistes = U.ordenar(cs.filter((c) => c.entrevista_data && U.diasDesdeHoy(c.entrevista_data) >= 0 && !Regles.ESTATS_CANDIDATURA_TANCATS.includes(c.estat)), 'entrevista_data');
    const acceptadesSensePractica = rol() === 'admin' ? cs.filter((c) => c.estat === 'Seleccionat/da' && !D.taula('Practiques').some((p) => p.alumne_id === c.alumne_id && p.empresa_id === (D.perId('Ofertes', c.oferta_id) || {}).empresa_id)) : [];
    el.innerHTML = `
      ${rol() === 'tutor_centre' ? '<p class="intro">Estat de les candidatures del teu alumnat (només consulta).</p>' : ''}
      <div class="kpis">
        ${C.kpi('Actives', actives(cs).length, 'presentades, en procés, entrevista o finalistes')}
        ${C.kpi('Properes entrevistes', entrevistes.length, entrevistes[0] ? `la propera: ${esc(U.fmtDataHora(entrevistes[0].entrevista_data))}` : '')}
        ${C.kpi('Finalistes', cs.filter((c) => c.estat === 'Finalista').length, '')}
        ${rol() === 'admin' ? C.kpi('Seleccionades sense acord', acceptadesSensePractica.length, acceptadesSensePractica.length ? '<span class="alerta-text">cal crear l\'acord</span>' : 'tot al dia') : C.kpi('Seleccionades', cs.filter((c) => c.estat === 'Seleccionat/da').length, '')}
      </div>
      <div id="t-cands"></div>`;
    C.tabla(el.querySelector('#t-cands'), {
      id: 'candidatures', filas: cs, exportar: 'candidatures', ordenInicial: { clave: 'data', dir: -1 },
      buscar: (c) => `${D.nomAlumneId(c.alumne_id)} ${(D.perId('Ofertes', c.oferta_id) || {}).titol} ${D.nomEmpresa((D.perId('Ofertes', c.oferta_id) || {}).empresa_id)} ${c.estat}`,
      filtros: [
        { titulo: 'Estat', clave: 'estat', opciones: Regles.ESTATS_CANDIDATURA },
        { titulo: 'Cicle', valor: (c) => (D.perId('Alumnes', c.alumne_id) || {}).cicle, opciones: D.cicles() },
        { titulo: 'Oferta', clave: 'oferta_id', opciones: U.ordenar(ofertes, 'titol').map((o) => ({ valor: o.id, texto: rol() === 'admin' ? `${o.titol} · ${D.nomEmpresa(o.empresa_id)}` : o.titol })) },
      ],
      columnas: columnesCandidatura(true),
    });
    delegarAccions(el);
  };

  // ======================= PERFIL ALUMNE =======================

  const targetaOferta = (o, jo) => {
    const meva = D.taula('Candidatures').find((c) => c.oferta_id === o.id && c.alumne_id === jo.id);
    const tancada = o.estat !== 'Publicada' || (o.data_limit && U.diasDesdeHoy(o.data_limit) < 0);
    const e = D.perId('Empreses', o.empresa_id) || {};
    return `<article class="oferta">
      <header><h3>${esc(o.titol)}</h3>${meva ? C.chip(meva.estat) : tancada ? C.chip('Tancada') : ''}</header>
      <p class="empresa"><strong>${esc(e.nom || '')}</strong> · ${esc(e.sector || '')} · ${esc(o.ubicacio || e.poblacio || '')}</p>
      <ul class="dades-oferta">
        <li><span>Cicles</span>${esc(ciclesText(o))}</li>
        <li><span>Dates</span>${esc(U.fmtFecha(o.data_inici))} – ${esc(U.fmtFecha(o.data_fi))}</li>
        <li><span>Horari</span>${esc(o.horari || '—')}</li>
        <li><span>Modalitat</span>${esc(o.presencialitat || '—')}</li>
        <li><span>Places</span>${esc(o.places || '—')}</li>
        ${o.data_limit ? `<li><span>Inscripció</span>fins al ${esc(U.fmtFecha(o.data_limit))}</li>` : ''}
      </ul>
      <p class="text-llarg">${esc(o.descripcio)}</p>
      ${o.requeriments ? `<p class="text-llarg"><strong>Requeriments:</strong> ${esc(o.requeriments)}</p>` : ''}
      ${e.web ? `<p><a href="${esc(e.web)}" target="_blank" rel="noopener">Web de l'empresa</a></p>` : ''}
      <footer>${meva ? `<a href="#/les-meves-candidatures">Veure la meva candidatura</a>`
        : tancada ? '<span class="tenue">Inscripcions tancades</span>'
        : jo.formulari_complet !== 'Sí' ? '<a href="#/perfil" class="boton secundario">Omple el formulari per apuntar-t\'hi</a>'
        : `<button type="button" class="boton" data-inscriu="${o.id}">M'hi apunto</button>`}</footer>
    </article>`;
  };

  let filtreOfertes = { q: '', nomesObertes: true };
  V.ofertesAlumne = (el) => {
    const jo = D.taula('Alumnes')[0];
    if (!jo) { el.innerHTML = '<p>No s\'han trobat les teves dades d\'alumne/a. Contacta amb coordinació.</p>'; return; }
    const practica = D.practicaActual(jo.id);
    el.innerHTML = `
      ${practica && ['En curs', "Pendent d'inici"].includes(practica.estat) ? `<div class="nota">Ja tens pràctica assignada a <strong>${esc(D.nomEmpresa(practica.empresa_id))}</strong>.</div>` : ''}
      ${jo.formulari_complet !== 'Sí' ? `<div class="nota nota-critic"><strong>Abans d'apuntar-te a una oferta has d'omplir el formulari de pràctiques de l'alumnat.</strong> <a href="#/perfil">Mira com fer-ho</a>.</div>` : ''}
      <p class="intro">Ofertes per al teu cicle (<strong>${esc(jo.cicle)}</strong>). Quan t'hi apuntis, l'empresa veurà el teu nom, correu, cicle i CV.</p>
      <div class="herramientas">
        <input type="search" id="oq" placeholder="Cerca per empresa, tecnologia, població…" value="${esc(filtreOfertes.q)}" aria-label="Cerca">
        <label class="check"><input type="checkbox" id="oobertes" ${filtreOfertes.nomesObertes ? 'checked' : ''}> Només ofertes obertes</label>
        ${jo.cv_url ? '' : '<a href="#/perfil" class="boton mini secundario">Afegeix el teu CV</a>'}
      </div>
      <div class="graella-ofertes" id="ofertes"></div>`;
    const pintar = () => {
      let llista = D.taula('Ofertes').filter((o) => U.coincide(`${o.titol} ${o.descripcio} ${D.nomEmpresa(o.empresa_id)} ${o.ubicacio}`, filtreOfertes.q));
      if (filtreOfertes.nomesObertes) llista = llista.filter((o) => o.estat === 'Publicada' && !(o.data_limit && U.diasDesdeHoy(o.data_limit) < 0));
      llista = U.ordenar(llista, 'data_publicacio', -1);
      el.querySelector('#ofertes').innerHTML = llista.map((o) => targetaOferta(o, jo)).join('') || '<p class="tenue">Ara mateix no hi ha ofertes obertes per al teu cicle. Rebràs un correu quan se\'n publiqui una de nova.</p>';
    };
    pintar();
    el.querySelector('#oq').addEventListener('input', U.debounce((ev) => { filtreOfertes.q = ev.target.value; pintar(); }));
    el.querySelector('#oobertes').addEventListener('change', (ev) => { filtreOfertes.nomesObertes = ev.target.checked; pintar(); });
    el.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-inscriu]');
      if (!b) return;
      const o = D.perId('Ofertes', b.dataset.inscriu);
      C.formulario({
        titulo: `Inscripció: ${o.titol}`,
        intro: `${esc(D.nomEmpresa(o.empresa_id))} rebrà la teva candidatura amb el teu nom, correu, cicle${jo.cv_url ? ' i CV' : ''}.`,
        campos: [{ clave: 'missatge', titulo: "Missatge per a l'empresa (opcional)", tipo: 'textarea', ayuda: 'Explica breument per què t\'interessa.' }],
        textoGuardar: 'Envia la candidatura',
        alGuardar: async (v) => {
          await D.desar('Candidatures', { oferta_id: o.id, missatge: v.missatge });
          C.aviso('Candidatura enviada! Pots seguir-ne l\'estat a «Les meves candidatures».');
          App.refrescar();
        },
      });
    });
  };

  const PASSOS = ['Presentada', 'En procés', 'Entrevista', 'Finalista', 'Seleccionat/da'];
  const passos = (c) => {
    if (c.estat === 'Rebutjada') return '';
    const i = PASSOS.indexOf(c.estat);
    return `<ol class="passos" aria-label="Progrés de la candidatura">${PASSOS.map((p, j) => `<li class="${j < i ? 'fet' : j === i ? 'actual' : ''}">${esc(p)}</li>`).join('')}</ol>`;
  };

  let filtreCand = 'actives';
  V.mevesCandidatures = (el) => {
    const cs = U.ordenar(D.taula('Candidatures'), 'data', -1);
    const obertes = actives(cs);
    const targeta = (c) => {
      const o = D.perId('Ofertes', c.oferta_id) || {};
      return `<article class="candidatura">
        <header><div><h3>${esc(o.titol || 'Oferta')}</h3><p class="tenue">${esc(D.nomEmpresa(o.empresa_id))} · inscrit/a el ${esc(U.fmtFecha(c.data))}</p></div>${C.chip(c.estat)}</header>
        ${passos(c)}
        ${c.entrevista_data && c.estat !== 'Rebutjada' ? `<div class="nota nota-info"><strong>Entrevista:</strong> ${esc(U.fmtDataHora(c.entrevista_data))}${c.entrevista_lloc ? ` · ${esc(c.entrevista_lloc)}` : ''}</div>` : ''}
        ${c.estat === 'Rebutjada' && c.motiu_rebuig ? `<div class="nota nota-critic"><strong>Motiu:</strong> ${esc(c.motiu_rebuig)}</div>` : ''}
        ${c.estat === 'Seleccionat/da' ? '<div class="nota nota-ok">Enhorabona! Coordinació et confirmarà les dades de l\'acord.</div>' : ''}
        ${c.missatge ? `<p class="tenue"><small>El teu missatge: «${esc(c.missatge)}»</small></p>` : ''}
      </article>`;
    };
    const FILTRES = [
      ['actives', 'Actives', (c) => obertes.includes(c), 'presentades, en procés, entrevista o finalista'],
      ['entrevistes', 'Entrevistes', (c) => c.estat === 'Entrevista', 'amb entrevista agendada'],
      ['finalista', 'Finalista', (c) => c.estat === 'Finalista', ''],
      ['seleccionades', 'Seleccionat/da', (c) => c.estat === 'Seleccionat/da', ''],
      ['rebutjades', 'Rebutjades', (c) => c.estat === 'Rebutjada', ''],
      ['totes', 'Totes', () => true, ''],
    ];
    if (!FILTRES.some((f) => f[0] === filtreCand)) filtreCand = 'actives';
    const [, titolFiltre, prova] = FILTRES.find((f) => f[0] === filtreCand);
    const visibles = cs.filter(prova);
    el.innerHTML = `
      <div class="kpis filtres-kpi" role="group" aria-label="Filtra les candidatures">
        ${FILTRES.map(([clau, titol, fn, detall]) => `<button type="button" class="kpi ${clau === filtreCand ? 'actiu' : ''}" aria-pressed="${clau === filtreCand}" data-filtre="${clau}">
          <span>${esc(titol)}</span><strong>${cs.filter(fn).length}</strong><small>${esc(detall)}</small></button>`).join('')}
      </div>
      <p class="tenue"><a href="#/ofertes-alumne">Veure les ofertes obertes per al teu cicle (${D.taula('Ofertes').filter((o) => o.estat === 'Publicada').length})</a></p>
      <h2 class="seccio">${esc(titolFiltre)} (${visibles.length})</h2>
      <div class="llista-candidatures">${visibles.map(targeta).join('') || (filtreCand === 'actives'
        ? '<p class="tenue">No tens cap candidatura activa. <a href="#/ofertes-alumne">Mira les ofertes per al teu cicle</a>.</p>'
        : '<p class="tenue">No tens cap candidatura en aquest estat.</p>')}</div>`;
    el.querySelectorAll('[data-filtre]').forEach((bt) => { bt.onclick = () => { filtreCand = bt.dataset.filtre; App.refrescar(); }; });
  };
})();
