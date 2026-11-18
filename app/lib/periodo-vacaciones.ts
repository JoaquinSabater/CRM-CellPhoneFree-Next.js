// app/lib/periodo-vacaciones.ts
// A qué saldo anual corresponde cada pedido de vacaciones. Sin dependencias: lo usan el servidor y el navegador.
//
// Como en la Ley de Contrato de Trabajo, las vacaciones del período N se pueden tomar hasta el
// 30 de abril de N+1. Por eso un pedido que empieza entre enero y abril se descuenta del saldo
// del año anterior: así se pueden pedir las de enero o febrero con los días que ya se tienen.

/** Último mes (inclusive) en que se siguen usando los días del período anterior. */
export const ULTIMO_MES_PERIODO_ANTERIOR = 4;

/** Período (año del saldo) del que se descuenta un pedido que empieza en `fecha` (YYYY-MM-DD). */
export function getPeriodoVacaciones(fecha: string): number {
  const anio = Number(fecha.slice(0, 4));
  const mes = Number(fecha.slice(5, 7));
  return mes <= ULTIMO_MES_PERIODO_ANTERIOR ? anio - 1 : anio;
}

/** Fecha de hoy en Argentina, como YYYY-MM-DD. */
export function hoyEnArgentina(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
}

/** Período vigente hoy: el saldo que se muestra por defecto. */
export function getPeriodoActual(): number {
  return getPeriodoVacaciones(hoyEnArgentina());
}
