import * as THREE from "three";
import { SAND_Y, shoreZ, shoreSlope } from "./env";

/*
 * Lugares de la experiencia: cada sección de la web es un sitio de la playa.
 * La cámara vuela hasta `pos` mirando a `look`; si el lugar tiene panel, el
 * encuadre se desplaza para dejar sitio al panel (a la derecha, o abajo en móvil).
 */

export const PODIUM_POS = new THREE.Vector3(0, SAND_Y, 48);

// Café del blog: una terraza fija del paseo con su pizarra
export const CAFE_X = 26;
export const CAFE_D = 69.6; // distancia a la orilla (misma franja que las terrazas)
export const cafeAt = (d) => new THREE.Vector3(CAFE_X, 1.25, d + shoreZ(CAFE_X));
export const CAFE_YAW = -Math.atan(shoreSlope(CAFE_X));

// Cámara de grabación (herramienta de recorte) al fondo de las pistas
export const TOWER_POS = new THREE.Vector3(-31, SAND_Y, 28.5);

/** Zonas donde no se coloca gente ni toallas. */
export const KEEP_CLEAR = [
    { x: PODIUM_POS.x, z: PODIUM_POS.z, r: 6 },
    { x: TOWER_POS.x, z: TOWER_POS.z, r: 6 },
];
export const isClear = (x, z) => KEEP_CLEAR.every((k) => Math.abs(x - k.x) > k.r || Math.abs(z - k.z) > k.r);

export const PLACES = [
    {
        id: "playa",
        label: "La playa",
        hint: "Vista general de la playa y los partidos",
        pos: new THREE.Vector3(34, 11, 60),
        look: new THREE.Vector3(0, SAND_Y + 1.2, 27),
    },
    {
        id: "liga",
        label: "Liga",
        hint: "Clasificación y jornadas",
        pos: new THREE.Vector3(-2, 15, 66),
        look: new THREE.Vector3(0, SAND_Y, 27),
        panel: true,
    },
    {
        id: "ranking",
        label: "Ranking",
        hint: "Ranking RFEVB",
        pos: new THREE.Vector3(PODIUM_POS.x + 1.4, SAND_Y + 2.3, PODIUM_POS.z - 7.2),
        look: new THREE.Vector3(PODIUM_POS.x, SAND_Y + 1.75, PODIUM_POS.z),
        panel: true,
    },
    {
        id: "blog",
        label: "Blog",
        hint: "Noticias, eventos y torneos",
        pos: cafeAt(59.4).setY(3.3).setX(CAFE_X - 3.2),
        look: cafeAt(70).setY(2.3).setX(CAFE_X + 0.4),
        panel: true,
    },
    {
        id: "herramienta",
        label: "Herramienta",
        hint: "Recortar vídeos",
        // el encuadre apunta al hombre con la cámara; el desplazamiento del panel lo deja a la izquierda
        pos: new THREE.Vector3(TOWER_POS.x + 3.6, SAND_Y + 2.0, TOWER_POS.z - 7.2),
        look: new THREE.Vector3(TOWER_POS.x - 0.3, SAND_Y + 1.15, TOWER_POS.z + 0.15),
        panel: "wide",
    },
];

export const placeById = (id) => PLACES.find((p) => p.id === id);

// ---------------------------------------------------------------------------
// Datos compartidos entre los paneles (HTML) y la escena (podio)
// ---------------------------------------------------------------------------
function createStore(initial) {
    let state = initial;
    const subs = new Set();
    return {
        get: () => state,
        set(patch) {
            state = { ...state, ...patch };
            subs.forEach((f) => f());
        },
        subscribe(f) {
            subs.add(f);
            return () => subs.delete(f);
        },
    };
}

export const rankingStore = createStore({ status: "idle", data: null, gender: "m" });
export const leagueStore = createStore({ status: "idle", data: null, category: "male" });
export const blogStore = createStore({ status: "idle", data: null });

async function load(store, url) {
    if (store.get().status === "loading" || store.get().status === "ok") return;
    store.set({ status: "loading" });
    try {
        const res = await fetch(url, { headers: { Accept: "application/json" } });
        if (!res.ok) throw new Error(res.status);
        store.set({ status: "ok", data: await res.json() });
    } catch {
        store.set({ status: "error" });
    }
}

export const loadRanking = () => load(rankingStore, "/webgl/exp6/ranking.json");
export const loadLeague = () => load(leagueStore, "/webgl/exp6/liga.json");
export const loadBlog = () => load(blogStore, "/webgl/exp6/blog.json");

/** Un post completo (con su contenido HTML). */
export async function fetchPost(slug) {
    const res = await fetch(`/webgl/exp6/blog/${encodeURIComponent(slug)}.json`, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(res.status);
    return (await res.json()).post;
}

export const retry = (store, loader) => {
    store.set({ status: "idle" });
    loader();
};

/** "GAVIRA COLLADO, ADRIAN" → { first: "Adrian", last: "Gavira Collado", short: "Adrian Gavira" } */
export function playerName(raw = "") {
    const cap = (s) => s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
    const [last = "", first = ""] = raw.split(",").map((s) => cap(s.trim().replace(/\s-$/, "")));
    return { first, last, short: [first.split(" ")[0], last.split(" ")[0]].filter(Boolean).join(" "), full: [first, last].filter(Boolean).join(" ") };
}
