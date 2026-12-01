import { useMemo, useState } from 'react';
import { computeBalanceSheet, computePyG, formatCurrency } from '../lib/accounting';
import type { AppState } from '../types/accounting';

interface CuentasAnualesViewProps {
  state: AppState;
}

export function CuentasAnualesView({ state }: CuentasAnualesViewProps) {
  const [tab, setTab] = useState<'pyg' | 'balance'>('pyg');

  const pyg = useMemo(() => computePyG(state.asientos), [state.asientos]);
  const balance = useMemo(() => computeBalanceSheet(state), [state]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Cuentas Anuales · Ejercicio {state.empresa.ejercicio}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Estados financieros normalizados según el Plan General de Contabilidad español.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setTab('pyg')}
            className={`whitespace-nowrap rounded px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === 'pyg'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pérdidas y Ganancias (PyG)
          </button>
          <button
            type="button"
            onClick={() => setTab('balance')}
            className={`whitespace-nowrap rounded px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === 'balance'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Balance de Situación
          </button>
        </div>
      </div>

      {tab === 'pyg' ? (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <h3 className="text-sm font-semibold text-slate-900">
              Cuenta de Pérdidas y Ganancias (Grupos 6 y 7)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Epígrafe PGC</th>
                  <th className="px-5 py-3">Cuentas</th>
                  <th className="w-40 px-5 py-3 text-right">Importe (€)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {pyg.lines.map((line) => (
                  <tr key={line.epigrafe} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-medium text-slate-800">{line.epigrafe}</td>
                    <td className="px-5 py-3 font-mono text-slate-500">{line.cuentas}</td>
                    <td
                      className={`whitespace-nowrap px-5 py-3 text-right font-mono font-medium tabular-nums ${
                        line.importe < 0 ? 'text-red-700' : 'text-slate-900'
                      }`}
                    >
                      {formatCurrency(line.importe)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-800">
                  <td colSpan={2} className="px-5 py-3">
                    A) RESULTADO DE EXPLOTACIÓN
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums">
                    {formatCurrency(pyg.resultadoExplotacion)}
                  </td>
                </tr>
                <tr className="border-t-2 border-slate-200 bg-slate-50 text-sm font-semibold text-slate-900">
                  <td colSpan={2} className="px-5 py-3.5">
                    RESULTADO DEL EJERCICIO (Cuenta 12900000)
                  </td>
                  <td
                    className={`px-5 py-3.5 text-right font-mono tabular-nums ${
                      pyg.resultadoEjercicio >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {formatCurrency(pyg.resultadoEjercicio)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              Ecuación patrimonial: Activo = Patrimonio Neto + Pasivo
            </span>
            <span
              className={`font-semibold ${
                balance.balanced ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {balance.balanced ? 'Balance cuadrado' : 'Descuadre en Balance'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* ACTIVO */}
            <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
                <h3 className="text-sm font-semibold text-slate-900">ACTIVO</h3>
                <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                  {formatCurrency(balance.totalActivo)}
                </span>
              </div>

              <div className="divide-y divide-slate-200">
                <div className="p-5">
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>A) Activo no corriente (Grupo 2)</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(balance.totalActivoNoCorriente)}
                    </span>
                  </div>
                  {balance.activoNoCorriente.length === 0 ? (
                    <p className="text-xs text-slate-400">Sin saldo en inmovilizado.</p>
                  ) : (
                    <div className="space-y-1.5 text-xs">
                      {balance.activoNoCorriente.map((item) => (
                        <div key={item.codigo} className="flex justify-between gap-2">
                          <span className="text-slate-700">
                            <span className="font-mono text-slate-500">{item.codigo}</span> ·{' '}
                            {item.nombre}
                          </span>
                          <span className="font-mono tabular-nums text-slate-900">
                            {formatCurrency(item.importe)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-5">
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>B) Activo corriente (Grupos 3, 4 y 5)</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(balance.totalActivoCorriente)}
                    </span>
                  </div>
                  {balance.activoCorriente.length === 0 ? (
                    <p className="text-xs text-slate-400">Sin saldos de activo corriente.</p>
                  ) : (
                    <div className="space-y-1.5 text-xs">
                      {balance.activoCorriente.map((item) => (
                        <div key={item.codigo} className="flex justify-between gap-2">
                          <span className="text-slate-700">
                            <span className="font-mono text-slate-500">{item.codigo}</span> ·{' '}
                            {item.nombre}
                          </span>
                          <span className="font-mono tabular-nums text-slate-900">
                            {formatCurrency(item.importe)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* PATRIMONIO NETO Y PASIVO */}
            <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
                <h3 className="text-sm font-semibold text-slate-900">
                  PATRIMONIO NETO Y PASIVO
                </h3>
                <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                  {formatCurrency(balance.totalPatrimonioYPasivo)}
                </span>
              </div>

              <div className="divide-y divide-slate-200">
                <div className="p-5">
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>A) Patrimonio Neto</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(balance.totalPatrimonioNeto)}
                    </span>
                  </div>
                  {balance.patrimonioNeto.length === 0 ? (
                    <p className="text-xs text-slate-400">Sin saldo en patrimonio neto.</p>
                  ) : (
                    <div className="space-y-1.5 text-xs">
                      {balance.patrimonioNeto.map((item) => (
                        <div key={`${item.codigo}-${item.nombre}`} className="flex justify-between gap-2">
                          <span className="text-slate-700">
                            <span className="font-mono text-slate-500">{item.codigo}</span> ·{' '}
                            {item.nombre}
                          </span>
                          <span className="font-mono tabular-nums text-slate-900">
                            {formatCurrency(item.importe)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-5">
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>B) Pasivo no corriente</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(balance.totalPasivoNoCorriente)}
                    </span>
                  </div>
                  {balance.pasivoNoCorriente.length === 0 ? (
                    <p className="text-xs text-slate-400">Sin deudas a largo plazo.</p>
                  ) : (
                    <div className="space-y-1.5 text-xs">
                      {balance.pasivoNoCorriente.map((item) => (
                        <div key={item.codigo} className="flex justify-between gap-2">
                          <span className="text-slate-700">
                            <span className="font-mono text-slate-500">{item.codigo}</span> ·{' '}
                            {item.nombre}
                          </span>
                          <span className="font-mono tabular-nums text-slate-900">
                            {formatCurrency(item.importe)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-5">
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>C) Pasivo corriente</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(balance.totalPasivoCorriente)}
                    </span>
                  </div>
                  {balance.pasivoCorriente.length === 0 ? (
                    <p className="text-xs text-slate-400">Sin saldos de pasivo corriente.</p>
                  ) : (
                    <div className="space-y-1.5 text-xs">
                      {balance.pasivoCorriente.map((item) => (
                        <div key={item.codigo} className="flex justify-between gap-2">
                          <span className="text-slate-700">
                            <span className="font-mono text-slate-500">{item.codigo}</span> ·{' '}
                            {item.nombre}
                          </span>
                          <span className="font-mono tabular-nums text-slate-900">
                            {formatCurrency(item.importe)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
