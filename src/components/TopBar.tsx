import { Building2, Menu, Plus, Smartphone } from 'lucide-react';
import type { CompanySettings, NavRoute } from '../types/accounting';

interface TopBarProps {
  currentRoute: NavRoute;
  empresa: CompanySettings;
  showAndroidButton: boolean;
  isDirectInstallable: boolean;
  onOpenAndroidApp: () => void;
  onOpenMobileMenu: () => void;
  onOpenSettings: () => void;
  onPrimaryAction: () => void;
}

const ROUTE_TITLES: Record<NavRoute, string> = {
  dashboard: 'Dashboard',
  'plan-contable': 'Plan Contable (PGC)',
  'subir-factura': 'Subir Factura (IA)',
  'libro-diario': 'Libro Diario',
  'libro-mayor': 'Libro Mayor',
  'sumas-saldos': 'Balance de Sumas y Saldos',
  'cuentas-anuales': 'Cuentas Anuales',
  'modelo-303': 'Modelo 303 (IVA)',
};

export function TopBar({
  currentRoute,
  empresa,
  showAndroidButton,
  isDirectInstallable,
  onOpenAndroidApp,
  onOpenMobileMenu,
  onOpenSettings,
  onPrimaryAction,
}: TopBarProps) {
  const primaryLabel =
    currentRoute === 'libro-diario' ? 'Subir factura' : 'Nuevo asiento';

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menú lateral"
          className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="hidden text-slate-400 sm:inline">ContaPGC</span>
          <span className="hidden text-slate-300 sm:inline">/</span>
          <h1 className="truncate font-semibold text-slate-900">
            {ROUTE_TITLES[currentRoute]}
          </h1>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onOpenSettings}
          title="Editar razón social, NIF y ejercicio fiscal"
          className="hidden items-center gap-2 text-xs text-slate-600 transition-colors hover:text-slate-900 md:flex"
        >
          <Building2 className="h-3.5 w-3.5 text-slate-400" />
          <span className="max-w-[180px] truncate font-medium text-slate-800">
            {empresa.nombre}
          </span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums text-slate-600">{empresa.nif}</span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums text-slate-600">
            Ej. {empresa.ejercicio}
          </span>
        </button>

        {showAndroidButton && (
          <button
            type="button"
            onClick={onOpenAndroidApp}
            aria-label="Instalar aplicación Android"
            title="Instalar en Android o compilar APK"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Smartphone className="h-3.5 w-3.5 text-slate-600" />
            <span className="hidden sm:inline">
              {isDirectInstallable ? 'Instalar Android' : 'App Android'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Configurar empresa y NIF"
          className="rounded-md border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 md:hidden"
        >
          <Building2 className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onPrimaryAction}
          className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-blue-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 sm:px-3.5"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{primaryLabel}</span>
        </button>
      </div>
    </header>
  );
}
