import type { InvoiceRecord } from '../types/accounting';

export const INVOICE_SHEET_HEADERS = [
  'Fecha',
  'Tipo',
  'Nº Factura',
  'Nombre Fiscal',
  'NIF',
  'Concepto',
  'Base Imponible (€)',
  'IVA (%)',
  'Cuota IVA (€)',
  'IRPF (%)',
  'Cuota IRPF (€)',
  'Total (€)',
  'Subcuenta PGC',
  'Asiento #',
  'Archivo / Recibo',
] as const;

export interface DriveSpreadsheetItem {
  id: string;
  name: string;
  webViewLink: string;
  modifiedTime?: string;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: Array<{ sheetId: number; title: string }>;
}

/**
 * Escapes a Google Sheets tab name for safe A1 notation usage.
 */
export function escapeSheetName(sheetName: string): string {
  const safe = sheetName.replace(/'/g, "''");
  return `'${safe}'`;
}

/**
 * Converts an InvoiceRecord into a structured, ordered row for Google Sheets.
 */
export function invoiceRecordToSheetRow(record: InvoiceRecord): (string | number)[] {
  const fileCell = record.driveFileUrl
    ? record.driveFileUrl
    : record.archivoNombre || '—';

  return [
    record.fecha_expedicion || '',
    record.tipo_factura === 'EMITIDA' ? 'Emitida' : 'Recibida',
    record.numero_factura || 'S/N',
    record.nombre_fiscal || '',
    record.nif || '',
    record.concepto_resumen || '',
    Number(record.base_imponible.toFixed(2)),
    Number(record.tipo_iva),
    Number(record.cuota_iva.toFixed(2)),
    Number(record.tipo_irpf),
    Number(record.cuota_irpf.toFixed(2)),
    Number(record.total_factura.toFixed(2)),
    record.cuenta_pgc_sugerida || '',
    `#${record.asientoNumero}`,
    fileCell,
  ];
}

/**
 * Sorts invoice records chronologically (oldest to newest), then by invoice number and journal entry.
 */
export function sortInvoiceRecordsOrdered(records: InvoiceRecord[]): InvoiceRecord[] {
  return [...records].sort((a, b) => {
    const dateCmp = (a.fecha_expedicion || '').localeCompare(b.fecha_expedicion || '');
    if (dateCmp !== 0) return dateCmp;
    const typeCmp = a.tipo_factura.localeCompare(b.tipo_factura);
    if (typeCmp !== 0) return typeCmp;
    const numCmp = (a.numero_factura || '').localeCompare(b.numero_factura || '');
    if (numCmp !== 0) return numCmp;
    return a.asientoNumero - b.asientoNumero;
  });
}

function isHeaderRow(row: (string | number)[] | undefined): boolean {
  if (!row || row.length === 0) return false;
  const first = String(row[0] ?? '').trim().toLowerCase();
  const third = String(row[2] ?? '').trim().toLowerCase();
  return first === 'fecha' && (third.includes('factura') || third.includes('nº'));
}

function buildRowDedupKey(row: (string | number)[]): string {
  const fecha = String(row[0] ?? '').trim();
  const tipo = String(row[1] ?? '').trim().toUpperCase();
  const numero = String(row[2] ?? '').trim().toUpperCase();
  const nif = String(row[4] ?? '').trim().toUpperCase();
  return `${fecha}|${tipo}|${numero}|${nif}`;
}

function normalizeDateForSort(value: string | number | undefined): string {
  const s = String(value ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const esMatch = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (esMatch) {
    return `${esMatch[3]}-${esMatch[2]}-${esMatch[1]}`;
  }
  return s;
}

/**
 * Merges incoming invoices with existing rows from a Google Sheet without duplicates,
 * ensures the canonical header row exists, and keeps every row ordered chronologically.
 */
export function mergeAndOrderSheetRows(
  existingRows: (string | number)[][],
  incomingRecords: InvoiceRecord[]
): { rows: (string | number)[][]; addedCount: number; updatedCount: number } {
  const hasHeader = isHeaderRow(existingRows[0]);
  const existingDataRows = (hasHeader ? existingRows.slice(1) : existingRows).filter((row) =>
    row.some((cell) => String(cell ?? '').trim() !== '')
  );

  const rowMap = new Map<string, (string | number)[]>();
  const rowOrderKeys: string[] = [];

  for (const row of existingDataRows) {
    const padded = Array.from({ length: INVOICE_SHEET_HEADERS.length }, (_, idx) =>
      row[idx] !== undefined ? row[idx] : ''
    );
    const key = buildRowDedupKey(padded);
    if (!rowMap.has(key)) {
      rowOrderKeys.push(key);
    }
    rowMap.set(key, padded);
  }

  let addedCount = 0;
  let updatedCount = 0;

  for (const record of sortInvoiceRecordsOrdered(incomingRecords)) {
    const newRow = invoiceRecordToSheetRow(record);
    const key = buildRowDedupKey(newRow);
    if (rowMap.has(key)) {
      const prev = rowMap.get(key)!;
      // Preserve an existing Drive URL if the incoming record does not have one yet
      if (!record.driveFileUrl && String(prev[14] ?? '').startsWith('https://')) {
        newRow[14] = prev[14];
      }
      rowMap.set(key, newRow);
      updatedCount += 1;
    } else {
      rowMap.set(key, newRow);
      rowOrderKeys.push(key);
      addedCount += 1;
    }
  }

  const mergedDataRows = Array.from(rowMap.values()).sort((a, b) => {
    const dateA = normalizeDateForSort(a[0]);
    const dateB = normalizeDateForSort(b[0]);
    const dateCmp = dateA.localeCompare(dateB);
    if (dateCmp !== 0) return dateCmp;
    const typeCmp = String(a[1] ?? '').localeCompare(String(b[1] ?? ''));
    if (typeCmp !== 0) return typeCmp;
    return String(a[2] ?? '').localeCompare(String(b[2] ?? ''));
  });

  return {
    rows: [[...INVOICE_SHEET_HEADERS], ...mergedDataRows],
    addedCount,
    updatedCount,
  };
}

class GoogleApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'GoogleApiError';
    this.status = status;
  }
}

