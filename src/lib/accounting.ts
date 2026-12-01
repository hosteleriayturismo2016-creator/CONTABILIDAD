import type {
  AppState,
  DraftEntry,
  DraftLine,
  ExtractedInvoiceData,
  JournalEntry,
  JournalLine,
  PgcAccount,
  ValidationResult,
} from '../types/accounting';

export function toCents(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0;
  const normalized = typeof value === 'string' ? value.replace(',', '.').trim() : value;
  const num = Number(normalized);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function fromCents(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const sign = safe < 0 ? '-' : '';
  const fixed = Math.abs(safe).toFixed(2);
  const [intPart, decPart] = fixed.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${grouped},${decPart} €`;
}

export function formatDateEs(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function isValidPgcCode(code: string): boolean {
  return /^[1-7][0-9]{7}$/.test(code.trim());
}

export function getNextEntryNumber(asientos: JournalEntry[]): number {
  if (asientos.length === 0) return 1;
  return Math.max(...asientos.map((a) => Number(a.numero || 0))) + 1;
}

export function getAccountName(planContable: PgcAccount[], codigo: string): string {
  const found = planContable.find((c) => c.codigo === codigo);
  return found ? found.nombre : 'Subcuenta no catalogada';
}

export function resolveIvaAccount(tipoFactura: 'EMITIDA' | 'RECIBIDA', tipoIva: number): string {
  const prefix = tipoFactura === 'EMITIDA' ? '477' : '472';
  const rate = Math.round(Number(tipoIva));
  if (rate === 10) return `${prefix}00010`;
  if (rate === 4) return `${prefix}00004`;
  return `${prefix}00021`;
}

export function validateEntry(
  draft: { fecha: string; concepto: string; apuntes: Array<{ cuenta: string; debe: number | string; haber: number | string }> },
  planContable: PgcAccount[]
): ValidationResult {
  const errors: string[] = [];

  if (!draft.fecha || !draft.fecha.trim()) {
    errors.push('La fecha contable es obligatoria.');
  }
  if (!draft.concepto || !draft.concepto.trim()) {
    errors.push('El concepto general del asiento es obligatorio.');
  }

  const lines = draft.apuntes || [];
  if (lines.length < 2) {
    errors.push('Un asiento por partida doble requiere al menos 2 apuntes.');
  }

  const validCodes = new Set(planContable.map((a) => a.codigo));
  let totalDebeCents = 0;
  let totalHaberCents = 0;

  lines.forEach((ap, idx) => {
    const lineNum = idx + 1;
    const code = (ap.cuenta || '').trim();
    if (!code || !validCodes.has(code)) {
      errors.push(`Apunte #${lineNum}: selecciona una subcuenta válida del PGC (8 dígitos).`);
    }

    const dCents = toCents(ap.debe);
    const hCents = toCents(ap.haber);

    if (dCents < 0 || hCents < 0) {
      errors.push(`Apunte #${lineNum}: los importes no pueden ser negativos.`);
    }
    if (dCents === 0 && hCents === 0) {
      errors.push(`Apunte #${lineNum}: introduce un importe superior a 0,00 € en Debe o Haber.`);
    }
    if (dCents > 0 && hCents > 0) {
      errors.push(`Apunte #${lineNum}: no puede tener importe simultáneo en Debe y Haber.`);
    }

    totalDebeCents += dCents;
    totalHaberCents += hCents;
  });

  const diffCents = totalDebeCents - totalHaberCents;
  if (totalDebeCents === 0 && totalHaberCents === 0) {
    errors.push('El importe total del asiento debe ser mayor que 0,00 €.');
  } else if (diffCents !== 0) {
    errors.push(
      `Asiento descuadrado: Debe (${formatCurrency(fromCents(totalDebeCents))}) y Haber (${formatCurrency(
        fromCents(totalHaberCents)
      )}) presentan una diferencia de ${formatCurrency(fromCents(Math.abs(diffCents)))}.`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    totalDebeCents,
    totalHaberCents,
    diffCents,
  };
}

