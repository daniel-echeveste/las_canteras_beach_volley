import React from "react";
import { Link, usePage } from "@inertiajs/react";
import { AvisoInstalarApp, BotonInstalarApp } from "@/Components/InstallApp";

const LINKS = [
    { name: "Liga 2ª División", href: "/liga-autonomica" },
    { name: "Ranking nacional", href: "/ranking" },
    { name: "Calendario de torneos", href: "/calendario" },
    { name: "Blog y noticias", href: "/blog" },
    { name: "Previsión del tiempo", href: "/forecast" },
];

export default function SiteFooter() {
    // Con sesión iniciada se muestra "Mi cuenta" en lugar de "Registrarse"
    const usuario = usePage().props.auth?.user;

    return (
        <footer className="relative bg-[#0A2E37] text-white overflow-hidden">
            <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#1CA9C9]/10 blur-3xl" aria-hidden="true" />
            <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-16 pb-8">
                <div className="grid gap-12 md:grid-cols-12">
                    <div className="md:col-span-5">
                        <div className="flex items-center gap-3 mb-4">
                            <img src="/logo-nobg.png" alt="" className="h-12 w-12 object-contain" />
                            <span className="leading-none">
                                <span className="block text-xl font-black">Las Canteras</span>
                                <span className="block text-[11px] font-bold uppercase tracking-[0.22em] text-[#1CA9C9] mt-1">Beach Volley</span>
                            </span>
                        </div>
                        <p className="text-white/60 leading-relaxed max-w-sm">
                            La comunidad de vóley playa de Las Palmas de Gran Canaria. Liga, ranking, torneos y todo lo que pasa en la arena.
                        </p>
                        <div className="flex gap-3 mt-6">
                            <a
                                href="https://www.instagram.com/lascanterasbeachvolley/"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Instagram"
                                className="w-10 h-10 rounded-full bg-white/10 hover:bg-[#1CA9C9] flex items-center justify-center transition-colors"
                            >
                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" /></svg>
                            </a>
                            <a
                                href="https://x.com/lascanterasbv"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="X"
                                className="w-10 h-10 rounded-full bg-white/10 hover:bg-[#1CA9C9] flex items-center justify-center transition-colors"
                            >
                                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
                            </a>
                        </div>

                        {/* Instalar la web como app (solo aparece si el dispositivo lo permite) */}
                        <BotonInstalarApp className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/10 text-white font-bold text-sm hover:bg-[#1CA9C9] transition-colors" />

                        {/* Registro de clubes y jugadores */}
                        <div className="mt-8">
                            {usuario ? (
                                <Link
                                    href={route("dashboard")}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FFD369] text-[#0A2E37] font-bold text-sm hover:bg-white transition-colors"
                                >
                                    Mi cuenta
                                </Link>
                            ) : (
                                <>
                                    <Link
                                        href={route("register")}
                                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FFD369] text-[#0A2E37] font-bold text-sm hover:bg-white transition-colors"
                                    >
                                        Registrarse
                                    </Link>
                                    <p className="text-white/50 text-sm mt-2">
                                        ¿Eres club o jugador? Crea tu cuenta.{" "}
                                        <Link href={route("login")} className="underline hover:text-[#FFD369]">
                                            Iniciar sesión
                                        </Link>
                                    </p>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="md:col-span-4">
                        <h4 className="text-xs font-bold uppercase tracking-[0.18em] text-white/40 mb-4">Explora</h4>
                        <ul className="space-y-2.5">
                            {LINKS.map((l) => (
                                <li key={l.href}>
                                    <Link href={l.href} className="text-white/75 hover:text-[#FFD369] transition-colors">{l.name}</Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="md:col-span-3">
                        <h4 className="text-xs font-bold uppercase tracking-[0.18em] text-white/40 mb-4">Dónde</h4>
                        <p className="text-white/75 leading-relaxed">
                            Playa de Las Canteras<br />
                            Las Palmas de Gran Canaria<br />
                            Islas Canarias
                        </p>
                    </div>
                </div>

                <div className="mt-14 pt-6 border-t border-white/10 flex flex-col sm:flex-row justify-between gap-2 text-sm text-white/40">
                    <p>
                        © {new Date().getFullYear()} Las Canteras Beach Volley ·{" "}
                        <Link href="/privacidad" className="hover:text-[#FFD369] underline">Privacidad</Link>
                    </p>
                    <p>Hecho con arena y sol en Gran Canaria</p>
                </div>
            </div>
            {/* Aviso flotante en el móvil para instalar la app */}
            <AvisoInstalarApp />
        </footer>
    );
}