async function handleGoogleResponse<T>(res: Response, fallbackMessage: string): Promise<T> {
  if (res.ok) {
    return (await res.json()) as T;
  }
  let detail = fallbackMessage;
  try {
    const body = await res.json();
    if (body?.error?.message) {
      detail = String(body.error.message);
    }
  } catch {
    // Ignore non-JSON error responses
  }
  if (res.status === 401) {
    throw new GoogleApiError(
      'Tu sesión de Google ha caducado. Vuelve a iniciar sesión para continuar.',
      401
    );
  }
  throw new GoogleApiError(detail, res.status);
}

/**
 * Lists Google Sheets files in the user's Google Drive using metadata scope.
 */
export async function listUserSpreadsheets(
  accessToken: string,
  searchQuery = ''
): Promise<DriveSpreadsheetItem[]> {
  const parts = [
    "mimeType='application/vnd.google-apps.spreadsheet'",
    'trashed=false',
  ];
  const cleanSearch = searchQuery.trim().replace(/'/g, "\\'");
  if (cleanSearch) {
    parts.push(`name contains '${cleanSearch}'`);
  }

  const params = new URLSearchParams({
    q: parts.join(' and '),
    orderBy: 'modifiedTime desc',
    pageSize: '25',
    fields: 'files(id,name,webViewLink,modifiedTime)',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  const data = await handleGoogleResponse<{ files?: DriveSpreadsheetItem[] }>(
    res,
    'No se pudieron listar tus hojas de cálculo de Google Drive.'
  );
  return data.files ?? [];
}

/**
 * Fetches spreadsheet metadata including actual sheet tab names (never hardcodes "Sheet1").
 */
export async function fetchSpreadsheetMeta(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const params = new URLSearchParams({
    fields: 'spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)',
  });
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  const data = await handleGoogleResponse<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  }>(res, 'No se pudieron leer las pestañas del archivo seleccionado.');

  const sheets = (data.sheets ?? []).map((s, idx) => ({
    sheetId: s.properties?.sheetId ?? idx,
    title: s.properties?.title || `Hoja ${idx + 1}`,
  }));

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Archivo de facturas',
    spreadsheetUrl:
      data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    sheets,
  };
}

/**
 * Creates a brand-new Google Sheets spreadsheet ready for ordered invoices and receipts.
 */
export async function createInvoicesSpreadsheet(
  accessToken: string,
  title: string
): Promise<{
  fileId: string;
  fileName: string;
  fileUrl: string;
  sheetName: string;
}> {
  const sheetTitle = 'Facturas y Recibos';
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title: title.trim() || 'ContaPGC — Facturas y Recibos' },
      sheets: [
        {
          properties: {
            title: sheetTitle,
            gridProperties: {
              frozenRowCount: 1,
            },
          },
        },
      ],
    }),
  });

  const created = await handleGoogleResponse<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  }>(createRes, 'No se pudo crear el archivo en Google Sheets.');

  const spreadsheetId = created.spreadsheetId;
  const firstSheetId = created.sheets?.[0]?.properties?.sheetId ?? 0;
  const actualSheetTitle = created.sheets?.[0]?.properties?.title ?? sheetTitle;

  // Write canonical header row
  const range = `${escapeSheetName(actualSheetTitle)}!A1:O1`;
  await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values: [[...INVOICE_SHEET_HEADERS]],
      }),
    }
  );

  // Format header row cleanly (bold + subtle slate background)
  await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          {
            repeatCell: {
              range: {
                sheetId: firstSheetId,
                startRowIndex: 0,
                endRowIndex: 1,
                startColumnIndex: 0,
                endColumnIndex: INVOICE_SHEET_HEADERS.length,
              },
              cell: {
                userEnteredFormat: {
                  backgroundColor: { red: 0.94, green: 0.96, blue: 0.98 },
                  textFormat: { bold: true },
                },
              },
              fields: 'userEnteredFormat(backgroundColor,textFormat)',
            },
          },
        ],
      }),
    }
  );

  return {
    fileId: spreadsheetId,
    fileName: created.properties?.title || title,
    fileUrl:
      created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    sheetName: actualSheetTitle,
  };
}

