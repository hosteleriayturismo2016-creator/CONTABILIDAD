import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function createAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const INVOICE_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    tipo_factura: {
      type: Type.STRING,
      description:
        'EMITIDA si el NIF del emisor coincide con el NIF de la empresa del usuario, o RECIBIDA en caso contrario.',
    },
    numero_factura: {
      type: Type.STRING,
      description: 'Número o serie/número completo de la factura.',
    },
    fecha_expedicion: {
      type: Type.STRING,
      description: 'Fecha de expedición en formato ISO YYYY-MM-DD.',
    },
    nombre_fiscal: {
      type: Type.STRING,
      description: 'Razón social o nombre fiscal del tercero (cliente si EMITIDA, proveedor/acreedor si RECIBIDA).',
    },
    nif: {
      type: Type.STRING,
      description: 'NIF/CIF/VAT del tercero sin espacios innecesarios.',
    },
    concepto_resumen: {
      type: Type.STRING,
      description: 'Descripción breve del bien o servicio facturado.',
    },
    base_imponible: {
      type: Type.NUMBER,
      description: 'Base imponible total antes de impuestos en euros (número positivo).',
    },
    tipo_iva: {
      type: Type.NUMBER,
      description: 'Tipo impositivo de IVA principal aplicado en España: 21, 10, 4 o 0.',
    },
    cuota_iva: {
      type: Type.NUMBER,
      description: 'Importe de la cuota de IVA en euros (0 si exenta).',
    },
    tipo_irpf: {
      type: Type.NUMBER,
      description: 'Porcentaje de retención IRPF aplicado (ej. 19, 15, 7 o 0 si no aplica).',
    },
    cuota_irpf: {
      type: Type.NUMBER,
      description: 'Importe absoluto positivo de la retención IRPF en euros (0 si no aplica).',
    },
    total_factura: {
      type: Type.NUMBER,
      description: 'Total líquido a pagar o cobrar en euros (base_imponible + cuota_iva - cuota_irpf).',
    },
    cuenta_pgc_sugerida: {
      type: Type.STRING,
      description:
        'Código de subcuenta de exactamente 8 dígitos del Plan General de Contabilidad español (ej. 62800000 suministros, 62100000 alquiler, 62300000 profesionales, 60000000 compras, 70500000 servicios, 70000000 ventas).',
    },
  },
  required: [
    'tipo_factura',
    'numero_factura',
    'fecha_expedicion',
    'nombre_fiscal',
    'nif',
    'concepto_resumen',
    'base_imponible',
    'tipo_iva',
    'cuota_iva',
    'tipo_irpf',
    'cuota_irpf',
    'total_factura',
    'cuenta_pgc_sugerida',
  ],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/analyze-invoice', async (req, res) => {
    try {
      const { fileBase64, mimeType, companyNif, companyName, accounts } = req.body ?? {};

      if (typeof fileBase64 !== 'string' || !fileBase64.trim()) {
        res.status(400).json({ error: 'No se ha recibido el archivo de factura en Base64.' });
        return;
      }

      const allowedMimes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
      if (typeof mimeType !== 'string' || !allowedMimes.includes(mimeType)) {
        res.status(400).json({ error: 'Formato no admitido. Sube un archivo PDF, JPG o PNG.' });
        return;
      }

      const ai = createAiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'La clave de API de Gemini no está configurada en el servidor. Configura GEMINI_API_KEY en el panel de Secretos para analizar facturas reales.',
        });
        return;
      }

      const safeNif = typeof companyNif === 'string' ? companyNif.trim().toUpperCase() : '';
      const safeName = typeof companyName === 'string' ? companyName.trim() : '';
      const accountCatalog = Array.isArray(accounts)
        ? accounts
            .filter((a) => a && typeof a.codigo === 'string' && typeof a.nombre === 'string')
            .slice(0, 80)
            .map((a) => `${a.codigo} - ${a.nombre}`)
            .join('\n')
        : '';

      const prompt = [
        'Actúa como un experto contable colegiado en España aplicando estrictamente el Plan General de Contabilidad (PGC).',
        'Analiza el documento adjunto (factura española) y extrae los datos fiscales y contables en JSON estricto.',
        `Datos de mi empresa: Razón social "${safeName || 'No especificada'}", NIF "${safeNif || 'No especificado'}".`,
        'Reglas obligatorias:',
        '1. Si el NIF del emisor de la factura coincide con el NIF de mi empresa (ignorando guiones, espacios o prefijo ES), tipo_factura DEBE ser "EMITIDA". En caso contrario, DEBE ser "RECIBIDA".',
        '2. nombre_fiscal y nif deben corresponder SIEMPRE al tercero (el cliente si es EMITIDA, o el proveedor/acreedor si es RECIBIDA).',
        '3. fecha_expedicion debe estar en formato YYYY-MM-DD.',
        '4. tipo_iva debe ser 21, 10, 4 o 0. cuota_irpf debe ser un número positivo (o 0 si no existe retención).',
        '5. cuenta_pgc_sugerida debe ser una subcuenta de 8 dígitos del grupo 7 (si EMITIDA) o grupo 6/2 (si RECIBIDA) preferiblemente del catálogo disponible:',
        accountCatalog,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: fileBase64,
              },
            },
            {
              text: prompt,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: INVOICE_RESPONSE_SCHEMA,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini devolvió una respuesta vacía al analizar la factura.' });
        return;
      }

      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned);

      res.json({ data: parsed });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Error inesperado al analizar la factura con Gemini.';
      console.error('[api/analyze-invoice] Error:', message);
      res.status(500).json({
        error: `No se pudo procesar la factura con Gemini: ${message}`,
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*all', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ContaPGC ERP server listening on http://localhost:${PORT}`);
  });
}

startServer();