export function buildDraftFromInvoice(
  inv: ExtractedInvoiceData,
  planContable: PgcAccount[]
): DraftEntry {
  const isEmitida = inv.tipo_factura === 'EMITIDA';
  const baseCents = Math.max(0, toCents(inv.base_imponible));
  const ivaCents = Math.max(0, toCents(inv.cuota_iva));
  const irpfCents = Math.max(0, toCents(inv.cuota_irpf));
  const netThirdPartyCents = Math.max(0, baseCents + ivaCents - irpfCents);

  const validCodes = new Set(planContable.map((c) => c.codigo));
  let mainAcc = (inv.cuenta_pgc_sugerida || '').trim();
  if (!validCodes.has(mainAcc)) {
    mainAcc = isEmitida ? '70500000' : '62900000';
  }

  const ivaAcc = resolveIvaAccount(inv.tipo_factura, inv.tipo_iva);
  const terceroAcc = isEmitida
    ? '43000000'
    : mainAcc.startsWith('600')
      ? '40000000'
      : '41000000';
  const irpfAcc = isEmitida ? '47300000' : '47510000';

  const docRef = inv.numero_factura ? `Fra. ${inv.numero_factura}` : 'Factura';
  const terceroDesc = `${inv.nombre_fiscal || 'Tercero'}${inv.nif ? ` (${inv.nif})` : ''}`;

  const apuntes: DraftLine[] = [];
  let lineIdx = 1;
  const pushLine = (cuenta: string, conceptoLinea: string, debeCents: number, haberCents: number) => {
    apuntes.push({
      id: `inv-line-${lineIdx++}-${Date.now()}`,
      cuenta,
      conceptoLinea,
      debe: debeCents > 0 ? fromCents(debeCents).toFixed(2) : '',
      haber: haberCents > 0 ? fromCents(haberCents).toFixed(2) : '',
    });
  };

  if (isEmitida) {
    // Emitida: Debe Cliente (430) + Debe IRPF soportado (473) / Haber Ingreso (7xx) + Haber IVA Repercutido (477)
    if (netThirdPartyCents > 0) {
      pushLine(terceroAcc, `Cliente ${terceroDesc} · ${docRef}`, netThirdPartyCents, 0);
    }
    if (irpfCents > 0) {
      pushLine(irpfAcc, `Retención IRPF ${inv.tipo_irpf || 0}% · ${docRef}`, irpfCents, 0);
    }
    if (baseCents > 0) {
      pushLine(mainAcc, inv.concepto_resumen || `Base imponible ${docRef}`, 0, baseCents);
    }
    if (ivaCents > 0) {
      pushLine(ivaAcc, `IVA Repercutido ${inv.tipo_iva || 21}% · ${docRef}`, 0, ivaCents);
    }
  } else {
    // Recibida: Debe Gasto (6xx) + Debe IVA Soportado (472) / Haber Retención IRPF (4751) + Haber Proveedor/Acreedor (400/410)
    if (baseCents > 0) {
      pushLine(mainAcc, inv.concepto_resumen || `Base imponible ${docRef}`, baseCents, 0);
    }
    if (ivaCents > 0) {
      pushLine(ivaAcc, `IVA Soportado ${inv.tipo_iva || 21}% · ${docRef}`, ivaCents, 0);
    }
    if (irpfCents > 0) {
      pushLine(irpfAcc, `Retención IRPF ${inv.tipo_irpf || 0}% · ${docRef}`, 0, irpfCents);
    }
    if (netThirdPartyCents > 0) {
      pushLine(terceroAcc, `${terceroDesc} · ${docRef}`, 0, netThirdPartyCents);
    }
  }

  while (apuntes.length < 2) {
    apuntes.push({
      id: `inv-line-pad-${lineIdx++}-${Date.now()}`,
      cuenta: '',
      conceptoLinea: '',
      debe: '',
      haber: '',
    });
  }

  return {
    fecha: inv.fecha_expedicion || new Date().toISOString().slice(0, 10),
    concepto: `Factura ${isEmitida ? 'emitida' : 'recibida'} ${inv.numero_factura || 'S/N'} — ${inv.nombre_fiscal || 'Tercero'}`,
    apuntes,
  };
}

