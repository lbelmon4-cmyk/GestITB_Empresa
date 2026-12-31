/* Components reutilitzables: taules amb filtres, formularis en finestra, avisos, etiquetes. */
const C = (() => {
  const { esc } = U;

  // ---------- Etiquetes d'estat (sempre icona + text, mai només color) ----------
  const TONOS = {
    // estat de pràctiques / alumnat
    'En curs': 'info', 'En pràctiques': 'info', "Pendent d'inici": 'aviso', 'Finalitzada': 'ok', 'Finalitzades': 'ok',
    'Cancel·lada': 'critico', 'Sense empresa': 'critico', 'En procés de selecció': 'info',
    // estat de l'alumne/a (columna «Estat» de la pestanya del cicle)
    'Pendent NUSS': 'aviso', 'Dual Intensiva': 'ok', 'Dual General': 'ok', 'Dual General - Projecte Innovació': 'ok',
    'Dual General - Erasmus+': 'ok', 'Exempt': 'neutro', 'Renuncia': 'critico', 'Renuncia Proposta': 'critico',
    // convenis
    'Signat': 'ok', 'Pendent de signatura': 'aviso', 'Caducat': 'critico', 'Sense conveni': 'neutro',
    // documents
    'Validat': 'ok', 'Lliurat': 'info', 'Pendent': 'aviso', "No s'aplica": 'neutro',
    // CRM
    'Identificada': 'neutro', 'Contactada': 'info', 'Interessada': 'info', 'Negociant conveni': 'aviso', 'Col·laboradora': 'ok', 'Descartada': 'critico',
    'Lead': 'neutro', 'Primer contacte enviat': 'info', 'Contacte': 'info', 'Reunió': 'aviso', 'Proposta enviada': 'aviso', 'Proposta acceptada': 'ok',
    'Formalitzada': 'ok', 'Tancada sense acord': 'critico',
    // comunicacions, pendents i identitat
    'Revisat': 'info', 'Enviat': 'ok', 'Rebuda': 'aviso', 'Atesa': 'neutro', 'Obert': 'info', 'Pausat': 'neutro', 'Fet': 'ok', 'Aprovada': 'ok',
    // candidatures i ofertes
    'Presentada': 'neutro', 'En procés': 'info', 'Entrevista': 'aviso', 'Finalista': 'info', 'Seleccionat/da': 'ok', 'Rebutjada': 'critico',
    'Esborrany': 'neutro', 'Pendent de validar': 'aviso', 'Proposat': 'aviso', 'Acceptat': 'ok', 'Publicada': 'ok', 'Tancada': 'neutro',
    // usuaris i resultats
    'Actiu': 'ok', 'Bloquejat': 'critico',
    'Positiu': 'ok', 'Neutre': 'neutro', 'Sense resposta': 'aviso', 'Negatiu': 'critico', 'Sí': 'critico', 'No': 'neutro',
  };
  const ICONOS = { ok: '✓', info: '●', aviso: '!', critico: '✕', neutro: '○' };
  const chip = (texto, tono) => {
    if (!texto) return '<span class="tenue">—</span>';
    const t = tono || TONOS[texto] || 'neutro';
    return `<span class="chip chip-${t}"><span aria-hidden="true">${ICONOS[t]}</span>${esc(texto)}</span>`;
  };

  const progreso = (hechas, total, previstas) => {
    const p = U.pct(hechas, total);
    const retraso = previstas !== undefined && hechas < previstas * 0.85;
    const tip = `${hechas} de ${total} h (${p}%)` + (previstas !== undefined ? ` · previstes a avui: ${previstas} h` : '');
    return `<div class="progreso${retraso ? ' retraso' : ''}" data-tip="${esc(tip)}">
      <div class="progreso-barra"><span style="width:${Math.min(100, p)}%"></span>${previstas !== undefined && total ? `<i style="left:${Math.min(100, U.pct(previstas, total))}%"></i>` : ''}</div>
      <small>${p}%${retraso ? ' · amb retard' : ''}</small></div>`;
  };

  const enlace = (ruta, texto) => `<a href="#/${ruta}">${esc(texto)}</a>`;

  // ---------- Avisos ----------
  let temporizador;
  function aviso(texto, tipo = 'ok') {
    const el = document.getElementById('aviso');
    el.textContent = texto;
    el.className = `aviso visible aviso-${tipo}`;
    clearTimeout(temporizador);
    temporizador = setTimeout(() => { el.className = 'aviso'; }, 3500);
  }

  // ---------- Indicador lleuger per a [data-tip] ----------
  function activarTips() {
    const tip = document.getElementById('tip');
    document.addEventListener('mouseover', (e) => {
      const el = e.target.closest('[data-tip]');
      if (!el) { tip.classList.remove('visible'); return; }
      tip.textContent = el.dataset.tip;
      tip.classList.add('visible');
    });
    document.addEventListener('mousemove', (e) => {
      if (!tip.classList.contains('visible')) return;
      const x = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8);
      tip.style.transform = `translate(${x}px, ${e.clientY + 16}px)`;
    });
  }

  // ---------- Taula amb cerca, filtres, ordenació i exportació ----------
  const estados = {}; // recorda els filtres de cada taula en canviar de vista

  /**
   * config: { id, columnas:[{clave,titulo,html(f),texto(f),orden(f)|false}], filas, filtros:[{clave,titulo,opciones,valor(f)}],
   *           buscar(f)->texto, exportar:'nombre-fichero', alClicar(f), vacio, ordenInicial:{clave,dir}, porPagina }
   */
  function tabla(contenedor, config) {
    const st = estados[config.id] = estados[config.id] || { q: '', filtros: {}, orden: config.ordenInicial || null, pagina: 0 };
    const porPagina = config.porPagina || 50;
    const valorDe = (col, f) => (col.orden ? col.orden(f) : col.texto ? col.texto(f) : f[col.clave]);

    contenedor.innerHTML = `
      <div class="herramientas">
        <input type="search" class="buscador" placeholder="Cerca…" value="${esc(st.q)}" aria-label="Cerca">
        ${(config.filtros || []).map((fl, i) => `
          <select data-filtro="${i}" aria-label="${esc(fl.titulo)}">
            <option value="">${esc(fl.titulo)}: tots</option>
            ${fl.opciones.map((o) => { const v = typeof o === 'object' ? o.valor : o; const tx = typeof o === 'object' ? o.texto : o; return `<option value="${esc(v)}" ${st.filtros[i] === String(v) ? 'selected' : ''}>${esc(tx)}</option>`; }).join('')}
          </select>`).join('')}
        <span class="contador"></span>
        ${config.exportar ? '<button type="button" class="boton secundario" data-exportar>Exporta CSV</button>' : ''}
      </div>
      <div class="tabla-envoltorio"><table class="tabla">
        <thead><tr>${config.columnas.map((c, i) => `<th ${c.orden === false ? '' : `data-orden="${i}" tabindex="0"`} class="${c.clase || ''}">${esc(c.titulo)}<span class="flecha"></span></th>`).join('')}</tr></thead>
        <tbody></tbody>
      </table></div>
      <div class="paginacion"></div>`;

    const tbody = contenedor.querySelector('tbody');
    let visibles = [];

    function filtrar() {
      let filas = config.filas;
      (config.filtros || []).forEach((fl, i) => {
        const v = st.filtros[i];
        if (v) filas = filas.filter((f) => [].concat(fl.valor ? fl.valor(f) : f[fl.clave]).map(String).includes(v));
      });
      if (st.q) filas = filas.filter((f) => U.coincide(config.buscar ? config.buscar(f) : Object.values(f).join(' '), st.q));
      if (st.orden) {
        const col = config.columnas[st.orden.col];
        if (col) filas = U.ordenar(filas, (f) => valorDe(col, f), st.orden.dir);
      }
      return filas;
    }

    function pintar() {
      visibles = filtrar();
      const paginas = Math.max(1, Math.ceil(visibles.length / porPagina));
      st.pagina = Math.min(st.pagina, paginas - 1);
      const trozo = visibles.slice(st.pagina * porPagina, (st.pagina + 1) * porPagina);
      tbody.innerHTML = trozo.length ? trozo.map((f, i) => `<tr data-fila="${st.pagina * porPagina + i}" ${config.alClicar ? 'class="clicable"' : ''}>
        ${config.columnas.map((c) => `<td class="${c.clase || ''}" data-titulo="${esc(c.titulo)}">${c.html ? c.html(f) : esc(c.texto ? c.texto(f) : f[c.clave])}</td>`).join('')}</tr>`).join('')
        : `<tr><td colspan="${config.columnas.length}" class="vacio">${esc(config.vacio || 'No hi ha resultats amb aquests filtres.')}</td></tr>`;
      contenedor.querySelector('.contador').textContent = `${visibles.length} de ${config.filas.length}`;
      contenedor.querySelectorAll('th[data-orden]').forEach((th) => {
        const activo = st.orden && String(st.orden.col) === th.dataset.orden;
        th.querySelector('.flecha').textContent = activo ? (st.orden.dir > 0 ? ' ▲' : ' ▼') : '';
        th.setAttribute('aria-sort', activo ? (st.orden.dir > 0 ? 'ascending' : 'descending') : 'none');
      });
      contenedor.querySelector('.paginacion').innerHTML = paginas > 1
        ? `<button type="button" class="boton secundario" data-pag="-1" ${st.pagina === 0 ? 'disabled' : ''}>Anterior</button>
           <span>Pàgina ${st.pagina + 1} de ${paginas}</span>
           <button type="button" class="boton secundario" data-pag="1" ${st.pagina >= paginas - 1 ? 'disabled' : ''}>Següent</button>` : '';
    }

    contenedor.querySelector('.buscador').addEventListener('input', U.debounce((e) => { st.q = e.target.value; st.pagina = 0; pintar(); }, 150));
    contenedor.querySelectorAll('select[data-filtro]').forEach((s) => s.addEventListener('change', () => { st.filtros[s.dataset.filtro] = s.value; st.pagina = 0; pintar(); }));
    const ordenarPor = (th) => {
      const col = Number(th.dataset.orden);
      st.orden = st.orden && st.orden.col === col ? { col, dir: -st.orden.dir } : { col, dir: 1 };
      pintar();
    };
    contenedor.querySelectorAll('th[data-orden]').forEach((th) => {
      th.addEventListener('click', () => ordenarPor(th));
      th.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ordenarPor(th); } });
    });
    contenedor.querySelector('.paginacion').addEventListener('click', (e) => {
      const b = e.target.closest('[data-pag]'); if (!b) return;
      st.pagina += Number(b.dataset.pag); pintar();
    });
    if (config.alClicar) {
      tbody.addEventListener('click', (e) => {
        if (e.target.closest('a, button, input, select')) return;
        const tr = e.target.closest('tr[data-fila]');
        if (tr) config.alClicar(visibles[Number(tr.dataset.fila)]);
      });
    }
    const exp = contenedor.querySelector('[data-exportar]');
    if (exp) exp.addEventListener('click', () => U.descargarCSV(config.exportar, config.columnas.filter((c) => c.exportar !== false).map((c) => ({ titulo: c.titulo, clave: c.clave, texto: c.texto || ((f) => f[c.clave]) })), visibles));

    // Ordenació inicial per clau
    if (st.orden && st.orden.clave) {
      const i = config.columnas.findIndex((c) => c.clave === st.orden.clave);
      st.orden = i >= 0 ? { col: i, dir: st.orden.dir || 1 } : null;
    }
    pintar();
    return { refrescar: pintar, visibles: () => visibles };
  }

  // ---------- Formulari en finestra modal ----------
  /**
   * opciones: { titulo, campos:[{clave,titulo,tipo,opciones,requerido,completo,ayuda}], valores, alGuardar(valores), alBorrar(), textoBorrar }
   */
  function formulario(opciones) {
    const dlg = document.getElementById('modal');
    const form = document.getElementById('modal-form');
    form.dataset.generacio = String(Number(form.dataset.generacio || 0) + 1);
    const v = opciones.valores || {};
    const campo = (c) => {
      if (c.tipo === 'seccio') return `<h3 class="seccio-form">${esc(c.titulo)}${c.ayuda ? ` <small>${esc(c.ayuda)}</small>` : ''}</h3>`;
      const val = v[c.clave] ?? c.defecto ?? '';
      const id = `campo-${c.clave}`;
      const req = c.requerido ? 'required' : '';
      let control;
      if (c.tipo === 'select') {
        control = `<select id="${id}" name="${c.clave}" ${req}>
          ${c.requerido ? '' : '<option value="">—</option>'}
          ${c.opciones.map((o) => { const ov = typeof o === 'object' ? o.valor : o; const ot = typeof o === 'object' ? o.texto : o; return `<option value="${esc(ov)}" ${String(ov) === String(val) ? 'selected' : ''}>${esc(ot)}</option>`; }).join('')}
        </select>`;
      } else if (c.tipo === 'checks') {
        const marcados = String(val).split(/[;,]/).map((x) => x.trim()).filter(Boolean);
        control = `<div class="checks" id="${id}">${c.opciones.map((o) => `<label class="check"><input type="checkbox" name="${c.clave}" value="${esc(o)}" ${marcados.includes(o) ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</div>`;
      } else if (c.tipo === 'textarea') {
        control = `<textarea id="${id}" name="${c.clave}" rows="${c.filas || 3}" ${req}>${esc(val)}</textarea>`;
      } else {
        control = `<input id="${id}" name="${c.clave}" type="${c.tipo || 'text'}" value="${esc(c.tipo === 'date' ? U.iso(val) : val)}" ${req} ${c.min !== undefined ? `min="${c.min}"` : ''} ${c.max !== undefined ? `max="${c.max}"` : ''} ${c.tipo === 'number' ? `step="${c.step || 'any'}"` : ''} ${c.lista ? `list="${id}-lista"` : ''}>`
          + (c.lista ? `<datalist id="${id}-lista">${c.lista.map((o) => `<option value="${esc(o)}">`).join('')}</datalist>` : '');
      }
      const etiqueta = c.tipo === 'checks' ? 'fieldset' : 'label';
      return `<${etiqueta} class="campo ${c.completo || c.tipo === 'textarea' || c.tipo === 'checks' ? 'completo' : ''}" ${etiqueta === 'label' ? `for="${id}"` : ''}>
        ${etiqueta === 'fieldset' ? `<legend>${esc(c.titulo)}${c.requerido ? ' *' : ''}</legend>` : `<span>${esc(c.titulo)}${c.requerido ? ' *' : ''}</span>`}${control}${c.ayuda ? `<small>${esc(c.ayuda)}</small>` : ''}</${etiqueta}>`;
    };
    form.innerHTML = `
      <header><h2>${esc(opciones.titulo)}</h2><button type="button" class="cerrar" data-cerrar aria-label="Tanca">✕</button></header>
      ${opciones.intro ? `<div class="intro">${opciones.intro}</div>` : ''}
      <div class="rejilla-campos">${opciones.campos.map(campo).join('')}</div>
      <footer>
        ${opciones.alBorrar ? `<button type="button" class="boton peligro" data-borrar>${esc(opciones.textoBorrar || 'Elimina')}</button>` : ''}
        <span class="espacio"></span>
        <button type="button" class="boton secundario" data-cerrar>Cancel·la</button>
        <button type="submit" class="boton" value="guardar">${esc(opciones.textoGuardar || 'Desa')}</button>
      </footer>`;
    const cerrar = () => dlg.close();
    form.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', cerrar));
    form.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const datos = {};
      opciones.campos.filter((c) => c.tipo !== 'seccio').forEach((c) => { datos[c.clave] = c.tipo === 'checks' ? fd.getAll(c.clave).join(';') : (fd.get(c.clave) ?? ''); });
      const falta = opciones.campos.find((c) => c.tipo === 'checks' && c.requerido && !datos[c.clave]);
      if (falta) { aviso(`Marca almenys una opció a «${falta.titulo}»`, 'error'); return; }
      const boton = form.querySelector('[type=submit]');
      boton.disabled = true; boton.textContent = 'Desant…';
      const generacio = form.dataset.generacio;
      try {
        await opciones.alGuardar(datos);
        // Si mentrestant s'ha obert una altra finestra (p. ex. l'avís de correu), no la tanquem
        if (form.dataset.generacio === generacio) cerrar();
      } catch (err) {
        aviso(`No s'ha pogut desar: ${err.message || err}`, 'error');
        boton.disabled = false; boton.textContent = opciones.textoGuardar || 'Desa';
      }
    };
    const borrarBtn = form.querySelector('[data-borrar]');
    if (borrarBtn) {
      borrarBtn.addEventListener('click', async () => {
        if (!confirm(opciones.confirmarBorrar || 'Segur que ho vols eliminar? Aquesta acció no es pot desfer.')) return;
        try { await opciones.alBorrar(); cerrar(); } catch (err) { aviso(`No s'ha pogut eliminar: ${err.message || err}`, 'error'); }
      });
    }
    if (!dlg.open) dlg.showModal();
    const primero = form.querySelector('input, select, textarea');
    if (primero) primero.focus();
  }

  /** Finestra informativa (sense formulari). */
  function ventana(titulo, html) {
    const dlg = document.getElementById('modal');
    const form = document.getElementById('modal-form');
    form.dataset.generacio = String(Number(form.dataset.generacio || 0) + 1);
    form.onsubmit = (e) => { e.preventDefault(); dlg.close(); };
    form.innerHTML = `<header><h2>${esc(titulo)}</h2><button type="button" class="cerrar" data-cerrar aria-label="Tanca">✕</button></header>
      <div class="contenido-ventana">${html}</div><footer><span class="espacio"></span><button type="submit" class="boton">Tanca</button></footer>`;
    form.querySelector('[data-cerrar]').onclick = () => dlg.close();
    if (!dlg.open) dlg.showModal();
  }

  // ---------- Blocs de presentació ----------
  const kpi = (titulo, valor, detalle = '', ruta = '') => `
    <${ruta ? `a href="#/${ruta}"` : 'div'} class="kpi"><span>${esc(titulo)}</span><strong>${esc(valor)}</strong><small>${detalle}</small></${ruta ? 'a' : 'div'}>`;

  const ficha = (pares) => `<dl class="ficha">${pares.filter(Boolean).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v === '' || v == null ? '<span class="tenue">—</span>' : v}</dd>`).join('')}</dl>`;

  const tarjeta = (titulo, cuerpo, acciones = '') => `<section class="tarjeta"><header><h2>${esc(titulo)}</h2>${acciones}</header>${cuerpo}</section>`;

  return { chip, progreso, enlace, aviso, activarTips, tabla, formulario, ventana, kpi, ficha, tarjeta, TONOS };
})();
