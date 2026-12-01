# Guía de ContaPGC ERP para Android (PWA Instalable y APK Nativo)

## Opción 1: Instalación inmediata en Android (sin compilar)
La aplicación está configurada como **PWA completa para Android** con icono adaptativo, navegación inferior táctil, cámara para facturas y modo sin conexión:

1. Abre la URL publicada de **ContaPGC ERP** en **Google Chrome** desde tu móvil Android.
2. Pulsa el botón **«Instalar Android»** en la barra superior o abre el menú **⋮** de Chrome y selecciona **«Instalar aplicación»** (*Añadir a la pantalla de inicio*).
3. Se instalará como una app independiente a pantalla completa (`display: standalone`) con accesos directos en el icono.

## Opción 2: Generar archivo APK / AAB nativo con Android Studio (Capacitor)
Si necesitas un instalador `.apk` o subirla a Google Play (`.aab`), el proyecto ya incluye `capacitor.config.ts`:

```bash
# 1. Instalar dependencias y añadir Capacitor Android
npm install
npm install @capacitor/core @capacitor/cli @capacitor/android

# 2. Compilar la app web
npm run build

# 3. Generar el proyecto Android nativo y sincronizar
npx cap add android
npx cap sync android

# 4. Abrir en Android Studio para compilar APK o AAB firmado
npx cap open android
```

> Nota sobre funciones con servidor: la extracción de facturas con IA utiliza `/api/analyze-invoice`. Para un APK completamente autónomo en Android Studio, apunta `server.url` en `capacitor.config.ts` a tu URL desplegada en producción (HTTPS) para conservar tanto la extracción con IA como la vinculación con Google Drive y Google Sheets.
