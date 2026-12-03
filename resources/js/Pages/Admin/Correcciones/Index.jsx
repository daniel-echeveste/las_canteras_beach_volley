import React from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import { Head, Link, router } from '@inertiajs/react';

/*
 * Correcciones de los recortes automáticos que envían los usuarios (web/PC y
 * app Android). Cada una trae las señales del partido (no el vídeo) y las
 * marcas del usuario. «Descargar para entrenar» genera el ZIP que usa
 * aprender_correcciones.py en el repositorio recortar-voley.
 */

function formatoTiempo(seg) {
    const s = Math.max(0, Math.round(seg || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

function Dato({ etiqueta, valor }) {
    return (
        <div className="bg-gray-50 rounded-md p-3">
            <div className="text-xs text-gray-500">{etiqueta}</div>
            <div className="text-xl font-semibold text-gray-900">{valor}</div>
        </div>
    );
}

export default function Index({ auth, correcciones, totales, zipDisponible }) {
    const cambiarUso = (c) =>
        router.patch(route('admin.correcciones.update', c.id), { usar: !c.usar }, { preserveScroll: true });

    const borrar = (c) => {
        if (window.confirm(`¿Borrar la corrección #${c.id}? No se puede deshacer.`)) {
            router.delete(route('admin.correcciones.destroy', c.id), { preserveScroll: true });
        }
    };

    return (
        <AdminLayout
            user={auth.user}
            header={<h2 className="font-semibold text-xl text-gray-800 leading-tight">Correcciones del recorte</h2>}
        >
            <Head title="Correcciones del recorte" />
            <div className="py-12">
                <div className="max-w-7xl mx-auto sm:px-6 lg:px-8 space-y-6">
                    <div className="bg-white shadow-sm sm:rounded-lg p-6">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-5">
                            <Dato etiqueta="Correcciones recibidas" valor={totales.total} />
                            <Dato etiqueta="Marcadas para entrenar" valor={totales.usar} />
                            <Dato etiqueta="Clips que no eran punto" valor={totales.falsos} />
                            <Dato etiqueta="Puntos que faltaban" valor={totales.faltan} />
                        </div>
                        <div className="flex flex-wrap items-center gap-4">
                            {zipDisponible ? (
                                <a
                                    href={route('admin.correcciones.descargar')}
                                    className="inline-flex items-center px-4 py-2 bg-gray-800 rounded-md font-semibold text-xs text-white uppercase tracking-widest hover:bg-gray-700"
                                >
                                    Descargar para entrenar (ZIP)
                                </a>
                            ) : (
                                <span className="text-sm text-red-600">
                                    El servidor no tiene la extensión «zip» de PHP: actívala en Hostinger (Configuración
                                    de PHP).
                                </span>
                            )}
                            <p className="text-sm text-gray-600">
                                Después, en el PC: <code className="bg-gray-100 px-1 rounded">python aprender_correcciones.py lcbv-correcciones-….zip</code>{' '}
                                (informe) y, si mejora, añade <code className="bg-gray-100 px-1 rounded">--aplicar</code>.
                            </p>
                        </div>
                    </div>

                    <div className="bg-white shadow-sm sm:rounded-lg overflow-x-auto">
                        <table className="min-w-full text-sm">
                            <thead>
                                <tr className="text-left text-gray-500 border-b">
                                    <th className="py-3 px-4">#</th>
                                    <th className="py-3 px-4">Fecha</th>
                                    <th className="py-3 px-4">Origen</th>
                                    <th className="py-3 px-4">Partido</th>
                                    <th className="py-3 px-4">Correcciones</th>
                                    <th className="py-3 px-4">Comentario</th>
                                    <th className="py-3 px-4">Entrenar</th>
                                    <th className="py-3 px-4" />
                                </tr>
                            </thead>
                            <tbody>
                                {correcciones.data.length === 0 && (
                                    <tr>
                                        <td colSpan={8} className="py-8 px-4 text-center text-gray-500">
                                            Todavía no hay correcciones.
                                        </td>
                                    </tr>
                                )}
                                {correcciones.data.map((c) => (
                                    <tr key={c.id} className={`border-b ${c.usar ? '' : 'opacity-50'}`}>
                                        <td className="py-2 px-4 text-gray-500">{c.id}</td>
                                        <td className="py-2 px-4 whitespace-nowrap">{c.fecha}</td>
                                        <td className="py-2 px-4">
                                            <span
                                                className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${
                                                    c.origen === 'android' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'
                                                }`}
                                            >
                                                {c.origen === 'android' ? 'Android' : 'PC'}
                                            </span>
                                            <div className="text-xs text-gray-500 mt-0.5">
                                                {c.usuario || c.dispositivo || 'anónimo'}
                                                {c.version_app && ` · v${c.version_app}`}
                                            </div>
                                        </td>
                                        <td className="py-2 px-4 whitespace-nowrap">
                                            {c.n_rallies} clips · {formatoTiempo(c.duracion)}
                                            <div className="text-xs text-gray-500">{c.modo}</div>
                                        </td>
                                        <td className="py-2 px-4 whitespace-nowrap">
                                            <span className={c.n_falsos ? 'text-red-700 font-semibold' : 'text-gray-400'}>
                                                {c.n_falsos} falsos
                                            </span>
                                            {' · '}
                                            <span className={c.n_ajustes ? 'text-amber-700 font-semibold' : 'text-gray-400'}>
                                                {c.n_ajustes} ajustes
                                            </span>
                                            {' · '}
                                            <span className={c.n_faltan ? 'text-indigo-700 font-semibold' : 'text-gray-400'}>
                                                {c.n_faltan} faltaban
                                            </span>
                                        </td>
                                        <td className="py-2 px-4 max-w-xs text-gray-600">{c.comentario}</td>
                                        <td className="py-2 px-4">
                                            <input
                                                type="checkbox"
                                                checked={c.usar}
                                                onChange={() => cambiarUso(c)}
                                                className="rounded border-gray-300 text-indigo-600"
                                                title="Incluir al entrenar"
                                            />
                                        </td>
                                        <td className="py-2 px-4">
                                            <button onClick={() => borrar(c)} className="text-red-600 hover:underline text-xs">
                                                Borrar
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {correcciones.links.length > 3 && (
                            <div className="flex flex-wrap gap-1 p-4">
                                {correcciones.links.map((l, i) =>
                                    l.url ? (
                                        <Link
                                            key={i}
                                            href={l.url}
                                            preserveScroll
                                            className={`px-3 py-1 rounded text-sm ${l.active ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-700'}`}
                                            dangerouslySetInnerHTML={{ __html: l.label }}
                                        />
                                    ) : (
                                        <span
                                            key={i}
                                            className="px-3 py-1 rounded text-sm text-gray-400"
                                            dangerouslySetInnerHTML={{ __html: l.label }}
                                        />
                                    ),
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
