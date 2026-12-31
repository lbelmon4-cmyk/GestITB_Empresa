/*
 * Consultes del xat de la IA sobre les dades del portal (només admin).
 *
 * Qui busca al full és aquest codi, no la IA: troba de qui parla la pregunta i, si demana una dada o una llista,
 * la contesta directament. La IA només hi entra quan cal interpretar (p. ex. «revisa aquest acord»), i llavors rep
 * les dades justes amb codis ([ALUMNE_1], [EMPRESA_1]…) en lloc dels noms. Els noms es tornen a posar aquí, en
 * mostrar la resposta. Mai s'hi envien DNI, NUSS, adreces, correus, telèfons, notes ni textos lliures del full.
 */
const Consultes = (() => {
  const { esc } = U;
  const net = (s) => U.normaliza(s).replace(/·/g, '');
  const PARTICULES = new Set(['de', 'del', 'dels', 'la', 'les', 'el', 'els', 'i', 'y', 'd', 'l', 'da', 'dos', 'van', 'sl', 'slu', 'sa', 'sau', 'sccl', 'scp', 'slp', 'slne', 'cb']);
  // Noms que també són paraules corrents: en minúscula i sols no es prenen per una persona
  const CORRENTS = new Set(['mar', 'pau', 'abril', 'alba', 'sol', 'rosa', 'blanca', 'clara', 'marina', 'aurora', 'estrella', 'victoria', 'angel', 'nil', 'font', 'costa',
    'sala', 'mas', 'serra', 'roca', 'casas', 'torres', 'prat', 'vila', 'camps', 'jan', 'real', 'pla', 'neus', 'gracia', 'consol', 'remei', 'merce', 'llum']);
  // Paraules amb majúscula que no són noms de ningú
  const CONEGUTS = new Set(['dual', 'general', 'intensiva', 'fct', 'bid', 'sbid', 'qbid', 'ref', 'itb', 'dni', 'nie', 'nuss', 'erasmus', 'saga', 'ia', 'generalitat', 'catalunya', 'departament',
    'educacio', 'consell', 'cambres', 'cambra', 'comerc', 'institut', 'tecnologic', 'barcelona', 'drive', 'google', 'seguretat', 'social', 'setmana', 'santa', 'nadal', 'pendent', 'projecte', 'innovacio',
    'smx', 'asix', 'asixc', 'dam', 'damv', 'daw', 'dawe', 'a3d', 'edu', 'ra', 'ras', 'cv', 'nif', 'cif', 'estatut', 'treballadors', 'llei', 'ordre', 'decret', 'resolucio']);

  /** Paraules del text amb la seva posició: [{ t (normalitzada), maj, ini, fi }] */
  const paraules = (text) => [...String(text || '').matchAll(/[\p{L}\p{N}\u00b7\u0300-\u036f]+/gu)]
    .map((m) => ({ t: net(m[0]), maj: /^\p{Lu}/u.test(m[0]), ini: m.index, fi: m.index + m[0].length }));

  // ---------- Qui surt a la pregunta ----------
  function entitats() {
    const llista = [];
    const vistes = new Map();
    const afegir = (tipus, id, nom, propi) => {
      const tk = paraules(nom).map((p) => p.t);
      if (!tk.length) return;
      const clau = `${tipus === 'empresa' ? 'empresa' : 'persona'}:${tk.join(' ')}`;
      // Un contacte que també és tutor/a és la mateixa persona
      if (tipus === 'contacte' && vistes.has(clau)) return;
      vistes.set(clau, true);
      llista.push({ tipus, id, nom: String(nom).trim(), tk, propi: paraules(propi || nom).map((p) => p.t)[0] });
    };
    D.taula('Alumnes').forEach((a) => afegir('alumne', a.id, D.nomAlumne(a), a.form_nom));
    D.taula('Tutors').forEach((t) => afegir('tutor', t.id, t.nom));
    D.taula('Empreses').forEach((e) => { afegir('empresa', e.id, e.nom); afegir('contacte', e.id, e.contacte); afegir('contacte', e.id, e.resp_nom); });
    D.taula('Practiques').forEach((p) => {
      if (!D.perId('Tutors', p.tutor_empresa_id)) afegir('contacte', p.empresa_id, p.tutor_empresa_nom);
      if (!D.perId('Empreses', p.empresa_id)) afegir('empresa', p.empresa_id, p.empresa_nom);
    });
    return llista;
  }

  const significatives = (tk) => tk.filter((t) => !PARTICULES.has(t)).length;

  /** Mencions de persones i empreses: [{ ini, fi, text, candidats: [entitat…] }] */
  function mencions(text) {
    const ps = paraules(text);
    const es = entitats();
    const out = [];
    for (let i = 0; i < ps.length; i += 1) {
      if (PARTICULES.has(ps[i].t) || ps[i].t.length < 2) continue;
      let millor = 0;
      let llarg = 0;
      let cands = [];
      es.forEach((e) => {
        if (e.tipus === 'empresa' && e.tk[0] !== ps[i].t) return;
        const resta = [...e.tk];
        let j = i;
        while (j < ps.length) {
          const k = resta.indexOf(ps[j].t);
          if (k === -1) break;
          resta.splice(k, 1); j += 1;
        }
        while (j > i + 1 && PARTICULES.has(ps[j - 1].t) && e.tipus !== 'empresa') j -= 1;
        const n = significatives(ps.slice(i, j).map((p) => p.t));
        if (!n || n < millor) return;
        if (n > millor) { millor = n; cands = []; llarg = 0; }
        llarg = Math.max(llarg, j - i);
        cands.push({ e, exacte: !significatives(resta) });
      });
      if (!cands.length) continue;
      const abans = i ? ps[i - 1].t : '';
      const tipusAbans = /^alumn(e|a|es)$/.test(abans) ? ['alumne'] : /^tutor(a|s|es)?$/.test(abans) ? ['tutor', 'contacte'] : abans === 'empresa' ? ['empresa'] : null;
      if (tipusAbans && cands.some((c) => tipusAbans.includes(c.e.tipus))) cands = cands.filter((c) => tipusAbans.includes(c.e.tipus));
      if (cands.some((c) => c.exacte) && millor > 1) cands = cands.filter((c) => c.exacte);
      if (millor === 1) {
        const p = ps[i];
        // Una sola paraula: cal que sembli un nom (majúscula a mitja frase, «alumne X» o un nom de pila poc confusible)
        const indici = (p.maj && i > 0 && !CONEGUTS.has(p.t)) || tipusAbans || ['en', 'na'].includes(abans);
        cands = cands.filter((c) => (indici ? c.e.tipus !== 'empresa' || p.maj || tipusAbans : c.e.tipus !== 'empresa' && c.e.propi === p.t && !CORRENTS.has(p.t)));
        if (!cands.length) continue;
      }
      const fi = ps[i + llarg - 1].fi;
      out.push({ ini: ps[i].ini, fi, text: text.slice(ps[i].ini, fi), candidats: cands.map((c) => c.e) });
      i += llarg - 1;
    }
    return out;
  }

  const SEGUEIX_ALUMNE = /^(que|qui|quan|amb|en|a|per|sense|o|te|ha|esta|es|fa|acaba|comenca|menor|major|nou|nova|estranger\w*|hi|li|no|ja|ara|avui)$/;

  /** Un nom que no és al portal (o '' si no n'hi ha cap indici). */
  function nomDesconegut(text, ms, demanaDada) {
    const ps = paraules(text);
    const dins = (p) => ms.some((m) => p.ini >= m.ini && p.fi <= m.fi);
    const lliure = (p) => p && !dins(p) && !CONEGUTS.has(p.t) && !PARTICULES.has(p.t) && !/\d/.test(p.t);
    for (let i = 0; i < ps.length; i += 1) {
      if (!lliure(ps[i])) continue;
      const seguent = ps[i + 1];
      const inici = i === 0 || /[.?!:\n]\s*$/.test(text.slice(0, ps[i].ini));
      if (ps[i].maj && !inici && seguent && seguent.maj && lliure(seguent)) return text.slice(ps[i].ini, seguent.fi);
      if (ps[i].maj && i && /^(alumn[ea]|tutora?|empresa|en|na)$/.test(ps[i - 1].t)) return text.slice(ps[i].ini, ps[i].fi);
      // Si es demana una dada concreta, n'hi ha prou amb menys indicis: «el tutor de Marta», «l'alumne pere pi»
      if (demanaDada && ps[i].maj && !inici) return text.slice(ps[i].ini, ps[i].fi);
      if (demanaDada && i && /^alumn[ea]$/.test(ps[i - 1].t) && !SEGUEIX_ALUMNE.test(ps[i].t)) return text.slice(ps[i].ini, seguent && lliure(seguent) ? seguent.fi : ps[i].fi);
    }
    return '';
  }

  // ---------- Dades d'un registre ----------
  const buit = '<span class="tenue">no consta al full</span>';
  const data = (d) => (d ? U.fmtFecha(d) : '');
  const enllac = (ruta, nom) => `<a href="#/${ruta}">${esc(nom)}</a>`;
  const NOMS_DOC = { ref05: 'REF 05', ref06: 'REF 06' };
  const signaturesPendents = (p) => Llibre.CAMPS_SIGNATURES.filter((k) => !p[k]).map((k) => k.split('_'))
    .reduce((l, [d, qui]) => { const x = l.find((y) => y.d === d); if (x) x.qui.push(qui); else l.push({ d, qui: [qui] }); return l; }, [])
    .map((x) => `${NOMS_DOC[x.d] || x.d} (${x.qui.join(', ')})`);
  const nomEmpresaDe = (p) => p.empresa_nom || (p.empresa_id ? D.nomEmpresa(p.empresa_id) : '');
  const tutorEmpresaDe = (p) => {
    const t = D.perId('Tutors', p.tutor_empresa_id) || {};
    return { nom: t.nom || p.tutor_empresa_nom || '', telefon: t.telefon || p.tutor_empresa_telefon || '', email: t.email || p.tutor_empresa_email || '' };
  };
  const contacte = (x) => [x.telefon, x.email].filter(Boolean).map(esc).join(' · ');
  const perParts = (parts) => parts.filter(Boolean).join('<br>');

  function fetsAlumne(a) {
    const p = D.practicaActual(a.id);
    const n = D.practiquesAlumne(a.id).length;
    const tc = D.perId('Tutors', (p && p.tutor_centre_id) || a.tutor_centre_id) || {};
    const f = { cicle: ['Cicle i grup', esc([a.cicle, a.grup].filter(Boolean).join(' · '))], estat: ['Estat', esc([a.modalitat, D.estatAlumne(a.id)].filter(Boolean).join(' · '))] };
    f.tutor_centre = ["Tutor/a de l'institut", perParts([esc(tc.nom || ''), contacte(tc)])];
    f.contacte = ["Contacte de l'alumne/a", contacte({ telefon: a.telefon, email: a.email })];
    f.formulari = ['Formulari', a.formulari_complet === 'Sí' ? 'Complet' : 'Incomplet o sense omplir'];
    if (!p) {
      ['empresa', 'tutor_empresa', 'dates', 'hores', 'calendari', 'documents', 'horari', 'seguiment'].forEach((k) => { f[k] = ['Acord', 'Encara no té cap acord al full']; });
      return f;
    }
    const te = tutorEmpresaDe(p);
    const c = Vistes.calendariDe(p.id);
    const s = D.darrerSeguiment(p.id);
    const pend = signaturesPendents(p);
    const nomE = nomEmpresaDe(p);
    f.empresa = ['Empresa', (D.perId('Empreses', p.empresa_id) ? enllac(`crm/empresa/${encodeURIComponent(p.empresa_id)}`, nomE) : esc(nomE)) + (n > 1 ? ` <small class="tenue">(té ${n} acords; aquest és l'actual)</small>` : '')];
    f.tutor_empresa = ["Tutor/a d'empresa", perParts([esc(te.nom), te.nom ? contacte(te) : ''])];
    f.dates = ['Dates', p.data_inici || p.data_fi ? `${esc(data(p.data_inici) || '?')} – ${esc(data(p.data_fi) || '?')}` : ''];
    const total = U.num(p.hores_totals);
    f.hores = ['Hores', total ? `${U.num(p.hores_fetes)} fetes de ${total}; en falten ${Math.max(0, total - U.num(p.hores_fetes))}` : ''];
    f.horari = ['Horari', esc([p.horari, p.presencialitat].filter(Boolean).join(' · '))];
    f.calendari = ['Calendari', `${enllac(`calendari/${encodeURIComponent(p.id)}`, c ? c.estat || 'Proposat' : 'Sense calendari')}`];
    f.documents = ['Documents', `Alta a sBID: ${a.alta_sbid === 'Sí' ? 'feta' : 'pendent'}<br>${pend.length ? `Falta signar: ${esc(pend.join(', '))}` : 'REF 05 i REF 06 signats'}`];
    f.seguiment = ['Darrer seguiment', s ? `${esc(data(s.data))}${s.incidencia === 'Sí' ? ` · incidència ${s.incidencia_resolta === 'Sí' ? 'resolta' : 'oberta'}` : ''}` : 'Cap'];
    return f;
  }
  const llistaAlumnes = (ps) => ps.map((p) => `${enllac(`alumne/${encodeURIComponent(p.alumne_id)}`, D.nomAlumneId(p.alumne_id))} <small class="tenue">${esc(p.estat)}</small>`).join('<br>');
  function fetsEmpresa(e) {
    const tutors = D.taula('Tutors').filter((t) => t.empresa_id === e.id);
    return {
      tutor_empresa: ["Tutors d'empresa", tutors.map((t) => perParts([esc(t.nom), contacte(t)])).join('<br>')],
      responsable: ['Responsable', perParts([esc([e.resp_nom, e.resp_carrec].filter(Boolean).join(' · ')), contacte({ telefon: e.resp_telefon, email: e.resp_email })])],
      contacte: ['Contacte', perParts([esc(e.contacte), contacte(e)])],
      conveni: ['Conveni', esc([e.conveni_estat, e.conveni_vigencia ? `vigència ${data(e.conveni_vigencia)}` : ''].filter(Boolean).join(' · '))],
      places: ['Places', e.places ? `${esc(e.places)} (${D.placesOcupades(e.id)} ocupades)` : ''],
      alumnes: ['Alumnat', llistaAlumnes(D.practiquesEmpresa(e.id)) || 'Cap'],
      tutor_centre: ['Responsable al centre', e.responsable_id ? esc(D.nomTutor(e.responsable_id)) : ''],
    };
  }
  function fetsTutor(t) {
    const ps = D.taula('Practiques').filter((p) => p.tutor_centre_id === t.id || p.tutor_empresa_id === t.id);
    const f = { contacte: ['Contacte', contacte(t)], alumnes: ['Alumnat amb acord', llistaAlumnes(ps) || 'Cap'] };
    if (t.empresa_id) f.empresa = ['Empresa', enllac(`crm/empresa/${encodeURIComponent(t.empresa_id)}`, D.nomEmpresa(t.empresa_id))];
    return f;
  }

  const CAMPS = [
    ['tutor_empresa', /tutor(a|s|es)? (d |de l |de la |de )?empresa/], ['tutor_centre', /tutor(a|s|es)? (del |de l |d |de )?(institut|centre|itb|escola)/],
    ['dates', /\b(quan|dates?|comenca|acaba|fins)\b/], ['hores', /\bhores\b/], ['horari', /\b(horari|presencial|remot)\b/], ['calendari', /\bcalendari\b/],
    ['documents', /\b(sbid|bid|signat|signada?|signar|signatur\w*|ref|documents?|documentacio)\b/], ['estat', /\b(estat|situacio|modalitat)\b/],
    ['contacte', /\b(telefon|correu|mail|email|contacte|contactar)\b/], ['seguiment', /\b(seguiment|incidenci\w*|visita)\b/], ['formulari', /\bformulari\b/],
    ['cicle', /\b(cicle|grup|curs)\b/], ['responsable', /\bresponsable\b/], ['conveni', /\bconveni\b/], ['places', /\bplaces\b/], ['alumnes', /\balumn(es|at)\b/],
  ];
  function campsDemanats(t) {
    const camps = CAMPS.filter(([, re]) => re.test(t)).map(([k]) => k);
    const resta = t.replace(CAMPS[0][1], ' ').replace(CAMPS[1][1], ' ');
    if (/\btutor(a|s|es)?\b/.test(resta)) camps.push('tutor_empresa', 'tutor_centre');
    if (/\bempresa\b/.test(resta) || /\bon (fa|esta|treballa|va)\b/.test(resta)) camps.push('empresa');
    return [...new Set(camps)];
  }
  // La pregunta demana criteri, no una dada
  const INTERPRETA = /\b(pot|poden|podria|puc|podem|cal|caldria|hauria|haura|correct[ea]s?|compleix|compleixen|revisa|revisar|comprova|normativa|requisits?|condicions|legal|permes|permet|per que|com|exempcio|exempcions|be)\b/;

  function fitxa(ent, camps) {
    const taula = { alumne: 'Alumnes', tutor: 'Tutors', empresa: 'Empreses', contacte: 'Empreses' }[ent.tipus];
    const r = D.perId(taula, ent.id);
    if (!r) return `<p>${esc(ent.nom)} surt en un acord, però no té fitxa pròpia al full.</p>`;
    const fets = ent.tipus === 'alumne' ? fetsAlumne(r) : ent.tipus === 'tutor' ? fetsTutor(r) : fetsEmpresa(r);
    let claus = camps.filter((k) => fets[k]);
    // El telèfon «del tutor» ja surt amb el tutor
    if (claus.some((k) => k.startsWith('tutor_') || k === 'responsable')) claus = claus.filter((k) => k !== 'contacte');
    const manca = camps.length && !claus.length;
    if (!claus.length) claus = Object.keys(fets);
    const vistos = new Set();
    const files = claus.map((k) => fets[k]).filter(([t, v]) => { const x = `${t}|${v}`; if (t === 'Acord' && vistos.has(x)) return false; vistos.add(x); return true; });
    const ruta = { alumne: `alumne/${encodeURIComponent(ent.id)}`, empresa: `crm/empresa/${encodeURIComponent(ent.id)}`, contacte: `crm/empresa/${encodeURIComponent(ent.id)}` }[ent.tipus];
    return `<p><strong>${ruta ? enllac(ruta, ent.nom) : esc(ent.nom)}</strong>${ent.tipus === 'contacte' ? ` <small class="tenue">contacte de ${esc(r.nom)}</small>` : ''}</p>
      ${manca ? '<p class="tenue">Aquesta dada no la tinc per a aquest registre. Això és el que hi ha:</p>' : ''}
      ${C.ficha(files.map(([t, v]) => [t, v || buit]))}`;
  }

  // ---------- Comprovacions d'un acord (les fa el portal, no la IA) ----------
  const DIES = { dl: 1, dt: 2, dm: 2, dc: 3, dx: 3, dj: 4, dv: 5, ds: 6, dg: 0 };
  /** «Dl-Dv 9:00-13:00 + 15:00-17:00» -> { dies: 5, hores: 6 } (o null si no s'entén del cert) */
  function llegirHorari(text) {
    const m = net(text).trim().match(/^(d[a-z])(?:\s*(?:-|–|a)\s*(d[a-z]))?\s+(.+)$/);
    if (!m || DIES[m[1]] === undefined || (m[2] && DIES[m[2]] === undefined)) return null;
    let hores = 0;
    for (const tram of m[3].split('+')) {
      const h = tram.trim().match(/^(\d{1,2})[:.h](\d{2})?\s*(?:-|–|a)\s*(\d{1,2})[:.h](\d{2})?h?$/);
      if (!h) return null;
      const n = (Number(h[3]) + Number(h[4] || 0) / 60) - (Number(h[1]) + Number(h[2] || 0) / 60);
      if (n <= 0) return null;
      hores += n;
    }
    return { dies: m[2] ? ((DIES[m[2]] - DIES[m[1]] + 7) % 7) + 1 : 1, hores: Math.round(hores * 100) / 100 };
  }
  const diesCalendari = (c) => String((c && c.dies) || '').split(';').map((x) => x.split('=')).filter((x) => x.length === 2 && Number(x[1]) > 0).map(([d, h]) => ({ d, h: Number(h) }));

  /** [{ text, pendent }]: pendent = falta un tràmit o una dada; si no, és un avís. No porta mai cap nom. */
  function comprovar(p) {
    const a = D.perId('Alumnes', p.alumne_id) || {};
    const e = D.perId('Empreses', p.empresa_id);
    const c = Vistes.calendariDe(p.id);
    const out = [];
    const falta = (cond, text) => { if (cond) out.push({ text, pendent: true }); };
    const avis = (cond, text) => { if (cond) out.push({ text, pendent: false }); };
    falta(a.formulari_complet !== 'Sí', "Formulari de l'alumne/a incomplet");
    falta(!tutorEmpresaDe(p).nom, "Sense tutor/a d'empresa");
    falta(!p.tutor_centre_id, "Sense tutor/a de l'institut");
    falta(!p.data_inici || !p.data_fi, "Falta la data d'inici o de fi");
    falta(!U.num(p.hores_totals), 'Falten les hores totals');
    falta(a.alta_sbid !== 'Sí', "Pendent d'alta a sBID");
    const pend = signaturesPendents(p);
    falta(pend.length, `Falta signar: ${pend.join(', ')}`);
    falta(!c, 'Sense calendari');
    if (c && c.estat !== 'Acceptat') falta(true, `Calendari sense acceptar per ${[!c.acceptat_empresa && "l'empresa", !c.acceptat_institut && "l'institut"].filter(Boolean).join(' ni ') || 'les dues parts'}`);
    const dies = diesCalendari(c);
    if (dies.length) {
      const planificades = dies.reduce((s, x) => s + x.h, 0);
      const total = U.num(c.hores_totals) || U.num(p.hores_totals);
      avis(total && planificades !== total, `El calendari suma ${planificades} hores i en calen ${total}`);
      avis(U.num(c.hores_totals) && U.num(p.hores_totals) && U.num(c.hores_totals) !== U.num(p.hores_totals), `L'acord diu ${U.num(p.hores_totals)} hores totals i el calendari ${U.num(c.hores_totals)}`);
      const festius = new Set(D.taula('Festius').map((f) => U.iso(f.data)));
      const enFestiu = dies.filter((x) => festius.has(x.d)).length;
      avis(enFestiu, `${enFestiu} dia(es) del calendari cauen en festiu o vacances escolars`);
      const ordenats = dies.map((x) => x.d).sort();
      avis(p.data_fi && ordenats[ordenats.length - 1] !== U.iso(p.data_fi), `El calendari acaba el ${data(ordenats[ordenats.length - 1])} i l'acord el ${data(p.data_fi)}`);
    }
    if (p.estat === 'En curs') {
      const prev = D.horesPrevistes(p);
      const fetes = U.num(p.hores_fetes);
      avis(prev - fetes > 20, `Porta ${fetes} hores i a aquestes altures n'hi tocarien unes ${prev}`);
      const s = D.darrerSeguiment(p.id);
      avis(!s || U.diasDesdeHoy(s.data) < -30, 'Sense seguiment fa més de 30 dies');
    }
    avis(e && /caducat|sense conveni/i.test(e.conveni_estat || ''), `Conveni de l'empresa: ${/caducat/i.test((e || {}).conveni_estat || '') ? 'caducat' : 'sense conveni'}`);
    return out;
  }
  const htmlComprovacions = (p) => {
    const r = comprovar(p);
    if (!r.length) return '<p>No hi falta res dels tràmits que el portal pot comprovar.</p>';
    const ul = (l) => `<ul>${l.map((x) => `<li>${esc(x.text)}</li>`).join('')}</ul>`;
    const f = r.filter((x) => x.pendent);
    const av = r.filter((x) => !x.pendent);
    return `${f.length ? `<p><strong>Pendent</strong></p>${ul(f)}` : ''}${av.length ? `<p><strong>Avisos</strong></p>${ul(av)}` : ''}`;
  };

  // ---------- Llistes ----------
  const DIES_AVIAT = 45;
  function llista(t) {
    if (INTERPRETA.test(t)) return null;
    const demana = /^(quin|quina|quins|quines|quants|quantes|llista|mostra|digues|qui|que|hi ha)\b/.test(t);
    const grup = /\b(acords?|alumn(es|at)|practiques|estades)\b/.test(t);
    const cicle = D.cicles().find((c) => new RegExp(`\\b${net(c)}\\b`).test(t)) || '';
    const delCicle = (alumneId) => !cicle || (D.perId('Alumnes', alumneId) || {}).cicle === cicle;
    const titolCicle = cicle ? ` de ${cicle}` : '';
    const obertes = D.taula('Practiques').filter((p) => !['Finalitzada', 'Cancel·lada'].includes(p.estat) && delCicle(p.alumne_id));
    const nom = (id) => enllac(`alumne/${encodeURIComponent(id)}`, D.nomAlumneId(id));
    const munta = (titol, files, cap) => (files.length ? `<p><strong>${esc(titol)}: ${files.length}</strong></p><ul>${files.map((x) => `<li>${x}</li>`).join('')}</ul>` : `<p>${esc(cap)}</p>`);
    if (demana && grup && /\b(acaben|acaba|finalitzen|finalitza|queden|terminen)\b/.test(t)) {
      const ps = U.ordenar(obertes.filter((p) => p.estat === 'En curs' && p.data_fi && U.diasDesdeHoy(p.data_fi) <= DIES_AVIAT), (p) => U.iso(p.data_fi));
      return munta(`Pràctiques${titolCicle} que acaben en ${DIES_AVIAT} dies o menys`, ps.map((p) => {
        const falten = Math.max(0, U.num(p.hores_totals) - U.num(p.hores_fetes));
        return `${nom(p.alumne_id)}: ${esc(data(p.data_fi))} (${esc(U.relativo(p.data_fi))})${U.num(p.hores_totals) ? `, falten ${falten} hores` : ''}`;
      }), `Cap pràctica${titolCicle} en curs acaba en els pròxims ${DIES_AVIAT} dies.`);
    }
    if (/\bsense (empresa|acord)\b/.test(t) && grup && demana) {
      const as = D.taula('Alumnes').filter((a) => delCicle(a.id) && ['Sense empresa', 'En procés de selecció'].includes(D.estatAlumne(a.id)));
      return munta(`Alumnat${titolCicle} sense empresa`, as.map((a) => `${nom(a.id)}: ${esc(D.estatAlumne(a.id))}`), `Tot l'alumnat${titolCicle} té empresa.`);
    }
    if ((demana && grup && /\b(pendents?|falta|falten|incomplets?|sense signar|signar)\b/.test(t)) || /\bque (tinc|tenim|hi ha|queda) (de )?pendents?\b/.test(t)) {
      const files = obertes.map((p) => ({ p, f: comprovar(p).filter((x) => x.pendent) })).filter((x) => x.f.length);
      return munta(`Acords${titolCicle} amb alguna cosa pendent`, files.map(({ p, f }) => `${nom(p.alumne_id)}: ${f.map((x) => esc(x.text)).join('; ')}`), `Cap acord${titolCicle} té tràmits pendents dels que el portal pot comprovar.`);
    }
    if (demana && grup && /\b(en practiques|en curs|fent practiques)\b/.test(t)) {
      const ps = obertes.filter((p) => p.estat === 'En curs');
      return munta(`Pràctiques${titolCicle} en curs`, ps.map((p) => `${nom(p.alumne_id)}: ${esc(nomEmpresaDe(p))}`), `Cap alumne/a${titolCicle} està fent pràctiques ara.`);
    }
    return null;
  }

  // ---------- Dades per a la IA, sense identificar ningú ----------
  const conegut = (v, llistaValors) => (llistaValors.includes(v) ? v : '');
  function dadesPerIA(ent) {
    const p = ent.tipus === 'alumne' ? D.practicaActual(ent.id) : null;
    const l = [];
    const posa = (nom, v) => { if (v || v === 0) l.push(`- ${nom}: ${v}`); };
    if (ent.tipus === 'alumne') {
      const a = D.perId('Alumnes', ent.id) || {};
      posa('Cicle', conegut(a.cicle, D.CICLES));
      posa('Estat', D.estatAlumne(a.id));
      if (!p) { posa('Acord', 'encara no en té cap'); return l; }
      posa('Modalitat', conegut(p.modalitat, Vistes.ESTATS_FULL));
      posa("Data d'inici", data(p.data_inici));
      posa('Data de fi', data(p.data_fi));
      posa('Hores totals', U.num(p.hores_totals));
      posa('Hores fetes', U.num(p.hores_fetes));
      const h = llegirHorari(p.horari);
      if (h) posa('Horari', `${h.dies} dies a la setmana, ${h.hores} hores al dia, ${Math.round(h.dies * h.hores * 100) / 100} hores a la setmana (càlcul fet)`);
      posa('Presencialitat', conegut(p.presencialitat, ['Presencial', 'Híbrida', 'Remota']));
      const c = Vistes.calendariDe(p.id);
      const dies = diesCalendari(c);
      if (dies.length) posa('Calendari', `${dies.length} dies, ${dies.reduce((s, x) => s + x.h, 0)} hores, màxim ${Math.max(...dies.map((x) => x.h))} hores al dia, ${dies.filter((x) => [0, 6].includes(U.fecha(x.d).getDay())).length} dies en cap de setmana`);
      const r = comprovar(p);
      posa('Comprovacions que ja ha fet el portal', r.length ? r.map((x) => x.text).join('; ') : 'no hi falta cap tràmit');
    } else if (ent.tipus === 'empresa') {
      const e = D.perId('Empreses', ent.id) || {};
      posa('Estat del conveni', conegut(e.conveni_estat, ['Signat', 'Pendent de signatura', 'Caducat', 'Sense conveni']));
      posa('Vigència del conveni', data(e.conveni_vigencia));
      posa('Places', U.num(e.places));
      posa('Alumnat que hi té ara', D.placesOcupades(e.id));
    }
    return l;
  }

  /** Codis d'una conversa: el mateix nom té sempre el mateix codi. */
  function codis() {
    const perClau = new Map();
    const perCodi = new Map();
    const compte = {};
    const PREFIX = { alumne: 'ALUMNE', tutor: 'TUTOR', empresa: 'EMPRESA', contacte: 'CONTACTE' };
    return {
      de(ent) {
        const clau = `${ent.tipus}:${ent.tk.join(' ')}:${ent.id}`;
        if (!perClau.has(clau)) {
          compte[ent.tipus] = (compte[ent.tipus] || 0) + 1;
          const codi = `${PREFIX[ent.tipus]}_${compte[ent.tipus]}`;
          perClau.set(clau, codi); perCodi.set(codi, ent.nom);
        }
        return `[${perClau.get(clau)}]`;
      },
      restaura: (text) => String(text).replace(/\[?\b((?:ALUMNE|TUTOR|EMPRESA|CONTACTE)(?:\\?_)\d+)\b\]?/g, (tot, codi) => perCodi.get(codi.replace('\\', '')) || tot),
    };
  }

  // ---------- Què es fa amb cada pregunta ----------
  const entitatDe = (tipus, id) => entitats().find((e) => e.tipus === tipus && e.id === id) || null;
  /** Registre obert a la pantalla: { ent, practica } o null */
  function obert(ruta, id) {
    if (ruta === 'calendari') { const p = D.perId('Practiques', id); return p ? entitatDe('alumne', p.alumne_id) : null; }
    if (ruta === 'alumne') return entitatDe('alumne', id);
    if (ruta === 'crm/empresa') return entitatDe('empresa', id);
    return null;
  }

  /**
   * ctx: { ruta, id, darrer (última entitat), codis, triats: { text normalitzat: entitat }, segur (ja s'ha confirmat que no hi ha cap nom) }
   * Retorna un d'aquests:
   *   { tipus: 'local', html, ent }              resposta del portal, sense IA
   *   { tipus: 'triar', mencio, candidats }       hi ha més d'una persona o empresa que coincideix
   *   { tipus: 'desconegut', nom }                sembla un nom que no és al portal
   *   { tipus: 'ia', text, html?, ent }           text per a la IA, sense noms (i, si n'hi ha, comprovacions del portal)
   */
  const DE_LALUMNE = ['tutor_empresa', 'empresa', 'dates', 'hores', 'horari', 'calendari', 'documents', 'formulari', 'cicle'];
  function analitzar(text, ctx) {
    const triats = ctx.triats || {};
    let ms = mencions(text).map((m) => { const x = triats[net(m.text)]; return x ? { ...m, candidats: [x] } : m; });
    const t = paraules(text).map((p) => p.t).join(' ');
    // Per buscar camps es treuen els noms: una empresa pot dir-se «Grup…»
    const senseNoms = paraules(ms.reduceRight((s, m) => s.slice(0, m.ini) + s.slice(m.fi), text)).map((p) => p.t).join(' ');
    const camps = campsDemanats(senseNoms);
    const interpreta = INTERPRETA.test(senseNoms);
    // Hores, dates o tutor d'empresa són dades d'un alumne/a: descarta tutors i contactes que es diguin igual
    if (camps.some((k) => DE_LALUMNE.includes(k))) ms = ms.map((m) => { const al = m.candidats.filter((c) => c.tipus === 'alumne'); return al.length ? { ...m, candidats: al } : m; });
    const dubtosa = ms.find((m) => m.candidats.length > 1);
    if (dubtosa) return { tipus: 'triar', mencio: dubtosa.text, candidats: dubtosa.candidats };
    const local = (html, ent = null) => ({ tipus: 'local', html, ent });
    if (!ctx.segur) { const nom = nomDesconegut(text, ms, camps.length && !interpreta); if (nom) return { tipus: 'desconegut', nom }; }
    let ents = ms.map((m) => m.candidats[0]);
    const revisa = /\b(revisa|revisar|comprova|comprovar)\b/.test(t);
    if (!ents.length) {
      const l = llista(t);
      if (l) return local(l);
      if (!interpreta && /^qui (es|son) (el|la|els) tutor/.test(t) && /\b(un|una|l) alumn[ea]$/.test(t)) return local("<p>De quin alumne/a? Escriu-ne el nom i un cognom.</p>");
      const assenyala = /\b(aquest|aquesta|aquell|aquella) (acord|alumne|alumna|empresa|cas|practica|calendari|horari|conveni)\b/.test(t) || /^(revisa|comprova)( l acord)?$/.test(t);
      const continua = (/^i\b/.test(t) && t.split(' ').length <= 6) || /\b(seu|seva|seus|seves)\b/.test(t);
      const ara = obert(ctx.ruta, ctx.id);
      if (assenyala) {
        if (!ara) return local("<p>No tens cap acord, alumne/a ni empresa oberts. Obre'n la fitxa o escriu-ne el nom.</p>");
        ents = [ara];
      } else if (continua && camps.length && (ctx.darrer || ara)) ents = [ctx.darrer || ara];
    }
    const principal = ents.find((e) => e.tipus === 'alumne') || ents[0] || null;
    if (principal && !interpreta && (camps.length || paraules(senseNoms).length <= 6)) {
      if (principal.tipus === 'alumne' && /\b(dni|nie|nuss|adreca|viu|naixement|edat)\b/.test(senseNoms)) {
        return local(`<p>El DNI, el NUSS, l'adreça i la data de naixement no es mostren al xat. Són a la ${enllac(`alumne/${encodeURIComponent(principal.id)}`, `fitxa de ${principal.nom}`)}.</p>`, principal);
      }
      return local([...new Set(ents)].map((e) => fitxa(e, camps)).join(''), principal);
    }

    let net2 = ms.reduceRight((s, m) => s.slice(0, m.ini) + ctx.codis.de(m.candidats[0]) + s.slice(m.fi), text);
    const p = principal && principal.tipus === 'alumne' ? D.practicaActual(principal.id) : null;
    if (revisa && principal) net2 += '\nRevisa la modalitat, les hores, l\'horari, les dates i els requisits segons la normativa. Digues què és correcte, què falta i què cal comprovar.';
    const blocs = [...new Set(ents)].map((e) => ({ e, l: dadesPerIA(e) })).filter((x) => x.l.length);
    if (blocs.length) {
      net2 += `\n\nDades del portal, a dia ${data(U.hoy())}:\n${blocs.map(({ e, l }) => `${ctx.codis.de(e)}\n${l.join('\n')}`).join('\n')}
Els codis entre claudàtors substitueixen noms: escriu-los igual. Fes servir només aquestes dades i els documents. Si falta una dada, digues-ho i no te la inventis.`;
    }
    return { tipus: 'ia', text: net2, html: revisa && p ? htmlComprovacions(p) : '', ent: principal };
  }

  const descripcio = (e) => {
    if (e.tipus === 'alumne') { const a = D.perId('Alumnes', e.id) || {}; return ['alumne/a', a.cicle, a.grup].filter(Boolean).join(' · '); }
    if (e.tipus === 'tutor') { const t = D.perId('Tutors', e.id) || {}; return t.empresa_id ? `tutor/a · ${D.nomEmpresa(t.empresa_id)}` : "tutor/a de l'institut"; }
    return e.tipus === 'empresa' ? 'empresa' : `contacte · ${D.nomEmpresa(e.id)}`;
  };

  return { analitzar, descripcio, clau: net, mencions, codis, comprovar, obert, llegirHorari, nomDesconegut };
})();
