import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoSeedData, INITIAL_PGC_ACCOUNTS } from '../data/pgcAccounts';
import {
  buildDraftFromInvoice,
  buildReversalEntry,
  computeBalanceSheet,
  computeKPIs,
  computeLedger,
  computeModelo303,
  computePyG,
  computeTrialBalance,
  isValidPgcCode,
  toCents,
  validateEntry,
} from './accounting';
import type { ExtractedInvoiceData } from '../types/accounting';

test('PGC 8-digit account code validation enforces Groups 1-7', () => {
  assert.equal(isValidPgcCode('43000000'), true);
  assert.equal(isValidPgcCode('47200021'), true);
  assert.equal(isValidPgcCode('70500001'), true);
  assert.equal(isValidPgcCode('80000000'), false);
  assert.equal(isValidPgcCode('01234567'), false);
  assert.equal(isValidPgcCode('4300000'), false);
  assert.equal(isValidPgcCode('4300000A'), false);
});

test('Double-entry validator blocks unbalanced entries and entries with fewer than 2 lines', () => {
  const singleLine = validateEntry(
    {
      fecha: '2026-02-10',
      concepto: 'Asiento incompleto',
      apuntes: [{ cuenta: '57200000', debe: 100, haber: 0 }],
    },
    INITIAL_PGC_ACCOUNTS
  );
  assert.equal(singleLine.valid, false);
  assert.ok(singleLine.errors.some((e) => e.includes('al menos 2 apuntes')));

  const unbalanced = validateEntry(
    {
      fecha: '2026-02-10',
      concepto: 'Asiento descuadrado',
      apuntes: [
        { cuenta: '62800000', debe: 100.01, haber: 0 },
        { cuenta: '41000000', debe: 0, haber: 100.0 },
      ],
    },
    INITIAL_PGC_ACCOUNTS
  );
  assert.equal(unbalanced.valid, false);
  assert.equal(unbalanced.diffCents, 1);

  const balanced = validateEntry(
    {
      fecha: '2026-02-10',
      concepto: 'Suministro agua oficina',
      apuntes: [
        { cuenta: '62800000', debe: 100, haber: 0 },
        { cuenta: '47200010', debe: 10, haber: 0 },
        { cuenta: '41000000', debe: 0, haber: 110 },
      ],
    },
    INITIAL_PGC_ACCOUNTS
  );
  assert.equal(balanced.valid, true);
  assert.equal(balanced.diffCents, 0);
  assert.equal(balanced.totalDebeCents, 11000);
  assert.equal(balanced.totalHaberCents, 11000);
});

test('buildDraftFromInvoice creates strictly balanced double-entry drafts for RECIBIDA and EMITIDA with IVA & IRPF', () => {
  const receivedInvoice: ExtractedInvoiceData = {
    tipo_factura: 'RECIBIDA',
    numero_factura: 'F-901',
    fecha_expedicion: '2026-02-12',
    nombre_fiscal: 'Asesoría Fiscal Norte, S.L.',
    nif: 'B12345678',
    concepto_resumen: 'Honorarios asesoría contable',
    base_imponible: 500,
    tipo_iva: 21,
    cuota_iva: 105,
    tipo_irpf: 15,
    cuota_irpf: 75,
    total_factura: 530,
    cuenta_pgc_sugerida: '62300000',
  };

  const draftRec = buildDraftFromInvoice(receivedInvoice, INITIAL_PGC_ACCOUNTS);
  const valRec = validateEntry(draftRec, INITIAL_PGC_ACCOUNTS);
  assert.equal(valRec.valid, true);
  assert.equal(valRec.totalDebeCents, toCents(605));
  assert.equal(valRec.totalHaberCents, toCents(605));
  assert.ok(draftRec.apuntes.some((l) => l.cuenta === '47200021' && l.debe === '105.00'));
  assert.ok(draftRec.apuntes.some((l) => l.cuenta === '47510000' && l.haber === '75.00'));
  assert.ok(draftRec.apuntes.some((l) => l.cuenta === '41000000' && l.haber === '530.00'));

  const issuedInvoice: ExtractedInvoiceData = {
    tipo_factura: 'EMITIDA',
    numero_factura: 'E-2026-09',
    fecha_expedicion: '2026-02-20',
    nombre_fiscal: 'Cliente Alpha, S.A.',
    nif: 'A99887766',
    concepto_resumen: 'Desarrollo plataforma web',
    base_imponible: 2000,
    tipo_iva: 21,
    cuota_iva: 420,
    tipo_irpf: 15,
    cuota_irpf: 300,
    total_factura: 2120,
    cuenta_pgc_sugerida: '70500000',
  };

  const draftEm = buildDraftFromInvoice(issuedInvoice, INITIAL_PGC_ACCOUNTS);
  const valEm = validateEntry(draftEm, INITIAL_PGC_ACCOUNTS);
  assert.equal(valEm.valid, true);
  assert.equal(valEm.totalDebeCents, toCents(2420));
  assert.equal(valEm.totalHaberCents, toCents(2420));
  assert.ok(draftEm.apuntes.some((l) => l.cuenta === '43000000' && l.debe === '2120.00'));
  assert.ok(draftEm.apuntes.some((l) => l.cuenta === '47300000' && l.debe === '300.00'));
  assert.ok(draftEm.apuntes.some((l) => l.cuenta === '47700021' && l.haber === '420.00'));
});

test('Reversal entry strictly neutralizes original entry impact on KPIs', () => {
  const { asientos } = createDemoSeedData();
  const original = asientos[1]; // Issued invoice 3500 + 735 IVA
  const reversal = buildReversalEntry(original, 5, '2026-02-15');
  const kpisBefore = computeKPIs([original]);
  const kpisAfter = computeKPIs([original, reversal]);

  assert.equal(kpisBefore.ingresos, 3500);
  assert.equal(kpisAfter.ingresos, 0);
  assert.equal(kpisAfter.ivaRepercutido, 0);
  assert.equal(reversal.anulaA, original.numero);
});

test('KPIs, Trial Balance, Balance Sheet, Ledger, and Modelo 303 are mathematically consistent on demo seed', () => {
  const { asientos } = createDemoSeedData();
  const state = { planContable: INITIAL_PGC_ACCOUNTS, asientos };

  const kpis = computeKPIs(asientos);
  assert.equal(kpis.ingresos, 3500);
  assert.equal(kpis.gastos, 1000);
  assert.equal(kpis.resultadoNeto, 2500);
  assert.equal(kpis.ivaRepercutido, 735);
  assert.equal(kpis.ivaSoportado, 210);
  assert.equal(kpis.liquidacionIva, 525);

  const tb = computeTrialBalance(state, false);
  assert.equal(tb.balanced, true);
  assert.equal(tb.totalSumasDebe, tb.totalSumasHaber);
  assert.equal(tb.totalSaldoDeudor, tb.totalSaldoAcreedor);

  const bs = computeBalanceSheet(state);
  assert.equal(bs.balanced, true);
  assert.equal(bs.totalActivo, bs.totalPatrimonioYPasivo);

  const pyg = computePyG(asientos);
  assert.equal(pyg.resultadoEjercicio, 2500);

  const bankLedger = computeLedger(state, '57200000');
  assert.equal(bankLedger.saldoFinal, 19235);

  const m303 = computeModelo303(asientos, 2026, '1T');
  assert.equal(m303.totalDevengado, 735);
  assert.equal(m303.totalDeducible, 210);
  assert.equal(m303.resultadoLiquidacion, 525);
});
