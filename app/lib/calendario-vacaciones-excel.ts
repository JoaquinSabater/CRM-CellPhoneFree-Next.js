// app/lib/calendario-vacaciones-excel.ts
// Arma el .xlsx del calendario de vacaciones: una hoja con la grilla y otra con el detalle de cada pedido.
// Solo depende de los datos que devuelve `getCalendarioVacaciones`, así que se puede probar sin base.

import writeXlsxFile from 'write-excel-file/node';
import type { Row, SheetData } from 'write-excel-file/node';
import type { AusenciaCalendario, CalendarioVacaciones, EstadoAusencia } from '@/app/lib/calendario-vacaciones';

const INICIALES_DIA = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

const COLOR_BORDE = '#E2E8F0';
const COLOR_ENCABEZADO = '#F1F5F9';
const COLOR_FIN_DE_SEMANA = '#F8FAFC';
const COLOR_APROBADA = '#FDE68A';
const COLOR_PENDIENTE = '#FEF3C7';
const COLOR_TEXTO_APROBADA = '#92400E';
const COLOR_TEXTO_PENDIENTE = '#B45309';

const encabezado = {
  fontWeight: 'bold',
  backgroundColor: COLOR_ENCABEZADO,
  borderColor: COLOR_BORDE,
  borderStyle: 'thin',
  align: 'center',
  alignVertical: 'center',
} as const;

const celda = { borderColor: COLOR_BORDE, borderStyle: 'thin' } as const;

/** Días del pedido que caen dentro del mes exportado (un pedido puede arrancar o terminar fuera). */
export function diasDentroDelMes(ausencia: AusenciaCalendario, desde: string, hasta: string) {
  const inicio = ausencia.fecha_desde > desde ? ausencia.fecha_desde : desde;
  const fin = ausencia.fecha_hasta < hasta ? ausencia.fecha_hasta : hasta;

  if (inicio > fin) return 0;

  return Math.round((Date.parse(`${fin}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`)) / 86400000) + 1;
}

/** Excel cuenta los días desde su época en UTC: sin la Z, las fechas se corren un día. */
function fechaExcel(fecha: string) {
  return new Date(`${fecha}T00:00:00Z`);
}

