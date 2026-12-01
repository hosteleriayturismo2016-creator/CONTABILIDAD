import type {
  AccountMasa,
  AccountNature,
  ExtractedInvoiceData,
  InvoiceRecord,
  JournalEntry,
  PgcAccount,
} from '../types/accounting';

export interface PgcGroupInfo {
  group: number;
  name: string;
  shortName: string;
  defaultNature: AccountNature;
  defaultMasa: AccountMasa;
}

export const PGC_GROUPS: Record<number, PgcGroupInfo> = {
  1: {
    group: 1,
    name: 'Grupo 1 · Financiación básica',
    shortName: 'Financiación básica',
    defaultNature: 'Acreedora',
    defaultMasa: 'Patrimonio Neto',
  },
  2: {
    group: 2,
    name: 'Grupo 2 · Activo no corriente',
    shortName: 'Activo no corriente',
    defaultNature: 'Deudora',
    defaultMasa: 'Activo',
  },
  3: {
    group: 3,
    name: 'Grupo 3 · Existencias',
    shortName: 'Existencias',
    defaultNature: 'Deudora',
    defaultMasa: 'Activo',
  },
  4: {
    group: 4,
    name: 'Grupo 4 · Acreedores y deudores comerciales',
    shortName: 'Acreedores y deudores',
    defaultNature: 'Deudora',
    defaultMasa: 'Activo',
  },
  5: {
    group: 5,
    name: 'Grupo 5 · Cuentas financieras',
    shortName: 'Cuentas financieras',
    defaultNature: 'Deudora',
    defaultMasa: 'Activo',
  },
  6: {
    group: 6,
    name: 'Grupo 6 · Compras y gastos',
    shortName: 'Compras y gastos',
    defaultNature: 'Deudora',
    defaultMasa: 'Gasto',
  },
  7: {
    group: 7,
    name: 'Grupo 7 · Ventas e ingresos',
    shortName: 'Ventas e ingresos',
    defaultNature: 'Acreedora',
    defaultMasa: 'Ingreso',
  },
};

