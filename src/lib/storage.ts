import { createDemoSeedData, INITIAL_PGC_ACCOUNTS } from '../data/pgcAccounts';
import type { AppState, JournalEntry, PgcAccount } from '../types/accounting';

export const STORAGE_KEY = 'pgc_erp_spain_v1';

export function createDefaultState(includeDemo = true): AppState {
  const seed = includeDemo ? createDemoSeedData() : { asientos: [], facturas: [] };
  return {
    version: 3,
    empresa: {
      nombre: 'Empresa Demo España, S.L.',
      nif: 'B87654321',
      ejercicio: 2026,
    },
    planContable: INITIAL_PGC_ACCOUNTS.map((a) => ({ ...a })),
    asientos: seed.asientos,
    facturas: seed.facturas,
    cloudSync: null,
  };
}

function mergeMandatoryAccounts(existing: PgcAccount[]): PgcAccount[] {
  const map = new Map<string, PgcAccount>();
  for (const acc of INITIAL_PGC_ACCOUNTS) {
    map.set(acc.codigo, { ...acc });
  }
  for (const acc of existing) {
    if (acc && typeof acc.codigo === 'string' && /^[1-7][0-9]{7}$/.test(acc.codigo)) {
      map.set(acc.codigo, {
        codigo: acc.codigo,
        nombre: String(acc.nombre || 'Cuenta sin denominación'),
        grupo: Number(acc.grupo || Number(acc.codigo.charAt(0))),
        naturaleza: acc.naturaleza === 'Acreedora' ? 'Acreedora' : 'Deudora',
        masa: acc.masa || 'Activo',
        sistema: Boolean(acc.sistema),
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.codigo.localeCompare(b.codigo));
}

export function normalizeState(raw: Partial<AppState>): AppState {
  const fallback = createDefaultState(false);

  const empresa = {
    nombre: raw.empresa?.nombre?.trim() || fallback.empresa.nombre,
    nif: raw.empresa?.nif?.trim().toUpperCase() || fallback.empresa.nif,
    ejercicio: Number(raw.empresa?.ejercicio) || fallback.empresa.ejercicio,
  };

  const planContable = Array.isArray(raw.planContable)
    ? mergeMandatoryAccounts(raw.planContable)
    : fallback.planContable;

  const asientos: JournalEntry[] = Array.isArray(raw.asientos)
    ? raw.asientos.map((a, idx) => ({
        id: Number(a.id) || idx + 1,
        numero: Number(a.numero) || idx + 1,
        fecha: a.fecha || new Date().toISOString().slice(0, 10),
        concepto: a.concepto || 'Asiento sin concepto',
        estado: 'validado',
        anuladoPor: a.anuladoPor ?? null,
        anulaA: a.anulaA ?? null,
        facturaId: a.facturaId ?? null,
        creadoEn: a.creadoEn || new Date().toISOString(),
        apuntes: Array.isArray(a.apuntes)
          ? a.apuntes.map((ap) => ({
              cuenta: String(ap.cuenta || ''),
              conceptoLinea: String(ap.conceptoLinea || ''),
              debe: Number(ap.debe || 0),
              haber: Number(ap.haber || 0),
            }))
          : [],
      }))
    : [];

  const facturas = Array.isArray(raw.facturas) ? raw.facturas : [];

  const cloudSync =
    raw.cloudSync && typeof raw.cloudSync.fileId === 'string' && raw.cloudSync.fileId.trim()
      ? {
          fileId: raw.cloudSync.fileId.trim(),
          fileName: String(raw.cloudSync.fileName || 'Archivo de facturas'),
          fileUrl: String(
            raw.cloudSync.fileUrl ||
              `https://docs.google.com/spreadsheets/d/${raw.cloudSync.fileId.trim()}/edit`
          ),
          sheetName: String(raw.cloudSync.sheetName || ''),
          lastSyncedAt: raw.cloudSync.lastSyncedAt || null,
          syncedInvoiceIds: Array.isArray(raw.cloudSync.syncedInvoiceIds)
            ? raw.cloudSync.syncedInvoiceIds.filter((id) => typeof id === 'number')
            : [],
        }
      : null;

  return {
    version: 3,
    empresa,
    planContable,
    asientos,
    facturas,
    cloudSync,
  };
}

export function loadState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createDefaultState(true);
      saveState(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return normalizeState(parsed);
  } catch {
    const seed = createDefaultState(true);
    saveState(seed);
    return seed;
  }
}

export function saveState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues safely
  }
}
