{
const C = window.CTC;
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = C.eur, fecha = C.fecha;
const S = { base: null, regs: [], cambios: {}, d: null, perfil: null, ruta: 'inicio', obra: null, apartado: 'presupuestos', fAv: 'todo', verTodos: false, fOb: 'todas', qOb: '', compras: 'peticiones', qInd: '', qPre: '', mas: 'propuestas', db: null, sample: null, assets: null, dict: null, local: true, b: null, ocupado: false };

const APARTADOS = [
  ['presupuestos', 'Presupuesto y datos'], ['planning', 'Planning'], ['ofertas', 'Ofertas'], ['pedidos', 'Pedidos y albaranes'], ['facturas', 'Facturas'],
  ['actas', 'Visitas y actas'], ['adicionales', 'Adicionales'], ['cobros', 'Certificaciones y cobros'], ['documentos', 'Documentos']
];
const TIPOS = { factura: ['Factura de proveedor', 'facturas'], albaran: ['Albarán', 'pedidos'], oferta: ['Oferta de industrial', 'ofertas'], acta: ['Acta de visita', 'actas'], adicional: ['Adicional o imprevisto', 'adicionales'], documento: ['Documento de obra', 'documentos'] };
const CAMPOS = {
  factura: [['industrial', 'Industrial o proveedor', 'ind'], ['numero', 'N.º de factura'], ['fecha', 'Fecha', 'date'], ['vencimiento', 'Vencimiento', 'date'], ['concepto', 'Concepto'], ['capitulo', 'Capítulo del presupuesto', 'cap'], ['base', 'Base imponible (€)', 'num'], ['iva', 'IVA (€)', 'num'], ['total', 'Total (€)', 'num'], ['obs', 'Observaciones']],
  albaran: [['industrial', 'Industrial o proveedor', 'ind'], ['numero', 'N.º de albarán'], ['fecha', 'Fecha', 'date'], ['concepto', 'Material o trabajo'], ['capitulo', 'Capítulo del presupuesto', 'cap'], ['base', 'Importe (€), si aparece', 'num'], ['obs', 'Observaciones']],
  oferta: [['lote', 'Lote o partida'], ['industrial', 'Industrial', 'ind'], ['fecha', 'Fecha de la oferta', 'date'], ['importe', 'Importe sin IVA (€)', 'num'], ['plazo_semanas', 'Plazo (semanas)', 'num'], ['validez', 'Validez'], ['incluye', 'Incluye'], ['no_incluye', 'No incluye']],
  acta: [['fecha', 'Fecha de la visita', 'date'], ['asistentes', 'Asistentes'], ['resumen', 'Resumen', 'area'], ['observaciones', 'Observaciones (una por línea)', 'area'], ['tareas', 'Tareas (una por línea: tarea ; responsable ; plazo ; prioridad)', 'area']],
  adicional: [['descripcion', 'Descripción'], ['solicitado_por', 'Solicitado por'], ['fecha', 'Fecha', 'date'], ['coste', 'Coste para la empresa (€)', 'num'], ['venta', 'Precio de venta al cliente (€)', 'num'], ['plazo', 'Días de plazo que añade', 'num'], ['obs', 'Observaciones']],
  documento: [['doc', 'Nombre del documento'], ['estado', 'Estado'], ['fecha', 'Fecha', 'date'], ['vence', 'Vence', 'date'], ['resp', 'Responsable']]
};

const pf = () => S.perfil;
const ver = m => C.puedeVer(pf(), m), edit = m => C.puedeEditar(pf(), m);
const perfilObj = () => C.PERFILES.find(p => p.id === S.perfil) || C.PERFILES[0];
const conDinero = () => ver('facturas') || ver('cobros');
const misObras = () => C.obrasDe(pf(), S.d.obras);
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600); }
function guardaLocal() { try { localStorage.setItem('ctc_local', JSON.stringify({ regs: S.regs, cambios: S.cambios })); } catch (e) {} }
function recalcular() { S.d = C.fusionar(S.base, S.regs, S.cambios); }

/* ---------- Inicio ---------- */
function semaforo(o, avs) {
  const altas = avs.filter(a => a.obra === o.codigo && a.nivel === 'alta').length;
  if (o.retraso >= 14 || altas >= 3) return ['rojo', 'Atención'];
  if (o.retraso > 0 || altas > 0) return ['amb', 'Vigilar'];
  return ['ok', 'En plazo'];
}
function tarjetaObra(o, avs) {
  const [c, t] = semaforo(o, avs), k = C.cifras(o);
  return `<button class="ob" data-obra="${esc(o.codigo)}"><div class="cab"><span class="letra">${esc(o.codigo)}</span><span class="n"><b>${esc(o.nombre)}</b><span>${esc(o.cliente)} · ${esc(o.tipo)}</span></span><span class="sem ${c}">${t}</span></div>
  <div class="prog"><span style="width:${o.avance}%"></span></div>
  <div class="datos"><span>Avance <b>${o.avance} %</b></span><span>Fin <b>${fecha(o.fin)}</b></span>${o.retraso ? `<span>Retraso <b>${o.retraso} días</b></span>` : ''}${conDinero() ? `<span>Margen <b>${eur(k.margen)}</b></span>` : `<span>${esc(o.fase)}</span>`}</div></button>`;
}
function itemAviso(a) {
  return `<button class="av ${a.nivel}" data-av-obra="${esc(a.obra || '')}" data-av-ap="${esc(a.apartado)}"><span class="s"></span><span><b>${esc(a.titulo)}</b><p>${esc(a.detalle)}</p></span>${a.obra ? `<span class="o">Obra ${esc(a.obra)}</span>` : '<span class="o">General</span>'}</button>`;
}
function vInicio() {
  const obras = misObras(), avs = C.avisos(S.d, pf());
  let hero;
  if (conDinero()) {
    const tot = obras.reduce((s, o) => s + o.contratado, 0), mar = obras.reduce((s, o) => s + C.cifras(o).margen, 0), pc = obras.reduce((s, o) => s + C.cifras(o).pendienteCobro, 0);
    const max = Math.max(...obras.map(o => o.contratado));
    hero = `<section class="hero"><div class="et">Cartera contratada en ${obras.length} obras (sin IVA)</div><div class="big">${eur(tot)}</div>
    <div class="tres"><div><b>${eur(mar)}</b><span>Margen previsto · ${(mar / tot * 100).toFixed(1).replace('.', ',')} %</span></div><div><b>${eur(pc)}</b><span>Pendiente de cobro</span></div><div><b>${obras.filter(o => o.retraso > 0).length} de ${obras.length}</b><span>Obras con retraso</span></div></div>
    <div class="barras">${obras.map(o => `<div class="bar"><b>${esc(o.codigo)}</b><div class="pista" title="Contratado ${eur(o.contratado)}" style="width:${o.contratado / max * 100}%"><span class="f" style="width:${o.facturado / o.contratado * 100}%"></span><span class="c" style="width:${o.cobrado / o.contratado * 100}%"></span></div><em>${eur(o.contratado)}</em></div>`).join('')}</div>
    <div class="leyenda"><span><i style="background:rgba(255,255,255,.25)"></i>Contratado</span><span><i style="background:rgba(242,165,65,.55)"></i>Facturado al cliente</span><span><i style="background:#F2A541"></i>Cobrado</span></div></section>`;
  } else {
    const abiertas = obras.reduce((s, o) => s + o.actas.reduce((t, a) => t + a.tareas.filter(x => x.estado === 'Abierta').length, 0), 0);
    hero = `<section class="hero"><div class="et">Tus obras</div><div class="big">${obras.map(o => esc(o.codigo)).join(' · ')}</div>
    <div class="tres"><div><b>${Math.round(obras.reduce((s, o) => s + o.avance, 0) / obras.length)} %</b><span>Avance medio</span></div><div><b>${Math.max(...obras.map(o => o.retraso))} días</b><span>Mayor retraso</span></div><div><b>${abiertas}</b><span>Tareas abiertas</span></div></div>
    <div class="barras">${obras.map(o => `<div class="bar"><b>${esc(o.codigo)}</b><div class="pista"><span class="c" style="width:${o.avance}%"></span></div><em>${o.avance} %</em></div>`).join('')}</div></section>`;
  }
  const cats = [['todo', 'Todo'], ['dinero', 'Dinero'], ['plazos', 'Plazos'], ['documentos', 'Documentación'], ['compras', 'Compras y comercial']];
  const filtrados = avs.filter(a => S.fAv === 'todo' || a.cat === S.fAv || (S.fAv === 'compras' && a.cat === 'comercial'));
  const muestra = S.verTodos ? filtrados : filtrados.slice(0, 6);
  const altas = avs.filter(a => a.nivel === 'alta').length;
  return `<p class="muted peq" style="margin:0 0 10px">Hola, ${esc(perfilObj().nombre)}. Datos de prueba a ${fecha(C.REF)}.</p>${hero}
  <h2>Qué hay que atender (${altas} urgentes)</h2>
  <div class="chips">${cats.map(([k, t]) => `<button class="chip" data-fav="${k}" aria-pressed="${S.fAv === k}">${t}<b>${avs.filter(a => k === 'todo' || a.cat === k || (k === 'compras' && a.cat === 'comercial')).length}</b></button>`).join('')}</div>
  <div class="lista">${muestra.map(itemAviso).join('') || '<div class="vacio">Nada pendiente en este apartado.</div>'}</div>
  ${filtrados.length > 6 ? `<button class="bt sec mas" id="verTodos">${S.verTodos ? 'Ver menos' : `Ver los ${filtrados.length} avisos`}</button>` : ''}
  <h2>${obras.length === S.d.obras.length ? 'Obras en curso' : 'Tus obras'}</h2><div class="lista">${obras.map(o => tarjetaObra(o, avs)).join('')}</div>`;
}

