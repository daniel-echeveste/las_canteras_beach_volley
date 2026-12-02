import React, { useCallback, useEffect, useRef, useState } from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import { Head } from '@inertiajs/react';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import DangerButton from '@/Components/DangerButton';
import Checkbox from '@/Components/Checkbox';
import { esMovil } from '@/pwa';

/*
 * Recortar vídeos
 * ---------------
 * Esta página no procesa nada en el servidor. Habla con el "agente local"
 * (LCBV-Herramienta de Recorte) que se ejecuta en el ordenador de quien usa la página,
 * en http://127.0.0.1:8765. El agente elige archivos con los diálogos de
 * Windows, ejecuta el recorte con la CPU/GPU de ese PC y deja el resultado en
 * la carpeta elegida. El vídeo nunca se sube a internet.
 */

// Preferencias guardadas en este navegador (código de emparejamiento, última carpeta)
const CLAVE_CODIGO = 'recortarVoley.codigo';
const CLAVE_CARPETA = 'recortarVoley.ultimaCarpeta';

function leerLocal(clave) {
    try {
        return window.localStorage.getItem(clave) || '';
    } catch {
        return '';
    }
}

function guardarLocal(clave, valor) {
    try {
        window.localStorage.setItem(clave, valor);
    } catch {
        // Navegación privada o almacenamiento bloqueado: no pasa nada
    }
}

/**
 * Código de emparejamiento al cargar la página. La herramienta de escritorio abre
 * esta página con el código en el enlace (…/recortar-videos#codigo=ABC123): la
 * parte tras "#" nunca se envía al servidor. Se guarda y se quita del enlace.
 */
function codigoInicial() {
    try {
        const m = window.location.hash.match(/codigo=([A-Za-z0-9]{6})/);
        if (m) {
            const nuevo = m[1].toUpperCase();
            guardarLocal(CLAVE_CODIGO, nuevo);
            const limpia = window.location.pathname + window.location.search;
            // Se conserva el estado de historial de Inertia
            window.history.replaceState(window.history.state, '', limpia);
            return nuevo;
        }
    } catch {
        // sin acceso al enlace: se usa el código guardado
    }
    return leerLocal(CLAVE_CODIGO);
}

function formatoTiempo(seg) {
    const s = Math.max(0, Math.round(seg));
    const m = Math.floor(s / 60);
    return `${m}:${String(s % 60).padStart(2, '0')}`;
}

