import React, { useEffect, useRef, useState } from "react";
import { Link, usePage } from "@inertiajs/react";

// En local (localhost / .test / 127.0.0.1) o con ?developer_permissions=true
// se muestran también las secciones en desarrollo.
const isDevelopment = () => {
    if (typeof window === "undefined") return false;
    const host = window.location.hostname;
    const hasDevPermissions = new URLSearchParams(window.location.search).get("developer_permissions") === "true";
    return host === "localhost" || host.includes(".test") || host === "127.0.0.1" || hasDevPermissions;
};

export const NAV_LINKS = [
    { name: "Inicio", href: "/", devOnly: true },
    { name: "Blog", href: "/blog" },
    { name: "Clubes", href: "/clubes-voleibol", devOnly: true },
    { name: "Liga", href: "/liga-autonomica" },
    { name: "Ranking", href: "/ranking" },
    { name: "Calendario", href: "/calendario" },
    { name: "Tienda", href: "/tienda", devOnly: true },
    { name: "Previsión", href: "/forecast" },
    { name: "Recortar vídeos", href: "/herramientas/recortar-videos" },
    { name: "Webcams", href: "/webcams", devOnly: true },
    { name: "3D", href: "/webgl" },
];

/** Botón de usuario a la derecha del header: "Entrar" o el menú de la cuenta. */
function UserMenu({ user, onNavigate }) {
    const [open, setOpen] = useState(false);
    const box = useRef(null);
    useEffect(() => {
        if (!open) return;
        const away = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
        const esc = (e) => e.key === "Escape" && setOpen(false);
        document.addEventListener("pointerdown", away);
        document.addEventListener("keydown", esc);
        return () => {
            document.removeEventListener("pointerdown", away);
            document.removeEventListener("keydown", esc);
        };
    }, [open]);

    if (!user) {
        return (
            <Link
                href={route("login")}
                onClick={onNavigate}
                className="inline-flex items-center gap-2 rounded-full bg-[#0D5C6E] px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-[#0A2E37] transition-colors"
            >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3" />
                </svg>
                Entrar
            </Link>
        );
    }

    const initial = (user.name || "?").trim().charAt(0).toUpperCase();
    // Puntos del ranking RFEVB si es federado y ha enlazado su ficha
    const puntos = user.federado && user.rfevb_puntos != null ? new Intl.NumberFormat("es-ES").format(user.rfevb_puntos) : null;
    const isAdmin = user.role === "admin";
    const close = () => {
        setOpen(false);
        onNavigate?.();
    };
    const item = "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-gray-700 hover:bg-black/[0.04] hover:text-gray-900 text-left";
    const ico = (d) => (
        <svg className="w-4 h-4 shrink-0 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d={d} />
        </svg>
    );

    return (
        <div ref={box} className="relative">
            <button
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                aria-haspopup="menu"
                aria-label="Tu cuenta"
                className={`flex items-center gap-2 rounded-full p-1 pr-1 sm:pr-3 ring-1 transition-colors ${open ? "bg-[#1CA9C9]/10 ring-[#1CA9C9]/40" : "ring-black/10 hover:bg-black/[0.04]"}`}
            >
                <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-[#1CA9C9] to-[#0D5C6E] text-sm font-black text-white">{initial}</span>
                <span className="hidden sm:block max-w-[8rem] truncate text-sm font-bold text-gray-800">{user.name.split(" ")[0]}</span>
                {puntos !== null && (
                    <span className="hidden 2xl:inline-flex items-center rounded-full bg-[#FFD369] px-2 py-0.5 text-[11px] font-black text-[#0D5C6E] whitespace-nowrap" title="Puntos en el ranking RFEVB">
                        {puntos} pts
                    </span>
                )}
                <svg className={`hidden sm:block w-3.5 h-3.5 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
                </svg>
            </button>
            {open && (
                <div role="menu" className="absolute right-0 top-full mt-2 w-60 rounded-2xl bg-white p-2 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.3)] ring-1 ring-black/5 animate-[menu-in_.15s_ease-out]">
                    <div className="px-3 pb-2 pt-1.5 border-b border-black/5 mb-1">
                        <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-black text-gray-900">{user.name}</span>
                            {puntos !== null && (
                                <span className="shrink-0 rounded-full bg-[#FFD369] px-2 py-0.5 text-[11px] font-black text-[#0D5C6E] whitespace-nowrap">{puntos} pts</span>
                            )}
                        </div>
                        <div className="truncate text-xs text-gray-500">{user.email}</div>
                        {user.federado && (
                            <div className="mt-1 text-[11px] font-bold uppercase tracking-wide text-[#1CA9C9]">
                                Federado{user.rfevb_puesto ? ` · n.º ${user.rfevb_puesto} del ranking` : ""}
                            </div>
                        )}
                    </div>
                    {isAdmin && (
                        <Link href={route("dashboard")} onClick={close} className={item} role="menuitem">
                            {ico("M12 3l8 4v5c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V7l8-4z")}
                            Admin
                        </Link>
                    )}
                    <Link href={route("avatar.edit")} onClick={close} className={item} role="menuitem">
                        {ico("M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0")}
                        Mi personaje 3D
                    </Link>
                    <Link href="/herramientas/recortar-videos" onClick={close} className={item} role="menuitem">
                        {ico("M6 9a3 3 0 100-6 3 3 0 000 6zM6 21a3 3 0 100-6 3 3 0 000 6zM20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12")}
                        Recortar vídeos
                    </Link>
                    <Link href={route("profile.edit")} onClick={close} className={item} role="menuitem">
                        {ico("M10.3 4.3a1.7 1.7 0 013.4 0 1.7 1.7 0 002.6 1.1 1.7 1.7 0 012.4 2.4 1.7 1.7 0 001.1 2.6 1.7 1.7 0 010 3.4 1.7 1.7 0 00-1.1 2.6 1.7 1.7 0 01-2.4 2.4 1.7 1.7 0 00-2.6 1.1 1.7 1.7 0 01-3.4 0 1.7 1.7 0 00-2.6-1.1 1.7 1.7 0 01-2.4-2.4 1.7 1.7 0 00-1.1-2.6 1.7 1.7 0 010-3.4 1.7 1.7 0 001.1-2.6 1.7 1.7 0 012.4-2.4 1.7 1.7 0 002.6-1.1zM12 15a3 3 0 100-6 3 3 0 000 6z")}
                        Mi cuenta
                    </Link>
                    <div className="my-1 border-t border-black/5" />
                    <Link href={route("logout")} method="post" as="button" onClick={close} className={`${item} text-red-600 hover:text-red-700`} role="menuitem">
                        {ico("M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9")}
                        Cerrar sesión
                    </Link>
                </div>
            )}
        </div>
    );
}

export default function Navbar() {
    const { url, props } = usePage();
    const user = props.auth?.user ?? null;
    const [open, setOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);

    const links = isDevelopment() ? NAV_LINKS : NAV_LINKS.filter((l) => !l.devOnly);
    const path = url.split("?")[0];
    const isActive = (href) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 8);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    // Bloquear scroll con el menú móvil abierto
    useEffect(() => {
        document.body.style.overflow = open ? "hidden" : "";
        return () => { document.body.style.overflow = ""; };
    }, [open]);

    return (
        <header
            className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${
                scrolled || open ? "bg-white/90 backdrop-blur-md shadow-[0_1px_0_rgba(0,0,0,0.06),0_8px_24px_-12px_rgba(0,0,0,0.15)]" : "bg-white/75 backdrop-blur-sm"
            }`}
        >
            <nav className="max-w-7xl mx-auto h-20 flex items-center justify-between px-4 sm:px-6">
                <Link href="/" className="flex items-center gap-3 shrink-0" onClick={() => setOpen(false)}>
                    <img
                        src="/logo-nobg.png"
                        alt="Las Canteras Beach Volley"
                        className="h-11 w-11 object-contain"
                    />
                    <span className="leading-none hidden sm:block">
                        <span className="block text-lg font-black tracking-tight text-[#0D5C6E]">Las Canteras</span>
                        <span className="block text-[11px] font-bold uppercase tracking-[0.22em] text-[#1CA9C9] mt-0.5">Beach Volley</span>
                    </span>
                </Link>

                {/* Escritorio */}
                <ul className="hidden xl:flex items-center gap-1">
                    {links.map((link) => {
                        const active = isActive(link.href);
                        return (
                            <li key={link.href}>
                                <Link
                                    href={link.href}
                                    className={`relative whitespace-nowrap px-3.5 py-2 rounded-full text-sm font-semibold transition-colors ${
                                        active ? "text-[#0D5C6E] bg-[#1CA9C9]/10" : "text-gray-600 hover:text-gray-900 hover:bg-black/[0.04]"
                                    }`}
                                >
                                    {link.name}
                                    {link.devOnly && <span className="ml-1 align-super text-[8px] font-bold text-amber-500">DEV</span>}
                                </Link>
                            </li>
                        );
                    })}
                </ul>

                <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                <UserMenu user={user} onNavigate={() => setOpen(false)} />

                {/* Botón móvil */}
                <button
                    className="xl:hidden w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-gray-800 hover:bg-black/5"
                    onClick={() => setOpen((o) => !o)}
                    aria-label={open ? "Cerrar menú" : "Abrir menú"}
                    aria-expanded={open}
                >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        {open ? (
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        ) : (
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h10" />
                        )}
                    </svg>
                </button>
                </div>
            </nav>

            {/* Menú móvil */}
            {open && (
                // Ojo: el header tiene backdrop-filter, que convierte al header en el
                // bloque contenedor de los hijos `fixed`; por eso se usa absolute +
                // altura explícita en lugar de fixed + bottom-0.
                <div className="xl:hidden absolute inset-x-0 top-full h-[calc(100dvh-5rem)] bg-white border-t border-black/5 overflow-y-auto overscroll-contain animate-[menu-in_.2s_ease-out]">
                    <ul className="max-w-7xl mx-auto px-4 sm:px-6 py-4 grid gap-1">
                        {links.map((link) => {
                            const active = isActive(link.href);
                            return (
                                <li key={link.href}>
                                    <Link
                                        href={link.href}
                                        onClick={() => setOpen(false)}
                                        className={`flex items-center justify-between px-4 py-3.5 rounded-2xl text-lg font-bold ${
                                            active ? "bg-[#1CA9C9]/10 text-[#0D5C6E]" : "text-gray-800 hover:bg-black/[0.04]"
                                        }`}
                                    >
                                        <span>
                                            {link.name}
                                            {link.devOnly && <span className="ml-2 text-[10px] font-bold text-amber-500 align-middle">DEV</span>}
                                        </span>
                                        <svg className="w-4 h-4 text-gray-300" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                                        </svg>
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}
            <style>{`@keyframes menu-in { from { opacity:0; transform:translateY(-6px) } to { opacity:1; transform:none } }`}</style>
        </header>
    );
}
