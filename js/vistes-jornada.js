/* «La meva jornada» (cua de pendents de tots els mòduls) i «Identitat del centre» (admin). */
window.Vistes = window.Vistes || {};

(() => {
  const { esc } = U;
  const V = window.Vistes;
  const HORITZO = 7; // dies: el que venç més tard no surt a la jornada

  V.chipData = (d) => {
    const n = U.diasDesdeHoy(d);
    if (n === null) return '';
    const to = n < 0 ? 'critico' : n === 0 ? 'aviso' : 'neutro';
    return `<span class="chip chip-${to}" data-tip="${esc(U.fmtFecha(d))}"><span aria-hidden="true">${n < 0 ? '!' : '◷'}</span>${esc(U.relativo(d))}</span>`;
  };

  /** Tots els pendents: es calculen de l'estat de cada registre, i per això desapareixen sols quan es resolen. */
  function cua() {
    const grups = { comunicacions: [], respostes: [], reunions: [], candidatures: [], convenis: [], revisions: [] };
    const posa = (g, titol, detall, ruta, enllac, extra = {}) => grups[g].push({ titol, detall, ruta, enllac, data: '', resp: '', ...extra });
    const tutorAlumne = (id) => (D.perId('Alumnes', id) || {}).tutor_centre_id || '';

    D.taula('CRM_Comunicacions').forEach((c) => {
      const nom = CRM.nom(c.empresa_id), x = { resp: c.responsable_id };
      if (c.estat === 'Esborrany') posa('comunicacions', `Correu a ${nom}`, 'Esborrany pendent de revisió', `comunicacions/${c.id}`, "Obre l'esborrany", x);
      if (c.estat === 'Revisat') posa('comunicacions', `Correu a ${nom}`, "Revisat · enviament pendent", `comunicacions/${c.id}`, 'Obre el correu', x);
      if (c.estat === 'Rebuda') posa('respostes', `Resposta de ${nom}`, c.assumpte || 'Cal contestar', `comunicacions/${c.id}`, 'Revisa el fil', { ...x, data: c.data_rebuda, rebuda: true });
    });
    CRM.totsPendents().filter((p) => U.diasDesdeHoy(p.data) <= HORITZO).forEach((p) => {
      const e = p.empresa_id && CRM.empresa(p.empresa_id);
      const ruta = p.comunicacio_id ? `comunicacions/${p.comunicacio_id}` : e ? `crm/empresa/${e.id}` : 'jornada';
      posa(p.tipus === 'Seguiment' ? 'respostes' : 'reunions', e ? `${p.tipus === 'Reunió' ? 'Reunió amb ' : ''}${e.nom}` : p.titol, [e ? p.titol : '', p.hora, p.participants].filter(Boolean).join(' · '),
        ruta, p.comunicacio_id ? 'Revisa el fil' : 'Obre la fitxa', { data: p.data, resp: p.responsable_id, pendent: p, empresa: e });
    });

    const practiques = D.taula('Practiques');
    D.taula('Ofertes').filter((o) => o.estat === 'Pendent de validar').forEach((o) => posa('candidatures', `Oferta «${o.titol}»`, `${D.nomEmpresa(o.empresa_id)} · pendent de validar`, `oferta/${o.id}`, "Obre l'oferta"));
    D.taula('Candidatures').forEach((c) => {
      const o = D.perId('Ofertes', c.oferta_id) || {};
      const nom = D.nomAlumneId(c.alumne_id), on = `${o.titol || ''} · ${D.nomEmpresa(o.empresa_id)}`, resp = tutorAlumne(c.alumne_id);
      const sensAcord = !practiques.some((p) => p.alumne_id === c.alumne_id);
      if (c.estat === 'Seleccionat/da' && sensAcord) posa('candidatures', nom, `Seleccionat/da a ${on} · falta crear l'acord`, `oferta/${c.oferta_id}`, "Crea l'acord", { resp });
      if (c.estat === 'Presentada' && U.diasDesdeHoy(c.data) <= -HORITZO) posa('candidatures', nom, `${on} · presentada ${U.relativo(c.data)}, sense revisar`, `oferta/${c.oferta_id}`, "Obre l'oferta", { resp });
      const dies = U.diasDesdeHoy(c.entrevista_data);
      if (['Entrevista', 'Finalista'].includes(c.estat) && c.entrevista_data && dies >= 0 && dies <= HORITZO) posa('candidatures', nom, `Entrevista: ${U.fmtDataHora(c.entrevista_data)} · ${on}`, `oferta/${c.oferta_id}`, "Obre l'oferta", { resp, data: U.iso(c.entrevista_data) });
    });

    D.taula('Empreses').forEach((e) => {
      const x = { resp: e.responsable_id };
      const n = e.conveni_vigencia ? U.diasDesdeHoy(e.conveni_vigencia) : null;
      if (e.conveni_estat === 'Pendent de signatura') posa('convenis', e.nom, 'Conveni pendent de signatura', `crm/empresa/${e.id}`, 'Obre la fitxa', x);
      else if (e.conveni_estat === 'Caducat' && CRM.relacio(e) === 'Amb estades actives') posa('convenis', e.nom, 'Conveni caducat amb estades actives', `crm/empresa/${e.id}`, 'Obre la fitxa', x);
      else if (e.conveni_estat === 'Signat' && n !== null && n <= 60) posa('convenis', e.nom, n < 0 ? 'La vigència del conveni ha passat' : 'El conveni caduca aviat', `crm/empresa/${e.id}`, 'Obre la fitxa', { ...x, data: U.iso(e.conveni_vigencia) });
    });
    practiques.filter((p) => ['En curs', "Pendent d'inici"].includes(p.estat)).forEach((p) => {
      const a = D.perId('Alumnes', p.alumne_id) || {};
      const falten = [a.alta_sbid === 'Sí' ? '' : 'alta a sBID', Llibre.CAMPS_SIGNATURES.some((k) => k.startsWith('ref05') && !p[k]) ? 'signatures del REF 05' : ''].filter(Boolean);
      const resp = p.tutor_centre_id;
      if (falten.length) posa('convenis', D.nomAlumne(a), `${D.nomEmpresa(p.empresa_id)} · falta: ${falten.join(' i ')}`, `alumne/${p.alumne_id}`, "Obre l'acord", { resp });
      if (p.estat !== 'En curs') return;
      const incid = D.taula('Seguiments').filter((s) => s.practica_id === p.id && s.incidencia === 'Sí' && s.incidencia_resolta !== 'Sí').length;
      if (incid) posa('revisions', D.nomAlumne(a), `${D.nomEmpresa(p.empresa_id)} · incidència oberta`, `alumne/${p.alumne_id}`, 'Obre la fitxa', { resp });
      const s = D.darrerSeguiment(p.id);
      if (!s || U.diasDesdeHoy(s.data) < -30) posa('revisions', D.nomAlumne(a), `${D.nomEmpresa(p.empresa_id)} · ${s ? `darrer seguiment ${U.relativo(s.data)}` : 'encara sense cap seguiment'}`, `alumne/${p.alumne_id}`, 'Obre la fitxa', { resp });
    });

    const pend = D.taula('Usuaris').filter((u) => u.estat === 'Pendent');
    pend.forEach((u) => posa('revisions', u.nom || u.email, 'Alta pendent de validar', 'usuaris', 'Obre usuaris'));
    CRM.suggeriments().forEach((s) => posa('revisions', s.c.nom, `Pot ser la mateixa que ${s.e.nom} (${s.motiu})`, `crm/empresa/${s.c.id}`, 'Revisa la coincidència', { resp: s.c.responsable_id }));
    if (D.taula('Identitat_centre').some((i) => i.estat === 'Esborrany')) posa('revisions', 'Identitat del centre', "Esborrany pendent d'aprovar", 'identitat', "Obre l'esborrany");
    return grups;
  }

  const TITOLS = { comunicacions: 'Comunicacions pendents', respostes: 'Respostes i seguiments', reunions: 'Reunions i tasques', candidatures: 'Ofertes i candidatures', convenis: 'Convenis i acords', revisions: 'Revisions' };
  let vistaDe = '';

  V.formPendent = (p, defectes = {}) => {
    C.formulario({
      titulo: p ? 'Edita el pendent' : 'Nou pendent',
      valores: p || { tipus: 'Tasca', data: U.iso(U.hoy()), responsable_id: CRM.jo(), ...defectes },
      campos: [
        { clave: 'titol', titulo: 'Què cal fer', requerido: true, completo: true },
        { clave: 'tipus', titulo: 'Tipus', tipo: 'select', opciones: Regles.TIPUS_PENDENT, requerido: true },
        { clave: 'responsable_id', titulo: 'Responsable', tipo: 'select', opciones: CRM.responsables(), requerido: true },
        { clave: 'data', titulo: 'Data', tipo: 'date', requerido: true },
        { clave: 'hora', titulo: 'Hora', tipo: 'time' },
        ...(p ? [] : [{ clave: 'empresa_id', titulo: 'Empresa', tipo: 'select', completo: true, opciones: U.ordenar(CRM.empreses(), 'nom').map((e) => ({ valor: e.id, texto: e.nom })) }]),
        { clave: 'participants', titulo: 'Participants', completo: true },
        { clave: 'notes', titulo: 'Notes', tipo: 'textarea' },
      ],
      alGuardar: async (v) => { await D.desarLot([{ taula: 'CRM_Pendents', fila: { ...(p ? { id: p.id } : {}), ...v } }]); C.aviso('Pendent desat'); App.refrescar(); },
      alBorrar: p ? async () => { await D.esborrar('CRM_Pendents', p.id); C.aviso('Pendent eliminat'); App.refrescar(); } : null,
    });
  };

  /** Enllaç per crear la cita al Google Calendar de qui el clica. */
  const urlCalendar = (p, nom) => {
    const d = p.data.replace(/-/g, '');
    const h = /^\d{2}:\d{2}/.test(p.hora) ? p.hora.slice(0, 5) : '';
    const net = (x) => `${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, '0')}${String(x.getDate()).padStart(2, '0')}`;
    const ini = U.fecha(p.data);
    let dates;
    if (h) {
      ini.setHours(+h.slice(0, 2), +h.slice(3)); const fi = new Date(ini.getTime() + 3600000);
      const hm = (x) => `T${String(x.getHours()).padStart(2, '0')}${String(x.getMinutes()).padStart(2, '0')}00`;
      dates = `${net(ini)}${hm(ini)}/${net(fi)}${hm(fi)}`;
    } else { const fi = U.fecha(p.data); fi.setDate(fi.getDate() + 1); dates = `${d}/${net(fi)}`; }
    return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: `${p.titol}${nom ? ` · ${nom}` : ''}`, dates, details: [p.participants, p.notes].filter(Boolean).join('\n') })}`;
  };
  V.botonsPendent = (p, e) => `${p.tipus === 'Reunió' ? `<a class="boton mini secundario" href="${esc(urlCalendar(p, e ? e.nom : ''))}" target="_blank" rel="noopener">Afegeix al Calendar</a>` : ''}
    ${e ? `<button type="button" class="boton mini secundario" data-registra="${esc(p.id)}" data-empresa="${e.id}">Registra què ha passat</button>` : ''}
    ${p._llegat ? '' : `<button type="button" class="boton mini secundario" data-edita-pendent="${p.id}">Edita</button>`}
    <button type="button" class="boton mini" data-fet="${esc(p.id)}">Fet</button>`;
  /** Botons d'un pendent (jornada i fitxa d'empresa). */
  V.clicPendent = (ev) => {
    const f = ev.target.closest('[data-fet]');
    if (f) V.accioBoto(f, async () => { await D.desarLot([CRM.resoldre(f.dataset.fet)]); C.aviso('Pendent resolt'); App.refrescar(); });
    const ed = ev.target.closest('[data-edita-pendent]');
    if (ed) V.formPendent(D.perId('CRM_Pendents', ed.dataset.editaPendent));
    const r = ev.target.closest('[data-registra]');
    if (r) V.formInteraccio(CRM.empresa(r.dataset.empresa), null, r.dataset.registra);
  };

  V.jornada = (el) => {
    const grups = cua();
    const visibles = (l) => U.ordenar(l.filter((x) => !vistaDe || (vistaDe === 'cap' ? !x.resp : x.resp === vistaDe)), (x) => x.data || '9999');
    const tots = Object.values(grups).flatMap(visibles);
    const venc = tots.filter((x) => x.data && !x.rebuda && U.diasDesdeHoy(x.data) < 0).length;
    const avui = tots.filter((x) => x.rebuda || (x.data && U.diasDesdeHoy(x.data) === 0)).length;
    el.innerHTML = `${CRM.avisServidor()}
      <div class="herramientas"><label>Vista de <select id="jresp" aria-label="Responsable"><option value="">Tot l'equip d'Empresa</option>${CRM.responsables().map((o) => `<option value="${esc(o.valor)}" ${o.valor === vistaDe ? 'selected' : ''}>${esc(o.texto)}</option>`).join('')}<option value="cap" ${vistaDe === 'cap' ? 'selected' : ''}>Sense responsable</option></select></label></div>
      <div class="kpis">
        ${C.kpi('Pendents', tots.length, `vençuts o dels propers ${HORITZO} dies`)}
        ${C.kpi('Vençuts', venc, venc ? '<span class="alerta-text">comença per aquí</span>' : 'cap')}
        ${C.kpi('Per avui', avui, 'cites i respostes per atendre')}
      </div>
      ${Object.keys(TITOLS).map((g) => {
        const l = visibles(grups[g]);
        if (!l.length) return '';
        const fila = (x) => `<li class="pendent"><div><strong>${esc(x.titol)}</strong> ${x.data ? V.chipData(x.data) : ''}<br><small class="tenue">${esc([x.detall, x.resp ? D.nomTutor(x.resp) : 'sense responsable'].filter(Boolean).join(' · '))}</small></div>
          <div class="acciones">${x.pendent ? V.botonsPendent(x.pendent, x.empresa) : ''}${x.ruta === 'jornada' ? '' : `<a href="#/${esc(x.ruta)}">${esc(x.enllac)}</a>`}</div></li>`;
        return C.tarjeta(`${TITOLS[g]} (${l.length})`, `<ul class="pendents">${l.slice(0, 8).map(fila).join('')}</ul>${l.length > 8 ? `<details><summary>Mostra'n ${l.length - 8} més</summary><ul class="pendents">${l.slice(8).map(fila).join('')}</ul></details>` : ''}`);
      }).join('') || C.tarjeta('Tot al dia', '<p class="tenue">No hi ha res pendent en aquesta vista.</p>')}`;
    el.querySelector('#jresp').onchange = (ev) => { vistaDe = ev.target.value; App.refrescar(); };
    el.addEventListener('click', V.clicPendent);
  };
  V.jornada.acciones = () => [{ texto: '+ Nou pendent', accion: () => V.formPendent() }];

  // ======================= IDENTITAT DEL CENTRE =======================
  const PREGUNTES = [
    ['proposit', "Qui som i quin és el propòsit de l'ITB?", "Som l'equip d'Empresa de l'ITB i coordinem estades formatives amb empreses col·laboradores."],
    ['perfils', 'Quins cicles i perfils oferim i què aporten a cada empresa?', 'Sistemes, desenvolupament i animació 3D. El perfil concret es confirma amb la tutoria.'],
    ['modalitats', 'Quines modalitats i compromisos podem explicar?', 'Podem fer una reunió breu per acordar el perfil, les dates i les tasques abans de confirmar la plaça.'],
    ['to', 'Amb quin to escrivim?', 'Proper i professional, en català, amb frases curtes i tractament de vós.'],
    ['signatura', 'Com signem els correus?', "Equip d'Empresa\nInstitut Tecnològic de Barcelona"],
    ['limits', "Què no podem dir ni prometre?", "No confirmem places, dates ni alumnat concret fins que ho valida la tutoria. No enviem dades personals de l'alumnat."],
    ['fonts', "D'on surt aquesta informació? (opcional)", 'Web del centre i documentació interna de pràctiques.'],
  ];
  const mostra = (i) => C.ficha(PREGUNTES.map(([k, t]) => [t, i[k] ? `<span class="text-llarg">${esc(i[k])}</span>` : '']));

  V.identitat = (el) => {
    const vigent = CRM.identitat();
    const esborrany = D.taula('Identitat_centre').find((i) => i.estat === 'Esborrany');
    const anteriors = U.ordenar(D.taula('Identitat_centre').filter((i) => i.estat === 'Aprovada' && i !== vigent), (i) => Number(i.versio), -1);
    const edita = esborrany || !vigent;
    const v = esborrany || {};
    el.innerHTML = `${CRM.avisServidor()}
      <p class="tenue">Context institucional dels correus a empreses. Les plantilles fan servir la versió aprovada i cada correu guarda amb quina versió s'ha escrit.</p>
      ${vigent ? C.tarjeta(`Versió vigent · v${vigent.versio}`, `<p class="tenue">Aprovada per ${esc(vigent.aprovat_per)} el ${esc(U.fmtFecha(vigent.aprovat_data))}</p>${mostra(vigent)}`, esborrany ? '' : '<button type="button" class="boton mini" id="b-nova">Prepara una versió nova</button>') : ''}
      ${edita ? C.tarjeta(esborrany ? 'Esborrany' : 'Qüestionari del centre', `
        <p class="tenue">${esborrany ? `Desat el ${esc(U.fmtFecha(esborrany.data_actualitzacio))}. No es fa servir fins que s'aprova.` : "Omple'l amb l'equip d'Empresa."}</p>
        <form id="f-identitat" class="form-identitat">
          <button type="button" class="boton mini secundario" id="b-exemple">Carrega l'exemple a les respostes buides</button>
          ${PREGUNTES.map(([k, t, ex]) => `<label class="campo"><span>${esc(t)}</span><textarea name="${k}" rows="3">${esc(v[k] || '')}</textarea><small class="text-llarg">Exemple: ${esc(ex)}</small></label>`).join('')}
          <div class="acciones"><button type="submit" class="boton secundario">Desa l'esborrany</button><button type="button" class="boton" id="b-aprova">Desa i aprova</button>
          ${esborrany ? '<button type="button" class="boton peligro" id="b-descarta">Descarta l\'esborrany</button>' : ''}</div>
        </form>`) : ''}
      ${anteriors.length ? C.tarjeta('Versions anteriors', anteriors.map((i) => `<details><summary>v${esc(i.versio)} · ${esc(i.aprovat_per)} · ${esc(U.fmtFecha(i.aprovat_data))}</summary>${mostra(i)}</details>`).join('')) : ''}`;

    const nova = el.querySelector('#b-nova');
    if (nova) {
      nova.onclick = () => V.accioBoto(nova, async () => {
        const fila = {}; PREGUNTES.forEach(([k]) => { fila[k] = vigent[k]; });
        await D.desarLot([{ taula: 'Identitat_centre', fila }]); C.aviso('Esborrany creat a partir de la versió vigent'); App.refrescar();
      });
    }
    const f = el.querySelector('#f-identitat');
    if (!f) return;
    const desa = (boto, aprova) => V.accioBoto(boto, async () => {
      const fila = { ...(esborrany ? { id: esborrany.id } : {}), ...Object.fromEntries(new FormData(f)), ...(aprova ? { estat: 'Aprovada' } : {}) };
      await D.desarLot([{ taula: 'Identitat_centre', fila }]);
      C.aviso(aprova ? 'Versió aprovada: les plantilles ja la fan servir' : 'Esborrany desat'); App.refrescar();
    });
    f.onsubmit = (ev) => { ev.preventDefault(); desa(f.querySelector('[type=submit]')); };
    f.querySelector('#b-aprova').onclick = (ev) => { if (confirm('Aprovar aquesta versió? Un cop aprovada no es pot modificar, només substituir per una de nova.')) desa(ev.target, true); };
    f.querySelector('#b-exemple').onclick = () => { PREGUNTES.forEach(([k, , ex]) => { if (!f.elements[k].value.trim()) f.elements[k].value = ex; }); };
    const desc = f.querySelector('#b-descarta');
    if (desc) desc.onclick = () => { if (confirm("Descartar l'esborrany?")) V.accioBoto(desc, async () => { await D.esborrar('Identitat_centre', esborrany.id); C.aviso('Esborrany descartat'); App.refrescar(); }); };
  };
})();