export function buildReversalEntry(
  original: JournalEntry,
  nextNumero: number,
  reversalDate: string
): JournalEntry {
  const invertedLines: JournalLine[] = original.apuntes.map((ap) => ({
    cuenta: ap.cuenta,
    conceptoLinea: `Anulación asiento #${original.numero}: ${ap.conceptoLinea || original.concepto}`,
    debe: fromCents(toCents(ap.haber)),
    haber: fromCents(toCents(ap.debe)),
  }));

  return {
    id: Date.now(),
    numero: nextNumero,
    fecha: reversalDate,
    concepto: `ANULACIÓN Asiento #${original.numero} — ${original.concepto}`,
    estado: 'validado',
    anuladoPor: null,
    anulaA: original.numero,
    facturaId: null,
    creadoEn: new Date().toISOString(),
    apuntes: invertedLines,
  };
}

export interface KpiSummary {
  ingresos: number;
  gastos: number;
  resultadoNeto: number;
  ivaRepercutido: number;
  ivaSoportado: number;
  liquidacionIva: number;
}

export function computeKPIs(asientos: JournalEntry[]): KpiSummary {
  let ingresosCents = 0;
  let gastosCents = 0;
  let ivaRepCents = 0;
  let ivaSopCents = 0;

  for (const asiento of asientos) {
    for (const ap of asiento.apuntes) {
      const code = ap.cuenta;
      const d = toCents(ap.debe);
      const h = toCents(ap.haber);
      if (code.startsWith('7')) {
        ingresosCents += h - d;
      } else if (code.startsWith('6')) {
        gastosCents += d - h;
      } else if (code.startsWith('477')) {
        ivaRepCents += h - d;
      } else if (code.startsWith('472')) {
        ivaSopCents += d - h;
      }
    }
  }

  return {
    ingresos: fromCents(ingresosCents),
    gastos: fromCents(gastosCents),
    resultadoNeto: fromCents(ingresosCents - gastosCents),
    ivaRepercutido: fromCents(ivaRepCents),
    ivaSoportado: fromCents(ivaSopCents),
    liquidacionIva: fromCents(ivaRepCents - ivaSopCents),
  };
}

export interface LedgerMovement {
  fecha: string;
  asientoNumero: number;
  concepto: string;
  debe: number;
  haber: number;
  saldoAcumulado: number;
}

export interface LedgerResult {
  account: PgcAccount | null;
  movements: LedgerMovement[];
  totalDebe: number;
  totalHaber: number;
  saldoFinal: number;
}

export function computeLedger(
  state: Pick<AppState, 'planContable' | 'asientos'>,
  accountCode: string,
  fromDate = '',
  toDate = ''
): LedgerResult {
  const account = state.planContable.find((c) => c.codigo === accountCode) ?? null;
  const isCreditNature = account?.naturaleza === 'Acreedora';

  const sortedEntries = [...state.asientos].sort((a, b) => {
    const cmp = a.fecha.localeCompare(b.fecha);
    return cmp !== 0 ? cmp : a.numero - b.numero;
  });

  const movements: LedgerMovement[] = [];
  let runningCents = 0;
  let totalDebeCents = 0;
  let totalHaberCents = 0;

  for (const entry of sortedEntries) {
    if (fromDate && entry.fecha < fromDate) continue;
    if (toDate && entry.fecha > toDate) continue;

    for (const line of entry.apuntes) {
      if (line.cuenta !== accountCode) continue;
      const dCents = toCents(line.debe);
      const hCents = toCents(line.haber);
      totalDebeCents += dCents;
      totalHaberCents += hCents;
      runningCents += isCreditNature ? hCents - dCents : dCents - hCents;

      movements.push({
        fecha: entry.fecha,
        asientoNumero: entry.numero,
        concepto: line.conceptoLinea || entry.concepto,
        debe: fromCents(dCents),
        haber: fromCents(hCents),
        saldoAcumulado: fromCents(runningCents),
      });
    }
  }

  return {
    account,
    movements,
    totalDebe: fromCents(totalDebeCents),
    totalHaber: fromCents(totalHaberCents),
    saldoFinal: fromCents(runningCents),
  };
}

