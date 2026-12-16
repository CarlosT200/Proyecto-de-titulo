import { ahoraEnChile } from "./fechas";

// Reglas de calculo de los gastos comunes, sin base de datos (se prueban por separado).

export const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

// Total mensual maximo: con un fondo de reserva de hasta 100 %, ningun cobro supera el limite
// de un entero de Postgres.
export const TOTAL_MAXIMO_MES = 1_000_000_000;

// "octubre de 2026"
export function nombrePeriodo(anio: number, mes: number): string {
  return `${MESES[mes - 1]} de ${anio}`;
}

// "10 de noviembre" (para columnas @db.Date, que llegan como medianoche UTC)
export function fechaLarga(fecha: Date): string {
  return `${fecha.getUTCDate()} de ${MESES[fecha.getUTCMonth()]}`;
}

const formatoPesos = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
export function pesos(monto: number): string {
  return formatoPesos.format(monto);
}

export function nombreUnidad(departamento: { numero: string; torre?: { nombre: string } | null }): string {
  return [departamento.torre?.nombre, departamento.numero].filter(Boolean).join(" ");
}

// Hoy en Chile como fecha de calendario (medianoche UTC), comparable con las columnas @db.Date.
export function hoyEnChile(instante: Date = new Date()): Date {
  return new Date(`${ahoraEnChile(instante).fecha}T00:00:00.000Z`);
}

// Reparte `total` pesos en partes iguales entre las unidades. Los pesos que sobran por redondeo van, de a
// uno, a las primeras: asi la suma calza exacto con el total y nadie paga mas de un peso de diferencia.
export function repartirMonto(total: number, unidades: number): number[] {
  const base = Math.floor(total / unidades);
  const sobrante = total - base * unidades;
  return Array.from({ length: unidades }, (_, i) => base + (i < sobrante ? 1 : 0));
}

// Recargo del fondo comun de reserva sobre el gasto comun de una unidad.
export function recargoFondoReserva(gastoComun: number, porcentaje: number): number {
  return Math.round((gastoComun * porcentaje) / 100);
}

export type EstadoCobro = "PAGADO" | "PENDIENTE" | "VENCIDO";

// Un cobro esta vencido desde el dia siguiente a su vencimiento (el mismo dia todavia se puede pagar).
export function estadoCobro(pagado: boolean, fechaVencimiento: Date, hoy: Date): EstadoCobro {
  if (pagado) return "PAGADO";
  return fechaVencimiento.getTime() < hoy.getTime() ? "VENCIDO" : "PENDIENTE";
}
