import {
  Cloud,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  Loader2,
  LogOut,
  RefreshCw,
  Unlink,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CloudSyncConfig } from '../types/accounting';

interface CloudSyncCardProps {
  user: User | null;
  hasActiveToken: boolean;
  isLoggingIn: boolean;
  isSyncing: boolean;
  authError: string;
  cloudSync: CloudSyncConfig | null;
  totalInvoicesCount: number;
  pendingInvoicesCount: number;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenFilePicker: () => void;
  onRequestSyncAll: () => void;
  onUnlinkFile: () => void;
}

export function CloudSyncCard({
  user,
  hasActiveToken,
  isLoggingIn,
  isSyncing,
  authError,
  cloudSync,
  totalInvoicesCount,
  pendingInvoicesCount,
  onSignIn,
  onSignOut,
  onOpenFilePicker,
  onRequestSyncAll,
  onUnlinkFile,
}: CloudSyncCardProps) {
  const formatSyncDate = (iso: string | null) => {
    if (!iso) return 'Pendiente de primera sincronización';
    try {
      return `Último guardado: ${new Date(iso).toLocaleString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })}`;
    } catch {
      return '';
    }
  };

  return (
    <section
      aria-label="Vinculación de facturas y recibos en la nube"
      className="rounded-lg border border-slate-200 bg-white p-5"
    >
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        {/* Left info block */}
        <div className="flex min-w-0 items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-blue-700">
            {cloudSync ? (
              <FileSpreadsheet className="h-5 w-5 text-emerald-700" />
            ) : (
              <Cloud className="h-5 w-5 text-blue-700" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Vinculación en la nube · Facturas y recibos
              </h3>
              {hasActiveToken && user && (
                <span className="text-xs text-slate-500">
                  · Conectado como <strong className="font-medium text-slate-700">{user.email}</strong>
                </span>
              )}
            </div>

            {!hasActiveToken ? (
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {cloudSync ? (
                  <>
                    Archivo vinculado: <strong className="text-slate-900">{cloudSync.fileName}</strong>
                    {cloudSync.sheetName ? ` (${cloudSync.sheetName})` : ''}. Inicia sesión con Google para guardar ordenadamente las nuevas facturas y recibos.
                  </>
                ) : (
                  'Conecta tu cuenta de Google y selecciona un archivo de Google Sheets en tu Drive para guardar de forma cronológica y ordenada cada factura o recibo añadido.'
                )}
              </p>
            ) : cloudSync ? (
              <div className="mt-1 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-700">
                  <span>Archivo destino:</span>
                  <a
                    href={cloudSync.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                  >
                    <span>{cloudSync.fileName}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  {cloudSync.sheetName && (
                    <span className="text-slate-500">· Pestaña «{cloudSync.sheetName}»</span>
                  )}
                </div>
                <p className="font-mono text-[11px] tabular-nums text-slate-500">
                  {formatSyncDate(cloudSync.lastSyncedAt)} · {totalInvoicesCount} factura(s) en el ejercicio
                  {pendingInvoicesCount > 0 ? ` (${pendingInvoicesCount} pendiente(s) de sincronizar)` : ' (al día)'}
                </p>
              </div>
            ) : (
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Cuenta conectada. Selecciona una hoja de cálculo existente en tu Google Drive o crea una nueva para almacenar ordenadamente todas las facturas y recibos.
              </p>
            )}
          </div>
        </div>

        {/* Right actions block */}
        <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
          {!hasActiveToken ? (
            <button
              type="button"
              disabled={isLoggingIn}
              onClick={onSignIn}
              className="gsi-material-button inline-flex items-center gap-2.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              {isLoggingIn ? (
                <Loader2 className="h-4 w-4 animate-spin text-slate-600" />
              ) : (
                <span className="h-4 w-4 shrink-0" aria-hidden="true">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    className="block h-4 w-4"
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </span>
              )}
              <span>{isLoggingIn ? 'Conectando...' : 'Iniciar sesión con Google'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onOpenFilePicker}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
                  cloudSync
                    ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    : 'bg-blue-700 text-white hover:bg-blue-800'
                }`}
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span>{cloudSync ? 'Cambiar archivo' : 'Seleccionar archivo en la nube'}</span>
              </button>

              {cloudSync && (
                <>
                  <button
                    type="button"
                    disabled={isSyncing || totalInvoicesCount === 0}
                    onClick={onRequestSyncAll}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    {isSyncing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    <span>Guardar facturas en la nube</span>
                  </button>

                  <button
                    type="button"
                    onClick={onUnlinkFile}
                    aria-label="Desvincular archivo en la nube"
                    title="Desvincular archivo"
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  >
                    <Unlink className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Desvincular</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={onSignOut}
                aria-label="Cerrar sesión de Google"
                title="Cerrar sesión de Google"
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Salir</span>
              </button>
            </>
          )}
        </div>
      </div>

      {authError && (
        <div
          role="alert"
          className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {authError}
        </div>
      )}
    </section>
  );
}
