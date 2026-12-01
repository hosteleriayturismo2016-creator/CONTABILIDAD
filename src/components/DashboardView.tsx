import { ArrowRight } from 'lucide-react';
import type { User } from 'firebase/auth';
import { PGC_GROUPS } from '../data/pgcAccounts';
import { computeKPIs, formatCurrency, formatDateEs } from '../lib/accounting';
import type { AppState, NavRoute } from '../types/accounting';
import { CloudSyncCard } from './CloudSyncCard';

interface DashboardViewProps {
  state: AppState;
  googleUser: User | null;
  hasGoogleToken: boolean;
  isLoggingInGoogle: boolean;
  isSyncingCloud: boolean;
  cloudAuthError: string;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onOpenCloudFilePicker: () => void;
  onRequestSyncAllInvoices: () => void;
  onUnlinkCloudFile: () => void;
  onNavigate: (route: NavRoute) => void;
  onLoadDemo: () => void;
  onClearEntries: () => void;
}

export function DashboardView({
  state,
  googleUser,
  hasGoogleToken,
  isLoggingInGoogle,
  isSyncingCloud,
  cloudAuthError,
  onGoogleSignIn,
  onGoogleSignOut,
  onOpenCloudFilePicker,
  onRequestSyncAllInvoices,
  onUnlinkCloudFile,
  onNavigate,
  onLoadDemo,
  onClearEntries,
}: DashboardViewProps) {
  const kpis = computeKPIs(state.asientos);
  const ivaAPagar = kpis.liquidacionIva >= 0;
  const syncedIds = new Set(state.cloudSync?.syncedInvoiceIds ?? []);
  const pendingInvoicesCount = state.facturas.filter(
    (f) => !f.cloudSynced && !syncedIds.has(f.id)
  ).length;
  const latestEntries = [...state.asientos]
    .sort((a, b) => {
      const cmp = b.fecha.localeCompare(a.fecha);
      return cmp !== 0 ? cmp : b.numero - a.numero;
    })
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Contextual header row */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Ejercicio {state.empresa.ejercicio} · {state.empresa.nombre} ({state.empresa.nif})
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Resumen económico-financiero
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {state.asientos.length === 0 ? (
            <button
              type="button"
              onClick={onLoadDemo}
              className="whitespace-nowrap rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cargar movimientos de ejemplo
            </button>
          ) : (
            <button
              type="button"
              onClick={onClearEntries}
              className="whitespace-nowrap rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Vaciar diario
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('subir-factura')}
            className="whitespace-nowrap rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Subir factura (IA)
          </button>
          <button
            type="button"
            onClick={() => onNavigate('plan-contable')}
            className="whitespace-nowrap rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            Plan Contable
          </button>
        </div>
      </div>

      {/* Cloud Invoice & Receipt Sync Section (Inicio) */}
      <CloudSyncCard
        user={googleUser}
        hasActiveToken={hasGoogleToken}
        isLoggingIn={isLoggingInGoogle}
        isSyncing={isSyncingCloud}
        authError={cloudAuthError}
        cloudSync={state.cloudSync ?? null}
        totalInvoicesCount={state.facturas.length}
        pendingInvoicesCount={pendingInvoicesCount}
        onSignIn={onGoogleSignIn}
        onSignOut={onGoogleSignOut}
        onOpenFilePicker={onOpenCloudFilePicker}
        onRequestSyncAll={onRequestSyncAllInvoices}
        onUnlinkFile={onUnlinkCloudFile}
      />

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Ingresos · Grupo 7</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatCurrency(kpis.ingresos)}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Ventas de mercaderías y prestaciones (700, 705)
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Gastos · Grupo 6</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatCurrency(kpis.gastos)}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Compras, suministros, alquileres y salarios
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Resultado neto · PyG</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              kpis.resultadoNeto >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatCurrency(kpis.resultadoNeto)}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {kpis.resultadoNeto >= 0 ? 'Beneficio antes de impuestos' : 'Pérdida del ejercicio'}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">IVA · Modelo 303</p>
            <span
              className={`text-xs font-semibold ${
                ivaAPagar ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {ivaAPagar ? 'A ingresar' : 'A compensar'}
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatCurrency(Math.abs(kpis.liquidacionIva))}
          </p>
          <p className="mt-2 font-mono text-xs tabular-nums text-slate-500">
            Rep. {formatCurrency(kpis.ivaRepercutido)} − Sop. {formatCurrency(kpis.ivaSoportado)}
          </p>
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Journal Entries */}
        <section className="rounded-lg border border-slate-200 bg-white lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Últimos asientos del Libro Diario</h3>
              <p className="text-xs text-slate-500">
                {state.asientos.length} asiento(s) validados · {state.facturas.length} factura(s) registradas
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('libro-diario')}
              className="flex items-center gap-1 whitespace-nowrap text-xs font-medium text-blue-700 hover:text-blue-800"
            >
              <span>Ver Libro Diario</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {latestEntries.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">El Libro Diario no contiene asientos.</p>
              <p className="mt-1 text-xs text-slate-500">
                Registra un asiento manual por partida doble o sube una factura con IA.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('libro-diario')}
                  className="rounded-md bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  Registrar primer asiento
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="px-4 py-2.5">Nº</th>
                    <th className="px-4 py-2.5">Fecha</th>
                    <th className="px-4 py-2.5">Concepto</th>
                    <th className="px-4 py-2.5 text-right">Importe</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {latestEntries.map((entry) => {
                    const total = entry.apuntes.reduce((sum, l) => sum + l.debe, 0);
                    return (
                      <tr key={entry.id} className="hover:bg-slate-50">
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold tabular-nums text-slate-900">
                          #{entry.numero}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono tabular-nums text-slate-600">
                          {formatDateEs(entry.fecha)}
                        </td>
                        <td className="max-w-xs truncate px-4 py-2.5 text-slate-800">
                          {entry.concepto}
                          {entry.anuladoPor ? (
                            <span className="ml-2 text-red-700">· Anulado por #{entry.anuladoPor}</span>
                          ) : entry.anulaA ? (
                            <span className="ml-2 text-amber-700">· Anula #{entry.anulaA}</span>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-medium tabular-nums text-slate-900">
                          {formatCurrency(total)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* PGC Chart of Accounts coverage */}
        <section className="rounded-lg border border-slate-200 bg-white lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Cuadro de Cuentas PGC</h3>
              <p className="text-xs text-slate-500">Subcuentas activas a 8 dígitos por grupo</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('plan-contable')}
              className="whitespace-nowrap text-xs font-medium text-blue-700 hover:text-blue-800"
            >
              Gestionar
            </button>
          </div>

          <div className="divide-y divide-slate-100 px-5">
            {[1, 2, 3, 4, 5, 6, 7].map((g) => {
              const info = PGC_GROUPS[g];
              const count = state.planContable.filter((acc) => acc.grupo === g).length;
              return (
                <div key={g} className="flex items-center justify-between py-3 text-xs">
                  <div>
                    <span className="font-mono font-semibold text-slate-900">Grupo {g}</span>
                    <span className="mx-2 text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-600">{info.shortName}</span>
                  </div>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
