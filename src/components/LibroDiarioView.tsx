import { useMemo, useState, type FormEvent } from 'react';
import { Plus, RotateCcw, Scale, Search, Trash2 } from 'lucide-react';
import {
  formatCurrency,
  formatDateEs,
  fromCents,
  getAccountName,
  getNextEntryNumber,
  toCents,
  validateEntry,
} from '../lib/accounting';
import type { DraftEntry, DraftLine, JournalEntry, PgcAccount } from '../types/accounting';
import { AccountSearchInput } from './AccountSearchInput';
import { ConfirmModal } from './ConfirmModal';

interface LibroDiarioViewProps {
  accounts: PgcAccount[];
  asientos: JournalEntry[];
  onCreateEntry: (draft: DraftEntry) => void;
  onReverseEntry: (originalId: number) => void;
}

function createEmptyDraft(): DraftEntry {
  const today = new Date().toISOString().slice(0, 10);
  const stamp = Date.now();
  return {
    fecha: today,
    concepto: '',
    apuntes: [
      { id: `l1-${stamp}`, cuenta: '', conceptoLinea: '', debe: '', haber: '' },
      { id: `l2-${stamp}`, cuenta: '', conceptoLinea: '', debe: '', haber: '' },
    ],
  };
}

export function LibroDiarioView({
  accounts,
  asientos,
  onCreateEntry,
  onReverseEntry,
}: LibroDiarioViewProps) {
  const [draft, setDraft] = useState<DraftEntry>(() => createEmptyDraft());
  const [showErrors, setShowErrors] = useState(false);
  const [formOpen, setFormOpen] = useState(true);

  // Filters
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');

  // Reversal confirm modal
  const [reverseTarget, setReverseTarget] = useState<JournalEntry | null>(null);

  const nextNumero = useMemo(() => getNextEntryNumber(asientos), [asientos]);
  const validation = useMemo(() => validateEntry(draft, accounts), [draft, accounts]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...asientos]
      .sort((a, b) => {
        const cmp = a.fecha.localeCompare(b.fecha);
        return cmp !== 0 ? cmp : a.numero - b.numero;
      })
      .filter((entry) => {
        if (fromDate && entry.fecha < fromDate) return false;
        if (toDate && entry.fecha > toDate) return false;
        if (q) {
          const matchHeader =
            entry.concepto.toLowerCase().includes(q) || String(entry.numero).includes(q);
          const matchLine = entry.apuntes.some((ap) => {
            const accName = getAccountName(accounts, ap.cuenta).toLowerCase();
            return (
              ap.cuenta.includes(q) ||
              accName.includes(q) ||
              ap.conceptoLinea.toLowerCase().includes(q)
            );
          });
          if (!matchHeader && !matchLine) return false;
        }
        return true;
      });
  }, [asientos, accounts, fromDate, toDate, search]);

  const diarioTotals = useMemo(() => {
    let debeCents = 0;
    let haberCents = 0;
    for (const entry of filteredEntries) {
      for (const ap of entry.apuntes) {
        debeCents += toCents(ap.debe);
        haberCents += toCents(ap.haber);
      }
    }
    return {
      debe: fromCents(debeCents),
      haber: fromCents(haberCents),
    };
  }, [filteredEntries]);

  const updateLine = (index: number, patch: Partial<DraftLine>) => {
    setDraft((prev) => ({
      ...prev,
      apuntes: prev.apuntes.map((line, i) => {
        if (i !== index) return line;
        const next = { ...line, ...patch };
        if (patch.debe !== undefined && toCents(patch.debe) > 0) {
          next.haber = '';
        } else if (patch.haber !== undefined && toCents(patch.haber) > 0) {
          next.debe = '';
        }
        return next;
      }),
    }));
  };

  const addLine = () => {
    setDraft((prev) => ({
      ...prev,
      apuntes: [
        ...prev.apuntes,
        {
          id: `l-${prev.apuntes.length + 1}-${Date.now()}`,
          cuenta: '',
          conceptoLinea: '',
          debe: '',
          haber: '',
        },
      ],
    }));
  };

  const removeLine = (index: number) => {
    if (draft.apuntes.length <= 2) return;
    setDraft((prev) => ({
      ...prev,
      apuntes: prev.apuntes.filter((_, i) => i !== index),
    }));
  };

  const autoBalanceLastLine = () => {
    setDraft((prev) => {
      if (prev.apuntes.length < 2) return prev;
      const lastIdx = prev.apuntes.length - 1;
      let sumDebe = 0;
      let sumHaber = 0;
      prev.apuntes.forEach((line, idx) => {
        if (idx !== lastIdx) {
          sumDebe += toCents(line.debe);
          sumHaber += toCents(line.haber);
        }
      });
      const diff = sumDebe - sumHaber;
      if (diff === 0) return prev;
      const nextApuntes = prev.apuntes.map((line, idx) => {
        if (idx !== lastIdx) return line;
        return diff > 0
          ? { ...line, debe: '', haber: fromCents(diff).toFixed(2) }
          : { ...line, debe: fromCents(Math.abs(diff)).toFixed(2), haber: '' };
      });
      return { ...prev, apuntes: nextApuntes };
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!validation.valid) {
      setShowErrors(true);
      return;
    }
    onCreateEntry(draft);
    setDraft(createEmptyDraft());
    setShowErrors(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Libro Diario (Partida Doble)</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Registro cronológico e inmutable. Los asientos validados solo se rectifican mediante contraasiento de anulación.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFormOpen((v) => !v)}
          className="whitespace-nowrap rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          {formOpen ? 'Ocultar formulario de asiento' : 'Abrir formulario de asiento'}
        </button>
      </div>

      {/* Manual Double-Entry Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-lg border border-slate-200 bg-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
            <div className="flex items-center gap-2.5 text-sm">
              <span className="font-mono font-semibold tabular-nums text-blue-700">
                Asiento #{nextNumero}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <h3 className="font-semibold text-slate-900">Nuevo asiento manual</h3>
            </div>
            <span className="text-xs text-slate-500">
              Validación obligatoria: Total Debe = Total Haber (diferencia 0,00 €)
            </span>
          </div>

          <div className="space-y-4 p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div>
                <label
                  htmlFor="diario-fecha"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Fecha contable
                </label>
                <input
                  id="diario-fecha"
                  type="date"
                  required
                  value={draft.fecha}
                  onChange={(e) => setDraft((p) => ({ ...p, fecha: e.target.value }))}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="diario-concepto"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Concepto general del asiento
                </label>
                <input
                  id="diario-concepto"
                  type="text"
                  required
                  value={draft.concepto}
                  onChange={(e) => setDraft((p) => ({ ...p, concepto: e.target.value }))}
                  placeholder="Ej. Factura recibida suministro eléctrico febrero 2026"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            </div>

            {/* Lines table */}
            <div className="overflow-visible rounded-md border border-slate-200">
              <div className="overflow-x-auto overflow-y-visible">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="w-10 px-3 py-2.5">#</th>
                      <th className="min-w-[260px] px-3 py-2.5">Subcuenta PGC</th>
                      <th className="min-w-[180px] px-3 py-2.5">Concepto de línea</th>
                      <th className="w-36 px-3 py-2.5 text-right">Debe (€)</th>
                      <th className="w-36 px-3 py-2.5 text-right">Haber (€)</th>
                      <th className="w-10 px-3 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {draft.apuntes.map((line, idx) => (
                      <tr key={line.id} className="align-top">
                        <td className="px-3 py-2.5 pt-3 font-mono text-xs tabular-nums text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2">
                          <AccountSearchInput
                            id={`diario-cuenta-${idx}`}
                            accounts={accounts}
                            value={line.cuenta}
                            ariaLabel={`Subcuenta PGC apunte ${idx + 1}`}
                            onChange={(codigo) => updateLine(idx, { cuenta: codigo })}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            aria-label={`Concepto línea apunte ${idx + 1}`}
                            value={line.conceptoLinea}
                            onChange={(e) =>
                              updateLine(idx, { conceptoLinea: e.target.value })
                            }
                            placeholder="Detalle de línea (opcional)"
                            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            aria-label={`Debe apunte ${idx + 1}`}
                            value={line.debe}
                            onChange={(e) => updateLine(idx, { debe: e.target.value })}
                            placeholder="0.00"
                            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            aria-label={`Haber apunte ${idx + 1}`}
                            value={line.haber}
                            onChange={(e) => updateLine(idx, { haber: e.target.value })}
                            placeholder="0.00"
                            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            disabled={draft.apuntes.length <= 2}
                            onClick={() => removeLine(idx)}
                            aria-label={`Eliminar apunte ${idx + 1}`}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Running totals strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={addLine}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Añadir apunte
                  </button>
                  <button
                    type="button"
                    onClick={autoBalanceLastLine}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-blue-700 hover:bg-blue-50"
                  >
                    <Scale className="h-3.5 w-3.5" />
                    Cuadrar último apunte
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
                  <span>
                    Debe:{' '}
                    <strong className="text-slate-900">
                      {formatCurrency(fromCents(validation.totalDebeCents))}
                    </strong>
                  </span>
                  <span>
                    Haber:{' '}
                    <strong className="text-slate-900">
                      {formatCurrency(fromCents(validation.totalHaberCents))}
                    </strong>
                  </span>
                  <span
                    className={`font-semibold ${
                      validation.diffCents === 0 && validation.totalDebeCents > 0
                        ? 'text-emerald-700'
                        : 'text-red-700'
                    }`}
                  >
                    {validation.diffCents === 0 && validation.totalDebeCents > 0
                      ? 'Cuadrado (0,00 €)'
                      : `Diferencia: ${formatCurrency(fromCents(Math.abs(validation.diffCents)))}`}
                  </span>
                </div>
              </div>
            </div>

            {showErrors && !validation.valid && (
              <div
                role="alert"
                className="space-y-1 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
              >
                {validation.errors.map((err, i) => (
                  <p key={i}>• {err}</p>
                ))}
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraft(createEmptyDraft());
                  setShowErrors(false);
                }}
                className="whitespace-nowrap rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Limpiar borrador
              </button>
              <button
                type="submit"
                className="whitespace-nowrap rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Validar y guardar asiento
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Chronological Journal Filter Bar */}
      <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div>
            <label htmlFor="filtro-desde" className="mb-1 block text-xs font-medium text-slate-600">
              Fecha desde
            </label>
            <input
              id="filtro-desde"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filtro-hasta" className="mb-1 block text-xs font-medium text-slate-600">
              Fecha hasta
            </label>
            <input
              id="filtro-hasta"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="filtro-concepto" className="mb-1 block text-xs font-medium text-slate-600">
              Buscar por concepto, número o subcuenta
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  id="filtro-concepto"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Ej. alquiler, 47200021, consultoría..."
                  className="w-full rounded-md border border-slate-300 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                  setSearch('');
                }}
                className="whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Limpiar
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
          <span>
            Mostrando <strong className="text-slate-900">{filteredEntries.length}</strong> de{' '}
            <strong className="text-slate-900">{asientos.length}</strong> asiento(s) ordenados cronológicamente
          </span>
          <div className="flex gap-4 font-mono tabular-nums">
            <span>
              Total Debe: <strong className="text-slate-900">{formatCurrency(diarioTotals.debe)}</strong>
            </span>
            <span>
              Total Haber: <strong className="text-slate-900">{formatCurrency(diarioTotals.haber)}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Entries Table List */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
          No existen asientos contables que coincidan con los filtros seleccionados.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="w-24 px-4 py-3">Asiento</th>
                  <th className="w-28 px-4 py-3">Fecha</th>
                  <th className="w-28 px-4 py-3">Subcuenta</th>
                  <th className="px-4 py-3">Denominación y concepto</th>
                  <th className="w-32 px-4 py-3 text-right">Debe</th>
                  <th className="w-32 px-4 py-3 text-right">Haber</th>
                </tr>
              </thead>
              <tbody className="text-xs">
                {filteredEntries.map((entry) => {
                  const sumDebe = entry.apuntes.reduce((s, a) => s + a.debe, 0);
                  const sumHaber = entry.apuntes.reduce((s, a) => s + a.haber, 0);
                  const canReverse = !entry.anuladoPor && !entry.anulaA;

                  return (
                    <EntryGroupRows
                      key={entry.id}
                      entry={entry}
                      accounts={accounts}
                      sumDebe={sumDebe}
                      sumHaber={sumHaber}
                      canReverse={canReverse}
                      onRequestReverse={() => setReverseTarget(entry)}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmModal
        open={reverseTarget !== null}
        title={
          reverseTarget
            ? `Generar contraasiento de anulación para #${reverseTarget.numero}`
            : 'Generar contraasiento'
        }
        description={
          reverseTarget
            ? `Se registrará un nuevo asiento correlativo (#${nextNumero}) con los importes de Debe y Haber invertidos automáticamente para anular "${reverseTarget.concepto}". El asiento original permanecerá inmutable en el Libro Diario.`
            : ''
        }
        confirmLabel="Confirmar contraasiento"
        danger
        onCancel={() => setReverseTarget(null)}
        onConfirm={() => {
          if (reverseTarget) {
            onReverseEntry(reverseTarget.id);
          }
          setReverseTarget(null);
        }}
      />
    </div>
  );
}

interface EntryGroupRowsProps {
  entry: JournalEntry;
  accounts: PgcAccount[];
  sumDebe: number;
  sumHaber: number;
  canReverse: boolean;
  onRequestReverse: () => void;
}

function EntryGroupRows({
  entry,
  accounts,
  sumDebe,
  sumHaber,
  canReverse,
  onRequestReverse,
}: EntryGroupRowsProps) {
  return (
    <>
      {/* Entry header row */}
      <tr className="border-t border-slate-200 bg-slate-50/90">
        <td colSpan={6} className="px-4 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                Asiento #{entry.numero}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-slate-600">
                {formatDateEs(entry.fecha)}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-semibold text-slate-900">{entry.concepto}</span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              {entry.anuladoPor ? (
                <span className="font-medium text-red-700">
                  Anulado por #{entry.anuladoPor}
                </span>
              ) : entry.anulaA ? (
                <span className="font-medium text-amber-700">
                  Contraasiento (anula #{entry.anulaA})
                </span>
              ) : (
                <span className="font-medium text-emerald-700">Validado</span>
              )}
            </div>

            {canReverse ? (
              <button
                type="button"
                onClick={onRequestReverse}
                aria-label={`Generar contraasiento de anulación para asiento #${entry.numero}`}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-red-200 bg-white px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Generar contraasiento de anulación</span>
              </button>
            ) : (
              <span className="text-[11px] text-slate-400">Registro inmutable</span>
            )}
          </div>
        </td>
      </tr>

      {/* Apuntes rows */}
      {entry.apuntes.map((ap, i) => (
        <tr
          key={`${entry.id}-${i}`}
          className={`border-t border-slate-100 hover:bg-slate-50/50 ${
            entry.anuladoPor ? 'opacity-70' : ''
          }`}
        >
          <td className="px-4 py-2 font-mono tabular-nums text-slate-400">#{entry.numero}</td>
          <td className="px-4 py-2 font-mono tabular-nums text-slate-500">
            {formatDateEs(entry.fecha)}
          </td>
          <td className="px-4 py-2 font-mono font-semibold tabular-nums text-blue-700">
            {ap.cuenta}
          </td>
          <td className="px-4 py-2 text-slate-800">
            <span className="font-medium">{getAccountName(accounts, ap.cuenta)}</span>
            {ap.conceptoLinea && (
              <span className="text-slate-500"> — {ap.conceptoLinea}</span>
            )}
          </td>
          <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-900">
            {ap.debe > 0 ? formatCurrency(ap.debe) : '—'}
          </td>
          <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-900">
            {ap.haber > 0 ? formatCurrency(ap.haber) : '—'}
          </td>
        </tr>
      ))}

      {/* Entry subtotal row */}
      <tr className="border-t border-slate-100 bg-white text-[11px] text-slate-500">
        <td colSpan={4} className="px-4 py-1.5 text-right font-medium">
          Sumas asiento #{entry.numero}
        </td>
        <td className="px-4 py-1.5 text-right font-mono font-semibold tabular-nums text-slate-700">
          {formatCurrency(sumDebe)}
        </td>
        <td className="px-4 py-1.5 text-right font-mono font-semibold tabular-nums text-slate-700">
          {formatCurrency(sumHaber)}
        </td>
      </tr>
    </>
  );
}
