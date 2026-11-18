import Link from 'next/link';
import clsx from 'clsx';

export type SolicitudTab = 'vacaciones' | 'permisos' | 'calendario';

const TAB_LABELS: Record<SolicitudTab, string> = {
  vacaciones: 'Vacaciones',
  permisos: 'Permisos de salida',
  calendario: 'Calendario',
};

const DEFAULT_TABS: SolicitudTab[] = ['vacaciones', 'permisos'];

export function parseSolicitudTab(value?: string, tabs: SolicitudTab[] = DEFAULT_TABS): SolicitudTab {
  return tabs.includes(value as SolicitudTab) ? (value as SolicitudTab) : 'vacaciones';
}

export default function SolicitudTabs({
  basePath,
  active,
  tabs = DEFAULT_TABS,
}: {
  basePath: string;
  active: SolicitudTab;
  tabs?: SolicitudTab[];
}) {
  return (
    <nav className="mx-auto max-w-7xl overflow-x-auto px-4 pt-6">
      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
        {tabs.map((tab) => (
          <Link
            key={tab}
            href={tab === 'vacaciones' ? basePath : `${basePath}?tab=${tab}`}
            className={clsx(
              'whitespace-nowrap rounded-md px-3 py-2 text-sm font-semibold transition sm:px-4',
              active === tab
                ? 'bg-orange-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
            )}
          >
            {TAB_LABELS[tab]}
          </Link>
        ))}
      </div>
    </nav>
  );
}
