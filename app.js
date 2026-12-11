"use strict";
/* Planillas de Movilidad V1.0 - app sin servidor. Los datos se guardan en este navegador/equipo. */
{
const D = window.DATOS, EMPRESAS = D.empresas, CECOS = D.cecos, CECO_M = new Map(CECOS);
const TOPE = 49.20, KEY = "moviplan.datos.v1";
const GEN = new Set(["movilidad","taxi","pasaje","pasajes","viaje","viajes","traslado","traslados","varios","gestiones","gestion","diligencia","diligencias","trabajo","oficina","reunion","visita","-"]);
const S = { usuarios: [], planillas: [], yo: null, vista: "login", edit: null, lineas: [] };
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], v = $("#v");
const esc = x => String(x ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = n => Number(n || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const fTxt = iso => { if (!iso) return ""; const [y, m, d] = iso.split("-"); return `${d}/${m}/${y}`; };
const norm = s => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, " ");
const generico = m => { const n = norm(m); return n.length < 8 || GEN.has(n); };
const codigo = (dni, n) => `${dni}-${String(n).padStart(4, "0")}`;
const empresa = id => EMPRESAS.find(e => e.id == id) || EMPRESAS[0];
const rucTxt = e => e.ruc ? ` · RUC ${e.ruc}` : "";
const toast = m => { const t = document.createElement("div"); t.className = "toast"; t.textContent = m; document.body.append(t); setTimeout(() => t.remove(), 3200); };

/* ---------- almacenamiento ---------- */
function cargar() {
  try { const g = JSON.parse(localStorage.getItem(KEY) || "null"); if (g) { S.usuarios = g.usuarios || []; S.planillas = g.planillas || []; } }
  catch { toast("No se pudieron leer los datos guardados."); }
}
function guardar() {
  try { localStorage.setItem(KEY, JSON.stringify({ version: 1, usuarios: S.usuarios, planillas: S.planillas })); }
  catch { toast("No se pudo guardar: el almacenamiento del navegador está lleno o bloqueado."); }
}
if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});

async function hash(pw, sal) {
  try {
    const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
    const b = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: new TextEncoder().encode(sal), iterations: 120000, hash: "SHA-256" }, k, 256);
    return "p1$" + [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
  } catch { let h = 5381; for (const c of sal + pw) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return "s0$" + h.toString(16); }
}
const nuevaSal = () => [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, "0")).join("");

const faltan = u => [["nombres", "apellidos y nombres"], ["dni", "DNI"], ["ceco", "CECO"]].filter(([k]) => !String(u[k] || "").trim()).map(x => x[1]).concat(u.firma ? [] : ["firma"]);
const perfilOk = u => u && !faltan(u).length;
const misPlanillas = u => S.planillas.filter(p => p.uid === u.id);

/* ---------- navegación ---------- */
function pasos() {
  const u = S.yo, tiene = u && misPlanillas(u).length;
  const L = [["Ingresar o crear usuario", !!u], ["Completar mi perfil", perfilOk(u)], ["Crear planilla", tiene], ["Descargar Excel o PDF", tiene]];
  const act = !u ? 0 : !perfilOk(u) ? 1 : !tiene ? 2 : 3;
  $("#pasos").innerHTML = L.map(([t, ok], i) => `<span class="paso ${i === act ? "on" : ok ? "ok" : ""}">${ok ? "✓ " : (i + 1) + ". "}${t}</span>`).join("");
}
function nav() {
  const u = S.yo;
  $("#quien").textContent = u ? `${u.nombres || u.usuario} · ${u.usuario}` : "Sin sesión";
  $("#nav").innerHTML = u ? [["planillas", "Mis planillas", !perfilOk(u)], ["perfil", "Mi perfil"], ["respaldo", "Respaldo"], ["salir", "Salir"]]
    .map(([k, t, dis]) => `<button data-n="${k}" class="${S.vista === k || (k === "planillas" && S.vista === "editor") ? "on" : ""}" ${dis ? 'disabled title="Completa tu perfil primero"' : ""}>${t}</button>`).join("") : "";
  $$("#nav button").forEach(b => b.onclick = () => {
    if (b.dataset.n === "salir") { S.yo = null; sessionStorage.removeItem("moviplan.sesion"); ir("login"); toast("Sesión cerrada"); }
    else ir(b.dataset.n);
  });
}
function ir(x) {
  guardar(); S.vista = x; nav(); pasos();
  ({ login: vLogin, perfil: vPerfil, planillas: vPlanillas, editor: vEditor, respaldo: vRespaldo })[x]();
  scrollTo(0, 0);
}

