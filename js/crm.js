/*
 * CRM: consultes derivades sobre la relació amb les empreses (només admin).
 *
 * Una «empresa del CRM» és una empresa d'import_empresa o una candidata, que només viu a la pestanya
 * CRM_Empreses fins que omple el formulari i es vincula a la seva fila d'import_empresa. L'activitat
 * (fases, pendents, comunicacions i contactes) d'una candidata vinculada surt a la fitxa de l'empresa.
 */
const CRM = (() => {
  const { esc } = U;
  const PERFIL_CICLE = { SMX: 'Sistemes', ASIX: 'Sistemes', DAM: 'Desenvolupament', DAW: 'Desenvolupament', DAMV: 'A3D i DAMv', A3D: 'A3D i DAMv' };
  const PERFIL_SECTOR = { 'Sistemes i xarxes': 'Sistemes', 'Ciberseguretat': 'Sistemes', 'Suport tècnic': 'Sistemes', 'Desenvolupament de programari': 'Desenvolupament',
    'Agència digital': 'Desenvolupament', 'Comerç electrònic': 'Desenvolupament', 'Videojocs': 'A3D i DAMv', 'Animació 3D': 'A3D i DAMv' };
  const SENSE_PERFIL = 'Per definir';
  const TANCADES = ['Formalitzada', 'Tancada sense acord'];
  const tot = () => ({ Empreses: D.taula('Empreses'), CRM_Empreses: D.taula('CRM_Empreses'), CRM_Fases: D.taula('CRM_Fases'), Identitat_centre: D.taula('Identitat_centre') });
  const llista = (txt) => String(txt || '').split(';').map((x) => x.trim()).filter(Boolean);

  const comCandidata = (f) => ({ ...f, sector: f.activitat, _candidata: true, _origen: 'candidata' });
  const candidates = () => D.taula('CRM_Empreses').filter((f) => !f.empresa_id).map(comCandidata);
  const empreses = () => [...D.taula('Empreses'), ...candidates()];
  /** Empresa o candidata per id. Si la candidata ja està vinculada, retorna l'empresa real. */
  function empresa(id) {
    const e = D.perId('Empreses', id);
    if (e) return e;
    const f = D.perId('CRM_Empreses', id);
    if (!f) return null;
    return f.empresa_id ? D.perId('Empreses', f.empresa_id) : comCandidata(f);
  }
  const nom = (id) => (empresa(id) || {}).nom || '—';
  const vinculades = (id) => D.taula('CRM_Empreses').filter((f) => f.empresa_id === id);
  const de = (taula, id) => { const ids = Regles.idsEmpresa(tot(), id); return D.taula(taula).filter((x) => ids.includes(x.empresa_id)); };

  const fase = (e) => Regles.faseActual(tot(), e.id);
  const fases = (id) => Regles.historialFases(tot(), id);

  const cicles = (id) => [...new Set([
    ...D.practiquesEmpresa(id).map((p) => (D.perId('Alumnes', p.alumne_id) || {}).cicle),
    ...D.taula('Ofertes').filter((o) => o.empresa_id === id).flatMap((o) => Regles.ciclesOferta(o)),
  ].filter(Boolean))];
  /** Perfils triats a mà o, si no n'hi ha, deduïts dels cicles i del sector. */
  function perfils(e) {
    const triats = e._candidata ? llista(e.perfil) : vinculades(e.id).flatMap((f) => llista(f.perfil));
    const dels = triats.length ? triats : cicles(e.id).map((c) => PERFIL_CICLE[c]).filter(Boolean);
    const r = [...new Set(dels.length ? dels : [PERFIL_SECTOR[e.sector]].filter(Boolean))];
    return r.length ? r : [SENSE_PERFIL];
  }
  function relacio(e) {
    const ps = D.practiquesEmpresa(e.id);
    if (ps.some((p) => p.estat === 'En curs')) return 'Amb estades actives';
    return ps.some((p) => p.estat !== 'Cancel·lada') ? 'Amb estades previstes o acabades' : 'Sense estades';
  }

  // ---------- Pendents ----------
  // «Proper contacte» (Portal_Empreses) és d'abans de CRM_Pendents: es mostra com un pendent més
  const llegat = (e) => (e && e.proper_contacte && fase(e) !== 'Tancada sense acord'
    ? [{ id: `llegat:${e.id}`, empresa_id: e.id, tipus: 'Seguiment', titol: 'Proper contacte', data: U.iso(e.proper_contacte), responsable_id: e.responsable_id, estat: 'Obert', _llegat: true }] : []);
  const pendents = (e) => U.ordenar([...de('CRM_Pendents', e.id).filter((p) => p.estat === 'Obert'), ...llegat(e)], (p) => `${p.data} ${p.hora || '99'}`);
  const totsPendents = () => [...D.taula('CRM_Pendents').filter((p) => p.estat === 'Obert'), ...D.taula('Empreses').flatMap(llegat)];
  /** Desament que resol un pendent (a CRM_Pendents o buidant el «Proper contacte»). */
  const resoldre = (id) => (String(id).startsWith('llegat:')
    ? { taula: 'Empreses', fila: { id: String(id).slice(7), proper_contacte: '' } }
    : { taula: 'CRM_Pendents', fila: { id, estat: 'Fet' } });

  // ---------- Activitat ----------
  const comunicacions = (id) => de('CRM_Comunicacions', id);
  const dataCom = (c) => c.enviat_data || c.data_rebuda || c.data_actualitzacio || c.data_creacio;
  /** Contactes, enviaments, respostes i canvis de fase, del més nou al més antic. */
  function activitat(id) {
    const l = [
      ...de('Interaccions', id).map((i) => ({ data: U.iso(i.data), tipus: 'contacte', r: i })),
      ...comunicacions(id).filter((c) => ['Enviat', 'Rebuda', 'Atesa'].includes(c.estat)).map((c) => ({ data: dataCom(c), tipus: 'correu', r: c })),
      ...fases(id).map((f) => ({ data: f.data, tipus: 'fase', r: f })),
    ];
    return l.map((x, i) => ({ x, i })).sort((a, b) => (a.x.data === b.x.data ? b.i - a.i : a.x.data < b.x.data ? 1 : -1)).map(({ x }) => x);
  }
  const darrerContacte = (id) => activitat(id).find((a) => a.tipus !== 'fase') || null;
  const fil = (c) => { const arrel = c.fil_id || c.id; return U.ordenar(D.taula('CRM_Comunicacions').filter((x) => (x.fil_id || x.id) === arrel), 'id'); };

  // ---------- Coincidències entre candidates i import_empresa ----------
  const GENERICS = ['gmail.com', 'hotmail.com', 'outlook.com', 'yahoo.es', 'yahoo.com', 'icloud.com', 'example.com'];
  const domini = (m) => { const d = String(m || '').split('@')[1] || ''; return GENERICS.includes(d.toLowerCase()) ? '' : d.toLowerCase(); };
  const host = (w) => { try { return new URL(w).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  function coincidencia(c, e) {
    const cif = Regles.clauCif(c.cif);
    if (cif && cif === Regles.clauCif(e.cif)) return 'mateix CIF/NIF';
    const a = Regles.clauNom(c.nom), b = Regles.clauNom(e.nom);
    if (a && a === b) return 'mateix nom';
    if (Math.min(a.length, b.length) >= 5 && (a.includes(b) || b.includes(a))) return 'nom semblant';
    if (domini(c.email) && [e.email, e.resp_email].some((m) => domini(m) === domini(c.email))) return 'mateix domini de correu';
    if (host(c.web) && host(c.web) === host(e.web)) return 'mateix web';
    return '';
  }
  const suggeriments = () => candidates().flatMap((c) => D.taula('Empreses').map((e) => ({ c, e, motiu: coincidencia(c, e) })).filter((x) => x.motiu));

  // ---------- Plantilles de correu (amb la identitat aprovada) ----------
  const identitat = () => Regles.identitatVigent(tot());
  const PLANTILLES = [
    { clau: 'primer', nom: 'Primer contacte', fase: 'Primer contacte enviat', seguiment: 7 },
    { clau: 'seguiment', nom: 'Seguiment', seguiment: 7 },
    { clau: 'reunio', nom: 'Proposta de reunió', seguiment: 5 },
    { clau: 'proposta', nom: 'Proposta de col·laboració', fase: 'Proposta enviada', seguiment: 7 },
    { clau: 'repetir', nom: 'Repetir col·laboració', seguiment: 14 },
    { clau: 'lliure', nom: 'Text lliure', seguiment: 7 },
  ];
  const plantilla = (clau) => PLANTILLES.find((p) => p.clau === clau) || PLANTILLES[PLANTILLES.length - 1];
  function redacta(clau, e) {
    const i = identitat() || {};
    const centre = (window.CONFIG || {}).NOM_CENTRE || 'el centre';
    const nomContacte = String(e.contacte || '').trim().split(/\s+/)[0];
    const hola = `Bon dia${nomContacte ? `, ${nomContacte}` : ''}.`;
    const adeu = i.signatura || `Coordinació de pràctiques\n${centre}`;
    const paragrafs = {
      primer: [i.proposit || `Us escric de l'equip que coordina les pràctiques de l'${centre}.`, i.perfils, i.modalitats,
        "Us aniria bé que en parléssim uns minuts, per veure si us podria encaixar acollir-hi alumnat?"],
      seguiment: ["Us vaig escriure fa uns dies sobre la possibilitat d'acollir alumnat en pràctiques. Heu pogut valorar-ho?",
        'Si us va millor, ho podem comentar per telèfon quan us convingui.'],
      reunio: ["Gràcies per l'interès a col·laborar amb nosaltres. Us proposo una reunió breu per concretar el perfil, les dates i les tasques.",
        'Us aniria bé el [dia i hora]?'],
      proposta: ["Tal com vam parlar, us faig arribar la proposta per acollir alumnat en pràctiques:",
        `- Perfil: ${perfils(e).filter((p) => p !== SENSE_PERFIL).join(', ') || '[perfil]'}\n- Places: ${U.num(e.places) || '[nombre de places]'}\n- Dates: [dates previstes]`,
        i.modalitats, 'Si hi esteu d\'acord, responeu a aquest correu i us indiquem els passos per formalitzar-ho.'],
      repetir: ["Gràcies per haver acollit alumnat nostre. Estem preparant les properes estades i ens agradaria tornar a comptar amb vosaltres.",
        'Teniu previst oferir alguna plaça?'],
      lliure: ['[text]'],
    }[clau];
    const assumpte = { primer: `Pràctiques d'alumnat de l'${centre}`, seguiment: `Pràctiques d'alumnat de l'${centre}`, reunio: 'Reunió per concretar les pràctiques',
      proposta: 'Proposta de col·laboració en pràctiques', repetir: 'Properes estades en pràctiques', lliure: '' }[clau];
    return { assumpte, cos: [hola, ...paragrafs, adeu].filter(Boolean).join('\n\n') };
  }

  const avisServidor = () => (D.crmDisponible ? '' : `<div class="nota nota-aviso"><strong>Només consulta.</strong> ${esc(D.AVIS_SERVIDOR)}</div>`);
  const responsables = () => D.tutorsCentre().map((t) => ({ valor: t.id, texto: t.nom }));
  /** El tutor/a que correspon a qui ha entrat (pel correu), si n'hi ha. */
  const jo = () => (D.tutorsCentre().find((t) => t.email && t.email === String((D.usuari || {}).email).toLowerCase()) || {}).id || '';

  return { SENSE_PERFIL, TANCADES, PLANTILLES, plantilla, candidates, empreses, empresa, nom, vinculades, fase, fases, cicles, perfils, relacio, pendents, totsPendents,
    resoldre, de, comunicacions, dataCom, activitat, darrerContacte, fil, suggeriments, identitat, redacta, avisServidor, responsables, jo };
})();
