/* Panell de coordinació, usuaris, origen de dades i vistes del perfil empresa. */
window.Vistes = window.Vistes || {};

(() => {
  const { esc } = U;
  const V = window.Vistes;
  const rol = () => (D.usuari || {}).rol;

  // Gràfic de barres apilades (HTML) amb llegenda, indicadors en passar el ratolí i taula alternativa
  // Colors categòrics en l'ordre validat (vegeu --serie-1…5 a css/estils.css), en el mateix ordre que la pila
  const SERIES = [
    { estat: 'Sense empresa', color: 'var(--serie-1)' },
    { estat: 'En procés de selecció', color: 'var(--serie-2)' },
    { estat: "Pendent d'inici", color: 'var(--serie-3)' },
    { estat: 'En pràctiques', color: 'var(--serie-4)' },
    { estat: 'Finalitzades', color: 'var(--serie-5)' },
  ];
  function graficCicles(alumnes) {
    const cicles = D.cicles();
    const dades = cicles.map((c) => {
      const del = alumnes.filter((a) => a.cicle === c);
      const g = U.agrupar(del, (a) => D.estatAlumne(a.id));
      return { cicle: c, total: del.length, n: SERIES.map((s) => (g[s.estat] || []).length) };
    });
    const max = Math.max(1, ...dades.map((d) => d.total));
    return `
      <ul class="llegenda">${SERIES.map((s) => `<li><span class="mostra" style="background:${s.color}"></span>${esc(s.estat)}</li>`).join('')}</ul>
      <div class="grafic-barres" role="img" aria-label="Alumnat per cicle i estat">
        ${dades.map((d) => `<div class="fila-barra">
          <span class="etiqueta"><a href="#/alumnat" data-cicle-graf="${esc(d.cicle)}">${esc(d.cicle)}</a></span>
          <div class="barra-graf" style="width:${(d.total / max) * 100}%">${d.n.map((n, i) => (n ? `<span style="flex:${n};background:${SERIES[i].color}" data-tip="${esc(`${d.cicle} · ${SERIES[i].estat}: ${n} de ${d.total}`)}"></span>` : '')).join('')}</div>
          <span class="valor">${d.total}</span>
        </div>`).join('')}
      </div>
      <details class="taula-alt"><summary>Mostra com a taula</summary>
        <table class="tabla"><thead><tr><th>Cicle</th>${SERIES.map((s) => `<th class="num">${esc(s.estat)}</th>`).join('')}<th class="num">Total</th></tr></thead>
        <tbody>${dades.map((d) => `<tr><td>${esc(d.cicle)}</td>${d.n.map((n) => `<td class="num">${n}</td>`).join('')}<td class="num">${d.total}</td></tr>`).join('')}</tbody></table>
      </details>`;
  }

  // ---------- Panell (admin) ----------
  V.panell = (el) => {
    const alumnes = D.taula('Alumnes');
    const ps = D.taula('Practiques');
    const enCurs = ps.filter((p) => p.estat === 'En curs');
    const senseEmpresa = alumnes.filter((a) => ['Sense empresa', 'En procés de selecció'].includes(D.estatAlumne(a.id)));
    const cands = D.taula('Candidatures');
    const pendentsValidar = D.taula('Usuaris').filter((u) => u.estat === 'Pendent');
    const empreses = D.taula('Empreses');
    const convenisCaducant = empreses.filter((e) => e.conveni_estat === 'Signat' && e.conveni_vigencia && U.diasDesdeHoy(e.conveni_vigencia) <= 60);
    const ofertesPerValidar = D.taula('Ofertes').filter((o) => o.estat === 'Pendent de validar');
    const acceptadesSensePractica = cands.filter((c) => c.estat === 'Seleccionat/da' && !ps.some((p) => p.alumne_id === c.alumne_id && p.empresa_id === (D.perId('Ofertes', c.oferta_id) || {}).empresa_id));
    const senseSeg = enCurs.filter((p) => { const s = D.darrerSeguiment(p.id); return !s || U.diasDesdeHoy(s.data) < -30; });
    const vencuts = empreses.filter((e) => e.proper_contacte && U.diasDesdeHoy(e.proper_contacte) < 0 && CRM.fase(e) !== 'Tancada sense acord');
    const entrevistes = U.ordenar(cands.filter((c) => c.entrevista_data && U.diasDesdeHoy(c.entrevista_data) >= 0 && ['Entrevista', 'Finalista'].includes(c.estat)), 'entrevista_data').slice(0, 6);
    const finals = U.ordenar(enCurs.filter((p) => U.diasDesdeHoy(p.data_fi) <= 21), 'data_fi');

    const alerta = (n, text, ruta) => (n ? `<li><a href="#/${ruta}"><strong>${n}</strong> ${esc(text)}</a></li>` : '');
    const alertes = [
      alerta(pendentsValidar.length, "compte(s) d'empresa o d'alumnat pendent(s) de validar l'alta", 'usuaris'),
      alerta(D.taula('Usuaris').filter((u) => u.rol === 'alumne' && u.estat !== 'Bloquejat' && !D.perId('Alumnes', u.ref_id) && !D.taula('Alumnes').some((a) => a.email === String(u.email).toLowerCase())).length,
        "alta(es) d'alumnat que no surten a cap pestanya de cicle (afegiu-los al full del cicle; el formulari ja és a form_alumnat)", 'usuaris'),
      alerta(D.taula('Practiques').filter((p) => (D.perId('Alumnes', p.alumne_id) || {}).formulari_complet !== 'Sí').length, "acord(s) d'alumnat que no s'ha donat d'alta a la plataforma (sense form_alumnat)", 'practiques'),
      alerta(ofertesPerValidar.length, 'oferta(es) pendent(s) de validar', 'ofertes'),
      alerta(acceptadesSensePractica.length, 'candidatura(es) seleccionada(es) sense acord creat (obre l\'oferta)', 'ofertes'),
      alerta(senseSeg.length, 'pràctica(es) sense seguiment fa més de 30 dies', 'seguiment'),
      alerta(convenisCaducant.length, 'conveni(s) caducat(s) o a punt de caducar', 'crm/empreses'),
      alerta(vencuts.length, "contacte(s) amb empreses vençut(s)", 'crm/prospeccio'),
    ].join('');

    el.innerHTML = `
      <div class="kpis">
        ${C.kpi('Alumnat', alumnes.length, `${D.cicles().length} cicles`, 'alumnat')}
        ${C.kpi('En pràctiques', enCurs.length, `${U.pct(enCurs.length, alumnes.length)}% de l'alumnat`, 'practiques')}
        ${C.kpi('Encara sense empresa', senseEmpresa.length, `${senseEmpresa.filter((a) => D.estatAlumne(a.id) === 'En procés de selecció').length} en procés de selecció`, 'alumnat')}
        ${C.kpi('Ofertes publicades', D.taula('Ofertes').filter((o) => o.estat === 'Publicada').length, `${cands.filter((c) => !Regles.ESTATS_CANDIDATURA_TANCATS.includes(c.estat)).length} candidatures actives`, 'ofertes')}
        ${C.kpi('Empreses col·laboradores', empreses.filter((e) => CRM.fase(e) === 'Formalitzada').length, `${CRM.empreses().filter((e) => !['Formalitzada', 'Tancada sense acord'].includes(CRM.fase(e))).length} en prospecció`, 'crm/empreses')}
      </div>
      <div class="rejilla-2">
        ${C.tarjeta('Alumnat per cicle i estat', graficCicles(alumnes))}
        ${C.tarjeta('Pendent de fer', alertes ? `<ul class="alertes">${alertes}</ul>` : '<p class="tenue">Tot al dia. 🎉</p>')}
      </div>
      <div class="rejilla-2">
        ${C.tarjeta('Properes entrevistes', entrevistes.length ? `<ul class="lista">${entrevistes.map((c) => { const o = D.perId('Ofertes', c.oferta_id) || {}; return `<li><strong>${esc(U.fmtDataHora(c.entrevista_data))}</strong> · ${esc(D.nomAlumneId(c.alumne_id))} <small class="tenue">${esc(D.nomEmpresa(o.empresa_id))} · ${esc(c.entrevista_lloc)}</small></li>`; }).join('')}</ul>` : '<p class="tenue">No hi ha entrevistes programades.</p>')}
        ${C.tarjeta('Pràctiques que acaben aviat (3 setmanes)', finals.length ? `<ul class="lista">${finals.map((p) => `<li><a href="#/alumne/${p.alumne_id}">${esc(D.nomAlumneId(p.alumne_id))}</a> <small class="tenue">${esc(D.nomEmpresa(p.empresa_id))} · ${esc(U.fmtFecha(p.data_fi))}</small> ${C.progreso(U.num(p.hores_fetes), U.num(p.hores_totals), D.horesPrevistes(p))}</li>`).join('')}</ul>` : '<p class="tenue">Cap pràctica acaba en les properes tres setmanes.</p>')}
      </div>`;
  };

  // ---------- Usuaris (admin) ----------
  const NOMS_ROL = { admin: 'Admin', alumne: 'Alumne/a', empresa: 'Empresa', tutor_centre: "Tutor/a de l'institut", tutor_empresa: "Tutor/a d'empresa (ja no té accés)" };
  V.NOMS_ROL = NOMS_ROL;
  const refNom = (u) => (u.rol === 'empresa' ? D.nomEmpresa(u.ref_id) : u.rol === 'alumne' ? D.nomAlumneId(u.ref_id) : u.rol === 'tutor_empresa' || u.rol === 'tutor_centre' ? D.nomTutor(u.ref_id) : '—');

  function formUsuari(u) {
    const nou = !u;
    C.formulario({
      titulo: nou ? 'Nou usuari' : `Edita ${u.email}`,
      intro: "Aquí es donen d'alta els comptes que entren amb usuari i contrasenya (i els administradors i empreses). L'alumnat i els tutors d'empresa també poden entrar amb Google sense ser aquí: es reconeixen pel correu de la seva fitxa.",
      valores: u || { rol: 'admin', estat: 'Actiu', data_alta: U.iso(U.hoy()) },
      campos: [
        { clave: 'email', titulo: 'Correu (usuari per entrar)', tipo: 'email', requerido: true, completo: true },
        { clave: 'nom', titulo: 'Nom visible' },
        { clave: 'rol', titulo: 'Perfil', tipo: 'select', requerido: true, opciones: Regles.ROLS.map((r) => ({ valor: r, texto: NOMS_ROL[r] })) },
        { clave: 'ref_id', titulo: 'Vinculat a', tipo: 'select', opciones: [
          ...D.taula('Empreses').map((e) => ({ valor: e.id, texto: `Empresa · ${e.nom}` })),
          ...D.taula('Alumnes').map((a) => ({ valor: a.id, texto: `Alumne/a · ${D.nomAlumne(a)}` })),
          ...D.taula('Tutors').filter((t) => t.tipus === 'Empresa').map((t) => ({ valor: t.id, texto: `Tutor/a · ${t.nom} (${D.nomEmpresa(t.empresa_id)})` })),
        ], ayuda: "Per a empreses, alumnes i tutors: la fitxa que podran veure. Per a admin, deixa-ho buit." },
        { clave: 'estat', titulo: 'Estat', tipo: 'select', opciones: ['Actiu', 'Pendent', 'Bloquejat'], requerido: true },
        { clave: 'data_alta', titulo: "Data d'alta", tipo: 'date' },
        { clave: '_contrasenya', titulo: nou || u.te_contrasenya !== 'Sí' ? 'Contrasenya' : 'Contrasenya nova', tipo: 'password', completo: true,
          ayuda: nou || u.te_contrasenya !== 'Sí'
            ? `Per entrar amb usuari i contrasenya (mínim ${Regles.LONGITUD_MIN_CONTRASENYA} caràcters). Si la deixes buida, només podrà entrar amb Google.`
            : 'Ja en té una. Deixa-ho buit per mantenir-la o escriu-ne una de nova per canviar-la.' },
      ],
      alGuardar: async (v) => {
        const { _contrasenya, ...camps } = v;
        if (camps.rol !== 'admin' && !camps.ref_id) throw new Error('Indica a quina fitxa està vinculat');
        if (_contrasenya && _contrasenya.length < Regles.LONGITUD_MIN_CONTRASENYA) throw new Error(`La contrasenya ha de tenir com a mínim ${Regles.LONGITUD_MIN_CONTRASENYA} caràcters`);
        const desat = await D.desar('Usuaris', { ...(u || {}), ...camps });
        if (_contrasenya) await D.canviarContrasenya(desat.id, _contrasenya);
        C.aviso(_contrasenya ? 'Usuari i contrasenya desats' : 'Usuari desat'); App.refrescar();
      },
      alBorrar: nou ? null : async () => {
        if (u.email === D.usuari.email) throw new Error('No et pots eliminar a tu mateix/a');
        await D.esborrar('Usuaris', u.id); C.aviso('Usuari eliminat'); App.refrescar();
      },
    });
  }

  V.usuaris = (el) => {
    const us = D.taula('Usuaris');
    const pendents = us.filter((u) => u.estat === 'Pendent');
    el.innerHTML = `
      ${pendents.length ? C.tarjeta(`Altes d'empresa pendents de validar (${pendents.length})`, `<ul class="lista">${pendents.map((u) => `<li><strong>${esc(u.nom || u.email)}</strong> <small class="tenue">${esc(u.email)} · sol·licitada el ${esc(U.fmtFecha(u.data_alta))}</small>
        ${u.ref_id ? `<a href="#/crm/empresa/${u.ref_id}" class="boton mini secundario">Fitxa</a>` : ''}
        <button type="button" class="boton mini" data-valida="${u.id}">Valida</button>
        <button type="button" class="boton mini peligro" data-bloqueja="${u.id}">Rebutja</button></li>`).join('')}</ul>`) : ''}
      <div id="t-usuaris"></div>
      <p class="tenue">Comptes reconeguts automàticament: ${D.taula('Alumnes').length} alumnes i ${D.taula('Tutors').filter((t) => t.tipus === 'Empresa').length} tutors d'empresa (pel correu de la seva fitxa).</p>`;
    el.querySelectorAll('[data-valida]').forEach((b) => {
      b.onclick = async () => {
        const u = D.perId('Usuaris', b.dataset.valida);
        await D.desar('Usuaris', { id: u.id, estat: 'Actiu' });
        const e = D.perId('Empreses', u.ref_id);
        if (e && ['Identificada', 'Contactada'].includes(e.etapa_crm)) await D.desar('Empreses', { id: e.id, etapa_crm: 'Interessada' });
        C.aviso(`${u.nom || u.email} validada: ja pot publicar ofertes i gestionar candidatures`); App.refrescar();
      };
    });
    el.querySelectorAll('[data-bloqueja]').forEach((b) => {
      b.onclick = async () => {
        if (!confirm("Rebutjar aquesta alta? L'empresa no podrà entrar al portal.")) return;
        await D.desar('Usuaris', { id: b.dataset.bloqueja, estat: 'Bloquejat' }); C.aviso('Alta rebutjada'); App.refrescar();
      };
    });
    C.tabla(el.querySelector('#t-usuaris'), {
      id: 'usuaris', filas: us, exportar: 'usuaris', ordenInicial: { clave: 'rol', dir: 1 },
      buscar: (u) => `${u.email} ${u.nom} ${refNom(u)}`,
      filtros: [{ titulo: 'Perfil', clave: 'rol', opciones: Regles.ROLS.map((r) => ({ valor: r, texto: NOMS_ROL[r] })) }, { titulo: 'Estat', clave: 'estat', opciones: ['Actiu', 'Pendent', 'Bloquejat'] }],
      alClicar: (u) => formUsuari(u),
      columnas: [
        { clave: 'email', titulo: 'Correu' },
        { clave: 'nom', titulo: 'Nom' },
        { clave: 'rol', titulo: 'Perfil', texto: (u) => NOMS_ROL[u.rol] || u.rol },
        { clave: 'ref', titulo: 'Vinculat a', texto: refNom },
        { clave: 'estat', titulo: 'Estat', html: (u) => C.chip(u.estat) },
        { clave: 'te_contrasenya', titulo: 'Contrasenya', texto: (u) => (u.te_contrasenya === 'Sí' ? 'Sí' : 'No') },
        { clave: 'data_alta', titulo: 'Alta', html: (u) => esc(U.fmtFecha(u.data_alta)), texto: (u) => u.data_alta },
      ],
    });
  };
  V.usuaris.acciones = () => [{ texto: '+ Nou usuari', accion: () => formUsuari() }];

  // ---------- Origen de dades (admin) ----------
  V.dades = (el) => {
    const demo = D.mode === 'demo';
    el.innerHTML = `
      ${C.tarjeta("D'on surten les dades", `
        <p>Origen actual: <strong>${esc(D.origen)}</strong></p>
        ${demo ? `<p>El portal funciona en <strong>mode demostració</strong>: llegeix l'xlsx de mostra i els canvis es desen només en aquest navegador.
          Quan es connecti el Full de càlcul de Google (vegeu el README), les dades seran les del full i es compartiran entre tots els usuaris.</p>`
          : '<p>Connectat al Full de càlcul de Google. Pots editar-lo directament a Drive: el portal llegeix els canvis cada vegada que es recarrega.</p>'}
        <div class="acciones">
          <button type="button" class="boton" id="b-exporta">Descarrega les dades (xlsx)</button>
          ${demo ? `<label class="boton secundario">Carrega un altre xlsx<input type="file" id="f-xlsx" accept=".xlsx,.xls,.ods" hidden></label>
          <button type="button" class="boton secundario peligro" id="b-restableix">Torna a les dades de mostra</button>` : ''}
        </div>`)}
      ${C.tarjeta('Pestanyes del full de coordinació', `<p class="tenue">Les pestanyes de l'institut es llegeixen pel nom de la columna (es poden reordenar). El portal hi escriu respectant el format i només afegeix la columna «ID portal» (i «Correu» a Tutors).</p>
        <table class="tabla"><thead><tr><th>Pestanya</th><th>Què hi ha</th><th class="num">Registres</th></tr></thead><tbody>
        ${[
          ['import_empresa', "Empreses (formulari d'empreses). Només lectura.", D.taula('Empreses').filter((e) => e._origen === 'institut').length],
          ['form_alumnat', "Formulari obligatori de l'alumnat. Només lectura.", D.taula('Alumnes').filter((a) => a.form_data).length],
          ['Tutors', "Tutors de pràctiques de l'institut", D.tutorsCentre().length],
          ...Llibre.CICLES.map((c) => [Llibre.FULLS_CICLE[c.codi], `Alumnat de ${c.codi}: pràctica i seguiment mensual`, D.taula('Alumnes').filter((a) => a.cicle === c.codi).length]),
          ['Ofertes, Candidatures, Usuaris, Interaccions, Seguiments', 'Pestanyes pròpies del portal', ''],
          ['CRM_Empreses, CRM_Fases, CRM_Pendents, CRM_Comunicacions, Identitat_centre', 'Pestanyes pròpies del portal: fases, pendents, comunicacions i identitat. Es creen soles', ''],
          ['Portal_Empreses, Portal_Alumnes, Portal_Practiques, Portal_Tutors', "Camps del portal sense columna a l'Excel (CRM, hores, CV…)", ''],
        ].map(([f, q, n]) => `<tr><td><strong>${esc(f)}</strong></td><td>${esc(q)}</td><td class="num">${n}</td></tr>`).join('')}</tbody></table>`)}`;
    el.querySelector('#b-exporta').onclick = () => D.exportarXlsx();
    if (demo) {
      el.querySelector('#f-xlsx').onchange = async (ev) => {
        const f = ev.target.files[0]; if (!f) return;
        try { await D.importarXlsx(f); C.aviso(`Dades carregades de ${f.name}`); App.refrescar(); } catch (err) { C.aviso(err.message, 'error'); }
      };
      el.querySelector('#b-restableix').onclick = async () => {
        if (!confirm('Es perdran els canvis fets en aquest navegador. Continuar?')) return;
        await D.restablirDemo(); C.aviso('Dades de mostra restablertes'); App.refrescar();
      };
    }
  };

  // ======================= PERFIL EMPRESA =======================
  V.empresaInici = (el) => {
    const e = D.taula('Empreses')[0] || {};
    const ofertes = D.taula('Ofertes');
    const cands = D.taula('Candidatures');
    const noves = cands.filter((c) => c.estat === 'Presentada');
    const entrevistes = U.ordenar(cands.filter((c) => c.entrevista_data && U.diasDesdeHoy(c.entrevista_data) >= 0 && ['Entrevista', 'Finalista'].includes(c.estat)), 'entrevista_data');
    const ps = D.taula('Practiques').filter((p) => ['En curs', "Pendent d'inici"].includes(p.estat));
    el.innerHTML = `
      <p class="intro">Benvinguts/des, <strong>${esc(e.nom || '')}</strong>.</p>
      <div class="kpis">
        ${C.kpi('Ofertes publicades', ofertes.filter((o) => o.estat === 'Publicada').length, `${ofertes.length} en total`, 'ofertes')}
        ${C.kpi('Candidatures noves', noves.length, 'pendents de revisar', 'candidatures')}
        ${C.kpi('Entrevistes programades', entrevistes.length, entrevistes[0] ? `la propera: ${esc(U.fmtDataHora(entrevistes[0].entrevista_data))}` : '')}
        ${C.kpi('Alumnat en pràctiques', ps.length, '', 'alumnat-empresa')}
      </div>
      <div class="rejilla-2">
        ${C.tarjeta('Candidatures noves', noves.length ? `<ul class="lista">${noves.map((c) => { const o = D.perId('Ofertes', c.oferta_id) || {}; return `<li><strong>${esc(D.nomAlumneId(c.alumne_id))}</strong> <small class="tenue">${esc((D.perId('Alumnes', c.alumne_id) || {}).cicle || '')} · ${esc(o.titol || '')} · ${esc(U.fmtFecha(c.data))}</small> <a href="#/oferta/${c.oferta_id}">Revisa</a></li>`; }).join('')}</ul>` : '<p class="tenue">No hi ha candidatures noves.</p>')}
        ${C.tarjeta('Properes entrevistes', entrevistes.length ? `<ul class="lista">${entrevistes.map((c) => `<li><strong>${esc(U.fmtDataHora(c.entrevista_data))}</strong> · ${esc(D.nomAlumneId(c.alumne_id))} <small class="tenue">${esc(c.entrevista_lloc)}</small></li>`).join('')}</ul>` : '<p class="tenue">No hi ha entrevistes programades.</p>')}
      </div>`;
  };

  V.empresaAlumnat = (el) => {
    const ps = D.taula('Practiques');
    el.innerHTML = '<div id="t-al"></div>';
    C.tabla(el.querySelector('#t-al'), {
      id: 'empresa-alumnat', filas: ps, exportar: 'alumnat-practiques', ordenInicial: { clave: 'data_inici', dir: -1 },
      filtros: [{ titulo: 'Estat', clave: 'estat', opciones: ["Pendent d'inici", 'En curs', 'Finalitzada', 'Cancel·lada'] }],
      buscar: (p) => `${D.nomAlumneId(p.alumne_id)} ${D.nomTutor(p.tutor_empresa_id)}`,
      vacio: 'Encara no hi ha alumnat en pràctiques a la vostra empresa.',
      columnas: [
        { clave: 'alumne', titulo: 'Alumne/a', html: (p) => { const a = D.perId('Alumnes', p.alumne_id) || {}; return `<strong>${esc(D.nomAlumne(a))}</strong><br><small class="tenue">${esc(a.cicle || '')} · <a href="mailto:${esc(a.email)}">${esc(a.email)}</a></small>`; }, texto: (p) => D.nomAlumneId(p.alumne_id) },
        { clave: 'estat', titulo: 'Estat', html: (p) => C.chip(p.estat) },
        { clave: 'data_inici', titulo: 'Inici', html: (p) => esc(U.fmtFecha(p.data_inici)), texto: (p) => p.data_inici },
        { clave: 'data_fi', titulo: 'Fi', html: (p) => esc(U.fmtFecha(p.data_fi)), texto: (p) => p.data_fi },
        { clave: 'hores', titulo: 'Hores', html: (p) => C.progreso(U.num(p.hores_fetes), U.num(p.hores_totals)), texto: (p) => `${p.hores_fetes}/${p.hores_totals}` },
        { clave: 'tutor_empresa_id', titulo: "Tutor/a d'empresa", texto: (p) => D.nomTutor(p.tutor_empresa_id) },
        { clave: 'tutor_centre_id', titulo: 'Tutor/a del centre', texto: (p) => D.nomTutor(p.tutor_centre_id) },
        { clave: 'calendari', titulo: 'Calendari', orden: false, html: (p) => `${V.chipCalendari(p.id)}<br><a href="#/calendari/${p.id}">Obre el calendari</a>`, texto: (p) => (V.calendariDe(p.id) || {}).estat || '' },
        { clave: 'docs', titulo: 'Documentació', orden: false, html: (p) => V.resumDocumentacio(p), exportar: false },
      ],
    });
  };

  V.empresaDades = (el) => {
    const e = D.taula('Empreses')[0];
    if (!e) { el.innerHTML = '<p>No s\'han trobat les dades de l\'empresa.</p>'; return; }
    const tutors = D.taula('Tutors').filter((t) => t.empresa_id === e.id);
    const pendent = D.usuari.pendent;
    const mail = (m) => (m ? `<a href="mailto:${esc(m)}">${esc(m)}</a>` : '');
    el.innerHTML = `
      ${pendent ? `<div class="nota nota-aviso"><strong>Accés pendent de validació.</strong> Coordinació revisarà la vostra sol·licitud i us avisarà.</div>` : ''}
      <p class="tenue">Aquestes són les dades de la vostra empresa (pestanya import_empresa del centre). Les podeu modificar aquí mateix; el CIF/NIF només el pot canviar coordinació.</p>
      <p class="acciones"><button type="button" class="boton" id="b-dades">Edita les dades</button>${pendent ? '' : ' <button type="button" class="boton secundario" id="b-tutor">+ Afegeix tutor/a</button>'}</p>
      <div class="rejilla-2">
        ${C.tarjeta("Dades de l'empresa", C.ficha([
          ['Nom', esc(e.nom)], ['CIF/NIF', esc(e.cif)], ['Tipus', esc(e.tipus)],
          ['Adreça', esc([e.adreca, e.codi_postal, e.poblacio].filter(Boolean).join(', '))], ['Telèfon', esc(e.telefon)], ['Codi CCAE', esc(e.ccae)],
          ['Persona de contacte', esc(e.contacte) + (e.email ? `<br>${mail(e.email)}` : '')],
          ['Responsable', esc([e.resp_nom, e.resp_carrec].filter(Boolean).join(' · ')) + (e.resp_email ? `<br>${mail(e.resp_email)}` : '')],
          ['Tutor/a', esc([e.tutor_nom, e.tutor_carrec].filter(Boolean).join(' · ')) + (e.tutor_email ? `<br>${mail(e.tutor_email)}` : '')],
          ['Observacions', esc(e.observacions)],
        ]))}
        ${pendent ? '' : C.tarjeta("Tutors d'empresa", `${tutors.length ? `<ul class="lista">${tutors.map((t) => `<li><strong>${esc(t.nom)}</strong> <small class="tenue">${esc([t.email, t.telefon].filter(Boolean).join(' · '))}</small> <button type="button" class="enlace-boton" data-tutor="${esc(t.id)}">Edita</button></li>`).join('')}</ul>` : '<p class="tenue">No hi ha tutors registrats.</p>'}`)}
      </div>`;
    el.querySelector('#b-dades').onclick = () => V.formDadesEmpresa(e);
    const bt = el.querySelector('#b-tutor');
    if (bt) bt.onclick = () => V.formTutorImport(e);
    el.querySelectorAll('[data-tutor]').forEach((b) => { b.onclick = () => V.formTutorImport(e, D.perId('Tutors', b.dataset.tutor)); });
  };
})();