/* ---------- login / registro ---------- */
function vLogin() {
  let modo = S.usuarios.length ? "in" : "reg";
  const pintar = () => {
    v.innerHTML = `<div class="login">
    <h2>${modo === "in" ? "Ingresar" : "Crear usuario"}</h2>
    ${S.usuarios.length ? `<div class="tabs"><button data-m="in" class="${modo === "in" ? "on" : ""}">Ingresar</button><button data-m="reg" class="${modo === "reg" ? "on" : ""}">Crear usuario</button></div>`
      : `<p class="aviso">Primera vez en este equipo: crea tu usuario y clave. Luego cada persona puede crear el suyo desde «Crear usuario».</p>`}
    <form id="f" class="login" style="margin:0">
      <label>Usuario<input name="usuario" autocomplete="username" autocapitalize="none" required></label>
      <label>Clave<input name="clave" type="password" autocomplete="${modo === "reg" ? "new-password" : "current-password"}" required ${modo === "reg" ? 'minlength="6"' : ""}></label>
      ${modo === "reg" ? `<label>Repetir clave<input name="clave2" type="password" autocomplete="new-password" required></label>` : ""}
      <button class="btn pri">${modo === "in" ? "Ingresar" : "Crear usuario y continuar"}</button>
      <p class="mut" id="msg" role="alert"></p>
    </form>
    ${!S.usuarios.length ? `<p class="mut">¿Ya usabas la app en otro equipo? Ve a <a href="#" id="imp">importar un respaldo</a>.</p>` : ""}</div>`;
    $$(".tabs button").forEach(b => b.onclick = () => { modo = b.dataset.m; pintar(); });
    const imp = $("#imp"); if (imp) imp.onclick = ev => { ev.preventDefault(); importar(); };
    $("#f").onsubmit = async ev => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(ev.target)), msg = $("#msg");
      d.usuario = d.usuario.trim().toLowerCase();
      if (modo === "reg") {
        if (S.usuarios.some(u => u.usuario === d.usuario)) return msg.textContent = "Ese usuario ya existe en este equipo.";
        if (d.clave !== d.clave2) return msg.textContent = "Las claves no coinciden.";
        const sal = nuevaSal();
        const u = { id: Date.now(), usuario: d.usuario, sal, hash: await hash(d.clave, sal), sig: 1, empresa: 1, creado: new Date().toISOString() };
        S.usuarios.push(u); entrar(u); toast("Usuario creado. Ahora completa tu perfil."); ir("perfil");
      } else {
        const u = S.usuarios.find(x => x.usuario === d.usuario);
        if (!u || u.hash !== await hash(d.clave, u.sal)) return msg.textContent = "Usuario o clave incorrectos.";
        entrar(u); ir(perfilOk(u) ? "planillas" : "perfil");
      }
    };
  };
  pintar();
}
function entrar(u) { S.yo = u; try { sessionStorage.setItem("moviplan.sesion", String(u.id)); } catch {} }

