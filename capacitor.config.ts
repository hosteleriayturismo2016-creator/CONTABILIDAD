/**
 * Configuración de Capacitor para empaquetar ContaPGC ERP como APK / AAB nativo de Android.
 *
 * Si defines CAPACITOR_SERVER_URL al compilar (o en GitHub Actions), el APK cargará
 * la app desplegada sobre HTTPS conservando la extracción de facturas con Gemini y Google Drive.
 */
const serverUrl = process.env.CAPACITOR_SERVER_URL?.trim();

const config = {
  appId: 'es.contapgc.erp',
  appName: 'ContaPGC ERP',
  webDir: 'dist',
  server: serverUrl
    ? {
        url: serverUrl,
        cleartext: false,
        androidScheme: 'https',
      }
    : {
        androidScheme: 'https',
      },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