/* ---------- Obras ---------- */
function vObras() {
  const avs = C.avisos(S.d, pf()); const q = S.qOb.toLowerCase();
  const L = misObras().filter(o => (S.fOb === 'todas' || (S.fOb === 'retraso' && o.retraso > 0) || (S.fOb === 'avisos' && avs.some(a => a.obra === o.codigo && a.nivel === 'alta'))) && (!q || (o.nombre + o.cliente + o.direccion + o.codigo).toLowerCase().includes(q)));
  return `<input class="buscar" id="qOb" type="search" placeholder="Buscar obra, cliente o dirección" value="${esc(S.qOb)}">
  <div class="chips">${[['todas', 'Todas'], ['retraso', 'Con retraso'], ['avisos', 'Con avisos urgentes']].map(([k, t]) => `<button class="chip" data-fob="${k}" aria-pressed="${S.fOb === k}">${t}</button>`).join('')}</div>
  <div class="lista">${L.map(o => tarjetaObra(o, avs)).join('') || '<div class="vacio">Ninguna obra coincide con la búsqueda.</div>'}</div>`;
}

/* ---------- Ficha de obra ---------- */
function anillo(p) { const r = 34, c = 2 * Math.PI * r; return `<svg class="anillo" viewBox="0 0 84 84" role="img" aria-label="Avance ${p} %"><circle cx="42" cy="42" r="${r}" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="9"/><circle cx="42" cy="42" r="${r}" fill="none" stroke="#F2A541" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c * p / 100} ${c}" transform="rotate(-90 42 42)"/><text x="42" y="40" text-anchor="middle" fill="#fff" font-size="19" font-weight="800">${p}%</text><text x="42" y="56" text-anchor="middle" fill="#fff" font-size="10" opacity=".8">avance</text></svg>`; }
const adj = x => x.adjunto && x.adjunto.id ? ` <a class="adj" href="/_blob/${esc(x.adjunto.id)}" target="_blank" rel="noopener">Ver archivo</a>` : x.adjunto && x.adjunto.nombre ? ` <span class="tag">${esc(x.adjunto.nombre)}</span>` : '';
const nuevo = x => x.nuevo ? `<span class="tag nuevo">Nuevo · ${esc(x.autor || '')}</span>` : '';
const estTag = e => `<span class="tag ${/vencid|retras|rechaz|bloque/i.test(e) ? 'mal' : /pend|propuest|estudio|curso|abierta|recibida|sin/i.test(e) ? 'ojo' : 'ok'}">${esc(e)}</span>`;

function vObra() {
  const o = S.d.obras.find(x => x.codigo === S.obra);
  if (!o || !misObras().includes(o)) return '<div class="vacio">No tienes acceso a esta obra.</div>';
  const k = C.cifras(o), avs = C.avisos(S.d, pf()).filter(a => a.obra === o.codigo);
  const kp = conDinero() ? `
   <div class="kpi"><span>Contratado (sin IVA)</span><b>${eur(o.contratado)}</b><small>IVA ${o.iva} %</small></div>
   <div class="kpi"><span>Margen previsto</span><b>${eur(k.margen)}</b><small>${k.margenPct.toFixed(1).replace('.', ',')} % sobre la venta</small></div>
   <div class="kpi ${k.desviacion > 0 ? 'mal' : ''}"><span>Coste a fecha</span><b>${eur(o.coste_fecha)}</b><small>${k.desviacion > 0 ? `${eur(k.desviacion)} por encima de lo previsto para su avance` : `${eur(-k.desviacion)} por debajo de lo previsto para su avance`}</small></div>
   <div class="kpi"><span>Coste previsto total</span><b>${eur(o.presupuesto)}</b><small>Queda por gastar ${eur(o.presupuesto - o.coste_fecha)}</small></div>
   <div class="kpi"><span>Facturado al cliente</span><b>${eur(o.facturado)}</b><small>Cobrado ${eur(o.cobrado)}</small></div>
   <div class="kpi ${k.pendienteCobro > 0 ? 'mal' : ''}"><span>Pendiente de cobro</span><b>${eur(k.pendienteCobro)}</b><small>Debemos a proveedores ${eur(k.deudaProv)}</small></div>` : `
   <div class="kpi"><span>Inicio</span><b>${fecha(o.inicio)}</b></div><div class="kpi"><span>Fin previsto</span><b>${fecha(o.fin)}</b></div>
   <div class="kpi ${o.retraso ? 'mal' : ''}"><span>Retraso</span><b>${o.retraso} días</b></div><div class="kpi"><span>Responsable</span><b>${esc(o.responsable)}</b></div>`;
  const aps = APARTADOS.filter(([m]) => ver(m));
  if (!aps.some(([m]) => m === S.apartado)) S.apartado = aps[0][0];
  return `<section class="ficha"><div><span class="cod">OBRA ${esc(o.codigo)} · ${esc(o.tipo.toUpperCase())}</span><h1>${esc(o.nombre)}</h1><p>${esc(o.cliente)}<br>${esc(o.direccion)}<br>Fase: ${esc(o.fase)}${o.retraso ? ` · <b style="color:#F2A541">${o.retraso} días de retraso</b>` : ''}</p></div>${anillo(o.avance)}</section>
  <div class="kpis">${kp}</div>
  ${avs.length ? `<h2>Avisos de esta obra (${avs.length})</h2><div class="lista">${avs.slice(0, 3).map(itemAviso).join('')}</div>` : ''}
  <div class="tabs"><div class="chips">${aps.map(([m, t]) => `<button class="chip" data-ap="${m}" aria-pressed="${S.apartado === m}">${t}</button>`).join('')}</div></div>
  <div id="apartado">${APS[S.apartado](o)}</div>`;
}