/* ---------- perfil ---------- */
function vPerfil() {
  const u = S.yo, f = faltan(u), conPlanillas = misPlanillas(u).length > 0;
  v.innerHTML = `${f.length ? `<p class="aviso">Antes de crear planillas completa: <b>${esc(f.join(", "))}</b>.</p>` : `<p class="okmsg">✓ Perfil completo. Ya puedes crear planillas.</p>`}
  <h2>Mi perfil</h2><p class="mut">Estos datos se copian a cada planilla nueva.</p>
  <form id="fp" class="grid" style="margin-top:14px">
    <label>D.N.I.<input name="dni" value="${esc(u.dni)}" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" required ${conPlanillas ? "readonly title='Ya tienes planillas con este DNI'" : ""}></label>
    <label>Apellidos y nombres<input name="nombres" value="${esc(u.nombres)}" required></label>
    <label>Empresa<select name="empresa">${EMPRESAS.map(e => `<option value="${e.id}" ${e.id == u.empresa ? "selected" : ""}>${esc(e.rs)}${rucTxt(e)}</option>`).join("")}</select></label>
    <label>CECO<input name="ceco" list="lceco" value="${esc(u.ceco)}" inputmode="numeric" placeholder="Código" required autocomplete="off"><span class="mut" id="cecomsg" style="font-weight:400"></span></label>
    <label>Centro de costo<input name="cecod" list="lcecod" value="${esc(u.cecod)}" placeholder="Escribe para buscar" autocomplete="off"></label>
    <label>Siguiente N° de planilla<input name="sig" type="number" min="1" max="9999" value="${u.sig}"><span class="mut" style="font-weight:400">Próxima: <b id="prox">${u.dni ? codigo(u.dni, u.sig) : "— (falta DNI)"}</b>. Si ya emitías planillas, pon el número que sigue.</span></label>
    <datalist id="lceco">${CECOS.map(([c, n]) => `<option value="${esc(c)}">${esc(n)}</option>`).join("")}</datalist>
    <datalist id="lcecod">${CECOS.map(([c, n]) => `<option value="${esc(n)}">${esc(c)}</option>`).join("")}</datalist>
  </form>
  <div class="sec grid">
    <div><h3>Mi firma</h3><p class="mut">Dibújala con el dedo o el mouse, o sube una foto sobre fondo blanco.</p>
      <canvas class="pad" id="pad"></canvas>
      <div class="fila" style="margin-top:8px"><button class="btn ch" id="pl">Limpiar</button><button class="btn ch" id="pu">Usar este trazo</button>
        <label class="btn ch" style="display:inline-flex;align-items:center">Subir imagen<input type="file" id="ff" accept="image/png,image/jpeg" hidden></label></div></div>
    <div><h3>Firma guardada</h3><p class="mut">Así saldrá en la planilla.</p><div class="firma" id="fv">${u.firma ? `<img src="${u.firma}" alt="Firma">` : "Sin firma"}</div></div>
  </div>
  <div class="fila sec"><button class="btn pri" id="gp">Guardar perfil</button></div>
  <div class="sec"><h3>Cambiar clave</h3><form id="fc" class="grid" style="margin-top:10px">
    <label>Clave actual<input name="a" type="password" autocomplete="current-password" required></label>
    <label>Nueva clave<input name="n" type="password" minlength="6" autocomplete="new-password" required></label>
    <div style="align-self:end"><button class="btn">Cambiar clave</button></div></form></div>`;
  const fm = $("#fp"), ci = fm.ceco, di = fm.cecod, msg = $("#cecomsg");
  const chk = () => { const c = ci.value.trim(); msg.textContent = !c ? "" : CECO_M.has(c) ? "✓ CECO encontrado" : "Este código no está en la lista de CECOs."; };
  ci.addEventListener("input", () => { const n = CECO_M.get(ci.value.trim()); if (n) di.value = n; chk(); });
  di.addEventListener("input", () => { const f = CECOS.filter(([, n]) => n === di.value.trim()); if (f.length === 1) { ci.value = f[0][0]; chk(); } });
  chk();
  const prox = () => { $("#prox").textContent = /^[0-9]{8}$/.test(fm.dni.value) ? codigo(fm.dni.value, Math.max(+fm.sig.value || 1, 1)) : "— (falta DNI)"; };
  fm.dni.oninput = prox; fm.sig.oninput = prox;
  const ponerFirma = url => { u.firma = url; $("#fv").innerHTML = `<img src="${url}" alt="Firma">`; };
  padFirma($("#pad"), $("#pl"), $("#pu"), ponerFirma);
  $("#ff").onchange = ev => { const fl = ev.target.files[0]; if (fl) imagenAPng(fl).then(ponerFirma).catch(() => toast("No se pudo leer la imagen.")); };
  $("#gp").onclick = () => {
    if (!fm.reportValidity()) return;
    const d = Object.fromEntries(new FormData(fm));
    const minSig = Math.max(0, ...misPlanillas(u).map(p => p.n || 0)) + 1;
    if (+d.sig < minSig) return toast(`El siguiente N° debe ser al menos ${minSig} (ya usado).`);
    if (!u.firma) return toast("Falta tu firma: dibújala o sube una imagen.");
    Object.assign(u, { dni: d.dni.trim(), nombres: d.nombres.trim(), empresa: +d.empresa, ceco: d.ceco.trim(), cecod: d.cecod.trim(), sig: Math.min(Math.max(+d.sig || 1, 1), 9999) });
    toast("Perfil guardado."); ir("planillas");
  };
  $("#fc").onsubmit = async ev => {
    ev.preventDefault(); const d = Object.fromEntries(new FormData(ev.target));
    if (u.hash !== await hash(d.a, u.sal)) return toast("La clave actual no es correcta.");
    u.sal = nuevaSal(); u.hash = await hash(d.n, u.sal); guardar(); ev.target.reset(); toast("Clave actualizada.");
  };
}

function padFirma(cv, bLimpiar, bUsar, fn) {
  const ctx = cv.getContext("2d"); let dib = false, hay = false;
  const ajustar = () => { const r = cv.getBoundingClientRect(); cv.width = r.width * 2; cv.height = r.height * 2; ctx.scale(2, 2); ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#1F3864"; };
  ajustar();
  const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.onpointerdown = e => { dib = true; hay = true; cv.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.moveTo(...pos(e)); };
  cv.onpointermove = e => { if (!dib) return; ctx.lineTo(...pos(e)); ctx.stroke(); };
  cv.onpointerup = cv.onpointercancel = () => { dib = false; };
  bLimpiar.onclick = () => { ctx.clearRect(0, 0, cv.width, cv.height); hay = false; };
  bUsar.onclick = () => { if (!hay) return toast("Primero dibuja tu firma."); fn(recortar(cv)); toast("Firma lista. Pulsa «Guardar perfil»."); };
}
function recortar(cv) {
  const ctx = cv.getContext("2d"), { width: w, height: h } = cv, px = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0) return cv.toDataURL("image/png");
  const m = 10, o = document.createElement("canvas"); o.width = x1 - x0 + 2 * m; o.height = y1 - y0 + 2 * m;
  o.getContext("2d").drawImage(cv, x0 - m, y0 - m, o.width, o.height, 0, 0, o.width, o.height);
  return escalar(o, 600, 200);
}
function escalar(src, mw, mh) {
  const k = Math.min(1, mw / src.width, mh / src.height), o = document.createElement("canvas");
  o.width = Math.round(src.width * k); o.height = Math.round(src.height * k);
  o.getContext("2d").drawImage(src, 0, 0, o.width, o.height); return o.toDataURL("image/png");
}
function imagenAPng(file) {
  return new Promise((ok, mal) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
      const x = c.getContext("2d"); x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height); // quitar fondo blanco
      for (let i = 0; i < d.data.length; i += 4) if (d.data[i] > 225 && d.data[i + 1] > 225 && d.data[i + 2] > 225) d.data[i + 3] = 0;
      x.putImageData(d, 0, 0); URL.revokeObjectURL(url); ok(recortar(c));
    };
    img.onerror = mal; img.src = url;
  });
}

