/* Lógica de negocio de la aplicación de obras CTC 2000 (sin DOM): fusión de datos, permisos, cálculos y avisos */
(function (G) {
  const REF = '2026-11-15'; // fecha de referencia de los datos de prueba

  const PERFILES = [
    { id: 'direccion', nombre: 'Dirección', obras: 'todas' },
    { id: 'administracion', nombre: 'Administración', obras: 'todas' },
    { id: 'oficina', nombre: 'Oficina técnica', obras: 'todas' },
    { id: 'aparejador', nombre: 'Aparejador', obras: 'todas' },
    { id: 'jefe1', nombre: 'Jefe de obra 1', obras: ['A', 'E'], rol: 'jefe' },
    { id: 'jefe2', nombre: 'Jefe de obra 2', obras: ['B', 'D'], rol: 'jefe' },
    { id: 'jefe3', nombre: 'Jefe de obra 3', obras: ['C', 'F'], rol: 'jefe' }
  ];
  // Tabla «Permisos por módulo» del Excel 4 - Equipo y permisos (E editar, V ver, N sin acceso)
  const MODULOS = ['panel', 'presupuestos', 'planning', 'ofertas', 'pedidos', 'facturas', 'actas', 'adicionales', 'cobros', 'documentos', 'industriales', 'propuestas'];
  const TABLA = {
    direccion:      'EEEEEEEEEEEE',
    administracion: 'VVVVEEVVEVVV',
    oficina:        'VEEEEVEEVEEE',
    aparejador:     'VVEVEVEEVEVN',
    jefe:           'VVEVENEENVNN'
  };
  function permiso(perfilId, modulo) {
    const p = PERFILES.find(x => x.id === perfilId) || PERFILES[0];
    const fila = TABLA[p.rol || p.id];
    return fila[MODULOS.indexOf(modulo)] || 'N';
  }
  const puedeVer = (pf, m) => permiso(pf, m) !== 'N';
  const puedeEditar = (pf, m) => permiso(pf, m) === 'E';
  function obrasDe(perfilId, obras) {
    const p = PERFILES.find(x => x.id === perfilId) || PERFILES[0];
    return p.obras === 'todas' ? obras : obras.filter(o => p.obras.includes(o.codigo));
  }

  const dias = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const sumaDias = (f, n) => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const num = v => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
  const clave = s => String(s).replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 180);
  const r2 = n => Math.round(n * 100) / 100;

  /* Fusiona los datos base con los registros nuevos y los cambios guardados por el equipo */
  function fusionar(base, registros, cambios) {
    const d = JSON.parse(JSON.stringify(base));
    const porObra = Object.fromEntries(d.obras.map(o => [o.codigo, o]));
    d.obras.forEach(o => {
      o.costes_capitulo.forEach(c => { c.coste0 = c.coste; });
      o.actas.forEach((a, i) => { a.key = 'b' + i; });
    });
    const regs = [...registros].sort((a, b) => String(a.creado).localeCompare(String(b.creado)));
    for (const r of regs) {
      const o = porObra[r.obra]; if (!o) continue;
      const x = r.datos || {}; const adj = r.adjunto || null; const meta = { nuevo: true, regId: r.id, adjunto: adj, autor: r.perfil, creado: r.creado };
      if (r.tipo === 'factura') {
        const base = num(x.base), iva = x.iva === '' || x.iva == null ? r2(base * 0.21) : num(x.iva), total = x.total === '' || x.total == null ? r2(base + iva) : num(x.total);
        o.facturas.push({ industrial: x.industrial || '', numero: x.numero || '', fecha: x.fecha || '', concepto: x.concepto || '', base, iva, total, vencimiento: x.vencimiento || '', estado: 'Pendiente', fecha_pago: null, capitulo: x.capitulo || '', obs: x.obs || '', obra_real: x.obra_mencionada && x.obra_mencionada !== o.codigo ? x.obra_mencionada : null, ...meta });
        const cap = o.costes_capitulo.find(c => c.capitulo === x.capitulo);
        if (cap) { cap.facturado += base; cap.coste += base; cap.pendiente = cap.presupuestado - cap.coste; cap.pct = r2(cap.coste / cap.presupuestado * 100); }
        o.coste_fecha += base;
      } else if (r.tipo === 'albaran') {
        o.pedidos.push({ id: 'Nuevo', industrial: x.industrial || '', concepto: x.concepto || '', capitulo: x.capitulo || '', base: num(x.base), fecha_pedido: null, albaran: x.numero || '', fecha_albaran: x.fecha || '', factura: null, situacion: 'Albarán registrado', obs: x.obs || '', ...meta });
      } else if (r.tipo === 'oferta') {
        o.ofertas.push({ lote: x.lote || 'Sin lote', industrial: x.industrial || '', fecha_peticion: null, fecha_oferta: x.fecha || '', importe: num(x.importe), plazo_semanas: num(x.plazo_semanas), incluye: x.incluye || '', no_incluye: x.no_incluye || '', validez: x.validez || '', estado: 'Recibida', ...meta });
      } else if (r.tipo === 'acta') {
        const tareas = (x.tareas || []).map(t => ({ descripcion: t.descripcion || '', responsable: t.responsable || '', plazo: t.plazo || '', prioridad: t.prioridad || 'Media', estado: 'Abierta' }));
        o.actas.push({ fecha: x.fecha || '', asistentes: x.asistentes || '', resumen: x.resumen || '', observaciones: x.observaciones || [], tareas, key: 'r' + clave(r.id), ...meta });
      } else if (r.tipo === 'adicional') {
        o.adicionales.push({ id: 'AD-' + o.codigo + '-N' + String(r.id).slice(-4).toUpperCase(), fecha: x.fecha || '', descripcion: x.descripcion || '', solicitado_por: x.solicitado_por || '', coste: num(x.coste), venta: num(x.venta), plazo: num(x.plazo), estado: 'Propuesto', obs: x.obs || '', ...meta });
      } else if (r.tipo === 'documento') {
        o.documentos.push({ doc: x.doc || (adj && adj.nombre) || 'Documento', estado: x.estado || 'Registrado', fecha: x.fecha || '', vence: x.vence || null, resp: x.resp || '', ...meta });
      }
    }
    // Cambios de estado
    const ch = cambios || {};
    for (const o of d.obras) {
      o.actas.forEach(a => a.tareas.forEach((t, i) => { const v = ch[clave('t-' + o.codigo + '-' + a.key + '-' + i)]; if (v) t.estado = v.v; }));
      o.adicionales.forEach(a => {
        const v = ch[clave('ad-' + a.id)];
        if (v && v.v !== a.estado) {
          if (v.v === 'Aprobado' && a.estado !== 'Aprobado') { o.contratado += a.venta; o.presupuesto += a.coste; }
          a.estado = v.v; a.cambio = v;
        }
      });
      o.certificaciones.forEach(c => { const v = ch[clave('ce-' + c.id)]; if (v && !c.fecha_cobro) { c.fecha_cobro = v.v; o.cobrado += c.base; } });
      o.facturas.forEach(f => { const v = ch[clave('fp-' + o.codigo + '-' + f.numero + '-' + f.fecha)]; if (v && f.estado !== 'Pagada') { f.estado = 'Pagada'; f.fecha_pago = v.v; } });
      o.planning.forEach((t, i) => { const v = ch[clave('pl-' + o.codigo + '-' + i)]; if (v) { t.avance = v.v.avance; t.estado = v.v.estado; } });
    }
    return d;
  }

  function cifras(o) {
    const margen = o.contratado - o.presupuesto;
    const esperado = o.presupuesto * o.avance / 100;
    return {
      margen, margenPct: o.contratado ? margen / o.contratado * 100 : 0,
      pendienteCobro: o.facturado - o.cobrado,
      desviacion: o.coste_fecha - esperado, desviacionPct: esperado ? (o.coste_fecha - esperado) / esperado * 100 : 0,
      deudaProv: o.facturas.filter(f => f.estado !== 'Pagada').reduce((s, f) => s + f.total, 0)
    };
  }

  /* Avisos: lo que hay que atender, calculado a partir de los datos */
  function avisos(d, perfilId) {
    const L = []; const ver = m => puedeVer(perfilId, m);
    const add = (nivel, cat, modulo, obra, titulo, detalle, apartado) => { if (ver(modulo)) L.push({ nivel, cat, modulo, obra, titulo, detalle, apartado: apartado || modulo }); };
    const mias = obrasDe(perfilId, d.obras).map(o => o.codigo);
    for (const o of d.obras.filter(x => mias.includes(x.codigo))) {
      const vistos = {};
      o.facturas.forEach(f => { const k = f.industrial + '|' + f.numero; vistos[k] = (vistos[k] || 0) + 1; });
      Object.entries(vistos).filter(([, n]) => n > 1).forEach(([k]) => add('alta', 'dinero', 'facturas', o.codigo, 'Factura con número repetido', `${k.split('|')[0]} ha emitido dos facturas con el n.º ${k.split('|')[1]}. Comprueba que no se pague dos veces.`));
      o.facturas.forEach(f => {
        if (Math.abs(f.base + f.iva - f.total) > 0.5) add('alta', 'dinero', 'facturas', o.codigo, 'El total de una factura no cuadra', `${f.numero} · ${f.industrial}: base ${eur(f.base)} + IVA ${eur(f.iva)} = ${eur(f.base + f.iva)}, pero la factura dice ${eur(f.total)}.`);
        if (f.obra_real && f.obra_real !== o.codigo) add('alta', 'dinero', 'facturas', o.codigo, 'Factura archivada en otra obra', `${f.numero} (${f.concepto}) corresponde a la obra ${f.obra_real}. Cárgala a su obra.`);
        if (f.estado === 'Vencida' || (f.estado === 'Pendiente' && f.vencimiento && f.vencimiento < REF)) add('alta', 'dinero', 'facturas', o.codigo, 'Factura de proveedor vencida', `${f.numero} · ${f.industrial}: ${eur(f.total)}, venció el ${fecha(f.vencimiento)}.${f.obs ? ' ' + f.obs : ''}`);
      });
      o.pedidos.filter(p => /sin albar/i.test(p.situacion)).forEach(p => add('media', 'dinero', 'pedidos', o.codigo, 'Factura sin albarán firmado', `${p.factura} · ${p.industrial} (${eur(p.base)}): no consta albarán. No pagar hasta tenerlo.`));
      const pronto = o.facturas.filter(f => f.estado === 'Pendiente' && f.vencimiento >= REF && f.vencimiento <= sumaDias(REF, 7));
      if (pronto.length) add('info', 'dinero', 'facturas', o.codigo, `${pronto.length} ${pronto.length === 1 ? 'factura vence' : 'facturas vencen'} esta semana`, pronto.map(f => `${f.numero} (${eur(f.total)}, ${fecha(f.vencimiento)})`).join(' · '));
      o.certificaciones.filter(c => !c.fecha_cobro).forEach(c => {
        if (c.vencimiento < REF) add('alta', 'dinero', 'cobros', o.codigo, 'Cobro vencido al cliente', `${c.id} · ${c.concepto}: ${eur(c.total)} venció el ${fecha(c.vencimiento)}. Reclamar a ${o.cliente}.`);
        else add('info', 'dinero', 'cobros', o.codigo, 'Certificación pendiente de cobro', `${c.id} · ${eur(c.total)}, vence el ${fecha(c.vencimiento)}.`);
      });
      o.adicionales.filter(a => a.estado === 'Propuesto').forEach(a => {
        const fac = a.coste > 0 && o.facturas.find(f => Math.abs(f.base - a.coste) < 1);
        if (fac) add('alta', 'dinero', 'adicionales', o.codigo, 'Gasto ya facturado sin aprobación del cliente', `${a.descripcion}: el industrial ya ha facturado ${eur(a.coste)} (${fac.numero}) y el cliente no ha aprobado por escrito el adicional de ${eur(a.venta)}.`);
        else add('media', 'dinero', 'adicionales', o.codigo, 'Adicional pendiente de aprobación', `${a.descripcion}: venta ${eur(a.venta)}, coste ${eur(a.coste)}.`);
      });
      if (o.retraso > 0) add(o.retraso >= 14 ? 'alta' : 'media', 'plazos', 'planning', o.codigo, `Obra con ${o.retraso} días de retraso`, `Fin previsto ${fecha(o.fin)}. Fase: ${o.fase}.`);
      o.planning.forEach(t => {
        if (t.estado !== 'Hecho' && t.fin < REF) add('alta', 'plazos', 'planning', o.codigo, 'Tarea del planning fuera de plazo', `${t.tarea} (${t.quien}): debía terminar el ${fecha(t.fin)}; va al ${t.avance} %.`);
        else if (t.estado === 'Bloqueado') add('media', 'plazos', 'planning', o.codigo, 'Tarea bloqueada', `${t.tarea}: ${t.nota}`);
        else if (t.estado === 'Retrasado') add('media', 'plazos', 'planning', o.codigo, 'Tarea retrasada', `${t.tarea}: ${t.nota || 'revisar plazo'}`);
      });
      o.actas.forEach(a => a.tareas.filter(t => t.estado === 'Abierta' && t.plazo && t.plazo < REF).forEach(t => add(t.prioridad === 'Alta' ? 'media' : 'info', 'plazos', 'actas', o.codigo, 'Tarea de visita sin cerrar', `${t.descripcion} · ${t.responsable} · plazo ${fecha(t.plazo)}`)));
      o.documentos.filter(x => /pendiente/i.test(x.estado) && !/certificado final|garant/i.test(x.doc)).forEach(x => add('media', 'documentos', 'documentos', o.codigo, 'Documento pendiente', `${x.doc}: ${x.estado}.`));
      o.documentos.filter(x => x.vence && x.vence <= sumaDias(REF, 45)).forEach(x => add('media', 'documentos', 'documentos', o.codigo, 'Documento a punto de caducar', `${x.doc} vence el ${fecha(x.vence)}.`));
    }
    mias.forEach(cod => {
      const S = (d.subcontratas || []).filter(s => s.obra === cod);
      const sinSeg = S.filter(s => s.seguridad === 'No'), cad = S.filter(s => s.seguro < REF), vence = S.filter(s => s.seguro >= REF && s.seguro <= sumaDias(REF, 45)), tc2 = S.filter(s => s.tc2 === 'Pendiente');
      if (sinSeg.length) add('alta', 'documentos', 'documentos', cod, sinSeg.length === 1 ? 'Subcontrata sin documentación de seguridad' : `${sinSeg.length} subcontratas sin documentación de seguridad`, sinSeg.map(s => s.industrial).join(' · ') + '. No pueden entrar en obra sin firmarla.', 'documentos');
      if (cad.length) add('alta', 'documentos', 'documentos', cod, 'Seguro de responsabilidad civil caducado', cad.map(s => `${s.industrial} (${fecha(s.seguro)})`).join(' · '), 'documentos');
      if (vence.length) add('media', 'documentos', 'documentos', cod, vence.length === 1 ? 'Un seguro de responsabilidad civil vence pronto' : `${vence.length} seguros de responsabilidad civil vencen pronto`, vence.map(s => `${s.industrial} (${fecha(s.seguro)})`).join(' · '), 'documentos');
      if (tc2.length) add('info', 'documentos', 'documentos', cod, tc2.length === 1 ? 'Falta un TC2' : `Faltan ${tc2.length} TC2`, tc2.map(s => s.industrial).join(' · '), 'documentos');
    });
    const esGlobal = obrasDe(perfilId, d.obras).length === d.obras.length;
    if (esGlobal) {
      d.propuestas.filter(p => ['Enviada', 'En negociación'].includes(p.estado)).forEach(p => {
        const n = dias(p.ultimo_contacto, REF);
        if (n > 10) add('media', 'comercial', 'propuestas', null, `Propuesta sin respuesta desde hace ${n} días`, `${p.id} · ${p.cliente} · ${p.tipo} · ${eur(p.importe)}. Llamar o enviar recordatorio.`, 'propuestas');
      });
      const sin = d.peticiones_P114.filter(p => p.estado === 'Sin respuesta' && dias(p.enviada, REF) >= 10);
      if (sin.length) add('media', 'compras', 'ofertas', null, `${sin.length} industriales sin responder a la P-2026-114`, `Lotes: ${[...new Set(sin.map(p => p.lote))].join(', ')}. Llevan ${dias(sin[0].enviada, REF)} días sin contestar.`, 'peticiones');
    }
    const orden = { alta: 0, media: 1, info: 2 };
    return L.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
  }

  function eur(n) { return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: Math.round(n) === n ? 0 : 2 }).format(n || 0); }
  function fecha(f) { if (!f) return '—'; const [y, m, d] = String(f).slice(0, 10).split('-'); return d ? `${d}/${m}/${y}` : f; }

  G.CTC = { REF, PERFILES, MODULOS, permiso, puedeVer, puedeEditar, obrasDe, fusionar, cifras, avisos, eur, fecha, dias, sumaDias, num, clave, r2 };
})(typeof window !== 'undefined' ? window : globalThis);