function formatoHms(seg) {
    const h = Math.floor(seg / 3600);
    const m = Math.floor((seg % 3600) / 60);
    const s = (seg % 60).toFixed(1).padStart(4, '0');
    return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** Llamada al agente local. Lanza un Error con el mensaje del agente si falla. */
async function llamarAgente(base, ruta, codigo, { method = 'GET', body } = {}) {
    const res = await fetch(`${base}${ruta}`, {
        method,
        headers: { 'Content-Type': 'application/json', 'X-Codigo': codigo || '' },
        body: body ? JSON.stringify(body) : undefined,
    });
    let datos = {};
    try {
        datos = await res.json();
    } catch {
        // respuesta sin JSON
    }
    if (!res.ok) {
        const err = new Error(datos.error || `Error ${res.status}`);
        err.status = res.status;
        throw err;
    }
    return datos;
}

function Tarjeta({ titulo, children }) {
    return (
        <div className="bg-white overflow-hidden shadow-sm sm:rounded-lg">
            <div className="p-6 text-gray-900">
                {titulo && <h3 className="text-lg font-semibold mb-4">{titulo}</h3>}
                {children}
            </div>
        </div>
    );
}

function Aviso({ tipo = 'info', children }) {
    const estilos = {
        info: 'bg-blue-50 border-blue-200 text-blue-800',
        ok: 'bg-green-50 border-green-200 text-green-800',
        error: 'bg-red-50 border-red-200 text-red-800',
        alerta: 'bg-amber-50 border-amber-200 text-amber-800',
    };
    return <div className={`border rounded-md p-3 text-sm ${estilos[tipo]}`}>{children}</div>;
}

// ----------------------------------------------------------------------------
// Pantalla: el agente no responde → instrucciones de descarga
// ----------------------------------------------------------------------------
function SinAgente({ descargaUrl, onReintentar }) {
    return (
        <Tarjeta titulo="Conecta el programa de recorte">
            <p className="text-sm text-gray-600 mb-4">
                El recorte se hace en <strong>tu ordenador</strong> (con su tarjeta gráfica y sus discos), no en el
                servidor: el vídeo no se sube a internet. Para ello necesitas tener abierto el programa{' '}
                <strong>LCBV-Herramienta de Recorte</strong>.
            </p>
            <div className="grid sm:grid-cols-2 gap-4 mb-6">
                <div className="rounded-lg border border-gray-200 p-4">
                    <p className="font-semibold text-gray-900 mb-1">¿Primera vez?</p>
                    <ol className="list-decimal list-inside space-y-1.5 text-sm text-gray-700 mb-3">
                        <li>Descarga el instalador y ábrelo.</li>
                        <li>
                            Si Windows avisa, pulsa «Más información» → «Ejecutar de todas formas».
                        </li>
                        <li>Pulsa «Siguiente» hasta terminar.</li>
                    </ol>
                    <a
                        href={descargaUrl}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-gray-800 rounded-md font-semibold text-xs text-white uppercase tracking-widest hover:bg-gray-700"
                    >
                        Descargar instalador
                    </a>
                    <p className="text-xs text-gray-500 mt-2">Windows 10/11 · ~200 MB</p>
                </div>
                <div className="rounded-lg border border-gray-200 p-4">
                    <p className="font-semibold text-gray-900 mb-1">¿Ya lo tienes instalado?</p>
                    <p className="text-sm text-gray-700">
                        Abre <strong>LCBV-Herramienta de Recorte</strong> desde el menú Inicio o el escritorio y pulsa{' '}
                        <strong>«Abrir Recortar vídeos en la web»</strong>. Esta página se conectará sola.
                    </p>
                </div>
            </div>
            <p className="text-xs text-gray-500 mb-4">
                Si el navegador pregunta si esta web puede acceder a dispositivos de tu red local, pulsa{' '}
                <strong>Permitir</strong>.
            </p>
            <div className="flex items-center gap-3">
                <PrimaryButton onClick={onReintentar}>Ya lo he abierto, conectar</PrimaryButton>
                <span className="text-xs text-gray-500">Se reintenta automáticamente cada pocos segundos.</span>
            </div>
        </Tarjeta>
    );
}

// ----------------------------------------------------------------------------
// Pantalla: el agente responde pero falta el código de emparejamiento
// ----------------------------------------------------------------------------
function Emparejar({ onEmparejar, error }) {
    const [codigo, setCodigo] = useState('');
    const enviar = (e) => {
        e.preventDefault();
        onEmparejar(codigo.trim().toUpperCase());
    };
    return (
        <Tarjeta titulo="Emparejar con este ordenador">
            <p className="text-sm text-gray-600 mb-4">
                LCBV-Herramienta de Recorte está abierta. Para conectarlo, pulsa en su ventana el botón{' '}
                <strong>«Abrir Recortar vídeos en la web»</strong> (se conecta solo), o escribe aquí el código que
                aparece abajo en esa ventana. Solo hay que hacerlo una vez en este navegador.
            </p>
            <form onSubmit={enviar} className="flex flex-wrap items-end gap-3 max-w-md">
                <div className="flex-1 min-w-[10rem]">
                    <InputLabel htmlFor="codigo" value="Código" />
                    <TextInput
                        id="codigo"
                        className="mt-1 block w-full uppercase tracking-widest font-mono"
                        value={codigo}
                        maxLength={6}
                        autoComplete="off"
                        isFocused
                        onChange={(e) => setCodigo(e.target.value)}
                    />
                </div>
                <PrimaryButton disabled={codigo.trim().length !== 6}>Conectar</PrimaryButton>
            </form>
            {error && <div className="text-red-600 text-sm mt-2">{error}</div>}
        </Tarjeta>
    );
}

// ----------------------------------------------------------------------------
// Formulario para lanzar un recorte
// ----------------------------------------------------------------------------
function Formulario({ base, codigo, onLanzado }) {
    const [video, setVideo] = useState('');
    const [salida, setSalida] = useState('');
    const [empiezaEn, setEmpiezaEn] = useState('');
    const [modo, setModo] = useState('auto');
    const [soloTiempos, setSoloTiempos] = useState(false);
    const [clips, setClips] = useState(true);
    const [eligiendo, setEligiendo] = useState(null);
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState('');

    const elegir = async (tipo) => {
        setEligiendo(tipo);
        setError('');
        try {
            const inicial = tipo === 'video' ? undefined : salida || leerLocal(CLAVE_CARPETA) || undefined;
            const r = await llamarAgente(base, tipo === 'video' ? '/elegir-video' : '/elegir-carpeta', codigo, {
                method: 'POST',
                body: { inicial },
            });
            if (r.ruta) {
                if (tipo === 'video') setVideo(r.ruta);
                else setSalida(r.ruta);
            }
        } catch (e) {
            setError(e.message);
        } finally {
            setEligiendo(null);
        }
    };

    const enviar = async (e) => {
        e.preventDefault();
        setEnviando(true);
        setError('');
        try {
            await llamarAgente(base, '/trabajo', codigo, {
                method: 'POST',
                body: {
                    video,
                    salida: salida || undefined,
                    empieza_en: empiezaEn.trim() || undefined,
                    modo,
                    solo_tiempos: soloTiempos,
                    sin_clips: !clips,
                },
            });
            if (salida) guardarLocal(CLAVE_CARPETA, salida);
            onLanzado();
        } catch (e2) {
            setError(e2.message);
        } finally {
            setEnviando(false);
        }
    };

    return (
        <Tarjeta titulo="Nuevo recorte">
            <form onSubmit={enviar} className="space-y-5 max-w-3xl">
                <div>
                    <InputLabel htmlFor="video" value="Vídeo del partido (sin editar)" />
                    <div className="mt-1 flex gap-2">
                        <TextInput
                            id="video"
                            className="block w-full font-mono text-sm"
                            value={video}
                            placeholder="C:\Vídeos\partido.mp4"
                            onChange={(e) => setVideo(e.target.value)}
                            required
                        />
                        <SecondaryButton onClick={() => elegir('video')} disabled={eligiendo !== null}>
                            {eligiendo === 'video' ? 'Abriendo…' : 'Elegir…'}
                        </SecondaryButton>
                    </div>
                    {eligiendo === 'video' && (
                        <p className="text-xs text-gray-500 mt-1">
                            Se ha abierto el selector de Windows (puede quedar detrás del navegador).
                        </p>
                    )}
                </div>

                <div>
                    <InputLabel htmlFor="salida" value="Carpeta de destino" />
                    <div className="mt-1 flex gap-2">
                        <TextInput
                            id="salida"
                            className="block w-full font-mono text-sm"
                            value={salida}
                            placeholder="Por defecto: junto al vídeo, en una carpeta «<nombre>_recortado»"
                            onChange={(e) => setSalida(e.target.value)}
                        />
                        <SecondaryButton onClick={() => elegir('carpeta')} disabled={eligiendo !== null}>
                            {eligiendo === 'carpeta' ? 'Abriendo…' : 'Elegir…'}
                        </SecondaryButton>
                    </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-5">
                    <div>
                        <InputLabel htmlFor="empieza" value="El partido empieza en (opcional)" />
                        <TextInput
                            id="empieza"
                            className="mt-1 block w-full"
                            value={empiezaEn}
                            placeholder="Ej. 7:30"
                            onChange={(e) => setEmpiezaEn(e.target.value)}
                        />
                        <p className="text-xs text-gray-500 mt-1">
                            Si hay calentamiento, pon el minuto del primer saque (unos segundos antes). Se ignora todo
                            lo anterior.
                        </p>
                    </div>
                    <div>
                        <InputLabel htmlFor="modo" value="Modo de detección" />
                        <select
                            id="modo"
                            className="mt-1 block w-full border-gray-300 focus:border-indigo-500 focus:ring-indigo-500 rounded-md shadow-sm"
                            value={modo}
                            onChange={(e) => setModo(e.target.value)}
                        >
                            <option value="auto">Automático (recomendado)</option>
                            <option value="solo-movimiento">Solo movimiento (sin árbitro)</option>
                            <option value="con-silbato">Con silbato (partido con árbitro)</option>
                        </select>
                        <p className="text-xs text-gray-500 mt-1">
                            En automático detecta si hay silbato y elige el modo.
                        </p>
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="flex items-center gap-2 text-sm text-gray-700">
                        <Checkbox checked={clips} onChange={(e) => setClips(e.target.checked)} disabled={soloTiempos} />
                        Guardar también un clip por rally (para CapCut)
                    </label>
                    <label className="flex items-center gap-2 text-sm text-gray-700">
                        <Checkbox checked={soloTiempos} onChange={(e) => setSoloTiempos(e.target.checked)} />
                        Solo calcular los tiempos (CSV), sin generar vídeo — más rápido, para revisar
                    </label>
                </div>

                {error && <Aviso tipo="error">{error}</Aviso>}

                <PrimaryButton disabled={!video || enviando}>{enviando ? 'Iniciando…' : 'Recortar'}</PrimaryButton>
            </form>
        </Tarjeta>
    );
}

// ----------------------------------------------------------------------------
// Progreso y resultado del trabajo
// ----------------------------------------------------------------------------
function Progreso({ trabajo, onCancelar }) {
    const p = Math.min(100, Math.max(0, trabajo.progreso || 0));
    const restante = p > 3 ? (trabajo.segundos * (100 - p)) / p : null;
    return (
        <Tarjeta titulo="Recortando…">
            <p className="text-sm text-gray-600 mb-1 break-all font-mono">{trabajo.parametros?.video}</p>
            <div className="w-full bg-gray-200 rounded-full h-4 mt-3 overflow-hidden">
                <div className="bg-indigo-600 h-4 transition-all duration-500" style={{ width: `${p}%` }} />
            </div>
            <div className="flex justify-between text-sm text-gray-700 mt-2">
                <span>
                    {trabajo.mensaje} — {p.toFixed(0)} %
                </span>
                <span>
                    {formatoTiempo(trabajo.segundos)}
                    {restante !== null && ` · quedan ~${formatoTiempo(restante)}`}
                </span>
            </div>
            <p className="text-xs text-gray-500 mt-3">
                Puedes seguir usando el ordenador o cerrar esta página: el recorte continúa mientras la ventana de
                LCBV-Herramienta de Recorte siga abierta.
            </p>
            <div className="mt-4">
                <DangerButton onClick={onCancelar}>Cancelar</DangerButton>
            </div>
        </Tarjeta>
    );
}

function Resultado({ trabajo, onAbrirCarpeta, onNuevo }) {
    const r = trabajo.resultado;
    const [verLog, setVerLog] = useState(false);

    if (trabajo.estado !== 'terminado' || !r) {
        const tipo = trabajo.estado === 'cancelado' ? 'alerta' : 'error';
        return (
            <Tarjeta titulo={trabajo.estado === 'cancelado' ? 'Recorte cancelado' : 'No se ha podido recortar'}>
                <Aviso tipo={tipo}>{trabajo.mensaje}</Aviso>
                {trabajo.log?.length > 0 && (
                    <div className="mt-3">
                        <button className="text-sm text-indigo-600 underline" onClick={() => setVerLog(!verLog)}>
                            {verLog ? 'Ocultar detalles' : 'Ver detalles'}
                        </button>
                        {verLog && (
                            <pre className="mt-2 bg-gray-900 text-gray-100 text-xs p-3 rounded overflow-auto max-h-64">
                                {trabajo.log.join('\n')}
                            </pre>
                        )}
                    </div>
                )}
                <div className="mt-4">
                    <PrimaryButton onClick={onNuevo}>Volver</PrimaryButton>
                </div>
            </Tarjeta>
        );
    }

    const dudosos = r.tramos.filter((t) => t.confianza < 0.6).length;
    return (
        <Tarjeta titulo="Recorte terminado">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-5">
                <Dato etiqueta="Rallies" valor={r.rallies} />
                <Dato etiqueta="Duración final" valor={formatoTiempo(r.duracion_final_s)} />
                <Dato etiqueta="Vídeo original" valor={formatoTiempo(r.duracion_original_s)} />
                <Dato etiqueta="Tiempo de proceso" valor={formatoTiempo(trabajo.segundos)} />
            </div>
            <p className="text-sm text-gray-600 mb-1">
                Modo usado: <strong>{r.modo}</strong>
                {dudosos > 0 && (
                    <>
                        {' '}
                        · <span className="text-amber-700">{dudosos} rallies con confianza baja (revísalos)</span>
                    </>
                )}
            </p>
            <p className="text-sm text-gray-600 mb-4 break-all">
                Resultados en <span className="font-mono">{trabajo.parametros?.salida}</span>
            </p>
            <div className="flex flex-wrap gap-3 mb-6">
                <PrimaryButton onClick={onAbrirCarpeta}>Abrir carpeta</PrimaryButton>
                <SecondaryButton onClick={onNuevo}>Recortar otro vídeo</SecondaryButton>
            </div>

            <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                    <thead>
                        <tr className="text-left text-gray-500 border-b">
                            <th className="py-2 pr-4">#</th>
                            <th className="py-2 pr-4">Inicio</th>
                            <th className="py-2 pr-4">Fin</th>
                            <th className="py-2 pr-4">Duración</th>
                            <th className="py-2 pr-4">Confianza</th>
                        </tr>
                    </thead>
                    <tbody>
                        {r.tramos.map((t, i) => (
                            <tr key={i} className={`border-b ${t.confianza < 0.6 ? 'bg-amber-50' : ''}`}>
                                <td className="py-1.5 pr-4">{i + 1}</td>
                                <td className="py-1.5 pr-4 font-mono">{formatoHms(t.inicio)}</td>
                                <td className="py-1.5 pr-4 font-mono">{formatoHms(t.fin)}</td>
                                <td className="py-1.5 pr-4">{(t.fin - t.inicio).toFixed(1)} s</td>
                                <td className="py-1.5 pr-4">{Math.round(t.confianza * 100)} %</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </Tarjeta>
    );
}

function Dato({ etiqueta, valor }) {
    return (
        <div className="bg-gray-50 rounded-md p-3">
            <div className="text-xs text-gray-500">{etiqueta}</div>
            <div className="text-xl font-semibold text-gray-900">{valor}</div>
        </div>
    );
}

// ----------------------------------------------------------------------------
// Página
// ----------------------------------------------------------------------------
/** En el móvil no se puede ejecutar el programa: se explica cómo usarlo. */
function EnMovil({ descargaUrl }) {
    return (
        <Tarjeta titulo="Disponible en ordenador">
            <p className="text-sm text-gray-600 mb-3">
                El recorte automático procesa vídeos muy pesados con la tarjeta gráfica de un ordenador con Windows,
                así que por ahora no funciona desde el móvil.
            </p>
            <p className="text-sm text-gray-600 mb-4">
                Abre esta misma página (<strong>Mi cuenta → Recortar vídeos</strong>) desde tu ordenador e inicia sesión
                con tu cuenta. Allí podrás descargar LCBV-Herramienta de Recorte y recortar tus partidos.
            </p>
            <a href={descargaUrl} className="text-sm text-indigo-600 underline">
                Enlace de descarga del programa (para Windows)
            </a>
        </Tarjeta>
    );
}

export default function Index({ auth, agente }) {
    const base = agente.url;
    const enMovil = esMovil();
    // conexion: comprobando | sin-agente | sin-emparejar | conectado
    const [conexion, setConexion] = useState('comprobando');
    const [codigo, setCodigo] = useState(codigoInicial);
    const [errorCodigo, setErrorCodigo] = useState('');
    const [version, setVersion] = useState('');
    const [trabajo, setTrabajo] = useState(null);
    const [verResultado, setVerResultado] = useState(false);
    const codigoRef = useRef(codigo);
    codigoRef.current = codigo;

    // Comprueba si el agente está abierto y si este navegador está emparejado
    const comprobar = useCallback(async () => {
        try {
            const e = await llamarAgente(base, '/estado', codigoRef.current);
            setVersion(e.version);
            setConexion(e.emparejado ? 'conectado' : 'sin-emparejar');
            return e;
        } catch {
            setConexion('sin-agente');
            return null;
        }
    }, [base]);

    useEffect(() => {
        if (!enMovil) comprobar();
    }, [comprobar, enMovil]);

    // Sin agente: reintentar solo cada 4 s (así conecta en cuanto se abra)
    useEffect(() => {
        if (enMovil || conexion !== 'sin-agente') return undefined;
        const id = setInterval(comprobar, 4000);
        return () => clearInterval(id);
    }, [conexion, comprobar]);

    // Estado del trabajo: se consulta al conectar y cada 1,5 s mientras se ejecuta
    const leerTrabajo = useCallback(async () => {
        try {
            const t = await llamarAgente(base, '/trabajo', codigoRef.current);
            setTrabajo(t);
            return t;
        } catch (e) {
            if (e.status === 401) setConexion('sin-emparejar');
            else setConexion('sin-agente');
            return null;
        }
    }, [base]);

    useEffect(() => {
        if (conexion !== 'conectado') return undefined;
        leerTrabajo().then((t) => {
            // Si al abrir la página ya había un trabajo terminado, mostrarlo
            if (t && t.estado !== 'inactivo') setVerResultado(true);
        });
        return undefined;
    }, [conexion, leerTrabajo]);

    const ejecutando = trabajo?.estado === 'ejecutando';
    useEffect(() => {
        if (conexion !== 'conectado' || !ejecutando) return undefined;
        const id = setInterval(leerTrabajo, 1500);
        return () => clearInterval(id);
    }, [conexion, ejecutando, leerTrabajo]);

    // Conectado y en reposo: comprobar cada 15 s que el programa sigue abierto
    // (y que su ventana muestre «Conectado con la web»)
    useEffect(() => {
        if (conexion !== 'conectado' || ejecutando) return undefined;
        const id = setInterval(comprobar, 15000);
        return () => clearInterval(id);
    }, [conexion, ejecutando, comprobar]);

    const emparejar = async (nuevo) => {
        setErrorCodigo('');
        codigoRef.current = nuevo;
        const e = await comprobar();
        if (e && e.emparejado) {
            setCodigo(nuevo);
            guardarLocal(CLAVE_CODIGO, nuevo);
        } else if (e) {
            setErrorCodigo('Código incorrecto. Revisa el que aparece abajo en la ventana de LCBV-Herramienta de Recorte.');
        }
    };

    const cancelar = async () => {
        if (!window.confirm('¿Cancelar el recorte en curso?')) return;
        try {
            await llamarAgente(base, '/trabajo/cancelar', codigo, { method: 'POST' });
        } finally {
            leerTrabajo();
        }
    };

    const abrirCarpeta = () => llamarAgente(base, '/abrir-carpeta', codigo, { method: 'POST' }).catch(() => {});

    let contenido;
    if (enMovil) {
        contenido = <EnMovil descargaUrl={agente.descargaUrl} />;
    } else if (conexion === 'comprobando') {
        contenido = <Tarjeta>Buscando LCBV-Herramienta de Recorte en este ordenador…</Tarjeta>;
    } else if (conexion === 'sin-agente') {
        contenido = <SinAgente descargaUrl={agente.descargaUrl} onReintentar={comprobar} />;
    } else if (conexion === 'sin-emparejar') {
        contenido = <Emparejar onEmparejar={emparejar} error={errorCodigo} />;
    } else if (ejecutando) {
        contenido = <Progreso trabajo={trabajo} onCancelar={cancelar} />;
    } else if (verResultado && trabajo && trabajo.estado !== 'inactivo') {
        contenido = (
            <Resultado trabajo={trabajo} onAbrirCarpeta={abrirCarpeta} onNuevo={() => setVerResultado(false)} />
        );
    } else {
        contenido = (
            <Formulario
                base={base}
                codigo={codigo}
                onLanzado={() => {
                    setVerResultado(true);
                    leerTrabajo();
                }}
            />
        );
    }

    return (
        <AdminLayout
            user={auth.user}
            header={
                <div className="flex items-center justify-between">
                    <h2 className="font-semibold text-xl text-gray-800 leading-tight">Recortar vídeos</h2>
                    {conexion === 'conectado' && (
                        <span className="inline-flex items-center gap-2 text-sm text-green-700">
                            <span className="h-2 w-2 rounded-full bg-green-500" /> Conectado a este PC
                            {version && <span className="text-gray-400">v{version}</span>}
                        </span>
                    )}
                </div>
            }
        >
            <Head title="Recortar vídeos" />
            <div className="py-12">
                <div className="max-w-5xl mx-auto sm:px-6 lg:px-8 space-y-6">
                    <Aviso>
                        Deja solo los rallies de un partido grabado con cámara fija. Todo el proceso se hace en este
                        ordenador; el vídeo no se sube a la web.
                    </Aviso>
                    {contenido}
                </div>
            </div>
        </AdminLayout>
    );
}
