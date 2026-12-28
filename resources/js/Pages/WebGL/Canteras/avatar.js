/**
 * Personaje del usuario para la playa 3D: opciones del creador y paso a los
 * "look" que usan los jugadores (Player.jsx) y el público (Life.jsx).
 * Las mismas claves se validan en AvatarController.php.
 */
export const AVATAR_OPTIONS = {
    body: [
        { id: "m", label: "Chico" },
        { id: "f", label: "Chica" },
    ],
    build: [
        { id: "delgado", label: "Delgado" },
        { id: "normal", label: "Normal" },
        { id: "fuerte", label: "Fuerte" },
    ],
    height: [
        { id: "baja", label: "Bajo" },
        { id: "media", label: "Medio" },
        { id: "alta", label: "Alto" },
    ],
    skin: ["#ffe0c2", "#ffdbac", "#f3d3b5", "#f1c27d", "#e0ac69", "#d7a27a", "#c68642", "#a86b3c", "#8d5524", "#5c3a1e"],
    hairStyle: [
        { id: "corto", label: "Corto" },
        { id: "rapado", label: "Rapado" },
        { id: "tupe", label: "Tupé" },
        { id: "cresta", label: "Cresta" },
        { id: "rizos", label: "Rizos" },
        { id: "afro", label: "Afro" },
        { id: "bob", label: "Media melena" },
        { id: "largo", label: "Melena" },
        { id: "ondulado", label: "Melena ondulada" },
        { id: "coleta", label: "Coleta" },
        { id: "coleta_alta", label: "Coleta alta" },
        { id: "mono", label: "Moño" },
        { id: "trenzas", label: "Trenzas" },
    ],
    hairColor: ["#111111", "#2b1d12", "#5a3a1e", "#8a5a2b", "#a0522d", "#c9a26b", "#e6c88f", "#f2ead8", "#b5482a", "#d8d2c4", "#e07aa8", "#3a7bd5"],
    facialHair: [
        { id: "no", label: "Sin" },
        { id: "bigote", label: "Bigote" },
        { id: "perilla", label: "Perilla" },
        { id: "barba_corta", label: "Barba de 3 días" },
        { id: "barba", label: "Barba" },
    ],
    top: [
        { id: "camiseta", label: "Camiseta" },
        { id: "tirantes", label: "Tirantes" },
        { id: "crop", label: "Top deportivo" },
        { id: "sin", label: "Sin camiseta / bikini" },
    ],
    bottom: [
        { id: "corto", label: "Pantalón corto" },
        { id: "largo", label: "Bermuda" },
        { id: "slip", label: "Bañador / braguita" },
    ],
    clothes: ["#ffffff", "#111827", "#1CA9C9", "#0A2E37", "#FFD369", "#e63946", "#f4a261", "#2a9d8f", "#7b2cbf", "#ff70a6", "#8ecae6", "#6c757d"],
    capStyle: [
        { id: "gorra", label: "Gorra" },
        { id: "visera", label: "Visera" },
        { id: "cinta", label: "Cinta" },
    ],
    cap: [null, "#ffffff", "#111827", "#1CA9C9", "#FFD369", "#e63946", "#0A2E37", "#ff70a6"],
};

/** Valores admitidos (los mismos que valida AvatarController.php). */
export const AVATAR_IDS = Object.fromEntries(
    ["body", "build", "height", "hairStyle", "facialHair", "top", "bottom", "capStyle"].map((k) => [k, AVATAR_OPTIONS[k].map((o) => o.id)])
);

export const DEFAULT_AVATAR = {
    body: "m",
    build: "normal",
    height: "media",
    skin: "#e0ac69",
    hairStyle: "corto",
    hairColor: "#2b1d12",
    facialHair: "no",
    top: "tirantes",
    topColor: "#1CA9C9",
    bottom: "corto",
    bottomColor: "#0A2E37",
    capStyle: "gorra",
    cap: null,
    glasses: false,
    number: null,
    displayName: "",
};

/** Completa un personaje guardado con los valores por defecto (y descarta valores desconocidos). */
export function normalizeAvatar(a) {
    const v = { ...DEFAULT_AVATAR, ...(a || {}) };
    for (const [k, ids] of Object.entries(AVATAR_IDS)) if (!ids.includes(v[k])) v[k] = DEFAULT_AVATAR[k];
    return v;
}

/** Look para Player.jsx. `team` (opcional) sustituye los colores de la ropa por los del equipo. */
export function avatarLook(a, team) {
    const v = normalizeAvatar(a);
    const female = v.body === "f";
    return {
        skin: v.skin,
        hair: v.hairColor,
        hairStyle: v.hairStyle,
        facialHair: v.facialHair,
        female,
        build: v.build,
        height: v.height,
        // con los colores de un equipo: camiseta o tirantes (o bikini / top si es chica)
        topStyle: team ? (female && (v.top === "sin" || v.top === "crop") ? v.top : v.top === "camiseta" ? "camiseta" : "tirantes") : v.top,
        bottomStyle: v.bottom,
        jersey: team ? team.jersey : v.topColor,
        shorts: team ? team.shorts : v.bottomColor,
        cap: v.cap,
        capStyle: v.capStyle,
        glasses: !!v.glasses,
        number: v.number,
    };
}