const APS = {
  presupuestos(o) {
    const din = conDinero();
    return `<h3>Coste por capítulo</h3>${din ? o.costes_capitulo.map(c => `<div class="cap"><div class="l1"><b>${esc(c.capitulo)}</b><span>${eur(c.coste)} de ${eur(c.presupuestado)}</span></div><div class="pista"><span class="${c.coste > c.presupuestado ? 'sobre' : ''}" style="width:${Math.min(100, c.coste / c.presupuestado * 100)}%"></span></div><div class="peq muted">${c.pct.toString().replace('.', ',')} % consumido · ${c.pendiente >= 0 ? `quedan ${eur(c.pendiente)}` : `superado en ${eur(-c.pendiente)}`}${c.sin_factura ? ` · incluye ${eur(c.sin_factura)} sin factura` : ''}</div></div>`).join('')
      : o.capitulos.map(c => `<div class="fila"><b>${esc(c.nombre)}</b></div>`).join('')}
    ${din && o.sin_factura.length ? `<h3>Gastos sin factura</h3><div class="lista">${o.sin_factura.map(s => `<div class="fila"><div class="l1"><b>${esc(s.concepto)}</b><span class="imp">${eur(s.importe)}</span></div><div class="l2">${esc(s.capitulo)}</div></div>`).join('')}</div>` : ''}
    <h3>Datos de la obra</h3><div class="fila"><table><tbody>
    <tr><td>Superficie</td><td class="n">${esc(o.superficie)} m²</td></tr><tr><td>Licencia o comunicación</td><td class="n">${esc(o.licencia)}</td></tr><tr><td>Inicio y fin previsto</td><td class="n">${fecha(o.inicio)} – ${fecha(o.fin)}</td></tr>
    <tr><td>Responsable</td><td class="n">${esc(o.responsable)}</td></tr><tr><td>Cliente</td><td class="n">${esc(o.cliente)} (${esc(o.tipo_cliente)})</td></tr><tr><td>Teléfono</td><td class="n">${esc(o.cliente_tel)}</td></tr><tr><td>Correo</td><td class="n">${esc(o.cliente_email)}</td></tr></tbody></table>
    <p class="peq muted" style="margin:10px 0 0">${esc(o.observaciones)}</p></div>`;
  },
  planning(o) {
    const e = edit('planning');
    return `<div class="lista" style="margin-top:8px">${o.planning.map((t, i) => `<div class="fila"><div class="l1"><b>${esc(t.tarea)}</b>${estTag(t.fin < C.REF && t.estado !== 'Hecho' ? 'Fuera de plazo' : t.estado)}</div>
      <div class="l2">${esc(t.quien)} · ${fecha(t.inicio)} – ${fecha(t.fin)}${t.nota ? ' · ' + esc(t.nota) : ''}</div><div class="prog"><span style="width:${t.avance}%"></span></div><div class="peq muted">${t.avance} % hecho</div>
      ${e && t.estado !== 'Hecho' ? `<div class="acc"><button class="bt sec peq" data-pl="${i}" data-pl-av="${Math.min(100, t.avance + 10)}">+10 % de avance</button><button class="bt peq" data-pl="${i}" data-pl-av="100">Marcar terminada</button></div>` : ''}</div>`).join('')}</div>`;
  },
  ofertas(o) {
    const lotes = [...new Set(o.ofertas.map(x => x.lote))];
    if (!lotes.length) return '<div class="vacio">No hay ofertas registradas.</div>';
    return lotes.map(l => { const of = o.ofertas.filter(x => x.lote === l), min = Math.min(...of.map(x => x.importe));
      return `<h3>${esc(l)}</h3><div class="lista">${of.map(x => `<div class="fila"><div class="l1"><b>${esc(x.industrial)}</b><span class="imp">${eur(x.importe)}</span></div>
      <div class="l2">${x.plazo_semanas ? x.plazo_semanas + ' semanas · ' : ''}${x.validez ? 'validez ' + esc(x.validez) + ' · ' : ''}${fecha(x.fecha_oferta)}<br>Incluye: ${esc(x.incluye || '—')}<br>No incluye: ${esc(x.no_incluye || '—')}</div>
      ${estTag(x.estado)}${x.importe === min && of.length > 1 ? '<span class="tag ok">La más barata</span>' : ''}${nuevo(x)}${adj(x)}</div>`).join('')}</div>`; }).join('');
  },
  pedidos(o) {
    return `<div class="lista" style="margin-top:8px">${o.pedidos.map(p => `<div class="fila"><div class="l1"><b>${esc(p.concepto)}</b><span class="imp">${p.base ? eur(p.base) : ''}</span></div>
      <div class="l2">${esc(p.id)} · ${esc(p.industrial)}<br>Pedido ${fecha(p.fecha_pedido)} · Albarán ${esc(p.albaran || 'sin albarán')} ${p.fecha_albaran ? '(' + fecha(p.fecha_albaran) + ')' : ''} · Factura ${esc(p.factura || '—')}${p.obs ? '<br>' + esc(p.obs) : ''}</div>
      ${estTag(p.situacion)}${nuevo(p)}${adj(p)}</div>`).join('')}</div>`;
  },
  facturas(o) {
    const e = edit('facturas'), rep = {};
    S.d.obras.forEach(ob => ob.facturas.forEach(f => { const k = f.industrial + '|' + f.numero; rep[k] = (rep[k] || 0) + 1; }));
    const ped = Object.fromEntries(o.pedidos.filter(p => p.factura).map(p => [p.factura, p]));
    const tot = o.facturas.reduce((s, f) => s + f.total, 0), pend = o.facturas.filter(f => f.estado !== 'Pagada').reduce((s, f) => s + f.total, 0);
    return `<p class="peq muted">${o.facturas.length} facturas · ${eur(tot)} con IVA · pendiente de pagar ${eur(pend)}</p><div class="lista">${o.facturas.slice().reverse().map(f => {
      const t = [];
      if (rep[f.industrial + '|' + f.numero] > 1) t.push('<span class="tag mal">Número repetido</span>');
      if (Math.abs(f.base + f.iva - f.total) > 0.5) t.push('<span class="tag mal">Total mal sumado</span>');
      if (f.obra_real && f.obra_real !== o.codigo) t.push(`<span class="tag mal">Es de la obra ${esc(f.obra_real)}</span>`);
      if (ped[f.numero] && /sin albar/i.test(ped[f.numero].situacion)) t.push('<span class="tag mal">Sin albarán</span>');
      const venc = f.estado !== 'Pagada' && f.vencimiento && f.vencimiento < C.REF;
      return `<div class="fila"><div class="l1"><b>${esc(f.industrial)}</b><span class="imp">${eur(f.total)}</span></div>
      <div class="l2">${esc(f.numero)} · ${fecha(f.fecha)} · ${esc(f.concepto)}<br>Base ${eur(f.base)} + IVA ${eur(f.iva)} · ${esc(f.capitulo)} · vence ${fecha(f.vencimiento)}${f.fecha_pago ? ' · pagada el ' + fecha(f.fecha_pago) : ''}${f.obs ? '<br>' + esc(f.obs) : ''}</div>
      ${estTag(venc ? 'Vencida' : f.estado)}${t.join('')}${nuevo(f)}${adj(f)}
      ${e && f.estado !== 'Pagada' && !t.length ? `<div class="acc"><button class="bt sec peq" data-pagar="${esc(o.codigo + '-' + f.numero + '-' + f.fecha)}">Marcar pagada</button></div>` : ''}</div>`; }).join('')}</div>`;
  },
  actas(o) {
    const e = edit('actas');
    return `${e ? '<button class="bt nar mas" id="nuevaActa">Nueva acta por voz, audio o texto</button>' : ''}
    ${o.mensajes && o.mensajes.length ? `<h3>Mensajes y audios recibidos</h3><div class="lista">${o.mensajes.map(m => `<details class="fila"><summary><b>${esc(m.titulo)}</b> <span class="muted peq">${fecha(m.fecha)}</span></summary><p class="l2">${esc(m.texto)}</p>${e ? `<button class="bt sec peq" data-msg="${esc(m.texto)}">Convertir en acta con Claude</button>` : ''}</details>`).join('')}</div>` : ''}
    <h3>Actas de visita</h3><div class="lista">${o.actas.slice().reverse().map(a => `<div class="fila"><div class="l1"><b>Visita del ${fecha(a.fecha)}</b>${nuevo(a)}</div><div class="l2">${esc(a.asistentes)}</div>
      <p style="margin:8px 0;font-size:14px">${esc(a.resumen)}</p>${a.observaciones.length ? `<ul class="l2" style="padding-left:18px;margin:0 0 6px">${a.observaciones.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${a.tareas.map((t, i) => `<label class="tarea ${t.estado === 'Cerrada' ? 'hecha' : ''}"><input type="checkbox" ${t.estado === 'Cerrada' ? 'checked' : ''} ${e ? '' : 'disabled'} data-tarea="${esc(o.codigo + '-' + a.key + '-' + i)}"><span>${esc(t.descripcion)}<br><small class="muted">${esc(t.responsable)}${t.plazo ? ' · plazo ' + fecha(t.plazo) : ''} · prioridad ${esc(t.prioridad || 'Media').toLowerCase()}</small></span></label>`).join('')}${adj(a)}</div>`).join('')}</div>`;
  },
  adicionales(o) {
    const e = edit('adicionales');
    return `<div class="lista" style="margin-top:8px">${o.adicionales.map(a => `<div class="fila"><div class="l1"><b>${esc(a.descripcion)}</b><span class="imp">${eur(a.venta)}</span></div>
      <div class="l2">${esc(a.id)} · ${fecha(a.fecha)} · lo pide ${esc(a.solicitado_por)} · coste ${eur(a.coste)} · margen ${eur(a.venta - a.coste)}${a.plazo ? ' · +' + a.plazo + ' días' : ''}${a.obs ? '<br>' + esc(a.obs) : ''}${a.cambio ? `<br>Cambio registrado por ${esc(a.cambio.perfil)} el ${fecha(a.cambio.fecha)}` : ''}</div>
      ${estTag(a.estado)}${nuevo(a)}${adj(a)}
      ${e && !['Aprobado', 'Rechazado'].includes(a.estado) ? `<div class="acc"><button class="bt peq" data-ad="${esc(a.id)}" data-ad-v="Aprobado">Aprobado por escrito</button><button class="bt sec peq" data-ad="${esc(a.id)}" data-ad-v="Rechazado">Rechazado</button></div>` : ''}</div>`).join('') || '<div class="vacio">Sin adicionales.</div>'}</div>`;
  },
  cobros(o) {
    const e = edit('cobros');
    return `<p class="peq muted">Facturado ${eur(o.facturado)} · cobrado ${eur(o.cobrado)} (importes sin IVA)</p><div class="lista">${o.certificaciones.map(c => { const venc = !c.fecha_cobro && c.vencimiento < C.REF;
      return `<div class="fila"><div class="l1"><b>${esc(c.concepto)}</b><span class="imp">${eur(c.total)}</span></div><div class="l2">${esc(c.id)} · emitida ${fecha(c.fecha)} · vence ${fecha(c.vencimiento)} · base ${eur(c.base)} + IVA ${c.iva_pct} %</div>
      ${estTag(c.fecha_cobro ? 'Cobrada el ' + fecha(c.fecha_cobro) : venc ? 'Vencida sin cobrar' : 'Pendiente de cobro')}
      ${e && !c.fecha_cobro ? `<div class="acc"><button class="bt sec peq" data-cobrar="${esc(c.id)}">Marcar cobrada</button>${venc ? `<button class="bt sec peq" data-recl="${esc(c.id)}">Copiar recordatorio al cliente</button>` : ''}</div>` : ''}</div>`; }).join('')}</div>`;
  },
  documentos(o) {
    const sub = (S.d.subcontratas || []).filter(s => s.obra === o.codigo);
    return `<div class="lista" style="margin-top:8px">${o.documentos.map(x => `<div class="fila"><div class="l1"><b>${esc(x.doc)}</b>${estTag(x.estado)}</div><div class="l2">${fecha(x.fecha)}${x.vence ? ' · vence ' + fecha(x.vence) : ''} · ${esc(x.resp)}</div>${nuevo(x)}${adj(x)}</div>`).join('')}</div>
    ${sub.length ? `<h3>Documentación de subcontratas</h3><div class="lista">${sub.map(s => `<div class="fila"><b>${esc(s.industrial)}</b><div>
      <span class="tag ${s.seguridad === 'No' ? 'mal' : 'ok'}">Seguridad ${s.seguridad === 'No' ? 'sin firmar' : 'firmada'}</span><span class="tag ${s.seguro < C.REF ? 'mal' : s.seguro <= C.sumaDias(C.REF, 45) ? 'ojo' : 'ok'}">Seguro RC hasta ${fecha(s.seguro)}</span><span class="tag ${s.tc2 === 'Pendiente' ? 'ojo' : 'ok'}">TC2 ${s.tc2.toLowerCase()}</span><span class="tag ok">REA ${s.rea.toLowerCase()}</span></div></div>`).join('')}</div>` : ''}`;
  }
};

/* ---------- Añadir con Claude ---------- */
function nuevoBorrador(extra) { const o = (S.obra && misObras().some(x => x.codigo === S.obra)) ? S.obra : misObras()[0].codigo; S.b = { obra: o, tipo: '', texto: '', archivo: null, campos: null, avisoObra: null, dudas: [], pensando: false, error: '', ...extra }; }
function tiposPermitidos() { return Object.entries(TIPOS).filter(([, v]) => edit(v[1])); }
function vAnadir() {
  if (!S.b) nuevoBorrador();
  const b = S.b, tp = tiposPermitidos();
  if (!tp.length) return '<div class="vacio">Tu perfil puede consultar, pero no añadir documentos.</div>';
  const obr = misObras();
  return `<h2 style="margin-top:4px">Añadir a una obra</h2><p class="muted peq" style="margin-top:-4px">Adjunta una factura, un albarán, una oferta o una foto, o dicta lo que has visto en la obra. Claude lo lee, lo clasifica y tú lo revisas antes de guardar.</p>
  <div class="paso"><h3><i>1</i>Obra y tipo</h3><div class="dos"><div><label class="c" for="bObra">Obra</label><select class="campo" id="bObra">${obr.map(o => `<option value="${esc(o.codigo)}" ${o.codigo === b.obra ? 'selected' : ''}>${esc(o.codigo)} · ${esc(o.nombre)}</option>`).join('')}</select></div>
  <div><label class="c" for="bTipo">Tipo</label><select class="campo" id="bTipo"><option value="">Automático (Claude)</option>${tp.map(([k, v]) => `<option value="${k}" ${b.tipo === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></div></div></div>
  <div class="paso"><h3><i>2</i>Documento, foto o voz</h3><div class="entradas">
   <label class="entrada ${b.archivo ? 'on' : ''}"><span>${b.archivo ? esc(b.archivo.name) : 'Adjuntar archivo o foto'}<small>${b.archivo ? Math.round(b.archivo.size / 1024) + ' KB · toca para cambiar' : 'PDF, imagen o texto'}</small></span><input type="file" id="bArchivo" accept="application/pdf,image/jpeg,image/png,image/webp,.txt,text/plain"></label>
   ${S.dict ? `<button class="entrada mic" id="bMic" type="button"><span>Dictar por voz<small>Habla y se escribe abajo</small></span></button>` : `<div class="entrada" style="cursor:default"><span>Audio de WhatsApp<small>Pega abajo su transcripción</small></span></div>`}</div>
   <label class="c" for="bTexto">Texto (dictado, mensaje o transcripción de un audio)</label><textarea class="campo" id="bTexto" placeholder="Ejemplo: Visita a la obra B. El baño principal sigue con humedad…">${esc(b.texto)}</textarea><div class="peq muted" id="bParcial"></div>
   <div class="acc" style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">${S.sample ? `<button class="bt nar" id="bLeer" ${b.pensando ? 'disabled' : ''}>Leer con Claude</button>` : ''}<button class="bt sec" id="bMano">Rellenar a mano</button></div>
   ${b.pensando ? '<div class="pensando">Claude está leyendo el documento…</div>' : ''}${b.error ? `<div class="alerta">${esc(b.error)}</div>` : ''}
   ${!S.sample ? '<p class="peq muted">La lectura automática con Claude se activa al abrir la aplicación en Claude con tu cuenta.</p>' : ''}</div>
  ${b.campos ? formulario() : ''}`;
}
function formulario() {
  const b = S.b, o = S.d.obras.find(x => x.codigo === b.obra), defs = CAMPOS[b.tipo];
  const campo = ([k, l, t]) => { const v = b.campos[k] ?? ''; const id = 'f_' + k;
    if (t === 'area') return `<div style="grid-column:1/-1"><label class="c" for="${id}">${l}</label><textarea class="campo" id="${id}" data-f="${k}">${esc(v)}</textarea></div>`;
    if (t === 'cap') return `<div style="grid-column:1/-1"><label class="c" for="${id}">${l}</label><select class="campo" id="${id}" data-f="${k}"><option value="">Sin asignar</option>${o.capitulos.map(c => `<option ${c.nombre === v ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></div>`;
    const ancho = ['concepto', 'industrial', 'descripcion', 'doc', 'obs', 'incluye', 'no_incluye', 'lote', 'asistentes'].includes(k) ? 'grid-column:1/-1' : '';
    return `<div style="${ancho}"><label class="c" for="${id}">${l}</label><input class="campo" id="${id}" data-f="${k}" ${t === 'date' ? 'type="date"' : t === 'num' ? 'inputmode="decimal"' : ''} ${t === 'ind' ? 'list="listaInd"' : ''} value="${esc(v)}"></div>`; };
  return `<div class="paso"><h3><i>3</i>Revisa y guarda · ${esc(TIPOS[b.tipo][0])} · obra ${esc(b.obra)}</h3>
  ${b.avisoObra ? `<div class="alerta">${esc(b.avisoObra)} <button class="bt sec peq" id="bCambiarObra" style="margin-top:6px">Guardar en la obra ${esc(b.obraSugerida)}</button></div>` : ''}
  ${b.dudas && b.dudas.length ? `<div class="alerta ok">Claude indica: ${b.dudas.map(esc).join(' · ')}</div>` : ''}
  <div class="dos">${defs.map(campo).join('')}</div><datalist id="listaInd">${S.d.industriales.map(i => `<option value="${esc(i.nombre)}">`).join('')}</datalist>
  <div id="comprob">${comprobaciones()}</div>
  <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap"><button class="bt" id="bGuardar">Guardar en la obra ${esc(b.obra)}</button><button class="bt sec" id="bDescartar">Descartar</button></div></div>`;
}
function comprobaciones() {
  const b = S.b, x = b.campos || {}, L = [];
  if (b.tipo === 'factura') {
    S.d.obras.forEach(o => o.facturas.forEach(f => { if (x.numero && f.numero === x.numero && f.industrial.toLowerCase() === String(x.industrial || '').toLowerCase()) L.push(`Ya existe la factura ${f.numero} de ${f.industrial} en la obra ${o.codigo} (${eur(f.total)}). Puede estar repetida.`); }));
    const ba = C.num(x.base), iv = C.num(x.iva), to = C.num(x.total);
    if (x.total !== '' && x.total != null && x.base !== '' && Math.abs(ba + iv - to) > 0.5) L.push(`Base + IVA = ${eur(C.r2(ba + iv))}, pero el total indica ${eur(to)}.`);
    if (!x.capitulo) L.push('Asigna un capítulo para que el coste se sume al control de la obra.');
  }
  if (['factura', 'albaran', 'oferta'].includes(b.tipo) && x.industrial && !S.d.industriales.some(i => i.nombre.toLowerCase() === String(x.industrial).toLowerCase())) L.push(`${x.industrial} no está en el listado de industriales.`);
  if (b.tipo === 'adicional' && x.venta) L.push(`Margen del adicional: ${eur(C.num(x.venta) - C.num(x.coste))}. Recuerda pedir la aprobación por escrito antes de ejecutarlo.`);
  if (b.tipo === 'oferta' && x.lote) { const o = S.d.obras.find(y => y.codigo === b.obra); const otras = o.ofertas.filter(f => f.lote.toLowerCase() === String(x.lote).toLowerCase()); if (otras.length) L.push(`Hay ${otras.length} ofertas más para este lote; la más barata es de ${eur(Math.min(...otras.map(f => f.importe)))}.`); }
  return L.map(t => `<div class="alerta ${/Margen|Hay \d/.test(t) ? 'ok' : ''}">${esc(t)}</div>`).join('') || (b.tipo === 'factura' ? '<div class="alerta ok">Sin errores detectados: número no repetido y total correcto.</div>' : '');
}
function camposVacios(t) { return Object.fromEntries(CAMPOS[t].map(([k]) => [k, ''])); }

async function leerPdf(file) {
  if (!window.pdfjsLib) {
    const v = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
    const carga = src => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ko(new Error('No se pudo cargar el lector de PDF')); document.head.appendChild(s); });
    await carga(v + 'pdf.worker.min.js'); await carga(v + 'pdf.min.js');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = v + 'pdf.worker.min.js';
  }
  const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  let texto = ''; const imgs = [];
  for (let i = 1; i <= Math.min(pdf.numPages, 3); i++) {
    const p = await pdf.getPage(i); const tc = await p.getTextContent(); texto += tc.items.map(t => t.str).join(' ') + '\n';
    if (i <= 2) { const vp = p.getViewport({ scale: 1.6 }); const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; await p.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise; imgs.push(await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.85))); }
  }
  return { texto: texto.slice(0, 12000), imgs };
}
async function leerConClaude() {
  const b = S.b; b.texto = $('#bTexto').value; b.error = '';
  if (!b.archivo && !b.texto.trim()) { b.error = 'Adjunta un archivo o escribe un texto para que Claude lo lea.'; return pintar(); }
  b.pensando = true; pintar();
  try {
    let texto = b.texto, imgs = [];
    const lim = await S.sample.limits().catch(() => null), puedeImg = !!(lim && lim.images);
    if (b.archivo) {
      if (b.archivo.type === 'application/pdf') { const r = await leerPdf(b.archivo); texto = r.texto + '\n' + texto; if (puedeImg) imgs = r.imgs; }
      else if (b.archivo.type.startsWith('image/')) { if (puedeImg) imgs = [b.archivo]; else throw { code: 'images_unavailable' }; }
      else texto = (await b.archivo.text()).slice(0, 12000) + '\n' + texto;
    }
    if (lim && lim.images) imgs = imgs.slice(0, lim.images.maxCount);
    const obras = S.d.obras.map(o => `${o.codigo} · ${o.nombre} · cliente ${o.cliente} · ${o.direccion} · capítulos: ${o.capitulos.map(c => c.nombre).join(' | ')}`).join('\n');
    const prompt = `Eres el asistente de administración de la constructora CTC 2000 (Valencia). Lee el documento o texto que te paso y extrae sus datos para registrarlo en la aplicación de gestión de obras.

OBRAS EN CURSO:
${obras}

INDUSTRIALES CONOCIDOS: ${S.d.industriales.map(i => i.nombre).join(', ')}

Obra elegida por el usuario: ${b.obra}. Tipo elegido: ${b.tipo || 'detectar'}.
Hoy es ${new Date().toLocaleDateString('es-ES')}.

Responde SOLO con un objeto JSON con esta forma:
{"tipo":"factura|albaran|oferta|acta|adicional|documento","obra_mencionada":"letra de la obra que cite el documento por su dirección, cliente o nombre, o null","campos":{...},"dudas":["frases breves con lo que no está claro"]}

Campos según el tipo:
- factura: industrial, numero, fecha, vencimiento, concepto, capitulo (elige el capítulo de la obra que mejor encaje), base, iva, total, obs
- albaran: industrial, numero, fecha, concepto, capitulo, base, obs
- oferta: lote, industrial, fecha, importe, plazo_semanas, validez, incluye, no_incluye
- acta: fecha, asistentes, resumen, observaciones (lista de frases), tareas (lista de objetos {descripcion, responsable, plazo, prioridad})
- adicional: descripcion, solicitado_por, fecha, coste, venta, plazo, obs
- documento: doc, estado, fecha, vence, resp

Reglas: fechas en formato AAAA-MM-DD; importes como números con punto decimal y sin símbolo; copia los importes tal como aparecen aunque no cuadren (no los corrijas, avisa en dudas); no inventes datos: si algo no aparece, deja "". En las actas, redacta en español de España, claro y profesional; los responsables de las tareas deben ser uno de estos: Dirección, Administración, Oficina técnica, Aparejador, Jefe de obra 1, Jefe de obra 2, Jefe de obra 3; prioridad Alta, Media o Baja.

DOCUMENTO O TEXTO:
"""
${texto.trim() || '(solo imagen adjunta)'}
"""`;
    const r = await S.sample.json(prompt, imgs.length ? { images: imgs } : {});
    const tipo = TIPOS[r && r.tipo] && edit(TIPOS[r.tipo][1]) ? r.tipo : (b.tipo || 'documento');
    const c = { ...camposVacios(tipo), ...(r.campos || {}) };
    if (tipo === 'acta') {
      c.observaciones = Array.isArray(c.observaciones) ? c.observaciones.join('\n') : c.observaciones || '';
      c.tareas = Array.isArray(c.tareas) ? c.tareas.map(t => [t.descripcion, t.responsable, t.plazo, t.prioridad].map(v => v || '').join(' ; ')).join('\n') : c.tareas || '';
      if (!c.fecha) c.fecha = hoy();
    }
    Object.keys(c).forEach(k => { if (c[k] == null) c[k] = ''; else if (typeof c[k] !== 'string') c[k] = String(c[k]); });
    b.tipo = tipo; b.campos = c; b.dudas = Array.isArray(r.dudas) ? r.dudas.slice(0, 4).map(String) : [];
    const om = r.obra_mencionada && String(r.obra_mencionada).trim().toUpperCase();
    b.avisoObra = om && om !== b.obra && misObras().some(o => o.codigo === om) ? `El documento parece ser de la obra ${om}, no de la ${b.obra}.` : null; b.obraSugerida = om;
  } catch (e) {
    b.error = e && e.code === 'not_granted' ? 'No se ha dado permiso para usar Claude. Puedes rellenarlo a mano.' : e && e.code === 'images_unavailable' ? 'En este dispositivo Claude no puede leer imágenes. Escribe el texto o rellénalo a mano.' : e && e.code === 'rate_limited' ? 'Se ha alcanzado el límite de uso de Claude. Inténtalo más tarde o rellénalo a mano.' : 'Claude no ha podido leer el documento. Revisa el archivo o rellénalo a mano.';
  }
  b.pensando = false; pintar();
}
const hoy = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

