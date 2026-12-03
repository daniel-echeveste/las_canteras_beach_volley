import React from 'react';
import { Link } from '@inertiajs/react';
import Dropdown from '@/Components/Dropdown';
import NavLink from '@/Components/NavLink';

// Secciones del panel. "soloAdmin" = solo visibles para administradores;
// clubes y jugadores, por ahora, solo ven la herramienta de recorte.
const SECCIONES = [
    { nombre: 'Dashboard', ruta: 'dashboard', activa: 'dashboard', soloAdmin: true },
    { nombre: 'Blog Posts', ruta: 'admin.posts.index', activa: 'admin.posts.*', soloAdmin: true },
    { nombre: 'Liga Autonómica', ruta: 'admin.matches.index', activa: 'admin.matches.*', soloAdmin: true },
    { nombre: 'Anuncios', ruta: 'admin.ads.index', activa: 'admin.ads.*', soloAdmin: true },
    { nombre: 'Correcciones', ruta: 'admin.correcciones.index', activa: 'admin.correcciones.*', soloAdmin: true },
    { nombre: 'Recortar vídeos', ruta: 'video-cutter.index', activa: 'video-cutter.*', soloAdmin: false },
];

const NOMBRE_ROL = { admin: 'Administrador', club: 'Club', jugador: 'Jugador' };

export default function AdminLayout({ user, header, children }) {
    const esAdmin = user?.role === 'admin';
    const secciones = SECCIONES.filter((s) => esAdmin || !s.soloAdmin);

    return (
        <div className="min-h-screen bg-gray-100">
            <nav className="bg-white border-b border-gray-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between h-16">
                        <div className="flex">
                            <div className="shrink-0 flex items-center">
                                <Link href="/">
                                    <img src="/logo-nobg.png" alt="Logo" className="block h-9 w-auto" />
                                </Link>
                            </div>

                            <div className="hidden space-x-8 sm:-my-px sm:ms-10 sm:flex">
                                {secciones.map((s) => (
                                    <NavLink key={s.ruta} href={route(s.ruta)} active={route().current(s.activa)}>
                                        {s.nombre}
                                    </NavLink>
                                ))}
                            </div>
                        </div>

                        <div className="hidden sm:flex sm:items-center sm:ms-6">
                            <div className="ms-3 relative">
                                <Dropdown>
                                    <Dropdown.Trigger>
                                        <span className="inline-flex rounded-md">
                                            <button
                                                type="button"
                                                className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md text-gray-500 bg-white hover:text-gray-700 focus:outline-none transition ease-in-out duration-150"
                                            >
                                                {user.name}
                                                {NOMBRE_ROL[user.role] && (
                                                    <span className="ms-2 px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[11px]">
                                                        {NOMBRE_ROL[user.role]}
                                                    </span>
                                                )}

                                                <svg
                                                    className="ms-2 -me-0.5 h-4 w-4"
                                                    xmlns="http://www.w3.org/2000/svg"
                                                    viewBox="0 0 20 20"
                                                    fill="currentColor"
                                                >
                                                    <path
                                                        fillRule="evenodd"
                                                        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                                                        clipRule="evenodd"
                                                    />
                                                </svg>
                                            </button>
                                        </span>
                                    </Dropdown.Trigger>

                                    <Dropdown.Content>
                                        <Dropdown.Link href={route('profile.edit')}>Profile</Dropdown.Link>
                                        <Dropdown.Link href={route('logout')} method="post" as="button">
                                            Log Out
                                        </Dropdown.Link>
                                    </Dropdown.Content>
                                </Dropdown>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Móvil: secciones en una fila desplazable y acceso a perfil/salir */}
                <div className="sm:hidden border-t border-gray-100 px-4 py-2 flex gap-4 overflow-x-auto text-sm whitespace-nowrap">
                    {secciones.map((s) => (
                        <Link
                            key={s.ruta}
                            href={route(s.ruta)}
                            className={route().current(s.activa) ? 'font-semibold text-indigo-700' : 'text-gray-600'}
                        >
                            {s.nombre}
                        </Link>
                    ))}
                    <Link href={route('profile.edit')} className="text-gray-600">Perfil</Link>
                    <Link href={route('logout')} method="post" as="button" className="text-gray-600">Salir</Link>
                </div>
            </nav>

            {header && (
                <header className="bg-white shadow">
                    <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">{header}</div>
                </header>
            )}

            <main>{children}</main>
        </div>
    );
}
