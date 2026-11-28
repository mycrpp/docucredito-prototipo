// Pruebas automáticas de las reglas de negocio (verifican RN-01, RN-02 y RN-03).
// Ejecutar con:  node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const { CONFIG_INICIAL, formatearFecha, leerFecha, requeridos, validar } = require("../js/reglas.js");

const HOY = new Date(2026, 10, 27);
const CLIENTE = { nombre: "CAMILA ANDREA ROJAS FUENTES", rut: "12.345.678-5" };
const haceDias = (n) => formatearFecha(new Date(HOY.getTime() - n * 864e5));
const MATRIZ = {
  cedula: { Consumo: true, Automotriz: true, Hipotecario: true },
  antecedentes: { Consumo: false, Automotriz: true, Hipotecario: true },
  nacimiento: { Consumo: false, Automotriz: false, Hipotecario: true }
};

test("formato de fecha dd/mm/aaaa ida y vuelta", () => {
  assert.equal(formatearFecha(new Date(2026, 0, 5)), "05/01/2026");
  assert.deepEqual(leerFecha("05/01/2026"), new Date(2026, 0, 5));
  assert.equal(leerFecha("05-01-2026"), null);
});

test("RN-01: consumo para dependiente soltero pide cédula y liquidaciones", () => {
  assert.deepEqual(requeridos(MATRIZ, "Consumo", "Dependiente", "Soltero(a)"), ["cedula", "liquidaciones"]);
});

test("RN-01: hipotecario para independiente casado agrega impuestos, certificados y libro de familia", () => {
  assert.deepEqual(requeridos(MATRIZ, "Hipotecario", "Independiente", "Casado(a)"),
    ["cedula", "impuestos", "antecedentes", "nacimiento", "libro"]);
});

test("RN-02/RN-03: documento vigente, coincidente y con confianza alta se aprueba solo", () => {
  const r = validar("antecedentes", [["RUT", CLIENTE.rut, 97], ["Nombre", CLIENTE.nombre, 96], ["Fecha de emisión", haceDias(10), 94]], CLIENTE, CONFIG_INICIAL, HOY);
  assert.equal(r.estado, "Aprobado");
  assert.deepEqual(r.observaciones, []);
});

test("TC-02 (RN-02): certificado emitido hace 45 días pasa a revisión", () => {
  const r = validar("antecedentes", [["RUT", CLIENTE.rut, 97], ["Fecha de emisión", haceDias(45), 94]], CLIENTE, CONFIG_INICIAL, HOY);
  assert.equal(r.estado, "En revisión");
  assert.match(r.observaciones[0], /45 días/);
});

test("RN-02: cédula vencida y RUT distinto pasan a revisión", () => {
  const r = validar("cedula", [["RUT", "9.876.543-3", 98], ["Fecha de vencimiento", "01/01/2025", 95]], CLIENTE, CONFIG_INICIAL, HOY);
  assert.equal(r.estado, "En revisión");
  assert.equal(r.observaciones.length, 2);
});

test("RN-03: un campo con 84 % de confianza deriva a revisión; con 85 % no", () => {
  const con = (c) => validar("liquidaciones", [["RUT", CLIENTE.rut, 97], ["Empleador", "X SpA", c]], CLIENTE, CONFIG_INICIAL, HOY).estado;
  assert.equal(con(84), "En revisión");
  assert.equal(con(85), "Aprobado");
});

test("RN-03: el sistema nunca devuelve Rechazado (solo un analista puede rechazar)", () => {
  const r = validar("cedula", [["RUT", "1-9", 10], ["Fecha de vencimiento", "basura", 10]], CLIENTE, CONFIG_INICIAL, HOY);
  assert.notEqual(r.estado, "Rechazado");
  assert.equal(r.estado, "En revisión");
});

test("una fecha ilegible no se aprueba en silencio", () => {
  const r = validar("nacimiento", [["RUT", CLIENTE.rut, 95], ["Fecha de emisión", "27-11-2026", 95]], CLIENTE, CONFIG_INICIAL, HOY);
  assert.equal(r.estado, "En revisión");
});
