/*
 * Proyecto Digitalización · Lógica de la interfaz del prototipo.
 * Cada vista indica en pantalla el ID del requisito que implementa.
 */
(function () {
  "use strict";
  const R = window.Reglas;
  const D = window.Datos;

  /* ---------- utilidades ---------- */
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const stCls = (st) => "st-" + ({ "En revisión": "rev", Validado: "Aprobado", "En curso": "Procesando" }[st] || st);
  let reloj = new Date(2026, 10, 27, 10, 15);
  const hora = () => {
    reloj = new Date(reloj.getTime() + 60e3);
    return reloj.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false });
  };
  const fechaHora = () => reloj.toLocaleString("es-CL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
  function toast(t) {
    const el = $("#toast");
    el.textContent = t;
    el.classList.add("show");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.remove("show"), 2600);
  }

  /* ---------- estado (en memoria) ---------- */
  const cfg = { ...R.CONFIG_INICIAL };
  const matriz = JSON.parse(JSON.stringify(D.MATRIZ_INICIAL));
  const expediente = { cliente: D.CLIENTE.corto, producto: "Hipotecario", docs: {}, validado: null };
  const otros = D.EXPEDIENTES_OTROS.map((e) => ({ ...e }));
  const cola = D.COLA_INICIAL.map((q) => ({ ...q, campos: q.campos.map((c) => [...c]) }));
  const mensajes = [];
  const bitacora = [];
  const stats = { procesados: 23, automaticos: 17, validados: 4 };
  let tipoEnCarga = null;
  let seleccion = null;

  function auditar(usuario, accion) { bitacora.unshift({ t: hora(), usuario, accion }); }
  auditar("usuario (cliente)", "Inicio de sesión con segundo factor");

  function docsRequeridos() {
    return R.requeridos(matriz, $("#selProducto").value, $("#selLaboral").value, $("#selCivil").value);
  }

  /* ---------- vista cliente: RF-01, RF-02, RF-03, RF-04, RF-06, RF-07 ---------- */
  function renderCliente() {
    expediente.producto = $("#selProducto").value;
    const req = docsRequeridos();
    $("#docList").innerHTML = req.map((t) => {
      const d = expediente.docs[t];
      const st = d ? d.estado : "Pendiente";
      const meta = !d ? "Formatos: PDF, JPG o PNG · máx. 10 MB"
        : st === "Rechazado" ? "Motivo: " + esc(d.motivo)
        : st === "En revisión" ? "Un analista lo revisará (meta: 1 día hábil)"
        : st === "Procesando" ? "Leyendo el documento…" : "Cargado " + d.hora;
      const puedeCargar = !d || st === "Rechazado";
      return `<div class="doc"><div><div class="name">${esc(D.DOCUMENTOS[t])}</div><div class="meta">${meta}</div></div>
        <div class="acts"><span class="pill ${stCls(st)}">${st}</span>
        ${puedeCargar ? `<button class="btn primary" data-up="${t}">${st === "Rechazado" ? "Reemplazar" : "Subir o fotografiar"}</button>
        <button class="btn ghost" data-ex="${t}">Usar ejemplo</button>` : ""}</div></div>`;
    }).join("");
    document.querySelectorAll("[data-up]").forEach((b) => (b.onclick = () => {
      tipoEnCarga = b.dataset.up;
      $("#fileInput").value = "";
      $("#fileInput").click();
    }));
    document.querySelectorAll("[data-ex]").forEach((b) => (b.onclick = () => procesar(b.dataset.ex, null)));
    const ok = req.filter((t) => expediente.docs[t] && expediente.docs[t].estado === "Aprobado").length;
    const pct = Math.round((ok / req.length) * 100);
    $("#avanceBar").style.width = pct + "%";
    $("#avanceTxt").textContent = `${ok} de ${req.length} aprobados · ${pct} %`;
    $("#expedienteMsg").innerHTML = expediente.validado
      ? `<div class="note ok"><b>¡Expediente validado!</b> Tus documentos ya están en el banco. Tu ejecutivo te contactará para iniciar la solicitud de crédito.</div>` : "";
    $("#inbox").innerHTML = mensajes.length ? mensajes.map((m) => `<div class="note ${m.tipo}">${m.html}</div>`).join("") : "No tienes mensajes.";
  }

  ["#selProducto", "#selLaboral", "#selCivil"].forEach((s) => ($(s).onchange = () => { expediente.validado = null; renderAll(); }));

  $("#fileInput").onchange = (e) => {
    const f = e.target.files[0];
    if (!f || !tipoEnCarga) return;
    const formatoOk = /\.(pdf|jpe?g|png)$/i.test(f.name) || /^image\//.test(f.type);
    if (!formatoOk) { toast("Formato no soportado: usa PDF, JPG o PNG (RF-02)"); return; }
    if (f.size > 10 * 1024 * 1024) { toast("El archivo supera 10 MB (RF-02)"); return; }
    procesar(tipoEnCarga, f.name);
  };

  function procesar(tipo, nombreArchivo) {
    const previo = expediente.docs[tipo];
    const esReemplazo = previo && previo.estado === "Rechazado";
    expediente.docs[tipo] = { estado: "Procesando", hora: hora() };
    auditar("usuario (cliente)", `Carga «${D.DOCUMENTOS[tipo]}»${nombreArchivo ? " (" + nombreArchivo + ")" : " (ejemplo)"}${esReemplazo ? " como reemplazo" : ""}`);
    renderAll();
    $("#ocrPanel").innerHTML = `<div class="note info">Clasificando el documento y extrayendo sus campos…</div>`;
    setTimeout(() => {
      const r = esReemplazo ? D.resultadoReemplazo(tipo) : D.resultadoOCR(tipo);
      const v = R.validar(tipo, r.campos, D.CLIENTE, cfg, D.HOY);
      stats.procesados++;
      if (v.estado === "Aprobado") stats.automaticos++;
      expediente.docs[tipo] = { estado: v.estado, hora: expediente.docs[tipo].hora, campos: r.campos, observaciones: v.observaciones };
      auditar("sistema", `OCR y validación de «${D.DOCUMENTOS[tipo]}» → ${v.estado}`);
      if (v.estado === "En revisión") {
        cola.push({ id: "c-" + tipo, cliente: expediente.cliente, tipo, desde: expediente.docs[tipo].hora, campos: r.campos.map((x) => [...x]), observaciones: v.observaciones });
      }
      $("#ocrPanel").innerHTML = `<p style="margin:0 0 8px"><b>Tipo detectado:</b> ${esc(r.tipoDetectado)} · <span class="pill ${stCls(v.estado)}">${v.estado}</span></p>
        ${tablaCampos(r.campos, false)}
        ${v.observaciones.length
          ? `<div class="note warn"><b>Pasa a revisión de un analista (RN-03):</b><br>${v.observaciones.map(esc).join("<br>")}</div>`
          : `<div class="note ok">Todos los campos superan el ${cfg.umbralConfianza} % de confianza y cumplen las reglas de vigencia y coincidencia (RN-02). Aprobado automáticamente.</div>`}`;
      revisarExpediente();
      renderAll();
    }, 1300);
  }

  function tablaCampos(campos, editable) {
    return `<table class="fields"><thead><tr><th>Campo</th><th>Valor extraído</th><th style="width:34%">Confianza</th></tr></thead><tbody>${campos.map(([n, v, c], i) => {
      const col = c >= cfg.umbralConfianza ? "var(--ok)" : "var(--warn)";
      return `<tr><td>${esc(n)}</td><td>${editable ? `<input data-f="${i}" value="${esc(v)}" aria-label="${esc(n)}">` : esc(v)}</td>
        <td><div class="conf"><div class="bar"><i style="width:${c}%;background:${col}"></i></div><b style="color:${col}">${c}%</b></div></td></tr>`;
    }).join("")}</tbody></table>`;
  }

  /* ---------- vista analista: RF-05, RN-03 ---------- */
  function renderAnalista() {
    $("#bQueue").textContent = cola.length;
    $("#queue").innerHTML = cola.length
      ? cola.map((q) => `<button class="qi ${q.id === seleccion ? "sel" : ""}" data-q="${q.id}"><div class="t">${esc(D.DOCUMENTOS[q.tipo])}</div><div class="m">${esc(q.cliente)} · en cola desde ${q.desde}</div></button>`).join("")
      : `<p class="sub">No hay documentos pendientes.</p>`;
    document.querySelectorAll("[data-q]").forEach((b) => (b.onclick = () => {
      seleccion = b.dataset.q;
      auditar("analista.soto", `Abre documento de ${cola.find((x) => x.id === seleccion).cliente}`);
      renderAll();
    }));
    const q = cola.find((x) => x.id === seleccion);
    if (!q) { $("#reviewPanel").innerHTML = `<p class="sub">Selecciona un documento de la cola.</p>`; return; }
    $("#reviewPanel").innerHTML = `<h2>${esc(D.DOCUMENTOS[q.tipo])} · ${esc(q.cliente)}</h2>
      <p class="sub">Compara la imagen con los datos extraídos. Puedes corregir un valor antes de aprobar.</p>
      <div class="review"><div class="docimg">${imagenDocumento(q)}</div>
      <div>${tablaCampos(q.campos, true)}
        <div class="note warn"><b>Motivo de la derivación:</b><br>${q.observaciones.map(esc).join("<br>")}</div>
        <label for="motivo">Motivo de rechazo (obligatorio para rechazar)</label>
        <select id="motivo"><option value="">— Seleccionar —</option>${D.MOTIVOS_RECHAZO.map((m) => `<option>${esc(m)}</option>`).join("")}</select>
        <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn ok" id="btnAprobar">Aprobar</button><button class="btn bad" id="btnRechazar">Rechazar</button></div>
      </div></div>`;
    document.querySelectorAll("[data-f]").forEach((inp) => (inp.onchange = () => {
      const i = Number(inp.dataset.f);
      const anterior = q.campos[i][1];
      q.campos[i][1] = inp.value;
      q.campos[i][2] = 100;
      auditar("analista.soto", `Corrige «${q.campos[i][0]}»: ${anterior} → ${inp.value}`);
    }));
    $("#btnAprobar").onclick = () => decidir(q, "Aprobado");
    $("#btnRechazar").onclick = () => {
      const motivo = $("#motivo").value;
      if (!motivo) { toast("Indica el motivo del rechazo (RN-03)"); return; }
      decidir(q, "Rechazado", motivo);
    };
  }

  function decidir(q, estado, motivo) {
    cola.splice(cola.indexOf(q), 1);
    seleccion = null;
    auditar("analista.soto", `${estado === "Aprobado" ? "Aprueba" : "Rechaza"} «${D.DOCUMENTOS[q.tipo]}» de ${q.cliente}${motivo ? " · motivo: " + motivo : ""}`);
    if (q.ajeno) {
      const o = otros.find((x) => x.cliente === q.cliente);
      if (estado === "Aprobado" && o) { o.avance = 100; o.estado = "Validado"; o.core = fechaHora(); stats.validados++; }
      toast(`Documento de ${q.cliente} ${estado.toLowerCase()}`);
      renderAll();
      return;
    }
    expediente.docs[q.tipo] = { ...expediente.docs[q.tipo], estado, motivo, campos: q.campos };
    if (estado === "Rechazado") {
      mensajes.unshift({ tipo: "bad", html: `<b>Debes reemplazar: ${esc(D.DOCUMENTOS[q.tipo])}</b><br>Motivo: ${esc(motivo)}. También te enviamos este aviso por correo.` });
      auditar("sistema", `Notificación por correo y portal a ${q.cliente}`);
      toast("Rechazado: se notificó al cliente (RF-06)");
    } else {
      toast("Documento aprobado");
    }
    revisarExpediente();
    renderAll();
  }

  function imagenDocumento(q) {
    const idxBorroso = q.campos.findIndex((f) => f[2] < cfg.umbralConfianza);
    const filas = q.campos.map(([n, v], i) =>
      `<text x="34" y="${118 + i * 34}" font-size="12" fill="#5d6b7a">${esc(n)}</text>
       <text x="34" y="${134 + i * 34}" font-size="14" font-weight="700" fill="#14202e" ${i === idxBorroso ? 'filter="url(#bl)"' : ""}>${esc(v)}</text>`).join("");
    return `<svg viewBox="0 0 420 300" role="img" aria-label="Vista del documento escaneado"><defs><filter id="bl"><feGaussianBlur stdDeviation="2.2"/></filter></defs>
      <rect x="10" y="10" width="400" height="280" rx="10" fill="#fff" stroke="#c9d3de"/><rect x="10" y="10" width="400" height="56" rx="10" fill="#e9eff6"/>
      <text x="34" y="44" font-size="15" font-weight="800" fill="#0b3d6b">${esc(D.DOCUMENTOS[q.tipo].toUpperCase().slice(0, 34))}</text>
      <text x="300" y="44" font-size="11" fill="#5d6b7a">Imagen simulada</text>${filas}
      <rect x="320" y="200" width="70" height="70" rx="6" fill="none" stroke="#c9d3de" stroke-dasharray="4 3"/>
      <text x="355" y="240" text-anchor="middle" font-size="10" fill="#9aa6b2">timbre</text></svg>`;
  }

  /* ---------- expediente validado: RF-08 ---------- */
  function revisarExpediente() {
    const req = docsRequeridos();
    if (!expediente.validado && req.every((t) => expediente.docs[t] && expediente.docs[t].estado === "Aprobado")) {
      expediente.validado = fechaHora();
      stats.validados++;
      auditar("sistema", `Expediente de ${expediente.cliente} VALIDADO y enviado al sistema core`);
      toast("Expediente validado y enviado al core (RF-08)");
    }
  }

  /* ---------- vista ejecutivo: RF-07, RF-08 ---------- */
  function renderEjecutivo() {
    const req = docsRequeridos();
    const estados = req.map((t) => expediente.docs[t] && expediente.docs[t].estado);
    const ok = estados.filter((e) => e === "Aprobado").length;
    const propio = {
      cliente: expediente.cliente, producto: expediente.producto, avance: Math.round((ok / req.length) * 100),
      estado: expediente.validado ? "Validado" : estados.includes("Rechazado") ? "Rechazado" : estados.includes("En revisión") ? "En revisión" : ok ? "En curso" : "Pendiente",
      core: expediente.validado || "—"
    };
    $("#tblExp").innerHTML = [propio, ...otros].map((e) => `<tr><td><b>${esc(e.cliente)}</b></td><td>${esc(e.producto)}</td>
      <td style="min-width:120px"><div class="progress" style="margin:0"><span style="width:${e.avance}%"></span></div><span class="sub" style="font-size:11px">${e.avance} %</span></td>
      <td><span class="pill ${stCls(e.estado)}">${e.estado}</span></td><td>${esc(e.core)}</td>
      <td>${e.estado === "Validado" ? `<button class="btn ghost" title="El análisis del crédito está fuera del alcance de este proyecto" disabled>Iniciar solicitud</button>` : ""}</td></tr>`).join("");
    $("#ejecAviso").innerHTML = expediente.validado
      ? `<div class="note ok"><b>Aviso:</b> el expediente de ${esc(expediente.cliente)} quedó validado el ${expediente.validado} y ya está en el sistema core. Puedes iniciar la solicitud de crédito (proceso fuera del alcance del Proyecto Digitalización).</div>` : "";
  }

  /* ---------- vista administración: RF-01, RN-01, RNF-02 ---------- */
  function renderAdmin() {
    const porPerfil = { liquidaciones: "Si es dependiente", impuestos: "Si es independiente", libro: "Hipotecario, si es casado(a)" };
    $("#tblMatrix").innerHTML = Object.keys(D.DOCUMENTOS).map((k) => matriz[k]
      ? `<tr><td>${esc(D.DOCUMENTOS[k])}</td>${["Consumo", "Automotriz", "Hipotecario"].map((p) =>
          `<td><input type="checkbox" data-m="${k}|${p}" ${matriz[k][p] ? "checked" : ""} ${k === "cedula" ? "disabled" : ""} aria-label="${esc(D.DOCUMENTOS[k])} en ${p}"></td>`).join("")}</tr>`
      : `<tr><td>${esc(D.DOCUMENTOS[k])}</td><td colspan="3" class="sub" style="text-align:center;margin:0">${porPerfil[k]}</td></tr>`).join("");
    document.querySelectorAll("[data-m]").forEach((c) => (c.onchange = () => {
      const [k, p] = c.dataset.m.split("|");
      matriz[k][p] = c.checked;
      auditar("admin.riesgo", `Matriz: «${D.DOCUMENTOS[k]}» en ${p} → ${c.checked ? "exigido" : "no exigido"}`);
      renderAll();
    }));
    $("#tblLog").innerHTML = bitacora.slice(0, 12).map((l) => `<tr><td>${l.t}</td><td>${esc(l.usuario)}</td><td>${esc(l.accion)}</td></tr>`).join("");
    $("#kDocs").textContent = stats.procesados;
    $("#kAuto").textContent = Math.round((stats.automaticos / stats.procesados) * 100) + " %";
    $("#kCola").textContent = cola.length;
    $("#kVal").textContent = stats.validados;
  }

  $("#btnCfg").onclick = () => {
    const v = Number($("#cfgVig").value), u = Number($("#cfgUmbral").value);
    if (!(v > 0) || !(u >= 50 && u <= 100)) { toast("Valores fuera de rango"); return; }
    auditar("admin.riesgo", `Configuración: vigencia ${cfg.vigenciaDias}→${v} días; umbral ${cfg.umbralConfianza}→${u} %`);
    cfg.vigenciaDias = v;
    cfg.umbralConfianza = u;
    toast("Configuración guardada; aplica a los próximos documentos");
    renderAll();
  };

  /* ---------- navegación ---------- */
  function mostrar(vista) {
    if (!document.getElementById(vista)) vista = "cliente";
    document.querySelectorAll("nav button").forEach((x) => x.classList.toggle("active", x.dataset.view === vista));
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === vista));
    renderAll();
  }
  document.querySelectorAll("nav button").forEach((b) => (b.onclick = () => { history.replaceState(null, "", "#" + b.dataset.view); mostrar(b.dataset.view); }));
  window.addEventListener("hashchange", () => mostrar(location.hash.slice(1)));

  function renderAll() { renderCliente(); renderAnalista(); renderEjecutivo(); renderAdmin(); }
  mostrar(location.hash.slice(1) || "cliente");
})();
