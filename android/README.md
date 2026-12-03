# App Android «Las Canteras Beach Volley»

Trusted Web Activity (TWA): la app abre https://lascanterasbeachvolley.com a pantalla completa con Chrome, como la PWA instalada. Todo lo que cambies en la web se ve en la app sin publicar una versión nueva en Google Play. Solo hay que publicar otra versión si cambian el icono, el nombre o la configuración de abajo.

- Paquete: `com.lascanterasbeachvolley.app`
- Configuración: `app/src/main/AndroidManifest.xml` y `app/src/main/res/values/strings.xml` (URL de inicio, colores, accesos directos).
- Firma: `firma.properties` (no se sube a git). Apunta a la misma clave de subida que la app LCBV-Autorrecorte (`recortar_voley/android/lcbv-subida.jks`).

## Compilar

```
cd android
set JAVA_HOME=C:\Program Files\Android\Android Studio\jbr
gradlew :app:bundleRelease    → app/build/outputs/bundle/release/app-release.aab
```

## Pantalla completa (sin barra de dirección)

Chrome solo quita la barra si la web confirma que la app es suya, mediante `public/.well-known/assetlinks.json`.

1. Sube la web con ese archivo. Comprueba que https://lascanterasbeachvolley.com/.well-known/assetlinks.json se abre.
2. Google Play vuelve a firmar la app con su propia clave. Copia su huella en Play Console → la app → Configuración → Integridad de la app → «Certificado de la clave de firma de apps» → SHA-256.
3. Añade esa huella a la lista `sha256_cert_fingerprints` de `assetlinks.json`. Deja también la que hay (la de la clave de subida) y vuelve a subir la web.