export const INITIAL_PGC_ACCOUNTS: PgcAccount[] = [
  // Grupo 1: Financiación básica
  { codigo: '10000000', nombre: 'Capital social', grupo: 1, naturaleza: 'Acreedora', masa: 'Patrimonio Neto', sistema: true },
  { codigo: '11200000', nombre: 'Reserva legal', grupo: 1, naturaleza: 'Acreedora', masa: 'Patrimonio Neto', sistema: true },
  { codigo: '11300000', nombre: 'Reservas voluntarias', grupo: 1, naturaleza: 'Acreedora', masa: 'Patrimonio Neto', sistema: true },
  { codigo: '12900000', nombre: 'Resultado del ejercicio', grupo: 1, naturaleza: 'Acreedora', masa: 'Patrimonio Neto', sistema: true },
  { codigo: '17000000', nombre: 'Deudas a largo plazo con entidades de crédito', grupo: 1, naturaleza: 'Acreedora', masa: 'Pasivo', sistema: true },

  // Grupo 2: Activo no corriente
  { codigo: '20600000', nombre: 'Aplicaciones informáticas', grupo: 2, naturaleza: 'Deudora', masa: 'Activo', sistema: true },
  { codigo: '21600000', nombre: 'Mobiliario', grupo: 2, naturaleza: 'Deudora', masa: 'Activo', sistema: true },
  { codigo: '21700000', nombre: 'Equipos para procesos de información', grupo: 2, naturaleza: 'Deudora', masa: 'Activo', sistema: true },
  { codigo: '28000000', nombre: 'Amortización acumulada del inmovilizado intangible', grupo: 2, naturaleza: 'Acreedora', masa: 'Activo', sistema: true },
  { codigo: '28100000', nombre: 'Amortización acumulada del inmovilizado material', grupo: 2, naturaleza: 'Acreedora', masa: 'Activo', sistema: true },

  // Grupo 3: Existencias
  { codigo: '30000000', nombre: 'Mercaderías A', grupo: 3, naturaleza: 'Deudora', masa: 'Activo', sistema: true },

  // Grupo 4: Acreedores y deudores por operaciones comerciales
  { codigo: '40000000', nombre: 'Proveedores', grupo: 4, naturaleza: 'Acreedora', masa: 'Pasivo', sistema: true },
  { codigo: '41000000', nombre: 'Acreedores por prestaciones de servicios', grupo: 4, naturaleza: 'Acreedora', masa: 'Pasivo', sistema: true },
  { codigo: '43000000', nombre: 'Clientes', grupo: 4, naturaleza: 'Deudora', masa: 'Activo', sistema: true },
  { codigo: '47200021', nombre: 'H.P., IVA Soportado 21%', grupo: 4, naturaleza: 'Deudora', masa: 'Activo', sistema: true },
  { codigo: '47200010', nombre: 'H.P., IVA Soportado 10%', grupo: 4, naturaleza: 'Deudora', masa: 'Activo', sistema: true },
  { codigo: '47200004', nombre: 'H.P., IVA Soportado 4%', grupo: 4, naturaleza: 'Deudora', masa: 'Activo', sistema: true },
  { codigo: '47300000', nombre: 'H.P., retenciones y pagos a cuenta', grupo: 4, naturaleza: 'Deudora', masa: 'Activo', sistema: true },
  { codigo: '47500000', nombre: 'H.P., acreedora por IVA', grupo: 4, naturaleza: 'Acreedora', masa: 'Pasivo', sistema: true },
  { codigo: '47510000', nombre: 'H.P., acreedora por retenciones practicadas', grupo: 4, naturaleza: 'Acreedora', masa: 'Pasivo', sistema: true },
  { codigo: '47600000', nombre: 'Organismos de la Seguridad Social, acreedores', grupo: 4, naturaleza: 'Acreedora', masa: 'Pasivo', sistema: true },
  { codigo: '47700021', nombre: 'H.P., IVA Repercutido 21%', grupo: 4, naturaleza: 'Acreedora', masa: 'Pasivo', sistema: true },
  { codigo: '47700010', nombre: 'H.P., IVA Repercutido 10%', grupo: 4, naturaleza: 'Acreedora', masa: 'Pasivo', sistema: true },
  { codigo: '47700004', nombre: 'H.P., IVA Repercutido 4%', grupo: 4, naturaleza: 'Acreedora', masa: 'Pasivo', sistema: true },

  // Grupo 5: Cuentas financieras
  { codigo: '52000000', nombre: 'Deudas a corto plazo con entidades de crédito', grupo: 5, naturaleza: 'Acreedora', masa: 'Pasivo', sistema: true },
  { codigo: '55100000', nombre: 'Cuenta corriente con socios y administradores', grupo: 5, naturaleza: 'Deudora', masa: 'Activo', sistema: true },
  { codigo: '57000000', nombre: 'Caja, euros', grupo: 5, naturaleza: 'Deudora', masa: 'Activo', sistema: true },
  { codigo: '57200000', nombre: 'Bancos e instituciones de crédito c/c vista, euros', grupo: 5, naturaleza: 'Deudora', masa: 'Activo', sistema: true },

  // Grupo 6: Compras y gastos
  { codigo: '60000000', nombre: 'Compras de mercaderías', grupo: 6, naturaleza: 'Deudora', masa: 'Gasto', sistema: true },
  { codigo: '62100000', nombre: 'Arrendamientos y cánones', grupo: 6, naturaleza: 'Deudora', masa: 'Gasto', sistema: true },
  { codigo: '62200000', nombre: 'Reparaciones y conservación', grupo: 6, naturaleza: 'Deudora', masa: 'Gasto', sistema: true },
  { codigo: '62300000', nombre: 'Servicios de profesionales independientes', grupo: 6, naturaleza: 'Deudora', masa: 'Gasto', sistema: true },
  { codigo: '62600000', nombre: 'Servicios bancarios y similares', grupo: 6, naturaleza: 'Deudora', masa: 'Gasto', sistema: true },
  { codigo: '62800000', nombre: 'Suministros', grupo: 6, naturaleza: 'Deudora', masa: 'Gasto', sistema: true },
  { codigo: '62900000', nombre: 'Otros servicios', grupo: 6, naturaleza: 'Deudora', masa: 'Gasto', sistema: true },
  { codigo: '64000000', nombre: 'Sueldos y salarios', grupo: 6, naturaleza: 'Deudora', masa: 'Gasto', sistema: true },
  { codigo: '64200000', nombre: 'Seguridad Social a cargo de la empresa', grupo: 6, naturaleza: 'Deudora', masa: 'Gasto', sistema: true },
  { codigo: '68100000', nombre: 'Amortización del inmovilizado material', grupo: 6, naturaleza: 'Deudora', masa: 'Gasto', sistema: true },

  // Grupo 7: Ventas e ingresos
  { codigo: '70000000', nombre: 'Ventas de mercaderías', grupo: 7, naturaleza: 'Acreedora', masa: 'Ingreso', sistema: true },
  { codigo: '70500000', nombre: 'Prestaciones de servicios', grupo: 7, naturaleza: 'Acreedora', masa: 'Ingreso', sistema: true },
  { codigo: '75900000', nombre: 'Ingresos por servicios diversos', grupo: 7, naturaleza: 'Acreedora', masa: 'Ingreso', sistema: true },
];