async function guardarRegistro() {
  const b = S.b, x = { ...b.campos };
  if (b.tipo === 'acta') {
    x.observaciones = String(x.observaciones || '').split('\n').map(s => s.trim()).filter(Boolean);
    x.tareas = String(x.tareas || '').split('\n').map(s => s.trim()).filter(Boolean).map(l => { const [descripcion, responsable, plazo, prioridad] = l.split(';').map(s => (s || '').trim()); return { descripcion, responsable, plazo: /^\d{4}-\d{2}-\d{2}$/.test(plazo) ? plazo : '', prioridad: prioridad || 'Media' }; });
  }
  if (b.tipo === 'factura' && !x.numero) { toast('Falta el número de factura'); return; }
  S.ocupado = true; $('#bGuardar').disabled = true; $('#bGuardar').textContent = 'Guardando…';
  const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  let adjunto = null;
  if (b.archivo) {
    adjunto = { nombre: b.archivo.name, tipo: b.archivo.type };
    if (S.assets) { try { const a = await S.assets.upload(b.archivo); adjunto.id = a.id; } catch (e) { toast('El archivo no se ha podido subir; se guardan los datos.'); } }
  }
  const reg = { id, tipo: b.tipo, obra: b.obra, datos: x, adjunto, perfil: perfilObj().nombre, creado: new Date().toISOString() };
  try {
    if (S.db) await S.db.collection('registros').doc(id).set(reg);
    if (!S.regs.some(r => r.id === id)) S.regs.push(reg);
    if (!S.db) guardaLocal();
    recalcular(); toast(`Guardado en la obra ${b.obra}: ${TIPOS[b.tipo][0].toLowerCase()}`);
    S.obra = b.obra; S.apartado = TIPOS[b.tipo][1]; S.b = null; S.ocupado = false; location.hash = 'obra-' + b.obra.toLowerCase();
  } catch (e) {
    S.ocupado = false; toast(e && e.code === 'quota_exceeded' ? 'La base de datos está llena.' : 'No se ha podido guardar. Inténtalo de nuevo.'); pintar();
  }
}

