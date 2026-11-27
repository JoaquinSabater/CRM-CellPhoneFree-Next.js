'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { ArrowDownTrayIcon, ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline';

type Persona = { id: number; nombre: string; area: string };
type Ausencia = {
  id: number;
  usuario_id: number;
  fecha_desde: string;
  fecha_hasta: string;
  cantidad_dias: number;
  estado: 'aprobada' | 'pendiente';
};
type Calendario = { mes: string; hoy: string; dias: number; personas: Persona[]; ausencias: Ausencia[] };

const INICIALES_DIA = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

function shiftMonth(mes: string, delta: number) {
  const [anio, numeroMes] = mes.split('-').map(Number);
  const fecha = new Date(anio, numeroMes - 1 + delta, 1);
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(mes: string) {
  const [anio, numeroMes] = mes.split('-').map(Number);
  const texto = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric' }).format(new Date(anio, numeroMes - 1, 1));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function shortDate(value: string) {
  return `${value.slice(8, 10)}/${value.slice(5, 7)}`;
}

function Sol({ estado }: { estado: Ausencia['estado'] }) {
  return (
    <span
      title={estado === 'aprobada' ? 'Vacaciones aprobadas' : 'Pendiente de aprobación'}
      className={clsx(
        'inline-flex h-7 w-7 items-center justify-center rounded-full text-sm',
        estado === 'aprobada' ? 'bg-amber-100' : 'border border-dashed border-amber-400 bg-white',
      )}
    >
      <span className={clsx(estado === 'pendiente' && 'opacity-50')}>☀️</span>
    </span>
  );
}

async function readApiError(response: Response) {
  try {
    const data = await response.json();
    return data?.error ?? 'Ocurrio un error.';
  } catch {
    return 'Ocurrio un error.';
  }
}

export default function CalendarioVacacionesView() {
  const [mes, setMes] = useState<string | null>(null);
  const [data, setData] = useState<Calendario | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const todayRef = useRef<HTMLTableCellElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelado = false;
    setIsLoading(true);
    setErrorMessage('');

    fetch(`/api/vacaciones/calendario${mes ? `?mes=${mes}` : ''}`, { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error(await readApiError(response));
        return response.json();
      })
      .then((calendario: Calendario) => {
        if (!cancelado) setData(calendario);
      })
      .catch((error) => {
        if (!cancelado) setErrorMessage(error instanceof Error ? error.message : 'No se pudo cargar el calendario.');
      })
      .finally(() => {
        if (!cancelado) setIsLoading(false);
      });

    return () => {
      cancelado = true;
    };
  }, [mes]);

  // En el mes actual, el día de hoy queda a la vista también en el celular; los demás meses arrancan en el día 1
  useEffect(() => {
    if (todayRef.current) {
      todayRef.current.scrollIntoView({ inline: 'center', block: 'nearest' });
    } else if (scrollRef.current) {
      scrollRef.current.scrollLeft = 0;
    }
  }, [data]);

  const mesActual = data?.mes ?? mes;
  const dias = useMemo(() => {
    if (!data) return [];
    const [anio, numeroMes] = data.mes.split('-').map(Number);
    return Array.from({ length: data.dias }, (_, index) => {
      const numero = index + 1;
      const diaSemana = new Date(anio, numeroMes - 1, numero).getDay();
      return {
        numero,
        fecha: `${data.mes}-${String(numero).padStart(2, '0')}`,
        inicial: INICIALES_DIA[diaSemana],
        finDeSemana: diaSemana === 0 || diaSemana === 6,
      };
    });
  }, [data]);

  // usuario -> fecha -> estado (si se superponen, manda la aprobada)
  const celdas = useMemo(() => {
    const mapa = new Map<number, Map<string, Ausencia['estado']>>();
    for (const ausencia of data?.ausencias ?? []) {
      const delUsuario = mapa.get(ausencia.usuario_id) ?? new Map<string, Ausencia['estado']>();
      for (const dia of dias) {
        if (dia.fecha >= ausencia.fecha_desde && dia.fecha <= ausencia.fecha_hasta && delUsuario.get(dia.fecha) !== 'aprobada') {
          delUsuario.set(dia.fecha, ausencia.estado);
        }
      }
      mapa.set(ausencia.usuario_id, delUsuario);
    }
    return mapa;
  }, [data, dias]);

  const personasPorId = useMemo(() => new Map((data?.personas ?? []).map((persona) => [persona.id, persona])), [data]);
  const areas = useMemo(() => {
    const grupos: { area: string; personas: Persona[] }[] = [];
    for (const persona of data?.personas ?? []) {
      const grupo = grupos.find((item) => item.area === persona.area);
      if (grupo) grupo.personas.push(persona);
      else grupos.push({ area: persona.area, personas: [persona] });
    }
    return grupos;
  }, [data]);

  return (
    <main className="min-h-full bg-slate-50 px-4 py-6 text-slate-950">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-orange-600">Equipo</p>
            <h1 className="mt-2 text-3xl font-semibold text-slate-950">Calendario de vacaciones</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Quién está de vacaciones y quién las pidió. Usá las flechas para ver meses anteriores o próximos.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => mesActual && setMes(shiftMonth(mesActual, -1))}
              disabled={!mesActual}
              className="rounded-md border border-slate-300 bg-white p-2 text-slate-600 transition hover:bg-slate-50"
              aria-label="Mes anterior"
            >
              <ChevronLeftIcon className="h-5 w-5" />
            </button>
            <p className="min-w-[10rem] text-center text-base font-semibold text-slate-900">
              {mesActual ? monthLabel(mesActual) : '...'}
            </p>
            <button
              type="button"
              onClick={() => mesActual && setMes(shiftMonth(mesActual, 1))}
              disabled={!mesActual}
              className="rounded-md border border-slate-300 bg-white p-2 text-slate-600 transition hover:bg-slate-50"
              aria-label="Mes siguiente"
            >
              <ChevronRightIcon className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setMes(data?.hoy.slice(0, 7) ?? null)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Hoy
            </button>
            <a
              href={`/api/vacaciones/calendario/excel?mes=${mesActual ?? ''}`}
              download
              aria-disabled={!mesActual}
              onClick={(event) => !mesActual && event.preventDefault()}
              className={clsx(
                'inline-flex items-center gap-2 rounded-md border border-orange-200 bg-orange-50 px-3 py-2 text-sm font-semibold text-orange-700 transition hover:bg-orange-100',
                !mesActual && 'pointer-events-none opacity-50',
              )}
            >
              <ArrowDownTrayIcon className="h-5 w-5" />
              <span className="hidden sm:inline">Descargar&nbsp;</span>Excel
            </a>
          </div>
        </header>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
          <span className="flex items-center gap-2"><Sol estado="aprobada" /> Vacaciones aprobadas</span>
          <span className="flex items-center gap-2"><Sol estado="pendiente" /> Pendiente de aprobación</span>
          <span className="flex items-center gap-2"><span className="h-5 w-5 rounded bg-slate-100" /> Fin de semana</span>
        </div>

        {errorMessage && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            {errorMessage}
          </div>
        )}

        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
          {isLoading && !data ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">Cargando calendario...</div>
          ) : (
            <div ref={scrollRef} className={clsx('overflow-x-auto transition-opacity', isLoading && 'opacity-50')}>
              <table className="border-separate border-spacing-0 text-sm">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-20 min-w-[6.5rem] border-b border-slate-200 bg-white px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 sm:min-w-[9rem] sm:px-4">
                      Persona
                    </th>
                    {dias.map((dia) => {
                      const esHoy = dia.fecha === data?.hoy;
                      return (
                        <th
                          key={dia.fecha}
                          ref={esHoy ? todayRef : undefined}
                          className={clsx(
                            'min-w-[2.5rem] border-b border-slate-200 px-1 py-2 text-center font-semibold',
                            esHoy ? 'bg-orange-600 text-white' : dia.finDeSemana ? 'bg-slate-100 text-slate-400' : 'text-slate-600',
                          )}
                        >
                          <span className="block text-[10px] uppercase">{dia.inicial}</span>
                          <span className="block">{dia.numero}</span>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {areas.map((grupo) => (
                    <Fragment key={grupo.area}>
                      <tr>
                        <td colSpan={dias.length + 1} className="border-b border-slate-200 bg-slate-50 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                          <span className="sticky left-0 px-4">{grupo.area}</span>
                        </td>
                      </tr>
                      {grupo.personas.map((persona) => (
                        <tr key={persona.id}>
                          <th
                            scope="row"
                            className="sticky left-0 z-10 whitespace-nowrap border-b border-slate-100 bg-white px-3 py-1 text-left font-medium capitalize text-slate-800 sm:px-4"
                          >
                            {persona.nombre}
                          </th>
                          {dias.map((dia) => {
                            const estado = celdas.get(persona.id)?.get(dia.fecha);
                            return (
                              <td
                                key={dia.fecha}
                                className={clsx(
                                  'h-10 border-b border-slate-100 text-center',
                                  dia.fecha === data?.hoy ? 'bg-orange-50' : dia.finDeSemana && 'bg-slate-100',
                                )}
                              >
                                {estado && <Sol estado={estado} />}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-2 border-b border-slate-200 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-950">
                Vacaciones de {mesActual ? monthLabel(mesActual).toLowerCase() : ''}
              </h2>
              <p className="mt-1 text-sm text-slate-500">Todos los pedidos aprobados o pendientes que caen en este mes.</p>
            </div>
            <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700">
              {data?.ausencias.length ?? 0} pedidos
            </span>
          </div>
          <div className="divide-y divide-slate-200">
            {!isLoading && data?.ausencias.length === 0 && (
              <div className="px-6 py-8 text-center text-sm text-slate-500">Nadie tiene vacaciones este mes.</div>
            )}
            {data?.ausencias.map((ausencia) => {
              const persona = personasPorId.get(ausencia.usuario_id);
              return (
                <article key={ausencia.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-6 py-4">
                  <Sol estado={ausencia.estado} />
                  <div className="min-w-[8rem] flex-1">
                    <p className="font-semibold capitalize text-slate-950">{persona?.nombre ?? `Usuario ${ausencia.usuario_id}`}</p>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{persona?.area}</p>
                  </div>
                  <p className="text-sm text-slate-700">
                    {shortDate(ausencia.fecha_desde)} al {shortDate(ausencia.fecha_hasta)} · {ausencia.cantidad_dias} {ausencia.cantidad_dias === 1 ? 'día' : 'días'}
                  </p>
                  <span
                    className={clsx(
                      'rounded-full border px-3 py-1 text-xs font-semibold',
                      ausencia.estado === 'aprobada'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-amber-200 bg-amber-50 text-amber-700',
                    )}
                  >
                    {ausencia.estado === 'aprobada' ? 'Aprobada' : 'Pendiente'}
                  </span>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
