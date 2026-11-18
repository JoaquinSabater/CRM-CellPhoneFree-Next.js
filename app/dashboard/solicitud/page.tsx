import SolicitudVacacionesView from '@/app/ui/solicitudes/SolicitudVacacionesView';
import SolicitudPermisosView from '@/app/ui/solicitudes/SolicitudPermisosView';
import CalendarioVacacionesView from '@/app/ui/solicitudes/CalendarioVacacionesView';
import SolicitudTabs, { parseSolicitudTab, type SolicitudTab } from '@/app/ui/solicitudes/SolicitudTabs';
import { auth } from '@/app/lib/auth';
import { esSuperAdmin } from '@/app/lib/roles';

export default async function SolicitudPage(props: { searchParams: Promise<{ tab?: string }> }) {
  const session = await auth();

  // El super usuario pide vacaciones como usuario 1, pero no tiene permisos de salida propios
  const tabs: SolicitudTab[] = esSuperAdmin(session?.user?.rol)
    ? ['vacaciones', 'calendario']
    : ['vacaciones', 'permisos', 'calendario'];
  const tab = parseSolicitudTab((await props.searchParams).tab, tabs);

  return (
    <>
      <SolicitudTabs basePath="/dashboard/solicitud" active={tab} tabs={tabs} />
      {tab === 'permisos' && <SolicitudPermisosView />}
      {tab === 'calendario' && <CalendarioVacacionesView />}
      {tab === 'vacaciones' && <SolicitudVacacionesView />}
    </>
  );
}
