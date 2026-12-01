import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { AndroidAppModal } from './components/AndroidAppModal';
import {
  CloudFilePickerModal,
  type SelectedCloudFile,
} from './components/CloudFilePickerModal';
import { ConfirmModal } from './components/ConfirmModal';
import { CuentasAnualesView } from './components/CuentasAnualesView';
import { DashboardView } from './components/DashboardView';
import { LibroDiarioView } from './components/LibroDiarioView';
import { LibroMayorView } from './components/LibroMayorView';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Modelo303View } from './components/Modelo303View';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlanContableView } from './components/PlanContableView';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import {
  SubirFacturaView,
  type ConfirmInvoiceCloudOptions,
} from './components/SubirFacturaView';
import { SumasSaldosView } from './components/SumasSaldosView';
import { TopBar } from './components/TopBar';
import { createDemoSeedData } from './data/pgcAccounts';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  buildReversalEntry,
  formatCurrency,
  fromCents,
  getNextEntryNumber,
  toCents,
} from './lib/accounting';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './lib/googleAuth';
import {
  sortInvoiceRecordsOrdered,
  syncInvoicesToSheet,
  uploadReceiptToDrive,
} from './lib/googleCloudSync';
import { createDefaultState, loadState, normalizeState, saveState } from './lib/storage';
import type {
  AppState,
  CompanySettings,
  DraftEntry,
  ExtractedInvoiceData,
  InvoiceRecord,
  JournalEntry,
  NavRoute,
  PgcAccount,
} from './types/accounting';

type PendingCloudWrite =
  | {
      kind: 'single';
      record: InvoiceRecord;
      rawFile: File | null;
      archiveReceiptFile: boolean;
    }
  | {
      kind: 'all';
      records: InvoiceRecord[];
    };

const VALID_ROUTES: ReadonlySet<NavRoute> = new Set([
  'dashboard',
  'plan-contable',
  'subir-factura',
  'libro-diario',
  'libro-mayor',
  'sumas-saldos',
  'cuentas-anuales',
  'modelo-303',
]);

