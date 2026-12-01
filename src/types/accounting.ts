export type AccountNature = 'Deudora' | 'Acreedora';

export type AccountMasa =
  | 'Activo'
  | 'Pasivo'
  | 'Patrimonio Neto'
  | 'Gasto'
  | 'Ingreso';

export interface PgcAccount {
  codigo: string;
  nombre: string;
  grupo: number;
  naturaleza: AccountNature;
  masa: AccountMasa;
  sistema: boolean;
}

export interface JournalLine {
  cuenta: string;
  conceptoLinea: string;
  debe: number;
  haber: number;
}

export interface JournalEntry {
  id: number;
  numero: number;
  fecha: string;
  concepto: string;
  estado: 'validado';
  anuladoPor: number | null;
  anulaA: number | null;
  facturaId?: number | null;
  creadoEn: string;
  apuntes: JournalLine[];
}

export type InvoiceType = 'EMITIDA' | 'RECIBIDA';

export interface ExtractedInvoiceData {
  tipo_factura: InvoiceType;
  numero_factura: string;
  fecha_expedicion: string;
  nombre_fiscal: string;
  nif: string;
  concepto_resumen: string;
  base_imponible: number;
  tipo_iva: number;
  cuota_iva: number;
  tipo_irpf: number;
  cuota_irpf: number;
  total_factura: number;
  cuenta_pgc_sugerida: string;
}

export interface InvoiceRecord extends ExtractedInvoiceData {
  id: number;
  archivoNombre: string;
  asientoNumero: number;
  asientoId: number;
  creadoEn: string;
  cloudSynced?: boolean;
  driveFileUrl?: string;
}

export interface CloudSyncConfig {
  fileId: string;
  fileName: string;
  fileUrl: string;
  sheetName: string;
  lastSyncedAt: string | null;
  syncedInvoiceIds: number[];
}

export interface CompanySettings {
  nombre: string;
  nif: string;
  ejercicio: number;
}

export interface AppState {
  version: number;
  empresa: CompanySettings;
  planContable: PgcAccount[];
  asientos: JournalEntry[];
  facturas: InvoiceRecord[];
  cloudSync?: CloudSyncConfig | null;
}

export type NavRoute =
  | 'dashboard'
  | 'plan-contable'
  | 'subir-factura'
  | 'libro-diario'
  | 'libro-mayor'
  | 'sumas-saldos'
  | 'cuentas-anuales'
  | 'modelo-303';

export interface DraftLine {
  id: string;
  cuenta: string;
  conceptoLinea: string;
  debe: string;
  haber: string;
}

export interface DraftEntry {
  fecha: string;
  concepto: string;
  apuntes: DraftLine[];
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  totalDebeCents: number;
  totalHaberCents: number;
  diffCents: number;
}