/**
 * Uploads an original PDF/image invoice or receipt to Google Drive (drive.file scope)
 * and returns its webViewLink so it can be linked directly from the spreadsheet row.
 */
export async function uploadReceiptToDrive(
  accessToken: string,
  file: File,
  formattedName?: string
): Promise<{ id: string; webViewLink: string }> {
  const metadata = {
    name: formattedName || file.name,
    mimeType: file.type || 'application/octet-stream',
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', file);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
    }
  );

  const data = await handleGoogleResponse<{ id: string; webViewLink?: string }>(
    res,
    'No se pudo subir el recibo original a Google Drive.'
  );

  return {
    id: data.id,
    webViewLink: data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`,
  };
}

/**
 * Reads the user's selected spreadsheet tab, merges and orders all invoice rows
 * chronologically without duplicates, and writes them back cleanly.
 */
export async function syncInvoicesToSheet(
  accessToken: string,
  target: { fileId: string; sheetName: string },
  invoices: InvoiceRecord[]
): Promise<{
  totalRows: number;
  addedCount: number;
  updatedCount: number;
  resolvedSheetName: string;
}> {
  let resolvedSheetName = target.sheetName;
  if (!resolvedSheetName) {
    const meta = await fetchSpreadsheetMeta(accessToken, target.fileId);
    resolvedSheetName = meta.sheets[0]?.title || 'Hoja 1';
  }

  const readRange = `${escapeSheetName(resolvedSheetName)}!A:O`;
  const readRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(target.fileId)}/values/${encodeURIComponent(readRange)}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  const readData = await handleGoogleResponse<{ values?: (string | number)[][] }>(
    readRes,
    'No se pudo leer el contenido actual del archivo seleccionado.'
  );

  const existingRows = readData.values ?? [];
  const { rows, addedCount, updatedCount } = mergeAndOrderSheetRows(existingRows, invoices);

  // Clear existing range A:O before writing back sorted rows to avoid stale trailing rows
  const clearRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(target.fileId)}/values/${encodeURIComponent(readRange)}:clear`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    }
  );
  await handleGoogleResponse(clearRes, 'No se pudo preparar la hoja para ordenar las filas.');

  const writeRange = `${escapeSheetName(resolvedSheetName)}!A1:O${rows.length}`;
  const writeRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(target.fileId)}/values/${encodeURIComponent(writeRange)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: rows }),
    }
  );

  await handleGoogleResponse(writeRes, 'No se pudieron guardar las facturas en Google Sheets.');

  return {
    totalRows: Math.max(0, rows.length - 1),
    addedCount,
    updatedCount,
    resolvedSheetName,
  };
}

