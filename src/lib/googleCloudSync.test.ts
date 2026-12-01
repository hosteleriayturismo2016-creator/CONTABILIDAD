import assert from 'node:assert/strict';
import test from 'node:test';
import type { InvoiceRecord } from '../types/accounting';
import {
  escapeSheetName,
  INVOICE_SHEET_HEADERS,
  invoiceRecordToSheetRow,
  mergeAndOrderSheetRows,
  sortInvoiceRecordsOrdered,
} from './googleCloudSync';

function makeInvoice(partial: Partial<InvoiceRecord>): InvoiceRecord {
  return {
    id: 1,
    tipo_factura: 'RECIBIDA',
    numero_factura: 'F-001',
    fecha_expedicion: '2026-03-10',
    nombre_fiscal: 'Proveedor Norte, S.L.',
    nif: 'B11223344',
    concepto_resumen: 'Suministro eléctrico',
    base_imponible: 100,
    tipo_iva: 21,
    cuota_iva: 21,
    tipo_irpf: 0,
    cuota_irpf: 0,
    total_factura: 121,
    cuenta_pgc_sugerida: '62800000',
    archivoNombre: 'luz-marzo.pdf',
    asientoNumero: 5,
    asientoId: 500,
    creadoEn: '2026-03-10T10:00:00.000Z',
    ...partial,
  };
}

test('escapeSheetName safely wraps and escapes single quotes', () => {
  assert.equal(escapeSheetName('Facturas y Recibos'), "'Facturas y Recibos'");
  assert.equal(escapeSheetName("L'empresa 2026"), "'L''empresa 2026'");
});

test('sortInvoiceRecordsOrdered orders invoices chronologically and by number', () => {
  const a = makeInvoice({ id: 1, fecha_expedicion: '2026-04-02', numero_factura: 'F-010' });
  const b = makeInvoice({ id: 2, fecha_expedicion: '2026-01-15', numero_factura: 'F-002' });
  const c = makeInvoice({ id: 3, fecha_expedicion: '2026-01-15', numero_factura: 'F-001' });

  const sorted = sortInvoiceRecordsOrdered([a, b, c]);
  assert.deepEqual(
    sorted.map((item) => item.numero_factura),
    ['F-001', 'F-002', 'F-010']
  );
});

test('mergeAndOrderSheetRows creates headers on empty sheet and orders chronologically', () => {
  const invLater = makeInvoice({
    id: 10,
    fecha_expedicion: '2026-05-20',
    numero_factura: 'F-2026-09',
    tipo_factura: 'EMITIDA',
    nombre_fiscal: 'Cliente Sur, S.A.',
    nif: 'A99887766',
    asientoNumero: 9,
  });
  const invEarlier = makeInvoice({
    id: 11,
    fecha_expedicion: '2026-02-01',
    numero_factura: 'R-2026-01',
    tipo_factura: 'RECIBIDA',
    asientoNumero: 2,
  });

  const result = mergeAndOrderSheetRows([], [invLater, invEarlier]);
  assert.equal(result.addedCount, 2);
  assert.equal(result.updatedCount, 0);
  assert.deepEqual(result.rows[0], [...INVOICE_SHEET_HEADERS]);
  assert.equal(result.rows[1][0], '2026-02-01');
  assert.equal(result.rows[1][2], 'R-2026-01');
  assert.equal(result.rows[2][0], '2026-05-20');
  assert.equal(result.rows[2][2], 'F-2026-09');
});

test('mergeAndOrderSheetRows deduplicates existing invoice rows and preserves Drive link', () => {
  const original = makeInvoice({
    id: 20,
    fecha_expedicion: '2026-03-10',
    numero_factura: 'F-001',
    driveFileUrl: 'https://drive.google.com/file/d/abc123/view',
  });
  const initial = mergeAndOrderSheetRows([], [original]);

  const reSyncedWithoutUrl = makeInvoice({
    id: 20,
    fecha_expedicion: '2026-03-10',
    numero_factura: 'F-001',
    concepto_resumen: 'Suministro eléctrico revisado',
  });
  const merged = mergeAndOrderSheetRows(initial.rows, [reSyncedWithoutUrl]);

  assert.equal(merged.addedCount, 0);
  assert.equal(merged.updatedCount, 1);
  assert.equal(merged.rows.length, 2); // header + 1 deduplicated row
  assert.equal(merged.rows[1][5], 'Suministro eléctrico revisado');
  assert.equal(merged.rows[1][14], 'https://drive.google.com/file/d/abc123/view');
});

test('invoiceRecordToSheetRow formats emitted vs received invoices accurately', () => {
  const row = invoiceRecordToSheetRow(
    makeInvoice({
      tipo_factura: 'EMITIDA',
      base_imponible: 1200,
      tipo_iva: 21,
      cuota_iva: 252,
      tipo_irpf: 15,
      cuota_irpf: 180,
      total_factura: 1272,
      asientoNumero: 12,
    })
  );
  assert.equal(row.length, INVOICE_SHEET_HEADERS.length);
  assert.equal(row[1], 'Emitida');
  assert.equal(row[6], 1200);
  assert.equal(row[8], 252);
  assert.equal(row[10], 180);
  assert.equal(row[11], 1272);
  assert.equal(row[13], '#12');
});
