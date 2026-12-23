import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Link, usePage } from "@inertiajs/react";
import { Icon, TeamAvatar } from "@/Components/ui";
import { HerramientaRecorte } from "@/Pages/VideoCutter/Index";
import { weatherIcon, DESCRIPTIONS, windDir, verdict, WindArrow } from "@/Pages/Forecast";
import { weatherStore, setRealWeather, selectWeather, entry, dayLabel, hourDate, firstHourIndex } from "./weather";
import { PLACES, leagueStore, rankingStore, blogStore, loadLeague, loadRanking, loadBlog, fetchPost, retry, playerName } from "./places";

/*
 * Capa HTML de los lugares: menú de navegación y paneles con datos reales.
 * El contenido es HTML normal (se lee, se selecciona, es accesible); el 3D
 * hace de fondo y de "mapa".
 */

// ---------------------------------------------------------------------------
// Menú de lugares
// ---------------------------------------------------------------------------
export function PlacesNav({ place, onSelect }) {
    return (
        <nav aria-label="Lugares" className="flex max-w-full overflow-x-auto rounded-full bg-[#0A2E37]/55 backdrop-blur-md p-1 ring-1 ring-white/15 shadow-2xl [scrollbar-width:none]">
            {PLACES.map((p) => {
                const active = place === p.id;
                return (
                    <button
                        key={p.id}
                        disabled={p.soon}
                        onClick={() => onSelect(p.id)}
                        title={p.soon ? "Próximamente" : p.hint}
                        aria-current={active ? "page" : undefined}
                        className={`relative shrink-0 rounded-full px-3 sm:px-4 py-1.5 text-xs sm:text-[13px] font-bold transition-colors ${
                            active
                                ? "bg-[#FFD369] text-[#0A2E37] shadow"
                                : p.soon
                                  ? "cursor-default text-white/35"
                                  : "text-white/85 hover:bg-white/10 hover:text-white"
                        }`}
                    >
                        {p.label}
                        {p.soon && <span className="ml-1.5 align-middle text-[9px] font-black uppercase tracking-wider text-white/35">pronto</span>}
                    </button>
                );
            })}
        </nav>
    );
}

// ---------------------------------------------------------------------------
// Contenedor de panel: a la derecha en escritorio, hoja inferior en móvil
// ---------------------------------------------------------------------------
/**
 * light: panel claro (papel), para leer el blog y para la herramienta.
 * wide: más ancho en escritorio (la herramienta necesita sitio).
 */
export function PlacePanel({ open, title, kicker, onClose, children, footer, light = false, wide = false, aside }) {
    return (
        <aside
            aria-hidden={!open}
            className={`absolute z-20 flex flex-col overflow-hidden backdrop-blur-xl shadow-2xl transition-all duration-500 ease-out
                ${light ? "bg-[#f7f4ec]/[0.97] text-gray-900 ring-1 ring-black/10" : "bg-[#0A2E37]/80 text-white ring-1 ring-white/15"}
                inset-x-0 bottom-0 rounded-t-3xl
                sm:inset-x-auto sm:right-5 sm:top-[5.25rem] sm:bottom-5 sm:h-auto sm:rounded-3xl
                ${wide ? "h-[78vh] sm:w-[min(52rem,calc(100vw-2.5rem))]" : "h-[60vh] sm:w-[25rem]"}
                ${open ? "opacity-100 translate-y-0 sm:translate-x-0" : "pointer-events-none opacity-0 translate-y-8 sm:translate-y-0 sm:translate-x-8"}`}
        >
            <header className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
                <div className="min-w-0">
                    <div className={`text-[10px] font-black uppercase tracking-[0.22em] ${light ? "text-[#0D5C6E]" : "text-[#FFD369]"}`}>{kicker}</div>
                    <h2 className="mt-0.5 text-xl font-black leading-tight">{title}</h2>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                    {aside}
                    <button
                        onClick={onClose}
                        aria-label="Cerrar y volver a la cámara libre"
                        className={`rounded-full p-2 ring-1 transition-colors ${
                            light ? "text-gray-500 ring-black/10 hover:bg-black/5 hover:text-gray-900" : "text-white/70 ring-white/15 hover:bg-white/10 hover:text-white"
                        }`}
                    >
                        <Icon name="x" className="w-4 h-4" />
                    </button>
                </div>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3 [scrollbar-width:thin]">{children}</div>
            {footer && <footer className={`border-t px-5 py-3 text-xs ${light ? "border-black/10" : "border-white/10"}`}>{footer}</footer>}
        </aside>
    );
}