async function cambiar(k, v) {
  const key = C.clave(k), val = { v, perfil: perfilObj().nombre, fecha: hoy() };
  S.cambios[key] = val; recalcular(); pintar();
  try { if (S.db) await S.db.collection('cambios').doc(key).set(val); else guardaLocal(); toast('Cambio guardado'); }
  catch (e) { toast('No se ha podido guardar el cambio'); }
}

/* ---------- Compras ---------- */
function vCompras() {
  const tabs = [['peticiones', 'Petición P-2026-114', 'ofertas'], ['industriales', 'Industriales', 'industriales'], ['precios', 'Base de precios', 'industriales'], ['subcontratas', 'Subcontratas', 'documentos']].filter(t => ver(t[2]));
  if (!tabs.length) return '<div class="vacio">Tu perfil no tiene acceso a compras.</div>';
  if (!tabs.some(t => t[0] === S.compras)) S.compras = tabs[0][0];
  const cab = `<div class="chips">${tabs.map(([k, t]) => `<button class="chip" data-com="${k}" aria-pressed="${S.compras === k}">${t}</button>`).join('')}</div>`;
  const d = S.d;
  if (S.compras === 'peticiones') {
    const P = d.peticiones_P114, resp = P.filter(p => p.estado === 'Respondida').length, sin = P.filter(p => p.estado === 'Sin respuesta').length;
    const venta = d.lotes114.reduce((s, l) => s + l.venta, 0);
    return cab + `<p class="muted peq">Presupuesto de Presto en ${d.lotes114.length} lotes · venta ${eur(venta)} · ${P.length} peticiones enviadas: ${resp} respondidas, ${sin} sin respuesta.</p><div class="lista">${d.lotes114.map(l => {
      const ps = P.filter(p => p.lote === l.lote), ofs = ps.filter(p => p.importe), min = ofs.length ? Math.min(...ofs.map(p => p.importe)) : null;
      return `<div class="fila"><div class="l1"><b>${esc(l.lote)} · ${esc(l.desc)}</b><span class="imp">${eur(l.venta)}</span></div>
      <div class="l2">${min ? `Mejor oferta ${eur(min)} · margen ${eur(l.venta - min)} (${((l.venta - min) / l.venta * 100).toFixed(0)} %)` : 'Sin ofertas todavía'}</div>
      ${ps.map(p => `<div class="tarea" style="justify-content:space-between"><span>${esc(p.industrial)}<br><small class="muted">enviada ${fecha(p.enviada)}${p.estado === 'Sin respuesta' ? ' · ' + C.dias(p.enviada, C.REF) + ' días sin respuesta' : ''}</small></span><span style="text-align:right">${p.importe ? `<b>${eur(p.importe)}</b><br>` : ''}${estTag(p.estado)}</span></div>`).join('')}
      ${ps.some(p => p.estado === 'Sin respuesta') && edit('ofertas') ? `<div class="acc"><button class="bt sec peq" data-recor="${esc(l.lote)}">Copiar recordatorio a quien no ha respondido</button></div>` : ''}</div>`; }).join('')}</div>`;
  }
  if (S.compras === 'industriales') {
    const q = S.qInd.toLowerCase(), L = d.industriales.filter(i => !q || (i.nombre + i.oficio + i.contacto).toLowerCase().includes(q));
    return cab + `<input class="buscar" id="qInd" type="search" placeholder="Buscar por nombre u oficio (fontanería, pintura…)" value="${esc(S.qInd)}"><div class="lista">${L.map(i => `<div class="fila"><div class="l1"><b>${esc(i.nombre)}</b><span class="imp" title="Valoración">${'★'.repeat(i.valoracion)}${'☆'.repeat(5 - i.valoracion)}</span></div>
      <div class="l2">${esc(i.oficio)}<br>${esc(i.contacto)} · ${esc(i.telefono)} · ${esc(i.email)}<br>Responde en ${i.dias_respuesta} días de media${i.obs ? ' · ' + esc(i.obs) : ''}</div></div>`).join('') || '<div class="vacio">Sin resultados.</div>'}</div>`;
  }
  if (S.compras === 'precios') {
    const q = S.qPre.toLowerCase(), L = d.precios.filter(p => !q || (p.partida + p.cod).toLowerCase().includes(q));
    return cab + `<input class="buscar" id="qPre" type="search" placeholder="Buscar partida (alicatado, pintura, solera…)" value="${esc(S.qPre)}"><div class="lista">${L.slice(0, 60).map(p => `<div class="fila"><div class="l1"><b>${esc(p.partida)}</b><span class="imp">${eur(p.med)}/${esc(p.ud)}</span></div>
      <div class="l2">${esc(p.cod)} · mín. ${eur(p.min)} · máx. ${eur(p.max)} · último ${eur(p.ult)} (${esc(p.ind)}, ${fecha(p.fecha)}) · ${p.n} ofertas</div></div>`).join('')}</div>`;
  }
  const obras = misObras().map(o => o.codigo);
  return cab + obras.map(c => { const L = d.subcontratas.filter(s => s.obra === c); return `<h3>Obra ${esc(c)}</h3><div class="lista">${L.map(s => `<div class="fila"><b>${esc(s.industrial)}</b><div><span class="tag ${s.seguridad === 'No' ? 'mal' : 'ok'}">Seguridad ${s.seguridad === 'No' ? 'sin firmar' : 'firmada'}</span><span class="tag ${s.seguro < C.REF ? 'mal' : s.seguro <= C.sumaDias(C.REF, 45) ? 'ojo' : 'ok'}">Seguro RC ${fecha(s.seguro)}</span><span class="tag ${s.tc2 === 'Pendiente' ? 'ojo' : 'ok'}">TC2 ${s.tc2.toLowerCase()}</span></div></div>`).join('')}</div>`; }).join('');
}