export interface TrialBalanceRow {
  codigo: string;
  nombre: string;
  grupo: number;
  sumasDebe: number;
  sumasHaber: number;
  saldoDeudor: number;
  saldoAcreedor: number;
}

export interface TrialBalanceReport {
  rows: TrialBalanceRow[];
  totalSumasDebe: number;
  totalSumasHaber: number;
  totalSaldoDeudor: number;
  totalSaldoAcreedor: number;
  balanced: boolean;
}

export function computeTrialBalance(
  state: Pick<AppState, 'planContable' | 'asientos'>,
  includeZero = false,
  fromDate = '',
  toDate = ''
): TrialBalanceReport {
  const totalsMap = new Map<string, { debeCents: number; haberCents: number }>();

  for (const entry of state.asientos) {
    if (fromDate && entry.fecha < fromDate) continue;
    if (toDate && entry.fecha > toDate) continue;
    for (const line of entry.apuntes) {
      const current = totalsMap.get(line.cuenta) ?? { debeCents: 0, haberCents: 0 };
      current.debeCents += toCents(line.debe);
      current.haberCents += toCents(line.haber);
      totalsMap.set(line.cuenta, current);
    }
  }

  const sortedAccounts = [...state.planContable].sort((a, b) => a.codigo.localeCompare(b.codigo));
  const rows: TrialBalanceRow[] = [];

  let totalSumasDebeCents = 0;
  let totalSumasHaberCents = 0;
  let totalSaldoDeudorCents = 0;
  let totalSaldoAcreedorCents = 0;

  for (const acc of sortedAccounts) {
    const mov = totalsMap.get(acc.codigo) ?? { debeCents: 0, haberCents: 0 };
    if (!includeZero && mov.debeCents === 0 && mov.haberCents === 0) continue;

    const net = mov.debeCents - mov.haberCents;
    const saldoDeudorCents = net > 0 ? net : 0;
    const saldoAcreedorCents = net < 0 ? Math.abs(net) : 0;

    totalSumasDebeCents += mov.debeCents;
    totalSumasHaberCents += mov.haberCents;
    totalSaldoDeudorCents += saldoDeudorCents;
    totalSaldoAcreedorCents += saldoAcreedorCents;

    rows.push({
      codigo: acc.codigo,
      nombre: acc.nombre,
      grupo: acc.grupo,
      sumasDebe: fromCents(mov.debeCents),
      sumasHaber: fromCents(mov.haberCents),
      saldoDeudor: fromCents(saldoDeudorCents),
      saldoAcreedor: fromCents(saldoAcreedorCents),
    });
  }

  return {
    rows,
    totalSumasDebe: fromCents(totalSumasDebeCents),
    totalSumasHaber: fromCents(totalSumasHaberCents),
    totalSaldoDeudor: fromCents(totalSaldoDeudorCents),
    totalSaldoAcreedor: fromCents(totalSaldoAcreedorCents),
    balanced:
      totalSumasDebeCents === totalSumasHaberCents &&
      totalSaldoDeudorCents === totalSaldoAcreedorCents,
  };
}