// Minimal runtime typings for Google Picker loaded dynamically via gapi
interface GapiWindow extends Window {
  gapi?: {
    load: (api: string, callback: () => void) => void;
  };
  google?: {
    picker?: {
      ViewId: { SPREADSHEETS: string };
      Action: { PICKED: string; CANCEL: string };
      PickerBuilder: new () => {
        addView: (view: string) => unknown;
        setOAuthToken: (token: string) => unknown;
        setCallback: (cb: (data: { action: string; docs?: Array<{ id: string; name: string; url?: string }> }) => void) => unknown;
        setOrigin: (origin: string) => unknown;
        build: () => { setVisible: (visible: boolean) => void };
      };
    };
  };
}

let pickerScriptPromise: Promise<void> | null = null;

function ensureGapiPickerLoaded(): Promise<void> {
  if (pickerScriptPromise) return pickerScriptPromise;

  pickerScriptPromise = new Promise((resolve, reject) => {
    const win = window as GapiWindow;
    const onScriptReady = () => {
      if (!win.gapi) {
        reject(new Error('No se pudo cargar Google Picker.'));
        return;
      }
      win.gapi.load('picker', () => {
        if (win.google?.picker) {
          resolve();
        } else {
          reject(new Error('Google Picker no está disponible en este entorno.'));
        }
      });
    };

    if (win.gapi) {
      onScriptReady();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.async = true;
    script.onload = onScriptReady;
    script.onerror = () => reject(new Error('Error de red al cargar Google Picker.'));
    document.head.appendChild(script);
  });

  return pickerScriptPromise;
}

/**
 * Opens the official Google Picker dialog filtered to Google Spreadsheets.
 * Per Google Picker reference: no developer key is used; uses ancestorOrigins when embedded.
 */
export async function openGooglePickerForSpreadsheet(
  accessToken: string
): Promise<{ id: string; name: string; url: string } | null> {
  await ensureGapiPickerLoaded();
  const win = window as GapiWindow;
  const pickerNs = win.google?.picker;
  if (!pickerNs) {
    throw new Error('Google Picker no está disponible.');
  }

  return new Promise((resolve) => {
    const pickerOrigin =
      window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0
        ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
        : window.location.origin;

    const builder = new pickerNs.PickerBuilder();
    builder.addView(pickerNs.ViewId.SPREADSHEETS);
    builder.setOAuthToken(accessToken);
    builder.setOrigin(pickerOrigin);
    builder.setCallback((data) => {
      if (data.action === pickerNs.Action.PICKED && data.docs?.[0]) {
        const doc = data.docs[0];
        resolve({
          id: doc.id,
          name: doc.name,
          url: doc.url || `https://docs.google.com/spreadsheets/d/${doc.id}/edit`,
        });
      } else if (data.action === pickerNs.Action.CANCEL) {
        resolve(null);
      }
    });

    const picker = builder.build();
    picker.setVisible(true);
  });
}
