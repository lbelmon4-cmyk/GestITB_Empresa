/* Utilitats generals: escapament d'HTML, dates, números, exportació CSV. */
const U = (() => {
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Data de referència: avui (a mitjanit, hora local)
  const hoy = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

  const fecha = (v) => {
    if (!v) return null;
    if (v instanceof Date) return v;
    const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    const m2 = String(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); // dd/mm/aaaa (format habitual a Sheets)
    if (m2) return new Date(+m2[3], +m2[2] - 1, +m2[1]);
    const d = new Date(v);
    return isNaN(d) ? null : d;
  };

  const iso = (d) => {
    d = fecha(d);
    if (!d) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const fmtFecha = (v) => {
    const d = fecha(v);
    return d ? d.toLocaleDateString('ca-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';
  };
  /** "2027-01-12T10:00" → "12/01/2027, 10:00" */
  const fmtDataHora = (v) => {
    if (!v) return '—';
    const m = String(v).match(/T(\d{2}:\d{2})/);
    return fmtFecha(v) + (m ? `, ${m[1]}` : '');
  };

  const dias = (desde, hasta) => {
    const a = fecha(desde), b = fecha(hasta);
    if (!a || !b) return null;
    return Math.round((b - a) / 86400000);
  };
  const diasDesdeHoy = (v) => dias(hoy(), v);

  const relativo = (v) => {
    const n = diasDesdeHoy(v);
    if (n === null) return '';
    if (n === 0) return 'avui';
    if (n === 1) return 'demà';
    if (n === -1) return 'ahir';
    return n > 0 ? `d'aquí a ${n} dies` : `fa ${-n} dies`;
  };

  const num = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return isNaN(n) ? 0 : n; };
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  const normaliza = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const coincide = (texto, consulta) => !consulta || normaliza(texto).includes(normaliza(consulta));

  const ordenar = (filas, clave, dir = 1) => [...filas].sort((a, b) => {
    const x = typeof clave === 'function' ? clave(a) : a[clave];
    const y = typeof clave === 'function' ? clave(b) : b[clave];
    if (x === y) return 0;
    if (x === '' || x == null) return 1;
    if (y === '' || y == null) return -1;
    const nx = Number(x), ny = Number(y);
    if (!isNaN(nx) && !isNaN(ny)) return (nx - ny) * dir;
    return String(x).localeCompare(String(y), 'ca') * dir;
  });

  const unicos = (filas, clave) => [...new Set(filas.map((f) => f[clave]).filter((v) => v !== '' && v != null))].sort((a, b) => String(a).localeCompare(String(b), 'ca'));

  const agrupar = (filas, clave) => filas.reduce((acc, f) => {
    const k = typeof clave === 'function' ? clave(f) : f[clave];
    (acc[k] = acc[k] || []).push(f);
    return acc;
  }, {});

  const descargarCSV = (nombre, columnas, filas) => {
    const celda = (v) => {
      const s = String(v ?? '');
      return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    // Separador ";" i BOM perquè l'Excel en català/castellà l'obri bé
    const texto = '\ufeff' + [columnas.map((c) => celda(c.titulo)).join(';'),
      ...filas.map((f) => columnas.map((c) => celda(c.texto ? c.texto(f) : f[c.clave])).join(';'))].join('\n');
    const url = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `${nombre}-${iso(hoy())}.csv` });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  return { esc, hoy, fecha, iso, fmtFecha, fmtDataHora, dias, diasDesdeHoy, relativo, num, pct, normaliza, coincide, ordenar, unicos, agrupar, descargarCSV, debounce };
})();