export interface PyGLine {
  epigrafe: string;
  cuentas: string;
  importe: number;
}

export interface PyGReport {
  lines: PyGLine[];
  totalIngresos: number;
  totalGastos: number;
  resultadoExplotacion: number;
  resultadoEjercicio: number;
}

export function computePyG(asientos: JournalEntry[]): PyGReport {
  let cifraNegocios = 0; // 70x
  let otrosIngresos = 0; // 7xx otros
  let aprovisionamientos = 0; // 60x, 61x
  let gastosPersonal = 0; // 64x
  let otrosGastosExplotacion = 0; // 62x, 63x, 65x
  let amortizaciones = 0; // 68x
  let resultadoFinanciero = 0; // 76x - 66x

  for (const entry of asientos) {
    for (const line of entry.apuntes) {
      const c = line.cuenta;
      const d = toCents(line.debe);
      const h = toCents(line.haber);

      if (c.startsWith('70')) cifraNegocios += h - d;
      else if (c.startsWith('76')) resultadoFinanciero += h - d;
      else if (c.startsWith('7')) otrosIngresos += h - d;
      else if (c.startsWith('60') || c.startsWith('61')) aprovisionamientos += d - h;
      else if (c.startsWith('64')) gastosPersonal += d - h;
      else if (c.startsWith('68')) amortizaciones += d - h;
      else if (c.startsWith('66')) resultadoFinanciero -= d - h;
      else if (c.startsWith('6')) otrosGastosExplotacion += d - h;
    }
  }

  const totalIngresosCents = cifraNegocios + otrosIngresos;
  const totalGastosCents =
    aprovisionamientos + gastosPersonal + otrosGastosExplotacion + amortizaciones;
  const resultadoExplotacionCents = totalIngresosCents - totalGastosCents;
  const resultadoEjercicioCents = resultadoExplotacionCents + resultadoFinanciero;

  const lines: PyGLine[] = [
    { epigrafe: '1. Importe neto de la cifra de negocios', cuentas: '700 · 705', importe: fromCents(cifraNegocios) },
    { epigrafe: '2. Otros ingresos de explotación', cuentas: '75x', importe: fromCents(otrosIngresos) },
    { epigrafe: '3. Aprovisionamientos', cuentas: '600 · 60x', importe: fromCents(-aprovisionamientos) },
    { epigrafe: '4. Gastos de personal', cuentas: '640 · 642', importe: fromCents(-gastosPersonal) },
    { epigrafe: '5. Otros gastos de explotación', cuentas: '621 · 622 · 623 · 626 · 628 · 629', importe: fromCents(-otrosGastosExplotacion) },
    { epigrafe: '6. Amortización del inmovilizado', cuentas: '680 · 681', importe: fromCents(-amortizaciones) },
    { epigrafe: '7. Resultado financiero', cuentas: '76x − 66x', importe: fromCents(resultadoFinanciero) },
  ];

  return {
    lines,
    totalIngresos: fromCents(totalIngresosCents),
    totalGastos: fromCents(totalGastosCents),
    resultadoExplotacion: fromCents(resultadoExplotacionCents),
    resultadoEjercicio: fromCents(resultadoEjercicioCents),
  };
}

export interface BalanceLine {
  codigo: string;
  nombre: string;
  importe: number;
}

export interface BalanceSheetReport {
  activoNoCorriente: BalanceLine[];
  activoCorriente: BalanceLine[];
  patrimonioNeto: BalanceLine[];
  pasivoNoCorriente: BalanceLine[];
  pasivoCorriente: BalanceLine[];
  totalActivoNoCorriente: number;
  totalActivoCorriente: number;
  totalActivo: number;
  totalPatrimonioNeto: number;
  totalPasivoNoCorriente: number;
  totalPasivoCorriente: number;
  totalPatrimonioYPasivo: number;
  balanced: boolean;
}

