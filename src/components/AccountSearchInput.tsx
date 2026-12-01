import { useEffect, useMemo, useRef, useState } from 'react';
import type { PgcAccount } from '../types/accounting';

interface AccountSearchInputProps {
  id?: string;
  accounts: PgcAccount[];
  value: string;
  onChange: (codigo: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}

export function AccountSearchInput({
  id,
  accounts,
  value,
  onChange,
  placeholder = 'Buscar subcuenta (código o nombre)...',
  ariaLabel = 'Buscar subcuenta PGC',
}: AccountSearchInputProps) {
  const selectedAccount = useMemo(
    () => accounts.find((a) => a.codigo === value) ?? null,
    [accounts, value]
  );

  const [query, setQuery] = useState(
    selectedAccount ? `${selectedAccount.codigo} · ${selectedAccount.nombre}` : value
  );
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedAccount) {
      setQuery(`${selectedAccount.codigo} · ${selectedAccount.nombre}`);
    } else if (!value) {
      setQuery('');
    }
  }, [selectedAccount, value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const matches = useMemo(() => {
    const clean = query.trim().toLowerCase();
    const sorted = [...accounts].sort((a, b) => a.codigo.localeCompare(b.codigo));
    if (!clean) return sorted.slice(0, 14);
    const exactFormatted = selectedAccount
      ? `${selectedAccount.codigo} · ${selectedAccount.nombre}`.toLowerCase()
      : '';
    if (clean === exactFormatted) return sorted.slice(0, 14);
    return sorted
      .filter((a) => a.codigo.includes(clean) || a.nombre.toLowerCase().includes(clean))
      .slice(0, 14);
  }, [accounts, query, selectedAccount]);

  const handleInputChange = (nextText: string) => {
    setQuery(nextText);
    setOpen(true);
    const trimmed = nextText.trim();
    const exact = accounts.find((a) => a.codigo === trimmed);
    if (exact) {
      onChange(exact.codigo);
    } else if (value) {
      onChange('');
    }
  };

  const handleSelect = (acc: PgcAccount) => {
    onChange(acc.codigo);
    setQuery(`${acc.codigo} · ${acc.nombre}`);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <input
        id={id}
        type="text"
        value={query}
        autoComplete="off"
        aria-label={ariaLabel}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(e) => handleInputChange(e.target.value)}
        className={`w-full rounded-md border px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 ${
          selectedAccount ? 'border-emerald-400 bg-emerald-50/30' : 'border-slate-300 bg-white'
        }`}
      />
      {open && (
        <div
          role="listbox"
          aria-label="Resultados de subcuentas PGC"
          className="absolute left-0 right-0 top-full z-40 mt-1 max-h-60 overflow-y-auto rounded-md border border-slate-200 bg-white shadow-lg"
        >
          {matches.length === 0 ? (
            <div className="px-3 py-2 text-xs text-slate-500">
              No se encontraron subcuentas coincidentes.
            </div>
          ) : (
            matches.map((acc) => (
              <button
                key={acc.codigo}
                type="button"
                role="option"
                aria-selected={acc.codigo === value}
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(acc);
                }}
                className="flex w-full items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 text-left text-xs last:border-b-0 hover:bg-blue-50"
              >
                <span className="shrink-0 font-mono font-semibold tabular-nums text-blue-700">
                  {acc.codigo}
                </span>
                <span className="flex-1 truncate text-slate-800">{acc.nombre}</span>
                <span className="shrink-0 text-[11px] text-slate-400">Gr. {acc.grupo}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
