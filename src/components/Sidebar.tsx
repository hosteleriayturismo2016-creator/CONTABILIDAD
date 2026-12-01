import {
  BookOpen,
  FileSpreadsheet,
  FileText,
  Landmark,
  LayoutDashboard,
  ListTree,
  Receipt,
  Scale,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import type { NavRoute } from '../types/accounting';

interface SidebarProps {
  currentRoute: NavRoute;
  mobileOpen: boolean;
  accountsCount: number;
  entriesCount: number;
  onNavigate: (route: NavRoute) => void;
  onCloseMobile: () => void;
  onOpenAndroidApp: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onRequestReset: () => void;
}

interface NavItemDef {
  id: NavRoute;
  label: string;
  group: 'principal' | 'operativa' | 'libros' | 'fiscal';
  icon: typeof LayoutDashboard;
}

export const NAV_ITEMS: NavItemDef[] = [
  { id: 'dashboard', label: 'Dashboard', group: 'principal', icon: LayoutDashboard },
  { id: 'plan-contable', label: 'Plan Contable', group: 'principal', icon: ListTree },
  { id: 'subir-factura', label: 'Subir Factura (IA)', group: 'operativa', icon: Upload },
  { id: 'libro-diario', label: 'Libro Diario', group: 'operativa', icon: BookOpen },
  { id: 'libro-mayor', label: 'Libro Mayor', group: 'libros', icon: FileText },
  { id: 'sumas-saldos', label: 'Sumas y Saldos', group: 'libros', icon: Scale },
  { id: 'cuentas-anuales', label: 'Cuentas Anuales', group: 'libros', icon: FileSpreadsheet },
  { id: 'modelo-303', label: 'Modelo 303 (IVA)', group: 'fiscal', icon: Landmark },
];

const GROUP_LABELS: Record<NavItemDef['group'], string> = {
  principal: 'General',
  operativa: 'Operativa contable',
  libros: 'Libros y cuentas',
  fiscal: 'Impuestos AEAT',
};

export function Sidebar({
  currentRoute,
  mobileOpen,
  accountsCount,
  entriesCount,
  onNavigate,
  onCloseMobile,
  onOpenAndroidApp,
  onExportBackup,
  onImportBackup,
  onRequestReset,
}: SidebarProps) {
  const groups: NavItemDef['group'][] = ['principal', 'operativa', 'libros', 'fiscal'];

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Menú principal del ERP"
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-800 bg-slate-900 text-slate-300 transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-700 font-mono text-xs font-semibold text-white">
              PGC
            </div>
            <span className="whitespace-nowrap font-semibold tracking-tight text-white">
              ContaPGC
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Cerrar menú lateral"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {groups.map((group) => (
            <div key={group}>
              <p className="mb-1.5 px-3 text-xs font-medium text-slate-500">
                {GROUP_LABELS[group]}
              </p>
              <div className="space-y-0.5">
                {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                  const Icon = item.icon;
                  const active = currentRoute === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onNavigate(item.id);
                        onCloseMobile();
                      }}
                      aria-current={active ? 'page' : undefined}
                      className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors ${
                        active
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-800 px-4 py-4 text-xs text-slate-400">
          <div className="mb-3 flex items-center justify-between font-mono tabular-nums text-[11px] text-slate-400">
            <span>{accountsCount} subcuentas</span>
            <span>{entriesCount} asientos</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onExportBackup}
              className="whitespace-nowrap rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-center text-[11px] font-medium text-slate-200 hover:bg-slate-700"
            >
              Exportar JSON
            </button>
            <label className="cursor-pointer whitespace-nowrap rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-center text-[11px] font-medium text-slate-200 hover:bg-slate-700">
              Importar JSON
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportBackup(file);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() => {
              onOpenAndroidApp();
              onCloseMobile();
            }}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-100 hover:bg-slate-700"
          >
            <Smartphone className="h-3.5 w-3.5" />
            Instalar app Android / APK
          </button>
          <button
            type="button"
            onClick={onRequestReset}
            className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-medium text-slate-400 hover:bg-slate-800 hover:text-red-300"
          >
            <Receipt className="h-3.5 w-3.5" />
            Restablecer datos iniciales
          </button>
        </div>
      </aside>
    </>
  );
}
