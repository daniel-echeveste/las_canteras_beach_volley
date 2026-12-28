import { useEffect, useRef, useState } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import { AuthButton, AuthError, AuthInput, AuthLabel } from '@/Components/form';
import Guardado from './Guardado';

export const formatoPuntos = (n) => new Intl.NumberFormat('es-ES').format(n ?? 0);
const GENERO = { m: 'Ranking masculino', f: 'Ranking femenino' };

/** Ficha del ranking RFEVB (la guardada o un resultado de búsqueda). */
function Ficha({ nombre, puntos, puesto, genero, accion }) {
    return (
        <div className="flex items-center gap-3 rounded-xl border border-[#1CA9C9]/30 bg-[#1CA9C9]/[0.06] px-4 py-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#FFD369] text-xs font-black text-[#0D5C6E]">
                #{puesto}
            </div>
            <div className="min-w-0 flex-1">
                <div className="line-clamp-2 break-words text-sm font-bold leading-snug text-gray-900">{nombre}</div>
                <div className="text-xs text-gray-500">{GENERO[genero] || 'Ranking RFEVB'}</div>
            </div>
            <div className="text-right">
                <div className="text-base font-black text-[#0D5C6E]">{formatoPuntos(puntos)}</div>
                <div className="text-[11px] uppercase tracking-wide text-gray-500">puntos</div>
            </div>
            {accion}
        </div>
    );
}

export default function FederadoForm({ className = '' }) {
    const user = usePage().props.auth.user;
    const { data, setData, patch, processing, errors, recentlySuccessful } = useForm({
        federado: !!user.federado,
        rfevb_id: user.rfevb_id ?? null,
    });
    // Ficha elegida (para enseñarla antes de guardar)
    const [elegida, setElegida] = useState(
        user.rfevb_id
            ? { id: user.rfevb_id, nombre: user.rfevb_nombre, puntos: user.rfevb_puntos, puesto: user.rfevb_puesto, genero: user.rfevb_genero }
            : null,
    );
    const [buscando, setBuscando] = useState(!user.rfevb_id);
    const [q, setQ] = useState('');
    const [resultados, setResultados] = useState([]);
    const [cargando, setCargando] = useState(false);
    const [errorBusqueda, setErrorBusqueda] = useState('');
    const peticion = useRef(0);

    // Búsqueda en el ranking mientras se escribe (con una pequeña espera)
    useEffect(() => {
        const texto = q.trim();
        if (texto.length < 3) {
            setResultados([]);
            setCargando(false);
            return undefined;
        }
        setCargando(true);
        const n = ++peticion.current;
        const id = setTimeout(async () => {
            try {
                const r = await window.axios.get(route('federado.buscar'), { params: { q: texto } });
                if (n === peticion.current) {
                    setResultados(r.data.jugadores || []);
                    setErrorBusqueda('');
                }
            } catch {
                if (n === peticion.current) setErrorBusqueda('No se pudo consultar el ranking de la RFEVB. Prueba en un rato.');
            } finally {
                if (n === peticion.current) setCargando(false);
            }
        }, 350);
        return () => clearTimeout(id);
    }, [q]);

    const elegir = (j) => {
        setElegida(j);
        setData('rfevb_id', j.id);
        setBuscando(false);
        setQ('');
    };

    const quitar = () => {
        setElegida(null);
        setData('rfevb_id', null);
        setBuscando(true);
    };

    const submit = (e) => {
        e.preventDefault();
        patch(route('federado.update'), { preserveScroll: true });
    };

    return (
        <div className={className}>
            <form onSubmit={submit} className="space-y-5">
                <label className="flex items-center gap-3 cursor-pointer select-none">
                    <input
                        type="checkbox"
                        checked={data.federado}
                        onChange={(e) => setData('federado', e.target.checked)}
                        className="h-5 w-5 rounded border-gray-300 text-[#1CA9C9] focus:ring-[#1CA9C9]"
                    />
                    <span className="text-sm font-semibold text-gray-800">Soy jugador federado</span>
                </label>

                {data.federado && (
                    <div className="space-y-3">
                        {elegida && !buscando ? (
                            <Ficha
                                {...elegida}
                                accion={
                                    <button type="button" onClick={quitar} className="ml-1 text-xs font-semibold text-[#0D5C6E] hover:underline">
                                        Cambiar
                                    </button>
                                }
                            />
                        ) : (
                            <div>
                                <AuthLabel htmlFor="buscar-rfevb">Búscate en el ranking RFEVB</AuthLabel>
                                <AuthInput
                                    id="buscar-rfevb"
                                    type="search"
                                    value={q}
                                    onChange={(e) => setQ(e.target.value)}
                                    placeholder="Apellidos y nombre, p. ej. «García Lucía»"
                                    autoComplete="off"
                                />
                                {cargando && <p className="mt-2 text-xs text-gray-500">Buscando en el ranking…</p>}
                                {errorBusqueda && <p className="mt-2 text-sm text-red-600">{errorBusqueda}</p>}
                                {!cargando && q.trim().length >= 3 && !errorBusqueda && resultados.length === 0 && (
                                    <p className="mt-2 text-sm text-gray-500">
                                        No aparece nadie con ese nombre. Si aún no tienes puntos, puedes guardar sin enlazar ficha.
                                    </p>
                                )}
                                {resultados.length > 0 && (
                                    <ul className="mt-2 max-h-72 divide-y divide-gray-100 overflow-y-auto rounded-2xl border border-gray-200 bg-white">
                                        {resultados.map((j) => (
                                            <li key={`${j.genero}-${j.id}`}>
                                                <button
                                                    type="button"
                                                    onClick={() => elegir(j)}
                                                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-[#1CA9C9]/[0.06]"
                                                >
                                                    <span className="w-10 text-xs font-bold text-gray-400">#{j.puesto}</span>
                                                    <span className="min-w-0 flex-1">
                                                        <span className="block truncate text-sm font-semibold text-gray-900">{j.nombre}</span>
                                                        <span className="block text-xs text-gray-500">{GENERO[j.genero]}</span>
                                                    </span>
                                                    <span className="text-sm font-bold text-[#0D5C6E]">{formatoPuntos(j.puntos)} pts</span>
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                                {elegida && (
                                    <button type="button" onClick={() => setBuscando(false)} className="mt-2 text-xs font-semibold text-gray-500 hover:underline">
                                        Mantener {elegida.nombre}
                                    </button>
                                )}
                            </div>
                        )}
                        <AuthError message={errors.rfevb_id} />
                    </div>
                )}

                <div className="flex items-center gap-4">
                    <AuthButton full={false} disabled={processing}>
                        Guardar
                    </AuthButton>
                    {data.federado && !data.rfevb_id && (
                        <span className="text-xs text-gray-500">Se guardará como federado sin ficha enlazada.</span>
                    )}
                    <Guardado show={recentlySuccessful} />
                </div>
            </form>
        </div>
    );
}
