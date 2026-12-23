import React, { Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Head, Link } from "@inertiajs/react";
import * as THREE from "three";
import { Icon } from "@/Components/ui";
import { LightingRig, SkyDome, Ocean, Sand, Reef } from "../Canteras/Nature";
import City, { Labels } from "../Canteras/City";
import Life from "../Canteras/Life";
import Courts, { COURTS } from "../Canteras/Match";
import { CameraDirector, Effects } from "../Canteras/Director";
import { env, setTimePreset, defaultPreset, TIME_PRESETS } from "../Canteras/env";
import Rain from "../Canteras/Rain";
import { loadWeather, weatherStore, selectWeather } from "../Canteras/weather";
import { loadAvatars } from "../Canteras/avatar";
import Podium from "../Canteras/Podium";
import { Cafe, CameraTower } from "../Canteras/Spots";
import { placeById, loadLeague, loadRanking, loadBlog } from "../Canteras/places";
import { PlacesNav, LeaguePanel, RankingPanel, BlogPanel, ToolPanel, WeatherCard } from "../Canteras/Panels";

function Segmented({ options, value, onChange }) {
    const box = useRef(null);
    // en pantallas estrechas la barra se desplaza: mantener visible la opción elegida
    useEffect(() => {
        const el = box.current?.querySelector('[aria-pressed="true"]');
        if (el && box.current.scrollWidth > box.current.clientWidth) {
            box.current.scrollTo({ left: el.offsetLeft - (box.current.clientWidth - el.offsetWidth) / 2, behavior: "smooth" });
        }
    }, [value]);
    return (
        <div ref={box} className="flex max-w-full overflow-x-auto rounded-full bg-white/10 p-1 ring-1 ring-white/15 [scrollbar-width:none]">
            {options.map((o) => (
                <button
                    key={o.id}
                    aria-pressed={value === o.id}
                    onClick={() => onChange(o.id)}
                    className={`shrink-0 whitespace-nowrap px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs sm:text-[13px] font-bold transition-colors ${
                        value === o.id ? "bg-white text-[#0A2E37] shadow" : "text-white/80 hover:text-white hover:bg-white/10"
                    }`}
                >
                    {o.label}
                </button>
            ))}
        </div>
    );
}

function Panel({ title, children, className = "" }) {
    return (
        <div className={`min-w-0 rounded-2xl bg-[#0A2E37]/55 backdrop-blur-md ring-1 ring-white/15 shadow-2xl p-2 sm:p-3 ${className}`}>
            {title && <div className="hidden sm:block px-1 pb-2 text-[10px] font-black uppercase tracking-[0.22em] text-[#FFD369]">{title}</div>}
            {children}
        </div>
    );
}

// Parámetros opcionales para compartir una vista: ?hora=atardecer&camara=tv&pista=2
const HORAS = { ahora: "now", manana: "morning", mediodia: "noon", atardecer: "sunset", noche: "night" };
const CAMARAS = { libre: "orbit", tv: "tv", balon: "ball" };
const LOADERS = { liga: loadLeague, ranking: loadRanking, blog: loadBlog };

/** true en pantallas sm o mayores (panel a la derecha); en móvil, hoja inferior. */
function useWide() {
    const q = "(min-width: 640px)";
    const [wide, setWide] = useState(() => typeof window === "undefined" || window.matchMedia(q).matches);
    useEffect(() => {
        const m = window.matchMedia(q);
        const f = () => setWide(m.matches);
        m.addEventListener("change", f);
        return () => m.removeEventListener("change", f);
    }, []);
    return wide;
}
function urlParams() {
    if (typeof window === "undefined") return {};
    const q = new URLSearchParams(window.location.search);
    const pista = parseInt(q.get("pista"), 10);
    return {
        time: HORAS[q.get("hora")],
        cam: CAMARAS[q.get("camara")],
        court: pista >= 1 && pista <= COURTS.length ? pista - 1 : undefined,
        place: placeById(q.get("lugar"))?.soon ? undefined : placeById(q.get("lugar"))?.id,
    };
}

