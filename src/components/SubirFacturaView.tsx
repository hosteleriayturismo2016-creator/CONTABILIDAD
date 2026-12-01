import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  Camera,
  CheckCircle2,
  Cloud,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Scale,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { createSampleInvoiceFixture } from '../data/pgcAccounts';
import {
  buildDraftFromInvoice,
  formatCurrency,
  formatDateEs,
  fromCents,
  toCents,
  validateEntry,
} from '../lib/accounting';
import type {
  CloudSyncConfig,
  CompanySettings,
  DraftEntry,
  DraftLine,
  ExtractedInvoiceData,
  InvoiceRecord,
  InvoiceType,
  PgcAccount,
} from '../types/accounting';
import { AccountSearchInput } from './AccountSearchInput';

export interface ConfirmInvoiceCloudOptions {
  saveToCloud: boolean;
  archiveReceiptFile: boolean;
  rawFile: File | null;
}

interface SubirFacturaViewProps {
  empresa: CompanySettings;
  accounts: PgcAccount[];
  facturas: InvoiceRecord[];
  cloudSync: CloudSyncConfig | null;
  hasGoogleToken: boolean;
  onConfirmInvoice: (
    invoice: ExtractedInvoiceData,
    draft: DraftEntry,
    fileName: string,
    cloudOptions: ConfirmInvoiceCloudOptions
  ) => void;
  onOpenCloudSetup: () => void;
  onRequestSyncAllInvoices: () => void;
  onOpenSettings: () => void;
  onNavigateDiario: () => void;
}