/* ---------- Más ---------- */
function vMas() {
  const tabs = [['propuestas', 'Propuestas comerciales', ver('propuestas')], ['equipo', 'Equipo y permisos', true], ['acerca', 'Datos y conexión', true]].filter(t => t[2]);
  if (!tabs.some(t => t[0] === S.mas)) S.mas = tabs[0][0];
  const cab = `<div class="chips">${tabs.map(([k, t]) => `<button class="chip" data-mas="${k}" aria-pressed="${S.mas === k}">${t}</button>`).join('')}</div>`;
  if (S.mas === 'propuestas') {
    const P = S.d.propuestas, H = S.d.historico, ab = P.filter(p => ['Enviada', 'En negociación'].includes(p.estado));
    const ac = H.filter(h => h.estado === 'Aceptada').length;
    return cab + `<p class="muted peq">${ab.length} propuestas abiertas por ${eur(ab.reduce((s, p) => s + p.importe, 0))} · en 2026 se han aceptado ${ac} de ${H.length} cerradas.</p>
    <div class="lista">${P.map(p => { const n = C.dias(p.ultimo_contacto, C.REF), abierta = ['Enviada', 'En negociación'].includes(p.estado);
      return `<div class="fila"><div class="l1"><b>${esc(p.id)} · ${esc(p.tipo)}</b><span class="imp">${eur(p.importe)}</span></div><div class="l2">${esc(p.cliente)} · enviada ${fecha(p.enviada)} · último contacto ${fecha(p.ultimo_contacto)}</div>${estTag(p.estado)}${abierta && n > 10 ? `<span class="tag mal">${n} días sin respuesta</span>` : ''}</div>`; }).join('')}</div>
    <h3>Histórico 2026</h3><div class="lista">${H.map(h => `<div class="fila"><div class="l1"><b>${esc(h.id)} · ${esc(h.tipo)}</b><span class="imp">${eur(h.importe)}</span></div><div class="l2">${esc(h.cliente)} · cierre ${fecha(h.cierre)}${h.obra ? ' · ' + esc(h.obra) : ''}</div>${estTag(h.estado === 'Aceptada' ? 'Aceptada' : h.estado)}</div>`).join('')}</div>`;
  }
  if (S.mas === 'equipo') {
    const n = { E: 'Editar', V: 'Ver', N: '—' }, nom = { panel: 'Panel de control', presupuestos: 'Presupuestos', planning: 'Planning', ofertas: 'Ofertas', pedidos: 'Pedidos y albaranes', facturas: 'Facturas', actas: 'Visitas y actas', adicionales: 'Adicionales', cobros: 'Certificaciones y cobros', documentos: 'Documentos', industriales: 'Industriales y precios', propuestas: 'Propuestas comerciales' };
    return cab + `<div class="fila"><b>Tu perfil: ${esc(perfilObj().nombre)}</b><div class="l2">${perfilObj().obras === 'todas' ? 'Acceso a todas las obras' : 'Obras asignadas: ' + perfilObj().obras.join(', ')}</div>
    <table style="margin-top:8px"><tbody>${C.MODULOS.map(m => `<tr><td>${nom[m]}</td><td class="n">${n[C.permiso(pf(), m)]}</td></tr>`).join('')}</tbody></table></div>
    <button class="bt sec mas" id="cambiarPerfil">Cambiar de perfil</button><p class="peq muted">Permisos tomados de la hoja «Equipo y permisos». En la versión de prueba cada persona elige su perfil; en una aplicación real se asignaría con su usuario.</p>`;
  }
  return cab + `<div class="fila"><b>Versión de prueba</b><div class="l2">Datos simulados de 6 obras, 35 industriales y 9 propuestas a fecha ${fecha(C.REF)} (carpeta APP-OBRAS-DATOS-PRUEBA). Los nombres, CIF, teléfonos y direcciones son ficticios.</div></div>
  <div class="fila" style="margin-top:10px"><b>Dónde se guardan los cambios</b><div class="l2">${S.local ? 'Solo en este dispositivo: abre la aplicación desde Claude para compartir los datos con el equipo.' : 'En la base de datos compartida de la aplicación: todo el equipo ve los mismos datos al momento.'}<br>Registros añadidos: ${S.regs.length} · cambios de estado: ${Object.keys(S.cambios).length}<br>Lectura con Claude: ${S.sample ? 'disponible' : 'no disponible en esta vista'} · Archivos adjuntos: ${S.assets ? 'se guardan' : 'solo se guarda el nombre'} · Dictado: ${S.dict ? 'disponible' : 'no disponible en este navegador'}</div></div>
  ${pf() === 'direccion' ? '<button class="bt sec mas" id="reiniciar">Borrar lo añadido y volver a los datos de prueba</button>' : ''}`;
}

