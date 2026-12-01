import { BookOpen, Landmark, LayoutDashboard, Menu, Upload } from 'lucide-react';
import type { NavRoute } from '../types/accounting';

interface MobileBottomNavProps {
  currentRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  onOpenMenu: () => void;
}

const TABS: Array<{ id: NavRoute; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Inicio', icon: LayoutDashboard },
  { id: 'subir-factura', label: 'Facturas', icon: Upload },
  { id: 'libro-diario', label: 'Diario', icon: BookOpen },
  { id: 'modelo-303', label: 'Mod. 303', icon: Landmark },
];

export function MobileBottomNav({
  currentRoute,
  onNavigate,
  onOpenMenu,
}: MobileBottomNavProps) {
  const isOtherRoute = !TABS.some((t) => t.id === currentRoute);

  return (
    <nav
      aria-label="Navegación rápida móvil"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-xs lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="grid grid-cols-5">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = currentRoute === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
                active ? 'text-blue-700' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenMenu}
          className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
            isOtherRoute ? 'text-blue-700' : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Menu className="h-5 w-5" />
          <span>Más</span>
        </button>
      </div>
    </nav>
  );
}