/* ---------- planillas ---------- */
const periodo = p => { const f = p.lineas.map(l => l.fecha).sort(); return f[0] === f.at(-1) ? fTxt(f[0]) : `${fTxt(f[0])} al ${fTxt(f.at(-1))}`; };
const porDia = ls => { const o = {}; ls.forEach(l => { if (l.fecha) o[l.fecha] = (o[l.fecha] || 0) + Number(l.monto || 0); }); return o; };

function vPlanillas() {
  const u = S.yo, lista = misPlanillas(u).sort((a, b) => b.n - a.n);
  v.innerHTML = `<div class="fila entre"><div><h2>Mis planillas</h2><p class="mut">Siguiente N°: <b class="mono">${codigo(u.dni, u.sig)}</b> · ${lista.length} planilla(s) · S/ ${money(lista.reduce((a, p) => a + p.total, 0))}</p></div>
    <button class="btn pri" id="np">+ Nueva planilla</button></div>
    <div class="sec">${lista.length ? `<div class="scroll"><table class="stack"><thead><tr><th>N° de planilla</th><th>Emisión</th><th>Periodo</th><th>Empresa</th><th class="num">Viajes</th><th class="num">Total S/</th><th>Acciones</th></tr></thead><tbody>
    ${lista.map(p => `<tr class="clic" data-id="${p.id}"><td class="mono">${esc(p.codigo)}</td><td>${fTxt(p.emision)}</td><td>${periodo(p)}</td><td>${esc(empresa(p.empresa).rs)}</td><td class="num">${p.lineas.length}</td><td class="num mono">${money(p.total)}</td>
      <td><button class="btn ch pri" data-ed="${p.id}">Editar</button> <button class="btn ch" data-x="${p.id}">Excel</button> <button class="btn ch" data-p="${p.id}">PDF</button> <button class="btn ch" data-ver="${p.id}">Ver</button></td></tr>`).join("")}
    </tbody></table></div>` : `<div class="vacio">Aún no tienes planillas. Crea la primera con <b>+ Nueva planilla</b>.</div>`}</div>`;
  $("#np").onclick = () => { S.edit = null; S.lineas = [{ fecha: hoy(), motivo: "", origen: "", destino: "", monto: "" }]; ir("editor"); };
  $$("tr.clic").forEach(tr => tr.onclick = ev => {
    const p = S.planillas.find(x => x.id == tr.dataset.id), t = ev.target.dataset;
    if (t.ver) return hoja(p);
    if (t.x) return descargar(p, "xlsx");
    if (t.p) return descargar(p, "pdf");
    S.edit = p; S.lineas = p.lineas.map(l => ({ ...l })); ir("editor");
  });
}