/* ---------- Pintado y eventos ---------- */
const TITULOS = { inicio: ['Obras CTC 2000', 'Panel de control'], obras: ['Obras', 'Todas las obras en curso'], anadir: ['Añadir', 'Documentos, fotos y actas'], compras: ['Compras', 'Ofertas, industriales y subcontratas'], mas: ['Más', 'Comercial, equipo y datos'] };
function pintar() {
  if (!S.d) return;
  $('#perfilNombre').textContent = perfilObj().nombre;
  let html, t;
  if (S.ruta === 'obra') { const o = S.d.obras.find(x => x.codigo === S.obra); t = ['Obra ' + S.obra, o ? o.nombre : '']; html = vObra(); }
  else { t = TITULOS[S.ruta]; html = { inicio: vInicio, obras: vObras, anadir: vAnadir, compras: vCompras, mas: vMas }[S.ruta](); }
  $('#titulo').textContent = t[0]; $('#subtitulo').textContent = t[1];
  $('#atras').hidden = S.ruta !== 'obra';
  document.querySelectorAll('.nav button').forEach(b => b.setAttribute('aria-current', b.dataset.ir === (S.ruta === 'obra' ? 'obras' : S.ruta) ? 'page' : 'false'));
  const foco = document.activeElement && document.activeElement.id, pos = foco && document.activeElement.selectionStart;
  $('#vista').innerHTML = html;
  if (foco && document.getElementById(foco) && /^(qOb|qInd|qPre)$/.test(foco)) { const el = document.getElementById(foco); el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) {} }
}
function ruta() {
  const h = (location.hash || '#inicio').slice(1);
  const m = h.match(/^obra-([a-z])$/);
  if (m) { if (S.obra !== m[1].toUpperCase()) S.apartado = S.apartado || 'presupuestos'; S.obra = m[1].toUpperCase(); S.ruta = 'obra'; }
  else S.ruta = TITULOS[h] ? h : 'inicio';
  pintar(); window.scrollTo(0, 0);
}
function hoja(html) { $('#hojaCaja').innerHTML = html; $('#hoja').hidden = false; }
function cerrarHoja() { $('#hoja').hidden = true; }
function elegirPerfil(primera) {
  hoja(`<h2>${primera ? '¿Quién eres?' : 'Cambiar de perfil'}</h2><p class="muted peq" style="margin-top:-4px">Cada perfil ve sus obras y los apartados que le corresponden.</p>${C.PERFILES.map(p => `<button class="opc" data-perfil="${p.id}" aria-pressed="${S.perfil === p.id}"><span><b>${esc(p.nombre)}</b><small>${p.obras === 'todas' ? 'Todas las obras' : 'Obras ' + p.obras.join(' y ')}</small></span><span>›</span></button>`).join('')}`);
}
async function copiar(texto, ok) { try { await navigator.clipboard.writeText(texto); toast(ok); } catch (e) { hoja(`<h2>Texto para copiar</h2><textarea class="campo" style="min-height:220px">${esc(texto)}</textarea><button class="bt mas" data-cerrar>Cerrar</button>`); } }

