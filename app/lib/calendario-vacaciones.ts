// app/lib/calendario-vacaciones.ts
// Datos del calendario de vacaciones del equipo. Lo consumen la vista (JSON) y la exportacion a Excel.

import type { RowDataPacket } from 'mysql2';
import { db } from '@/app/lib/mysql';
import { getPeriodoVacaciones, hoyEnArgentina } from '@/app/lib/periodo-vacaciones';

export type EstadoAusencia = 'aprobada' | 'pendiente';

export type PersonaCalendario = { id: number; nombre: string; area: string };

export type AusenciaCalendario = {
  id: number;
  usuario_id: number;
  fecha_desde: string;
  fecha_hasta: string;
  cantidad_dias: number;
  estado: EstadoAusencia;
};

export type CalendarioVacaciones = {
  mes: string;
  hoy: string;
  dias: number;
  personas: PersonaCalendario[];
  ausencias: AusenciaCalendario[];
};

const AREAS: Record<string, string> = {
  admin: 'Dirección',
  vendedor: 'Ventas',
  captador: 'Ventas',
  deposito: 'Depósito',
  administracion: 'Administración',
};
const ORDEN_AREAS = ['Dirección', 'Ventas', 'Depósito', 'Administración'];

function getArea(rol: string | null) {
  if (!rol) return 'Otras áreas';
  return AREAS[rol] ?? rol.charAt(0).toUpperCase() + rol.slice(1);
}

function ordenArea(area: string) {
  const index = ORDEN_AREAS.indexOf(area);
  return index === -1 ? ORDEN_AREAS.length : index;
}

/** `?mes=YYYY-MM` si es válido; si no, el mes en curso en Argentina. */
export function normalizarMes(mesParam: string | null | undefined): string {
  const mes = mesParam ?? '';
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) ? mes : hoyEnArgentina().slice(0, 7);
}

/** Cantidad de días del mes `YYYY-MM`. */
export function diasDelMes(mes: string): number {
  const [anio, numeroMes] = mes.split('-').map(Number);
  return new Date(anio, numeroMes, 0).getDate();
}

/** Vacaciones aprobadas y pendientes que tocan el mes, con el personal que las puede tomar. */
export async function getCalendarioVacaciones(mes: string): Promise<CalendarioVacaciones> {
  const dias = diasDelMes(mes);
  const desde = `${mes}-01`;
  const hasta = `${mes}-${String(dias).padStart(2, '0')}`;
  const periodo = getPeriodoVacaciones(desde);

  const [ausencias] = await db.query<RowDataPacket[]>(
    `SELECT s.id, s.usuario_id,
            DATE_FORMAT(s.fecha_desde, '%Y-%m-%d') AS fecha_desde,
            DATE_FORMAT(s.fecha_hasta, '%Y-%m-%d') AS fecha_hasta,
            s.cantidad_dias, s.estado
     FROM usuario_solicitud_vacaciones s
     WHERE s.estado IN ('aprobada', 'pendiente')
       AND s.fecha_desde <= ?
       AND s.fecha_hasta >= ?
     ORDER BY s.fecha_desde, s.id`,
    [hasta, desde],
  );

  // Personal activo (con saldo en ese período o el anterior) y cualquiera con vacaciones en el mes
  const [personas] = await db.query<RowDataPacket[]>(
    `SELECT u.id, u.username, u.rol
     FROM usuarios u
     WHERE EXISTS (
             SELECT 1 FROM usuario_vacaciones_saldo s
             WHERE s.usuario_id = u.id AND s.anio IN (?, ?)
           )
        OR EXISTS (
             SELECT 1 FROM usuario_solicitud_vacaciones v
             WHERE v.usuario_id = u.id
               AND v.estado IN ('aprobada', 'pendiente')
               AND v.fecha_desde <= ?
               AND v.fecha_hasta >= ?
           )`,
    [periodo, periodo - 1, hasta, desde],
  );

  return {
    mes,
    hoy: hoyEnArgentina(),
    dias,
    personas: personas
      .map((persona) => ({ id: persona.id, nombre: persona.username as string, area: getArea(persona.rol) }))
      .sort((a, b) => ordenArea(a.area) - ordenArea(b.area) || a.area.localeCompare(b.area) || a.nombre.localeCompare(b.nombre)),
    ausencias: ausencias.map((ausencia) => ({
      id: ausencia.id,
      usuario_id: ausencia.usuario_id,
      fecha_desde: ausencia.fecha_desde,
      fecha_hasta: ausencia.fecha_hasta,
      cantidad_dias: ausencia.cantidad_dias,
      estado: ausencia.estado as EstadoAusencia,
    })),
  };
}
