/* Observatorio NiNi · Pasto. Sin dependencias externas. Lee datos.json */
(function () {
  'use strict';
  var D = null;
  var NS = 'http://www.w3.org/2000/svg';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- formato ---------- */
  function n1(x) { return x.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function pct(p) { return n1(p * 100) + ' %'; }
  function pp(x, signo) { var v = x * 100; return (signo && v > 0 ? '+' : '') + n1(v) + ' pp'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (html != null) e.innerHTML = html;
    return e;
  }
  function sv(tag, attrs, text) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  var uid = 0;
  var C = { total: 'var(--total)', mujer: 'var(--mujer)', hombre: 'var(--hombre)', brand: 'var(--brand)' };

  /* ---------- gráficos SVG ---------- */
  function figura(cont, titulo, sub, svg, leyenda, tabla) {
    cont.innerHTML = '';
    var id = 'f' + (++uid);
    var fig = el('figure');
    fig.appendChild(el('figcaption', { id: id + 't' }, esc(titulo)));
    if (sub) fig.appendChild(el('p', { class: 'sub', id: id + 'd' }, esc(sub)));
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-labelledby', id + 't' + (sub ? ' ' + id + 'd' : ''));
    fig.appendChild(svg);
    if (leyenda) {
      var l = el('div', { class: 'leyenda' });
      leyenda.forEach(function (it) { l.appendChild(el('span', null, '<i style="background:' + it.c + '"></i>' + esc(it.t))); });
      fig.appendChild(l);
    }
    if (tabla) {
      var det = el('details');
      det.appendChild(el('summary', null, 'Ver los datos en tabla'));
      var w = el('div', { class: 'tablewrap' });
      var t = '<table><thead><tr>' + tabla.cab.map(function (h) { return '<th scope="col">' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>';
      tabla.filas.forEach(function (f) { t += '<tr>' + f.map(function (c, i) { return (i ? '<td>' : '<th scope="row">') + esc(c) + (i ? '</td>' : '</th>'); }).join('') + '</tr>'; });
      w.innerHTML = t + '</tbody></table>';
      det.appendChild(w); fig.appendChild(det);
    }
    cont.appendChild(fig);
  }

  /* línea con banda de IC. series: [{nombre,color,pts:[{x,label,p,lo,hi}]}] */
  function lineaCI(cont, o) {
    var W = 720, H = 330, m = { l: 50, r: 16, t: 14, b: 54 };
    var nx = o.etiquetas.length;
    var ymax = 0; o.series.forEach(function (s) { s.pts.forEach(function (p) { if (p && p.hi > ymax) ymax = p.hi; }); });
    ymax = Math.min(1, Math.ceil(ymax * 20) / 20 + 0.0001);
    var sx = function (i) { return m.l + (nx === 1 ? (W - m.l - m.r) / 2 : i * (W - m.l - m.r) / (nx - 1)); };
    var sy = function (v) { return H - m.b - v / ymax * (H - m.t - m.b); };
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'graf' });
    var step = ymax > 0.5 ? 0.1 : 0.05;
    for (var v = 0; v <= ymax + 1e-9; v += step) {
      svg.appendChild(sv('line', { x1: m.l, x2: W - m.r, y1: sy(v), y2: sy(v), class: 'eje' }));
      svg.appendChild(sv('text', { x: m.l - 8, y: sy(v) + 4, 'text-anchor': 'end' }, Math.round(v * 100) + ' %'));
    }
    (o.bandas || []).forEach(function (b) {
      var x1 = sx(b.desde) - (b.desde === 0 ? 0 : 0), x2 = sx(b.hasta);
      svg.appendChild(sv('rect', { x: x1, y: m.t, width: Math.max(0, x2 - x1), height: H - m.t - m.b, fill: 'var(--resalte)' }));
      svg.appendChild(sv('text', { x: (x1 + x2) / 2, y: m.t + 12, 'text-anchor': 'middle' }, b.texto));
    });
    (o.cortes || []).forEach(function (c) {
      var x = sx(c.en);
      svg.appendChild(sv('line', { x1: x, x2: x, y1: m.t, y2: H - m.b, stroke: 'var(--muted)', 'stroke-dasharray': '4 4' }));
      svg.appendChild(sv('text', { x: x + 4, y: m.t + 24 }, c.texto));
    });
    o.etiquetas.forEach(function (lab, i) {
      if (o.cada && i % o.cada) return;
      svg.appendChild(sv('text', { x: sx(i), y: H - m.b + 18, 'text-anchor': 'middle' }, lab));
    });
    if (o.ejeX) svg.appendChild(sv('text', { x: (m.l + W - m.r) / 2, y: H - 8, 'text-anchor': 'middle' }, o.ejeX));
    o.series.forEach(function (s) {
      var pts = s.pts.map(function (p, i) { return p ? { i: i, p: p } : null; }).filter(Boolean);
      if (!pts.length) return;
      var up = pts.map(function (q) { return sx(q.i) + ',' + sy(q.p.hi); });
      var lo = pts.slice().reverse().map(function (q) { return sx(q.i) + ',' + sy(q.p.lo); });
      svg.appendChild(sv('polygon', { points: up.concat(lo).join(' '), fill: s.color, opacity: '.22' }));
      svg.appendChild(sv('polyline', { points: pts.map(function (q) { return sx(q.i) + ',' + sy(q.p.p); }).join(' '), fill: 'none', stroke: s.color, 'stroke-width': 2.4 }));
      pts.forEach(function (q) {
        var c = sv('circle', { cx: sx(q.i), cy: sy(q.p.p), r: nx > 14 ? 3 : 4.5, fill: s.color });
        c.appendChild(sv('title', null, (s.nombre ? s.nombre + ' · ' : '') + o.etiquetas[q.i] + ': ' + pct(q.p.p) + ' (IC 95 %: ' + pct(q.p.lo) + ' a ' + pct(q.p.hi) + ')'));
        svg.appendChild(c);
        if (o.valores && (!s.soloUltimo || q.i === pts.length - 1)) svg.appendChild(sv('text', { x: sx(q.i), y: sy(q.p.p) - 9, 'text-anchor': 'middle', class: 'val' }, n1(q.p.p * 100)));
      });
    });
    var cab = ['Periodo'], filas = [];
    o.series.forEach(function (s) { cab.push((s.nombre || 'NiNi') + ' (%)', 'IC 95 %'); });
    o.etiquetas.forEach(function (lab, i) {
      var f = [lab];
      o.series.forEach(function (s) { var p = s.pts[i]; f.push(p ? n1(p.p * 100) : '—', p ? n1(p.lo * 100) + ' a ' + n1(p.hi * 100) : '—'); });
      filas.push(f);
    });
    var ley = o.series.length > 1 ? o.series.map(function (s) { return { c: s.color, t: s.nombre }; }) : null;
    figura(cont, o.titulo, o.sub, svg, ley, { cab: cab, filas: filas });
  }

  /* barras horizontales con IC. filas: [{label,p,lo,hi,n}] */
  function barrasCI(cont, o) {
    var rowH = 36, m = { l: o.margenIzq || 120, r: 52, t: 6, b: 26 }, W = 460;
    var H = m.t + m.b + o.filas.length * rowH;
    var max = 0; o.filas.forEach(function (f) { if (f.hi > max) max = f.hi; });
    max = Math.min(1, Math.ceil(max * 10 + 0.5) / 10);
    var sx = function (v) { return m.l + v / max * (W - m.l - m.r); };
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'graf chico' });
    for (var v = 0; v <= max + 1e-9; v += 0.1) {
      svg.appendChild(sv('line', { x1: sx(v), x2: sx(v), y1: m.t, y2: H - m.b, class: 'eje' }));
      svg.appendChild(sv('text', { x: sx(v), y: H - 8, 'text-anchor': 'middle' }, Math.round(v * 100) + ' %'));
    }
    o.filas.forEach(function (f, i) {
      var y = m.t + i * rowH + rowH / 2;
      svg.appendChild(sv('text', { x: m.l - 8, y: y + 4, 'text-anchor': 'end', class: 'lab' }, f.label));
      var r = sv('rect', { x: m.l, y: y - 11, width: Math.max(1, sx(f.p) - m.l), height: 22, fill: f.color || C.brand, opacity: '.95', rx: 5 });
      r.appendChild(sv('title', null, f.label + ': ' + pct(f.p) + ' (IC 95 %: ' + pct(f.lo) + ' a ' + pct(f.hi) + '; n = ' + f.n + ')'));
      svg.appendChild(r);
      svg.appendChild(sv('line', { x1: sx(f.lo), x2: sx(f.hi), y1: y, y2: y, stroke: 'var(--ink)', 'stroke-width': 1.8 }));
      svg.appendChild(sv('line', { x1: sx(f.lo), x2: sx(f.lo), y1: y - 6, y2: y + 6, stroke: 'var(--ink)', 'stroke-width': 1.8 }));
      svg.appendChild(sv('line', { x1: sx(f.hi), x2: sx(f.hi), y1: y - 6, y2: y + 6, stroke: 'var(--ink)', 'stroke-width': 1.8 }));
      svg.appendChild(sv('text', { x: sx(f.hi) + 8, y: y + 4, class: 'val' }, n1(f.p * 100) + ' %'));
    });
    figura(cont, o.titulo, o.sub, svg, null, {
      cab: ['Grupo', 'NiNi (%)', 'IC 95 %', 'Jóvenes en la muestra'],
      filas: o.filas.map(function (f) { return [f.label, n1(f.p * 100), n1(f.lo * 100) + ' a ' + n1(f.hi * 100), String(f.n)]; })
    });
  }

  /* bosque: estimaciones en puntos porcentuales con IC y línea en cero */
  function bosque(cont, o) {
    var rowH = 40, m = { l: o.margenIzq || 190, r: 50, t: 6, b: 46 }, W = 560;
    var H = m.t + m.b + o.filas.length * rowH;
    var mn = 0, mx = 0; o.filas.forEach(function (f) { mn = Math.min(mn, f.lo); mx = Math.max(mx, f.hi); });
    mn = Math.floor(mn * 20) / 20; mx = Math.ceil(mx * 20) / 20; if (mx === mn) mx = mn + 0.05;
    var sx = function (v) { return m.l + (v - mn) / (mx - mn) * (W - m.l - m.r); };
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'graf chico' });
    for (var v = mn; v <= mx + 1e-9; v += 0.05) {
      svg.appendChild(sv('line', { x1: sx(v), x2: sx(v), y1: m.t, y2: H - m.b, class: 'eje' }));
      svg.appendChild(sv('text', { x: sx(v), y: H - m.b + 18, 'text-anchor': 'middle' }, Math.round(v * 100)));
    }
    svg.appendChild(sv('line', { x1: sx(0), x2: sx(0), y1: m.t, y2: H - m.b, class: 'zero' }));
    o.filas.forEach(function (f, i) {
      var y = m.t + i * rowH + rowH / 2;
      svg.appendChild(sv('text', { x: m.l - 10, y: y + 4, 'text-anchor': 'end', class: 'lab' }, f.label));
      svg.appendChild(sv('line', { x1: sx(f.lo), x2: sx(f.hi), y1: y, y2: y, stroke: f.color || C.brand, 'stroke-width': 3 }));
      var c = sv('circle', { cx: sx(f.est), cy: y, r: 6, fill: f.color || C.brand });
      c.appendChild(sv('title', null, f.label + ': ' + pp(f.est, true) + ' (IC 95 %: ' + pp(f.lo, true) + ' a ' + pp(f.hi, true) + ')'));
      svg.appendChild(c);
      svg.appendChild(sv('text', { x: sx(f.hi) + 8, y: y + 4, class: 'val' }, n1(f.est * 100)));
    });
    svg.appendChild(sv('text', { x: (m.l + W - m.r) / 2, y: H - 4, 'text-anchor': 'middle' }, o.eje || 'puntos porcentuales'));
    figura(cont, o.titulo, o.sub, svg, null, {
      cab: ['Característica', 'Diferencia (pp)', 'IC 95 %'],
      filas: o.filas.map(function (f) { return [f.label, n1(f.est * 100), n1(f.lo * 100) + ' a ' + n1(f.hi * 100)]; })
    });
  }

  /* ---------- helpers de datos ---------- */
  function P(o) { return { p: o.p, lo: o.lo, hi: o.hi, n: o.n }; }
  var ANIOS = ['2020', '2021', '2022', '2023', '2024'];

  /* ---------- secciones ---------- */
  function resumen() {
    var pv = D.prevalencias, tot = pv.total, a = pv.por_anio, s = pv.por_sexo;
    $('#gran').innerHTML = pct(tot.p) + '<small>de los jóvenes de 15 a 28 años no estudia ni trabaja (IC 95 %: ' + pct(tot.lo) + ' a ' + pct(tot.hi) + ')</small>';
    var uno = Math.round(1 / tot.p);
    $('#explica-nini').innerHTML = 'Dicho de otra forma, <b>aproximadamente 1 de cada ' + uno + ' jóvenes</b> de la cabecera de Pasto no estudia y tampoco está ocupado, en promedio entre 2020 y 2024.';
    $('#def-nini').textContent = 'NiNi (o NOE en los boletines del DANE): persona de 15 a 28 años que no asiste a un establecimiento educativo y no está ocupada, es decir, está desocupada o fuera de la fuerza de trabajo.';

    var kp = [
      ['Mujeres', pct(s.Mujeres.p), 'IC 95 %: ' + pct(s.Mujeres.lo) + ' a ' + pct(s.Mujeres.hi)],
      ['Hombres', pct(s.Hombres.p), 'IC 95 %: ' + pct(s.Hombres.lo) + ' a ' + pct(s.Hombres.hi)],
      ['Año 2024', pct(a['2024'].p), 'IC 95 %: ' + pct(a['2024'].lo) + ' a ' + pct(a['2024'].hi)]
    ];
    $('#kpis').innerHTML = kp.map(function (k) { return '<div class="card kpi"><div class="l">' + k[0] + '</div><div class="v">' + k[1] + '</div><div class="ic">' + k[2] + '</div></div>'; }).join('');

    var e = D.efectos.interaccion.logit;
    var edu = pv.por_educacion, ed = pv.por_edad;
    var tr = a['2023'], u = a['2024'];
    var solapa = !(u.lo > tr.hi || u.hi < tr.lo);
    var h = [];
    h.push('<b>Hay más mujeres que hombres NiNi.</b> ' + pct(s.Mujeres.p) + ' de las mujeres frente a ' + pct(s.Hombres.p) + ' de los hombres. Con los mismos años, nivel educativo, estado civil y niños pequeños, la diferencia sigue siendo de ' + pp(e.mujer.general.ame) + ' (IC 95 %: ' + pp(e.mujer.general.lo) + ' a ' + pp(e.mujer.general.hi) + ').');
    h.push('<b>La brecha casi desaparece sin pareja ni niños y es enorme con ellos.</b> Entre jóvenes sin pareja ni hijos de 0 a 5 años, las mujeres superan a los hombres en ' + pp(e.mujer['sin pareja ni niños'].ame) + '. Con pareja y niños pequeños, en ' + pp(e.mujer['con pareja y niños'].ame) + '.');
    h.push('<b>El nivel educativo está fuertemente asociado.</b> Entre quienes llegaron a educación superior el NiNi es ' + pct(edu.Superior.p) + '; entre quienes llegaron hasta primaria, ' + pct(edu['Hasta primaria'].p) + '.');
    h.push('<b>Pico a los 18–21 años.</b> ' + pct(ed['18-21'].p) + ' en ese grupo, frente a ' + pct(ed['15-17'].p) + ' entre los 15 y 17 años, cuando la mayoría aún está en el colegio.');
    h.push('<b>Tendencia.</b> Pasó de ' + pct(a['2020'].p) + ' en 2020 a ' + pct(tr.p) + ' en 2023 y ' + pct(u.p) + ' en 2024. ' + (solapa ? 'Los intervalos de 2023 y 2024 se traslapan, así que el aumento de 2024 no se puede distinguir con claridad del azar muestral.' : 'Los intervalos de 2023 y 2024 no se traslapan.') + ' Interprete 2020 y 2021 con cautela (ver la nota de la sección de evolución).');
    $('#hallazgos').innerHTML = h.map(function (t) { return '<li>' + t + '</li>'; }).join('');
  }

  var evo = { escala: 'anio', sexo: false };
  function dibujarEvo() {
    var pv = D.prevalencias, et, series, cortes = [], bandas = [], cada = 1;
    $$('[data-evo-sexo]').forEach(function (b) { b.disabled = evo.escala === 'trim'; b.title = evo.escala === 'trim' ? 'No disponible por trimestre: hay muy pocos casos' : ''; });
    if (evo.escala === 'anio') {
      et = ANIOS;
      series = evo.sexo && evo.escala === 'anio' ? [
        { nombre: 'Mujeres', color: C.mujer, pts: ANIOS.map(function (y) { return pv.por_anio_sexo[y].Mujeres; }) },
        { nombre: 'Hombres', color: C.hombre, pts: ANIOS.map(function (y) { return pv.por_anio_sexo[y].Hombres; }) }
      ] : [{ nombre: 'Total', color: C.brand, pts: ANIOS.map(function (y) { return pv.por_anio[y]; }) }];
      bandas = [{ desde: 0, hasta: 1, texto: '2020–21: ver nota' }];
    } else {
      et = Object.keys(pv.por_trimestre);
      series = [{ nombre: 'Total', color: C.brand, pts: et.map(function (k) { return pv.por_trimestre[k]; }) }];
      bandas = [{ desde: 4, hasta: 7, texto: '2021: pesos ajustados' }];
      cortes = [{ en: 8, texto: 'Cambio de pesos y cuestionario (2022)' }];
      cada = 2;
    }
    lineaCI($('#g-evo'), {
      titulo: 'Porcentaje de jóvenes NiNi en Pasto', sub: 'Línea: estimación. Banda: intervalo de confianza del 95 %.',
      etiquetas: et, series: series, cortes: cortes, bandas: bandas, cada: cada, valores: evo.escala === 'anio' && !evo.sexo
    });
    $('#nota-evo').textContent = evo.escala === 'trim'
      ? 'Los trimestres tienen menos observaciones, por eso los intervalos son más anchos. El primer trimestre de 2020 solo incluye enero y febrero con dato de estudio.'
      : 'Los puntos son promedios anuales: cada mes se pondera con el factor de expansión dividido por 12.';
  }

  function quienes() {
    var pv = D.prevalencias;
    barrasCI($('#g-sexo'), { titulo: 'Por sexo', margenIzq: 80, filas: [
      Object.assign({ label: 'Mujeres', color: C.mujer }, P(pv.por_sexo.Mujeres)),
      Object.assign({ label: 'Hombres', color: C.hombre }, P(pv.por_sexo.Hombres))] });
    barrasCI($('#g-edad'), { titulo: 'Por grupo de edad', margenIzq: 90, filas: Object.keys(pv.por_edad).map(function (k) { return Object.assign({ label: k + ' años' }, P(pv.por_edad[k])); }) });
    var edOrd = ['Hasta primaria', 'Secundaria', 'Media', 'Superior'];
    barrasCI($('#g-edu'), { titulo: 'Por nivel educativo alcanzado', sub: 'Secundaria = básica secundaria; Media = bachillerato.', margenIzq: 110, filas: edOrd.map(function (k) { return Object.assign({ label: k }, P(pv.por_educacion[k])); }) });
    barrasCI($('#g-hogar'), { titulo: 'Por composición del hogar', sub: 'Niños 0-5: hay al menos un niño de 0 a 5 años en el hogar.', margenIzq: 110, filas: [
      Object.assign({ label: 'Con niños 0-5' }, P(pv.por_hogar_con_ninos['Con niños 0-5'])),
      Object.assign({ label: 'Sin niños 0-5' }, P(pv.por_hogar_con_ninos['Sin niños 0-5'])),
      Object.assign({ label: 'Casado o unión libre' }, P(pv.por_estado_civil['Casado o unión libre'])),
      Object.assign({ label: 'Otro estado civil' }, P(pv.por_estado_civil.Otro))] });
    var edades = Object.keys(pv.por_edad_simple);
    lineaCI($('#g-edad-simple'), {
      titulo: 'Edad por edad, mujeres y hombres', sub: 'Porcentaje NiNi a cada edad. La banda es el intervalo de confianza del 95 %.',
      etiquetas: edades, ejeX: 'Edad (años)',
      series: [
        { nombre: 'Mujeres', color: C.mujer, pts: edades.map(function (k) { return pv.por_edad_simple[k].Mujeres; }) },
        { nombre: 'Hombres', color: C.hombre, pts: edades.map(function (k) { return pv.por_edad_simple[k].Hombres; }) }]
    });
  }

  function genero() {
    var e = D.efectos.interaccion.logit, b = D.brecha_genero_pasos, ps = D.prevalencias;
    $('#lead-genero').textContent = 'Las mujeres jóvenes tienen un NiNi más alto que los hombres, y la distancia depende mucho de si hay pareja o niños pequeños en el hogar. Las cifras de esta sección son diferencias en puntos porcentuales (pp) estimadas con un modelo que compara jóvenes parecidos.';
    var perf = [['sin pareja ni niños', 'Sin pareja ni niños 0-5'], ['con pareja, sin niños', 'Con pareja, sin niños 0-5'], ['sin pareja, con niños', 'Sin pareja, con niños 0-5'], ['con pareja y niños', 'Con pareja y niños 0-5']];
    bosque($('#g-brecha-perfil'), {
      titulo: 'Cuánto más NiNi son las mujeres que los hombres', sub: 'Diferencia mujeres − hombres, según el hogar. A igual edad, año y nivel educativo.', margenIzq: 175,
      filas: perf.map(function (p) { var x = e.mujer[p[0]]; return { label: p[1], est: x.ame, lo: x.lo, hi: x.hi, color: C.mujer }; })
        .concat([{ label: 'Promedio general', est: e.mujer.general.ame, lo: e.mujer.general.lo, hi: e.mujer.general.hi, color: C.total }])
    });
    var f = [];
    ['mujeres', 'hombres'].forEach(function (g) {
      f.push({ label: 'Pareja · ' + g, est: e.casado[g].ame, lo: e.casado[g].lo, hi: e.casado[g].hi, color: g === 'mujeres' ? C.mujer : C.hombre });
    });
    ['mujeres', 'hombres'].forEach(function (g) {
      f.push({ label: 'Niños 0-5 · ' + g, est: e.ninos[g].ame, lo: e.ninos[g].lo, hi: e.ninos[g].hi, color: g === 'mujeres' ? C.mujer : C.hombre });
    });
    bosque($('#g-hogar-sexo'), {
      titulo: 'Qué cambia tener pareja o niños pequeños', sub: 'Diferencia en el NiNi frente a no tenerlos, por sexo.', margenIzq: 125, filas: f
    });
    var bp = Object.keys(b).map(function (k) { return { label: k, est: b[k].coef, lo: b[k].lo, hi: b[k].hi, color: C.brand }; });
    bosque($('#g-brecha-pasos'), {
      titulo: 'Cómo cambia la brecha al comparar jóvenes más parecidos', sub: 'Diferencia mujeres − hombres al ir agregando características (modelo lineal ponderado).', margenIzq: 170, filas: bp
    });
    var t = el('p', { class: 'nota' }, 'Las mujeres con pareja y niños pequeños tienen un NiNi mucho más alto que los hombres en esa misma situación, mientras que en los hombres tener niños pequeños no muestra una diferencia clara (IC 95 %: ' + pp(e.ninos.hombres.lo, true) + ' a ' + pp(e.ninos.hombres.hi, true) + '). Esto es una asociación: la encuesta no dice por qué. Una explicación frecuente en la literatura es la carga del cuidado, pero estos datos no la prueban.');
    $('#g-brecha-pasos').parentNode.appendChild(t);

    var dc = D.descomposicion;
    if (dc) {
      var ag = dc.oaxaca_blinder.agrupado, hm = dc.oaxaca_blinder.hombres, fl = dc.fairlie_logit.hombres;
      var fila = function (lab, x, col) { return { label: lab, est: x.est, lo: x.lo, hi: x.hi, color: col || C.brand }; };
      bosque($('#g-descomp'), {
        titulo: '¿Se explica la brecha por las características de cada sexo?',
        sub: 'Descomposición de la diferencia mujeres − hombres (Oaxaca-Blinder, coeficientes agrupados). Intervalos por bootstrap de hogares.', margenIzq: 190,
        filas: [fila('Brecha total', dc.brecha_lineal, C.total), fila('Parte explicada', ag.explicado, C.hombre), fila('Parte no explicada', ag.no_explicado, C.mujer),
                fila('No explicada (ref. hombres)', hm.no_explicado, C.mujer), fila('No explicada (Fairlie logit)', fl.no_explicado, C.mujer)]
      });
      $('#g-descomp').parentNode.appendChild(el('p', { class: 'nota' }, 'La parte explicada es pequeña o negativa: las mujeres tienen, en promedio, características asociadas con menos NiNi (por ejemplo, más educación). La brecha viene de que esas características se asocian de forma distinta con el NiNi en cada sexo, sobre todo pareja y niños pequeños. La parte no explicada incluye todo lo que la encuesta no mide; no equivale a discriminación.'));
    }
  }

  var mesSel = 'Todos';
  function dibujarMes() {
    var mm = D.prevalencias.por_mes_del_anio[mesSel];
    var nom = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    var pts = nom.map(function (_, i) { return mm[String(i + 1)]; });
    lineaCI($('#g-mes'), {
      titulo: 'NiNi según el mes del año (promedio 2020–2024)', sub: mesSel === 'Todos' ? 'Todos los jóvenes de 15 a 28 años.' : 'Jóvenes de ' + mesSel + '.',
      etiquetas: nom, series: [{ nombre: mesSel, color: C.brand, pts: pts }], valores: false
    });
  }
  function estacion() {
    var v = D.efectos.interaccion.logit.vacaciones_dic_ene.general;
    $('#lead-est').textContent = 'En diciembre y enero terminan las clases y el NiNi sube. Controlando por las demás características, estar en esos meses se asocia con ' + pp(v.ame, true) + ' (IC 95 %: ' + pp(v.lo, true) + ' a ' + pp(v.hi, true) + '). El efecto es más fuerte entre quienes tienen 15 a 17 años.';
    dibujarMes();
  }

  /* ---------- simulador ---------- */
  function predecir(x, vac) {
    var S = D.simulador, cols = S.columnas, k = cols.length, nud = S.nudos_edad;
    var fila = {};
    cols.forEach(function (c) { fila[c] = 0; });
    fila.const = 1; fila.mujer = x.mujer; fila.edad_c = x.edad - S.edad_centro;
    nud.forEach(function (n) { fila['s' + n] = Math.max(0, x.edad - n); });
    fila.vac = vac; fila.casado = x.casado; fila.ninos = x.ninos;
    fila.mujer_x_ninos = x.mujer * x.ninos; fila.mujer_x_casado = x.mujer * x.casado;
    ['edad_c'].concat(nud.map(function (n) { return 's' + n; })).forEach(function (t) { fila['mujer_x_' + t] = x.mujer * fila[t]; });
    if (['Hasta primaria', 'Secundaria', 'Superior'].indexOf(x.edu) >= 0) fila['edu_' + x.edu] = 1;
    if (('anio_' + S.anio_referencia) in fila) fila['anio_' + S.anio_referencia] = 1;
    var v = cols.map(function (c) { return fila[c]; });
    var eta = 0, i, j; for (i = 0; i < k; i++) eta += v[i] * S.beta[i];
    var q = 0; for (i = 0; i < k; i++) for (j = 0; j < k; j++) q += v[i] * S.vcov[i][j] * v[j];
    var se = Math.sqrt(Math.max(0, q)), f = function (z) { return 1 / (1 + Math.exp(-z)); };
    return { p: f(eta), lo: f(eta - 1.96 * se), hi: f(eta + 1.96 * se) };
  }
  window.__predecir = function (x, vac) { return predecir(x, vac); }; // para pruebas

  function perfilHTML(id, titulo, ini) {
    var S = D.simulador;
    return '<div class="card perfil" id="' + id + '"><h3>' + titulo + '</h3>' +
      '<fieldset><legend>Sexo</legend><div class="opts"><label><input type="radio" name="' + id + '-sx" value="1"' + (ini.mujer ? ' checked' : '') + '> Mujer</label><label><input type="radio" name="' + id + '-sx" value="0"' + (!ini.mujer ? ' checked' : '') + '> Hombre</label></div></fieldset>' +
      '<div class="campo"><label for="' + id + '-ed">Edad: <output id="' + id + '-edv">' + ini.edad + '</output> años</label><input type="range" id="' + id + '-ed" min="15" max="28" step="1" value="' + ini.edad + '"></div>' +
      '<div class="campo"><label for="' + id + '-eu">Nivel educativo alcanzado</label><select id="' + id + '-eu">' +
      S.categorias_educacion.map(function (c) { return '<option' + (c === ini.edu ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div>' +
      '<div class="opts"><label><input type="checkbox" id="' + id + '-ca"' + (ini.casado ? ' checked' : '') + '> Casado/a o en unión libre</label><label><input type="checkbox" id="' + id + '-ni"' + (ini.ninos ? ' checked' : '') + '> Niño de 0 a 5 años en el hogar</label></div>' +
      '<div class="res" aria-live="polite" id="' + id + '-res"></div></div>';
  }
  function leer(id) {
    return {
      mujer: +($('input[name="' + id + '-sx"]:checked').value), edad: +$('#' + id + '-ed').value, edu: $('#' + id + '-eu').value,
      casado: $('#' + id + '-ca').checked ? 1 : 0, ninos: $('#' + id + '-ni').checked ? 1 : 0
    };
  }
  function simular() {
    var vac = $('#sim-vac').checked ? 1 : D.simulador.vac_promedio;
    ['pA', 'pB'].forEach(function (id) {
      var x = leer(id); $('#' + id + '-edv').textContent = x.edad;
      var r = predecir(x, vac), on = Math.round(r.p * 100), lo = Math.round(r.lo * 100), hi = Math.round(r.hi * 100);
      var pts = ''; for (var i = 0; i < 100; i++) pts += '<i class="' + (i < on ? 'on' : (i < hi ? 'ci' : '')) + '"></i>';
      var aviso = '';
      if (x.edu === 'Superior' && x.edad <= 17) aviso = '<p class="nota">Combinación poco frecuente en la muestra: la estimación es muy incierta.</p>';
      if (x.edu === 'Hasta primaria' && x.edad >= 25) aviso = '<p class="nota">Hay pocos jóvenes con este perfil en la muestra: tome el resultado con cautela.</p>';
      $('#' + id + '-res').innerHTML = '<div class="big">' + pct(r.p) + '</div><div>IC 95 %: ' + pct(r.lo) + ' a ' + pct(r.hi) + '</div>' +
        '<div class="pts" role="img" aria-label="De cada 100 jóvenes con este perfil, alrededor de ' + on + ' serían NiNi">' + pts + '</div>' +
        '<div class="nota">De cada 100 jóvenes con este perfil, unos ' + on + ' serían NiNi (entre ' + lo + ' y ' + hi + ').</div>' + aviso;
    });
    var a = predecir(leer('pA'), vac), b = predecir(leer('pB'), vac), d = b.p - a.p;
    $('#sim-dif').innerHTML = 'Diferencia del perfil B frente al A: <b>' + pp(d, true) + '</b>.';
  }
  function simulador() {
    var box = $('#sim');
    box.innerHTML = perfilHTML('pA', 'Perfil A', { mujer: 1, edad: 22, edu: 'Media', casado: 0, ninos: 0 }) +
      perfilHTML('pB', 'Perfil B', { mujer: 1, edad: 22, edu: 'Media', casado: 1, ninos: 1 }) +
      '<div class="card" style="grid-column:1/-1"><div id="sim-dif"></div><div class="opts" style="margin-top:8px"><label><input type="checkbox" id="sim-vac"> Calcular para diciembre o enero (vacaciones escolares)</label></div></div>';
    $('#sim-nota-vac').textContent = D.simulador.nota_vac;
    $$('#sim input,#sim select').forEach(function (e) { e.addEventListener('input', simular); e.addEventListener('change', simular); });
    simular();
  }

  /* ---------- metodología ---------- */
  function metodo() {
    var M = D.meta, q = D.modelo;
    $('#m-def').textContent = M.definicion + ' Es la definición del DANE, que publica en la pestaña Código_SAS de sus anexos: (desocupado o inactivo) y no asiste a un establecimiento educativo.';
    $('#m-fuente').textContent = M.fuente + '.';
    $('#m-n').textContent = 'Muestra: ' + M.n_total.toLocaleString('es-CO') + ' jóvenes con dato de estudio y ocupación (' + Object.keys(M.n_por_anio).map(function (k) { return k + ': ' + M.n_por_anio[k].toLocaleString('es-CO'); }).join('; ') + '). Los modelos usan ' + q.n.toLocaleString('es-CO') + ' jóvenes de ' + q.hogares.toLocaleString('es-CO') + ' hogares.';
    $('#m-pond').textContent = M.ponderacion + ' ' + M.estacionalidad;
    $('#m-cortes').innerHTML = M.cortes_de_serie.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') +
      '<li>En 2021 el DANE reajustó los factores de expansión por el cambio de marco poblacional (nota de sus anexos). Las tasas de 2021 calculadas aquí no coinciden con las del DANE; ver validación.</li>';
    $('#m-valid').innerHTML = '<p>Calculamos la tasa global de participación (TGP), la tasa de ocupación (TO) y la tasa de desocupación (TD) de los jóvenes de Pasto por trimestre móvil y las comparamos con los anexos oficiales del DANE (hoja de 23 ciudades).</p>' +
      '<ul><li><b>Coinciden</b> en 2020 y entre marzo de 2022 y noviembre de 2024, con una diferencia de 0,0 pp en las tres tasas (43 trimestres móviles comparados).</li>' +
      '<li><b>No coinciden</b> entre enero de 2021 y febrero de 2022: nuestras TGP y TO quedan por encima (hasta unos 12 y 9 pp). La causa probable es que el factor de expansión de 2021 de los microdatos no incluye el ajuste poblacional del DANE. No lo hemos verificado, así que 2021 se muestra con advertencia.</li>' +
      '<li><b>No se pudo validar</b> la cifra de NiNi de Pasto, porque el DANE solo la publica a nivel nacional. Sí coincide la definición.</li></ul>' +
      '<p class="nota">Detalle trimestre a trimestre en <a href="validacion_dane.csv">validacion_dane.csv</a>.</p>';
    var e = D.efectos.interaccion;
    var ti = D.test_interaccion_sexo, te = D.test_interaccion_edad;
    $('#m-modelos').innerHTML =
      '<p>' + esc(D.simulador.modelo) + '. La edad entra como una línea quebrada con cambios de pendiente a los 18, 21 y 25 años. Se controlan año, nivel educativo (referencia: media), estado civil, niños de 0 a 5 años y un indicador de diciembre-enero.</p>' +
      '<ul><li>Prueba conjunta de que el sexo interactúa con pareja, niños y edad: estadístico ' + n1(ti.estadistico) + ', p ' + (ti.p < 0.001 ? '< 0,001' : '= ' + ti.p.toFixed(3).replace('.', ',')) + '.</li>' +
      '<li>Prueba de que el efecto de la edad difiere por sexo: estadístico ' + n1(te.estadistico) + ', p ' + (te.p < 0.001 ? '< 0,001' : '= ' + te.p.toFixed(3).replace('.', ',')) + '.</li>' +
      '<li>Se estimaron versiones lineal de probabilidad, logit y probit; los efectos marginales promedio son similares (archivo efectos_marginales.csv en el repositorio).</li>' +
      '<li>' + esc(M.advertencia_modelos) + ' Los modelos excluyen ' + esc(q.excluye) + '.</li></ul>' +
      '<h4>Efectos marginales promedio del modelo logit con interacciones (pp)</h4>' +
      '<div class="tablewrap"><table><thead><tr><th>Característica</th><th>General</th><th>Mujeres</th><th>Hombres</th></tr></thead><tbody>' +
      [['Educación superior (vs. media)', 'edu_Superior'], ['Secundaria (vs. media)', 'edu_Secundaria'], ['Hasta primaria (vs. media)', 'edu_Hasta primaria'], ['Casado o unión libre', 'casado'], ['Niño 0-5 en el hogar', 'ninos'], ['Diciembre-enero', 'vacaciones_dic_ene'], ['Un año más de edad', 'edad_mas_1_anio']].map(function (r) {
        var x = e.logit[r[1]]; var c = function (g) { return x[g] ? n1(x[g].ame * 100) + ' (' + n1(x[g].lo * 100) + ' a ' + n1(x[g].hi * 100) + ')' : '—'; };
        return '<tr><th scope="row">' + r[0] + '</th><td>' + c('general') + '</td><td>' + c('mujeres') + '</td><td>' + c('hombres') + '</td></tr>';
      }).join('') + '</tbody></table></div>';

    var dcm = D.descomposicion;
    if (dcm) {
      var z0 = function (v) { v = v * 100; return Math.abs(v) < 0.05 ? 0 : v; };
      var c2 = function (x) { return n1(z0(x.est)) + ' (' + n1(z0(x.lo)) + ' a ' + n1(z0(x.hi)) + ')'; };
      var filasD = '';
      [['Oaxaca-Blinder', 'oaxaca_blinder', ['hombres', 'mujeres', 'agrupado']], ['Fairlie (logit)', 'fairlie_logit', ['hombres', 'mujeres']]].forEach(function (t) {
        t[2].forEach(function (r) {
          var v = dcm[t[1]][r];
          filasD += '<tr><th scope="row">' + t[0] + '</th><td>' + r + '</td><td>' + c2(v.explicado) + '</td><td>' + c2(v.no_explicado) + '</td></tr>';
        });
      });
      var det = Object.keys(dcm.detalle_explicado_agrupado).map(function (k) { return '<tr><th scope="row">' + esc(k) + '</th><td>' + c2(dcm.detalle_explicado_agrupado[k]) + '</td></tr>'; }).join('');
      $('#m-descomp').innerHTML =
        '<p>La brecha entre mujeres y hombres (' + c2(dcm.brecha_lineal) + ' pp) se separa en una parte <b>explicada</b>, que se debe a diferencias en las características observadas (edad, educación, pareja, niños, mes y año), y una parte <b>no explicada</b>, que se debe a que esas características se asocian de forma distinta con el NiNi en cada sexo. Esta última incluye todo lo que la encuesta no mide y <b>no equivale a discriminación</b>.</p>' +
        '<p>Se estiman modelos separados por sexo. <b>Oaxaca-Blinder</b> usa el modelo lineal y permite el detalle por variable. <b>Fairlie</b> usa el logit, apropiado para resultados 0/1. Como el resultado depende del grupo de referencia (problema del número índice), se reportan tres referencias: coeficientes de hombres, de mujeres y agrupados. Los intervalos de confianza vienen de un bootstrap de ' + dcm.replicas + ' réplicas que remuestrea hogares completos, con semilla fija.</p>' +
        '<h4>Parte explicada y no explicada (pp, IC 95 %)</h4>' +
        '<div class="tablewrap"><table><thead><tr><th>Técnica</th><th>Referencia</th><th>Explicada</th><th>No explicada</th></tr></thead><tbody>' + filasD + '</tbody></table></div>' +
        '<h4>Aporte de cada grupo de variables a la parte explicada (Oaxaca-Blinder, referencia agrupada, pp)</h4>' +
        '<div class="tablewrap"><table><thead><tr><th>Grupo de variables</th><th>Aporte (IC 95 %)</th></tr></thead><tbody>' + det + '</tbody></table></div>' +
        '<p class="nota">Muestra: ' + dcm.n_mujeres.toLocaleString('es-CO') + ' mujeres y ' + dcm.n_hombres.toLocaleString('es-CO') + ' hombres. Un aporte negativo en educación indica que las mujeres tienen en promedio más educación, que se asocia con menos NiNi.</p>';
    }
    var cal = D.calibracion, h = '<div class="tablewrap"><table><thead><tr><th>Año</th><th>n</th><th>Observado</th><th>Predicho</th></tr></thead><tbody>';
    Object.keys(cal['año']).forEach(function (k) { var c = cal['año'][k]; h += '<tr><th scope="row">' + k + '</th><td>' + c.n + '</td><td>' + n1(c.observado * 100) + ' %</td><td>' + n1(c.predicho * 100) + ' %</td></tr>'; });
    $('#m-calib').innerHTML = h + '</tbody></table></div>';
  }

  /* ---------- arranque ---------- */
  function conectar() {
    $$('[data-evo]').forEach(function (b) { b.addEventListener('click', function () { evo.escala = b.getAttribute('data-evo'); $$('[data-evo]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); dibujarEvo(); }); });
    $$('[data-evo-sexo]').forEach(function (b) { b.addEventListener('click', function () { evo.sexo = b.getAttribute('data-evo-sexo') === 'si'; $$('[data-evo-sexo]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); dibujarEvo(); }); });
    $$('[data-mes]').forEach(function (b) { b.addEventListener('click', function () { mesSel = b.getAttribute('data-mes'); $$('[data-mes]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); dibujarMes(); }); });
  }
  function iniciar() {
    var est = $('#estado');
    est.hidden = false; est.className = 'cargando card'; est.textContent = 'Cargando datos…';
    fetch('datos.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (j) {
      D = j; window.__D = j;
      resumen(); dibujarEvo(); quienes(); genero(); estacion(); simulador(); metodo(); conectar();
      est.hidden = true; $('#app').hidden = false;
    }).catch(function (e) {
      est.className = 'error card';
      est.innerHTML = 'No se pudieron cargar los datos (' + esc(e.message) + '). <button class="btn" type="button" id="reint">Reintentar</button>';
      $('#reint').addEventListener('click', iniciar);
    });
  }
  iniciar();
})();
