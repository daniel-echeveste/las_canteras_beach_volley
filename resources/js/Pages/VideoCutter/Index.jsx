import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from '@inertiajs/react';
import { PageShell, PageHero } from '@/Components/ui';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import DangerButton from '@/Components/DangerButton';
import Checkbox from '@/Components/Checkbox';
import axios from 'axios';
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
function Formulario({ base, codigo, version, onLanzado }) {
    const [video, setVideo] = useState('');
    const [salida, setSalida] = useState('');
    const [empiezaEn, setEmpiezaEn] = useState('');
    const [modo, setModo] = useState('auto');
    const [soloTiempos, setSoloTiempos] = useState(false);
    const [clips, setClips] = useState(true);
    const [highlights, setHighlights] = useState('');
    const [encuadre, setEncuadre] = useState('completo');
    const [titulo, setTitulo] = useState('');
    const [jugadores, setJugadores] = useState(false);
    const [cal, setCal] = useState(null);
    const [calOk, setCalOk] = useState(false);
    const [eligiendo, setEligiendo] = useState(null);
    const conJugadores = versionMinima(version, VERSION_JUGADORES);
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
                    highlights: highlights || undefined,
                    encuadre,
                    titulo: titulo.trim() || undefined,
                    jugadores: jugadores || undefined,
                    calibracion: jugadores ? cal : undefined,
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

                <OpcionesHighlights
                    formato={highlights}
                    setFormato={setHighlights}
                    encuadre={encuadre}
                    setEncuadre={setEncuadre}
                    titulo={titulo}
                    setTitulo={setTitulo}
                    opcional
                />

                {conJugadores && (
                    <div className="space-y-3">
                        <label className="flex items-start gap-2 text-sm text-gray-700">
                            <Checkbox
                                className="mt-0.5"
                                checked={jugadores}
                                onChange={(e) => setJugadores(e.target.checked)}
                            />
                            <span>
                                Analizar la posición de los jugadores (mapas de calor, metros recorridos)
                                <span className="block text-xs text-gray-500">
                                    Opcional: añade unos minutos (aprox. 1 min por cada 5 min de juego con tarjeta
                                    gráfica; más sin ella). Se puede hacer también después del recorte.
                                </span>
                            </span>
                        </label>
                        {jugadores && (
                            <div className="rounded-lg border border-gray-200 p-4">
                                <MarcarPista
                                    base={base}
                                    codigo={codigo}
                                    video={video}
                                    onCambio={(c, ok) => {
                                        setCal(c);
                                        setCalOk(ok);
                                    }}
                                />
                            </div>
                        )}
                    </div>
                )}

                {error && <Aviso tipo="error">{error}</Aviso>}

                <PrimaryButton disabled={!video || enviando || (jugadores && !calOk)}>
                    {enviando ? 'Iniciando…' : 'Recortar'}
                </PrimaryButton>
                {jugadores && !calOk && video && (
                    <p className="text-xs text-gray-500">Marca la pista para poder empezar (o quita el análisis de jugadores).</p>
                )}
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
        <Tarjeta
            titulo={
                { highlights: 'Montando el vídeo de mejores jugadas…', jugadores: 'Analizando a los jugadores…' }[
                    trabajo.tipo
                ] || 'Recortando…'
            }
        >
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

/** "7:30", "1:02:15.5" o "450" → segundos (null si no es válido). */
function leerTiempo(texto) {
    const t = String(texto || '').trim().replace(',', '.');
    if (!/^\d+(?:\.\d+)?(?::\d{1,2}(?:\.\d+)?){0,2}$/.test(t)) return null;
    return t.split(':').reduce((acc, parte) => acc * 60 + parseFloat(parte), 0);
}

function Resultado({ trabajo, base, codigo, version, logueado, onAbrirCarpeta, onAbrirClip, onNuevo, onLanzado }) {
    const r = trabajo.resultado;
    const [verLog, setVerLog] = useState(false);
    // Mientras se montan los highlights o se analiza a los jugadores (o si fallan), el recorte sigue a la vista
    const deHighlights = (trabajo.tipo === 'highlights' || trabajo.tipo === 'jugadores') && r;

    if ((trabajo.estado !== 'terminado' && !deHighlights) || !r) {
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
    const hayClips = !trabajo.parametros?.solo_tiempos && !trabajo.parametros?.sin_clips;
    return (
        <>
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
                <div className="flex flex-wrap gap-3">
                    <PrimaryButton onClick={onAbrirCarpeta}>Abrir carpeta</PrimaryButton>
                    <SecondaryButton onClick={onNuevo}>Recortar otro vídeo</SecondaryButton>
                </div>
            </Tarjeta>
            <Estadisticas base={base} codigo={codigo} version={version} r={r} />
            <PosicionJugadores base={base} codigo={codigo} version={version} trabajo={trabajo} onLanzado={onLanzado} />
            <Highlights base={base} codigo={codigo} version={version} trabajo={trabajo} onLanzado={onLanzado} />
            <Revision
                r={r}
                base={base}
                codigo={codigo}
                version={version}
                hayClips={hayClips}
                logueado={logueado}
                onAbrirClip={onAbrirClip}
            />
        </>
    );
}

// ----------------------------------------------------------------------------
// Revisión de los clips y envío de correcciones
// ----------------------------------------------------------------------------
function Revision({ r, base, codigo, version, hayClips, logueado, onAbrirClip }) {
    const [marcas, setMarcas] = useState(() => r.tramos.map(() => ({ estado: 'ok' })));
    const [ajustando, setAjustando] = useState(null);
    const [faltan, setFaltan] = useState([]);
    const [nuevoDesde, setNuevoDesde] = useState('');
    const [nuevoHasta, setNuevoHasta] = useState('');
    const [comentario, setComentario] = useState('');
    const [envio, setEnvio] = useState({ estado: 'listo', mensaje: '' });

    const marcar = (i, cambios) => setMarcas((m) => m.map((x, j) => (j === i ? { ...x, ...cambios } : x)));
    const nFalsos = marcas.filter((m) => m.estado === 'falso').length;
    const nAjustes = marcas.filter((m) => m.estado === 'ajustado').length;
    const hayCambios = nFalsos + nAjustes + faltan.length > 0 || comentario.trim();

    const anadirFalta = () => {
        const a = leerTiempo(nuevoDesde);
        const b = leerTiempo(nuevoHasta);
        if (a === null || b === null || b <= a) {
            setEnvio({ estado: 'listo', mensaje: 'Escribe el inicio y el fin del punto que falta, p. ej. 12:30 y 12:41.' });
            return;
        }
        setFaltan((f) => [...f, { inicio: a, fin: b }].sort((x, y) => x.inicio - y.inicio));
        setNuevoDesde('');
        setNuevoHasta('');
        setEnvio({ estado: 'listo', mensaje: '' });
    };

    const enviar = async () => {
        setEnvio({ estado: 'enviando', mensaje: '' });
        try {
            const res = await fetch(`${base}/trabajo/senales`, { headers: { 'X-Codigo': codigo || '' } });
            if (!res.ok) throw new Error('No se han podido leer las señales del recorte en este PC.');
            const senales = await res.blob();
            const datos = {
                version_app: version,
                modo: r.modo,
                duracion: r.duracion_original_s,
                empieza_en: r.empieza_en || 0,
                margenes: r.margenes || {},
                dispositivo: 'PC Windows',
                comentario: comentario.trim(),
                rallies: r.tramos.map((t, i) => {
                    const m = marcas[i];
                    const x = { inicio: t.inicio, fin: t.fin, confianza: t.confianza, estado: m.estado };
                    if (m.estado === 'ajustado') {
                        x.inicio_corregido = m.inicio;
                        x.fin_corregido = m.fin;
                    }
                    return x;
                }),
                faltan,
            };
            const fd = new FormData();
            fd.append('datos', JSON.stringify(datos));
            fd.append('senales', senales, 'senales.npz');
            const resp = await axios.post(route('video-cutter.correcciones'), fd);
            setEnvio({ estado: 'enviado', mensaje: resp.data?.mensaje || '¡Gracias!' });
        } catch (e) {
            const st = e.response?.status;
            const msg =
                st === 401 || st === 419
                    ? 'Inicia sesión para enviar correcciones (enlace de arriba) y vuelve a pulsar el botón.'
                    : st === 403
                    ? 'Confirma tu correo electrónico para poder enviar correcciones.'
                    : e.response?.data?.message || e.message || 'Error al enviar';
            setEnvio({ estado: 'listo', mensaje: msg });
        }
    };

    if (!r.senales) {
        return (
            <Tarjeta titulo="Revisar los clips">
                <Aviso tipo="alerta">
                    Para poder enviar correcciones, actualiza LCBV-Herramienta de Recorte a la última versión (botón
                    «Descargar instalador») y vuelve a recortar el vídeo.
                </Aviso>
            </Tarjeta>
        );
    }

    return (
        <Tarjeta titulo="Revisar los clips">
            <p className="text-sm text-gray-600 mb-4">
                ¿Algún clip no es un punto, empieza tarde o acaba pronto? Márcalo y envíanoslo: con tus correcciones
                el recorte automático mejora para todos. Los que no marques se consideran correctos.
            </p>
            <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                    <thead>
                        <tr className="text-left text-gray-500 border-b">
                            <th className="py-2 pr-3">#</th>
                            <th className="py-2 pr-3">Inicio</th>
                            <th className="py-2 pr-3">Fin</th>
                            <th className="py-2 pr-3">Duración</th>
                            <th className="py-2 pr-3">Confianza</th>
                            <th className="py-2 pr-3">Revisión</th>
                        </tr>
                    </thead>
                    <tbody>
                        {r.tramos.map((t, i) => {
                            const m = marcas[i];
                            const fondo =
                                m.estado === 'falso' ? 'bg-red-50' : m.estado === 'ajustado' ? 'bg-amber-50' : t.confianza < 0.6 ? 'bg-amber-50/40' : '';
                            return (
                                <React.Fragment key={i}>
                                    <tr className={`border-b ${fondo}`}>
                                        <td className="py-1.5 pr-3">{i + 1}</td>
                                        <td className={`py-1.5 pr-3 font-mono ${m.estado === 'falso' ? 'line-through text-gray-400' : ''}`}>
                                            {formatoHms(m.estado === 'ajustado' ? m.inicio : t.inicio)}
                                        </td>
                                        <td className={`py-1.5 pr-3 font-mono ${m.estado === 'falso' ? 'line-through text-gray-400' : ''}`}>
                                            {formatoHms(m.estado === 'ajustado' ? m.fin : t.fin)}
                                        </td>
                                        <td className="py-1.5 pr-3">{(t.fin - t.inicio).toFixed(1)} s</td>
                                        <td className="py-1.5 pr-3">{Math.round(t.confianza * 100)} %</td>
                                        <td className="py-1.5 pr-3">
                                            <div className="flex flex-wrap gap-1.5">
                                                {hayClips && (
                                                    <button
                                                        type="button"
                                                        onClick={() => onAbrirClip(i + 1)}
                                                        className="px-2 py-1 rounded border border-gray-300 text-xs hover:bg-gray-50"
                                                    >
                                                        ▶ Ver
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => marcar(i, { estado: m.estado === 'falso' ? 'ok' : 'falso' })}
                                                    className={`px-2 py-1 rounded text-xs border ${
                                                        m.estado === 'falso'
                                                            ? 'bg-red-600 border-red-600 text-white'
                                                            : 'border-gray-300 hover:bg-red-50'
                                                    }`}
                                                >
                                                    ✗ No es un punto
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setAjustando(ajustando === i ? null : i);
                                                        if (m.estado !== 'ajustado')
                                                            marcar(i, { estado: 'ajustado', inicio: t.inicio, fin: t.fin });
                                                    }}
                                                    className={`px-2 py-1 rounded text-xs border ${
                                                        m.estado === 'ajustado'
                                                            ? 'bg-amber-500 border-amber-500 text-white'
                                                            : 'border-gray-300 hover:bg-amber-50'
                                                    }`}
                                                >
                                                    ↔ Ajustar
                                                </button>
                                                {m.estado !== 'ok' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            marcar(i, { estado: 'ok' });
                                                            setAjustando(null);
                                                        }}
                                                        className="px-2 py-1 text-xs text-gray-500 underline"
                                                    >
                                                        deshacer
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                    {ajustando === i && m.estado === 'ajustado' && (
                                        <tr className="bg-amber-50 border-b">
                                            <td />
                                            <td colSpan={5} className="py-2 pr-3">
                                                <div className="flex flex-wrap items-center gap-2 text-sm">
                                                    <span className="text-gray-700">El punto va de</span>
                                                    <AjusteTiempo valor={m.inicio} onCambio={(v) => marcar(i, { inicio: v })} />
                                                    <span className="text-gray-700">a</span>
                                                    <AjusteTiempo valor={m.fin} onCambio={(v) => marcar(i, { fin: v })} />
                                                    <span className="text-xs text-gray-500">(tiempos del vídeo original)</span>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <div className="mt-6">
                <h4 className="font-semibold text-gray-900 mb-1">¿Falta algún punto?</h4>
                <p className="text-sm text-gray-600 mb-2">Indica dónde empieza y acaba en el vídeo original.</p>
                {faltan.length > 0 && (
                    <ul className="mb-2 text-sm space-y-1">
                        {faltan.map((f, i) => (
                            <li key={i} className="flex items-center gap-3">
                                <span className="font-mono">
                                    {formatoHms(f.inicio)} – {formatoHms(f.fin)}
                                </span>
                                <button
                                    type="button"
                                    className="text-xs text-red-600 underline"
                                    onClick={() => setFaltan((x) => x.filter((_, j) => j !== i))}
                                >
                                    quitar
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
                <div className="flex flex-wrap items-end gap-2">
                    <TextInput className="w-28" placeholder="Desde 12:30" value={nuevoDesde} onChange={(e) => setNuevoDesde(e.target.value)} />
                    <TextInput className="w-28" placeholder="Hasta 12:41" value={nuevoHasta} onChange={(e) => setNuevoHasta(e.target.value)} />
                    <SecondaryButton onClick={anadirFalta}>Añadir</SecondaryButton>
                </div>
            </div>

            <div className="mt-6">
                <InputLabel htmlFor="comentario" value="Comentario (opcional)" />
                <textarea
                    id="comentario"
                    rows={2}
                    maxLength={1000}
                    className="mt-1 block w-full border-gray-300 rounded-md shadow-sm text-sm focus:border-indigo-500 focus:ring-indigo-500"
                    placeholder="Ej. cámara detrás del fondo, partido sin árbitro, mucho viento…"
                    value={comentario}
                    onChange={(e) => setComentario(e.target.value)}
                />
            </div>

            {!logueado && envio.estado !== 'enviado' && (
                <div className="mt-5">
                    <Aviso tipo="alerta">
                        Para enviar correcciones necesitas una cuenta.{' '}
                        <a href={route('login')} target="_blank" rel="noopener" className="font-semibold underline">
                            Inicia sesión
                        </a>{' '}
                        o{' '}
                        <a href={route('register')} target="_blank" rel="noopener" className="font-semibold underline">
                            regístrate
                        </a>{' '}
                        (se abre en otra pestaña: tus marcas no se pierden) y después pulsa «Enviar».
                    </Aviso>
                </div>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-4">
                {envio.estado === 'enviado' ? (
                    <Aviso tipo="ok">{envio.mensaje}</Aviso>
                ) : (
                    <>
                        <PrimaryButton onClick={enviar} disabled={envio.estado === 'enviando'}>
                            {envio.estado === 'enviando'
                                ? 'Enviando…'
                                : hayCambios
                                ? `Enviar correcciones (${nFalsos} falsos, ${nAjustes} ajustes, ${faltan.length} faltan)`
                                : 'Están todos bien: enviar confirmación'}
                        </PrimaryButton>
                        {envio.mensaje && <span className="text-sm text-red-600">{envio.mensaje}</span>}
                    </>
                )}
            </div>
            <p className="text-xs text-gray-500 mt-3">
                Se envían las señales de movimiento y sonido que ha calculado el programa (unos 1-2 MB), los tiempos de
                los clips y tus marcas. <strong>Nunca se envía el vídeo</strong> ni ninguna imagen.
            </p>
        </Tarjeta>
    );
}

/** Campo de tiempo con botones de ±0,5 s. */
function AjusteTiempo({ valor, onCambio }) {
    const [texto, setTexto] = useState(formatoHms(valor));
    useEffect(() => setTexto(formatoHms(valor)), [valor]);
    const paso = (d) => onCambio(Math.max(0, Math.round((valor + d) * 10) / 10));
    return (
        <span className="inline-flex items-center gap-1">
            <button type="button" className="px-2 py-1 rounded border border-gray-300 bg-white text-xs" onClick={() => paso(-0.5)}>
                −0,5 s
            </button>
            <input
                className="w-24 border-gray-300 rounded-md text-sm font-mono py-1"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                onBlur={() => {
                    const v = leerTiempo(texto);
                    if (v === null) setTexto(formatoHms(valor));
                    else onCambio(v);
                }}
            />
            <button type="button" className="px-2 py-1 rounded border border-gray-300 bg-white text-xs" onClick={() => paso(0.5)}>
                +0,5 s
            </button>
        </span>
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
                así que esta página no funciona desde el móvil.
            </p>
            <p className="text-sm text-gray-600 mb-4">
                Abre esta misma página (<strong>Mi cuenta → Recortar vídeos</strong>) desde tu ordenador e inicia sesión
                con tu cuenta. Allí podrás descargar LCBV-Herramienta de Recorte y recortar tus partidos.
            </p>
            <a href={descargaUrl} className="text-sm text-indigo-600 underline">
                Enlace de descarga del programa (para Windows)
            </a>
            {/Android/i.test(navigator.userAgent) && (
                <div className="mt-5 rounded-lg border border-green-200 bg-green-50 p-4">
                    <p className="text-sm text-green-900 mb-2">
                        <strong>¿Tienes Android?</strong> Con la app <strong>LCBV-Autorrecorte</strong> puedes recortar
                        los partidos en el propio móvil, sin ordenador.
                    </p>
                    <a
                        href="https://play.google.com/store/apps/details?id=com.lascanterasbeachvolley.autorrecorte"
                        className="inline-flex items-center px-4 py-2 bg-green-700 rounded-md font-semibold text-xs text-white uppercase tracking-widest hover:bg-green-600"
                    >
                        Descargar en Google Play
                    </a>
                </div>
            )}
        </Tarjeta>
    );
}

// ----------------------------------------------------------------------------
// Estadísticas del partido y vídeo de mejores jugadas (agente 1.4.0 o posterior)
// ----------------------------------------------------------------------------
const VERSION_ESTADISTICAS = '1.4.0';
const COLOR_A = '#257de0';
const COLOR_B = '#f47230';
const COMO = [
    ['', '—'],
    ['ace', 'Ace'],
    ['ataque', 'Ataque'],
    ['bloqueo', 'Bloqueo'],
    ['error_saque', 'Error de saque rival'],
    ['error_ataque', 'Error de ataque rival'],
    ['error', 'Otro error rival'],
    ['otro', 'Otro'],
];

function versionMinima(v, minima) {
    const a = String(v || '0').split('.').map(Number);
    const b = minima.split('.').map(Number);
    for (let i = 0; i < 3; i++) {
        if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
    }
    return true;
}

function AvisoActualizar() {
    return (
        <Aviso tipo="alerta">
            Actualiza LCBV-Herramienta de Recorte a la última versión (botón «Descargar instalador») para tener
            estadísticas y vídeo de mejores jugadas.
        </Aviso>
    );
}

function OpcionesHighlights({ formato, setFormato, encuadre, setEncuadre, titulo, setTitulo, opcional = false }) {
    const opciones = [
        ...(opcional ? [['', 'No']] : []),
        ['vertical', 'Vertical 9:16'],
        ['horizontal', 'Horizontal 16:9'],
        ['ambos', 'Los dos'],
    ];
    return (
        <div className="space-y-3">
            <div>
                <span className="block text-sm font-medium text-gray-700">
                    Vídeo de mejores jugadas para redes{opcional && ' (opcional)'}
                </span>
                <div className="mt-1 inline-flex flex-wrap rounded-md border border-gray-300 overflow-hidden">
                    {opciones.map(([v, t]) => (
                        <button
                            key={v}
                            type="button"
                            onClick={() => setFormato(v)}
                            className={`px-3 py-1.5 text-sm border-r last:border-r-0 border-gray-300 ${
                                formato === v ? 'bg-indigo-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'
                            }`}
                        >
                            {t}
                        </button>
                    ))}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                    Elige solo las jugadas más largas e intensas. Vertical para Reels/TikTok/Shorts (máx. 60 s),
                    horizontal para YouTube (máx. 90 s).
                </p>
            </div>
            {formato && (
                <div className="grid sm:grid-cols-2 gap-4">
                    {formato !== 'horizontal' && (
                        <div>
                            <InputLabel htmlFor="encuadre" value="Encuadre vertical" />
                            <select
                                id="encuadre"
                                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm text-sm"
                                value={encuadre}
                                onChange={(e) => setEncuadre(e.target.value)}
                            >
                                <option value="completo">Toda la pista (fondo desenfocado)</option>
                                <option value="acercado">Más cerca, siguiendo la jugada</option>
                            </select>
                        </div>
                    )}
                    <div>
                        <InputLabel htmlFor="titulo-hl" value="Texto arriba (opcional)" />
                        <TextInput
                            id="titulo-hl"
                            className="mt-1 block w-full text-sm"
                            value={titulo}
                            maxLength={60}
                            placeholder="Ej. Open LCBV · Final"
                            onChange={(e) => setTitulo(e.target.value)}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}

function Cifra({ valor, etiqueta }) {
    return (
        <div className="rounded-lg bg-gray-50 px-3 py-2.5">
            <div className="text-xl font-semibold text-gray-900">{valor}</div>
            <div className="text-xs text-gray-500 leading-tight mt-0.5">{etiqueta}</div>
        </div>
    );
}

/** Barras con la duración de cada rally (color = quién ganó el punto, si se ha anotado). */
function GraficoRallies({ rallies, ganadores, equipos }) {
    const W = 900;
    const H = 180;
    const ml = 34;
    const mb = 20;
    const mt = 8;
    const n = rallies.length;
    if (!n) return null;
    const tope = Math.max(10, Math.ceil(Math.max(...rallies.map((f) => f.duracion)) / 10) * 10);
    const paso = (W - ml) / n;
    const ancho = Math.max(2, paso - 2);
    const y = (v) => mt + (H - mt - mb) * (1 - v / tope);
    const hayAnot = Object.keys(ganadores).length > 0;
    const lineas = [];
    for (let v = 0; v <= tope; v += tope <= 60 ? 10 : 20) lineas.push(v);
    return (
        <div>
            {hayAnot && (
                <div className="flex flex-wrap gap-4 text-xs text-gray-600 mb-1">
                    <span>
                        <span className="inline-block w-2.5 h-2.5 rounded-sm mr-1.5" style={{ background: COLOR_A }} />
                        Punto {equipos.A}
                    </span>
                    <span>
                        <span className="inline-block w-2.5 h-2.5 rounded-sm mr-1.5" style={{ background: COLOR_B }} />
                        Punto {equipos.B}
                    </span>
                    <span>
                        <span className="inline-block w-2.5 h-2.5 rounded-sm mr-1.5 bg-gray-300" />
                        Sin anotar
                    </span>
                </div>
            )}
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Duración de cada rally">
                {lineas.map((v) => (
                    <g key={v}>
                        <line x1={ml} x2={W} y1={y(v)} y2={y(v)} stroke="#e5e7eb" />
                        <text x={ml - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#6b7280">
                            {v}s
                        </text>
                    </g>
                ))}
                {rallies.map((f, k) => {
                    const g = ganadores[f.rally];
                    const color = g === 'A' ? COLOR_A : g === 'B' ? COLOR_B : hayAnot ? '#d1d5db' : COLOR_A;
                    const h = Math.max(1, y(0) - y(f.duracion));
                    const x = ml + k * paso + 1;
                    return (
                        <g key={f.rally}>
                            <title>
                                {`Rally ${f.rally} · ${formatoTiempo(f.inicio)} · ${f.duracion.toFixed(1)} s` +
                                    (f.toques != null ? ` · ${f.toques} toques` : '') +
                                    (g ? ` · punto ${equipos[g]}` : '')}
                            </title>
                            <rect x={ml + k * paso} y={mt} width={paso} height={H - mt - mb} fill="transparent" />
                            <rect x={x} y={y(0) - h} width={ancho} height={h} rx={Math.min(3, ancho / 2)} fill={color} />
                            {(n <= 40 || k % 5 === 4) && (
                                <text x={x + ancho / 2} y={H - 5} textAnchor="middle" fontSize="10" fill="#6b7280">
                                    {f.rally}
                                </text>
                            )}
                        </g>
                    );
                })}
            </svg>
        </div>
    );
}

function Estadisticas({ base, codigo, version, r }) {
    const [est, setEst] = useState(null);
    const [error, setError] = useState('');
    const [anotando, setAnotando] = useState(false);
    const [anot, setAnot] = useState(null);
    const [guardando, setGuardando] = useState(false);
    const compatible = versionMinima(version, VERSION_ESTADISTICAS);
    const archivo = r.estadisticas?.json;

    useEffect(() => {
        if (!compatible || !archivo) return;
        llamarAgente(base, '/trabajo/estadisticas', codigo)
            .then((e) => {
                setEst(e);
                setAnot(e.anotaciones || { equipos: { A: 'Equipo A', B: 'Equipo B' }, primer_saque: 'A', puntos: {} });
            })
            .catch((e) => setError(e.message));
    }, [base, codigo, compatible, archivo]);

    if (!compatible) {
        return (
            <Tarjeta titulo="Estadísticas del partido">
                <AvisoActualizar />
            </Tarjeta>
        );
    }
    if (!archivo) {
        return (
            <Tarjeta titulo="Estadísticas del partido">
                <Aviso>Vuelve a recortar el vídeo para ver sus estadísticas.</Aviso>
            </Tarjeta>
        );
    }
    if (!est) {
        return (
            <Tarjeta titulo="Estadísticas del partido">
                {error ? <Aviso tipo="error">{error}</Aviso> : <p className="text-sm text-gray-500">Cargando…</p>}
            </Tarjeta>
        );
    }

    const a = est.automaticas;
    const an = est.anotadas;
    const equipos = (est.anotaciones || anot)?.equipos || { A: 'Equipo A', B: 'Equipo B' };
    const ganadores = {};
    (an?.sets || []).forEach((s) => s.puntos.forEach((p) => (ganadores[p.rally] = p.ganador)));

    const cambiarPunto = (rally, campo, valor) =>
        setAnot((x) => ({
            ...x,
            puntos: { ...x.puntos, [rally]: { ...(x.puntos[rally] || {}), [campo]: valor } },
        }));

    const guardar = async () => {
        setGuardando(true);
        setError('');
        try {
            const e = await llamarAgente(base, '/trabajo/anotaciones', codigo, { method: 'POST', body: anot });
            setEst(e);
            setAnotando(false);
        } catch (e2) {
            setError(e2.message);
        } finally {
            setGuardando(false);
        }
    };
    const abrirInforme = () =>
        llamarAgente(base, '/abrir-archivo', codigo, { method: 'POST', body: { que: 'estadisticas' } }).catch((e) =>
            window.alert(e.message),
        );

    const pct = (v) => (v == null ? '—' : `${Math.round(v)} %`);
    const filasComparativa = [
        ['Puntos', 'puntos'],
        ['Side-out % (gana el punto recibiendo)', 'side_out_pct', pct],
        ['% de punto al saque', 'punto_saque_pct', pct],
        ['Aces', 'aces'],
        ['Errores de saque', 'errores_saque'],
        ['Puntos de ataque', 'puntos_ataque'],
        ['Puntos de bloqueo', 'puntos_bloqueo'],
        ['Errores de ataque', 'errores_ataque'],
        ['Errores cometidos (total)', 'errores_total'],
        ['Racha máxima', 'racha_max'],
        ['Mayor ventaja', 'ventaja_max'],
    ];

    return (
        <Tarjeta titulo="Estadísticas del partido">
            {an?.sets?.length > 0 && (
                <p className="mb-4 text-base">
                    <strong>{equipos.A}</strong>{' '}
                    {an.sets.map((s) => `${s.A}-${s.B}${s.ganador ? '' : ' (en juego)'}`).join(' · ')}{' '}
                    <strong>{equipos.B}</strong>
                </p>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                <Cifra valor={a.rallies} etiqueta="rallies" />
                <Cifra
                    valor={`${Math.round(a.juego_efectivo_pct)} %`}
                    etiqueta={`juego efectivo (${formatoTiempo(a.tiempo_juego_s)})`}
                />
                <Cifra valor={`${a.duracion_media_s.toFixed(1)} s`} etiqueta="duración media del rally" />
                <Cifra valor={`${a.duracion_maxima_s.toFixed(1)} s`} etiqueta={`rally más largo (nº ${a.rally_mas_largo})`} />
                {a.toques_media != null && (
                    <Cifra valor={a.toques_media.toFixed(1)} etiqueta="toques por rally (por el sonido)" />
                )}
                <Cifra valor={Math.round(a.rallies_por_hora)} etiqueta="rallies por hora" />
                {a.descanso_medio_s != null && (
                    <Cifra valor={`${Math.round(a.descanso_medio_s)} s`} etiqueta="descanso entre puntos" />
                )}
                {a.evolucion_tercios_s && (
                    <Cifra
                        valor={`${a.evolucion_tercios_s.map((v) => Math.round(v)).join('→')} s`}
                        etiqueta="duración media por tercios"
                    />
                )}
            </div>
            <GraficoRallies rallies={est.rallies} ganadores={ganadores} equipos={equipos} />

            {an && (
                <div className="overflow-x-auto mt-5">
                    <table className="min-w-full text-sm">
                        <thead>
                            <tr className="text-gray-500 border-b">
                                <th className="py-2 pr-3 text-left font-medium" />
                                <th className="py-2 px-3 text-right font-medium">{equipos.A}</th>
                                <th className="py-2 px-3 text-right font-medium">{equipos.B}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filasComparativa.map(([nombre, k, fmt]) => (
                                <tr key={k} className="border-b last:border-0">
                                    <td className="py-1.5 pr-3">{nombre}</td>
                                    <td className="py-1.5 px-3 text-right tabular-nums">{(fmt || String)(an.equipos.A[k])}</td>
                                    <td className="py-1.5 px-3 text-right tabular-nums">{(fmt || String)(an.equipos.B[k])}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <p className="text-xs text-gray-500 mt-2">
                        {an.puntos_anotados} puntos anotados · cambios de líder: {an.cambios_de_lider}
                    </p>
                </div>
            )}

            <div className="flex flex-wrap gap-3 mt-5">
                <SecondaryButton onClick={abrirInforme}>Abrir informe completo</SecondaryButton>
                <SecondaryButton onClick={() => setAnotando(!anotando)}>
                    {anotando ? 'Cerrar anotación' : an ? 'Editar quién gana cada punto' : 'Anotar quién gana cada punto'}
                </SecondaryButton>
            </div>
            {!an && !anotando && (
                <p className="text-xs text-gray-500 mt-2">
                    Indica quién gana cada punto (y cómo) para ver side-out, aces, errores, rachas y marcador.
                </p>
            )}
            {error && (
                <div className="mt-3">
                    <Aviso tipo="error">{error}</Aviso>
                </div>
            )}

            {anotando && anot && (
                <div className="mt-5 border-t pt-5">
                    <div className="grid sm:grid-cols-3 gap-4 mb-4">
                        {['A', 'B'].map((k) => (
                            <div key={k}>
                                <InputLabel value={`Equipo ${k}`} />
                                <TextInput
                                    className="mt-1 block w-full text-sm"
                                    value={anot.equipos[k]}
                                    maxLength={40}
                                    onChange={(e) => setAnot({ ...anot, equipos: { ...anot.equipos, [k]: e.target.value } })}
                                />
                            </div>
                        ))}
                        <div>
                            <InputLabel value="Saca primero" />
                            <select
                                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm text-sm"
                                value={anot.primer_saque || ''}
                                onChange={(e) => setAnot({ ...anot, primer_saque: e.target.value })}
                            >
                                <option value="A">{anot.equipos.A}</option>
                                <option value="B">{anot.equipos.B}</option>
                                <option value="">No lo sé</option>
                            </select>
                        </div>
                    </div>
                    <div className="overflow-x-auto max-h-[28rem] overflow-y-auto">
                        <table className="min-w-full text-sm">
                            <thead className="sticky top-0 bg-white">
                                <tr className="text-left text-gray-500 border-b">
                                    <th className="py-2 pr-3">#</th>
                                    <th className="py-2 pr-3">Inicio</th>
                                    <th className="py-2 pr-3">Punto para</th>
                                    <th className="py-2 pr-3">Cómo</th>
                                    <th className="py-2 pr-3">Jugador</th>
                                    <th className="py-2 pr-3">No es un punto</th>
                                </tr>
                            </thead>
                            <tbody>
                                {est.rallies.map((f) => {
                                    const p = anot.puntos[f.rally] || {};
                                    return (
                                        <tr key={f.rally} className={`border-b ${p.descartar ? 'opacity-50' : ''}`}>
                                            <td className="py-1.5 pr-3">{f.rally}</td>
                                            <td className="py-1.5 pr-3 font-mono">{formatoTiempo(f.inicio)}</td>
                                            <td className="py-1.5 pr-3 whitespace-nowrap">
                                                {['A', 'B'].map((k) => (
                                                    <button
                                                        key={k}
                                                        type="button"
                                                        onClick={() => cambiarPunto(f.rally, 'ganador', p.ganador === k ? '' : k)}
                                                        className="px-2 py-1 mr-1 rounded border text-xs"
                                                        style={
                                                            p.ganador === k
                                                                ? {
                                                                      background: k === 'A' ? COLOR_A : COLOR_B,
                                                                      borderColor: 'transparent',
                                                                      color: '#fff',
                                                                  }
                                                                : { borderColor: '#d1d5db' }
                                                        }
                                                    >
                                                        {anot.equipos[k]}
                                                    </button>
                                                ))}
                                            </td>
                                            <td className="py-1.5 pr-3">
                                                <select
                                                    className="border-gray-300 rounded-md text-xs py-1"
                                                    value={p.como || ''}
                                                    onChange={(e) => cambiarPunto(f.rally, 'como', e.target.value)}
                                                >
                                                    {COMO.map(([v, t]) => (
                                                        <option key={v} value={v}>
                                                            {t}
                                                        </option>
                                                    ))}
                                                </select>
                                            </td>
                                            <td className="py-1.5 pr-3">
                                                <input
                                                    className="w-28 border-gray-300 rounded-md text-xs py-1"
                                                    value={p.jugador || ''}
                                                    maxLength={40}
                                                    placeholder="(opcional)"
                                                    onChange={(e) => cambiarPunto(f.rally, 'jugador', e.target.value)}
                                                />
                                            </td>
                                            <td className="py-1.5 pr-3">
                                                <Checkbox
                                                    checked={Boolean(p.descartar)}
                                                    onChange={(e) => cambiarPunto(f.rally, 'descartar', e.target.checked)}
                                                />
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                        «Cómo» es desde el punto de vista del que gana el punto (p. ej. «Error de saque rival»). En los
                        errores, el jugador es el que falla. Quién saca se calcula solo.
                    </p>
                    <div className="mt-4">
                        <PrimaryButton onClick={guardar} disabled={guardando}>
                            {guardando ? 'Calculando…' : 'Guardar y calcular'}
                        </PrimaryButton>
                    </div>
                </div>
            )}
        </Tarjeta>
    );
}

function Highlights({ base, codigo, version, trabajo, onLanzado }) {
    const [formato, setFormato] = useState('vertical');
    const [encuadre, setEncuadre] = useState('completo');
    const [titulo, setTitulo] = useState('');
    const [maxSeg, setMaxSeg] = useState('');
    const [error, setError] = useState('');
    const [enviando, setEnviando] = useState(false);
    const compatible = versionMinima(version, VERSION_ESTADISTICAS);
    const hechos = trabajo.resultado?.highlights || [];
    const enCurso = trabajo.tipo === 'highlights' && trabajo.estado === 'ejecutando';
    const fallo = trabajo.tipo === 'highlights' && trabajo.estado === 'error';

    if (!compatible) {
        return (
            <Tarjeta titulo="Vídeo de mejores jugadas">
                <AvisoActualizar />
            </Tarjeta>
        );
    }

    const crear = async () => {
        setEnviando(true);
        setError('');
        try {
            await llamarAgente(base, '/trabajo/highlights', codigo, {
                method: 'POST',
                body: {
                    formato,
                    encuadre,
                    titulo: titulo.trim() || undefined,
                    max_segundos: maxSeg ? Number(maxSeg) : undefined,
                },
            });
            onLanzado();
        } catch (e) {
            setError(e.message);
        } finally {
            setEnviando(false);
        }
    };
    const abrir = (f) =>
        llamarAgente(base, '/abrir-archivo', codigo, { method: 'POST', body: { que: `highlights_${f}` } }).catch((e) =>
            window.alert(e.message),
        );

    return (
        <Tarjeta titulo="Vídeo de mejores jugadas">
            {hechos.length > 0 && (
                <div className="mb-5 space-y-2">
                    {hechos.map((h) => (
                        <div key={h.formato} className="flex flex-wrap items-center gap-3 rounded-md bg-gray-50 px-3 py-2">
                            <span className="text-sm">
                                <strong>{h.formato === 'vertical' ? 'Vertical 9:16' : 'Horizontal 16:9'}</strong> ·{' '}
                                {formatoTiempo(h.segundos)} · rallies {h.rallies.join(', ')}
                            </span>
                            <PrimaryButton onClick={() => abrir(h.formato)}>▶ Ver</PrimaryButton>
                        </div>
                    ))}
                    <p className="text-xs text-gray-500">Está en la carpeta de resultados, listo para subir a redes.</p>
                </div>
            )}
            {enCurso ? (
                <div>
                    <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                        <div
                            className="bg-indigo-600 h-3 transition-all duration-500"
                            style={{ width: `${trabajo.progreso || 0}%` }}
                        />
                    </div>
                    <p className="text-sm text-gray-600 mt-2">
                        {trabajo.mensaje || 'Montando…'} — {Math.round(trabajo.progreso || 0)} %
                    </p>
                </div>
            ) : (
                <div className="space-y-4 max-w-3xl">
                    <OpcionesHighlights
                        formato={formato}
                        setFormato={setFormato}
                        encuadre={encuadre}
                        setEncuadre={setEncuadre}
                        titulo={titulo}
                        setTitulo={setTitulo}
                    />
                    <div className="max-w-xs">
                        <InputLabel htmlFor="max-hl" value="Duración máxima en segundos (opcional)" />
                        <TextInput
                            id="max-hl"
                            type="number"
                            min="10"
                            max="600"
                            className="mt-1 block w-full text-sm"
                            value={maxSeg}
                            placeholder="60 vertical · 90 horizontal"
                            onChange={(e) => setMaxSeg(e.target.value)}
                        />
                    </div>
                    {fallo && <Aviso tipo="error">{trabajo.mensaje}</Aviso>}
                    {error && <Aviso tipo="error">{error}</Aviso>}
                    <PrimaryButton onClick={crear} disabled={enviando}>
                        {enviando ? 'Iniciando…' : hechos.length ? 'Crear otro' : 'Crear vídeo'}
                    </PrimaryButton>
                    <p className="text-xs text-gray-500">
                        Si has anotado quién gana cada punto, cada jugada lleva su rótulo («Ace · Pepe») y no salen los
                        clips marcados como «no es un punto».
                    </p>
                </div>
            )}
        </Tarjeta>
    );
}

// ----------------------------------------------------------------------------
// Posición de los jugadores (agente 1.5.0 o posterior): se marca la pista en un
// fotograma y el agente calcula mapas de calor y distancias durante los rallies
// ----------------------------------------------------------------------------
const VERSION_JUGADORES = '1.5.0';
// Orden recomendado: las líneas son lo más fácil (dos clics en cualquier parte de la línea)
const REFERENCIAS = [
    ['lineas', 'fondo_cerca', 'Línea de fondo cercana'],
    ['lineas', 'lateral_izq', 'Lateral izquierda'],
    ['lineas', 'lateral_der', 'Lateral derecha'],
    ['lineas', 'red', 'Red (a ras de suelo, de poste a poste)'],
    ['lineas', 'fondo_lejos', 'Línea de fondo lejana'],
    ['puntos', 'esquina_cerca_izq', 'Esquina cercana izquierda'],
    ['puntos', 'esquina_cerca_der', 'Esquina cercana derecha'],
    ['puntos', 'esquina_lejos_izq', 'Esquina lejana izquierda'],
    ['puntos', 'esquina_lejos_der', 'Esquina lejana derecha'],
    ['puntos', 'red_izq', 'Red con la lateral izquierda'],
    ['puntos', 'red_der', 'Red con la lateral derecha'],
    ['puntos', 'poste_izq', 'Base del poste izquierdo'],
    ['puntos', 'poste_der', 'Base del poste derecho'],
];
const CAL_VACIA = { puntos: {}, lineas: {} };

function contarReferencias(cal) {
    return (
        Object.keys(cal?.puntos || {}).length +
        Object.values(cal?.lineas || {}).filter((l) => Array.isArray(l) && l.length === 2).length
    );
}

/**
 * Marcar la pista sobre un fotograma del vídeo. Alrededor de la imagen hay un
 * margen gris para poder marcar esquinas que quedan fuera del encuadre.
 * onCambio(cal, valida) se llama cada vez que cambia.
 */
function MarcarPista({ base, codigo, video, inicial, onCambio }) {
    const [foto, setFoto] = useState(null);
    const [cargando, setCargando] = useState(false);
    const [error, setError] = useState('');
    const [cal, setCal] = useState(inicial || CAL_VACIA);
    const [activa, setActiva] = useState(0);
    const [pendiente, setPendiente] = useState(null); // primer clic de una línea
    const [dibujo, setDibujo] = useState(null);
    const [estadoCal, setEstadoCal] = useState({ tipo: '', texto: '' });
    const svgRef = useRef(null);

    const cargar = useCallback(
        async (t) => {
            setCargando(true);
            setError('');
            try {
                setFoto(await llamarAgente(base, '/fotograma', codigo, { method: 'POST', body: { video, t } }));
            } catch (e) {
                setError(e.message);
            } finally {
                setCargando(false);
            }
        },
        [base, codigo, video],
    );

    useEffect(() => {
        if (video) cargar(undefined);
    }, [video, cargar]);

    // Comprobar la calibración con el agente (y dibujar la pista encima)
    const n = contarReferencias(cal);
    useEffect(() => {
        if (!video) return undefined;
        if (n < 4) {
            setDibujo(null);
            setEstadoCal({ tipo: '', texto: `Marca al menos 4 referencias (llevas ${n}).` });
            onCambio(cal, false);
            return undefined;
        }
        let vigente = true;
        const id = setTimeout(async () => {
            try {
                const r = await llamarAgente(base, '/calibrar', codigo, {
                    method: 'POST',
                    body: { video, calibracion: cal },
                });
                if (!vigente) return;
                setDibujo(r.dibujo);
                setEstadoCal({
                    tipo: 'ok',
                    texto: 'Pista situada. Comprueba que las líneas dibujadas coinciden con las de la arena.',
                });
                onCambio(cal, true);
            } catch (e) {
                if (!vigente) return;
                setDibujo(null);
                setEstadoCal({ tipo: 'error', texto: e.message });
                onCambio(cal, false);
            }
        }, 350);
        return () => {
            vigente = false;
            clearTimeout(id);
        };
        // onCambio cambia en cada render del padre: no es una dependencia real
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cal, video, base, codigo]);

    if (!video) return <p className="text-sm text-gray-500">Elige primero el vídeo.</p>;

    const W = 1000;
    const H = foto ? Math.round((W * foto.alto) / foto.ancho) : 562;
    const mx = W * 0.15;
    const my = H * 0.15;
    const [tipoRef, claveRef] = REFERENCIAS[activa];

    const siguiente = (nueva) => {
        for (let k = 1; k <= REFERENCIAS.length; k++) {
            const i = (activa + k) % REFERENCIAS.length;
            const [t, c] = REFERENCIAS[i];
            if (!nueva[t][c]) {
                setActiva(i);
                return;
            }
        }
    };

    const clic = (e) => {
        const svg = svgRef.current;
        if (!svg || !foto) return;
        const pt = svg.createSVGPoint();
        pt.x = e.clientX;
        pt.y = e.clientY;
        const p = pt.matrixTransform(svg.getScreenCTM().inverse());
        const q = [Number((p.x / W).toFixed(4)), Number((p.y / H).toFixed(4))];
        if (tipoRef === 'puntos') {
            const nueva = { ...cal, puntos: { ...cal.puntos, [claveRef]: q } };
            setCal(nueva);
            siguiente(nueva);
        } else if (!pendiente) {
            setPendiente(q);
        } else {
            const nueva = { ...cal, lineas: { ...cal.lineas, [claveRef]: [pendiente, q] } };
            setPendiente(null);
            setCal(nueva);
            siguiente(nueva);
        }
    };

    const quitar = (t, c) => {
        const copia = { ...cal[t] };
        delete copia[c];
        setCal({ ...cal, [t]: copia });
    };

    const X = (v) => v * W;
    const Y = (v) => v * H;
    const marcas = [];
    Object.entries(cal.lineas || {}).forEach(([c, [a, b]]) =>
        marcas.push(
            <g key={`l-${c}`}>
                <line x1={X(a[0])} y1={Y(a[1])} x2={X(b[0])} y2={Y(b[1])} stroke="#4f46e5" strokeWidth="4" />
                {[a, b].map((p, i) => (
                    <circle key={i} cx={X(p[0])} cy={Y(p[1])} r="7" fill="#4f46e5" stroke="#fff" strokeWidth="2" />
                ))}
            </g>,
        ),
    );
    Object.entries(cal.puntos || {}).forEach(([c, p]) =>
        marcas.push(<circle key={`p-${c}`} cx={X(p[0])} cy={Y(p[1])} r="9" fill="#4f46e5" stroke="#fff" strokeWidth="2.5" />),
    );

    return (
        <div className="space-y-3">
            <p className="text-sm text-gray-600">
                Marca dónde está la pista para pasar las posiciones a metros. Elige una referencia y haz clic en la
                imagen: las <strong>líneas</strong> son lo más fácil (dos clics en cualquier parte de la línea, no hace
                falta que sean los extremos). Con <strong>4 referencias</strong> basta; si una esquina queda fuera del
                encuadre, márcala en el borde gris.
            </p>
            <div className="flex flex-wrap gap-1.5">
                {REFERENCIAS.map(([t, c, nombre], i) => {
                    const hecha = Boolean(cal[t]?.[c]);
                    return (
                        <span key={c} className="inline-flex">
                            <button
                                type="button"
                                onClick={() => {
                                    setActiva(i);
                                    setPendiente(null);
                                }}
                                className={`px-2.5 py-1 text-xs border ${hecha ? 'rounded-l-full' : 'rounded-full'} ${
                                    i === activa
                                        ? 'bg-indigo-600 text-white border-indigo-600'
                                        : hecha
                                          ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                          : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                                }`}
                            >
                                {hecha && '✓ '}
                                {nombre}
                            </button>
                            {hecha && (
                                <button
                                    type="button"
                                    title="Quitar"
                                    onClick={() => quitar(t, c)}
                                    className="px-1.5 text-xs border border-l-0 rounded-r-full border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
                                >
                                    ×
                                </button>
                            )}
                        </span>
                    );
                })}
            </div>
            <p className="text-sm font-medium text-indigo-700">
                {tipoRef === 'lineas'
                    ? pendiente
                        ? `«${REFERENCIAS[activa][2]}»: haz clic en otro punto de la misma línea.`
                        : `«${REFERENCIAS[activa][2]}»: haz clic en un punto de la línea.`
                    : `«${REFERENCIAS[activa][2]}»: haz clic en ese punto.`}
            </p>
            <div className="relative rounded-md overflow-hidden bg-gray-300">
                {foto ? (
                    <svg
                        ref={svgRef}
                        viewBox={`${-mx} ${-my} ${W + 2 * mx} ${H + 2 * my}`}
                        className="w-full cursor-crosshair select-none block"
                        onClick={clic}
                        role="img"
                        aria-label="Fotograma del vídeo para marcar la pista"
                    >
                        <image href={foto.imagen} x="0" y="0" width={W} height={H} />
                        <rect x="0" y="0" width={W} height={H} fill="none" stroke="#9ca3af" strokeWidth="2" />
                        {dibujo?.map((s, i) => (
                            <line
                                key={i}
                                x1={X(s.a[0])}
                                y1={Y(s.a[1])}
                                x2={X(s.b[0])}
                                y2={Y(s.b[1])}
                                stroke={s.tipo === 'red' ? '#facc15' : '#ffffff'}
                                strokeWidth={s.tipo === 'guia' ? 1.2 : 3}
                                strokeDasharray={s.tipo === 'guia' ? '6 6' : undefined}
                                opacity={s.tipo === 'guia' ? 0.7 : 0.95}
                                pointerEvents="none"
                            />
                        ))}
                        {marcas}
                        {pendiente && (
                            <circle cx={X(pendiente[0])} cy={Y(pendiente[1])} r="7" fill="#f59e0b" stroke="#fff" strokeWidth="2" />
                        )}
                    </svg>
                ) : (
                    <div className="aspect-video flex items-center justify-center text-sm text-gray-600">
                        {cargando ? 'Leyendo un fotograma del vídeo…' : ''}
                    </div>
                )}
                {foto && cargando && (
                    <div className="absolute inset-0 bg-white/50 flex items-center justify-center text-sm">Cargando…</div>
                )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
                <SecondaryButton
                    disabled={!foto || cargando}
                    onClick={() => cargar(foto ? (foto.t + 45) % Math.max(foto.duracion, 1) : undefined)}
                >
                    Otro fotograma
                </SecondaryButton>
                {foto?.ultima && (
                    <SecondaryButton onClick={() => setCal(foto.ultima)}>Usar la del último partido</SecondaryButton>
                )}
                <SecondaryButton
                    disabled={n === 0}
                    onClick={() => {
                        setCal(CAL_VACIA);
                        setPendiente(null);
                        setActiva(0);
                    }}
                >
                    Borrar marcas
                </SecondaryButton>
            </div>
            {error && <Aviso tipo="error">{error}</Aviso>}
            {estadoCal.texto && (
                <Aviso tipo={estadoCal.tipo === 'ok' ? 'ok' : estadoCal.tipo === 'error' ? 'error' : 'info'}>
                    {estadoCal.texto}
                </Aviso>
            )}
            <p className="text-xs text-gray-500">
                Funciona mejor con la cámara alta (trípode de 2-3 m o más) y toda la pista a la vista. Con la cámara a
                ras de suelo la parte lejana se ve muy aplastada y las posiciones allí son menos precisas.
            </p>
        </div>
    );
}

/** Mapa de calor de medio campo visto por el jugador: red arriba, su fondo abajo. */
function MapaCalor({ calor, titulo }) {
    const v = calor.valores;
    const filas = v.length;
    const cols = v[0].length;
    const c = 22;
    const ml = 8;
    const mt = 16;
    const W = ml * 2 + cols * c;
    const H = mt + filas * c + 18;
    const tope = Math.max(...v.flat(), 0.0001);
    const X = (x) => ml + (x - calor.x0) * c;
    const Y = (y) => mt + (calor.y0 + filas - y) * c;
    return (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[18rem]" role="img" aria-label={titulo}>
            {v.map((fila, i) =>
                fila.map((val, j) =>
                    val > 0 ? (
                        <rect
                            key={`${i}-${j}`}
                            x={X(calor.x0 + j) + 1}
                            y={Y(calor.y0 + i + 1) + 1}
                            width={c - 2}
                            height={c - 2}
                            rx="3"
                            fill={COLOR_A}
                            fillOpacity={0.12 + (0.88 * val) / tope}
                        >
                            <title>{`${val.toFixed(1)} % del tiempo`}</title>
                        </rect>
                    ) : null,
                ),
            )}
            <rect x={X(0)} y={Y(8)} width={8 * c} height={8 * c} fill="none" stroke="#6b7280" strokeWidth="1.5" />
            <line x1={X(-0.8)} x2={X(8.8)} y1={Y(8)} y2={Y(8)} stroke="#111827" strokeWidth="3" />
            <text x={X(4)} y={Y(8) - 4} textAnchor="middle" fontSize="11" fill="#6b7280">
                Red
            </text>
            <text x={X(4)} y={Y(0) + 13} textAnchor="middle" fontSize="11" fill="#6b7280" stroke="#fff" strokeWidth="3" paintOrder="stroke">
                Fondo
            </text>
        </svg>
    );
}

function LeyendaCalor() {
    return (
        <div className="flex items-center gap-2 text-xs text-gray-500">
            <span>Menos tiempo</span>
            <span
                className="inline-block h-2.5 w-24 rounded-sm"
                style={{ background: `linear-gradient(to right, ${COLOR_A}1f, ${COLOR_A})` }}
            />
            <span>Más tiempo</span>
        </div>
    );
}

function PosicionJugadores({ base, codigo, version, trabajo, onLanzado }) {
    const r = trabajo.resultado;
    const [pos, setPos] = useState(null);
    const [cargado, setCargado] = useState(false);
    const [marcando, setMarcando] = useState(false);
    const [cal, setCal] = useState(null);
    const [calOk, setCalOk] = useState(false);
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState('');
    const compatible = versionMinima(version, VERSION_JUGADORES);
    const enCurso = trabajo.tipo === 'jugadores' && trabajo.estado === 'ejecutando';
    const fallo = trabajo.tipo === 'jugadores' && trabajo.estado === 'error';
    const clave = `${r.estadisticas?.json}|${r.jugadores?.json}|${r.jugadores?.segundos}`;

    useEffect(() => {
        if (!compatible || !r.estadisticas?.json || enCurso) return;
        llamarAgente(base, '/trabajo/estadisticas', codigo)
            .then((e) => setPos(e.posicion || null))
            .catch(() => setPos(null))
            .finally(() => setCargado(true));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [base, codigo, compatible, clave, enCurso]);

    if (!compatible || !r.estadisticas?.json) return null;

    const lanzar = async () => {
        setEnviando(true);
        setError('');
        try {
            await llamarAgente(base, '/trabajo/jugadores', codigo, { method: 'POST', body: { calibracion: cal } });
            setMarcando(false);
            onLanzado();
        } catch (e) {
            setError(e.message);
        } finally {
            setEnviando(false);
        }
    };

    let cuerpo;
    if (enCurso) {
        cuerpo = (
            <div>
                <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                    <div className="bg-indigo-600 h-3 transition-all duration-500" style={{ width: `${trabajo.progreso || 0}%` }} />
                </div>
                <p className="text-sm text-gray-600 mt-2">
                    {trabajo.mensaje || 'Analizando…'} — {Math.round(trabajo.progreso || 0)} %
                </p>
            </div>
        );
    } else if (pos && !marcando) {
        const porId = Object.fromEntries(pos.jugadores.map((j) => [j.id, j]));
        const fiables = pos.jugadores.filter((j) => j.fiable);
        cuerpo = (
            <div className="space-y-5">
                <p className="text-sm text-gray-600">
                    Posiciones durante los rallies, vistas desde el campo de cada pareja (la red arriba).
                    {pos.calidad_pct < 50 &&
                        ` Solo en el ${Math.round(pos.calidad_pct)} % del tiempo se ve a los 4 a la vez (alguno fuera de la imagen o tapado): las cifras cuentan el tiempo en que se le ve.`}
                </p>
                <div className="grid sm:grid-cols-2 gap-5">
                    {pos.parejas.map((p) => (
                        <div key={p.id} className="rounded-lg border border-gray-200 p-4">
                            <div className="flex items-center gap-2 mb-1">
                                {p.jugadores.map((id) =>
                                    porId[id]?.miniatura ? (
                                        <img key={id} src={porId[id].miniatura} alt="" className="h-12 w-6 rounded object-cover" />
                                    ) : null,
                                )}
                                <span className="font-semibold">Pareja {p.id}</span>
                            </div>
                            <p className="text-xs text-gray-500 mb-2">
                                {Math.round(p.distancia_por_rally_m)} m por rally entre los dos
                                {p.separacion_media_m != null && ` · ${p.separacion_media_m.toFixed(1)} m de separación`}
                                {p.cerca_red_pct != null && ` · ${Math.round(p.cerca_red_pct)} % cerca de la red`}
                            </p>
                            <MapaCalor calor={p.calor} titulo={`Mapa de calor de la pareja ${p.id}`} />
                            {!p.fiable && (
                                <p className="text-xs text-amber-700 mt-2">
                                    Los dos se parecen demasiado (misma ropa) para separarlos con seguridad: sus cifras
                                    individuales son orientativas.
                                </p>
                            )}
                        </div>
                    ))}
                </div>
                <LeyendaCalor />
                <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                        <thead>
                            <tr className="text-gray-500 border-b">
                                <th className="py-2 pr-3 text-left font-medium">Jugador</th>
                                <th className="py-2 px-3 text-right font-medium">Pareja</th>
                                <th className="py-2 px-3 text-right font-medium">Distancia</th>
                                <th className="py-2 px-3 text-right font-medium">Por rally</th>
                                <th className="py-2 px-3 text-right font-medium">Cerca de la red</th>
                                <th className="py-2 px-3 text-right font-medium">Dist. media a la red</th>
                                <th className="py-2 px-3 text-right font-medium">Tiempo visto</th>
                            </tr>
                        </thead>
                        <tbody>
                            {pos.jugadores.map((j) => (
                                <tr key={j.id} className="border-b last:border-0">
                                    <td className="py-1.5 pr-3 whitespace-nowrap">
                                        {j.miniatura && (
                                            <img src={j.miniatura} alt="" className="inline-block h-10 w-5 rounded object-cover mr-2 align-middle" />
                                        )}
                                        {j.nombre}
                                        {!j.fiable && ' *'}
                                    </td>
                                    <td className="py-1.5 px-3 text-right">{j.pareja}</td>
                                    <td className="py-1.5 px-3 text-right tabular-nums">{Math.round(j.distancia_m)} m</td>
                                    <td className="py-1.5 px-3 text-right tabular-nums">{j.distancia_por_rally_m.toFixed(1)} m</td>
                                    <td className="py-1.5 px-3 text-right tabular-nums">
                                        {j.cerca_red_pct == null ? '—' : `${Math.round(j.cerca_red_pct)} %`}
                                    </td>
                                    <td className="py-1.5 px-3 text-right tabular-nums">
                                        {j.distancia_red_media_m == null ? '—' : `${j.distancia_red_media_m.toFixed(1)} m`}
                                    </td>
                                    <td className="py-1.5 px-3 text-right tabular-nums">{formatoTiempo(j.segundos)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {pos.jugadores.some((j) => !j.fiable) && (
                        <p className="text-xs text-gray-500 mt-2">
                            * Orientativo: no se distingue con seguridad a este jugador de su compañero.
                        </p>
                    )}
                </div>
                {fiables.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        {fiables.map((j) => (
                            <div key={j.id}>
                                <p className="text-sm font-medium mb-1">{j.nombre}</p>
                                <MapaCalor calor={j.calor} titulo={`Mapa de calor de ${j.nombre}`} />
                            </div>
                        ))}
                    </div>
                )}
                <p className="text-xs text-gray-500">
                    Análisis en {formatoTiempo(pos.segundos_analisis)} · {pos.proveedor === 'CPU' ? 'procesador' : 'tarjeta gráfica'}.
                    Los jugadores se numeran por orden de aparición; la pareja 1 es la que empieza en el lado cercano.
                </p>
                <SecondaryButton
                    onClick={() => {
                        setCal(trabajo.parametros?.calibracion || null);
                        setMarcando(true);
                    }}
                >
                    Corregir la pista y repetir
                </SecondaryButton>
            </div>
        );
    } else if (cargado || marcando) {
        cuerpo = marcando ? (
            <div className="space-y-4">
                <MarcarPista
                    base={base}
                    codigo={codigo}
                    video={trabajo.parametros?.video}
                    inicial={cal || trabajo.parametros?.calibracion}
                    onCambio={(c, ok) => {
                        setCal(c);
                        setCalOk(ok);
                    }}
                />
                <div className="flex flex-wrap gap-3">
                    <PrimaryButton onClick={lanzar} disabled={!calOk || enviando}>
                        {enviando ? 'Iniciando…' : 'Analizar jugadores'}
                    </PrimaryButton>
                    <SecondaryButton onClick={() => setMarcando(false)}>Cancelar</SecondaryButton>
                </div>
            </div>
        ) : (
            <div className="space-y-3">
                <p className="text-sm text-gray-600">
                    Mapas de calor de cada pareja y jugador, metros recorridos y tiempo cerca de la red. Se marcan las
                    líneas de la pista en un fotograma y el análisis tarda unos minutos (solo se miran los rallies).
                </p>
                {r.jugadores?.error && <Aviso tipo="error">{r.jugadores.error}</Aviso>}
                <PrimaryButton onClick={() => setMarcando(true)}>Analizar la posición de los jugadores</PrimaryButton>
            </div>
        );
    } else {
        cuerpo = <p className="text-sm text-gray-500">Cargando…</p>;
    }

    return (
        <Tarjeta titulo="Posición de los jugadores">
            {cuerpo}
            {fallo && !enCurso && (
                <div className="mt-3">
                    <Aviso tipo="error">{trabajo.mensaje}</Aviso>
                </div>
            )}
            {error && (
                <div className="mt-3">
                    <Aviso tipo="error">{error}</Aviso>
                </div>
            )}
        </Tarjeta>
    );
}

/**
 * La herramienta en sí, sin la cabecera ni el marco de la página: se usa en
 * esta página y dentro de la experiencia 3D (/webgl/exp6, lugar "Herramienta").
 * onEstado recibe { conexion, version } cada vez que cambian.
 */
export function HerramientaRecorte({ auth, agente, onEstado }) {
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
    const abrirClip = (n) =>
        llamarAgente(base, '/abrir-clip', codigo, { method: 'POST', body: { n } }).catch((e) => window.alert(e.message));

    let contenido;
    if (enMovil) {
        contenido = <EnMovil descargaUrl={agente.descargaUrl} />;
    } else if (conexion === 'comprobando') {
        contenido = <Tarjeta>Buscando LCBV-Herramienta de Recorte en este ordenador…</Tarjeta>;
    } else if (conexion === 'sin-agente') {
        contenido = <SinAgente descargaUrl={agente.descargaUrl} onReintentar={comprobar} />;
    } else if (conexion === 'sin-emparejar') {
        contenido = <Emparejar onEmparejar={emparejar} error={errorCodigo} />;
    } else if (ejecutando && !((trabajo.tipo === 'highlights' || trabajo.tipo === 'jugadores') && verResultado)) {
        contenido = <Progreso trabajo={trabajo} onCancelar={cancelar} />;
    } else if (verResultado && trabajo && trabajo.estado !== 'inactivo') {
        contenido = (
            <Resultado
                trabajo={trabajo}
                base={base}
                codigo={codigo}
                version={version}
                logueado={Boolean(auth?.user)}
                onLanzado={leerTrabajo}
                onAbrirCarpeta={abrirCarpeta}
                onAbrirClip={abrirClip}
                onNuevo={() => setVerResultado(false)}
            />
        );
    } else {
        contenido = (
            <Formulario
                base={base}
                codigo={codigo}
                version={version}
                onLanzado={() => {
                    setVerResultado(true);
                    leerTrabajo();
                }}
            />
        );
    }

    useEffect(() => {
        onEstado?.({ conexion, version });
    }, [conexion, version]); // eslint-disable-line react-hooks/exhaustive-deps

    return <div className="space-y-6">{contenido}</div>;
}

export default function Index({ auth, agente }) {
    const [{ conexion, version }, setEstado] = useState({ conexion: 'comprobando', version: '' });
    const usuario = auth?.user;
    return (
        <PageShell title="Recortar vídeos - Las Canteras Beach Volley">
            <PageHero
                compact
                eyebrow="Herramienta gratuita"
                title="Recortar vídeos"
                subtitle="Deja solo los rallies de un partido grabado con cámara fija. Todo el proceso se hace en tu ordenador: el vídeo no se sube a la web."
                aside={
                    <div className="flex flex-col items-start lg:items-end gap-3 text-sm text-white/80">
                        {conexion === 'conectado' && (
                            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 font-semibold text-white">
                                <span className="h-2 w-2 rounded-full bg-green-400" /> Conectado a este PC
                                {version && <span className="text-white/60">v{version}</span>}
                            </span>
                        )}
                        {usuario ? (
                            <span className="flex flex-wrap gap-x-3 gap-y-1">
                                <span>Hola, {usuario.name}</span>
                                {usuario.role === 'admin' && (
                                    <Link href={route('dashboard')} className="underline hover:text-white">
                                        Panel
                                    </Link>
                                )}
                                <Link href={route('profile.edit')} className="underline hover:text-white">
                                    Perfil
                                </Link>
                                <Link href={route('logout')} method="post" as="button" className="underline hover:text-white">
                                    Salir
                                </Link>
                            </span>
                        ) : (
                            <Link href={route('login')} className="underline hover:text-white">
                                Iniciar sesión
                            </Link>
                        )}
                    </div>
                }
            />
            <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
                <HerramientaRecorte auth={auth} agente={agente} onEstado={setEstado} />
            </main>
        </PageShell>
    );
}
