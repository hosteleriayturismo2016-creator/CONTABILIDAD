import { useState } from 'react';
import { Check, Copy, Download, Smartphone, Terminal, X } from 'lucide-react';

interface AndroidAppModalProps {
  open: boolean;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onTriggerInstall: () => Promise<boolean>;
  onClose: () => void;
}

const CAPACITOR_COMMANDS = `npm install
npm install @capacitor/core @capacitor/cli @capacitor/android
npm run build
npx cap add android
npx cap sync android
npx cap open android`;

export function AndroidAppModal({
  open,
  isInstallable,
  isInstalled,
  isIOS,
  onTriggerInstall,
  onClose,
}: AndroidAppModalProps) {
  const [tab, setTab] = useState<'install' | 'apk'>('install');
  const [copied, setCopied] = useState(false);
  const [installing, setInstalling] = useState(false);

  if (!open) return null;

  const handleInstallClick = async () => {
    setInstalling(true);
    try {
      const accepted = await onTriggerInstall();
      if (accepted) {
        onClose();
      }
    } finally {
      setInstalling(false);
    }
  };

  const handleCopyCommands = async () => {
    try {
      await navigator.clipboard.writeText(CAPACITOR_COMMANDS);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors safely
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="android-app-modal-title"
    >
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 text-white">
              <Smartphone className="h-4 w-4" />
            </div>
            <div>
              <h3 id="android-app-modal-title" className="text-base font-semibold text-slate-900">
                ContaPGC para Android
              </h3>
              <p className="text-xs text-slate-500">
                App móvil instalable (pantalla completa, sin conexión y cámara) + paquete APK
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana Android"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-slate-200 bg-slate-50 px-5 py-2.5">
          <div className="inline-flex items-center gap-1 rounded-md bg-slate-200/70 p-0.5">
            <button
              type="button"
              onClick={() => setTab('install')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === 'install'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Instalar en Android ahora
            </button>
            <button
              type="button"
              onClick={() => setTab('apk')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === 'apk'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Generar APK nativo (Android Studio)
            </button>
          </div>
        </div>

        <div className="space-y-4 px-5 py-4 text-xs leading-relaxed text-slate-700">
          {tab === 'install' ? (
            <>
              {isInstalled ? (
                <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-emerald-800">
                  ContaPGC ya se está ejecutando como aplicación instalada en modo independiente.
                </div>
              ) : isInstallable ? (
                <div className="space-y-3 rounded-md border border-blue-200 bg-blue-50/60 p-4">
                  <p className="font-medium text-slate-900">
                    Tu dispositivo es compatible con instalación directa en un toque.
                  </p>
                  <p className="text-slate-600">
                    Se instalará con el icono adaptativo de ContaPGC, navegación inferior Android, cámara para fotografiar recibos y funcionamiento sin conexión.
                  </p>
                  <button
                    type="button"
                    disabled={installing}
                    onClick={() => void handleInstallClick()}
                    className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{installing ? 'Instalando...' : 'Instalar app ahora'}</span>
                  </button>
                </div>
              ) : isIOS ? (
                <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-4">
                  <p className="font-semibold text-slate-900">Instalar en iPhone / iPad (Safari)</p>
                  <ol className="list-decimal space-y-1 pl-4 text-slate-600">
                    <li>
                      Pulsa el botón <strong>Compartir</strong> en la barra inferior de Safari.
                    </li>
                    <li>
                      Desplázate y selecciona <strong>Añadir a pantalla de inicio</strong>.
                    </li>
                    <li>
                      Pulsa <strong>Añadir</strong> para abrir ContaPGC a pantalla completa.
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-4">
                  <p className="font-semibold text-slate-900">
                    Cómo instalar en tu teléfono Android (Google Chrome)
                  </p>
                  <ol className="list-decimal space-y-1.5 pl-4 text-slate-600">
                    <li>
                      Abre la URL compartida de <strong>ContaPGC ERP</strong> en{' '}
                      <strong>Google Chrome</strong> en tu Android.
                    </li>
                    <li>
                      Toca el menú <strong>⋮</strong> (arriba a la derecha) y pulsa{' '}
                      <strong>Instalar aplicación</strong> o{' '}
                      <strong>Añadir a la pantalla de inicio</strong>.
                    </li>
                    <li>
                      Abre el icono <strong>ContaPGC</strong> desde tu escritorio Android: funcionará a pantalla completa, con menú inferior táctil, acceso a cámara para facturas y modo sin conexión.
                    </li>
                  </ol>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 border-t border-slate-200 pt-3 text-[11px] text-slate-600">
                <div>
                  <p className="font-semibold text-slate-900">Pantalla completa</p>
                  <p className="mt-0.5">Modo standalone sin barras del navegador</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">Cámara recibos</p>
                  <p className="mt-0.5">Captura directa desde Subir Factura (IA)</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">Modo offline</p>
                  <p className="mt-0.5">Libros y asientos locales sin internet</p>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="rounded-md border border-blue-200 bg-blue-50/60 p-3.5 text-slate-700">
                <p className="font-semibold text-slate-900">
                  Sin instalar Android Studio (en la nube)
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-slate-700">
                  <li>
                    <strong>GitHub Actions (automático):</strong> al exportar el proyecto a GitHub, ejecuta el flujo{' '}
                    <code className="font-mono text-slate-900">Build Android APK</code> ya incluido para descargar el archivo{' '}
                    <code className="font-mono text-slate-900">app-debug.apk</code> compilado.
                  </li>
                  <li>
                    <strong>PWABuilder:</strong> pega la URL publicada de esta app en{' '}
                    <a
                      href="https://www.pwabuilder.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-blue-700 underline"
                    >
                      pwabuilder.com
                    </a>{' '}
                    y descarga directamente el paquete Android (APK / AAB).
                  </li>
                </ul>
              </div>

              <p className="text-slate-600">
                O compílalo en local con <code className="font-mono text-slate-900">capacitor.config.ts</code> y Android Studio:
              </p>

              <div className="overflow-hidden rounded-md border border-slate-800 bg-slate-950 text-slate-100">
                <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
                    <Terminal className="h-3.5 w-3.5" />
                    Capacitor Android CLI
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyCommands()}
                    className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-200 hover:bg-slate-800"
                  >
                    {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    <span>{copied ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
                <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-relaxed">
                  {CAPACITOR_COMMANDS}
                </pre>
              </div>
            </div>
          )}
        </div>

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