export function computeBalanceSheet(
  state: Pick<AppState, 'planContable' | 'asientos'>
): BalanceSheetReport {
  const netDebitMap = new Map<string, number>();

  for (const entry of state.asientos) {
    for (const line of entry.apuntes) {
      const prev = netDebitMap.get(line.cuenta) ?? 0;
      netDebitMap.set(line.cuenta, prev + toCents(line.debe) - toCents(line.haber));
    }
  }

  const activoNoCorriente: BalanceLine[] = [];
  const activoCorriente: BalanceLine[] = [];
  const patrimonioNeto: BalanceLine[] = [];
  const pasivoNoCorriente: BalanceLine[] = [];
  const pasivoCorriente: BalanceLine[] = [];

  let ancCents = 0;
  let acCents = 0;
  let pnCents = 0;
  let pncCents = 0;
  let pcCents = 0;

  const sortedAccounts = [...state.planContable].sort((a, b) => a.codigo.localeCompare(b.codigo));

  for (const acc of sortedAccounts) {
    const netDebit = netDebitMap.get(acc.codigo) ?? 0;
    if (netDebit === 0) continue;

    if (acc.grupo === 6 || acc.grupo === 7) continue;

    if (acc.grupo === 2) {
      // Group 2 includes accumulated depreciation (28x) as negative asset
      ancCents += netDebit;
      activoNoCorriente.push({ codigo: acc.codigo, nombre: acc.nombre, importe: fromCents(netDebit) });
    } else if (acc.grupo === 3) {
      acCents += netDebit;
      activoCorriente.push({ codigo: acc.codigo, nombre: acc.nombre, importe: fromCents(netDebit) });
    } else if (acc.grupo === 1) {
      const netCredit = -netDebit;
      if (acc.masa === 'Pasivo' || acc.codigo.startsWith('17')) {
        pncCents += netCredit;
        pasivoNoCorriente.push({ codigo: acc.codigo, nombre: acc.nombre, importe: fromCents(netCredit) });
      } else {
        pnCents += netCredit;
        patrimonioNeto.push({ codigo: acc.codigo, nombre: acc.nombre, importe: fromCents(netCredit) });
      }
    } else if (acc.grupo === 4 || acc.grupo === 5) {
      if (netDebit > 0) {
        acCents += netDebit;
        activoCorriente.push({ codigo: acc.codigo, nombre: acc.nombre, importe: fromCents(netDebit) });
      } else {
        const netCredit = -netDebit;
        pcCents += netCredit;
        pasivoCorriente.push({ codigo: acc.codigo, nombre: acc.nombre, importe: fromCents(netCredit) });
      }
    }
  }

  // Add open P&L result (Grupos 7 - 6) into Patrimonio Neto (12900000 Resultado del ejercicio)
  const pyg = computePyG(state.asientos);
  const pygCents = toCents(pyg.resultadoEjercicio);
  if (pygCents !== 0) {
    pnCents += pygCents;
    patrimonioNeto.push({
      codigo: '12900000',
      nombre: 'Resultado del ejercicio (PyG acumulado)',
      importe: fromCents(pygCents),
    });
  }

  const totalActivoCents = ancCents + acCents;
  const totalPyPCents = pnCents + pncCents + pcCents;

  return {
    activoNoCorriente,
    activoCorriente,
    patrimonioNeto,
    pasivoNoCorriente,
    pasivoCorriente,
    totalActivoNoCorriente: fromCents(ancCents),
    totalActivoCorriente: fromCents(acCents),
    totalActivo: fromCents(totalActivoCents),
    totalPatrimonioNeto: fromCents(pnCents),
    totalPasivoNoCorriente: fromCents(pncCents),
    totalPasivoCorriente: fromCents(pcCents),
    totalPatrimonioYPasivo: fromCents(totalPyPCents),
    balanced: totalActivoCents === totalPyPCents,
  };
}

export type TaxQuarter = '1T' | '2T' | '3T' | '4T' | 'ANUAL';

