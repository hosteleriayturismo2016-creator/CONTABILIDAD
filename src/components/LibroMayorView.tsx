import { useMemo, useState } from 'react';
import { computeLedger, formatCurrency, formatDateEs } from '../lib/accounting';
import type { AppState } from '../types/accounting';

interface LibroMayorViewProps {
  state: AppState;
}

export function LibroMayorView({ state }: LibroMayorViewProps) {
  const movementCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of state.asientos) {
      for (const line of entry.apuntes) {
        map.set(line.cuenta, (map.get(line.cuenta) ?? 0) + 1);
      }
    }
    return map;
  }, [state.asientos]);

  const sortedAccounts = useMemo(
    () => [...state.planContable].sort((a, b) => a.codigo.localeCompare(b.codigo)),
    [state.planContable]
  );

  const defaultCode = useMemo(() => {
    const active = sortedAccounts.find((a) => (movementCounts.get(a.codigo) ?? 0) > 0);
    return active?.codigo ?? '57200000';
  }, [sortedAccounts, movementCounts]);

  const [selectedCode, setSelectedCode] = useState(defaultCode);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const effectiveCode = state.planContable.some((a) => a.codigo === selectedCode)
    ? selectedCode
    : defaultCode;

  const ledger = useMemo(
    () => computeLedger(state, effectiveCode, fromDate, toDate),
    [state, effectiveCode, fromDate, toDate]
  );

  return (
    <div className="space-y-5">
      <div className="border-b border-slate-200 pb-4">
        <h2 className="text-xl font-semibold text-slate-900">Libro Mayor</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Extracto cronológico de movimientos y saldo acumulado por subcuenta PGC.
        </p>
      </div>

      {/* Selector & Date filters */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <label htmlFor="mayor-cuenta" className="mb-1 block text-xs font-medium text-slate-600">
            Subcuenta PGC
          </label>
          <select
            id="mayor-cuenta"
            value={effectiveCode}
            onChange={(e) => setSelectedCode(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            {sortedAccounts.map((acc) => {
              const count = movementCounts.get(acc.codigo) ?? 0;
              return (
                <option key={acc.codigo} value={acc.codigo}>
                  {acc.codigo} — {acc.nombre} {count > 0 ? `(${count} mov.)` : ''}
                </option>
              );
            })}
          </select>
        </div>

        <div>
          <label htmlFor="mayor-desde" className="mb-1 block text-xs font-medium text-slate-600">
            Desde
          </label>
          <input
            id="mayor-desde"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs tabular-nums text-slate-900"
          />
        </div>

        <div>
          <label htmlFor="mayor-hasta" className="mb-1 block text-xs font-medium text-slate-600">
            Hasta
          </label>
          <input
            id="mayor-hasta"
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs tabular-nums text-slate-900"
          />
        </div>
      </div>

      {/* Account Summary Strip */}
      {ledger.account && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-white p-4 sm:col-span-2">
            <p className="font-mono text-xs font-semibold tabular-nums text-blue-700">
              {ledger.account.codigo}
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900">{ledger.account.nombre}</p>
            <p className="mt-1 text-xs text-slate-500">
              Grupo {ledger.account.grupo} · Naturaleza {ledger.account.naturaleza} ·{' '}
              {ledger.account.masa}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Sumas Debe / Haber</p>
            <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900">
              D: {formatCurrency(ledger.totalDebe)}
            </p>
            <p className="font-mono text-sm font-semibold tabular-nums text-slate-600">
              H: {formatCurrency(ledger.totalHaber)}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Saldo final acumulado</p>
            <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-slate-900">
              {formatCurrency(ledger.saldoFinal)}
            </p>
          </div>
        </div>
      )}

      {/* Movements Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="w-28 px-4 py-3">Fecha</th>
                <th className="w-24 px-4 py-3">Asiento</th>
                <th className="px-4 py-3">Concepto</th>
                <th className="w-32 px-4 py-3 text-right">Debe</th>
                <th className="w-32 px-4 py-3 text-right">Haber</th>
                <th className="w-36 px-4 py-3 text-right">Saldo acumulado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {ledger.movements.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                    Esta subcuenta no presenta movimientos en el periodo seleccionado.
                  </td>
                </tr>
              ) : (
                ledger.movements.map((mov, idx) => (
                  <tr key={`${mov.asientoNumero}-${idx}`} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono tabular-nums text-slate-600">
                      {formatDateEs(mov.fecha)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold tabular-nums text-slate-900">
                      #{mov.asientoNumero}
                    </td>
                    <td className="px-4 py-2.5 text-slate-800">{mov.concepto}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-slate-900">
                      {mov.debe > 0 ? formatCurrency(mov.debe) : '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-slate-900">
                      {mov.haber > 0 ? formatCurrency(mov.haber) : '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatCurrency(mov.saldoAcumulado)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