export async function generarExcelCalendario(calendario: CalendarioVacaciones): Promise<Buffer> {
  const { mes, dias: cantidadDias, personas, ausencias } = calendario;
  const [anio, numeroMes] = mes.split('-').map(Number);
  const desde = `${mes}-01`;
  const hasta = `${mes}-${String(cantidadDias).padStart(2, '0')}`;

  const dias = Array.from({ length: cantidadDias }, (_, index) => {
    const numero = index + 1;
    const diaSemana = new Date(anio, numeroMes - 1, numero).getDay();
    return {
      numero,
      fecha: `${mes}-${String(numero).padStart(2, '0')}`,
      inicial: INICIALES_DIA[diaSemana],
      finDeSemana: diaSemana === 0 || diaSemana === 6,
    };
  });

  // usuario -> fecha -> estado (si se superponen, manda la aprobada), igual que en la vista
  const estados = new Map<number, Map<string, EstadoAusencia>>();
  for (const ausencia of ausencias) {
    const delUsuario = estados.get(ausencia.usuario_id) ?? new Map<string, EstadoAusencia>();
    for (const dia of dias) {
      if (dia.fecha >= ausencia.fecha_desde && dia.fecha <= ausencia.fecha_hasta && delUsuario.get(dia.fecha) !== 'aprobada') {
        delUsuario.set(dia.fecha, ausencia.estado);
      }
    }
    estados.set(ausencia.usuario_id, delUsuario);
  }

  // --- Hoja "Calendario": una fila por persona, una columna por día ---
  const grilla: SheetData = [
    [
      { value: 'Persona', rowSpan: 2, ...encabezado, align: 'left' },
      { value: 'Área', rowSpan: 2, ...encabezado, align: 'left' },
      { value: 'Días', rowSpan: 2, ...encabezado },
      ...dias.map((dia) => ({ value: dia.inicial, ...encabezado, textColor: dia.finDeSemana ? '#94A3B8' : undefined })),
    ],
    [
      null,
      null,
      null,
      ...dias.map((dia) => ({
        value: dia.numero,
        type: Number,
        ...encabezado,
        textColor: dia.finDeSemana ? '#94A3B8' : undefined,
      })),
    ],
  ];

  for (const persona of personas) {
    const delUsuario = estados.get(persona.id);

    grilla.push([
      { value: persona.nombre, ...celda },
      { value: persona.area, ...celda },
      { value: dias.filter((dia) => delUsuario?.get(dia.fecha)).length, type: Number, ...celda, align: 'center' },
      ...dias.map((dia) => {
        const estado = delUsuario?.get(dia.fecha);

        if (estado === 'aprobada') {
          return {
            value: 'A',
            ...celda,
            align: 'center',
            fontWeight: 'bold',
            backgroundColor: COLOR_APROBADA,
            textColor: COLOR_TEXTO_APROBADA,
          } as const;
        }

        if (estado === 'pendiente') {
          return {
            value: 'P',
            ...celda,
            align: 'center',
            fontStyle: 'italic',
            backgroundColor: COLOR_PENDIENTE,
            textColor: COLOR_TEXTO_PENDIENTE,
          } as const;
        }

        return { value: null, ...celda, backgroundColor: dia.finDeSemana ? COLOR_FIN_DE_SEMANA : undefined } as const;
      }),
    ] as Row);
  }

  grilla.push([]);
  grilla.push([{ value: 'A = vacaciones aprobadas', fontWeight: 'bold', textColor: COLOR_TEXTO_APROBADA }]);
  grilla.push([{ value: 'P = pendiente de aprobación', fontStyle: 'italic', textColor: COLOR_TEXTO_PENDIENTE }]);

  // --- Hoja "Detalle": una fila por pedido ---
  const personasPorId = new Map(personas.map((persona) => [persona.id, persona]));
  const detalle: SheetData = [
    [
      { value: 'Persona', ...encabezado, align: 'left' },
      { value: 'Área', ...encabezado, align: 'left' },
      { value: 'Desde', ...encabezado },
      { value: 'Hasta', ...encabezado },
      { value: 'Días del pedido', ...encabezado },
      { value: 'Días en el mes', ...encabezado },
      { value: 'Estado', ...encabezado },
    ],
  ];

  for (const ausencia of ausencias) {
    const persona = personasPorId.get(ausencia.usuario_id);

    detalle.push([
      { value: persona?.nombre ?? `Usuario ${ausencia.usuario_id}`, ...celda },
      { value: persona?.area ?? '', ...celda },
      { value: fechaExcel(ausencia.fecha_desde), type: Date, format: 'dd/mm/yyyy', ...celda, align: 'center' },
      { value: fechaExcel(ausencia.fecha_hasta), type: Date, format: 'dd/mm/yyyy', ...celda, align: 'center' },
      { value: ausencia.cantidad_dias, type: Number, ...celda, align: 'center' },
      { value: diasDentroDelMes(ausencia, desde, hasta), type: Number, ...celda, align: 'center' },
      { value: ausencia.estado === 'aprobada' ? 'Aprobada' : 'Pendiente', ...celda },
    ] as Row);
  }

  if (ausencias.length > 0) {
    detalle.push([
      { value: 'Total', ...encabezado, align: 'left' },
      null,
      null,
      null,
      null,
      {
        value: ausencias.reduce((total, ausencia) => total + diasDentroDelMes(ausencia, desde, hasta), 0),
        type: Number,
        ...encabezado,
      },
      null,
    ] as Row);
  }

  return writeXlsxFile(
    [
      {
        sheet: 'Calendario',
        data: grilla,
        stickyRowsCount: 2,
        stickyColumnsCount: 3,
        columns: [{ width: 22 }, { width: 18 }, { width: 7 }, ...dias.map(() => ({ width: 4.5 }))],
      },
      {
        sheet: 'Detalle',
        data: detalle,
        stickyRowsCount: 1,
        columns: [{ width: 22 }, { width: 18 }, { width: 12 }, { width: 12 }, { width: 16 }, { width: 16 }, { width: 12 }],
      },
    ],
    { fontFamily: 'Calibri', fontSize: 11 },
  ).toBuffer();
}