export default function Exp6({ agente }) {
    const [params] = useState(urlParams);
    const [time, setTime] = useState(() => params.time ?? defaultPreset());
    const [cam, setCam] = useState(() => (params.place ? "place" : params.cam ?? "intro"));
    const [place, setPlace] = useState(() => params.place ?? null);
    const wide = useWide();
    const [court] = useState(() => params.court ?? 1);
    const [labels, setLabels] = useState(false);
    const [slow, setSlow] = useState(false);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        setTimePreset(time, !ready);
    }, [time]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        env.timeScale = slow ? 0.3 : 1;
        return () => {
            env.timeScale = 1;
        };
    }, [slow]);

    const intro = cam === "intro";
    const current = cam === "place" ? placeById(place) : null;
    const panelOpen = !!current?.panel;

    // Elegir una hora del panel "Hora del día" deja de mostrar una hora concreta de la previsión
    const pickTime = (id) => {
        if (weatherStore.get().sel.kind === "hour") selectWeather({ kind: "now" });
        setTime(id);
    };

    const goPlace = (id) => {
        LOADERS[id]?.();
        setPlace(id);
        setCam("place");
    };
    const freeCam = () => {
        setPlace(null);
        setCam("orbit");
    };

    useEffect(() => {
        if (params.place) LOADERS[params.place]?.();
        loadWeather();
        loadAvatars();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // Cargar el ranking en segundo plano para que el podio muestre los nombres reales
    useEffect(() => {
        if (intro) return;
        // (y el blog, para la pizarra del café)
        const id = setTimeout(() => {
            loadRanking();
            loadBlog();
        }, 1500);
        return () => clearTimeout(id);
    }, [intro]);

    // Esc cierra el panel
    useEffect(() => {
        if (!panelOpen) return;
        const f = (e) => e.key === "Escape" && freeCam();
        window.addEventListener("keydown", f);
        return () => window.removeEventListener("keydown", f);
    }, [panelOpen]);

    return (
        <>
            <Head title="Las Canteras 3D" />
            <div className="fixed inset-0 bg-[#0A2E37] overflow-hidden select-none">
                <Canvas
                    shadows="soft"
                    flat
                    dpr={[1, 1.75]}
                    camera={{ position: [-160, 70, -420], fov: 45, near: 0.1, far: 6000 }}
                    gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
                    onCreated={({ gl }) => {
                        gl.outputColorSpace = THREE.SRGBColorSpace;
                        setReady(true);
                    }}
                >
                    <Suspense fallback={null}>
                        <LightingRig />
                        <SkyDome />
                        <Ocean />
                        <Sand />
                        <Reef />
                        <City />
                        <Life />
                        <Courts />
                        <Podium />
                        <Cafe />
                        <CameraTower />
                        <Rain />
                        {labels && <Labels />}
                    </Suspense>
                    <CameraDirector
                        mode={cam}
                        court={court}
                        place={place}
                        panel={panelOpen ? (!wide ? "bottom" : current.panel === "wide" ? "wide" : "right") : null}
                        onIntroDone={() => setCam("orbit")}
                        onPlaceDone={freeCam}
                    />
                    <Effects />
                </Canvas>

                {/* Cortinilla de carga */}
                <div className={`pointer-events-none absolute inset-0 bg-[#0A2E37] transition-opacity duration-[1500ms] ${ready ? "opacity-0" : "opacity-100"}`} />

                {/* Cabecera */}
                <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 sm:p-5">
                    <Link
                        href="/webgl"
                        aria-label="Volver"
                        className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2 rounded-full bg-[#0A2E37]/55 backdrop-blur-md ring-1 ring-white/15 pl-2 pr-2 sm:pr-4 py-1.5 text-white hover:bg-[#0A2E37]/75 transition-colors"
                    >
                        <Icon name="arrowLeft" className="w-4 h-4" />
                        <img src="/logo-nobg.png" alt="" className="h-7 w-7 object-contain" />
                        <span className="hidden sm:block whitespace-nowrap leading-none">
                            <span className="block text-sm font-black">Las Canteras</span>
                            <span className="block text-[9px] font-bold uppercase tracking-[0.2em] text-[#1CA9C9]">Beach Volley 3D</span>
                        </span>
                    </Link>
                    <div
                        className={`pointer-events-auto hidden lg:block absolute left-1/2 top-3 sm:top-5 -translate-x-1/2 transition-all duration-700 ${
                            intro ? "opacity-0 -translate-y-3 pointer-events-none" : "opacity-100"
                        }`}
                    >
                        <PlacesNav place={current?.id ?? null} onSelect={goPlace} />
                    </div>
                    <div className={`pointer-events-auto transition-all duration-500 ${intro || panelOpen ? "opacity-0 -translate-y-3 pointer-events-none" : "opacity-100"}`}>
                        <WeatherCard onPickHour={(date) => setTime(date)} onNow={() => setTime("now")} />
                    </div>
                </div>

                {/* Lugares en móvil y tablet: fila desplazable bajo la cabecera */}
                <div
                    className={`lg:hidden absolute inset-x-3 sm:inset-x-5 top-[3.9rem] sm:top-[5.25rem] flex justify-center transition-all duration-700 ${
                        intro ? "opacity-0 pointer-events-none" : "opacity-100"
                    }`}
                >
                    <PlacesNav place={current?.id ?? null} onSelect={goPlace} />
                </div>

                <LeaguePanel open={current?.id === "liga"} onClose={freeCam} />
                <RankingPanel open={current?.id === "ranking"} onClose={freeCam} />
                <BlogPanel open={current?.id === "blog"} onClose={freeCam} />
                <ToolPanel open={current?.id === "herramienta"} onClose={freeCam} agente={agente} />

                {/* Título de la intro */}
                <div
                    className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center transition-all duration-1000 ${
                        intro ? "opacity-100" : "opacity-0 scale-95"
                    }`}
                >
                    <span className="text-[11px] sm:text-xs font-black uppercase tracking-[0.4em] text-[#FFD369] drop-shadow">Las Palmas de Gran Canaria</span>
                    <h1 className="mt-3 text-5xl sm:text-7xl font-black tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.45)]">Las Canteras</h1>
                    <p className="mt-3 max-w-md px-6 text-sm sm:text-base font-semibold text-white/85 drop-shadow">
                        La Barra, el paseo y cuatro pistas con partidos en directo
                    </p>
                    <button
                        onClick={() => setCam("orbit")}
                        className="pointer-events-auto mt-8 rounded-full bg-white/15 backdrop-blur ring-1 ring-white/30 px-5 py-2 text-sm font-bold text-white hover:bg-white/25 transition-colors"
                    >
                        Saltar intro
                    </button>
                </div>

                {/* Controles en móvil: una sola barra (hora) + cámara lenta */}
                <div
                    className={`sm:hidden absolute inset-x-0 bottom-0 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-all duration-700 ${
                        intro || panelOpen ? "opacity-0 translate-y-4 pointer-events-none" : "opacity-100"
                    }`}
                >
                    <div className="flex items-center gap-2">
                        <div className="min-w-0 flex-1 rounded-full bg-[#0A2E37]/55 backdrop-blur-md ring-1 ring-white/15 shadow-2xl">
                            <Segmented options={TIME_PRESETS} value={typeof time === "string" ? time : null} onChange={pickTime} />
                        </div>
                        <button
                            onClick={() => setSlow((v) => !v)}
                            aria-pressed={slow}
                            aria-label="Cámara lenta"
                            title="Cámara lenta"
                            className={`grid h-10 w-10 shrink-0 place-items-center rounded-full backdrop-blur-md ring-1 shadow-2xl text-xs font-black transition-colors ${
                                slow ? "bg-[#FFD369] text-[#0A2E37] ring-[#FFD369]" : "bg-[#0A2E37]/55 text-white ring-white/15"
                            }`}
                        >
                            ½×
                        </button>
                    </div>
                </div>

                {/* Controles */}
                <div
                    className={`hidden sm:flex absolute inset-x-0 bottom-0 flex-row items-end justify-between gap-3 p-5 transition-all duration-700 ${
                        intro || (panelOpen && !wide) ? "opacity-0 translate-y-4 pointer-events-none" : "opacity-100"
                    }`}
                >
                    <Panel title="Hora del día">
                        <Segmented options={TIME_PRESETS} value={typeof time === "string" ? time : null} onChange={pickTime} />
                    </Panel>

                    <div
                        className={`flex flex-wrap sm:flex-nowrap gap-2 sm:gap-3 transition-opacity duration-500 ${panelOpen ? "opacity-0 pointer-events-none" : "opacity-100"}`}
                    >
                        <Panel title="Ver">
                            <div className="flex gap-2">
                                <button
                                    onClick={() => setSlow((v) => !v)}
                                    className={`rounded-full px-3.5 py-1.5 text-xs sm:text-[13px] font-bold ring-1 transition-colors ${
                                        slow ? "bg-[#FFD369] text-[#0A2E37] ring-[#FFD369]" : "text-white/80 ring-white/15 hover:bg-white/10"
                                    }`}
                                >
                                    Cámara lenta
                                </button>
                                <button
                                    onClick={() => setLabels((v) => !v)}
                                    className={`rounded-full px-3.5 py-1.5 text-xs sm:text-[13px] font-bold ring-1 transition-colors ${
                                        labels ? "bg-[#FFD369] text-[#0A2E37] ring-[#FFD369]" : "text-white/80 ring-white/15 hover:bg-white/10"
                                    }`}
                                >
                                    Rótulos
                                </button>
                            </div>
                        </Panel>
                    </div>
                </div>
            </div>
        </>
    );
}
