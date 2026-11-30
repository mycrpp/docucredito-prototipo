/*
 * Proyecto Digitalización · Reglas de negocio (sin dependencias del navegador).
 * Se usan en la página y en las pruebas automáticas (tests/reglas.test.js).
 *
 *  RN-01  Matriz documental por producto y perfil      -> requeridos()
 *  RN-02  Vigencia y coincidencia de datos             -> validar()
 *  RN-03  Aprobación automática solo sobre el umbral   -> validar()
 */
(function (global) {
  "use strict";

  const CONFIG_INICIAL = { vigenciaDias: 30, umbralConfianza: 85 };

  const pad = (n) => String(n).padStart(2, "0");

  /** Fecha -> "dd/mm/aaaa" (formato fijo, independiente del idioma del navegador). */
  function formatearFecha(d) {
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  }

  /** "dd/mm/aaaa" -> Date. Devuelve null si el texto no tiene ese formato. */
  function leerFecha(texto) {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(texto).trim());
    if (!m) return null;
    return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  }

  /**
   * RN-01: lista de documentos requeridos.
   * @param {object} matriz  { tipoDoc: { Consumo: bool, Automotriz: bool, Hipotecario: bool } }
   * @param {string} producto  "Consumo" | "Automotriz" | "Hipotecario"
   * @param {string} laboral   "Dependiente" | "Independiente"
   * @param {string} civil     "Soltero(a)" | "Casado(a)"
   */
  function requeridos(matriz, producto, laboral, civil) {
    const lista = Object.keys(matriz).filter((k) => matriz[k][producto]);
    lista.splice(1, 0, laboral === "Independiente" ? "impuestos" : "liquidaciones");
    if (producto === "Hipotecario" && civil === "Casado(a)") lista.push("libro");
    return lista;
  }

  const CERTIFICADOS = ["antecedentes", "nacimiento", "libro"];

  /**
   * RN-02 y RN-03: valida un documento procesado por OCR.
   * @param {string} tipo     tipo de documento (cedula, liquidaciones, antecedentes, ...)
   * @param {Array}  campos   [[nombre, valor, confianza%], ...]
   * @param {object} cliente  { nombre, rut }
   * @param {object} cfg      { vigenciaDias, umbralConfianza }
   * @param {Date}   hoy
   * @returns {{estado: "Aprobado"|"En revisión", observaciones: string[]}}
   */
  function validar(tipo, campos, cliente, cfg, hoy) {
    const obs = [];
    const valor = (nombre) => (campos.find((c) => c[0] === nombre) || [])[1];

    // RN-03: todos los campos deben superar el umbral de confianza
    for (const [nombre, , conf] of campos) {
      if (conf < cfg.umbralConfianza) obs.push(`Confianza baja en «${nombre}» (${conf} %)`);
    }
    // RN-02: coincidencia con los datos del cliente
    const rut = valor("RUT") || valor("RUT titular");
    if (rut && rut !== cliente.rut) obs.push("El RUT no coincide con el del cliente");
    const nombre = valor("Nombre");
    if (nombre && nombre !== cliente.nombre) obs.push("El nombre no coincide con el del cliente");
    // RN-02: cédula vigente
    const venc = valor("Fecha de vencimiento");
    if (venc) {
      const f = leerFecha(venc);
      if (!f) obs.push("No se pudo leer la fecha de vencimiento");
      else if (f < hoy) obs.push("Cédula vencida");
    }
    // RN-02: certificados con antigüedad máxima
    const emision = valor("Fecha de emisión");
    if (emision && CERTIFICADOS.includes(tipo)) {
      const f = leerFecha(emision);
      if (!f) obs.push("No se pudo leer la fecha de emisión");
      else {
        const dias = Math.round((hoy - f) / 864e5);
        if (dias > cfg.vigenciaDias) obs.push(`Certificado emitido hace ${dias} días (máximo ${cfg.vigenciaDias})`);
      }
    }
    // RN-03: el sistema nunca rechaza; solo aprueba o deriva a un analista
    return { estado: obs.length ? "En revisión" : "Aprobado", observaciones: obs };
  }

  const api = { CONFIG_INICIAL, formatearFecha, leerFecha, requeridos, validar };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.Reglas = api;
})(typeof window !== "undefined" ? window : globalThis);
