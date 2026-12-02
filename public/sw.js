/*
 * Service worker de Las Canteras Beach Volley (PWA).
 *
 * Qué guarda en caché (solo lo que es seguro guardar):
 *   - /build/assets/*   scripts y estilos de Vite: llevan un hash en el nombre,
 *                       así que nunca cambian → "primero caché".
 *   - iconos, logos e imágenes de /storage → se muestran de la caché y se
 *                       actualizan en segundo plano.
 *   - offline.html      página que se muestra si no hay conexión.
 *
 * Qué NO guarda nunca:
 *   - las páginas (HTML y respuestas de Inertia): siempre se piden al servidor,
 *     para no mostrar datos antiguos ni la sesión de otra persona;
 *   - nada que no sea GET (formularios, inicio de sesión...);
 *   - otros dominios (anuncios, fuentes, el agente local de recorte).
 *
 * Al cambiar algo de este archivo, sube VERSION para que se borren las cachés viejas.
 */
const VERSION = 'v1';
const CACHE_ESTATICO = `lcbv-estatico-${VERSION}`;
const CACHE_ASSETS = `lcbv-assets-${VERSION}`;
const CACHE_IMAGENES = `lcbv-imagenes-${VERSION}`;
const MAX_ENTRADAS = 150;

const PRECARGA = [
    '/offline.html',
    '/manifest.json',
    '/icons/icon-192.png',
    '/icons/icon-512.png',
    '/logo-nobg.png',
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_ESTATICO).then((c) => c.addAll(PRECARGA)).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    const vigentes = [CACHE_ESTATICO, CACHE_ASSETS, CACHE_IMAGENES];
    event.waitUntil(
        caches.keys()
            .then((claves) => Promise.all(
                claves.filter((k) => k.startsWith('lcbv-') && !vigentes.includes(k)).map((k) => caches.delete(k))
            ))
            .then(() => self.clients.claim())
    );
});

/** Borra las entradas más antiguas si la caché crece demasiado. */
async function recortarCache(nombre) {
    const cache = await caches.open(nombre);
    const claves = await cache.keys();
    for (let i = 0; i < claves.length - MAX_ENTRADAS; i++) {
        await cache.delete(claves[i]);
    }
}

async function primeroCache(request, nombre) {
    const cache = await caches.open(nombre);
    const guardada = await cache.match(request);
    if (guardada) return guardada;
    const respuesta = await fetch(request);
    if (respuesta.ok) {
        cache.put(request, respuesta.clone()).then(() => recortarCache(nombre));
    }
    return respuesta;
}

async function cacheYActualizar(request, nombre) {
    const cache = await caches.open(nombre);
    const guardada = await cache.match(request);
    const red = fetch(request)
        .then((respuesta) => {
            if (respuesta.ok) cache.put(request, respuesta.clone()).then(() => recortarCache(nombre));
            return respuesta;
        })
        .catch(() => guardada);
    return guardada || red;
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    // Navegación (abrir una página): siempre de la red; sin conexión → offline.html
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request).catch(() => caches.match('/offline.html'))
        );
        return;
    }

    // Peticiones de Inertia (cambio de página dentro de la web): siempre de la red
    if (request.headers.get('X-Inertia')) return;

    if (url.pathname.startsWith('/build/assets/')) {
        event.respondWith(primeroCache(request, CACHE_ASSETS));
        return;
    }

    if (/\.(png|jpe?g|webp|gif|svg|ico)$/i.test(url.pathname) &&
        (url.pathname.startsWith('/icons/') || url.pathname.startsWith('/storage/') || url.pathname.startsWith('/logo'))) {
        event.respondWith(cacheYActualizar(request, CACHE_IMAGENES));
    }
    // El resto: comportamiento normal del navegador
});