function Toggle({ options, value, onChange }) {
    return (
        <div className="mx-2 mb-3 flex rounded-full bg-white/10 p-1 ring-1 ring-white/10">
            {options.map((o) => (
                <button
                    key={o.id}
                    onClick={() => onChange(o.id)}
                    className={`flex-1 rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                        value === o.id ? "bg-white text-[#0A2E37] shadow" : "text-white/75 hover:text-white"
                    }`}
                >
                    {o.label}
                </button>
            ))}
        </div>
    );
}

function Status({ status, onRetry, children }) {
    if (status === "ok") return children;
    if (status === "error")
        return (
            <div className="px-3 py-10 text-center text-sm text-white/70">
                No se han podido cargar los datos.
                <button onClick={onRetry} className="mt-3 block mx-auto rounded-full bg-white/10 px-4 py-1.5 font-bold text-white ring-1 ring-white/15 hover:bg-white/20">
                    Reintentar
                </button>
            </div>
        );
    return (
        <div className="space-y-2 px-2 py-2" aria-busy="true">
            {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-10 rounded-xl bg-white/[0.06] animate-pulse" />
            ))}
        </div>
    );
}

const fullLink = (href, text, light = false) => (
    <Link href={href} className={`inline-flex items-center gap-1 font-bold transition-colors ${light ? "text-[#0D5C6E] hover:text-[#1CA9C9]" : "text-[#1CA9C9] hover:text-white"}`}>
        {text} <Icon name="arrowRight" className="w-3.5 h-3.5" />
    </Link>
);

// ---------------------------------------------------------------------------
// Liga autonómica
// ---------------------------------------------------------------------------
const TZ = "Atlantic/Canary";
const todayISO = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const fmtDay = (iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Intl.DateTimeFormat("es-ES", { weekday: "short", day: "numeric", month: "short" }).format(new Date(y, m - 1, d)).replace(/\./g, "");
};
const sortKey = (m) => `${m.date ?? "9999-99-99"} ${m.time ?? "99:99"}`;
const hasScore = (m) => m.finished && m.homeSets !== null && m.awaySets !== null;

function MatchRow({ m }) {
    const score = hasScore(m);
    const homeWon = score && m.homeSets > m.awaySets;
    const line = (team, sets, won) => (
        <div className="flex items-center gap-2 min-w-0">
            <TeamAvatar team={team} size="w-5 h-5" />
            <span className={`flex-1 truncate text-[13px] ${score && !won ? "text-white/55" : "font-semibold"}`}>{team?.name ?? "Por determinar"}</span>
            {score && <span className={`w-4 text-right tabular-nums ${won ? "font-black" : "text-white/55"}`}>{sets}</span>}
        </div>
    );
    return (
        <div className="rounded-xl bg-white/[0.06] px-3 py-2 ring-1 ring-white/5">
            <div className="mb-1.5 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-white/50">
                <span className="rounded bg-[#1CA9C9]/20 px-1.5 py-0.5 text-[#8fe3f5]">J{m.round}</span>
                <span className="truncate">{m.date ? fmtDay(m.date) : "Fecha por confirmar"}{m.time ? ` · ${m.time}` : ""}</span>
            </div>
            <div className="space-y-1">
                {line(m.home, m.homeSets, homeWon)}
                {line(m.away, m.awaySets, score && !homeWon)}
            </div>
        </div>
    );
}