/** Datos para una persona del público (Life.jsx). */
export function avatarCrowd(a) {
    const v = normalizeAvatar(a);
    const bare = v.top === "sin" || v.top === "crop";
    return {
        skin: v.skin,
        hair: v.hairColor,
        female: v.body === "f",
        longHair: ["largo", "ondulado", "bob", "coleta", "coleta_alta", "trenzas"].includes(v.hairStyle) ? 0 : 1, // < umbral = melena
        bald: v.hairStyle === "rapado" || v.hairStyle === "cresta",
        shirt: v.topColor,
        pants: v.bottomColor,
        tee: v.top === "camiseta",
        longPants: v.bottom === "largo",
        onePiece: false,
        hat: v.cap,
        // sin camiseta: bañador del color de abajo, bikini del de arriba
        ...(bare ? { swim: v.bottomColor, swimTop: v.topColor } : {}),
    };
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
/** Un personaje al azar (botón "Aleatorio" del creador). `body` fija chico o chica. */
export function randomAvatar(body = Math.random() < 0.5 ? "m" : "f") {
    const f = body === "f";
    return {
        body,
        build: pick(["delgado", "normal", "normal", "fuerte"]),
        height: pick(["baja", "media", "media", "alta"]),
        skin: pick(AVATAR_OPTIONS.skin),
        hairStyle: f
            ? pick(["largo", "ondulado", "bob", "coleta", "coleta_alta", "mono", "trenzas", "rizos", "afro", "corto"])
            : pick(["corto", "corto", "rapado", "tupe", "cresta", "rizos", "afro", "largo", "coleta"]),
        hairColor: pick(AVATAR_OPTIONS.hairColor.slice(0, 10)),
        facialHair: f ? "no" : pick(["no", "no", "no", "bigote", "perilla", "barba_corta", "barba"]),
        top: f ? pick(["sin", "crop", "tirantes", "camiseta"]) : pick(["camiseta", "tirantes", "sin"]),
        topColor: pick(AVATAR_OPTIONS.clothes),
        bottom: f ? pick(["slip", "slip", "corto"]) : pick(["corto", "corto", "largo", "slip"]),
        bottomColor: pick(AVATAR_OPTIONS.clothes),
        capStyle: pick(["gorra", "gorra", "visera", "cinta"]),
        cap: Math.random() < 0.35 ? pick(AVATAR_OPTIONS.cap.filter(Boolean)) : null,
        glasses: Math.random() < 0.3,
        number: Math.random() < 0.5 ? Math.floor(Math.random() * 99) + 1 : null,
    };
}

// ---------------------------------------------------------------------------
// Personajes de los usuarios en la playa 3D
// ---------------------------------------------------------------------------
let state = { status: "idle", cast: null };
const subs = new Set();
export const avatarStore = {
    get: () => state,
    subscribe(f) {
        subs.add(f);
        return () => subs.delete(f);
    },
};
function setState(patch) {
    state = { ...state, ...patch };
    subs.forEach((f) => f());
}

// Huecos en las pistas para personajes de usuarios: [pista, jugador].
// El tuyo siempre juega en la pista 1; los demás, uno por equipo y pista.
const PLAY_SLOTS = [[1, 0], [2, 0], [3, 0], [0, 2], [1, 2], [2, 2], [3, 2]];

/**
 * Reparte los personajes: { players: { "pista-jugador": {name, look, me} }, spectators: [...] }.
 */
export function castAvatars(data) {
    const players = {};
    const others = [...(data?.others ?? [])];
    if (data?.me) players["0-0"] = { ...data.me, me: true };
    for (const [c, s] of PLAY_SLOTS) {
        if (!others.length) break;
        players[`${c}-${s}`] = others.shift();
    }
    return { players, spectators: others.slice(0, 48) };
}

export async function loadAvatars() {
    if (state.status === "loading" || state.status === "ok") return;
    setState({ status: "loading" });
    // ?personajes=demo: personajes inventados para ver cómo queda sin usuarios reales
    if (typeof location !== "undefined" && new URLSearchParams(location.search).get("personajes") === "demo") {
        const names = ["Laura", "Dani", "Carla", "Iván", "Noa", "Pablo", "Ayoze", "Elena", "Yeray", "Marta", "Saúl", "Nira", "Jonay", "Ana", "Tania", "Óscar", "Lucía", "Aday", "Irene", "Raúl"];
        setState({ status: "ok", cast: castAvatars({ me: { name: "Tú", look: randomAvatar() }, others: names.map((name) => ({ name, look: randomAvatar() })) }) });
        return;
    }
    try {
        const res = await fetch("/webgl/exp6/personajes.json", { headers: { Accept: "application/json" }, credentials: "same-origin" });
        if (!res.ok) throw new Error(res.status);
        setState({ status: "ok", cast: castAvatars(await res.json()) });
    } catch {
        setState({ status: "error", cast: castAvatars(null) });
    }
}
