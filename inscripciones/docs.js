// ============================================================
//  Documentos de matrícula 2027 — CORPOSEPI
//  Factura de matrícula, folio, contrato, pagaré y carta de instrucciones
//  (textos tomados de los documentos 2026 de CORPOSEPI, actualizados a 2027)
// ============================================================
(function () {
  const { C, esc, pesos, fecha, nombreEst, enLetras, hoyLargo, nivelDe, TIPOS } = CPS;
  const NIT = "901.898.846-6", TEL = "320 833 1239", REP = "DESIDERIO PERDOMO ÁVILA";
  const RAZON = "CORPORACIÓN DE SERVICIOS EDUCATIVOS PENSAMIENTO E INNOVACIÓN — CORPOSEPI®";
  const L = v => esc(v) || "_______________";

  function encabezado(titulo, sub) {
    return `<div class="enc"><img src="logo.png" alt="">
      <div><h1>${titulo}</h1><p>${RAZON}<br>NIT ${NIT} · Madrid, Cundinamarca · Tel ${TEL} · corposepi.org</p>${sub ? `<p><b>${sub}</b></p>` : ""}</div></div>`;
  }
  function firma(f, rol, extra) {
    return `<div class="firma-doc">${f && f.img ? `<img src="${esc(f.img)}" alt="Firma">` : `<div style="height:52px"></div>`}
      <div class="linea"><b>${esc(f && f.nombre) || rol}</b><br>${rol}${extra ? "<br>" + extra : ""}${f && f.fecha ? `<br><small>Firmado en línea: ${fecha(f.fecha, true)}</small>` : ""}</div></div>`;
  }
  // ---------- Responsable financiero: a su nombre va la factura y su firma es obligatoria ----------
  // Se guarda en la inscripción: i.factura.responsable = { k, nombre, cc, tel, correo }
  const responsable = i => (i && i.factura && i.factura.responsable) || null;
  function datosDe(i, k) {
    if (k === "madre") return { cc: i.madreCC, tel: i.madreCel || i.madreTel, correo: i.madreCorreo };
    if (k === "padre") return { cc: i.padreCC, tel: i.padreCel || i.padreTel, correo: i.padreCorreo };
    return { cc: i.acuCC, tel: i.acuTel, correo: i.acuCorreo };
  }
  // Responsable financiero o, si aún no se ha definido, el acudiente
  function respOAcudiente(i) {
    return responsable(i) || Object.assign({ k: "acudiente", nombre: i.acuNombre }, datosDe(i, "acudiente"));
  }
  // Personas que pueden ser responsable financiero (acudiente, madre y padre, sin repetir)
  function opcionesResponsable(i) {
    return firmantes(i, true).filter(f => f.k !== "estudiante").map(f => Object.assign({ k: f.k, rol: f.rol, nombre: f.nombre }, datosDe(i, f.k)));
  }

  // ---------- Firma digital de CORPOSEPI (representante legal) ----------
  // Se sube en el panel (Configuración) y aparece sola cuando la familia ya firmó el documento.
  const familiaFirmo = m => !!(m && m.firmas && Object.keys(m.firmas).length);
  function firmaRep(cfg, m, rol) {
    const fr = (cfg && cfg.firmaCorposepi) || {};
    const img = fr.img && /^data:image\/(png|jpeg);base64,/.test(fr.img) && familiaFirmo(m) ? `<img src="${esc(fr.img)}" alt="Firma CORPOSEPI">` : `<div style="height:52px"></div>`;
    return `<div class="firma-doc">${img}<div class="linea"><b>${esc(fr.nombre || REP)}</b><br>${esc(rol || ((fr.cargo || "Representante Legal") + " — CORPOSEPI®"))}</div></div>`;
  }

  // Quiénes firman. Siempre: estudiante, acudiente y responsable financiero.
  // Madre/padre (si no son el acudiente ni el responsable) son opcionales: si la familia ya indicó
  // quiénes firman (m.acepta.firman), solo quedan los marcados.
  // Segundo parámetro: true = sin marcar el responsable (para elegirlo); o el folio m (para filtrar).
  function firmantes(i, opt) {
    const sinResp = opt === true, m = opt && opt !== true ? opt : null;
    const todos = firmantesTodos(i, sinResp);
    const firman = m && m.acepta && Array.isArray(m.acepta.firman) ? m.acepta.firman : null;
    return firman ? todos.filter(f => f.req || firman.includes(f.k)) : todos;
  }
  // Datos de contacto de cada firmante (para enviarle el enlace de firma a distancia)
  function telDe(i, k) {
    const rf = responsable(i);
    if (rf && rf.k === k && rf.tel) return rf.tel;
    return datosDe(i, k).tel || "";
  }
  function firmantesTodos(i, sinResp) {
    const r = [{ k: "estudiante", rol: "Estudiante", nombre: nombreEst(i), doc: (i.tipoDoc || "") + " " + (i.numDoc || ""), req: true },
               { k: "acudiente", rol: "Acudiente (" + (i.acuParentesco || "") + ")", nombre: i.acuNombre, doc: "C.C. " + (i.acuCC || ""), req: true }];
    const n = s => String(s || "").toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
    const d = s => String(s || "").replace(/\D/g, "");
    // es el mismo acudiente si coincide la cédula o, sin cédula, el nombre
    const mismo = (cc, nom) => (d(cc) && d(cc) === d(i.acuCC)) || (!d(cc) && n(nom) === n(i.acuNombre));
    if (i.madreNombre && !mismo(i.madreCC, i.madreNombre)) r.push({ k: "madre", rol: "Madre", nombre: i.madreNombre, doc: "C.C. " + (i.madreCC || ""), req: false });
    if (i.padreNombre && !mismo(i.padreCC, i.padreNombre)) r.push({ k: "padre", rol: "Padre", nombre: i.padreNombre, doc: "C.C. " + (i.padreCC || ""), req: false });
    // el responsable financiero firma siempre
    const rf = !sinResp && responsable(i), x = rf && r.find(f => f.k === rf.k);
    if (x) { x.req = true; x.rol += " · Responsable financiero"; if (rf.cc) x.doc = "C.C. " + rf.cc; }
    return r;
  }

  // ---------- FACTURA SEGÚN LA OPCIÓN ESCOGIDA (después de reportar el primer pago) ----------
  // Datos del plan escogido: valor final, si es valor 2026, si es en dos pagos, pagado y saldo
  function planDe(i, cfg) {
    const pago = i.pagoMatricula, k = CPS.calcFactura(i, cfg, pago.fecha);
    const total = CPS.valorMatriculaFinal(i, cfg), valor2026 = total < k.base;
    const cuotas = !valor2026 && (pago.plan === "cuotas" || Number(pago.valor) < total);
    const pagado = CPS.pagadoMatricula(i, true), revision = CPS.pagadoMatricula(i, false) - pagado;
    // el saldo descuenta lo aprobado y lo que está en revisión (se muestra aparte)
    return { k, total, valor2026, cuotas, pagado, revision, saldo: Math.max(0, total - pagado - revision), gana: CPS.ganaDescPension(i, cfg, pago) };
  }
  // Excedente pagado de más: se abona a las pensiones (febrero, marzo…)
  function abonoFila(i, cfg, cols) {
    const a = CPS.abonoPensiones(i, cfg); if (!a.excedente) return "";
    return `<tr><td colspan="${cols}" style="background:#eaf7ee"><b>💰 Excedente pagado: ${pesos(a.excedente)}</b> — se abona a la pensión ${C.anio}: ${esc(CPS.textoAbono(a))}${a.sobrante ? ` · queda a favor ${pesos(a.sobrante)}` : ""}.</td></tr>`;
  }
  function facturaPlan(i, cfg) {
    const f = i.factura || {}, pago = i.pagoMatricula, p2 = i.pagoMatricula2;
    const { k, total, valor2026, cuotas, pagado, revision, saldo, gana } = planDe(i, cfg);
    const est = p => !p ? "Pendiente" : p.estado === "aprobado" ? `✔ Pagado el ${fecha(p.fecha)}${p.pagador ? " por " + esc(p.pagador) : ""}` : p.estado === "revision" ? `En revisión (reportado el ${fecha(p.fecha)})` : "Rechazado — repórtelo de nuevo";
    const opcion = valor2026 ? "Opción 1 — Valor 2026 (matrícula completa)" : cuotas ? `Opción 2 — Matrícula ${C.anio} en dos pagos del 50 %` : `Matrícula ${C.anio} completa`;
    const plan = cuotas
      ? `<tr><td>1.er pago (50 %)</td><td class="num">${pesos(pago.valor)}</td><td>${est(pago)}</td></tr>
         <tr><td>2.º pago (50 %) — hasta el <b>${fecha(k.cuota2Hasta)}</b></td><td class="num">${pesos(p2 ? p2.valor : total - Number(pago.valor))}</td><td>${est(p2)}</td></tr>`
      : `<tr><td>Pago único${valor2026 ? " (valor 2026)" : ""}</td><td class="num">${pesos(pago.valor)}</td><td>${est(pago)}</td></tr>`;
    const estado = revision > 0 ? "Pago en revisión" : saldo <= 0 ? "PAGADA" : "Abono " + pesos(pagado) + " · saldo " + pesos(saldo);
    return `<div class="hoja factura">
      ${encabezado("FACTURA DE MATRÍCULA " + C.anio, "N.° " + esc(f.numero || "—"))}
      <table class="fx-meta"><tr>
        <td><b>Fecha de expedición</b>${fecha(f.fecha || new Date().toISOString())}</td>
        <td><b>Opción escogida</b>${esc(opcion)}</td>
        <td><b>Código de inscripción</b>${esc(i.codigo)}</td>
        <td><b>Estado</b>${estado}</td></tr></table>
      <h3>ADQUIRIENTE — RESPONSABLE FINANCIERO</h3>
      <table><tr><td><b>Nombre / Razón social</b>${esc(respOAcudiente(i).nombre)}</td><td><b>C.C.</b>${esc(respOAcudiente(i).cc)}</td><td><b>Teléfono</b>${esc(respOAcudiente(i).tel)}</td><td><b>Correo</b>${esc(respOAcudiente(i).correo) || "—"}</td></tr>
        <tr><td colspan="2"><b>Dirección</b>${esc(i.direccion)} · ${esc(i.barrio)}</td><td colspan="2"><b>Estudiante</b>${esc(nombreEst(i))} · ${esc(i.tipoDoc)} ${esc(i.numDoc)}</td></tr></table>
      <h3>DETALLE</h3>
      <table class="fx-items"><tr class="th"><td>Descripción</td><td>Cant.</td><td class="num">Valor unitario</td><td class="num">Total</td></tr>
        <tr><td>Matrícula ${C.anio} — Servicio de apoyo educativo<br><small>Grado ${esc(i.grado)} · ${esc(nivelDe(i.grado))} · Modalidad ${esc(i.modalidad || "—")} · ${esc(TIPOS[i.tipoEstudiante] || "")}${k.base !== k.baseNormal ? `<br>Valor con ajuste autorizado por CORPOSEPI (valor normal ${pesos(k.baseNormal)})` : ""}</small></td><td>1</td><td class="num">${pesos(k.base)}</td><td class="num">${pesos(k.base)}</td></tr>
        ${valor2026 ? `<tr><td colspan="3" class="num">Mantiene el valor 2026 (matrícula pagada completa a tiempo)</td><td class="num">- ${pesos(k.base - total)}</td></tr>` : ""}
        <tr><td colspan="3" class="num">IVA (servicio educativo excluido, Art. 476 E.T.)</td><td class="num">$ 0</td></tr>
        <tr class="tot"><td colspan="3" class="num">VALOR DE LA MATRÍCULA</td><td class="num">${pesos(total)}</td></tr></table>
      <h3>${cuotas ? "PLAN DE PAGOS" : "PAGO"}</h3>
      <table class="fx-items">${plan}
        ${k.credito ? `<tr><td colspan="2">Anticipo / saldo a favor ${C.anio - 1}${k.creditoNota ? " (" + esc(k.creditoNota) + ")" : ""}</td><td class="num">${pesos(k.credito)}</td></tr>` : ""}
        <tr><td colspan="2" class="num">Pagado (aprobado por CORPOSEPI${k.credito ? ", incluye el anticipo" : ""})</td><td class="num">${pesos(pagado)}</td></tr>
        ${revision > 0 ? `<tr><td colspan="2" class="num">En revisión</td><td class="num">${pesos(revision)}</td></tr>` : ""}
        <tr class="tot"><td colspan="2" class="num">SALDO PENDIENTE</td><td class="num">${pesos(saldo)}</td></tr>
        ${abonoFila(i, cfg, 3)}</table>
      ${saldo > 0 && cuotas ? `<p class="legal">El saldo de ${pesos(saldo)} se paga a más tardar el <b>${fecha(k.cuota2Hasta)}</b>.</p>` : ""}
      <h3>PENSIONES ${C.anio}</h3>
      <p class="legal">Pensión mensual del servicio de apoyo educativo, modalidad <b>${esc(i.modalidad || "Presencial")}</b>, ${k.meses} meses (febrero a noviembre):
        ${gana ? `<b>${pesos(k.pensionConDesc)}</b> pagando dentro de los primeros <b>${k.pensionDia} días calendario</b> de cada mes (${k.pensionDescPct}% de descuento por pagar la matrícula con el valor 2026). Si un mes se paga después del día ${k.pensionDia}, ese mes es de ${pesos(k.pension)}.`
               : `<b>${pesos(k.pension)}</b>, pagadera dentro de los primeros ${k.pensionDia} días calendario de cada mes.`}</p>
      ${saldo > 0 ? `<h3>MEDIOS DE PAGO</h3><p class="legal">${CPS.mediosHTML(cfg.matricula.mediosPago)}</p>` : ""}
      <p class="legal"><i>Documento de cobro interno de CORPOSEPI. La factura electrónica con validez ante la DIAN se emite al confirmar el pago. Valor de la matrícula: ${esc(enLetras(total).toLowerCase())} m/cte.</i></p>
    </div>`;
  }

  // ---------- FACTURA DE MATRÍCULA (estilo factura electrónica, documento interno) ----------
  function factura(i, cfg) {
    const pago = i.pagoMatricula;
    // con un pago reportado (no rechazado), la factura queda solo con la opción que escogió el padre
    if (pago && pago.estado !== "rechazado") return facturaPlan(i, cfg);
    const f = i.factura || {}, k = CPS.calcFactura(i, cfg);
    return `<div class="hoja factura">
      ${encabezado("FACTURA DE MATRÍCULA " + C.anio, "N.° " + esc(f.numero || "—"))}
      <table class="fx-meta"><tr>
        <td><b>Fecha de expedición</b>${fecha(f.fecha || new Date().toISOString())}</td>
        <td><b>Fecha máxima de pago</b>${fecha(k.fechaLimite)}</td>
        <td><b>Código de inscripción</b>${esc(i.codigo)}</td>
        <td><b>Estado</b>${(() => { const pag = CPS.pagadoMatricula(i, true); return pag > 0 && pag >= CPS.valorMatriculaFinal(i, cfg) ? "PAGADA" : pag > 0 ? "Abono " + pesos(pag) : pago && pago.estado === "revision" ? "Pago en revisión" : "Pendiente de pago"; })()}</td></tr></table>
      <h3>ADQUIRIENTE — RESPONSABLE FINANCIERO</h3>
      <table><tr><td><b>Nombre / Razón social</b>${esc(respOAcudiente(i).nombre)}</td><td><b>C.C.</b>${esc(respOAcudiente(i).cc)}</td><td><b>Teléfono</b>${esc(respOAcudiente(i).tel)}</td><td><b>Correo</b>${esc(respOAcudiente(i).correo) || "—"}</td></tr>
        <tr><td colspan="2"><b>Dirección</b>${esc(i.direccion)} · ${esc(i.barrio)}</td><td colspan="2"><b>Estudiante</b>${esc(nombreEst(i))} · ${esc(i.tipoDoc)} ${esc(i.numDoc)}</td></tr></table>
      <h3>DETALLE</h3>
      <table class="fx-items"><tr class="th"><td>Descripción</td><td>Cant.</td><td class="num">Valor unitario</td><td class="num">Total</td></tr>
        <tr><td>Matrícula ${C.anio} — Servicio de apoyo educativo<br><small>Grado ${esc(i.grado)} · ${esc(nivelDe(i.grado))} · Modalidad ${esc(i.modalidad || "—")} · ${esc(TIPOS[i.tipoEstudiante] || "")}${k.base !== k.baseNormal ? `<br>Valor con ajuste autorizado por CORPOSEPI (valor normal ${pesos(k.baseNormal)})` : ""}</small></td><td>1</td><td class="num">${pesos(k.base)}</td><td class="num">${pesos(k.base)}</td></tr>
        <tr><td colspan="3" class="num">Subtotal</td><td class="num">${pesos(k.base)}</td></tr>
        <tr><td colspan="3" class="num">${k.vigente ? `Mantiene el valor 2026 pagando la matrícula completa hasta el ${fecha(k.vigente.hasta)}` : "Descuento"}</td><td class="num">- ${pesos(k.desc)}</td></tr>
        <tr><td colspan="3" class="num">IVA (servicio educativo excluido, Art. 476 E.T.)</td><td class="num">$ 0</td></tr>
        <tr class="tot"><td colspan="3" class="num">${k.credito ? "VALOR DE LA MATRÍCULA HOY" : "TOTAL A PAGAR HOY"}</td><td class="num">${pesos(k.total)}</td></tr>${k.credito ? `<tr><td colspan="3" class="num">Menos: anticipo / saldo a favor ${C.anio - 1}${k.creditoNota ? " (" + esc(k.creditoNota) + ")" : ""}</td><td class="num">- ${pesos(Math.min(k.credito, k.total))}</td></tr><tr class="tot"><td colspan="3" class="num">TOTAL A PAGAR HOY</td><td class="num">${pesos(Math.max(0, k.total - k.credito))}</td></tr>` : ""}</table>
      ${k.apartarHasta ? `<div class="aviso-imp">⚠️ <b>IMPORTANTE:</b> todos deben pagar <b>mínimo el 50 % de la matrícula hasta el ${fecha(k.apartarHasta)}</b> para apartar el cupo con la entidad aliada. Sin ese pago, el cupo no queda asegurado.</div>` : ""}
      ${k.escalas.length ? `<h3>OPCIÓN 1 — MANTENER EL VALOR 2026</h3>
      <table class="fx-items">${k.escalas.map(e => `<tr><td>Matrícula completa pagada hasta el <b>${fecha(e.hasta)}</b></td><td class="num">${pesos(e.total)}</td><td>${e.vigente ? "Vigente" : "Vencida"}</td></tr>`).join("")}</table>
      ${k.pensionDescPct > 0 ? `<p class="legal">Si paga la matrícula <b>completa</b> hasta el ${fecha(k.escalas[k.escalas.length - 1].hasta)}, mantiene el valor 2026 y además tiene <b>${k.pensionDescPct}% de descuento en la pensión</b> cada mes: paga <b>${pesos(k.pensionConDesc)}</b> en lugar de ${pesos(k.pension)}, <b>siempre que pague la pensión dentro de los primeros ${k.pensionDia} días calendario del mes</b>. El mes que pague después del día ${k.pensionDia}, paga la pensión completa de ${pesos(k.pension)}.</p>` : ""}` : ""}
      ${k.dosCuotas ? `<h3>OPCIÓN 2 — MATRÍCULA ${C.anio} EN DOS PAGOS DEL 50 %</h3>
      <p class="legal">Para quien ya sabe que no pagará el valor 2026. La matrícula ${C.anio} es de <b>${pesos(k.base)}</b>, sin descuentos:</p>
      <table class="fx-items"><tr><td>1.er pago (50 %) — ${k.cuota1Desde ? "del " + fecha(k.cuota1Desde) + " " : ""}hasta el <b>${fecha(k.cuota1Hasta)}</b></td><td class="num">${pesos(k.cuota)}</td></tr>
        <tr><td>2.º pago (50 %) — hasta el <b>${fecha(k.cuota2Hasta)}</b></td><td class="num">${pesos(k.base - k.cuota)}</td></tr></table>
      <p class="legal">También puede pagarla completa (${pesos(k.base)}). En esta opción la pensión es de ${pesos(k.pension)} cada mes, sin descuento.</p>` : ""}
      <h3>PENSIONES ${C.anio}</h3>
      <p class="legal">Pensión mensual del servicio de apoyo educativo, modalidad <b>${esc(i.modalidad || "Presencial")}</b>: <b>${pesos(k.pension)}</b> × ${k.meses} meses (febrero a noviembre), pagadera dentro de los primeros ${k.pensionDia} días calendario de cada mes${k.pensionDescPct > 0 && k.escalas.length ? ` (con el valor 2026: ${pesos(k.pensionConDesc)} pagando a tiempo)` : ""}.
      ${k.descPension.length ? "Otros descuentos en pensiones: " + k.descPension.map(d => `<b>${esc(d.nombre)}</b> ${d.pct}%${d.hasta ? " hasta el " + fecha(d.hasta) : ""}`).join("; ") + "." : ""}</p>
      <h3>MEDIOS DE PAGO</h3>
      <p class="legal">${CPS.mediosHTML(cfg.matricula.mediosPago)}</p>
      <p class="legal"><i>Documento de cobro interno de CORPOSEPI. La factura electrónica con validez ante la DIAN se emite al confirmar el pago. Son ${esc(enLetras(k.total).toLowerCase())} m/cte.</i></p>
    </div>`;
  }

  // ---------- FOLIO DE MATRÍCULA ----------
  function folio(i, m, cfg) {
    const td = (t, v, cs) => `<td${cs ? ` colspan="${cs}"` : ""}><b>${t}</b>${esc(v) || "&nbsp;"}</td>`;
    const fs = firmantes(i, m);
    return `<div class="hoja">
      <div class="enc"><img src="logo.png" alt="">
        <div><h1>FOLIO DE MATRÍCULA N.° ${esc(m.folio)}</h1><p>${RAZON} · NIT ${NIT}<br>Servicio de apoyo educativo · Año ${C.anio}</p></div>
        <div class="estado-imp"><b>Folio ${esc(m.folio)}</b><br>Inscripción ${esc(i.codigo)}<br>Matrícula: ${m.estado === "confirmada" ? "<b>CONFIRMADA</b>" : "En revisión"}<br>${fecha(m.enviada, true)}</div>
        ${CPS.fotoSrc(i) ? `<img class="foto-imp" src="${esc(CPS.fotoSrc(i))}" alt="Foto">` : `<div class="foto-imp">FOTO</div>`}
      </div>
      <h3>DATOS DEL ESTUDIANTE</h3>
      <table>
        <tr>${td("Nombres", [i.nombre1, i.nombre2].filter(Boolean).join(" "), 2)}${td("Apellidos", [i.apellido1, i.apellido2].filter(Boolean).join(" "), 2)}</tr>
        <tr>${td("Documento", (i.tipoDoc || "") + " " + (i.numDoc || ""))}${td("Fecha de nacimiento", i.fechaNacimiento)}${td("EPS", i.eps)}${td("RH", i.rh)}</tr>
        <tr>${td("Grado del servicio de apoyo educativo", i.grado)}${td("Nivel", nivelDe(i.grado))}${td("Modalidad", i.modalidad)}${td("Tipo", TIPOS[i.tipoEstudiante])}</tr>
        <tr>${td("Dirección", i.direccion, 2)}${td("Barrio", i.barrio)}${td("Vive con", i.viveCon)}</tr>
      </table>
      <h3>FAMILIA Y ACUDIENTE</h3>
      <table>
        <tr>${td("Madre", i.madreNombre, 2)}${td("C.C.", i.madreCC)}${td("Celular", i.madreCel)}</tr>
        <tr>${td("Padre", i.padreNombre, 2)}${td("C.C.", i.padreCC)}${td("Celular", i.padreCel)}</tr>
        <tr>${td("Acudiente", i.acuNombre + " (" + (i.acuParentesco || "") + ")", 2)}${td("C.C.", i.acuCC)}${td("Celular", i.acuTel)}</tr>
        <tr>${td("Responsable financiero", respOAcudiente(i).nombre, 2)}${td("C.C.", (respOAcudiente(i).cc || "") + (m.acuExpedida ? " de " + m.acuExpedida : ""))}${td("Celular", respOAcudiente(i).tel)}</tr>
        <tr>${td("Emergencia", i.emeNombre, 2)}${td("Teléfono", i.emeTel)}${td("Correo", m.acuCorreo || i.acuCorreo)}</tr>
      </table>
      <h3>DOCUMENTOS ENTREGADOS</h3>
      <table>${Object.values(m.docs || {}).map(d => `<tr><td>${esc(d.titulo)}</td><td>${d.ok ? "✔ Adjuntado" : "Pendiente"}</td></tr>`).join("")}</table>
      <h3>PAGO DE MATRÍCULA</h3>
      <table>${[["Pago", i.pagoMatricula], ["Segundo pago", i.pagoMatricula2]].filter(x => x[1]).map(([t, p]) => `<tr>${td(t === "Pago" ? "Factura " + ((i.factura && i.factura.numero) || "") : t, p.plan === "cuotas" ? "1.er pago (50 %)" : p.plan === "cuota2" ? "2.º pago (50 %)" : "Contado")}${td("Valor pagado", pesos(p.valor) + (p.pagador ? " · pagado por " + esc(p.pagador) : ""))}${td("Fecha", p.fecha)}${td("Estado", p.estado === "aprobado" ? "Aprobado" : p.estado === "rechazado" ? "Rechazado" : "En revisión")}</tr>`).join("")}
        ${(() => {
          // valor de la matrícula, pagado y saldo (la línea del saldo desaparece cuando se paga todo)
          if (!cfg || !i.pagoMatricula || i.pagoMatricula.estado === "rechazado") return "";
          const pl = planDe(i, cfg), sal = Math.max(0, pl.total - pl.pagado);
          return `<tr>${td("Valor de la matrícula", pesos(pl.total))}${td("Total pagado (aprobado)", pesos(pl.pagado))}${sal > 0
            ? `<td colspan="2" style="background:#fdecee"><b>Saldo pendiente</b><span style="font-weight:800;color:#a10f1f">${pesos(sal)}</span>${pl.cuotas ? ` — a más tardar el ${fecha(pl.k.cuota2Hasta)}` : ""}${pl.revision > 0 ? ` (${pesos(pl.revision)} en revisión)` : ""}</td>`
            : `<td colspan="2"><b>Saldo</b>✔ Matrícula pagada completa</td>`}</tr>${abonoFila(i, cfg, 4)}`;
        })()}</table>
      <p class="legal">Con la firma de este folio, el estudiante y su familia formalizan la matrícula ${C.anio} en el servicio de apoyo educativo de CORPOSEPI®, aceptan el Proyecto Educativo, el Manual de Convivencia y el Modelo Educativo CORPOSEPI®, y declaran que la información suministrada es veraz. Datos tratados conforme a la Ley 1581 de 2012.</p>
      <div class="firmas-doc">${fs.map(x => firma((m.firmas || {})[x.k], x.rol, x.doc)).join("")}${firmaRep(cfg, m)}</div>
    </div>`;
  }

  // ---------- CONTRATO DE SERVICIO DE APOYO EDUCATIVO ----------
  function contrato(i, m, cfg) {
    const k = CPS.calcFactura(i, cfg), f = (m.firmas || {}), rf = respOAcudiente(i), fr = f[rf.k];
    return `<div class="hoja">
      ${encabezado("CONTRATO DE PRESTACIÓN DEL SERVICIO DE APOYO EDUCATIVO " + C.anio, "Anexo al folio de matrícula N.° " + esc(m.folio))}
      <p class="legal">Entre los suscritos, a saber: <b>EL PRESTADOR DEL SERVICIO:</b> Corporación de Servicios Educativos Pensamiento e Innovación — CORPOSEPI®, persona jurídica sin ánimo de lucro, inscrita en la Cámara de Comercio de Facatativá, NIT ${NIT}, domiciliada en Madrid, Cundinamarca, representada legalmente por ${REP}, quien en adelante se denominará EL PRESTADOR; y <b>EL BENEFICIARIO / RESPONSABLE FINANCIERO:</b> ${L(rf.nombre)}, identificado(a) con C.C. ${L(rf.cc)}${m.acuExpedida ? " de " + esc(m.acuExpedida) : ""}, con dirección ${L(i.direccion)} (${esc(i.barrio)}), Madrid, Cundinamarca, teléfono ${L(rf.tel)}, correo ${L(rf.correo || m.acuCorreo)}, en representación del estudiante <b>${esc(nombreEst(i))}</b>, ${esc(i.tipoDoc)} ${esc(i.numDoc)}, grado del servicio de apoyo educativo <b>${esc(i.grado)}</b> (${esc(nivelDe(i.grado))}), modalidad <b>${esc(i.modalidad || "—")}</b>; han acordado celebrar el presente contrato, sujeto a las siguientes cláusulas:</p>
      <p class="legal"><b>PRIMERA — OBJETO.</b> CORPOSEPI® se compromete a prestar el servicio de apoyo educativo y acompañamiento pedagógico flexible al estudiante identificado, conforme al Modelo Educativo CORPOSEPI®, que incluye: proyectos integradores, educación experiencial itinerante, acceso a la Plataforma Aprende, seguimiento formativo cualitativo, acciones articuladoras (LEO, STEAM, Inteligencia Financiera, Inteligencia Emocional, Medio Ambiente, Alimentación Saludable, Marketing y Emprendimiento), y los demás servicios propios del modelo pedagógico de la Corporación.</p>
      <p class="legal"><b>SEGUNDA — MODALIDAD DEL SERVICIO.</b> El servicio se prestará en modalidad <b>${esc(i.modalidad || "—")}</b>. CORPOSEPI® opera como plataforma educativa itinerante, utilizando espacios comunitarios, bibliotecas, parques, cafés culturales y entornos naturales como aulas contextuales, conforme a su modelo pedagógico experiencial.</p>
      <p class="legal"><b>TERCERA — DURACIÓN.</b> El presente contrato tiene vigencia para el período académico ${C.anio}, desde febrero hasta noviembre de ${C.anio}. Se renueva automáticamente, salvo comunicación en contrario con 30 días de anticipación.</p>
      <p class="legal"><b>CUARTA — VALOR DEL SERVICIO Y FORMA DE PAGO.</b> El valor de la matrícula ${C.anio} es de ${pesos(k.base)} (${enLetras(k.base)}).${k.escalas.length ? ` Pagada completa hasta el ${fecha(k.escalas[k.escalas.length - 1].hasta)}, se mantiene el valor 2026 de ${pesos(k.escalas[k.escalas.length - 1].total)} (${enLetras(k.escalas[k.escalas.length - 1].total)}).` : ""}${k.dosCuotas ? ` También puede pagarse en dos (2) pagos del 50 %, sin descuento, el segundo a más tardar el ${fecha(k.cuota2Hasta)}.` : ""}${k.apartarHasta ? ` En todos los casos es obligatorio pagar mínimo el 50 % de la matrícula hasta el ${fecha(k.apartarHasta)} para apartar el cupo con la entidad aliada.` : ""} El valor mensual del servicio, en modalidad ${esc(i.modalidad || "Presencial")}, es de <b>${pesos(k.pension)}</b> (${enLetras(k.pension)}) durante ${k.meses} meses (febrero a noviembre), pagaderos dentro de los primeros ${k.pensionDia} días calendario de cada mes, por transferencia, PSE o efectivo.${k.pensionDescPct > 0 ? ` Si la matrícula se pagó completa con el valor 2026, EL BENEFICIARIO tiene derecho a un descuento del ${k.pensionDescPct}% en la pensión (${pesos(k.pensionConDesc)}) en cada mes que pague dentro de los primeros ${k.pensionDia} días calendario; el pago posterior a esa fecha se liquida por el valor pleno de la pensión de ese mes.` : ""}${CPS.ganaDescPension(i, cfg, i.pagoMatricula) ? " <b>Esta matrícula fue pagada con el valor 2026 y tiene derecho al descuento en la pensión.</b>" : ""} Los pagos se soportarán mediante FACTURA ELECTRÓNICA emitida por CORPOSEPI®, la cual constituye el comprobante válido de pago. EL BENEFICIARIO se compromete a conservar las facturas recibidas.</p>
      <p class="legal"><b>QUINTA — OBLIGACIONES DE CORPOSEPI®.</b> (a) Prestar el servicio en las condiciones acordadas; (b) Emitir la factura electrónica mensual oportunamente; (c) Mantener informada a la familia sobre el proceso formativo del estudiante; (d) Respetar la privacidad y datos personales del estudiante y su familia conforme a la Ley 1581 de 2012; (e) Aplicar el Modelo Educativo CORPOSEPI® con rigor pedagógico y evaluación formativa.</p>
      <p class="legal"><b>SEXTA — OBLIGACIONES DEL BENEFICIARIO.</b> (a) Pagar puntualmente el valor mensual acordado; (b) Participar activamente en el proceso formativo del estudiante; (c) Gestionar la matrícula formal del estudiante en la institución educativa certificadora correspondiente; (d) Informar oportunamente cualquier cambio en los datos de contacto; (e) Cumplir el reglamento y los acuerdos pedagógicos del Modelo CORPOSEPI®.</p>
      <p class="legal"><b>SÉPTIMA — CONSECUENCIAS DEL INCUMPLIMIENTO EN EL PAGO.</b> El incumplimiento en el pago de dos (2) o más mensualidades consecutivas facultará a CORPOSEPI® para: (a) Suspender la prestación del servicio hasta la regularización del pago; (b) Cobrar intereses de mora a la tasa máxima legal permitida; (c) Iniciar el proceso de cobro prejudicial y judicial utilizando los títulos valores suscritos como garantía; (d) Reportar la obligación a centrales de riesgo. La suspensión del servicio no exime al BENEFICIARIO de la obligación de pago.</p>
      <p class="legal"><b>OCTAVA — GARANTÍAS.</b> Como garantía del cumplimiento de las obligaciones de pago, EL BENEFICIARIO suscribe conjuntamente con este contrato un PAGARÉ EN BLANCO con su CARTA DE INSTRUCCIONES, documentos que forman parte integral del presente acuerdo y podrán ser utilizados por CORPOSEPI® en caso de incumplimiento, previo agotamiento de gestiones amigables de cobro.</p>
      <p class="legal"><b>NOVENA — TRATAMIENTO DE DATOS PERSONALES.</b> EL BENEFICIARIO autoriza a CORPOSEPI® para recolectar, almacenar y utilizar sus datos personales y los del estudiante con la finalidad exclusiva de prestar el servicio contratado, gestionar el cobro de las obligaciones económicas y cumplir con las obligaciones legales, de conformidad con la Ley 1581 de 2012 y el Decreto 1377 de 2013.</p>
      <p class="legal"><b>DÉCIMA — MÉRITO EJECUTIVO Y LEY APLICABLE.</b> El presente contrato, junto con las facturas electrónicas emitidas, presta mérito ejecutivo conforme al artículo 422 del Código General del Proceso. Se rige por las leyes colombianas, especialmente el Código Civil, el Código de Comercio y la normativa de educación flexible vigente. Para cualquier controversia, las partes se someten a los jueces competentes del municipio de Madrid, Cundinamarca.</p>
      <p class="legal"><b>UNDÉCIMA — DECLARACIONES FINALES.</b> Las partes declaran: (a) Haber leído y comprendido íntegramente el presente contrato; (b) Suscribirlo de manera libre y espontánea; (c) Que la información suministrada es veraz; (d) Que están de acuerdo con el Modelo Pedagógico CORPOSEPI® y sus características de flexibilidad estructurada, evaluación formativa y educación experiencial itinerante.</p>
      <p class="legal">En constancia, se firma electrónicamente en Madrid, Cundinamarca, el ${hoyLargo(fr && fr.fecha)}.</p>
      <div class="firmas-doc">${firmaRep(cfg, m)}${firma(fr || { nombre: rf.nombre }, "EL BENEFICIARIO / RESPONSABLE FINANCIERO", "C.C. " + esc(rf.cc))}${
        // también firman, con su rol, el acudiente y los padres que firman la matrícula
        firmantes(i, m).filter(x => x.k !== "estudiante" && x.k !== rf.k).map(x => firma(f[x.k] || { nombre: x.nombre }, x.rol.replace(" · Responsable financiero", ""), esc(x.doc))).join("")}</div>
    </div>`;
  }

  // ---------- PAGARÉ EN BLANCO + CARTA DE INSTRUCCIONES ----------
  function pagare(i, m, cfg) {
    const rf = respOAcudiente(i), fr = (m.firmas || {})[rf.k];
    const f = (m.firmas || {}), n = "P" + String(C.anio).slice(2) + "-" + esc(m.folio);
    return `<div class="hoja">
      ${encabezado("PAGARÉ N.° " + n, "Título valor — suscrito en blanco con carta de instrucciones")}
      <table><tr><td><b>Ciudad y fecha</b>Madrid, Cundinamarca, ${hoyLargo(fr && fr.fecha)}</td><td><b>Suscriptor</b>${esc(rf.nombre)}</td><td><b>C.C.</b>${esc(rf.cc)}${m.acuExpedida ? " de " + esc(m.acuExpedida) : ""}</td><td><b>Teléfono</b>${esc(rf.tel)}</td></tr>
        <tr><td colspan="4"><b>Dirección</b>${esc(i.direccion)} · ${esc(i.barrio)} · Madrid, Cundinamarca</td></tr></table>
      <p class="legal">Yo, <b>${esc(rf.nombre)}</b>, mayor de edad, vecino(a) de Madrid, Cundinamarca, identificado(a) con C.C. N.° <b>${esc(rf.cc)}</b>${m.acuExpedida ? " expedida en " + esc(m.acuExpedida) : ""}, me obligo a pagar INCONDICIONALMENTE y a la orden de la CORPORACIÓN DE SERVICIOS EDUCATIVOS PENSAMIENTO E INNOVACIÓN — CORPOSEPI®, con NIT ${NIT}, la suma de: VALOR $ ______________________ ( ____________________________________________ PESOS MONEDA LEGAL COLOMBIANA ), pagaderos en la ciudad de Madrid, Cundinamarca, o donde me sea requerido, en la fecha de vencimiento ____ de ______________ de ______.</p>
      <p class="legal">El presente PAGARÉ se suscribe EN BLANCO de buena fe, con los espacios en blanco que serán diligenciados por el tenedor legítimo — CORPOSEPI® — conforme a la CARTA DE INSTRUCCIONES suscrita en la misma fecha, la cual es parte integral e inseparable del presente título valor. En caso de mora, reconozco intereses a la tasa máxima legal permitida desde la fecha de vencimiento hasta el pago total. El incumplimiento faculta al tenedor para llenar los espacios en blanco y ejercer la acción cambiaria directa sin requerimiento previo. Renuncio al beneficio de excusión y señalo como domicilio para cobro el indicado en este documento.</p>
      <p class="legal">Este pagaré presta mérito ejecutivo conforme a los artículos 619 y ss. del Código de Comercio y el artículo 422 del Código General del Proceso. Suscrito en Madrid, Cundinamarca. Garantiza las obligaciones del contrato de servicio de apoyo educativo ${C.anio}, estudiante ${esc(nombreEst(i))}, folio de matrícula N.° ${esc(m.folio)}.</p>
      <div class="firmas-doc">${firma(fr, "FIRMA DEL SUSCRIPTOR", "C.C. " + esc(rf.cc))}${firma(null, "CODEUDOR / AVALISTA (si aplica)")}</div>
    </div>
    <div class="hoja salto">
      ${encabezado("CARTA DE INSTRUCCIONES — PAGARÉ EN BLANCO N.° " + n)}
      <p class="legal">Madrid, Cundinamarca, ${hoyLargo(fr && fr.fecha)}<br>Señores: ${RAZON}. Representante Legal: ${REP}.</p>
      <p class="legal">Por medio de la presente carta de instrucciones, yo, <b>${esc(rf.nombre)}</b>, C.C. <b>${esc(rf.cc)}</b>, le autorizo expresa e irrevocablemente para diligenciar el PAGARÉ EN BLANCO N.° ${n} que he suscrito en la fecha indicada, conforme a las siguientes instrucciones:</p>
      <p class="legal"><b>PRIMERA — CAUSALES PARA DILIGENCIAR EL PAGARÉ.</b> Usted queda autorizado para diligenciar el pagaré cuando ocurra cualquiera de las siguientes circunstancias: a) Cuando deje de pagar una (1) o más de las cuotas acordadas en el plan de pago establecido en el Contrato de Prestación del Servicio de Apoyo Educativo suscrito en la misma fecha. b) Cuando deje de pagar dos (2) o más mensualidades corrientes del servicio. c) Cuando incurra en cualquier declaración falsa en el contrato. d) Cuando inicie un proceso de insolvencia o cesación de pagos.</p>
      <p class="legal"><b>SEGUNDA — VALOR A DILIGENCIAR.</b> El valor corresponderá a la totalidad de la deuda exigible en el momento del incumplimiento, que incluirá: a) El saldo insoluto de la deuda reconocida en el Contrato. b) Las mensualidades corrientes vencidas no pagadas. c) Los intereses de mora causados a la tasa máxima legal permitida. d) Los gastos de cobranza prejudicial y judicial en que incurra CORPOSEPI®.</p>
      <p class="legal"><b>TERCERA — FECHA DE VENCIMIENTO.</b> Podrá consignar como fecha de vencimiento la fecha en que ocurra el incumplimiento que da lugar al diligenciamiento, o la fecha inmediatamente siguiente a la del vencimiento de la última cuota incumplida. En cualquier caso, la fecha de vencimiento no podrá ser anterior a la fecha en que se registre el incumplimiento.</p>
      <p class="legal"><b>CUARTA — LUGAR DE PAGO.</b> El municipio de Madrid, Cundinamarca, o aquel que usted determine conveniente para el ejercicio de la acción de cobro.</p>
      <p class="legal"><b>QUINTA — NOTIFICACIÓN PREVIA.</b> Antes de diligenciar el pagaré, CORPOSEPI® realizará al menos una (1) gestión de cobro amigable mediante comunicación escrita o electrónica al correo o número de WhatsApp registrado, con un plazo mínimo de cinco (5) días hábiles para que el BENEFICIARIO realice el pago o proponga una solución. Si transcurrido dicho plazo no hay respuesta o pago efectivo, procederá el diligenciamiento del pagaré sin necesidad de autorización adicional.</p>
      <p class="legal"><b>SEXTA — DECLARACIONES DEL SUSCRIPTOR.</b> Declaro expresamente: (a) Que la presente carta de instrucciones se otorga de manera libre, consciente y espontánea; (b) Que he sido informado(a) del alcance jurídico del pagaré en blanco y de la presente carta; (c) Que la deuda que origina el pagaré es real, líquida y existente; (d) Que autorizo a CORPOSEPI® para realizar el reporte a centrales de riesgo en caso de persistir el incumplimiento; (e) Que esta carta forma parte integral del Contrato de Prestación del Servicio de Apoyo Educativo suscrito en la misma fecha.</p>
      <div class="firmas-doc">${firma(fr, "EL SUSCRIPTOR", "C.C. " + esc(rf.cc))}${firma(null, "EL CODEUDOR / AVALISTA (si aplica)")}${firmaRep(cfg, m, "Recibido y aceptado — CORPOSEPI®")}</div>
    </div>`;
  }

  // ---------- CARNÉ DIGITAL 2027 ----------
  function carne(c) {
    const url = location.href.replace(/[^/]*$/, "") + "carnet.html?id=" + encodeURIComponent(c.id);
    return `<div class="carne">
      <div class="carne-top"><img src="logo.png" alt=""><div><b>CORPOSEPI</b><small>Servicio de apoyo educativo</small></div><span>${esc(c.ano)}</span></div>
      <div class="carne-cuerpo">
        ${c.photo ? `<img class="carne-foto" src="${esc(c.photo)}" alt="Foto">` : `<div class="carne-foto"></div>`}
        <div class="carne-datos">
          <div class="carne-nom">${esc(c.nombres)}<br>${esc(c.apellidos)}</div>
          <div><small>${esc(c.tipodoc)}</small> ${esc(c.numdoc)}</div>
          <div><small>Grado</small> ${esc(c.grado)}</div>
          <div><small>Modalidad</small> ${esc(c.jornada)}</div>
          <div><small>RH</small> ${esc(c.rh || "—")} · <small>EPS</small> ${esc(c.eps || "—")}</div>
        </div>
      </div>
      <div class="carne-pie"><div><small>Carné</small> <b>${esc(c.id)}</b><br><small>Vigencia</small> <b>${esc(c.vigencia)}</b><br><small>Emergencia</small> ${esc(c.emergencia || "")}</div><div class="carne-qr" data-qr="${esc(url)}"></div></div>
      <div class="carne-estado ${c.status === "active" ? "ok" : ""}">${c.status === "active" ? "✔ ESTUDIANTE ACTIVO " + esc(c.ano) : "INACTIVO"}</div>
    </div>`;
  }
  function pintarQR(cont) {
    cont.querySelectorAll("[data-qr]").forEach(el => {
      el.innerHTML = "";
      if (window.QRCode) new QRCode(el, { text: el.dataset.qr, width: 92, height: 92, correctLevel: QRCode.CorrectLevel.M });
    });
  }

  window.DOCS = { telDe, responsable, opcionesResponsable, respOAcudiente, factura, planDe, folio, contrato, pagare, carne, pintarQR, firmantes };
})();
