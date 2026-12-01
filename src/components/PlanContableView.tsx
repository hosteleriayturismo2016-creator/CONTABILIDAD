import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { PGC_GROUPS } from '../data/pgcAccounts';
import { isValidPgcCode } from '../lib/accounting';
import type { AccountMasa, AccountNature, JournalEntry, PgcAccount } from '../types/accounting';

interface PlanContableViewProps {
  accounts: PgcAccount[];
  asientos: JournalEntry[];
  onAddAccount: (account: PgcAccount) => void;
  onDeleteAccount: (codigo: string) => void;
}

export function PlanContableView({
  accounts,
  asientos,
  onAddAccount,
  onDeleteAccount,
}: PlanContableViewProps) {
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [onlyCustom, setOnlyCustom] = useState(false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [nature, setNature] = useState<AccountNature>('Deudora');
  const [masa, setMasa] = useState<AccountMasa>('Activo');
  const [formError, setFormError] = useState('');

  const usedCodes = useMemo(() => {
    const set = new Set<string>();
    for (const entry of asientos) {
      for (const line of entry.apuntes) {
        set.add(line.cuenta);
      }
    }
    return set;
  }, [asientos]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...accounts]
      .sort((a, b) => a.codigo.localeCompare(b.codigo))
      .filter((acc) => {
        if (groupFilter !== 'ALL' && String(acc.grupo) !== groupFilter) return false;
        if (onlyCustom && acc.sistema) return false;
        if (q && !acc.codigo.includes(q) && !acc.nombre.toLowerCase().includes(q)) return false;
        return true;
      });
  }, [accounts, search, groupFilter, onlyCustom]);

  const openModal = () => {
    setCode('');
    setName('');
    setNature('Deudora');
    setMasa('Activo');
    setFormError('');
    setModalOpen(true);
  };

  const handleCodeChange = (raw: string) => {
    const clean = raw.replace(/[^0-9]/g, '').slice(0, 8);
    setCode(clean);
    const firstDigit = Number(clean.charAt(0));
    const groupInfo = PGC_GROUPS[firstDigit];
    if (groupInfo) {
      setNature(groupInfo.defaultNature);
      setMasa(groupInfo.defaultMasa);
    }
    setFormError('');
  };

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim();
    const cleanName = name.trim();

    if (!isValidPgcCode(cleanCode)) {
      setFormError('El código debe tener exactamente 8 dígitos numéricos y empezar por un grupo del 1 al 7.');
      return;
    }
    if (!cleanName) {
      setFormError('La denominación de la subcuenta es obligatoria.');
      return;
    }
    if (accounts.some((a) => a.codigo === cleanCode)) {
      setFormError(`Ya existe una subcuenta con el código ${cleanCode}.`);
      return;
    }

    onAddAccount({
      codigo: cleanCode,
      nombre: cleanName,
      grupo: Number(cleanCode.charAt(0)),
      naturaleza: nature,
      masa,
      sistema: false,
    });
    setModalOpen(false);
  };

  const detectedGroup = PGC_GROUPS[Number(code.charAt(0))];

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Plan General de Contabilidad (PGC)</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Cuadro de subcuentas oficiales a 8 dígitos (Grupos 1 a 7) y altas personalizadas.
          </p>
        </div>
        <button
          type="button"
          onClick={openModal}
          className="flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
        >
          <Plus className="h-4 w-4" />
          <span>Nueva subcuenta</span>
        </button>
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              aria-label="Buscar subcuenta por código o nombre"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por código (ej. 472) o denominación..."
              className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <select
            aria-label="Filtrar por grupo PGC"
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="ALL">Todos los grupos (1–7)</option>
            {[1, 2, 3, 4, 5, 6, 7].map((g) => (
              <option key={g} value={String(g)}>
                {PGC_GROUPS[g].name}
              </option>
            ))}
          </select>

          <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap px-2 py-1 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={onlyCustom}
              onChange={(e) => setOnlyCustom(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            Solo personalizadas
          </label>
        </div>

        <p className="font-mono text-xs tabular-nums text-slate-500">
          {filtered.length} / {accounts.length} subcuentas
        </p>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-4 py-3">Código</th>
                <th className="px-4 py-3">Denominación</th>
                <th className="px-4 py-3">Grupo</th>
                <th className="px-4 py-3">Naturaleza</th>
                <th className="px-4 py-3">Masa patrimonial</th>
                <th className="px-4 py-3">Origen</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                    No se encontraron subcuentas con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                filtered.map((acc) => {
                  const isUsed = usedCodes.has(acc.codigo);
                  return (
                    <tr key={acc.codigo} className="hover:bg-slate-50/80">
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold tabular-nums text-slate-900">
                        {acc.codigo}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-800">{acc.nombre}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-slate-500">
                        Grupo {acc.grupo}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">
                        {acc.naturaleza}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-slate-700">{acc.masa}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-slate-500">
                        {acc.sistema ? 'PGC base' : 'Personalizada'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        {acc.sistema ? (
                          <span className="text-slate-400">Base</span>
                        ) : isUsed ? (
                          <span className="text-slate-400" title="Tiene movimientos en el Libro Diario">
                            En uso
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onDeleteAccount(acc.codigo)}
                            aria-label={`Eliminar subcuenta ${acc.codigo}`}
                            className="inline-flex items-center gap-1 text-red-600 hover:text-red-800"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Eliminar</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Nueva subcuenta */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-account-modal-title"
        >
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 id="new-account-modal-title" className="text-base font-semibold text-slate-900">
                  Nueva Subcuenta Contable (PGC)
                </h3>
                <p className="text-xs text-slate-500">
                  Código numérico obligatorio a 8 dígitos (Grupos 1 a 7).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Cerrar modal de nueva subcuenta"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pgc-new-code" className="mb-1 block text-xs font-medium text-slate-700">
                    Código Subcuenta (8 dígitos)
                  </label>
                  <input
                    id="pgc-new-code"
                    type="text"
                    required
                    maxLength={8}
                    value={code}
                    onChange={(e) => handleCodeChange(e.target.value)}
                    placeholder="Ej. 43000001"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    {detectedGroup
                      ? `${detectedGroup.shortName} (${code.length}/8)`
                      : 'Primer dígito entre 1 y 7'}
                  </p>
                </div>

                <div>
                  <label htmlFor="pgc-detected-group" className="mb-1 block text-xs font-medium text-slate-700">
                    Grupo PGC detectado
                  </label>
                  <input
                    id="pgc-detected-group"
                    type="text"
                    readOnly
                    value={detectedGroup ? detectedGroup.name : '—'}
                    className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pgc-new-name" className="mb-1 block text-xs font-medium text-slate-700">
                  Denominación de la cuenta
                </label>
                <input
                  id="pgc-new-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Cliente: Tecnología Ibérica, S.L."
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pgc-new-nature" className="mb-1 block text-xs font-medium text-slate-700">
                    Naturaleza contable
                  </label>
                  <select
                    id="pgc-new-nature"
                    value={nature}
                    onChange={(e) => setNature(e.target.value as AccountNature)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  >
                    <option value="Deudora">Deudora (Saldo Debe)</option>
                    <option value="Acreedora">Acreedora (Saldo Haber)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="pgc-new-masa" className="mb-1 block text-xs font-medium text-slate-700">
                    Masa patrimonial
                  </label>
                  <select
                    id="pgc-new-masa"
                    value={masa}
                    onChange={(e) => setMasa(e.target.value as AccountMasa)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  >
                    <option value="Activo">Activo (Balance)</option>
                    <option value="Pasivo">Pasivo (Balance)</option>
                    <option value="Patrimonio Neto">Patrimonio Neto (Balance)</option>
                    <option value="Gasto">Gasto (PyG)</option>
                    <option value="Ingreso">Ingreso (PyG)</option>
                  </select>
                </div>
              </div>

              {formError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="whitespace-nowrap rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="whitespace-nowrap rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  Guardar subcuenta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
