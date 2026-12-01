import { useMemo, useState } from 'react';
import { computeTrialBalance, formatCurrency } from '../lib/accounting';
import type { AppState } from '../types/accounting';

interface SumasSaldosViewProps {
  state: AppState;
}

export function SumasSaldosView({ state }: SumasSaldosViewProps) {
  const [includeZero, setIncludeZero] = useState(false);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const report = useMemo(
    () => computeTrialBalance(state, includeZero, fromDate, toDate),
    [state, includeZero, fromDate, toDate]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-2 border-b border-slate-200 pb-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Balance de Sumas y Saldos</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Comprobación contable de sumas acumuladas y saldos deudores/acreedores por subcuenta.
          </p>
        </div>
        <span
          className={`text-xs font-semibold ${
            report.balanced ? 'text-emerald-700' : 'text-red-700'
          }`}
        >
          {report.balanced ? 'Balance cuadrado (Debe = Haber)' : 'Descuadre detectado'}
        </span>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="ss-desde" className="mb-1 block text-xs font-medium text-slate-600">
              Desde
            </label>
            <input
              id="ss-desde"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="ss-hasta" className="mb-1 block text-xs font-medium text-slate-600">
              Hasta
            </label>
            <input
              id="ss-hasta"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs tabular-nums"
            />
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 pb-1.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={includeZero}
              onChange={(e) => setIncludeZero(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            Incluir subcuentas sin movimientos
          </label>
        </div>

        <p className="font-mono text-xs tabular-nums text-slate-500">
          {report.rows.length} subcuentas en balance
        </p>
      </div>

      {/* Trial Balance Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="w-28 px-4 py-3">Subcuenta</th>
                <th className="px-4 py-3">Denominación</th>
                <th className="w-32 px-4 py-3 text-right">Sumas Debe</th>
                <th className="w-32 px-4 py-3 text-right">Sumas Haber</th>
                <th className="w-32 px-4 py-3 text-right">Saldo Deudor</th>
                <th className="w-32 px-4 py-3 text-right">Saldo Acreedor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {report.rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                    No existen movimientos contables para generar el Balance de Sumas y Saldos.
                  </td>
                </tr>
              ) : (
                report.rows.map((row) => (
                  <tr key={row.codigo} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold tabular-nums text-blue-700">
                      {row.codigo}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-800">{row.nombre}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-slate-800">
                      {formatCurrency(row.sumasDebe)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-slate-800">
                      {formatCurrency(row.sumasHaber)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-medium tabular-nums text-slate-900">
                      {row.saldoDeudor > 0 ? formatCurrency(row.saldoDeudor) : '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-medium tabular-nums text-slate-900">
                      {row.saldoAcreedor > 0 ? formatCurrency(row.saldoAcreedor) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {report.rows.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900">
                  <td colSpan={2} className="px-4 py-3">
                    TOTALES DE COMPROBACIÓN
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {formatCurrency(report.totalSumasDebe)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {formatCurrency(report.totalSumasHaber)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {formatCurrency(report.totalSaldoDeudor)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {formatCurrency(report.totalSaldoAcreedor)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
