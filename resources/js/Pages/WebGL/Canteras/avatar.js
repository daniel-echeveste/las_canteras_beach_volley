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
    skin: ["#ffdbac", "#f3d3b5", "#f1c27d", "#e0ac69", "#d7a27a", "#c68642", "#8d5524", "#5c3a1e"],
    hairStyle: [
        { id: "corto", label: "Corto" },
        { id: "largo", label: "Melena" },
        { id: "coleta", label: "Coleta" },
        { id: "mono", label: "Moño" },
        { id: "rapado", label: "Rapado" },
    ],
    hairColor: ["#111111", "#2b1d12", "#5a3a1e", "#8a5a2b", "#c9a26b", "#e6c88f", "#b5482a", "#d8d2c4"],
    top: [
        { id: "camiseta", label: "Camiseta" },
        { id: "tirantes", label: "Tirantes" },
        { id: "sin", label: "Sin camiseta / bikini" },
    ],
    clothes: ["#ffffff", "#111827", "#1CA9C9", "#0A2E37", "#FFD369", "#e63946", "#f4a261", "#2a9d8f", "#7b2cbf", "#ff70a6", "#8ecae6", "#6c757d"],
    cap: [null, "#ffffff", "#111827", "#1CA9C9", "#FFD369", "#e63946", "#0A2E37"],
};

export const DEFAULT_AVATAR = {
    body: "m",
    skin: "#e0ac69",
    hairStyle: "corto",
    hairColor: "#2b1d12",
    top: "tirantes",
    topColor: "#1CA9C9",
    bottomColor: "#0A2E37",
    cap: null,
    glasses: false,
    number: null,
    displayName: "",
};

/** Completa un personaje guardado con los valores por defecto. */
export function normalizeAvatar(a) {
    return { ...DEFAULT_AVATAR, ...(a || {}) };
}

/** Look para Player.jsx. `team` (opcional) sustituye los colores de la ropa por los del equipo. */
export function avatarLook(a, team) {
    const v = normalizeAvatar(a);
    return {
        skin: v.skin,
        hair: v.hairColor,
        hairStyle: v.hairStyle,
        female: v.body === "f",
        topStyle: team ? (v.body === "f" && v.top === "sin" ? "sin" : v.top === "camiseta" ? "camiseta" : "tirantes") : v.top,
        jersey: team ? team.jersey : v.topColor,
        shorts: team ? team.shorts : v.bottomColor,
        cap: v.cap,
        glasses: !!v.glasses,
        number: v.number,
    };
}

/** Datos para una persona del público (Life.jsx). */
export function avatarCrowd(a) {
    const v = normalizeAvatar(a);
    const bare = v.top === "sin";
    return {
        skin: v.skin,
        hair: v.hairColor,
        female: v.body === "f",
        longHair: v.hairStyle === "largo" || v.hairStyle === "coleta" ? 0 : 1, // < umbral = melena
        bald: v.hairStyle === "rapado",
        shirt: v.topColor,
        pants: v.bottomColor,
        tee: v.top === "camiseta",
        longPants: false,
        onePiece: false,
        hat: v.cap,
        // sin camiseta: bañador del color de abajo, bikini del de arriba
        ...(bare ? { swim: v.bottomColor, swimTop: v.topColor } : {}),
    };
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
/** Un personaje al azar (botón "Aleatorio" del creador). */
export function randomAvatar() {
    const body = Math.random() < 0.5 ? "m" : "f";
    return {
        body,
        skin: pick(AVATAR_OPTIONS.skin),
        hairStyle: body === "f" ? pick(["largo", "coleta", "mono", "corto"]) : pick(["corto", "corto", "rapado", "largo"]),
        hairColor: pick(AVATAR_OPTIONS.hairColor),
        top: pick(["camiseta", "tirantes", "sin"]),
        topColor: pick(AVATAR_OPTIONS.clothes),
        bottomColor: pick(AVATAR_OPTIONS.clothes),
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
