import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/lib/auth';
import { jsonError } from '@/app/lib/vacaciones';
import { getCalendarioVacaciones, normalizarMes } from '@/app/lib/calendario-vacaciones';

/** Calendario del equipo: vacaciones aprobadas y pendientes de un mes, visible para todos. */
export async function GET(request: NextRequest) {
  const session = await auth();

  if (!session?.user?.id) {
    return jsonError('No autenticado', 401);
  }

  const mes = normalizarMes(request.nextUrl.searchParams.get('mes'));

  try {
    return NextResponse.json(await getCalendarioVacaciones(mes));
  } catch (error) {
    console.error('[vacaciones/calendario] Error:', error);
    return jsonError('No se pudo cargar el calendario.', 500);
  }
}
