"use strict";
/* Genera la planilla en Excel (ExcelJS) y PDF (jsPDF + autotable), con el formato de la planilla original. */
window.Exportar = (() => {
  const AZUL = "1F3864", AZUL2 = "2F5597", CLARO = "EEF2F8", BORDE = "C9D3E3", GRIS = "5B6575", ROJO = "B42318";
  const TITULO = "PLANILLA DE GASTOS DE MOVILIDAD", SUB = "Por trabajador · DS 159-2007-EF, Art. 37 inc. a1) literal V del LIR";
  const money = n => Number(n || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fTxt = iso => { if (!iso) return ""; const [y, m, d] = iso.split("-"); return `${d}/${m}/${y}`; };
  const ahora = () => { const d = new Date(), z = x => String(x).padStart(2, "0"); return `${z(d.getDate())}/${z(d.getMonth() + 1)}/${d.getFullYear()} ${z(d.getHours())}:${z(d.getMinutes())}`; };
  const obs = p => `La movilidad diaria y por persona no puede ser superior al 4% de la RMV = S/ ${money(p.tope)}.`;
  const medida = url => new Promise(ok => { const i = new Image(); i.onload = () => ok({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => ok({ w: 3, h: 1 }); i.src = url; });
  const tipoImg = url => /^data:image\/png/.test(url) ? "png" : "jpeg";
  const encaja = (m, mw, mh) => { const k = Math.min(mw / m.w, mh / m.h); return { w: m.w * k, h: m.h * k }; };
  const ultimaDelDia = p => { const u = {}; p.lineas.forEach((l, i) => u[l.fecha] = i); return u; };
  const ceco = p => p.ceco + (p.cecod ? " - " + p.cecod : "");

  async function excel(p) {
    const wb = new ExcelJS.Workbook(); wb.creator = "Planillas de Movilidad V1.0";
    const ws = wb.addWorksheet("Planilla", { views: [{ showGridLines: false }] });
    ws.columns = [6, 12, 40, 30, 30, 13, 14].map(width => ({ width }));
    const fino = { style: "thin", color: { argb: "FF" + BORDE } }, caja = { top: fino, left: fino, bottom: fino, right: fino };
    const put = (ref, val, o = {}) => {
      const c = ws.getCell(ref.split(":")[0]); c.value = val;
      c.font = { name: "Calibri", size: o.size || 10, bold: !!o.bold, color: { argb: "FF" + (o.color || "10223A") } };
      c.alignment = { horizontal: o.align || "left", vertical: "middle", wrapText: true };
      if (o.bg) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + o.bg } };
      if (o.fmt) c.numFmt = o.fmt;
      if (ref.includes(":")) ws.mergeCells(ref);
      if (o.border) ws.getCell(ref.split(":")[0]).border = caja;
      return c;
    };
    const borde = (r, c1, c2) => { for (let c = c1; c <= c2; c++) ws.getRow(r).getCell(c).border = caja; };
    // Encabezado
    ws.getRow(1).height = 22; ws.getRow(2).height = 26; ws.getRow(3).height = 20;
    ws.mergeCells("A1:B3");
    const ml = encaja(await medida(p.logo), 125, 62);
    ws.addImage(wb.addImage({ base64: p.logo, extension: tipoImg(p.logo) }), { tl: { col: 0.15, row: 0.15 }, ext: { width: ml.w, height: ml.h } });
    put("C1:E1", `${p.emp.rs} · RUC ${p.emp.ruc}`, { bold: true, size: 10 });
    put("C2:E2", TITULO, { bold: true, size: 16, color: AZUL });
    put("C3:E3", SUB, { size: 9, color: GRIS });
    put("F1:G1", "N° DE PLANILLA", { bold: true, color: "FFFFFF", bg: AZUL, align: "center", size: 9 });
    put("F2:G2", p.codigo, { bold: true, size: 14, align: "center" });
    put("F3:G3", "Emisión: " + fTxt(p.emision), { size: 9, align: "center" });
    for (let r = 1; r <= 3; r++) borde(r, 6, 7);
    // Datos del trabajador
    put("A5:G5", "DATOS DEL TRABAJADOR", { bold: true, color: "FFFFFF", bg: AZUL2, size: 10 });
    const datos = [["APELLIDOS Y NOMBRES", p.nombres, "D.N.I.", p.dni], ["CECO", ceco(p), "PERIODO", p.periodo], ["EMPRESA", `${p.emp.rs} · RUC ${p.emp.ruc}`, "FECHA EMISIÓN", fTxt(p.emision)]];
    datos.forEach(([a, b, c, d], i) => {
      const r = 6 + i; ws.getRow(r).height = 18;
      put(`A${r}:B${r}`, a, { bold: true, bg: CLARO, size: 9 }); put(`C${r}:D${r}`, b); put(`E${r}`, c, { bold: true, bg: CLARO, size: 9 }); put(`F${r}:G${r}`, d);
      borde(r, 1, 7);
    });
    // Detalle
    put("A10:G10", "DETALLE DE DESPLAZAMIENTOS", { bold: true, color: "FFFFFF", bg: AZUL2, size: 10 });
    ["N°", "FECHA", "MOTIVO", "ORIGEN", "DESTINO", "IMPORTE S/", "TOTAL DÍA S/"].forEach((t, i) => { const c = ws.getRow(11).getCell(i + 1); c.value = t; c.font = { bold: true, size: 9, color: { argb: "FFFFFFFF" } }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + AZUL } }; c.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; c.border = caja; });
    ws.getRow(11).height = 20;
    const ult = ultimaDelDia(p); let r = 12;
    p.lineas.forEach((l, i) => {
      const [y, m, d] = l.fecha.split("-").map(Number), row = ws.getRow(r);
      row.values = [i + 1, new Date(Date.UTC(y, m - 1, d)), l.motivo, l.origen, l.destino, l.monto, ult[l.fecha] === i ? p.porDia[l.fecha] : null];
      row.eachCell({ includeEmpty: true }, (c, n) => { c.border = caja; c.font = { size: 10 }; c.alignment = { vertical: "middle", wrapText: true, horizontal: n === 1 ? "center" : n >= 6 ? "right" : "left" }; });
      row.getCell(2).numFmt = "dd/mm/yyyy"; row.getCell(6).numFmt = "#,##0.00"; row.getCell(7).numFmt = "#,##0.00";
      if (ult[l.fecha] === i && p.porDia[l.fecha] > p.tope) row.getCell(7).font = { size: 10, bold: true, color: { argb: "FF" + ROJO } };
      r++;
    });
    put(`A${r}:F${r}`, "TOTAL S/", { bold: true, align: "right", bg: CLARO });
    const tc = ws.getCell(`G${r}`); tc.value = { formula: `SUM(F12:F${r - 1})`, result: p.total }; tc.numFmt = "#,##0.00"; tc.font = { bold: true, size: 11 }; tc.alignment = { horizontal: "right" };
    borde(r, 1, 7); r++;
    put(`A${r}:G${r}`, p.letras, { bold: true }); r++;
    put(`A${r}:G${r}`, `Días: ${Object.keys(p.porDia).length}  ·  Viajes: ${p.lineas.length}  ·  Tope diario: S/ ${money(p.tope)}`, { color: GRIS, size: 9 }); r += 2;
    // Firmas
    const rf = r; ws.getRow(rf).height = 30; ws.getRow(rf + 1).height = 30;
    if (p.firma) { const mf = encaja(await medida(p.firma), 190, 70); ws.addImage(wb.addImage({ base64: p.firma, extension: tipoImg(p.firma) }), { tl: { col: 2.1, row: rf - 1 + 0.2 }, ext: { width: mf.w, height: mf.h } }); }
    r = rf + 2;
    const linea = { top: { style: "thin", color: { argb: "FF10223A" } } };
    put(`B${r}:C${r}`, "Firma del trabajador", { bold: true, align: "center" }); ws.getCell(`B${r}`).border = linea; ws.getCell(`C${r}`).border = linea;
    put(`E${r}:F${r}`, "V.B. Gerencia responsable", { bold: true, align: "center" }); ws.getCell(`E${r}`).border = linea; ws.getCell(`F${r}`).border = linea;
    r++;
    put(`B${r}:C${r}`, `${p.nombres}\nDNI ${p.dni}`, { align: "center", size: 9 }); ws.getRow(r).height = 28;
    put(`E${r}:F${r}`, "Nombre, firma y sello", { align: "center", size: 9 }); r += 2;
    const exc = Object.values(p.porDia).some(t => t > p.tope);
    put(`A${r}:G${r}`, "Observación: " + obs(p) + (exc ? " Los totales del día en rojo exceden el tope diario; el exceso no es deducible." : ""), { size: 9 }); ws.getRow(r).height = 28;
    ws.pageSetup = { orientation: "landscape", paperSize: 1, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printArea: `A1:G${r}`, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.2, footer: 0.3 } };
    ws.headerFooter.oddFooter = `&8Planilla ${p.codigo} · Generado el ${ahora()} · Página &P de &N`;
    const buf = await wb.xlsx.writeBuffer();
    return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }

  function pdf(p) {
    const { jsPDF } = window.jspdf, doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "letter" });
    doc.setProperties({ title: "Planilla de movilidad " + p.codigo, author: p.nombres, subject: TITULO });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 12, rgb = h => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4), 16)];
    const props = doc.getImageProperties(p.logo), lg = encaja({ w: props.width, h: props.height }, 42, 22);
    doc.addImage(p.logo, tipoImg(p.logo).toUpperCase(), M, M, lg.w, lg.h);
    const x0 = M + lg.w + 6;
    doc.setTextColor(16, 34, 58).setFont("helvetica", "bold").setFontSize(9.5).text(`${p.emp.rs} · RUC ${p.emp.ruc}`, x0, M + 4);
    doc.setTextColor(...rgb(AZUL)).setFontSize(16).text(TITULO, x0, M + 12);
    doc.setTextColor(...rgb(GRIS)).setFont("helvetica", "normal").setFontSize(8.5).text(SUB, x0, M + 18);
    const bw = 58, bx = W - M - bw;
    doc.setDrawColor(...rgb(AZUL)).setLineWidth(0.5).roundedRect(bx, M, bw, 22, 1.5, 1.5);
    doc.setFillColor(...rgb(AZUL)).rect(bx, M, bw, 6, "F");
    doc.setTextColor(255).setFont("helvetica", "bold").setFontSize(8).text("N° DE PLANILLA", bx + bw / 2, M + 4.2, { align: "center" });
    doc.setTextColor(16, 34, 58).setFontSize(13).text(p.codigo, bx + bw / 2, M + 13, { align: "center" });
    doc.setFont("helvetica", "normal").setFontSize(8).text("Emisión: " + fTxt(p.emision), bx + bw / 2, M + 19, { align: "center" });
    const seccion = (t, y) => { doc.setFillColor(...rgb(AZUL2)).rect(M, y, W - 2 * M, 6, "F"); doc.setTextColor(255).setFont("helvetica", "bold").setFontSize(8.5).text(t, M + 2, y + 4.2); return y + 7; };
    let y = seccion("DATOS DEL TRABAJADOR", M + 27);
    const lb = { fontStyle: "bold", fillColor: rgb(CLARO), cellWidth: 45 };
    doc.autoTable({
      startY: y, margin: { left: M, right: M }, theme: "grid",
      styles: { fontSize: 8.5, cellPadding: 1.6, lineColor: rgb(BORDE), lineWidth: 0.2, textColor: [16, 34, 58] },
      body: [["Apellidos y nombres", p.nombres, "D.N.I.", p.dni], ["Centro de costo (CECO)", ceco(p), "Periodo", p.periodo], ["Empresa", p.emp.rs, "Moneda", "Soles (S/)"]],
      columnStyles: { 0: lb, 2: lb },
    });
    y = seccion("DETALLE DE DESPLAZAMIENTOS", doc.lastAutoTable.finalY + 4);
    const ult = ultimaDelDia(p);
    const filas = p.lineas.map((l, i) => { const td = ult[l.fecha] === i, ex = td && p.porDia[l.fecha] > p.tope; return [i + 1, fTxt(l.fecha), l.motivo, l.origen, l.destino, money(l.monto), td ? money(p.porDia[l.fecha]) + (ex ? " *" : "") : ""]; });
    doc.autoTable({
      startY: y, margin: { left: M, right: M, bottom: 16 }, theme: "grid",
      head: [["N°", "Fecha", "Motivo", "Origen", "Destino", "Importe S/", "Total día S/"]],
      body: filas, foot: [[{ content: "TOTAL S/", colSpan: 6, styles: { halign: "right" } }, money(p.total)]],
      styles: { fontSize: 8.3, cellPadding: 1.4, lineColor: rgb(BORDE), lineWidth: 0.2, textColor: [16, 34, 58], valign: "middle" },
      headStyles: { fillColor: rgb(AZUL), textColor: 255, halign: "center", fontStyle: "bold" },
      footStyles: { fillColor: rgb(CLARO), textColor: [16, 34, 58], fontStyle: "bold", halign: "right" },
      columnStyles: { 0: { cellWidth: 9, halign: "center" }, 1: { cellWidth: 20 }, 5: { cellWidth: 22, halign: "right" }, 6: { cellWidth: 24, halign: "right" } },
      didParseCell: d => { if (d.section === "body" && d.column.index === 6 && String(d.cell.raw).endsWith("*")) { d.cell.styles.textColor = rgb(ROJO); d.cell.styles.fontStyle = "bold"; } },
    });
    y = doc.lastAutoTable.finalY + 6;
    if (y + 58 > H - 14) { doc.addPage(); y = M + 4; }
    doc.setTextColor(16, 34, 58).setFont("helvetica", "bold").setFontSize(9).text(p.letras, M, y);
    doc.setTextColor(...rgb(GRIS)).setFont("helvetica", "normal").setFontSize(8.5).text(`Días: ${Object.keys(p.porDia).length}   ·   Viajes: ${p.lineas.length}   ·   Tope diario: S/ ${money(p.tope)}`, M, y + 5);
    const yl = y + 32, cw = 80, c1 = W / 2 - cw - 15, c2 = W / 2 + 15;
    if (p.firma) { const fp = doc.getImageProperties(p.firma), f = encaja({ w: fp.width, h: fp.height }, 60, 20); doc.addImage(p.firma, tipoImg(p.firma).toUpperCase(), c1 + (cw - f.w) / 2, yl - f.h - 1, f.w, f.h); }
    doc.setDrawColor(16, 34, 58).setLineWidth(0.3).line(c1, yl, c1 + cw, yl).line(c2, yl, c2 + cw, yl);
    doc.setTextColor(16, 34, 58).setFont("helvetica", "bold").setFontSize(8.5).text("Firma del trabajador", c1 + cw / 2, yl + 4, { align: "center" }).text("V.B. Gerencia responsable", c2 + cw / 2, yl + 4, { align: "center" });
    doc.setFont("helvetica", "normal").setFontSize(8).text([p.nombres, "DNI " + p.dni], c1 + cw / 2, yl + 8, { align: "center" }).text("Nombre, firma y sello", c2 + cw / 2, yl + 8, { align: "center" });
    const exc = Object.values(p.porDia).some(t => t > p.tope);
    doc.setFontSize(8).text(doc.splitTextToSize("Observación: " + obs(p) + (exc ? " (*) Total del día que excede el tope diario; el exceso no es deducible." : ""), W - 2 * M), M, yl + 18);
    const n = doc.getNumberOfPages(), gen = ahora();
    for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setTextColor(...rgb(GRIS)).setFontSize(7.5).text(`${p.codigo} · Generado el ${gen}   ·   Página ${i} de ${n}`, W / 2, H - 7, { align: "center" }); }
    return doc.output("blob");
  }
  return { excel, pdf };
})();