export function LeaguePanel({ open, onClose }) {
    const st = useSyncExternalStore(leagueStore.subscribe, leagueStore.get);
    const [tab, setTab] = useState("tabla");
    const leagues = st.data?.leagues ?? {};
    const cats = Object.entries(leagues).filter(([, l]) => l);
    const league = leagues[st.category] ?? cats[0]?.[1];

    const matches = useMemo(() => {
        if (!league) return null;
        const today = todayISO();
        const all = league.rounds.flatMap((r) => r.matches.map((m) => ({ ...m, round: r.number })));
        return {
            next: all.filter((m) => !m.canceled && !m.finished && (!m.date || m.date >= today)).sort((a, b) => sortKey(a).localeCompare(sortKey(b))).slice(0, 6),
            last: all.filter(hasScore).sort((a, b) => sortKey(b).localeCompare(sortKey(a))).slice(0, 6),
        };
    }, [league]);

    return (
        <PlacePanel
            open={open}
            onClose={onClose}
            kicker={`Liga autonómica · ${st.data?.season ?? ""}`}
            title="2ª División Nacional"
            footer={<div className="flex items-center justify-between gap-3">
                <span className="text-white/45">Datos de la FCANVB</span>
                {fullLink("/liga-autonomica", "Ver la liga completa")}
            </div>}
        >
            <Status status={st.status} onRetry={() => retry(leagueStore, loadLeague)}>
                {!league ? (
                    <p className="px-3 py-10 text-center text-sm text-white/70">Todavía no hay datos de esta temporada.</p>
                ) : (
                    <>
                        {cats.length > 1 && (
                            <Toggle options={cats.map(([id, l]) => ({ id, label: l.label }))} value={st.category} onChange={(category) => leagueStore.set({ category })} />
                        )}
                        <Toggle
                            options={[{ id: "tabla", label: "Clasificación" }, { id: "proximos", label: "Próximos" }, { id: "resultados", label: "Resultados" }]}
                            value={tab}
                            onChange={setTab}
                        />
                        {tab === "tabla" && (
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="text-[10px] font-bold uppercase tracking-wider text-white/45">
                                        <th className="w-8 py-1.5 text-center">#</th>
                                        <th className="py-1.5 text-left">Equipo</th>
                                        <th className="w-9 py-1.5 text-center" title="Puntos">Pts</th>
                                        <th className="w-8 py-1.5 text-center" title="Partidos jugados">PJ</th>
                                        <th className="w-12 py-1.5 text-center" title="Ganados - perdidos">G-P</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {league.standings.map((t) => (
                                        <tr key={t.teamId} className="border-t border-white/[0.06]">
                                            <td className="py-2 text-center">
                                                <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black ${
                                                    t.position === 1 ? "bg-[#FFD369] text-[#5c3d00]" : t.position <= 3 ? "bg-[#1CA9C9]/25 text-[#8fe3f5]" : "text-white/55"
                                                }`}>{t.position}</span>
                                            </td>
                                            <td className="py-2">
                                                <div className="flex min-w-0 items-center gap-2">
                                                    <TeamAvatar team={t} size="w-6 h-6" />
                                                    <span className="truncate font-semibold">{t.name}</span>
                                                </div>
                                            </td>
                                            <td className="py-2 text-center text-base font-black tabular-nums">{t.points}</td>
                                            <td className="py-2 text-center tabular-nums text-white/65">{t.played}</td>
                                            <td className="py-2 text-center tabular-nums text-white/65">{t.won}-{t.lost}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                        {tab !== "tabla" && (
                            <div className="space-y-2 px-1">
                                {(tab === "proximos" ? matches.next : matches.last).map((m) => <MatchRow key={m.id} m={m} />)}
                                {(tab === "proximos" ? matches.next : matches.last).length === 0 && (
                                    <p className="py-8 text-center text-sm text-white/60">{tab === "proximos" ? "No hay partidos pendientes." : "Todavía no hay resultados."}</p>
                                )}
                            </div>
                        )}
                    </>
                )}
            </Status>
        </PlacePanel>
    );
}

// ---------------------------------------------------------------------------
// Ranking RFEVB
// ---------------------------------------------------------------------------
export function RankingPanel({ open, onClose }) {
    const st = useSyncExternalStore(rankingStore.subscribe, rankingStore.get);
    const [q, setQ] = useState("");
    const list = st.data ? (st.gender === "f" ? st.data.rankingFemenino : st.data.rankingMasculino) ?? [] : [];
    const norm = (s) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
    const shown = useMemo(() => {
        const n = norm(q.trim());
        return (n ? list.filter((p) => norm(p.player).includes(n)) : list).slice(0, 150);
    }, [list, q]);

    return (
        <PlacePanel
            open={open}
            onClose={onClose}
            kicker="Ranking nacional · RFEVB"
            title="Vóley playa"
            footer={<div className="flex items-center justify-between gap-3">
                <span className="text-white/45">{list.length ? `${list.length} jugadores` : ""}</span>
                {fullLink("/ranking", "Ranking completo")}
            </div>}
        >
            <Status status={st.status} onRetry={() => retry(rankingStore, loadRanking)}>
                <Toggle options={[{ id: "m", label: "Masculino" }, { id: "f", label: "Femenino" }]} value={st.gender} onChange={(gender) => rankingStore.set({ gender })} />
                <label className="mx-2 mb-2 flex items-center gap-2 rounded-xl bg-white/[0.07] px-3 py-2 ring-1 ring-white/10 focus-within:ring-[#1CA9C9]">
                    <Icon name="search" className="w-4 h-4 text-white/50" />
                    <input
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Buscar jugador"
                        className="w-full border-0 bg-transparent p-0 text-sm text-white placeholder-white/40 focus:ring-0"
                    />
                </label>
                <ol className="px-1">
                    {shown.map((p) => {
                        const n = playerName(p.player);
                        return (
                            <li key={`${p.rank}-${p.idPersona}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/[0.05]">
                                <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-black tabular-nums ${
                                    p.rank === 1 ? "bg-[#FFD369] text-[#5c3d00]" : p.rank === 2 ? "bg-[#d9e2e8] text-[#2b3a42]" : p.rank === 3 ? "bg-[#d08a4a] text-white" : "text-white/55"
                                }`}>{p.rank}</span>
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm font-semibold">{n.first}</span>
                                    <span className="block truncate text-[11px] uppercase tracking-wide text-white/50">{n.last}</span>
                                </span>
                                <span className="text-sm font-black tabular-nums">{p.points}</span>
                            </li>
                        );
                    })}
                    {shown.length === 0 && <li className="py-8 text-center text-sm text-white/60">{q ? "Ningún jugador coincide." : "No hay datos."}</li>}
                </ol>
            </Status>
        </PlacePanel>
    );
}

// ---------------------------------------------------------------------------
// Blog: "la carta" del café, y lectura de cada post dentro del panel
// ---------------------------------------------------------------------------
const POST_TYPES = {
    noticia: { label: "Noticia", cls: "bg-sky-100 text-sky-800" },
    evento: { label: "Evento", cls: "bg-violet-100 text-violet-800" },
    torneo: { label: "Torneo", cls: "bg-amber-100 text-amber-800" },
};
const fmtDate = (d, opts = { day: "numeric", month: "long", year: "numeric" }) => new Date(d).toLocaleDateString("es-ES", opts);
const youTubeId = (url) => url?.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/)?.[1] ?? null;

function TypeBadge({ type }) {
    const t = POST_TYPES[type] ?? POST_TYPES.noticia;
    return <span className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${t.cls}`}>{t.label}</span>;
}

function PostCard({ post, onOpen }) {
    return (
        <button onClick={() => onOpen(post.slug)} className="group flex w-full gap-3 rounded-2xl p-2 text-left hover:bg-black/[0.04] transition-colors">
            <span className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-[#1CA9C9] to-[#0D5C6E]">
                {post.image_path && (
                    <img src={`/storage/${post.image_path}`} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.display = "none")} className="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition-transform duration-500" />
                )}
            </span>
            <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                    <TypeBadge type={post.post_type} />
                    {post.created_at && <span className="text-[11px] text-gray-500">{fmtDate(post.created_at, { day: "numeric", month: "short" })}</span>}
                </span>
                <span className="mt-1 block font-extrabold leading-snug text-gray-900 group-hover:text-[#0D5C6E]">{post.title}</span>
                {post.excerpt && <span className="mt-0.5 line-clamp-2 block text-xs text-gray-600">{post.excerpt}</span>}
            </span>
        </button>
    );
}

function PostReader({ slug, onBack }) {
    const [state, setState] = useState({ status: "loading", post: null });
    useEffect(() => {
        let alive = true;
        setState({ status: "loading", post: null });
        fetchPost(slug)
            .then((post) => alive && setState({ status: "ok", post }))
            .catch(() => alive && setState({ status: "error", post: null }));
        return () => {
            alive = false;
        };
    }, [slug]);

    const p = state.post;
    const video = youTubeId(p?.youtube_url);
    return (
        <div className="px-2">
            <button onClick={onBack} className="mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-[#0D5C6E] ring-1 ring-black/10 hover:bg-black/5">
                <Icon name="arrowLeft" className="w-3.5 h-3.5" /> Volver a la carta
            </button>
            {state.status === "loading" && <div className="h-48 rounded-2xl bg-black/5 animate-pulse" />}
            {state.status === "error" && <p className="py-10 text-center text-sm text-gray-600">No se ha podido abrir este post.</p>}
            {p && (
                <article>
                    {video ? (
                        <iframe
                            src={`https://www.youtube.com/embed/${video}`}
                            title={p.title}
                            className="aspect-video w-full rounded-2xl"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                        />
                    ) : (
                        p.image_path && <img src={`/storage/${p.image_path}`} alt="" onError={(e) => (e.currentTarget.style.display = "none")} className="max-h-56 w-full rounded-2xl object-cover" />
                    )}
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                        <TypeBadge type={p.post_type} />
                        <span className="text-xs text-gray-500">{fmtDate(p.created_at)}</span>
                    </div>
                    <h3 className="mt-2 text-2xl font-black leading-tight tracking-tight">{p.title}</h3>
                    {p.post_type === "evento" && p.event_date && <p className="mt-2 text-sm font-bold text-violet-800">Fecha del evento: {fmtDate(p.event_date)}</p>}
                    {p.post_type === "torneo" && p.tournament_date && <p className="mt-2 text-sm font-bold text-amber-800">Fecha del torneo: {fmtDate(p.tournament_date)}</p>}
                    <div className="post3d mt-4" dangerouslySetInnerHTML={{ __html: p.content }} />
                    {p.post_type === "torneo" && p.has_form && (
                        <Link href={`/blog/${p.slug}#inscripcion`} className="mt-6 flex items-center justify-center gap-2 rounded-2xl bg-[#0D5C6E] px-4 py-3 font-bold text-white hover:bg-[#0A2E37]">
                            Inscribirse al torneo <Icon name="arrowRight" className="w-4 h-4" />
                        </Link>
                    )}
                </article>
            )}
            <style>{`
                .post3d { color:#374151; font-size:.95rem; line-height:1.75; }
                .post3d > * + * { margin-top:1em; }
                .post3d h1, .post3d h2 { font-size:1.3rem; font-weight:900; color:#111827; line-height:1.25; margin-top:1.6em; }
                .post3d h3 { font-size:1.1rem; font-weight:800; color:#111827; margin-top:1.4em; }
                .post3d a { color:#0D5C6E; font-weight:600; text-decoration:underline; text-decoration-color:#1CA9C9; text-underline-offset:3px; }
                .post3d strong { color:#111827; }
                .post3d ul { list-style:disc; padding-left:1.3em; } .post3d ol { list-style:decimal; padding-left:1.3em; }
                .post3d li::marker { color:#1CA9C9; }
                .post3d blockquote { border-left:4px solid #FFD369; background:#fff; padding:.8em 1em; border-radius:0 1rem 1rem 0; font-style:italic; color:#4b5563; }
                .post3d img { border-radius:1rem; max-width:100%; height:auto; }
                .post3d iframe { width:100%; aspect-ratio:16/9; height:auto; border-radius:1rem; }
                .post3d table { width:100%; border-collapse:collapse; font-size:.9rem; }
                .post3d th, .post3d td { border-bottom:1px solid #e5e7eb; padding:.5em .6em; text-align:left; }
                .post3d .ql-align-center { text-align:center; } .post3d .ql-align-right { text-align:right; }
            `}</style>
        </div>
    );
}

export function BlogPanel({ open, onClose }) {
    const st = useSyncExternalStore(blogStore.subscribe, blogStore.get);
    const [type, setType] = useState("todos");
    const [slug, setSlug] = useState(null);
    const posts = st.data?.posts ?? [];
    const shown = type === "todos" ? posts : posts.filter((p) => p.post_type === type);

    // Al cerrar el panel, la próxima vez se vuelve a la carta
    useEffect(() => {
        if (!open) setSlug(null);
    }, [open]);

    return (
        <PlacePanel
            open={open}
            onClose={onClose}
            light
            kicker="Café La Barra · la carta"
            title={slug ? "Blog" : "Lo último del blog"}
            footer={<div className="flex items-center justify-between gap-3">
                <span className="text-gray-500">{posts.length ? `${posts.length} publicaciones` : ""}</span>
                {fullLink(slug ? `/blog/${slug}` : "/blog", slug ? "Abrir en el blog" : "Ver el blog", true)}
            </div>}
        >
            {slug ? (
                <PostReader slug={slug} onBack={() => setSlug(null)} />
            ) : st.status === "error" ? (
                <div className="px-3 py-10 text-center text-sm text-gray-600">
                    No se han podido cargar los posts.
                    <button onClick={() => retry(blogStore, loadBlog)} className="mt-3 block mx-auto rounded-full bg-black/5 px-4 py-1.5 font-bold ring-1 ring-black/10 hover:bg-black/10">
                        Reintentar
                    </button>
                </div>
            ) : st.status !== "ok" ? (
                <div className="space-y-2 px-2 py-2" aria-busy="true">
                    {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-20 rounded-2xl bg-black/5 animate-pulse" />)}
                </div>
            ) : posts.length === 0 ? (
                <div className="px-6 py-12 text-center">
                    <div className="text-4xl">☕</div>
                    <p className="mt-3 font-extrabold text-gray-900">Todavía no hay nada en la carta</p>
                    <p className="mt-1 text-sm text-gray-600">Aquí aparecerán las noticias, los eventos y los torneos en cuanto se publiquen.</p>
                </div>
            ) : (
                <>
                    <div className="mx-2 mb-2 flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
                        {[["todos", "Todo"], ["noticia", "Noticias"], ["evento", "Eventos"], ["torneo", "Torneos"]].map(([id, label]) => (
                            <button
                                key={id}
                                onClick={() => setType(id)}
                                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                                    type === id ? "bg-[#0A2E37] text-white" : "text-gray-600 ring-1 ring-black/10 hover:bg-black/5"
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                    <div className="space-y-1">
                        {shown.map((p) => <PostCard key={p.id} post={p} onOpen={setSlug} />)}
                        {shown.length === 0 && <p className="py-8 text-center text-sm text-gray-600">No hay publicaciones de este tipo.</p>}
                    </div>
                </>
            )}
        </PlacePanel>
    );
}

// ---------------------------------------------------------------------------
// Herramienta de recorte: la misma de /herramientas/recortar-videos
// ---------------------------------------------------------------------------
export function ToolPanel({ open, onClose, agente }) {
    const { auth } = usePage().props;
    const [estado, setEstado] = useState({ conexion: "comprobando", version: "" });
    return (
        <PlacePanel
            open={open}
            onClose={onClose}
            light
            wide
            kicker="Herramienta gratuita"
            title="Recortar vídeos"
            aside={
                estado.conexion === "conectado" && (
                    <span className="hidden sm:inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" /> Conectado a este PC
                        {estado.version && <span className="text-emerald-700/70">v{estado.version}</span>}
                    </span>
                )
            }
            footer={<div className="flex items-center justify-between gap-3">
                <span className="text-gray-500">El vídeo se procesa en tu ordenador: no se sube a la web.</span>
                {fullLink("/herramientas/recortar-videos", "Abrir en página completa", true)}
            </div>}
        >
            {/* Solo se monta abierta: así no consulta al programa del PC mientras no se usa */}
            {open && agente ? (
                <div className="px-2 pb-2">
                    <p className="mb-4 text-sm text-gray-600">
                        Deja solo los rallies de un partido grabado con cámara fija. Todo el proceso se hace en tu ordenador.
                    </p>
                    <HerramientaRecorte auth={auth} agente={agente} onEstado={setEstado} />
                </div>
            ) : null}
        </PlacePanel>
    );
}

// ---------------------------------------------------------------------------
// El tiempo (arriba a la derecha): datos reales y el interruptor "Clima real"
// ---------------------------------------------------------------------------
const VERDICT_TONES = {
    emerald: "bg-emerald-400/20 text-emerald-100 ring-emerald-300/40",
    amber: "bg-amber-300/20 text-amber-100 ring-amber-200/40",
    rose: "bg-rose-400/20 text-rose-100 ring-rose-300/40",
    slate: "bg-white/10 text-white/85 ring-white/20",
};

function Switch({ checked, onChange, label }) {
    return (
        <button
            role="switch"
            aria-checked={checked}
            onClick={() => onChange(!checked)}
            className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full py-1 pl-2.5 pr-1 text-[11px] font-bold text-white/80 ring-1 ring-white/15 hover:bg-white/10 transition-colors"
            title="Nubes, lluvia, niebla y viento de la escena como ahora mismo en Las Canteras"
        >
            {label}
            <span className={`relative h-4 w-7 rounded-full transition-colors ${checked ? "bg-[#1CA9C9]" : "bg-white/25"}`}>
                <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all ${checked ? "left-3.5" : "left-0.5"}`} />
            </span>
        </button>
    );
}

const Chevron = ({ up = false, className = "w-4 h-4" }) => (
    <svg className={`${className} transition-transform ${up ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
    </svg>
);

/**
 * onPickHour(date): se eligió una hora de la previsión (la escena pone el sol a esa hora).
 * onNow(): se volvió a "ahora".
 */
export function WeatherCard({ onPickHour, onNow }) {
    const st = useSyncExternalStore(weatherStore.subscribe, weatherStore.get);
    const [open, setOpen] = useState(false);
    const [mode, setMode] = useState("dias");
    const data = st.data;
    const e = entry(data, st.sel);

    const hours = useMemo(() => {
        if (!data) return [];
        const i0 = firstHourIndex(data);
        return Array.from({ length: 24 }, (_, k) => i0 + k).filter((i) => i < data.hourly.time.length);
    }, [data]);

    const pick = (sel) => {
        const same = st.sel.kind === sel.kind && st.sel.i === sel.i;
        const next = same ? { kind: "now" } : sel;
        selectWeather(next);
        if (next.kind === "hour") onPickHour?.(hourDate(data, data.hourly.time[next.i]));
        else if (st.sel.kind === "hour" || next.kind === "now") onNow?.();
    };

    const toggleReal = (v) => {
        setRealWeather(v);
        if (v && st.sel.kind === "now") onNow?.();
    };

    const glass = "rounded-2xl bg-[#0A2E37]/55 backdrop-blur-md ring-1 ring-white/15 shadow-2xl text-white";

    if (!e) {
        return <div className={`${glass} px-4 py-3 text-xs font-semibold text-white/70`}>{st.status === "error" ? "No se ha podido cargar el tiempo" : "Cargando el tiempo…"}</div>;
    }

    // ---- Colapsada: del tamaño de los paneles de abajo ----
    if (!open) {
        return (
            <button onClick={() => setOpen(true)} aria-expanded="false" className={`${glass} p-1 sm:p-3 text-left hover:bg-[#0A2E37]/70 transition-colors`}>
                <div className="hidden sm:flex items-center justify-between gap-3 px-1 pb-2">
                    <span className="text-[10px] font-black uppercase tracking-[0.22em] text-[#FFD369]">El tiempo</span>
                    {st.sel.kind !== "now" && <span className="text-[10px] font-bold text-white/60">{e.label}</span>}
                </div>
                <div className="flex items-center gap-2 sm:gap-2.5 whitespace-nowrap rounded-full sm:bg-white/10 px-2.5 sm:px-3 py-1 sm:py-1.5 sm:ring-1 sm:ring-white/15">
                    <span className="text-lg leading-none" aria-hidden="true">{weatherIcon(e.code, e.isDay)}</span>
                    <span className="text-sm font-black tabular-nums">{Math.round(e.temp)}°</span>
                    <span className="flex items-center gap-1 text-xs font-bold text-white/75 tabular-nums">
                        <WindArrow deg={e.dir ?? 0} className="w-3.5 h-3.5 text-[#8fe3f5]" />
                        {Math.round(e.wind)} km/h
                    </span>
                    <Chevron className="w-4 h-4 text-white/60" />
                </div>
            </button>
        );
    }

    // ---- Desplegada ----
    const v = verdict({ wind: e.wind, rain: e.rain, isDay: e.isDay, code: e.code });
    return (
        <div className={`${glass} w-[19rem] max-w-[calc(100vw-1.5rem)] p-3`}>
            <div className="flex items-center justify-between gap-2 px-1 pb-2">
                <button onClick={() => setOpen(false)} className="flex items-center gap-1.5 text-left" aria-expanded="true" title="Plegar">
                    <span className="whitespace-nowrap text-[10px] font-black uppercase tracking-[0.22em] text-[#FFD369]">El tiempo</span>
                    <Chevron up className="w-3.5 h-3.5 text-white/60" />
                </button>
                <Switch checked={st.real} onChange={toggleReal} label="Clima real" />
            </div>

            <div className="flex items-center gap-3 px-1">
                <span className="text-4xl leading-none" aria-hidden="true">{weatherIcon(e.code, e.isDay)}</span>
                <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-bold text-white/60">{e.label}</div>
                    <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl font-black tabular-nums">{Math.round(e.temp)}°</span>
                        {e.min !== undefined && <span className="text-sm font-bold text-white/55 tabular-nums">/ {Math.round(e.min)}°</span>}
                    </div>
                    <div className="truncate text-xs font-bold text-white/80">{DESCRIPTIONS[e.code] ?? "—"}</div>
                </div>
                <div className="flex flex-col items-center text-[11px] font-bold text-white/80" title="Viento">
                    <WindArrow deg={e.dir ?? 0} className="w-5 h-5 text-[#8fe3f5]" />
                    <span className="whitespace-nowrap tabular-nums">{Math.round(e.wind)} km/h</span>
                    <span className="text-white/50">{e.dir !== undefined ? windDir(e.dir) : ""}</span>
                </div>
            </div>
            <div className={`mt-2.5 rounded-xl px-3 py-1.5 text-xs ring-1 ${VERDICT_TONES[v.tone]}`}>
                <span className="font-black">{v.label}.</span> <span className="opacity-85">{v.text}</span>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
                <div className="flex rounded-full bg-white/10 p-0.5 ring-1 ring-white/10">
                    {[["dias", "Por días"], ["horas", "Por horas"]].map(([id, label]) => (
                        <button
                            key={id}
                            onClick={() => setMode(id)}
                            className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${mode === id ? "bg-white text-[#0A2E37]" : "text-white/75 hover:text-white"}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                {st.sel.kind !== "now" && (
                    <button onClick={() => pick({ kind: "now" })} className="rounded-full px-2.5 py-1 text-[11px] font-bold text-[#8fe3f5] ring-1 ring-[#8fe3f5]/40 hover:bg-white/10">
                        Volver a ahora
                    </button>
                )}
            </div>

            {mode === "dias" ? (
                <ul className="mt-2 space-y-0.5">
                    {data.daily.time.map((t, i) => {
                        const active = st.sel.kind === "day" && st.sel.i === i;
                        return (
                            <li key={t}>
                                <button
                                    onClick={() => pick({ kind: "day", i })}
                                    aria-pressed={active}
                                    className={`grid w-full grid-cols-[4.2rem_1.6rem_1fr_auto] items-center gap-2 rounded-xl px-2 py-1.5 text-left text-xs transition-colors ${
                                        active ? "bg-[#FFD369] text-[#0A2E37]" : "hover:bg-white/10"
                                    }`}
                                >
                                    <span className="font-bold">{dayLabel(t, i)}</span>
                                    <span className="text-base leading-none">{weatherIcon(data.daily.weather_code[i], 1)}</span>
                                    <span className={`truncate tabular-nums ${active ? "text-[#0A2E37]/70" : "text-white/55"}`}>
                                        {Math.round(data.daily.wind_speed_10m_max[i])} km/h
                                        {data.daily.precipitation_probability_max?.[i] >= 30 && ` · 💧${data.daily.precipitation_probability_max[i]}%`}
                                    </span>
                                    <span className="font-black tabular-nums">
                                        {Math.round(data.daily.temperature_2m_max[i])}°
                                        <span className={`ml-1 font-bold ${active ? "text-[#0A2E37]/60" : "text-white/45"}`}>{Math.round(data.daily.temperature_2m_min[i])}°</span>
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <div className="mt-2 grid max-h-[15.5rem] grid-cols-4 gap-1 overflow-y-auto pr-0.5 [scrollbar-width:thin]">
                    {hours.map((i) => {
                        const h = data.hourly;
                        const active = st.sel.kind === "hour" && st.sel.i === i;
                        const tomorrow = h.time[i].slice(0, 10) !== data.daily.time[0];
                        return (
                            <button
                                key={h.time[i]}
                                onClick={() => pick({ kind: "hour", i })}
                                aria-pressed={active}
                                className={`rounded-lg py-1.5 text-center transition-colors ${active ? "bg-[#FFD369] text-[#0A2E37]" : "bg-white/[0.06] hover:bg-white/15"}`}
                            >
                                <div className={`text-[10px] font-bold ${active ? "" : tomorrow ? "text-[#FFD369]/80" : "text-white/55"}`} title={tomorrow ? "Mañana" : "Hoy"}>
                                    {h.time[i].slice(11, 16)}
                                    {tomorrow && h.time[i].slice(11, 13) === "00" && <span className="block text-[8px] uppercase tracking-wider">mañana</span>}
                                </div>
                                <div className="text-base leading-tight">{weatherIcon(h.weather_code[i], h.is_day[i])}</div>
                                <div className="text-xs font-black tabular-nums">{Math.round(h.temperature_2m[i])}°</div>
                                <div className={`text-[9px] font-semibold tabular-nums ${active ? "" : "text-white/55"}`}>{Math.round(h.wind_speed_10m[i])} km/h</div>
                            </button>
                        );
                    })}
                </div>
            )}

            <div className="mt-2.5 flex items-center justify-between px-1 text-[11px]">
                <span className="text-white/40">{st.real ? "La playa muestra este tiempo" : "Clima real desactivado"}</span>
                {fullLink("/forecast", "Previsión completa")}
            </div>
        </div>
    );
}