export function createDemoSeedData(): {
  asientos: JournalEntry[];
  facturas: InvoiceRecord[];
} {
  const asientos: JournalEntry[] = [
    {
      id: 1001,
      numero: 1,
      fecha: '2026-01-02',
      concepto: 'Asiento de apertura — Aportación capital social en banco',
      estado: 'validado',
      anuladoPor: null,
      anulaA: null,
      facturaId: null,
      creadoEn: '2026-01-02T09:00:00.000Z',
      apuntes: [
        { cuenta: '57200000', conceptoLinea: 'Ingreso cuenta corriente operativa', debe: 15000, haber: 0 },
        { cuenta: '10000000', conceptoLinea: 'Capital social constituido', debe: 0, haber: 15000 },
      ],
    },
    {
      id: 1002,
      numero: 2,
      fecha: '2026-01-18',
      concepto: 'Factura emitida F2026/001 — Consultoría tecnológica',
      estado: 'validado',
      anuladoPor: null,
      anulaA: null,
      facturaId: 2001,
      creadoEn: '2026-01-18T10:30:00.000Z',
      apuntes: [
        { cuenta: '43000000', conceptoLinea: 'Comercial Ibérica, S.L. (F2026/001)', debe: 4235, haber: 0 },
        { cuenta: '70500000', conceptoLinea: 'Base imponible consultoría', debe: 0, haber: 3500 },
        { cuenta: '47700021', conceptoLinea: 'IVA Repercutido 21%', debe: 0, haber: 735 },
      ],
    },
    {
      id: 1003,
      numero: 3,
      fecha: '2026-01-25',
      concepto: 'Factura recibida ALQ-2026-01 — Arrendamiento oficina enero',
      estado: 'validado',
      anuladoPor: null,
      anulaA: null,
      facturaId: 2002,
      creadoEn: '2026-01-25T11:15:00.000Z',
      apuntes: [
        { cuenta: '62100000', conceptoLinea: 'Alquiler oficina Madrid', debe: 1000, haber: 0 },
        { cuenta: '47200021', conceptoLinea: 'IVA Soportado 21%', debe: 210, haber: 0 },
        { cuenta: '47510000', conceptoLinea: 'Retención IRPF 19% alquileres', debe: 0, haber: 190 },
        { cuenta: '41000000', conceptoLinea: 'Patrimonial Castellana, S.L.', debe: 0, haber: 1020 },
      ],
    },
    {
      id: 1004,
      numero: 4,
      fecha: '2026-02-05',
      concepto: 'Cobro transferencia cliente F2026/001',
      estado: 'validado',
      anuladoPor: null,
      anulaA: null,
      facturaId: null,
      creadoEn: '2026-02-05T08:45:00.000Z',
      apuntes: [
        { cuenta: '57200000', conceptoLinea: 'Transferencia recibida Comercial Ibérica', debe: 4235, haber: 0 },
        { cuenta: '43000000', conceptoLinea: 'Cancelación saldo cliente F2026/001', debe: 0, haber: 4235 },
      ],
    },
  ];

  const facturas: InvoiceRecord[] = [
    {
      id: 2001,
      tipo_factura: 'EMITIDA',
      numero_factura: 'F2026/001',
      fecha_expedicion: '2026-01-18',
      nombre_fiscal: 'Comercial Ibérica, S.L.',
      nif: 'B28901234',
      concepto_resumen: 'Servicios de consultoría tecnológica enero',
      base_imponible: 3500,
      tipo_iva: 21,
      cuota_iva: 735,
      tipo_irpf: 0,
      cuota_irpf: 0,
      total_factura: 4235,
      cuenta_pgc_sugerida: '70500000',
      archivoNombre: 'F2026-001_Comercial_Iberica.pdf',
      asientoNumero: 2,
      asientoId: 1002,
      creadoEn: '2026-01-18T10:30:00.000Z',
    },
    {
      id: 2002,
      tipo_factura: 'RECIBIDA',
      numero_factura: 'ALQ-2026-01',
      fecha_expedicion: '2026-01-25',
      nombre_fiscal: 'Patrimonial Castellana, S.L.',
      nif: 'B81234567',
      concepto_resumen: 'Arrendamiento oficina Paseo de la Castellana',
      base_imponible: 1000,
      tipo_iva: 21,
      cuota_iva: 210,
      tipo_irpf: 19,
      cuota_irpf: 190,
      total_factura: 1020,
      cuenta_pgc_sugerida: '62100000',
      archivoNombre: 'ALQ-2026-01_Patrimonial_Castellana.pdf',
      asientoNumero: 3,
      asientoId: 1003,
      creadoEn: '2026-01-25T11:15:00.000Z',
    },
  ];

  return { asientos, facturas };
}

export interface SampleInvoiceFixture {
  fileName: string;
  previewDataUrl: string;
  extracted: ExtractedInvoiceData;
}