function vEditor() {
  const u = S.yo, p = S.edit, L = S.lineas;
  const f0 = p ? p : { dni: u.dni, nombres: u.nombres, empresa: u.empresa, ceco: u.ceco, cecod: u.cecod, emision: hoy() };
  if (!p && u.sig > 9999) { toast("Llegaste al N° 9999."); return ir("planillas"); }
  v.innerHTML = `<div class="fila entre"><button class="btn" id="vol">← Volver</button>
    <div class="fila">${p ? `<button class="btn" id="bx">Excel</button><button class="btn" id="bp">PDF</button><button class="btn" id="ver">Ver formato</button><button class="btn pel" id="del">Eliminar</button>` : ""}<button class="btn pri" id="gs">${p ? "Guardar cambios" : "Guardar y asignar N°"}</button></div></div>
  <div class="fila entre sec"><div><h2>Planilla de gastos de movilidad</h2><p class="mut">DNI ${esc(f0.dni)} · ${p ? "Puedes cambiar cualquier dato y volver a descargarla." : "Datos tomados de tu perfil; puedes cambiarlos solo para esta planilla."}</p></div>
    <div class="cod"><span>N° de planilla</span><b>${p ? esc(p.codigo) : codigo(u.dni, u.sig)}</b><span>${p ? "no cambia al editar" : "se asigna al guardar"}</span></div></div>
  <form id="fcab" class="grid" style="margin-top:14px" onsubmit="return false">
    <label>Apellidos y nombres<input name="nombres" value="${esc(f0.nombres)}" required></label>
    <label>Empresa<select name="empresa">${EMPRESAS.map(e => `<option value="${e.id}" ${e.id == f0.empresa ? "selected" : ""}>${esc(e.rs)}</option>`).join("")}</select></label>
    <label>CECO<input name="ceco" list="lceco2" value="${esc(f0.ceco)}" inputmode="numeric" required autocomplete="off"></label>
    <label>Centro de costo<input name="cecod" list="lcecod2" value="${esc(f0.cecod)}" autocomplete="off"></label>
    <label>Fecha de emisión<input name="emision" type="date" value="${esc(f0.emision)}" required></label>
    ${p ? `<div style="align-self:end"><button type="button" class="btn ch" id="ffirma">Usar mi firma actual</button></div>` : ""}
    <datalist id="lceco2">${CECOS.map(([c, n]) => `<option value="${esc(c)}">${esc(n)}</option>`).join("")}</datalist>
    <datalist id="lcecod2">${CECOS.map(([c, n]) => `<option value="${esc(n)}">${esc(c)}</option>`).join("")}</datalist>
  </form>
  <div class="sec"><div class="fila entre"><h3>Desplazamientos</h3><span class="mut">Tope diario S/ ${money(p ? p.tope : TOPE)} (4% de la RMV): solo avisa, no bloquea</span></div>
  <div class="scroll" style="margin-top:8px"><table class="stack"><thead><tr><th>Fecha</th><th>Motivo</th><th>Origen</th><th>Destino</th><th class="num">Importe S/</th><th class="num">Total día</th><th></th></tr></thead><tbody id="tb"></tbody>
  <tfoot><tr><td colspan="5" class="num"><b>TOTAL S/</b></td><td class="num mono"><b id="tot"></b></td><td></td></tr></tfoot></table></div>
  <div class="fila" style="margin-top:10px"><button class="btn" id="add">+ Agregar fila</button><button class="btn" id="ret" title="Copia la última fila invirtiendo origen y destino">+ Agregar regreso</button></div></div>
  <div class="sec"><h3>Revisión</h3><div id="rev" style="margin-top:8px"></div></div>`;
  const tb = $("#tb"), tope = p ? p.tope : TOPE, fc = $("#fcab");
  fc.ceco.addEventListener("input", () => { const n = CECO_M.get(fc.ceco.value.trim()); if (n) fc.cecod.value = n; });
  fc.cecod.addEventListener("input", () => { const f = CECOS.filter(([, n]) => n === fc.cecod.value.trim()); if (f.length === 1) fc.ceco.value = f[0][0]; });
  let firmaNueva = null;
  if (p) $("#ffirma").onclick = () => { if (!u.firma) return toast("No tienes firma en tu perfil."); firmaNueva = u.firma; toast("Se usará tu firma actual al guardar."); };
  const filas = () => {
    tb.innerHTML = L.map((l, i) => `<tr data-i="${i}"><td><input type="date" data-k="fecha" value="${esc(l.fecha)}"></td>
    <td><input data-k="motivo" value="${esc(l.motivo)}" placeholder="Tarea realizada"></td><td><input data-k="origen" value="${esc(l.origen)}" placeholder="Lugar y dirección"></td>
    <td><input data-k="destino" value="${esc(l.destino)}" placeholder="Lugar y dirección"></td><td><input data-k="monto" type="number" inputmode="decimal" min="0" step="0.10" value="${esc(l.monto)}" style="text-align:right;width:110px"></td>
    <td class="num mono dia"></td><td class="num"><button class="btn ch" data-dup>Duplicar</button> <button class="btn ch pel" data-x>Quitar</button></td></tr>`).join("");
    calc();
  };
  const errores = () => {
    const e = []; if (!L.length) e.push("Agrega al menos un desplazamiento.");
    L.forEach((l, i) => { const f = ["motivo", "origen", "destino"].filter(k => !String(l[k] || "").trim()); if (!l.fecha) e.push(`Fila ${i + 1}: falta la fecha.`); if (f.length) e.push(`Fila ${i + 1}: falta ${f.join(", ")}.`); if (!(Number(l.monto) > 0)) e.push(`Fila ${i + 1}: indica el importe.`); });
    return e;
  };
  const calc = () => {
    const d = porDia(L), ult = {}; L.forEach((l, i) => ult[l.fecha] = i);
    $$("#tb tr").forEach(tr => { const i = +tr.dataset.i, l = L[i]; tr.querySelector(".dia").textContent = ult[l.fecha] === i && l.fecha ? money(d[l.fecha]) : ""; tr.classList.toggle("exc", (d[l.fecha] || 0) > tope); });
    $("#tot").textContent = money(L.reduce((a, l) => a + Number(l.monto || 0), 0));
    const e = errores(), a = [];
    L.forEach((l, i) => { if (String(l.motivo || "").trim() && generico(l.motivo)) a.push(`Fila ${i + 1}: el motivo "${l.motivo.trim()}" es muy genérico; detalla la tarea realizada.`); });
    Object.entries(d).sort().forEach(([f, t]) => { if (t > tope) a.push(`${fTxt(f)}: total del día S/ ${money(t)} supera el tope de S/ ${money(tope)}; el exceso no es deducible.`); });
    $("#rev").innerHTML = e.map(x => `<p class="aviso err">${esc(x)}</p>`).join("") + a.map(x => `<p class="aviso">${esc(x)}</p>`).join("") || `<p class="okmsg">✓ Todo en orden.</p>`;
    $("#gs").disabled = e.length > 0;
  };
  tb.oninput = ev => { const k = ev.target.dataset.k; if (!k) return; L[+ev.target.closest("tr").dataset.i][k] = ev.target.value; calc(); };
  tb.onclick = ev => { const i = +ev.target.closest("tr")?.dataset.i; if (ev.target.hasAttribute("data-x")) { L.splice(i, 1); filas(); } if (ev.target.hasAttribute("data-dup")) { L.splice(i + 1, 0, { ...L[i] }); filas(); } };
  $("#add").onclick = () => { const z = L.at(-1); L.push({ fecha: z?.fecha || hoy(), motivo: z?.motivo || "", origen: z?.destino || "", destino: "", monto: "" }); filas(); };
  $("#ret").onclick = () => { const z = L.at(-1); if (!z) return $("#add").click(); L.push({ fecha: z.fecha, motivo: z.motivo, origen: z.destino, destino: z.origen, monto: z.monto }); filas(); };
  $("#vol").onclick = () => ir("planillas");
  if (p) {
    $("#ver").onclick = () => hoja(p); $("#bx").onclick = () => descargar(p, "xlsx"); $("#bp").onclick = () => descargar(p, "pdf");
    $("#del").onclick = () => dialogo(`¿Eliminar la planilla ${p.codigo}?`, "Ese número no se volverá a usar.", "Eliminar", () => { S.planillas = S.planillas.filter(x => x !== p); toast("Planilla eliminada."); ir("planillas"); });
  }
  $("#gs").onclick = () => {
    const ex = Object.entries(porDia(L)).filter(([, t]) => t > tope).sort();
    if (!fc.reportValidity()) return;
    const cab = Object.fromEntries(new FormData(fc)); cab.empresa = +cab.empresa; cab.nombres = cab.nombres.trim(); cab.ceco = cab.ceco.trim(); cab.cecod = cab.cecod.trim();
    const grabar = () => {
      const lin = L.map(l => ({ fecha: l.fecha, motivo: l.motivo.trim(), origen: l.origen.trim(), destino: l.destino.trim(), monto: Math.round(Number(l.monto) * 100) / 100 }))
        .sort((a, b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0);
      const tot = Math.round(lin.reduce((a, l) => a + l.monto, 0) * 100) / 100;
      if (p) { Object.assign(p, cab, firmaNueva ? { firma: firmaNueva } : {}, { lineas: lin, total: tot, actualizado: new Date().toISOString() }); S.lineas = lin.map(l => ({ ...l })); toast("Cambios guardados."); ir("editor"); }
      else {
        const np = { id: Date.now(), uid: u.id, n: u.sig, codigo: codigo(u.dni, u.sig), dni: u.dni, ...cab,
          firma: u.firma, tope: TOPE, lineas: lin, total: tot, creado: new Date().toISOString() };
        u.sig++; S.planillas.push(np); S.edit = np; S.lineas = lin.map(l => ({ ...l })); toast(`Planilla ${np.codigo} creada.`); ir("editor");
      }
    };
    if (ex.length) dialogo(`Aviso: tope diario S/ ${money(tope)}`, ex.map(([f, t]) => `${fTxt(f)}: S/ ${money(t)} (excede en S/ ${money(t - tope)})`).join("\n") + "\n\nEl exceso no es deducible. ¿Guardar de todas formas?", "Guardar igual", grabar);
    else grabar();
  };
  filas();
}

/* ---------- respaldo ---------- */
function vRespaldo() {
  v.innerHTML = `<h2>Respaldo de datos</h2>
  <p class="mut" style="max-width:68ch">Los usuarios y planillas se guardan solo en este equipo y navegador. Descarga un respaldo de vez en cuando, y úsalo para pasar tus datos a otro equipo o celular.</p>
  <div class="fila sec"><button class="btn pri" id="exp">Descargar respaldo</button><button class="btn" id="imp">Importar respaldo</button></div>
  <p class="mut sec">Importar agrega los usuarios y planillas del archivo que no estén ya en este equipo; no borra nada.</p>`;
  $("#exp").onclick = () => {
    const blob = new Blob([JSON.stringify({ app: "planillas-movilidad", version: 1, fecha: new Date().toISOString(), usuarios: S.usuarios, planillas: S.planillas })], { type: "application/json" });
    bajar(blob, `respaldo-planillas-${hoy()}.json`);
  };
  $("#imp").onclick = importar;
}
function importar() {
  const i = document.createElement("input"); i.type = "file"; i.accept = ".json,application/json";
  i.onchange = async () => {
    try {
      const g = JSON.parse(await i.files[0].text());
      if (g.app !== "planillas-movilidad") throw 0;
      let nu = 0, np = 0;
      for (const u of g.usuarios || []) { if (!S.usuarios.some(x => x.id === u.id || x.usuario === u.usuario)) { S.usuarios.push(u); nu++; } }
      for (const p of g.planillas || []) { if (!S.planillas.some(x => x.id === p.id) && S.usuarios.some(x => x.id === p.uid)) { S.planillas.push(p); np++; } }
      for (const u of S.usuarios) { const m = Math.max(0, ...misPlanillas(u).map(p => p.n || 0)) + 1; if (u.sig < m) u.sig = m; }
      guardar(); toast(`Importado: ${nu} usuario(s) y ${np} planilla(s).`); ir(S.yo ? S.vista : "login");
    } catch { toast("Ese archivo no es un respaldo válido de la app."); }
  };
  i.click();
}

/* ---------- descargas ---------- */
function bajar(blob, nombre) {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: nombre });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
async function descargar(p, tipo) {
  try {
    const datos = { ...p, emp: empresa(p.empresa), logo: D.logos[empresa(p.empresa).logo], periodo: periodo(p), porDia: porDia(p.lineas), letras: letras(p.total) };
    const nombre = `PLANILLA_MOVILIDAD_${p.codigo}`;
    if (tipo === "xlsx") bajar(await window.Exportar.excel(datos), nombre + ".xlsx");
    else bajar(window.Exportar.pdf(datos), nombre + ".pdf");
  } catch (e) { console.error(e); toast("No se pudo generar el archivo. Recarga la app e inténtalo de nuevo."); }
}

