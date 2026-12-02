/*
 * PWA: registro del service worker y gestión de la instalación.
 *
 * Android/Chrome lanza el evento "beforeinstallprompt" una sola vez y muy
 * pronto; se guarda aquí (fuera de React) para que cualquier componente pueda
 * ofrecer "Instalar app" aunque se monte más tarde o tras navegar.
 */

let avisoInstalacion = null;
const suscriptores = new Set();

function notificar() {
    suscriptores.forEach((fn) => fn());
}

if (typeof window !== 'undefined') {
    // Solo en HTTPS (o localhost): es un requisito de los service workers
    if ('serviceWorker' in navigator && window.isSecureContext) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('/sw.js').catch(() => {
                // Si falla, la web funciona igual (solo sin caché ni modo sin conexión)
            });
        });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault(); // usamos nuestro propio botón
        avisoInstalacion = e;
        notificar();
    });

    window.addEventListener('appinstalled', () => {
        avisoInstalacion = null;
        notificar();
    });
}

/** ¿Se está usando ya como app instalada? */
export function esAppInstalada() {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

/** iPhone / iPad (los iPad modernos se presentan como Mac, pero son táctiles). */
export function esIOS() {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent;
    return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/** Móvil o tableta (para adaptar la herramienta de recorte, que necesita un PC). */
export function esMovil() {
    if (typeof navigator === 'undefined') return false;
    return esIOS() || /Android|Mobile/i.test(navigator.userAgent);
}

export function hayAvisoInstalacion() {
    return avisoInstalacion !== null;
}

/** Muestra el diálogo de instalación de Android/Chrome. Devuelve true si se instaló. */
export async function instalar() {
    if (!avisoInstalacion) return false;
    const aviso = avisoInstalacion;
    avisoInstalacion = null;
    notificar();
    aviso.prompt();
    const { outcome } = await aviso.userChoice;
    return outcome === 'accepted';
}

export function suscribir(fn) {
    suscriptores.add(fn);
    return () => suscriptores.delete(fn);
}