export function createSampleInvoiceFixture(companyNif: string, companyName: string): SampleInvoiceFixture {
  const extracted: ExtractedInvoiceData = {
    tipo_factura: 'RECIBIDA',
    numero_factura: 'SUM-2026-0418',
    fecha_expedicion: '2026-02-14',
    nombre_fiscal: 'Iberdrola Clientes, S.A.U.',
    nif: 'A95758389',
    concepto_resumen: 'Suministro energía eléctrica oficina febrero 2026',
    base_imponible: 240.0,
    tipo_iva: 21,
    cuota_iva: 50.4,
    tipo_irpf: 0,
    cuota_irpf: 0,
    total_factura: 290.4,
    cuenta_pgc_sugerida: '62800000',
  };

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="820" viewBox="0 0 640 820">
    <rect width="640" height="820" fill="#ffffff"/>
    <rect x="0" y="0" width="640" height="10" fill="#1d4ed8"/>
    <text x="48" y="68" font-family="sans-serif" font-size="22" font-weight="700" fill="#0f172a">IBERDROLA CLIENTES, S.A.U.</text>
    <text x="48" y="92" font-family="monospace" font-size="13" fill="#475569">NIF: A95758389 · Plaza Euskadi 5, 48009 Bilbao</text>
    <text x="430" y="68" font-family="sans-serif" font-size="20" font-weight="700" fill="#1d4ed8">FACTURA</text>
    <text x="430" y="92" font-family="monospace" font-size="13" fill="#334155">Nº: SUM-2026-0418</text>
    <text x="430" y="112" font-family="monospace" font-size="13" fill="#334155">Fecha: 14/02/2026</text>
    <line x1="48" y1="142" x2="592" y2="142" stroke="#e2e8f0" stroke-width="1"/>
    <text x="48" y="176" font-family="sans-serif" font-size="12" font-weight="700" fill="#64748b">CLIENTE / DESTINATARIO</text>
    <text x="48" y="200" font-family="sans-serif" font-size="15" font-weight="600" fill="#0f172a">${companyName.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>
    <text x="48" y="222" font-family="monospace" font-size="13" fill="#475569">NIF/CIF: ${companyNif.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>
    <rect x="48" y="264" width="544" height="36" fill="#f1f5f9"/>
    <text x="64" y="287" font-family="sans-serif" font-size="12" font-weight="700" fill="#334155">CONCEPTO</text>
    <text x="490" y="287" font-family="sans-serif" font-size="12" font-weight="700" fill="#334155">IMPORTE</text>
    <text x="64" y="332" font-family="sans-serif" font-size="13" fill="#0f172a">Término de potencia contratada (15 kW)</text>
    <text x="490" y="332" font-family="monospace" font-size="13" fill="#0f172a">78,50 €</text>
    <text x="64" y="366" font-family="sans-serif" font-size="13" fill="#0f172a">Energía consumida periodo 01/02 - 28/02/2026</text>
    <text x="490" y="366" font-family="monospace" font-size="13" fill="#0f172a">149,50 €</text>
    <text x="64" y="400" font-family="sans-serif" font-size="13" fill="#0f172a">Alquiler equipo de medida e impuesto eléctrico</text>
    <text x="490" y="400" font-family="monospace" font-size="13" fill="#0f172a">12,00 €</text>
    <line x1="48" y1="432" x2="592" y2="432" stroke="#e2e8f0" stroke-width="1"/>
    <text x="350" y="476" font-family="sans-serif" font-size="13" fill="#475569">Base Imponible</text>
    <text x="490" y="476" font-family="monospace" font-size="14" font-weight="600" fill="#0f172a">240,00 €</text>
    <text x="350" y="508" font-family="sans-serif" font-size="13" fill="#475569">IVA General (21%)</text>
    <text x="490" y="508" font-family="monospace" font-size="14" font-weight="600" fill="#0f172a">50,40 €</text>
    <text x="350" y="540" font-family="sans-serif" font-size="13" fill="#475569">Retención IRPF (0%)</text>
    <text x="490" y="540" font-family="monospace" font-size="14" fill="#64748b">0,00 €</text>
    <rect x="334" y="564" width="258" height="48" rx="6" fill="#0f172a"/>
    <text x="354" y="594" font-family="sans-serif" font-size="14" font-weight="700" fill="#ffffff">TOTAL FACTURA</text>
    <text x="490" y="594" font-family="monospace" font-size="16" font-weight="700" fill="#ffffff">290,40 €</text>
    <text x="48" y="740" font-family="sans-serif" font-size="11" fill="#94a3b8">Documento de ejemplo para pruebas de contabilización PGC (cuenta sugerida 62800000 Suministros).</text>
  </svg>`;

  const previewDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return {
    fileName: 'Factura_Ejemplo_Iberdrola_SUM-2026-0418.svg',
    previewDataUrl,
    extracted,
  };
}
