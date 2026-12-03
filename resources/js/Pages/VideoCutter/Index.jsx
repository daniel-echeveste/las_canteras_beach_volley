import React, { useCallback, useEffect, useRef, useState } from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import { Head } from '@inertiajs/react';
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

/** "7:30", "1:02:15.5" o "450" → segundos (null si no es válido). */
function leerTiempo(texto) {
    const t = String(texto || '').trim().replace(',', '.');
    if (!/^\d+(?:\.\d+)?(?::\d{1,2}(?:\.\d+)?){0,2}$/.test(t)) return null;
    return t.split(':').reduce((acc, parte) => acc * 60 + parseFloat(parte), 0);
}

function Resultado({ trabajo, base, codigo, version, onAbrirCarpeta, onAbrirClip, onNuevo }) {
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
            <Revision
                r={r}
                base={base}
                codigo={codigo}
                version={version}
                hayClips={hayClips}
                onAbrirClip={onAbrirClip}
            />
        </>
    );
}

// ----------------------------------------------------------------------------
// Revisión de los clips y envío de correcciones
// ----------------------------------------------------------------------------
function Revision({ r, base, codigo, version, hayClips, onAbrirClip }) {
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
            const msg = e.response?.data?.message || e.message || 'Error al enviar';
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
    } else if (ejecutando) {
        contenido = <Progreso trabajo={trabajo} onCancelar={cancelar} />;
    } else if (verResultado && trabajo && trabajo.estado !== 'inactivo') {
        contenido = (
            <Resultado
                trabajo={trabajo}
                base={base}
                codigo={codigo}
                version={version}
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