document.addEventListener('click', e => {
  const t = e.target.closest('button,[data-perfil],input[type=checkbox]'); if (!t) { if (e.target === $('#hoja')) cerrarHoja(); return; }
  const ds = t.dataset;
  if (ds.ir) { if (ds.ir === 'anadir' && !(S.b && S.b.campos)) nuevoBorrador(); location.hash = ds.ir; return; }
  if (t.id === 'atras') { location.hash = 'obras'; return; }
  if (t.id === 'btnPerfil' || t.id === 'cambiarPerfil') return elegirPerfil(false);
  if (ds.perfil) { S.perfil = ds.perfil; try { localStorage.setItem('ctc_perfil', ds.perfil); } catch (x) {} cerrarHoja(); S.b = null; if (S.ruta === 'obra' && !misObras().some(o => o.codigo === S.obra)) location.hash = 'inicio'; pintar(); return; }
  if ('cerrar' in ds) return cerrarHoja();
  if (ds.obra) { location.hash = 'obra-' + ds.obra.toLowerCase(); return; }
  if ('avObra' in ds) { const ap = ds.avAp; if (ds.avObra) { S.apartado = ap; location.hash = 'obra-' + ds.avObra.toLowerCase(); } else if (ap === 'propuestas') { S.mas = 'propuestas'; location.hash = 'mas'; } else { S.compras = 'peticiones'; location.hash = 'compras'; } return; }
  if (ds.fav) { S.fAv = ds.fav; S.verTodos = false; return pintar(); }
  if (t.id === 'verTodos') { S.verTodos = !S.verTodos; return pintar(); }
  if (ds.fob) { S.fOb = ds.fob; return pintar(); }
  if (ds.ap) { S.apartado = ds.ap; $('#apartado').innerHTML = APS[ds.ap](S.d.obras.find(o => o.codigo === S.obra)); document.querySelectorAll('[data-ap]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ap === ds.ap)); return; }
  if (ds.com) { S.compras = ds.com; return pintar(); }
  if (ds.mas) { S.mas = ds.mas; return pintar(); }
  if (ds.tarea) { return cambiar('t-' + ds.tarea, t.checked ? 'Cerrada' : 'Abierta'); }
  if (ds.pl) { const o = S.d.obras.find(x => x.codigo === S.obra), av = +ds.plAv; return cambiar('pl-' + S.obra + '-' + ds.pl, { avance: av, estado: av >= 100 ? 'Hecho' : (o.planning[+ds.pl].estado === 'Pendiente' ? 'En curso' : o.planning[+ds.pl].estado) }); }
  if (ds.ad) return cambiar('ad-' + ds.ad, ds.adV);
  if (ds.cobrar) return cambiar('ce-' + ds.cobrar, hoy());
  if (ds.pagar) return cambiar('fp-' + ds.pagar, hoy());
  if (ds.recl) { const o = S.d.obras.find(x => x.codigo === S.obra), c = o.certificaciones.find(x => x.id === ds.recl); return copiar(`Estimado/a ${o.cliente}:\n\nLe recordamos que la certificación ${c.id} (${c.concepto}), por importe de ${eur(c.total)} IVA incluido, venció el ${fecha(c.vencimiento)}.\n\nLe agradeceríamos que realizara el pago a la mayor brevedad o que nos indique si tiene alguna duda.\n\nUn saludo,\nAdministración · CTC 2000`, 'Recordatorio copiado'); }
  if (ds.recor) { const ps = S.d.peticiones_P114.filter(p => p.lote === ds.recor && p.estado === 'Sin respuesta'), l = S.d.lotes114.find(x => x.lote === ds.recor); return copiar(ps.map(p => { const i = S.d.industriales.find(x => x.nombre === p.industrial) || {}; return `Para: ${i.email || p.industrial}\nAsunto: Recordatorio · oferta lote ${l.lote} (${l.desc}) · P-2026-114\n\nBuenos días${i.contacto ? ', ' + i.contacto : ''}:\n\nEl ${fecha(p.enviada)} le enviamos la petición de oferta del lote ${l.lote} (${l.desc}) con los planos y mediciones. ¿Podría enviarnos su oferta esta semana o indicarnos si no puede presentarla?\n\nGracias y un saludo,\nOficina técnica · CTC 2000`; }).join('\n\n———\n\n'), 'Recordatorios copiados'); }
  if (t.id === 'nuevaActa') { nuevoBorrador({ tipo: 'acta', obra: S.obra }); location.hash = 'anadir'; return; }
  if (ds.msg) { nuevoBorrador({ tipo: 'acta', obra: S.obra, texto: ds.msg }); location.hash = 'anadir'; return; }
  if (t.id === 'bLeer') return leerConClaude();
  if (t.id === 'bMano') { S.b.texto = $('#bTexto').value; const tp = S.b.tipo || tiposPermitidos()[0][0]; S.b.tipo = tp; S.b.campos = camposVacios(tp); if (tp === 'acta') { S.b.campos.fecha = hoy(); S.b.campos.resumen = S.b.texto; } return pintar(); }
  if (t.id === 'bDescartar') { nuevoBorrador(); return pintar(); }
  if (t.id === 'bGuardar') return guardarRegistro();
  if (t.id === 'bCambiarObra') { S.b.obra = S.b.obraSugerida; S.b.avisoObra = null; return pintar(); }
  if (t.id === 'bMic') return microfono(t);
  if (t.id === 'reiniciar') return hoja(`<h2>¿Borrar lo añadido?</h2><p>Se borrarán los ${S.regs.length} registros y ${Object.keys(S.cambios).length} cambios guardados por el equipo, y la aplicación volverá a los datos de prueba. No se puede deshacer.</p><div style="display:flex;gap:8px"><button class="bt" id="siReiniciar">Sí, borrar</button><button class="bt sec" data-cerrar>Cancelar</button></div>`);
  if (t.id === 'siReiniciar') { (async () => { cerrarHoja(); try { if (S.db) { for (const r of S.regs) await S.db.collection('registros').doc(r.id).delete(); for (const k of Object.keys(S.cambios)) await S.db.collection('cambios').doc(k).delete(); } } catch (x) { toast('No se ha podido borrar todo'); } S.regs = []; S.cambios = {}; guardaLocal(); recalcular(); pintar(); toast('Datos de prueba restablecidos'); })(); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'qOb') { S.qOb = t.value; return pintar(); }
  if (t.id === 'qInd') { S.qInd = t.value; return pintar(); }
  if (t.id === 'qPre') { S.qPre = t.value; return pintar(); }
  if (t.id === 'bTexto' && S.b) { S.b.texto = t.value; return; }
  if (t.dataset.f && S.b && S.b.campos) { S.b.campos[t.dataset.f] = t.value; const c = $('#comprob'); if (c) c.innerHTML = comprobaciones(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'bObra') { S.b.obra = t.value; S.b.avisoObra = null; return pintar(); }
  if (t.id === 'bTipo') { S.b.tipo = t.value; if (S.b.campos && t.value) { S.b.campos = { ...camposVacios(t.value), ...S.b.campos }; } return pintar(); }
  if (t.id === 'bArchivo' && t.files[0]) { S.b.texto = $('#bTexto').value; S.b.archivo = t.files[0]; S.b.error = ''; return pintar(); }
  if (t.dataset.f && S.b && S.b.campos) { S.b.campos[t.dataset.f] = t.value; const c = $('#comprob'); if (c) c.innerHTML = comprobaciones(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#hoja').hidden) cerrarHoja(); });
function microfono(btn) {
  const d = S.dict;
  if (btn.classList.contains('on')) { d.stop().catch(() => {}); return; }
  d.start().catch(err => { toast(err && err.code === 'not_granted' ? 'Sin permiso para el micrófono' : 'No se ha podido iniciar el dictado'); });
}
function prepararDictado() {
  const d = S.dict; if (!d) return;
  d.onPartial(({ text }) => { const p = $('#bParcial'); if (p) p.textContent = text; });
  d.onFinal(({ text }) => { const ta = $('#bTexto'); if (S.b) S.b.texto = ((S.b.texto || '') + ' ' + text).trim(); if (ta) ta.value = S.b.texto; const p = $('#bParcial'); if (p) p.textContent = ''; });
  d.onState(({ state }) => { const b = $('#bMic'); if (b) { b.classList.toggle('on', state === 'listening'); b.querySelector('span').firstChild.textContent = state === 'listening' ? 'Escuchando… toca para parar' : 'Dictar por voz'; } });
}

/* ---------- Arranque ---------- */
(async () => {
  try { S.perfil = localStorage.getItem('ctc_perfil'); const l = JSON.parse(localStorage.getItem('ctc_local') || 'null'); if (l) { S.regs = l.regs || []; S.cambios = l.cambios || {}; } } catch (e) {}
  try { S.base = window.DATOS_CTC || await (await fetch('data.json')).json(); } catch (e) { $('#modo').textContent = 'No se han podido cargar los datos de las obras.'; return; }
  recalcular();
  $('#modo').textContent = 'Versión de prueba con datos simulados. Los cambios se guardan en este dispositivo.';
  if (!S.perfil) elegirPerfil(true); else S.perfil = C.PERFILES.some(p => p.id === S.perfil) ? S.perfil : 'direccion';
  if (!S.perfil) S.perfil = 'direccion';
  window.addEventListener('hashchange', ruta); ruta();
  if (!window.claude) return;
  claude.use('sample').then(s => { S.sample = s; if (S.ruta === 'anadir') pintar(); });
  claude.use('assets').then(a => { S.assets = a; });
  claude.use('dictation').then(d => { S.dict = d; prepararDictado(); if (S.ruta === 'anadir') pintar(); });
  const db = await claude.use('db');
  if (!db) return;
  S.db = db; S.local = false; S.regs = []; S.cambios = {}; recalcular();
  $('#modo').textContent = 'Conectando con los datos compartidos del equipo…';
  const reloj = setTimeout(() => { $('#modo').textContent = 'Los datos compartidos tardan en llegar: lo que ves puede no estar al día.'; }, 10000);
  const listo = () => { clearTimeout(reloj); $('#modo').textContent = 'Versión de prueba con datos simulados · datos compartidos con el equipo.'; };
  const refrescar = () => { recalcular(); if (!(S.ruta === 'anadir' && S.b && (S.b.campos || S.b.pensando)) && !S.ocupado) pintar(); };
  db.collection('registros').onSnapshot(snap => { if (!snap.metadata.fromCache) listo(); S.regs = snap.docs.map(x => x.data()); refrescar(); }, () => { clearTimeout(reloj); $('#modo').textContent = 'No se pueden leer los datos compartidos ahora mismo.'; });
  db.collection('cambios').onSnapshot(snap => { if (!snap.metadata.fromCache) listo(); S.cambios = Object.fromEntries(snap.docs.map(x => [x.id, x.data()])); refrescar(); }, () => {});
})();
}