export interface Modelo303RateRow {
  tipo: number;
  casillaBase: string;
  casillaCuota: string;
  baseEstimada: number;
  cuota: number;
}

export interface Modelo303Report {
  quarter: TaxQuarter;
  ejercicio: number;
  devengado: Modelo303RateRow[];
  deducible: Modelo303RateRow[];
  totalDevengado: number;
  totalDeducible: number;
  resultadoLiquidacion: number;
}

function matchesQuarter(isoDate: string, ejercicio: number, quarter: TaxQuarter): boolean {
  if (!isoDate || isoDate.length < 7) return false;
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7));
  if (year !== ejercicio) return false;
  if (quarter === 'ANUAL') return true;
  if (quarter === '1T') return month >= 1 && month <= 3;
  if (quarter === '2T') return month >= 4 && month <= 6;
  if (quarter === '3T') return month >= 7 && month <= 9;
  return month >= 10 && month <= 12;
}

export function computeModelo303(
  asientos: JournalEntry[],
  ejercicio: number,
  quarter: TaxQuarter
): Modelo303Report {
  const repByRate: Record<number, number> = { 21: 0, 10: 0, 4: 0 };
  const sopByRate: Record<number, number> = { 21: 0, 10: 0, 4: 0 };

  for (const entry of asientos) {
    if (!matchesQuarter(entry.fecha, ejercicio, quarter)) continue;
    for (const line of entry.apuntes) {
      const c = line.cuenta;
      const d = toCents(line.debe);
      const h = toCents(line.haber);

      if (c === '47700021') repByRate[21] += h - d;
      else if (c === '47700010') repByRate[10] += h - d;
      else if (c === '47700004') repByRate[4] += h - d;
      else if (c.startsWith('477')) repByRate[21] += h - d;

      if (c === '47200021') sopByRate[21] += d - h;
      else if (c === '47200010') sopByRate[10] += d - h;
      else if (c === '47200004') sopByRate[4] += d - h;
      else if (c.startsWith('472')) sopByRate[21] += d - h;
    }
  }

  const calcBase = (cuotaCents: number, rate: number) =>
    cuotaCents === 0 ? 0 : fromCents(Math.round((cuotaCents * 100) / rate));

  const devengado: Modelo303RateRow[] = [
    { tipo: 21, casillaBase: '01', casillaCuota: '03', baseEstimada: calcBase(repByRate[21], 21), cuota: fromCents(repByRate[21]) },
    { tipo: 10, casillaBase: '04', casillaCuota: '06', baseEstimada: calcBase(repByRate[10], 10), cuota: fromCents(repByRate[10]) },
    { tipo: 4, casillaBase: '07', casillaCuota: '09', baseEstimada: calcBase(repByRate[4], 4), cuota: fromCents(repByRate[4]) },
  ];

  const deducible: Modelo303RateRow[] = [
    { tipo: 21, casillaBase: '28', casillaCuota: '29', baseEstimada: calcBase(sopByRate[21], 21), cuota: fromCents(sopByRate[21]) },
    { tipo: 10, casillaBase: '28', casillaCuota: '29', baseEstimada: calcBase(sopByRate[10], 10), cuota: fromCents(sopByRate[10]) },
    { tipo: 4, casillaBase: '28', casillaCuota: '29', baseEstimada: calcBase(sopByRate[4], 4), cuota: fromCents(sopByRate[4]) },
  ];

  const totalDevCents = repByRate[21] + repByRate[10] + repByRate[4];
  const totalDedCents = sopByRate[21] + sopByRate[10] + sopByRate[4];

  return {
    quarter,
    ejercicio,
    devengado,
    deducible,
    totalDevengado: fromCents(totalDevCents),
    totalDeducible: fromCents(totalDedCents),
    resultadoLiquidacion: fromCents(totalDevCents - totalDedCents),
  };
}
