import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/lib/auth';
import { jsonError } from '@/app/lib/vacaciones';
import { getCalendarioVacaciones, normalizarMes } from '@/app/lib/calendario-vacaciones';
import { generarExcelCalendario } from '@/app/lib/calendario-vacaciones-excel';

/** El mismo calendario que ve el equipo, descargable como .xlsx. */
export async function GET(request: NextRequest) {
  const session = await auth();

  if (!session?.user?.id) {
    return jsonError('No autenticado', 401);
  }

  const mes = normalizarMes(request.nextUrl.searchParams.get('mes'));

  try {
    const archivo = await generarExcelCalendario(await getCalendarioVacaciones(mes));

    return new NextResponse(new Uint8Array(archivo), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="vacaciones-${mes}.xlsx"`,
        'Content-Length': String(archivo.length),
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('[vacaciones/calendario/excel] Error:', error);
    return jsonError('No se pudo generar el Excel.', 500);
  }
}
