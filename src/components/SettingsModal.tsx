import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { CompanySettings } from '../types/accounting';

interface SettingsModalProps {
  open: boolean;
  empresa: CompanySettings;
  onSave: (next: CompanySettings) => void;
  onClose: () => void;
}

export function SettingsModal({ open, empresa, onSave, onClose }: SettingsModalProps) {
  const [nombre, setNombre] = useState(empresa.nombre);
  const [nif, setNif] = useState(empresa.nif);
  const [ejercicio, setEjercicio] = useState(String(empresa.ejercicio));
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setNombre(empresa.nombre);
      setNif(empresa.nif);
      setEjercicio(String(empresa.ejercicio));
      setError('');
    }
  }, [open, empresa]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = nombre.trim();
    const cleanNif = nif.trim().toUpperCase();
    const yearNum = Number(ejercicio);

    if (!cleanName) {
      setError('La razón social de la empresa es obligatoria.');
      return;
    }
    if (!cleanNif || cleanNif.length < 7) {
      setError('Introduce un NIF o CIF español válido (mínimo 7 caracteres).');
      return;
    }
    if (!Number.isInteger(yearNum) || yearNum < 2000 || yearNum > 2100) {
      setError('Introduce un ejercicio fiscal válido entre 2000 y 2100.');
      return;
    }

    onSave({
      nombre: cleanName,
      nif: cleanNif,
      ejercicio: yearNum,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h3 id="settings-modal-title" className="text-base font-semibold text-slate-900">
              Datos Fiscales de la Empresa
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              El NIF se utiliza para clasificar automáticamente facturas emitidas y recibidas.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar configuración de empresa"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label htmlFor="empresa-nombre" className="mb-1 block text-xs font-medium text-slate-700">
              Razón Social
            </label>
            <input
              id="empresa-nombre"
              type="text"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Consultoría Ibérica, S.L."
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="empresa-nif" className="mb-1 block text-xs font-medium text-slate-700">
                NIF / CIF de la Empresa
              </label>
              <input
                id="empresa-nif"
                type="text"
                required
                value={nif}
                onChange={(e) => setNif(e.target.value.toUpperCase())}
                placeholder="Ej. B87654321"
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
              <p className="mt-1 text-xs text-slate-500">
                Se compara con el emisor al subir facturas.
              </p>
            </div>

            <div>
              <label htmlFor="empresa-ejercicio" className="mb-1 block text-xs font-medium text-slate-700">
                Ejercicio Fiscal
              </label>
              <input
                id="empresa-ejercicio"
                type="number"
                min={2000}
                max={2100}
                required
                value={ejercicio}
                onChange={(e) => setEjercicio(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="whitespace-nowrap rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="whitespace-nowrap rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Guardar datos fiscales
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
