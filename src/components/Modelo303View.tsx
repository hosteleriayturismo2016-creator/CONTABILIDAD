import { useMemo, useState } from 'react';
import { computeModelo303, formatCurrency, type TaxQuarter } from '../lib/accounting';
import type { AppState } from '../types/accounting';

interface Modelo303ViewProps {
  state: AppState;
}

const QUARTERS: Array<{ id: TaxQuarter; label: string }> = [
  { id: '1T', label: '1T (Ene–Mar)' },
  { id: '2T', label: '2T (Abr–Jun)' },
  { id: '3T', label: '3T (Jul–Sep)' },
  { id: '4T', label: '4T (Oct–Dic)' },
  { id: 'ANUAL', label: 'Ejercicio completo' },
];

export function Modelo303View({ state }: Modelo303ViewProps) {
  const [quarter, setQuarter] = useState<TaxQuarter>('1T');

  const report = useMemo(
    () => computeModelo303(state.asientos, state.empresa.ejercicio, quarter),
    [state.asientos, state.empresa.ejercicio, quarter]
  );

  const aIngresar = report.resultadoLiquidacion >= 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Modelo 303 · Autoliquidación IVA (AEAT)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {state.empresa.nombre} ({state.empresa.nif}) · Ejercicio {state.empresa.ejercicio}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-md bg-slate-100 p-1">
          {QUARTERS.map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => setQuarter(q.id)}
              className={`whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                quarter === q.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {q.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total cuota devengada · Casilla 27</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatCurrency(report.totalDevengado)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Subcuentas 47700021 / 47700010 / 47700004</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total a deducir · Casilla 45</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatCurrency(report.totalDeducible)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Subcuentas 47200021 / 47200010 / 47200004</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Resultado · Casilla 71</p>
            <span
              className={`text-xs font-semibold ${
                aIngresar ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {aIngresar ? 'A ingresar' : 'A compensar / devolver'}
            </span>
          </div>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              aIngresar ? 'text-slate-900' : 'text-emerald-700'
            }`}
          >
            {formatCurrency(report.resultadoLiquidacion)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Diferencia [27] − [45] para {quarter}</p>
        </div>
      </div>

      {/* Detailed Breakdown Tables */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* IVA Devengado */}
        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <h3 className="text-sm font-semibold text-slate-900">
              IVA Devengado (Repercutido · 477)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="px-4 py-2.5">Régimen / Tipo</th>
                  <th className="px-4 py-2.5 text-right">Base imponible</th>
                  <th className="px-4 py-2.5 text-right">Cuota IVA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {report.devengado.map((row) => (
                  <tr key={row.tipo} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">
                      Régimen general · {row.tipo}%{' '}
                      <span className="font-mono text-slate-400">
                        (Cas. {row.casillaBase}/{row.casillaCuota})
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatCurrency(row.baseEstimada)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatCurrency(row.cuota)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900">
                  <td colSpan={2} className="px-4 py-3">
                    Total cuota devengada [27]
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {formatCurrency(report.totalDevengado)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* IVA Deducible */}
        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <h3 className="text-sm font-semibold text-slate-900">
              IVA Deducible (Soportado · 472)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="px-4 py-2.5">Operaciones interiores</th>
                  <th className="px-4 py-2.5 text-right">Base imponible</th>
                  <th className="px-4 py-2.5 text-right">Cuota deducible</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {report.deducible.map((row) => (
                  <tr key={row.tipo} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">
                      IVA Soportado · {row.tipo}%{' '}
                      <span className="font-mono text-slate-400">(472000{String(row.tipo).padStart(2, '0')})</span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatCurrency(row.baseEstimada)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatCurrency(row.cuota)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900">
                  <td colSpan={2} className="px-4 py-3">
                    Total a deducir [45]
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {formatCurrency(report.totalDeducible)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