interface ReviewSession {
  fileName: string;
  mimeType: string;
  previewUrl: string;
  isObjectUrl: boolean;
  rawFile: File | null;
  invoice: ExtractedInvoiceData;
  draft: DraftEntry;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

export function SubirFacturaView({
  empresa,
  accounts,
  facturas,
  cloudSync,
  hasGoogleToken,
  onConfirmInvoice,
  onOpenCloudSetup,
  onRequestSyncAllInvoices,
  onOpenSettings,
  onNavigateDiario,
}: SubirFacturaViewProps) {
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [session, setSession] = useState<ReviewSession | null>(null);
  const [showDraftErrors, setShowDraftErrors] = useState(false);
  const [bookFilter, setBookFilter] = useState<'TODAS' | InvoiceType>('TODAS');
  const [previewFailed, setPreviewFailed] = useState(false);
  const [saveToCloudChecked, setSaveToCloudChecked] = useState(true);
  const [archiveFileChecked, setArchiveFileChecked] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (session?.isObjectUrl) {
        URL.revokeObjectURL(session.previewUrl);
      }
    };
  }, [session]);

  const draftValidation = useMemo(() => {
    if (!session) return null;
    return validateEntry(session.draft, accounts);
  }, [session, accounts]);

  const filteredFacturas = useMemo(() => {
    return [...facturas]
      .sort((a, b) => b.fecha_expedicion.localeCompare(a.fecha_expedicion))
      .filter((f) => (bookFilter === 'TODAS' ? true : f.tipo_factura === bookFilter));
  }, [facturas, bookFilter]);

  const closeSession = () => {
    if (session?.isObjectUrl) {
      URL.revokeObjectURL(session.previewUrl);
    }
    setSession(null);
    setShowDraftErrors(false);
    setPreviewFailed(false);
  };

  const processFile = async (file: File) => {
    const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowed.includes(file.type)) {
      setErrorMsg('Formato no admitido. Sube únicamente facturas en PDF, JPG o PNG.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('El archivo supera el límite de 10 MB.');
      return;
    }

    setErrorMsg('');
    setLoading(true);
    setPreviewFailed(false);

    try {
      const base64 = await fileToBase64(file);
      const response = await fetch('/api/analyze-invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileBase64: base64,
          mimeType: file.type,
          companyNif: empresa.nif,
          companyName: empresa.nombre,
          accounts: accounts.map((a) => ({ codigo: a.codigo, nombre: a.nombre })),
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || 'Error del servidor al analizar la factura con Gemini.');
      }

      const raw = payload.data as Partial<ExtractedInvoiceData>;
      const extracted: ExtractedInvoiceData = {
        tipo_factura: raw.tipo_factura === 'EMITIDA' ? 'EMITIDA' : 'RECIBIDA',
        numero_factura: String(raw.numero_factura || 'S/N'),
        fecha_expedicion:
          raw.fecha_expedicion && /^\d{4}-\d{2}-\d{2}$/.test(raw.fecha_expedicion)
            ? raw.fecha_expedicion
            : new Date().toISOString().slice(0, 10),
        nombre_fiscal: String(raw.nombre_fiscal || 'Tercero sin especificar'),
        nif: String(raw.nif || ''),
        concepto_resumen: String(raw.concepto_resumen || 'Servicios facturados'),
        base_imponible: Number(raw.base_imponible || 0),
        tipo_iva: Number(raw.tipo_iva ?? 21),
        cuota_iva: Number(raw.cuota_iva || 0),
        tipo_irpf: Number(raw.tipo_irpf || 0),
        cuota_irpf: Math.abs(Number(raw.cuota_irpf || 0)),
        total_factura: Number(raw.total_factura || 0),
        cuenta_pgc_sugerida: String(raw.cuenta_pgc_sugerida || ''),
      };

      const objectUrl = URL.createObjectURL(file);
      const draft = buildDraftFromInvoice(extracted, accounts);

      if (session?.isObjectUrl) {
        URL.revokeObjectURL(session.previewUrl);
      }

      setSession({
        fileName: file.name,
        mimeType: file.type,
        previewUrl: objectUrl,
        isObjectUrl: true,
        rawFile: file,
        invoice: extracted,
        draft,
      });
      setShowDraftErrors(false);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo completar el análisis de la factura con Gemini.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSample = () => {
    setErrorMsg('');
    setPreviewFailed(false);
    const sample = createSampleInvoiceFixture(empresa.nif, empresa.nombre);
    const draft = buildDraftFromInvoice(sample.extracted, accounts);
    if (session?.isObjectUrl) {
      URL.revokeObjectURL(session.previewUrl);
    }
    setSession({
      fileName: sample.fileName,
      mimeType: 'image/svg+xml',
      previewUrl: sample.previewDataUrl,
      isObjectUrl: false,
      rawFile: null,
      invoice: sample.extracted,
      draft,
    });
    setShowDraftErrors(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const updateInvoiceField = <K extends keyof ExtractedInvoiceData>(
    key: K,
    value: ExtractedInvoiceData[K]
  ) => {
    setSession((prev) => {
      if (!prev) return prev;
      const nextInv = { ...prev.invoice, [key]: value };
      return { ...prev, invoice: nextInv };
    });
  };

  const regenerateDraftFromInvoice = () => {
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        draft: buildDraftFromInvoice(prev.invoice, accounts),
      };
    });
    setShowDraftErrors(false);
  };

  const updateDraftLine = (idx: number, patch: Partial<DraftLine>) => {
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        draft: {
          ...prev.draft,
          apuntes: prev.draft.apuntes.map((line, i) => {
            if (i !== idx) return line;
            const next = { ...line, ...patch };
            if (patch.debe !== undefined && toCents(patch.debe) > 0) next.haber = '';
            else if (patch.haber !== undefined && toCents(patch.haber) > 0) next.debe = '';
            return next;
          }),
        },
      };
    });
  };

  const addDraftLine = () => {
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        draft: {
          ...prev.draft,
          apuntes: [
            ...prev.draft.apuntes,
            {
              id: `rev-line-${prev.draft.apuntes.length + 1}-${Date.now()}`,
              cuenta: '',
              conceptoLinea: '',
              debe: '',
              haber: '',
            },
          ],
        },
      };
    });
  };

  const removeDraftLine = (idx: number) => {
    setSession((prev) => {
      if (!prev || prev.draft.apuntes.length <= 2) return prev;
      return {
        ...prev,
        draft: {
          ...prev.draft,
          apuntes: prev.draft.apuntes.filter((_, i) => i !== idx),
        },
      };
    });
  };

  const balanceLastDraftLine = () => {
    setSession((prev) => {
      if (!prev || prev.draft.apuntes.length < 2) return prev;
      const lastIdx = prev.draft.apuntes.length - 1;
      let sumD = 0;
      let sumH = 0;
      prev.draft.apuntes.forEach((l, i) => {
        if (i !== lastIdx) {
          sumD += toCents(l.debe);
          sumH += toCents(l.haber);
        }
      });
      const diff = sumD - sumH;
      if (diff === 0) return prev;
      return {
        ...prev,
        draft: {
          ...prev.draft,
          apuntes: prev.draft.apuntes.map((l, i) =>
            i !== lastIdx
              ? l
              : diff > 0
                ? { ...l, debe: '', haber: fromCents(diff).toFixed(2) }
                : { ...l, debe: fromCents(Math.abs(diff)).toFixed(2), haber: '' }
          ),
        },
      };
    });
  };

  const handleConfirm = () => {
    if (!session || !draftValidation) return;
    if (!draftValidation.valid) {
      setShowDraftErrors(true);
      return;
    }
    onConfirmInvoice(session.invoice, session.draft, session.fileName, {
      saveToCloud: Boolean(cloudSync && hasGoogleToken && saveToCloudChecked),
      archiveReceiptFile: Boolean(
        cloudSync && hasGoogleToken && saveToCloudChecked && session.rawFile && archiveFileChecked
      ),
      rawFile: session.rawFile,
    });
    closeSession();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Subir Factura (IA · Gemini 2.5 Flash)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Clasificación automática por NIF ({empresa.nif}), extracción de IVA/IRPF y borrador de asiento PGC editable.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className="whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Configurar NIF empresa
          </button>
          {!session && (
            <button
              type="button"
              onClick={handleLoadSample}
              className="whitespace-nowrap rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              Probar con factura de ejemplo
            </button>
          )}
        </div>
      </div>

      {/* Upload Dropzone (shown when no review session active) */}
      {!session && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`rounded-lg border-2 border-dashed p-10 text-center transition-colors ${
            dragging
              ? 'border-blue-600 bg-blue-50/60'
              : 'border-slate-300 bg-white hover:border-slate-400'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void processFile(file);
              e.target.value = '';
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void processFile(file);
              e.target.value = '';
            }}
          />

          {loading ? (
            <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-4">
              <Loader2 className="h-8 w-8 animate-spin text-blue-700" />
              <p className="text-sm font-semibold text-slate-900">
                Analizando factura con Gemini 2.5 Flash...
              </p>
              <p className="text-xs text-slate-500">
                Extrayendo emisor, NIF, desglose de IVA/IRPF y proponiendo subcuenta PGC.
              </p>
            </div>
          ) : (
            <div className="mx-auto max-w-lg space-y-3">
              <UploadCloud className="mx-auto h-9 w-9 text-slate-400" />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Arrastra, selecciona o fotografía tu factura o recibo
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Formatos admitidos: PDF, JPG o PNG (máximo 10 MB). Se comparará con tu NIF{' '}
                  <span className="font-mono font-semibold text-slate-700">{empresa.nif}</span>.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="whitespace-nowrap rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  Seleccionar archivo
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Camera className="h-3.5 w-3.5 text-slate-600" />
                  <span>Hacer foto (Cámara)</span>
                </button>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="whitespace-nowrap rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cargar factura de ejemplo
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
        >
          {errorMsg}
        </div>
      )}

      {/* Split-Screen Review Mode */}
      {session && draftValidation && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-5 py-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-slate-900">Revisión de factura</span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-slate-600">{session.fileName}</span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span
                className={`font-semibold ${
                  session.invoice.tipo_factura === 'EMITIDA'
                    ? 'text-emerald-700'
                    : 'text-blue-700'
                }`}
              >
                {session.invoice.tipo_factura === 'EMITIDA'
                  ? 'Factura Emitida (Ingreso)'
                  : 'Factura Recibida (Gasto)'}
              </span>
            </div>
            <button
              type="button"
              onClick={closeSession}
              className="whitespace-nowrap text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Descartar y subir otra
            </button>
          </div>

          <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
            {/* LEFT PANE: Document Preview + Extracted Fiscal Data */}
            <div className="flex flex-col space-y-4 rounded-lg border border-slate-200 bg-white p-5 xl:col-span-5">
              <h3 className="text-sm font-semibold text-slate-900">
                1. Vista previa de la factura
              </h3>

              <div className="flex h-[360px] items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-100">
                {session.mimeType === 'application/pdf' ? (
                  <iframe
                    src={session.previewUrl}
                    title={`Vista previa ${session.fileName}`}
                    className="h-full w-full"
                  />
                ) : !previewFailed ? (
                  <img
                    src={session.previewUrl}
                    alt={`Vista previa de factura ${session.fileName}`}
                    referrerPolicy="no-referrer"
                    onError={() => setPreviewFailed(true)}
                    className="h-full w-full object-contain bg-white"
                  />
                ) : (
                  <div className="p-6 text-center text-xs text-slate-500">
                    <FileText className="mx-auto mb-2 h-8 w-8 text-slate-400" />
                    <p className="font-medium text-slate-700">{session.fileName}</p>
                    <p className="mt-1">Vista previa no disponible en este navegador.</p>
                  </div>
                )}
              </div>

              {/* Editable Extracted Metadata */}
              <div className="space-y-3 border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-slate-900">
                    Datos extraídos (editables)
                  </h4>
                  <button
                    type="button"
                    onClick={regenerateDraftFromInvoice}
                    className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-blue-700 hover:text-blue-800"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Regenerar asiento
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="inv-tipo" className="mb-1 block text-[11px] font-medium text-slate-600">
                      Tipo factura
                    </label>
                    <select
                      id="inv-tipo"
                      value={session.invoice.tipo_factura}
                      onChange={(e) =>
                        updateInvoiceField('tipo_factura', e.target.value as InvoiceType)
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                    >
                      <option value="RECIBIDA">RECIBIDA (Gasto)</option>
                      <option value="EMITIDA">EMITIDA (Ingreso)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="inv-num" className="mb-1 block text-[11px] font-medium text-slate-600">
                      Nº Factura
                    </label>
                    <input
                      id="inv-num"
                      type="text"
                      value={session.invoice.numero_factura}
                      onChange={(e) => updateInvoiceField('numero_factura', e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="inv-fecha" className="mb-1 block text-[11px] font-medium text-slate-600">
                      Fecha expedición
                    </label>
                    <input
                      id="inv-fecha"
                      type="date"
                      value={session.invoice.fecha_expedicion}
                      onChange={(e) => updateInvoiceField('fecha_expedicion', e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="inv-nif" className="mb-1 block text-[11px] font-medium text-slate-600">
                      NIF tercero
                    </label>
                    <input
                      id="inv-nif"
                      type="text"
                      value={session.invoice.nif}
                      onChange={(e) => updateInvoiceField('nif', e.target.value.toUpperCase())}
                      className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs uppercase text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="inv-tercero" className="mb-1 block text-[11px] font-medium text-slate-600">
                    Nombre fiscal tercero
                  </label>
                  <input
                    id="inv-tercero"
                    type="text"
                    value={session.invoice.nombre_fiscal}
                    onChange={(e) => updateInvoiceField('nombre_fiscal', e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label htmlFor="inv-base" className="mb-1 block text-[11px] font-medium text-slate-600">
                      Base (€)
                    </label>
                    <input
                      id="inv-base"
                      type="number"
                      step="0.01"
                      value={session.invoice.base_imponible}
                      onChange={(e) =>
                        updateInvoiceField('base_imponible', Number(e.target.value))
                      }
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-right font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="inv-tipo-iva" className="mb-1 block text-[11px] font-medium text-slate-600">
                      IVA (%)
                    </label>
                    <select
                      id="inv-tipo-iva"
                      value={session.invoice.tipo_iva}
                      onChange={(e) => updateInvoiceField('tipo_iva', Number(e.target.value))}
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs tabular-nums"
                    >
                      <option value={21}>21%</option>
                      <option value={10}>10%</option>
                      <option value={4}>4%</option>
                      <option value={0}>0%</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="inv-cuota-iva" className="mb-1 block text-[11px] font-medium text-slate-600">
                      Cuota IVA (€)
                    </label>
                    <input
                      id="inv-cuota-iva"
                      type="number"
                      step="0.01"
                      value={session.invoice.cuota_iva}
                      onChange={(e) => updateInvoiceField('cuota_iva', Number(e.target.value))}
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-right font-mono text-xs tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label htmlFor="inv-tipo-irpf" className="mb-1 block text-[11px] font-medium text-slate-600">
                      IRPF (%)
                    </label>
                    <input
                      id="inv-tipo-irpf"
                      type="number"
                      step="0.5"
                      min="0"
                      value={session.invoice.tipo_irpf}
                      onChange={(e) => updateInvoiceField('tipo_irpf', Number(e.target.value))}
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-right font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="inv-cuota-irpf" className="mb-1 block text-[11px] font-medium text-slate-600">
                      Cuota IRPF (€)
                    </label>
                    <input
                      id="inv-cuota-irpf"
                      type="number"
                      step="0.01"
                      min="0"
                      value={session.invoice.cuota_irpf}
                      onChange={(e) => updateInvoiceField('cuota_irpf', Number(e.target.value))}
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-right font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="inv-total" className="mb-1 block text-[11px] font-medium text-slate-600">
                      Total (€)
                    </label>
                    <input
                      id="inv-total"
                      type="number"
                      step="0.01"
                      value={session.invoice.total_factura}
                      onChange={(e) =>
                        updateInvoiceField('total_factura', Number(e.target.value))
                      }
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-right font-mono text-xs font-semibold tabular-nums"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT PANE: Editable Autogenerated Double-Entry Accounting Draft */}
            <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 xl:sticky xl:top-20 xl:col-span-7">
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    2. Borrador de asiento contable PGC (editable)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Revisa o ajusta las subcuentas y los importes antes de contabilizar en Libro de Facturas y Libro Diario.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="draft-fecha"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Fecha contable
                    </label>
                    <input
                      id="draft-fecha"
                      type="date"
                      value={session.draft.fecha}
                      onChange={(e) =>
                        setSession((p) =>
                          p ? { ...p, draft: { ...p.draft, fecha: e.target.value } } : p
                        )
                      }
                      className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="draft-concepto"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Concepto general del asiento
                    </label>
                    <input
                      id="draft-concepto"
                      type="text"
                      value={session.draft.concepto}
                      onChange={(e) =>
                        setSession((p) =>
                          p ? { ...p, draft: { ...p.draft, concepto: e.target.value } } : p
                        )
                      }
                      className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div className="overflow-visible rounded-md border border-slate-200">
                  <div className="overflow-x-auto overflow-y-visible">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                          <th className="min-w-[235px] px-3 py-2">Subcuenta PGC</th>
                          <th className="min-w-[130px] px-3 py-2">Concepto línea</th>
                          <th className="w-24 px-2.5 py-2 text-right">Debe</th>
                          <th className="w-24 px-2.5 py-2 text-right">Haber</th>
                          <th className="w-9 px-2 py-2" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {session.draft.apuntes.map((line, idx) => (
                          <tr key={line.id} className="align-top">
                            <td className="px-2.5 py-2">
                              <AccountSearchInput
                                accounts={accounts}
                                value={line.cuenta}
                                ariaLabel={`Subcuenta borrador apunte ${idx + 1}`}
                                onChange={(codigo) => updateDraftLine(idx, { cuenta: codigo })}
                              />
                            </td>
                            <td className="px-2.5 py-2">
                              <input
                                type="text"
                                aria-label={`Concepto borrador apunte ${idx + 1}`}
                                value={line.conceptoLinea}
                                onChange={(e) =>
                                  updateDraftLine(idx, { conceptoLinea: e.target.value })
                                }
                                className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                aria-label={`Debe borrador apunte ${idx + 1}`}
                                value={line.debe}
                                onChange={(e) => updateDraftLine(idx, { debe: e.target.value })}
                                placeholder="0.00"
                                className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-right font-mono text-xs tabular-nums"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                aria-label={`Haber borrador apunte ${idx + 1}`}
                                value={line.haber}
                                onChange={(e) => updateDraftLine(idx, { haber: e.target.value })}
                                placeholder="0.00"
                                className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-right font-mono text-xs tabular-nums"
                              />
                            </td>
                            <td className="px-2 py-2.5 text-right">
                              <button
                                type="button"
                                disabled={session.draft.apuntes.length <= 2}
                                onClick={() => removeDraftLine(idx)}
                                aria-label={`Eliminar línea ${idx + 1} del borrador`}
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600 disabled:opacity-30"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-3 py-2.5 text-xs">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={addDraftLine}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Añadir línea
                      </button>
                      <button
                        type="button"
                        onClick={balanceLastDraftLine}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-blue-700 hover:bg-blue-50"
                      >
                        <Scale className="h-3.5 w-3.5" />
                        Cuadrar
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
                      <span>
                        Debe:{' '}
                        <strong>
                          {formatCurrency(fromCents(draftValidation.totalDebeCents))}
                        </strong>
                      </span>
                      <span>
                        Haber:{' '}
                        <strong>
                          {formatCurrency(fromCents(draftValidation.totalHaberCents))}
                        </strong>
                      </span>
                      <span
                        className={`font-semibold ${
                          draftValidation.diffCents === 0 && draftValidation.totalDebeCents > 0
                            ? 'text-emerald-700'
                            : 'text-red-700'
                        }`}
                      >
                        {draftValidation.diffCents === 0 && draftValidation.totalDebeCents > 0
                          ? 'Cuadrado (0,00 €)'
                          : `Descuadre: ${formatCurrency(
                              fromCents(Math.abs(draftValidation.diffCents))
                            )}`}
                      </span>
                    </div>
                  </div>
                </div>

                {showDraftErrors && !draftValidation.valid && (
                  <div
                    role="alert"
                    className="space-y-1 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                  >
                    {draftValidation.errors.map((err, i) => (
                      <p key={i}>• {err}</p>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3 border-t border-slate-200 pt-4">
                {cloudSync ? (
                  <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                    {hasGoogleToken ? (
                      <div className="space-y-1.5">
                        <label className="flex cursor-pointer items-center gap-2 font-medium text-slate-800">
                          <input
                            type="checkbox"
                            checked={saveToCloudChecked}
                            onChange={(e) => setSaveToCloudChecked(e.target.checked)}
                            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                          />
                          <span>
                            Guardar ordenadamente en la nube:{' '}
                            <strong className="text-slate-900">{cloudSync.fileName}</strong>
                            {cloudSync.sheetName ? ` (${cloudSync.sheetName})` : ''}
                          </span>
                        </label>
                        {saveToCloudChecked && session.rawFile && (
                          <label className="ml-5 flex cursor-pointer items-center gap-2 text-[11px] text-slate-600">
                            <input
                              type="checkbox"
                              checked={archiveFileChecked}
                              onChange={(e) => setArchiveFileChecked(e.target.checked)}
                              className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                            />
                            <span>
                              Subir también el archivo original ({session.fileName}) a Google Drive y enlazarlo
                            </span>
                          </label>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                        <span>
                          Archivo en la nube vinculado ({cloudSync.fileName}). Conecta Google en Inicio para guardarla en la nube.
                        </span>
                        <button
                          type="button"
                          onClick={onOpenCloudSetup}
                          className="font-medium text-blue-700 hover:underline"
                        >
                          Conectar en Inicio
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <Cloud className="h-3.5 w-3.5 text-slate-500" />
                      <span>¿Quieres guardar tus facturas ordenadas en Google Sheets?</span>
                    </span>
                    <button
                      type="button"
                      onClick={onOpenCloudSetup}
                      className="font-medium text-blue-700 hover:underline"
                    >
                      Vincular archivo en Inicio
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    Se guardará simultáneamente en Libro de Facturas y Libro Diario.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={closeSession}
                      className="whitespace-nowrap rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirm}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Confirmar y Contabilizar</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Libro de Facturas Registradas */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Libro Registro de Facturas</h3>
            <p className="text-xs text-slate-500">
              {facturas.length} documento(s) contabilizados vinculados al Libro Diario
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {cloudSync && hasGoogleToken && facturas.length > 0 && (
              <button
                type="button"
                onClick={onRequestSyncAllInvoices}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Cloud className="h-3.5 w-3.5 text-blue-700" />
                <span>Guardar en la nube</span>
              </button>
            )}

            <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
              {(['TODAS', 'EMITIDA', 'RECIBIDA'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setBookFilter(tab)}
                  className={`whitespace-nowrap rounded px-3 py-1 text-xs font-medium transition-colors ${
                    bookFilter === tab
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === 'TODAS' ? 'Todas' : tab === 'EMITIDA' ? 'Emitidas' : 'Recibidas'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Nº Factura</th>
                <th className="px-4 py-3">Tercero y NIF</th>
                <th className="px-4 py-3 text-right">Base</th>
                <th className="px-4 py-3 text-right">IVA</th>
                <th className="px-4 py-3 text-right">IRPF</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Nube</th>
                <th className="px-4 py-3 text-right">Asiento</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredFacturas.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-sm text-slate-500">
                    No hay facturas registradas en esta categoría.
                  </td>
                </tr>
              ) : (
                filteredFacturas.map((fac) => {
                  const isSynced =
                    Boolean(fac.cloudSynced) ||
                    Boolean(cloudSync?.syncedInvoiceIds.includes(fac.id));
                  return (
                    <tr key={fac.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium">
                        <span
                          className={
                            fac.tipo_factura === 'EMITIDA'
                              ? 'text-emerald-700'
                              : 'text-blue-700'
                          }
                        >
                          {fac.tipo_factura === 'EMITIDA' ? 'Emitida' : 'Recibida'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono tabular-nums text-slate-600">
                        {formatDateEs(fac.fecha_expedicion)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono font-medium text-slate-900">
                        {fac.numero_factura}
                      </td>
                      <td className="px-4 py-2.5 text-slate-800">
                        <span className="font-medium">{fac.nombre_fiscal}</span>
                        {fac.nif && (
                          <span className="ml-2 font-mono text-slate-500">{fac.nif}</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-slate-800">
                        {formatCurrency(fac.base_imponible)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {formatCurrency(fac.cuota_iva)} ({fac.tipo_iva}%)
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-slate-600">
                        {fac.cuota_irpf > 0 ? `−${formatCurrency(fac.cuota_irpf)}` : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {formatCurrency(fac.total_factura)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        {isSynced ? (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                            <span>Guardada</span>
                            {fac.driveFileUrl && (
                              <a
                                href={fac.driveFileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Abrir recibo en Google Drive"
                                className="text-blue-700 hover:text-blue-800"
                              >
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </span>
                        ) : (
                          <span className="text-slate-400">Local</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={onNavigateDiario}
                          className="font-mono font-semibold tabular-nums text-blue-700 hover:underline"
                        >
                          #{fac.asientoNumero}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
