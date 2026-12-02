import React, { useEffect, useState } from 'react';
import { esAppInstalada, esIOS, esMovil, hayAvisoInstalacion, instalar, suscribir } from '@/pwa';

const CLAVE_CERRADO = 'pwa.bannerCerrado';
const DIAS_SIN_MOLESTAR = 14;

/** Estado de instalación compartido por el botón y el aviso. */
function useInstalacion() {
    const [, refrescar] = useState(0);
    useEffect(() => suscribir(() => refrescar((n) => n + 1)), []);
    const instalada = esAppInstalada();
    const ios = esIOS();
    const android = hayAvisoInstalacion();
    return { instalada, ios, android, disponible: !instalada && (ios || android) };
}

/** Ventana con los pasos para iPhone/iPad (Safari no tiene botón de instalar). */
function InstruccionesIOS({ onCerrar }) {
    return (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50 p-4" onClick={onCerrar}>
            <div
                className="w-full max-w-sm rounded-2xl bg-white text-gray-900 p-6 shadow-xl"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="titulo-instalar-ios"
            >
                <div className="flex items-center gap-3 mb-4">
                    <img src="/icons/icon-192.png" alt="" className="w-12 h-12 rounded-xl" />
                    <h3 id="titulo-instalar-ios" className="text-lg font-bold">Instala la app</h3>
                </div>
                <ol className="space-y-3 text-sm text-gray-700">
                    <li className="flex gap-3">
                        <span className="font-bold text-[#1CA9C9]">1.</span>
                        <span>
                            Pulsa el botón <strong>Compartir</strong>{' '}
                            <svg className="inline w-4 h-4 -mt-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                                <path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>{' '}
                            de la barra del navegador.
                        </span>
                    </li>
                    <li className="flex gap-3">
                        <span className="font-bold text-[#1CA9C9]">2.</span>
                        <span>Elige <strong>«Añadir a pantalla de inicio»</strong> (desliza hacia abajo si no lo ves).</span>
                    </li>
                    <li className="flex gap-3">
                        <span className="font-bold text-[#1CA9C9]">3.</span>
                        <span>Pulsa <strong>Añadir</strong>. La app aparecerá con su icono junto a las demás.</span>
                    </li>
                </ol>
                <button
                    type="button"
                    onClick={onCerrar}
                    className="mt-6 w-full rounded-full bg-[#0A2E37] text-white font-bold py-3"
                >
                    Entendido
                </button>
            </div>
        </div>
    );
}

/** Botón "Instalar app" (para el pie de página). No se muestra si no se puede instalar. */
export function BotonInstalarApp({ className = '' }) {
    const { disponible, ios } = useInstalacion();
    const [verIOS, setVerIOS] = useState(false);
    if (!disponible) return null;

    const pulsar = () => (ios ? setVerIOS(true) : instalar());
    return (
        <>
            <button type="button" onClick={pulsar} className={className}>
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M12 3v12m0 0l-4-4m4 4l4-4M5 21h14" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Instalar app
            </button>
            {verIOS && <InstruccionesIOS onCerrar={() => setVerIOS(false)} />}
        </>
    );
}

/** Aviso inferior en el móvil, que se puede cerrar (no vuelve a salir en 14 días). */
export function AvisoInstalarApp() {
    const { disponible, ios } = useInstalacion();
    const [cerrado, setCerrado] = useState(true);
    const [verIOS, setVerIOS] = useState(false);

    useEffect(() => {
        let ultimo = 0;
        try {
            ultimo = Number(window.localStorage.getItem(CLAVE_CERRADO) || 0);
        } catch {
            // almacenamiento bloqueado: se muestra igualmente
        }
        setCerrado(Date.now() - ultimo < DIAS_SIN_MOLESTAR * 864e5);
    }, []);

    const cerrar = () => {
        setCerrado(true);
        try {
            window.localStorage.setItem(CLAVE_CERRADO, String(Date.now()));
        } catch {
            // sin almacenamiento: solo se cierra en esta visita
        }
    };

    if (!disponible || cerrado || !esMovil()) {
        return verIOS ? <InstruccionesIOS onCerrar={() => setVerIOS(false)} /> : null;
    }

    const pulsar = async () => {
        if (ios) {
            setVerIOS(true);
        } else {
            await instalar();
        }
        cerrar();
    };

    return (
        <>
            <div className="fixed inset-x-3 bottom-3 z-50 flex items-center gap-3 rounded-2xl bg-[#0A2E37] text-white p-3 shadow-2xl ring-1 ring-white/10">
                <img src="/icons/icon-192.png" alt="" className="w-11 h-11 rounded-xl shrink-0" />
                <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm leading-tight">Las Canteras en tu móvil</p>
                    <p className="text-xs text-white/60 leading-tight mt-0.5">Instala la app: más rápida y a un toque.</p>
                </div>
                <button
                    type="button"
                    onClick={pulsar}
                    className="shrink-0 rounded-full bg-[#FFD369] text-[#0A2E37] font-bold text-sm px-4 py-2"
                >
                    Instalar
                </button>
                <button type="button" onClick={cerrar} aria-label="Cerrar" className="shrink-0 p-1 text-white/50 hover:text-white">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                    </svg>
                </button>
            </div>
            {verIOS && <InstruccionesIOS onCerrar={() => setVerIOS(false)} />}
        </>
    );
}
