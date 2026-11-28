/*
 * DocuCrédito · Datos de ejemplo del prototipo.
 * Todo es ficticio: el OCR está simulado con resultados predefinidos por tipo de documento.
 */
(function (global) {
  "use strict";
  const { formatearFecha } = global.Reglas;

  const DOCUMENTOS = {
    cedula: "Cédula de identidad (ambas caras)",
    liquidaciones: "Últimas 3 liquidaciones de sueldo",
    impuestos: "Declaración anual de impuestos",
    antecedentes: "Certificado de antecedentes",
    nacimiento: "Certificado de nacimiento",
    libro: "Copia del libro de familia"
  };

  // RN-01: documentos exigidos por producto (las condiciones de perfil se aplican en Reglas.requeridos)
  const MATRIZ_INICIAL = {
    cedula: { Consumo: true, Automotriz: true, Hipotecario: true },
    antecedentes: { Consumo: false, Automotriz: true, Hipotecario: true },
    nacimiento: { Consumo: false, Automotriz: false, Hipotecario: true }
  };

  const CLIENTE = { nombre: "CAMILA ANDREA ROJAS FUENTES", rut: "12.345.678-5", corto: "Camila Rojas" };

  // Fecha fija para que la demostración sea reproducible
  const HOY = new Date(2026, 10, 27);
  const haceDias = (n) => formatearFecha(new Date(HOY.getTime() - n * 864e5));

  /** Resultado simulado del servicio OCR para cada tipo de documento. */
  function resultadoOCR(tipo) {
    const c = CLIENTE;
    const tabla = {
      cedula: [["RUT", c.rut, 98], ["Nombre", c.nombre, 97], ["Fecha de nacimiento", "14/03/1991", 96], ["Fecha de vencimiento", "14/03/2031", 95]],
      liquidaciones: [["RUT", c.rut, 97], ["Empleador", "Servicios Andinos SpA", 93], ["Períodos", "08, 09 y 10/2026", 94], ["Líquido promedio", "$1.284.300", 91]],
      impuestos: [["RUT", c.rut, 96], ["Año tributario", "2026", 95], ["Renta anual", "$16.870.000", 90]],
      antecedentes: [["RUT", c.rut, 97], ["Nombre", c.nombre, 96], ["Fecha de emisión", haceDias(45), 94]], // fuera de plazo (RN-02)
      nacimiento: [["RUT", c.rut, 95], ["Nombre", c.nombre, 93], ["Fecha de nacimiento", "14/03/1991", 78], ["Fecha de emisión", haceDias(6), 90]], // confianza baja (RN-03)
      libro: [["RUT titular", c.rut, 94], ["Fecha de matrimonio", "02/02/2019", 92], ["Fecha de emisión", haceDias(10), 93]]
    };
    return { tipoDetectado: DOCUMENTOS[tipo], campos: tabla[tipo].map((f) => [...f]) };
  }

  /** Resultado al reemplazar un documento rechazado: versión corregida y legible. */
  function resultadoReemplazo(tipo) {
    const r = resultadoOCR(tipo);
    r.campos = r.campos.map(([n, v, conf]) => [n, n === "Fecha de emisión" ? haceDias(3) : v, Math.max(conf, 92)]);
    return r;
  }

  const EXPEDIENTES_OTROS = [
    { cliente: "Matías Pérez", producto: "Consumo", avance: 100, estado: "Validado", core: "26/11 16:42" },
    { cliente: "Fernanda Muñoz", producto: "Automotriz", avance: 67, estado: "En revisión", core: "—" },
    { cliente: "Jorge Contreras", producto: "Hipotecario", avance: 40, estado: "Pendiente", core: "—" }
  ];

  const COLA_INICIAL = [
    {
      id: "q1", cliente: "Fernanda Muñoz", tipo: "liquidaciones", desde: "09:02", ajeno: true,
      campos: [["RUT", "16.204.551-K", 97], ["Empleador", "Transportes Biobío Ltda.", 71], ["Períodos", "08, 09 y 10/2026", 93], ["Líquido promedio", "$948.120", 88]],
      observaciones: ["Confianza baja en «Empleador» (71 %)"]
    }
  ];

  const MOTIVOS_RECHAZO = [
    "Documento ilegible",
    "Documento vencido o fuera de plazo",
    "Los datos no corresponden al cliente",
    "Tipo de documento incorrecto",
    "Documento incompleto"
  ];

  global.Datos = { DOCUMENTOS, MATRIZ_INICIAL, CLIENTE, HOY, resultadoOCR, resultadoReemplazo, EXPEDIENTES_OTROS, COLA_INICIAL, MOTIVOS_RECHAZO };
})(window);