/* ---------- monto en letras ---------- */
function letras(n) {
  const U = ["", "UNO", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE", "DIEZ", "ONCE", "DOCE", "TRECE", "CATORCE", "QUINCE", "DIECISÉIS", "DIECISIETE", "DIECIOCHO", "DIECINUEVE", "VEINTE", "VEINTIUNO", "VEINTIDÓS", "VEINTITRÉS", "VEINTICUATRO", "VEINTICINCO", "VEINTISÉIS", "VEINTISIETE", "VEINTIOCHO", "VEINTINUEVE"];
  const Dd = ["", "", "", "TREINTA", "CUARENTA", "CINCUENTA", "SESENTA", "SETENTA", "OCHENTA", "NOVENTA"];
  const C = ["", "CIENTO", "DOSCIENTOS", "TRESCIENTOS", "CUATROCIENTOS", "QUINIENTOS", "SEISCIENTOS", "SETECIENTOS", "OCHOCIENTOS", "NOVECIENTOS"];
  const m1 = x => { if (x === 100) return "CIEN"; const c = Math.floor(x / 100), r = x % 100; let s = C[c]; if (r) s += (s ? " " : "") + (r < 30 ? U[r] : Dd[Math.floor(r / 10)] + (r % 10 ? " Y " + U[r % 10] : "")); return s; };
  const ent = x => { if (x === 0) return "CERO"; const mil = Math.floor(x / 1000), r = x % 1000; let s = mil ? (mil === 1 ? "MIL" : m1(mil).replace(/UNO$/, "ÚN") + " MIL") : ""; if (r) s += (s ? " " : "") + m1(r); return s; };
  const cents = Math.round(n * 100), e = Math.floor(cents / 100), c = cents % 100;
  return `SON: ${ent(e)} CON ${String(c).padStart(2, "0")}/100 SOLES`;
}

/* ---------- diálogos y vista previa ---------- */
function dialogo(tit, txt, ok, fn) {
  $("#capa").innerHTML = `<div class="modal"><div><h3>${esc(tit)}</h3><p style="white-space:pre-line;margin:0">${esc(txt)}</p><div class="fila" style="justify-content:flex-end"><button class="btn" id="dn">Cancelar</button><button class="btn pri" id="ds">${esc(ok)}</button></div></div></div>`;
  $("#dn").onclick = () => $("#capa").innerHTML = ""; $("#ds").onclick = () => { $("#capa").innerHTML = ""; fn(); };
}
function hoja(p) {
  const e = empresa(p.empresa), d = porDia(p.lineas), ult = {}; p.lineas.forEach((l, i) => ult[l.fecha] = i);
  const exc = Object.values(d).some(t => t > p.tope);
  $("#capa").innerHTML = `<div class="modal"><div class="hoja-w"><div class="fila entre"><b style="color:#10223a">Vista previa</b><div class="fila"><button class="btn ch" id="hx">Excel</button><button class="btn ch" id="hp">PDF</button><button class="btn ch" id="cx">Cerrar</button></div></div>
  <div class="hoja">
    <div class="fila entre" style="align-items:flex-start"><div class="fila" style="align-items:flex-start;gap:14px"><img src="${D.logos[e.logo]}" alt="Logo" style="height:60px;width:auto;border-radius:4px"><div><div style="font-weight:600">${esc(e.rs)}${rucTxt(e)}</div>
      <div style="font-weight:700;font-size:19px;color:#1F3864;margin-top:4px">PLANILLA DE GASTOS DE MOVILIDAD</div><div style="color:#5B6575">Por trabajador · DS 159-2007-EF, Art. 37 inc. a1) literal V del LIR</div></div></div>
      <div style="border:2px solid #1F3864;border-radius:6px;text-align:center;min-width:180px"><div style="background:#1F3864;color:#fff;font-size:11px;padding:3px">N° DE PLANILLA</div><div style="font-weight:700;font-size:17px;padding:4px 8px">${esc(p.codigo)}</div><div style="font-size:11px;padding-bottom:4px">Emisión: ${fTxt(p.emision)}</div></div></div>
    <div class="secc">DATOS DEL TRABAJADOR</div>
    <div class="scroll"><table><tr><td class="lb">Apellidos y nombres</td><td>${esc(p.nombres)}</td><td class="lb">D.N.I.</td><td>${esc(p.dni)}</td></tr>
      <tr><td class="lb">Centro de costo (CECO)</td><td>${esc(p.ceco)}${p.cecod ? " - " + esc(p.cecod) : ""}</td><td class="lb">Periodo</td><td>${periodo(p)}</td></tr>
      <tr><td class="lb">Empresa</td><td>${esc(e.rs)}</td><td class="lb">Moneda</td><td>Soles (S/)</td></tr></table></div>
    <div class="secc">DETALLE DE DESPLAZAMIENTOS</div>
    <div class="scroll"><table><thead><tr><th>N°</th><th>Fecha</th><th>Motivo</th><th>Origen</th><th>Destino</th><th>Importe S/</th><th>Total día S/</th></tr></thead><tbody>
    ${p.lineas.map((l, i) => { const td = ult[l.fecha] === i, x = d[l.fecha] > p.tope; return `<tr><td class="num">${i + 1}</td><td>${fTxt(l.fecha)}</td><td>${esc(l.motivo)}</td><td>${esc(l.origen)}</td><td>${esc(l.destino)}</td><td class="num">${money(l.monto)}</td><td class="num ${td && x ? "rojo" : ""}">${td ? money(d[l.fecha]) + (x ? " *" : "") : ""}</td></tr>`; }).join("")}
    <tr><td colspan="6" class="num"><b>TOTAL S/</b></td><td class="num"><b>${money(p.total)}</b></td></tr></tbody></table></div>
    <p style="margin:8px 0 0"><b>${letras(p.total)}</b></p>
    <p style="margin:4px 0 0;color:#5B6575">Días: <b>${Object.keys(d).length}</b> · Viajes: <b>${p.lineas.length}</b> · Tope diario: <b>S/ ${money(p.tope)}</b></p>
    <div class="firmas"><div><div class="fimg">${p.firma ? `<img src="${p.firma}" alt="">` : ""}</div><b>Firma del trabajador</b><br>${esc(p.nombres)}<br>DNI ${esc(p.dni)}</div><div><b>V.B. Gerencia responsable</b><br>Nombre, firma y sello</div></div>
    <p style="margin:18px 0 0;font-size:12px"><b>Observación:</b> La movilidad diaria y por persona no puede ser superior al 4% de la RMV = S/ ${money(p.tope)}.${exc ? ` <span class="rojo">*</span> Total del día que excede el tope diario; el exceso no es deducible.` : ""}</p>
  </div></div></div>`;
  $("#cx").onclick = () => $("#capa").innerHTML = "";
  $("#hx").onclick = () => descargar(p, "xlsx"); $("#hp").onclick = () => descargar(p, "pdf");
}

/* ---------- inicio ---------- */
new MutationObserver(() => { for (const c of document.querySelectorAll(".stack td:not([data-l])")) { let i = 0, q = c; while (q = q.previousElementSibling) i += q.colSpan; c.dataset.l = c.closest("table").rows[0].cells[i]?.textContent || ""; } }).observe(document.body, { childList: true, subtree: true });
cargar();
try { const sid = sessionStorage.getItem("moviplan.sesion"); const u = sid && S.usuarios.find(x => String(x.id) === sid); if (u) S.yo = u; } catch {}
ir(S.yo ? (perfilOk(S.yo) ? "planillas" : "perfil") : "login");
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
}
