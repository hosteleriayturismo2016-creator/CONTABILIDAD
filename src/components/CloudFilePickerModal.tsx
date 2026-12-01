import { useEffect, useState } from 'react';
import {
  Check,
  FileSpreadsheet,
  FolderOpen,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  createInvoicesSpreadsheet,
  fetchSpreadsheetMeta,
  listUserSpreadsheets,
  openGooglePickerForSpreadsheet,
  type DriveSpreadsheetItem,
  type SpreadsheetMetadata,
} from '../lib/googleCloudSync';

export interface SelectedCloudFile {
  fileId: string;
  fileName: string;
  fileUrl: string;
  sheetName: string;
}

interface CloudFilePickerModalProps {
  open: boolean;
  accessToken: string | null;
  defaultNewTitle: string;
  currentFileId?: string | null;
  onSelect: (file: SelectedCloudFile) => void;
  onAuthExpired: () => void;
  onClose: () => void;
}

export function CloudFilePickerModal({
  open,
  accessToken,
  defaultNewTitle,
  currentFileId,
  onSelect,
  onAuthExpired,
  onClose,
}: CloudFilePickerModalProps) {
  const [mode, setMode] = useState<'existing' | 'create'>('existing');
  const [search, setSearch] = useState('');
  const [files, setFiles] = useState<DriveSpreadsheetItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [error, setError] = useState('');

  // Tab selection step after user picks a file
  const [selectedMeta, setSelectedMeta] = useState<SpreadsheetMetadata | null>(null);
  const [selectedSheetName, setSelectedSheetName] = useState('');
  const [loadingMeta, setLoadingMeta] = useState(false);

  // Create new file state
  const [newFileName, setNewFileName] = useState(defaultNewTitle);
  const [confirmingCreate, setConfirmingCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [pickerOpening, setPickerOpening] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSelectedMeta(null);
    setConfirmingCreate(false);
    setNewFileName(defaultNewTitle);
  }, [open, defaultNewTitle]);

  const loadFiles = async (queryText = '') => {
    if (!accessToken) {
      onAuthExpired();
      return;
    }
    setLoadingFiles(true);
    setError('');
    try {
      const items = await listUserSpreadsheets(accessToken, queryText);
      setFiles(items);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudieron cargar tus archivos.';
      setError(msg);
      if (msg.toLowerCase().includes('caducado')) {
        onAuthExpired();
      }
    } finally {
      setLoadingFiles(false);
    }
  };

  useEffect(() => {
    if (open && accessToken && mode === 'existing') {
      void loadFiles('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, accessToken, mode]);

  if (!open) return null;

  const inspectFileTabs = async (spreadsheetId: string) => {
    if (!accessToken) {
      onAuthExpired();
      return;
    }
    setLoadingMeta(true);
    setError('');
    try {
      const meta = await fetchSpreadsheetMeta(accessToken, spreadsheetId);
      setSelectedMeta(meta);
      setSelectedSheetName(meta.sheets[0]?.title || '');
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo acceder a las pestañas del archivo.';
      setError(msg);
      if (msg.toLowerCase().includes('caducado')) {
        onAuthExpired();
      }
    } finally {
      setLoadingMeta(false);
    }
  };

  const handleOpenNativePicker = async () => {
    if (!accessToken) {
      onAuthExpired();
      return;
    }
    setPickerOpening(true);
    setError('');
    try {
      const picked = await openGooglePickerForSpreadsheet(accessToken);
      if (picked) {
        await inspectFileTabs(picked.id);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? `${err.message} Puedes seleccionar el archivo directamente desde la lista inferior.`
          : 'No se pudo abrir el selector nativo. Elige tu archivo en la lista inferior.'
      );
    } finally {
      setPickerOpening(false);
    }
  };

  const handleConfirmExisting = () => {
    if (!selectedMeta || !selectedSheetName) return;
    onSelect({
      fileId: selectedMeta.spreadsheetId,
      fileName: selectedMeta.title,
      fileUrl: selectedMeta.spreadsheetUrl,
      sheetName: selectedSheetName,
    });
    onClose();
  };

  const handleCreateSpreadsheet = async () => {
    if (!accessToken) {
      onAuthExpired();
      return;
    }
    setCreating(true);
    setError('');
    try {
      const created = await createInvoicesSpreadsheet(accessToken, newFileName);
      onSelect(created);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al crear la hoja en Google Drive.';
      setError(msg);
      if (msg.toLowerCase().includes('caducado')) {
        onAuthExpired();
      }
    } finally {
      setCreating(false);
      setConfirmingCreate(false);
    }
  };

  const formatModified = (iso?: string) => {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleDateString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-picker-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-lg border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h3 id="cloud-picker-title" className="text-base font-semibold text-slate-900">
              Seleccionar archivo de destino en Google Drive
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Elige una hoja de cálculo existente o crea una nueva para archivar ordenadamente tus facturas y recibos.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selector de archivo"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5">
          <div className="flex items-center gap-1 rounded-md bg-slate-200/70 p-0.5">
            <button
              type="button"
              onClick={() => {
                setMode('existing');
                setConfirmingCreate(false);
              }}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === 'existing'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Elegir archivo existente
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('create');
                setSelectedMeta(null);
              }}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === 'create'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Crear nuevo archivo
            </button>
          </div>

          {mode === 'existing' && (
            <button
              type="button"
              disabled={pickerOpening}
              onClick={() => void handleOpenNativePicker()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {pickerOpening ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FolderOpen className="h-3.5 w-3.5 text-slate-500" />
              )}
              <span>Abrir Google Drive Picker</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              {error}
            </div>
          )}

          {mode === 'existing' ? (
            <div className="space-y-4">
              {/* Search bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void loadFiles(search);
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar hoja de cálculo por nombre en tu Google Drive..."
                    className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loadingFiles}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
                  <span>Buscar</span>
                </button>
              </form>

              {/* Selected file sheet-tab confirmation panel */}
              {loadingMeta && (
                <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-700" />
                  <span>Leyendo pestañas disponibles del archivo...</span>
                </div>
              )}

              {selectedMeta && !loadingMeta && (
                <div className="space-y-3 rounded-md border border-blue-200 bg-blue-50/50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900">
                        Archivo seleccionado: {selectedMeta.title}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Selecciona la pestaña donde se guardarán ordenadamente las facturas y recibos.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <label htmlFor="sheet-tab-select" className="text-xs font-medium text-slate-700">
                      Pestaña de destino:
                    </label>
                    <select
                      id="sheet-tab-select"
                      value={selectedSheetName}
                      onChange={(e) => setSelectedSheetName(e.target.value)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                    >
                      {selectedMeta.sheets.map((s) => (
                        <option key={s.sheetId} value={s.title}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleConfirmExisting}
                      className="inline-flex items-center justify-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 sm:ml-auto"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Vincular este archivo</span>
                    </button>
                  </div>
                </div>
              )}

              {/* File list */}
              <div className="overflow-hidden rounded-md border border-slate-200">
                {loadingFiles ? (
                  <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-blue-700" />
                    <span>Cargando tus hojas de cálculo de Google Drive...</span>
                  </div>
                ) : files.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-slate-500">
                    <p className="font-medium text-slate-700">
                      No se encontraron hojas de cálculo con ese criterio.
                    </p>
                    <p className="mt-1">
                      Puedes cambiar a la pestaña «Crear nuevo archivo» para generar una hoja estructurada automáticamente.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {files.map((item) => {
                      const isSelected = selectedMeta?.spreadsheetId === item.id;
                      const isCurrent = currentFileId === item.id;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => void inspectFileTabs(item.id)}
                            className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                              isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-700" />
                              <div className="min-w-0">
                                <p className="truncate text-xs font-medium text-slate-900">
                                  {item.name}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {item.modifiedTime
                                    ? `Modificado el ${formatModified(item.modifiedTime)}`
                                    : 'Google Sheets'}
                                  {isCurrent ? ' · Vinculado actualmente' : ''}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 text-xs font-medium text-blue-700">
                              {isSelected ? 'Seleccionado' : 'Elegir'}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="new-sheet-title"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Nombre del nuevo archivo en Google Drive
                </label>
                <input
                  id="new-sheet-title"
                  type="text"
                  value={newFileName}
                  onChange={(e) => {
                    setNewFileName(e.target.value);
                    setConfirmingCreate(false);
                  }}
                  placeholder="Ej.: Registro Facturas y Recibos 2026"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Se creará una hoja de cálculo de Google Sheets con encabezados oficiales (Fecha, Tipo, Nº Factura, Tercero, NIF, Concepto, Base, IVA, IRPF, Total, Subcuenta PGC, Asiento y enlace al recibo).
                </p>
              </div>

              {!confirmingCreate ? (
                <button
                  type="button"
                  disabled={!newFileName.trim()}
                  onClick={() => setConfirmingCreate(true)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Crear y vincular archivo</span>
                </button>
              ) : (
                <div className="space-y-3 rounded-md border border-amber-200 bg-amber-50 p-4">
                  <p className="text-xs font-medium text-slate-900">
                    Confirmar creación en tu Google Drive
                  </p>
                  <p className="text-xs text-slate-700">
                    Se creará un nuevo archivo de Google Sheets llamado{' '}
                    <strong>«{newFileName.trim()}»</strong> en tu unidad de Google Drive con la pestaña «Facturas y Recibos».
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={creating}
                      onClick={() => void handleCreateSpreadsheet()}
                      className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                    >
                      {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>Confirmar creación</span>
                    </button>
                    <button
                      type="button"
                      disabled={creating}
                      onClick={() => setConfirmingCreate(false)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-200 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