function getInitialRoute(): NavRoute {
  try {
    const tab = new URLSearchParams(window.location.search).get('tab') as NavRoute | null;
    if (tab && VALID_ROUTES.has(tab)) return tab;
  } catch {
    // Ignore URL parse issues safely
  }
  return 'dashboard';
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [route, setRoute] = useState<NavRoute>(() => getInitialRoute());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [androidModalOpen, setAndroidModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const pwa = usePWAInstall();

  // Google Workspace client-side auth state (token stays strictly in memory in googleAuth.ts)
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [hasGoogleToken, setHasGoogleToken] = useState(false);
  const [isLoggingInGoogle, setIsLoggingInGoogle] = useState(false);
  const [cloudAuthError, setCloudAuthError] = useState('');
  const [cloudPickerOpen, setCloudPickerOpen] = useState(false);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [pendingCloudWrite, setPendingCloudWrite] = useState<PendingCloudWrite | null>(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user) => {
        setGoogleUser(user);
        setHasGoogleToken(true);
      },
      (user) => {
        setGoogleUser(user);
        setHasGoogleToken(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const showToast = (message: string) => {
    setToast(message);
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleGoogleSignIn = async () => {
    setIsLoggingInGoogle(true);
    setCloudAuthError('');
    try {
      const result = await googleSignIn();
      setGoogleUser(result.user);
      setHasGoogleToken(true);
      showToast(`Conectado con Google (${result.user.email || result.user.displayName || 'cuenta activa'})`);
      if (!state.cloudSync) {
        setCloudPickerOpen(true);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo completar el inicio de sesión con Google.';
      setCloudAuthError(msg);
    } finally {
      setIsLoggingInGoogle(false);
    }
  };

  const handleGoogleSignOut = async () => {
    try {
      await logout();
    } finally {
      setGoogleUser(null);
      setHasGoogleToken(false);
      setCloudPickerOpen(false);
      setPendingCloudWrite(null);
      showToast('Sesión de Google cerrada');
    }
  };

  const handleAuthExpired = () => {
    clearAccessToken();
    setHasGoogleToken(false);
    setCloudPickerOpen(false);
    setPendingCloudWrite(null);
    setCloudAuthError('Tu sesión de Google ha caducado. Vuelve a iniciar sesión para continuar.');
  };

  const handleSelectCloudFile = (selected: SelectedCloudFile) => {
    setState((prev) => ({
      ...prev,
      cloudSync: {
        fileId: selected.fileId,
        fileName: selected.fileName,
        fileUrl: selected.fileUrl,
        sheetName: selected.sheetName,
        lastSyncedAt: prev.cloudSync?.fileId === selected.fileId ? prev.cloudSync.lastSyncedAt : null,
        syncedInvoiceIds:
          prev.cloudSync?.fileId === selected.fileId ? prev.cloudSync.syncedInvoiceIds : [],
      },
    }));
    showToast(`Archivo vinculado: ${selected.fileName} (${selected.sheetName})`);
  };

  const handleUnlinkCloudFile = () => {
    setState((prev) => ({
      ...prev,
      cloudSync: null,
    }));
    showToast('Archivo de la nube desvinculado (tus datos en Google Drive no se han borrado)');
  };

  const handleRequestSyncAllInvoices = () => {
    if (!state.cloudSync) {
      setCloudPickerOpen(true);
      return;
    }
    if (!getAccessToken()) {
      handleAuthExpired();
      return;
    }
    if (state.facturas.length === 0) {
      showToast('No hay facturas registradas todavía para guardar en la nube');
      return;
    }
    setPendingCloudWrite({
      kind: 'all',
      records: sortInvoiceRecordsOrdered(state.facturas),
    });
  };

  const executeConfirmedCloudWrite = async () => {
    if (!pendingCloudWrite || !state.cloudSync) return;
    const token = getAccessToken();
    if (!token) {
      handleAuthExpired();
      return;
    }

    setIsSyncingCloud(true);
    setCloudAuthError('');
    try {
      let recordsToSync: InvoiceRecord[] = [];
      let uploadedFileUrl: string | undefined;

      if (pendingCloudWrite.kind === 'single') {
        let targetRecord = pendingCloudWrite.record;
        if (pendingCloudWrite.archiveReceiptFile && pendingCloudWrite.rawFile) {
          const safeNum = targetRecord.numero_factura.replace(/[^a-zA-Z0-9._-]/g, '_');
          const orderedFileName = `${targetRecord.fecha_expedicion}_${targetRecord.tipo_factura}_${safeNum}_${pendingCloudWrite.rawFile.name}`;
          const uploaded = await uploadReceiptToDrive(
            token,
            pendingCloudWrite.rawFile,
            orderedFileName
          );
          uploadedFileUrl = uploaded.webViewLink;
          targetRecord = { ...targetRecord, driveFileUrl: uploadedFileUrl };
        }
        recordsToSync = [targetRecord];
      } else {
        recordsToSync = pendingCloudWrite.records;
      }

      const result = await syncInvoicesToSheet(
        token,
        {
          fileId: state.cloudSync.fileId,
          sheetName: state.cloudSync.sheetName,
        },
        recordsToSync
      );

      const syncedIdsSet = new Set(state.cloudSync.syncedInvoiceIds);
      const justSyncedIds = new Set(recordsToSync.map((r) => r.id));
      for (const id of justSyncedIds) {
        syncedIdsSet.add(id);
      }

      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        facturas: prev.facturas.map((fac) => {
          if (!justSyncedIds.has(fac.id)) return fac;
          return {
            ...fac,
            cloudSynced: true,
            driveFileUrl:
              pendingCloudWrite.kind === 'single' &&
              fac.id === pendingCloudWrite.record.id &&
              uploadedFileUrl
                ? uploadedFileUrl
                : fac.driveFileUrl,
          };
        }),
        cloudSync: prev.cloudSync
          ? {
              ...prev.cloudSync,
              sheetName: result.resolvedSheetName,
              lastSyncedAt: nowIso,
              syncedInvoiceIds: Array.from(syncedIdsSet),
            }
          : null,
      }));

      setPendingCloudWrite(null);
      showToast(
        pendingCloudWrite.kind === 'single'
          ? `Factura ${pendingCloudWrite.record.numero_factura} guardada ordenadamente en «${state.cloudSync.fileName}»`
          : `${recordsToSync.length} factura(s) guardadas y ordenadas en «${state.cloudSync.fileName}»`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo completar el guardado en Google Sheets.';
      setCloudAuthError(msg);
      if (msg.toLowerCase().includes('caducado')) {
        handleAuthExpired();
      } else {
        setPendingCloudWrite(null);
        showToast(msg);
      }
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const handleSaveCompany = (empresa: CompanySettings) => {
    setState((prev) => ({ ...prev, empresa }));
    showToast(`Datos fiscales actualizados (${empresa.nif})`);
  };

  const handleAddAccount = (account: PgcAccount) => {
    setState((prev) => ({
      ...prev,
      planContable: [...prev.planContable, account].sort((a, b) =>
        a.codigo.localeCompare(b.codigo)
      ),
    }));
    showToast(`Subcuenta ${account.codigo} añadida al Plan Contable`);
  };

  const handleDeleteAccount = (codigo: string) => {
    setState((prev) => ({
      ...prev,
      planContable: prev.planContable.filter((acc) => acc.codigo !== codigo),
    }));
    showToast(`Subcuenta ${codigo} eliminada`);
  };

  const handleCreateEntry = (draft: DraftEntry) => {
    let createdNum = 1;
    setState((prev) => {
      const numero = getNextEntryNumber(prev.asientos);
      createdNum = numero;
      const entry: JournalEntry = {
        id: Date.now(),
        numero,
        fecha: draft.fecha,
        concepto: draft.concepto.trim(),
        estado: 'validado',
        anuladoPor: null,
        anulaA: null,
        facturaId: null,
        creadoEn: new Date().toISOString(),
        apuntes: draft.apuntes.map((ap) => ({
          cuenta: ap.cuenta,
          conceptoLinea: ap.conceptoLinea.trim(),
          debe: fromCents(toCents(ap.debe)),
          haber: fromCents(toCents(ap.haber)),
        })),
      };
      return { ...prev, asientos: [...prev.asientos, entry] };
    });
    showToast(`Asiento #${createdNum} validado y registrado en el Libro Diario`);
  };

  const handleReverseEntry = (originalId: number) => {
    let reversalNum = 0;
    setState((prev) => {
      const target = prev.asientos.find((a) => a.id === originalId);
      if (!target || target.anuladoPor || target.anulaA) return prev;
      const nextNum = getNextEntryNumber(prev.asientos);
      reversalNum = nextNum;
      const reversal = buildReversalEntry(
        target,
        nextNum,
        new Date().toISOString().slice(0, 10)
      );
      const updatedAsientos = prev.asientos.map((a) =>
        a.id === originalId ? { ...a, anuladoPor: nextNum } : a
      );
      return {
        ...prev,
        asientos: [...updatedAsientos, reversal],
      };
    });
    if (reversalNum > 0) {
      showToast(`Contraasiento #${reversalNum} generado correctamente`);
    }
  };

  const handleConfirmInvoice = (
    invoice: ExtractedInvoiceData,
    draft: DraftEntry,
    fileName: string,
    cloudOptions: ConfirmInvoiceCloudOptions
  ) => {
    const numero = getNextEntryNumber(state.asientos);
    const now = Date.now();
    const entryId = now;
    const invoiceId = now + 1;

    const entry: JournalEntry = {
      id: entryId,
      numero,
      fecha: draft.fecha,
      concepto: draft.concepto.trim(),
      estado: 'validado',
      anuladoPor: null,
      anulaA: null,
      facturaId: invoiceId,
      creadoEn: new Date().toISOString(),
      apuntes: draft.apuntes.map((ap) => ({
        cuenta: ap.cuenta,
        conceptoLinea: ap.conceptoLinea.trim(),
        debe: fromCents(toCents(ap.debe)),
        haber: fromCents(toCents(ap.haber)),
      })),
    };

    const record: InvoiceRecord = {
      ...invoice,
      id: invoiceId,
      archivoNombre: fileName,
      asientoNumero: numero,
      asientoId: entryId,
      creadoEn: new Date().toISOString(),
      cloudSynced: false,
    };

    setState((prev) => ({
      ...prev,
      asientos: [...prev.asientos, entry],
      facturas: [record, ...prev.facturas],
    }));

    showToast(
      `Factura ${invoice.numero_factura} registrada y contabilizada en Asiento #${numero}`
    );

    if (cloudOptions.saveToCloud && state.cloudSync && getAccessToken()) {
      // Explicit user confirmation modal before writing to Google Sheets / Drive
      setPendingCloudWrite({
        kind: 'single',
        record,
        rawFile: cloudOptions.rawFile,
        archiveReceiptFile: cloudOptions.archiveReceiptFile,
      });
    }
  };

  const handleLoadDemo = () => {
    const seed = createDemoSeedData();
    setState((prev) => ({
      ...prev,
      asientos: seed.asientos,
      facturas: seed.facturas,
    }));
    showToast('Movimientos y facturas de ejemplo cargados');
  };

  const handleClearEntries = () => {
    setState((prev) => ({ ...prev, asientos: [], facturas: [] }));
    setClearModalOpen(false);
    showToast('Libro Diario y Libro de Facturas vaciados');
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `contapgc-backup-${state.empresa.ejercicio}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Copia de seguridad JSON exportada');
  };

  const handleImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}')) as Partial<AppState>;
        const normalized = normalizeState(parsed);
        setState(normalized);
        showToast('Copia de seguridad restaurada correctamente');
      } catch {
        showToast('El archivo JSON no tiene un formato válido de ContaPGC');
      }
    };
    reader.readAsText(file);
  };

  const handleResetDatabase = () => {
    const fresh = createDefaultState(true);
    setState(fresh);
    setResetModalOpen(false);
    showToast('Base de datos local restablecida al PGC inicial');
  };

  const cloudWriteDialogProps = (() => {
    if (!pendingCloudWrite || !state.cloudSync) return null;
    if (pendingCloudWrite.kind === 'single') {
      const rec = pendingCloudWrite.record;
      const details = [
        `${rec.fecha_expedicion} · ${rec.tipo_factura} · ${rec.numero_factura} · ${rec.nombre_fiscal} (${formatCurrency(rec.total_factura)})`,
      ];
      if (pendingCloudWrite.archiveReceiptFile && pendingCloudWrite.rawFile) {
        details.push(`Subir archivo original a Google Drive: ${pendingCloudWrite.rawFile.name}`);
      }
      return {
        title: 'Confirmar guardado en Google Sheets',
        description: `Se actualizará la pestaña «${state.cloudSync.sheetName || 'principal'}» del archivo «${state.cloudSync.fileName}» para añadir y ordenar cronológicamente esta factura.`,
        details,
        confirmLabel: 'Confirmar y guardar en la nube',
      };
    }

    const details = pendingCloudWrite.records
      .slice(0, 12)
      .map(
        (rec) =>
          `${rec.fecha_expedicion} · ${rec.tipo_factura} · ${rec.numero_factura} · ${rec.nombre_fiscal} (${formatCurrency(rec.total_factura)})`
      );
    if (pendingCloudWrite.records.length > 12) {
      details.push(`... y ${pendingCloudWrite.records.length - 12} factura(s) adicional(es)`);
    }

    return {
      title: 'Confirmar sincronización en Google Sheets',
      description: `Se actualizará la pestaña «${state.cloudSync.sheetName || 'principal'}» del archivo «${state.cloudSync.fileName}» para guardar y ordenar cronológicamente ${pendingCloudWrite.records.length} factura(s) y recibo(s) sin duplicados.`,
      details,
      confirmLabel: `Guardar ${pendingCloudWrite.records.length} factura(s)`,
    };
  })();

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        currentRoute={route}
        mobileOpen={mobileMenuOpen}
        accountsCount={state.planContable.length}
        entriesCount={state.asientos.length}
        onNavigate={setRoute}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onOpenAndroidApp={() => setAndroidModalOpen(true)}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onRequestReset={() => setResetModalOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          currentRoute={route}
          empresa={state.empresa}
          showAndroidButton={!pwa.isInstalled}
          isDirectInstallable={pwa.isInstallable}
          onOpenAndroidApp={() => setAndroidModalOpen(true)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onPrimaryAction={() =>
            setRoute(route === 'libro-diario' ? 'subir-factura' : 'libro-diario')
          }
        />

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 pb-24 sm:p-6 lg:pb-6">
          {route === 'dashboard' && (
            <DashboardView
              state={state}
              googleUser={googleUser}
              hasGoogleToken={hasGoogleToken}
              isLoggingInGoogle={isLoggingInGoogle}
              isSyncingCloud={isSyncingCloud}
              cloudAuthError={cloudAuthError}
              onGoogleSignIn={() => void handleGoogleSignIn()}
              onGoogleSignOut={() => void handleGoogleSignOut()}
              onOpenCloudFilePicker={() => setCloudPickerOpen(true)}
              onRequestSyncAllInvoices={handleRequestSyncAllInvoices}
              onUnlinkCloudFile={handleUnlinkCloudFile}
              onNavigate={setRoute}
              onLoadDemo={handleLoadDemo}
              onClearEntries={() => setClearModalOpen(true)}
            />
          )}

          {route === 'plan-contable' && (
            <PlanContableView
              accounts={state.planContable}
              asientos={state.asientos}
              onAddAccount={handleAddAccount}
              onDeleteAccount={handleDeleteAccount}
            />
          )}

          {route === 'subir-factura' && (
            <SubirFacturaView
              empresa={state.empresa}
              accounts={state.planContable}
              facturas={state.facturas}
              cloudSync={state.cloudSync ?? null}
              hasGoogleToken={hasGoogleToken}
              onConfirmInvoice={handleConfirmInvoice}
              onOpenCloudSetup={() => setRoute('dashboard')}
              onRequestSyncAllInvoices={handleRequestSyncAllInvoices}
              onOpenSettings={() => setSettingsOpen(true)}
              onNavigateDiario={() => setRoute('libro-diario')}
            />
          )}

          {route === 'libro-diario' && (
            <LibroDiarioView
              accounts={state.planContable}
              asientos={state.asientos}
              onCreateEntry={handleCreateEntry}
              onReverseEntry={handleReverseEntry}
            />
          )}

          {route === 'libro-mayor' && <LibroMayorView state={state} />}

          {route === 'sumas-saldos' && <SumasSaldosView state={state} />}

          {route === 'cuentas-anuales' && <CuentasAnualesView state={state} />}

          {route === 'modelo-303' && <Modelo303View state={state} />}
        </main>
      </div>

      <SettingsModal
        open={settingsOpen}
        empresa={state.empresa}
        onSave={handleSaveCompany}
        onClose={() => setSettingsOpen(false)}
      />

      <CloudFilePickerModal
        open={cloudPickerOpen}
        accessToken={getAccessToken()}
        defaultNewTitle={`ContaPGC — Facturas y Recibos ${state.empresa.ejercicio}`}
        currentFileId={state.cloudSync?.fileId ?? null}
        onSelect={handleSelectCloudFile}
        onAuthExpired={handleAuthExpired}
        onClose={() => setCloudPickerOpen(false)}
      />

      <ConfirmModal
        open={Boolean(cloudWriteDialogProps)}
        title={cloudWriteDialogProps?.title || ''}
        description={cloudWriteDialogProps?.description || ''}
        details={cloudWriteDialogProps?.details}
        confirmLabel={cloudWriteDialogProps?.confirmLabel || 'Confirmar'}
        loading={isSyncingCloud}
        onCancel={() => {
          if (!isSyncingCloud) setPendingCloudWrite(null);
        }}
        onConfirm={() => void executeConfirmedCloudWrite()}
      />

      <ConfirmModal
        open={resetModalOpen}
        title="Restablecer contabilidad inicial"
        description="Se restaurará el Cuadro de Cuentas base del PGC español, los datos fiscales predeterminados y los asientos de ejemplo. Los cambios locales no exportados se perderán."
        confirmLabel="Restablecer ahora"
        danger
        onCancel={() => setResetModalOpen(false)}
        onConfirm={handleResetDatabase}
      />

      <ConfirmModal
        open={clearModalOpen}
        title="Vaciar Libro Diario y Libro de Facturas"
        description="Se eliminarán todos los asientos y facturas registrados en este ejercicio para comenzar en blanco. Tu Plan Contable personalizado se mantendrá intacto."
        confirmLabel="Vaciar registros"
        danger
        onCancel={() => setClearModalOpen(false)}
        onConfirm={handleClearEntries}
      />

      <MobileBottomNav
        currentRoute={route}
        onNavigate={setRoute}
        onOpenMenu={() => setMobileMenuOpen(true)}
      />

      <OfflineIndicator />

      <AndroidAppModal
        open={androidModalOpen}
        isInstallable={pwa.isInstallable}
        isInstalled={pwa.isInstalled}
        isIOS={pwa.isIOS}
        onTriggerInstall={pwa.install}
        onClose={() => setAndroidModalOpen(false)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 right-4 z-50 rounded-md border border-slate-800 bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-lg lg:bottom-5 lg:right-5"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
