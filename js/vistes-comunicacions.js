/* Comunicacions amb les empreses (admin): esborranys, revisió humana, registre de l'enviament i respostes.
 * El portal no envia cap correu: s'obre a Gmail amb el text revisat i després se'n registra l'enviament. */
window.Vistes = window.Vistes || {};

(() => {
  const { esc } = U;
  const V = window.Vistes;
  const avui = () => U.iso(U.hoy());
  const mesDies = (n) => { const d = U.hoy(); d.setDate(d.getDate() + n); return U.iso(d); };

  /** Executa l'acció d'un botó sense permetre dos clics alhora. */
  V.accioBoto = async (boto, fn) => {
    if (boto.disabled) return;
    boto.disabled = true;
    try { await fn(); } catch (err) { C.aviso(`No s'ha pogut desar: ${err.message || err}`, 'error'); boto.disabled = false; }
  };

  const infoIdentitat = () => {
    const i = CRM.identitat();
    return i ? `<details class="context-identitat"><summary>Identitat del centre · versió ${esc(i.versio)}</summary><p><strong>To:</strong> <span class="text-llarg">${esc(i.to)}</span></p><p><strong>Límits:</strong> <span class="text-llarg">${esc(i.limits)}</span></p></details>`
      : 'Encara no hi ha cap <a href="#/identitat">identitat del centre</a> aprovada: la plantilla fa servir un text genèric.';
  };

  // ---------- Esborrany ----------
  V.formEsborrany = (c, defectes = {}) => {
    if (!c && !defectes.empresa_id) return triaEmpresa();
    const e = CRM.empresa(c ? c.empresa_id : defectes.empresa_id);
    if (!c && !defectes.plantilla) return triaPlantilla(e, defectes);
    const text = c || { ...CRM.redacta(defectes.plantilla, e), destinatari: e.email, responsable_id: e.responsable_id || CRM.jo(), ...defectes };
    C.formulario({
      titulo: `${c ? "Edita l'esborrany" : 'Correu'} · ${e.nom}`,
      intro: infoIdentitat() + (c && c.estat === 'Revisat' ? '<p>Si en canvies el text, caldrà tornar-lo a revisar.</p>' : ''),
      valores: text,
      campos: [
        { clave: 'destinatari', titulo: 'Per a', tipo: 'email' },
        { clave: 'responsable_id', titulo: 'Responsable', tipo: 'select', opciones: CRM.responsables() },
        { clave: 'assumpte', titulo: 'Assumpte', completo: true },
        { clave: 'cos', titulo: 'Text', tipo: 'textarea', filas: 14, requerido: true, ayuda: 'El que hi ha entre [claudàtors] s\'ha de completar abans de revisar-lo.' },
      ],
      textoGuardar: "Desa l'esborrany",
      alGuardar: async (v) => {
        const base = c ? { id: c.id } : { empresa_id: e.id, fil_id: defectes.fil_id || '', plantilla: defectes.plantilla };
        const [id] = await D.desarLot([{ taula: 'CRM_Comunicacions', fila: { ...base, ...v } }]);
        C.aviso('Esborrany desat');
        if (location.hash === `#/comunicacions/${id}`) App.refrescar(); else location.hash = `#/comunicacions/${id}`;
      },
      alBorrar: c ? async () => { await D.esborrar('CRM_Comunicacions', c.id); C.aviso('Esborrany eliminat'); App.refrescar(); } : null,
    });
    return undefined;
  };
  function triaEmpresa() {
    C.formulario({
      titulo: 'Nou correu',
      campos: [
        { clave: 'empresa_id', titulo: 'Empresa', tipo: 'select', requerido: true, completo: true, opciones: U.ordenar(CRM.empreses(), 'nom').map((e) => ({ valor: e.id, texto: e.nom + (e._candidata ? ' (candidata)' : '') })) },
        { clave: 'plantilla', titulo: 'Plantilla', tipo: 'select', requerido: true, completo: true, opciones: CRM.PLANTILLES.map((p) => ({ valor: p.clau, texto: p.nom })) },
      ],
      textoGuardar: 'Continua',
      alGuardar: async (v) => V.formEsborrany(null, v),
    });
  }
  function triaPlantilla(e, defectes) {
    C.formulario({
      titulo: `Correu a ${e.nom}`,
      campos: [{ clave: 'plantilla', titulo: 'Plantilla', tipo: 'select', requerido: true, completo: true, opciones: CRM.PLANTILLES.map((p) => ({ valor: p.clau, texto: p.nom })) }],
      textoGuardar: 'Continua',
      alGuardar: async (v) => V.formEsborrany(null, { ...defectes, ...v }),
    });
  }

  // ---------- Enviament i resposta ----------
  const urlGmail = (c) => `https://mail.google.com/mail/?${new URLSearchParams({ view: 'cm', fs: '1', to: c.destinatari, su: c.assumpte, body: c.cos })}`;

  function formEnviament(c) {
    const e = CRM.empresa(c.empresa_id);
    const p = CRM.plantilla(c.plantilla);
    C.formulario({
      titulo: `Registra l'enviament · ${e.nom}`,
      intro: "Fes-ho quan ja hagis enviat el correu des de Gmail. Només es pot registrar una vegada.",
      valores: { enviat_data: avui(), seguiment: mesDies(p.seguiment), responsable_id: c.responsable_id || e.responsable_id || CRM.jo() },
      campos: [
        { clave: 'enviat_data', titulo: "Data d'enviament", tipo: 'date', requerido: true, max: avui() },
        { clave: 'seguiment', titulo: 'Si no responen, recorda-m\'ho el', tipo: 'date', ayuda: "Buit: sense recordatori. Una resposta l'atura." },
        { clave: 'responsable_id', titulo: 'Responsable', tipo: 'select', opciones: CRM.responsables(), requerido: true },
      ],
      textoGuardar: "Registra l'enviament",
      alGuardar: async (v) => {
        const lot = [{ taula: 'CRM_Comunicacions', fila: { id: c.id, estat: 'Enviat', enviat_data: v.enviat_data } }];
        if (v.seguiment) lot.push({ taula: 'CRM_Pendents', fila: { empresa_id: c.empresa_id, tipus: 'Seguiment', titol: `Sense resposta a «${c.assumpte}»`, data: v.seguiment, responsable_id: v.responsable_id, comunicacio_id: c.fil_id || c.id } });
        // Contestar tanca les respostes del fil per atendre i substitueix el recordatori anterior
        const arrel = c.fil_id || c.id;
        CRM.fil(c).filter((x) => x.estat === 'Rebuda').forEach((x) => lot.push({ taula: 'CRM_Comunicacions', fila: { id: x.id, estat: 'Atesa' } }));
        D.taula('CRM_Pendents').filter((x) => x.estat === 'Obert' && x.tipus === 'Seguiment' && x.comunicacio_id === arrel).forEach((x) => lot.push({ taula: 'CRM_Pendents', fila: { id: x.id, estat: 'Fet' } }));
        await D.desarLot(lot);
        C.aviso('Enviament registrat');
        App.refrescar();
        const cap = p.fase || (CRM.fase(e) === 'Lead' ? 'Primer contacte enviat' : '');
        V.proposaFase(e, cap, { evidencia: `Correu enviat: «${c.assumpte}»`, canal: 'Correu', comunicacio_id: c.id, data: v.enviat_data, responsable_id: v.responsable_id });
      },
    });
  }

  V.formResposta = (c, empresaId) => {
    const e = CRM.empresa(c ? c.empresa_id : empresaId);
    const arrel = c ? c.fil_id || c.id : '';
    C.formulario({
      titulo: `Resposta de ${e.nom}`,
      intro: c ? `Queda vinculada al fil «${esc(c.assumpte)}». Si l'ha escrit una persona, s'aturen els recordatoris d'aquest fil.` : 'Correu rebut sense cap enviament previ al portal.',
      valores: { data_rebuda: avui(), tipus_resposta: 'Humana', assumpte: c ? `Re: ${c.assumpte.replace(/^Re: /, '')}` : '', responsable_id: (c && c.responsable_id) || e.responsable_id || CRM.jo() },
      campos: [
        { clave: 'data_rebuda', titulo: 'Data', tipo: 'date', requerido: true, max: avui() },
        { clave: 'tipus_resposta', titulo: "Qui l'ha escrit", tipo: 'select', requerido: true, opciones: [{ valor: 'Humana', texto: 'Una persona' }, { valor: 'Automàtica', texto: 'Resposta automàtica (fora de l\'oficina…)' }] },
        { clave: 'responsable_id', titulo: 'Responsable de contestar', tipo: 'select', opciones: CRM.responsables() },
        { clave: 'assumpte', titulo: 'Assumpte' },
        { clave: 'cos', titulo: 'Què diuen', tipo: 'textarea', filas: 6, requerido: true },
      ],
      textoGuardar: 'Registra la resposta',
      alGuardar: async (v) => {
        const humana = v.tipus_resposta === 'Humana';
        const aturats = humana && arrel ? CRM.de('CRM_Pendents', e.id).filter((p) => p.estat === 'Obert' && p.tipus === 'Seguiment' && p.comunicacio_id === arrel) : [];
        await D.desarLot([
          { taula: 'CRM_Comunicacions', fila: { ...v, empresa_id: c ? c.empresa_id : e.id, fil_id: arrel, sentit: 'Rebuda', estat: humana ? 'Rebuda' : 'Atesa' } },
          ...aturats.map((p) => ({ taula: 'CRM_Pendents', fila: { id: p.id, estat: 'Pausat' } })),
        ]);
        C.aviso(aturats.length ? 'Resposta registrada i recordatori aturat' : 'Resposta registrada');
        App.refrescar();
        if (humana) V.proposaFase(e, 'Contacte', { evidencia: `Resposta rebuda: ${v.cos.slice(0, 200)}`, canal: 'Correu', data: v.data_rebuda, responsable_id: v.responsable_id });
      },
    });
  };

  // ---------- Targeta d'un missatge ----------
  function targeta(c, obert) {
    const e = CRM.empresa(c.empresa_id);
    const rebuda = c.sentit === 'Rebuda';
    const altres = CRM.fil(c).filter((x) => x.id !== c.id);
    const b = (accio, text, principal) => `<button type="button" class="boton mini ${principal ? '' : 'secundario'}" data-com="${accio}" data-id="${c.id}">${text}</button>`;
    const accions = {
      Esborrany: b('edita', 'Edita') + b('revisa', 'Marca com a revisat', true),
      Revisat: `<a class="boton mini" href="${esc(urlGmail(c))}" target="_blank" rel="noopener">Obre a Gmail</a>${b('copia', 'Copia el text')}${b('envia', "Registra l'enviament", true)}${b('edita', 'Edita')}`,
      Enviat: b('resposta', 'Registra una resposta', true) + b('segueix', 'Escriu un seguiment'),
      Rebuda: b('contesta', 'Contesta', true) + b('atesa', 'Marca com a atesa'),
      Atesa: b('contesta', 'Contesta'),
    }[c.estat] || '';
    const quan = { Enviat: `Enviat el ${U.fmtFecha(c.enviat_data)}`, Rebuda: `Rebuda el ${U.fmtFecha(c.data_rebuda)}`, Atesa: `Rebuda el ${U.fmtFecha(c.data_rebuda)}`,
      Revisat: `Revisat per ${c.revisat_per} el ${U.fmtFecha(c.revisat_data)}`, Esborrany: `Desat el ${U.fmtFecha(c.data_actualitzacio)}` }[c.estat];
    const etiqueta = { Esborrany: 'Pendent de revisió', Revisat: "Revisat · pendent d'enviament", Rebuda: 'Resposta per atendre', Atesa: 'Resposta atesa' }[c.estat] || c.estat;
    return `<article class="tarjeta missatge" id="com-${c.id}">
      <header><div><h2>${rebuda ? 'De' : 'Per a'} ${e ? `<a href="#/crm/empresa/${e.id}">${esc(e.nom)}</a>` : '—'}</h2>
        <small class="tenue">${esc(quan)}${c.responsable_id ? ` · ${esc(D.nomTutor(c.responsable_id))}` : ''}${c.identitat_versio ? ` · identitat v${esc(c.identitat_versio)}` : ''}</small></div>
        <div class="acciones">${C.chip(etiqueta, C.TONOS[c.estat])}${e ? C.chip(CRM.fase(e)) : ''}</div></header>
      <p><strong>${esc(c.assumpte || '(sense assumpte)')}</strong>${c.destinatari ? ` <small class="tenue">${esc(c.destinatari)}</small>` : !rebuda ? ' <small class="alerta-text">falta el correu de destinatari</small>' : ''}</p>
      ${obert || ['Esborrany', 'Revisat', 'Rebuda'].includes(c.estat) ? `<p class="text-llarg cos-missatge">${esc(c.cos)}</p>` : `<details><summary>Mostra el text</summary><p class="text-llarg cos-missatge">${esc(c.cos)}</p></details>`}
      ${altres.length ? `<details class="fil"><summary>Resta del fil (${altres.length})</summary><ul class="lista">${altres.map((x) => `<li>${C.chip(x.estat)} <a href="#/comunicacions/${x.id}">${esc(x.assumpte || '(sense assumpte)')}</a> <small class="tenue">${esc(U.fmtFecha(CRM.dataCom(x)))}</small></li>`).join('')}</ul></details>` : ''}
      <div class="acciones">${accions}</div></article>`;
  }

  function accio(ev) {
    const boto = ev.target.closest('[data-com]');
    if (!boto) return;
    const c = D.perId('CRM_Comunicacions', boto.dataset.id);
    const canvia = (estat, avis) => V.accioBoto(boto, async () => { await D.desarLot([{ taula: 'CRM_Comunicacions', fila: { id: c.id, estat } }]); C.aviso(avis); App.refrescar(); });
    const segueix = (plantilla, extres = {}) => V.formEsborrany(null, { empresa_id: CRM.empresa(c.empresa_id).id, fil_id: c.fil_id || c.id, plantilla, assumpte: `Re: ${c.assumpte.replace(/^Re: /, '')}`, ...(c.destinatari ? { destinatari: c.destinatari } : {}), ...extres });
    ({
      edita: () => V.formEsborrany(c),
      revisa: () => canvia('Revisat', "Revisat. Ja el pots obrir a Gmail i enviar-lo"),
      copia: async () => { try { await navigator.clipboard.writeText(c.cos); C.aviso('Text copiat'); } catch (e) { C.aviso("El navegador no ha deixat copiar el text", 'error'); } },
      envia: () => formEnviament(c),
      resposta: () => V.formResposta(c),
      segueix: () => segueix('seguiment'),
      contesta: () => segueix('lliure'),
      atesa: () => canvia('Atesa', 'Resposta atesa'),
    })[boto.dataset.com]();
  }

  // ---------- Pàgina ----------
  const GRUPS = [
    ['enviar', 'Per revisar i enviar', ['Esborrany', 'Revisat']],
    ['respostes', 'Respostes per atendre', ['Rebuda']],
    ['enviades', 'Enviades', ['Enviat']],
    ['ateses', 'Respostes ateses', ['Atesa']],
  ];
  const filtre = { grup: 'enviar', q: '' };

  V.comunicacions = (el, id) => {
    const totes = D.taula('CRM_Comunicacions');
    const triada = id && D.perId('CRM_Comunicacions', id);
    if (triada) { filtre.grup = GRUPS.find((g) => g[2].includes(triada.estat))[0]; filtre.q = ''; }
    const del = (g) => totes.filter((c) => g[2].includes(c.estat));
    const actual = GRUPS.find((g) => g[0] === filtre.grup);
    const seguiments = U.ordenar(D.taula('CRM_Pendents').filter((p) => p.estat === 'Obert' && p.comunicacio_id), 'data');
    el.innerHTML = `${CRM.avisServidor()}
      <p class="tenue">El portal prepara el text i en guarda el registre. L'enviament es fa des del teu Gmail, després de revisar-lo.</p>
      <div class="pestanyes" role="tablist">${GRUPS.map((g) => `<button type="button" role="tab" aria-selected="${g === actual}" class="pestanya ${g === actual ? 'activa' : ''}" data-grup="${g[0]}">${g[1]} <span class="contador">${del(g).length}</span></button>`).join('')}</div>
      <div class="herramientas"><input type="search" id="cq" placeholder="Cerca empresa, assumpte o text…" value="${esc(filtre.q)}" aria-label="Cerca"></div>
      <div id="missatges"></div>
      ${seguiments.length ? C.tarjeta(`Seguiments en marxa (${seguiments.length})`, `<ul class="lista">${seguiments.map((p) => `<li>${V.chipData(p.data)} <a href="#/comunicacions/${p.comunicacio_id}">${esc(CRM.nom(p.empresa_id))}</a> ${esc(p.titol)} <small class="tenue">${esc(D.nomTutor(p.responsable_id))}</small></li>`).join('')}</ul>`) : ''}`;
    const pintar = () => {
      const l = U.ordenar(del(actual).filter((c) => U.coincide(`${CRM.nom(c.empresa_id)} ${c.assumpte} ${c.cos}`, filtre.q)), (c) => `${CRM.dataCom(c)} ${c.id}`, -1);
      el.querySelector('#missatges').innerHTML = l.map((c) => targeta(c, triada && c.id === triada.id)).join('') || `<p class="tenue vacio-col">${filtre.q ? 'Cap missatge amb aquesta cerca.' : { enviar: 'No hi ha cap esborrany pendent.', respostes: 'No hi ha cap resposta per atendre.', enviades: 'Encara no hi ha cap enviament registrat.', ateses: 'Encara no hi ha cap resposta atesa.' }[actual[0]]}</p>`;
    };
    pintar();
    el.querySelector('#cq').addEventListener('input', U.debounce((ev) => { filtre.q = ev.target.value; pintar(); }));
    el.addEventListener('click', (ev) => {
      const g = ev.target.closest('[data-grup]');
      if (g) { filtre.grup = g.dataset.grup; if (id) location.hash = '#/comunicacions'; else App.refrescar(); return; }
      accio(ev);
    });
    if (triada) { const t = el.querySelector(`#com-${triada.id}`); if (t) { t.classList.add('destacat'); setTimeout(() => t.scrollIntoView({ block: 'center' }), 0); } }
  };
  V.comunicacions.acciones = () => [{ texto: '+ Nou correu', accion: () => V.formEsborrany() }];
})();
