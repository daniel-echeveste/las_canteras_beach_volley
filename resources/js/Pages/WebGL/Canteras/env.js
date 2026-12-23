import * as THREE from "three";
import SunCalc from "suncalc";

/**
 * Estado compartido de la escena (iluminación, marcador, pistas).
 *
 * Convención de ejes del mundo:
 *   -z  → mar (la playa mira al ONO, así que los atardeceres caen sobre el mar)
 *   +z  → tierra (arena, paseo y edificios)
 *   +x  → hacia La Isleta (NE)      -x → hacia el Auditorio Alfredo Kraus (SO)
 */

// Playa de Las Canteras (Las Palmas de Gran Canaria)
export const LAT = 28.1405;
export const LNG = -15.4355;
const SEA_BEARING = 295; // rumbo (º desde el norte) hacia el que mira la playa

export const SAND_Y = 0.35; // altura de la arena en la zona de pistas
export const REEF_DIST = 176; // distancia de La Barra a la orilla (m, escalado)
export const FOG_NEAR = 140;

/*
 * Forma de la bahía: Las Canteras es un arco cóncavo entre La Cícer (-x) y
 * La Puntilla (+x), más cerrado hacia La Isleta. La Barra cruza la bahía casi
 * recta, así que la laguna es más ancha en el centro que en los extremos.
 * (Mismas fórmulas en glsl.js → SHORE)
 */
const BAY_HALF = 700;
const BAY_CLAMP = 1.15;
const bayU = (x) => Math.max(-BAY_CLAMP, Math.min(BAY_CLAMP, x / BAY_HALF));

/** z de la orilla en x (0 en el centro, hacia el mar en los extremos). */
export function shoreZ(x) {
    const u = bayU(x);
    const p = Math.max(0, u);
    return -125 * u * u - 35 * p * p * p;
}

/** Pendiente dz/dx de la orilla (para orientar paseo y edificios). */
export function shoreSlope(x) {
    if (Math.abs(x / BAY_HALF) > BAY_CLAMP) return 0;
    const u = x / BAY_HALF;
    const p = Math.max(0, u);
    return (-250 * u - 105 * p * p) / BAY_HALF;
}

/** 1 donde La Barra es roca continua, 0 en las pocas roturas por donde entra el mar. */
export function reefOn(x) {
    const g = Math.sin(x * 0.0093 + 1.3) + 0.6 * Math.sin(x * 0.0231 + 0.4) + 0.3 * Math.sin(x * 0.061 + 2.0);
    const t = Math.min(1, Math.max(0, (g + 1.38) / 0.3));
    return t * t * (3 - 2 * t);
}

/** z de La Barra en x (casi recta). */
export function reefZ(x) {
    const u = bayU(x);
    return -REEF_DIST - 25 * u * u;
}
export const FOG_FAR = 2300;

/** Rumbo (º) + altitud (rad) → vector del mundo. */
export function bearingToDir(bearingDeg, altitude, target = new THREE.Vector3()) {
    const th = THREE.MathUtils.degToRad(bearingDeg - SEA_BEARING);
    const c = Math.cos(altitude);
    return target.set(Math.sin(th) * c, Math.sin(altitude), -Math.cos(th) * c).normalize();
}

export function sunDirectionAt(date, target = new THREE.Vector3()) {
    const p = SunCalc.getPosition(date, LAT, LNG);
    // SunCalc: acimut desde el sur, positivo hacia el oeste
    const bearing = THREE.MathUtils.radToDeg(p.azimuth) + 180;
    return bearingToDir(bearing, p.altitude, target);
}

export const TIME_PRESETS = [
    { id: "now", label: "Ahora" },
    { id: "morning", label: "Mañana" },
    { id: "noon", label: "Mediodía" },
    { id: "sunset", label: "Atardecer" },
    { id: "night", label: "Noche" },
];

export function presetDate(id) {
    if (id instanceof Date) return id; // hora concreta (p. ej. de la previsión)
    const now = new Date();
    const t = SunCalc.getTimes(now, LAT, LNG);
    switch (id) {
        case "morning":
            return new Date(t.sunrise.getTime() + 2.5 * 3600e3);
        case "noon":
            return new Date(t.solarNoon.getTime() + 1.0 * 3600e3);
        case "sunset":
            return new Date(t.sunset.getTime() - 22 * 60e3);
        case "night":
            return new Date(t.sunset.getTime() + 2.5 * 3600e3);
        default:
            return now;
    }
}

/** Preset por defecto: si ahora es de noche, abrimos con el atardecer. */
export function defaultPreset() {
    const alt = SunCalc.getPosition(new Date(), LAT, LNG).altitude;
    return alt > 0.05 ? "now" : "sunset";
}

// ---------------------------------------------------------------------------
// Iluminación dinámica: todo se deriva de la dirección del sol suavizada.
// ---------------------------------------------------------------------------
const C = (h) => new THREE.Color(h);
const ZEN_DAY = C("#2b78c9"), ZEN_GOLD = C("#41609a"), ZEN_NIGHT = C("#040a16");
const HOR_DAY = C("#bcdcec"), HOR_GOLD = C("#f6a96f"), HOR_NIGHT = C("#0f2133");
const SUN_DAY = C("#fff2df"), SUN_GOLD = C("#ff8f45");
const MOON = C("#a9c2e8");
const ZEN_GREY = C("#7f8d99"), HOR_GREY = C("#b9c2c8"), ZEN_CLEAR = C("#1f68c4");
const _grey = new THREE.Color();

export const MOON_DIR = bearingToDir(262, 0.42); // sobre el mar: reflejo visible desde la playa

export const env = {
    sunDir: new THREE.Vector3(0.3, 0.8, -0.4).normalize(),
    targetSunDir: new THREE.Vector3(0.3, 0.8, -0.4).normalize(),
    lightDir: new THREE.Vector3(),
    sunColor: new THREE.Color(),
    lightColor: new THREE.Color(),
    zenith: new THREE.Color(),
    horizon: new THREE.Color(),
    sunIntensity: 3,
    lightIntensity: 3,
    day: 1,
    golden: 0,
    night: 0,
    time: 0,
    timeScale: 1, // cámara lenta
    // Tiempo atmosférico (suavizado): nubosidad 0-1, lluvia 0-1, niebla 0-1, viento 0-1 (≈ km/h / 40)
    wx: { cloud: 0.47, rain: 0, fog: 0, wind: 0.35 },
    fogK: 1, // multiplicador de la distancia de niebla
};

/** Tiempo "de postal" (el que se ve sin el clima real): alisios suaves y algún cúmulo. */
export const DEFAULT_WEATHER = { cloud: 0.47, rain: 0, fog: 0, wind: 0.35 };
const wxTarget = { ...DEFAULT_WEATHER };

/** Fija el tiempo objetivo (o null para volver al de postal); la escena llega a él poco a poco. */
export function setWeather(w, immediate = false) {
    Object.assign(wxTarget, DEFAULT_WEATHER, w ?? {});
    if (immediate) Object.assign(env.wx, wxTarget);
}

const ss = THREE.MathUtils.smoothstep;

export function setTimePreset(id, immediate = false) {
    sunDirectionAt(presetDate(id), env.targetSunDir);
    if (immediate) env.sunDir.copy(env.targetSunDir);
}

export function updateEnv(dt) {
    env.time += dt;
    // Transición suave del sol al cambiar la hora (≈2 s)
    env.sunDir.lerp(env.targetSunDir, 1 - Math.exp(-dt * 1.6)).normalize();

    const e = Math.asin(THREE.MathUtils.clamp(env.sunDir.y, -1, 1));
    env.day = ss(e, -0.1, 0.12);
    env.golden = (1 - ss(e, 0.05, 0.45)) * ss(e, -0.12, 0.0);
    env.night = 1 - ss(e, -0.2, -0.02);

    env.zenith.copy(ZEN_NIGHT).lerp(ZEN_DAY, env.day).lerp(ZEN_GOLD, env.golden * 0.55);
    env.horizon.copy(HOR_NIGHT).lerp(HOR_DAY, env.day).lerp(HOR_GOLD, env.golden * 0.85);
    env.sunColor.copy(SUN_GOLD).lerp(SUN_DAY, ss(e, 0.04, 0.5));
    env.sunIntensity = 3.0 * ss(e, -0.03, 0.14);

    // Tiempo: transición de unos segundos hacia el objetivo
    const k = 1 - Math.exp(-dt * 0.6);
    for (const key in wxTarget) env.wx[key] += (wxTarget[key] - env.wx[key]) * k;
    const { cloud, rain, fog } = env.wx;
    const overcast = Math.min(1, ss(cloud, 0.5, 0.95) + rain * 0.5);
    // cielo despejado: azul más intenso y sol algo más fuerte
    const clear = 1 - ss(cloud, 0.08, 0.4);
    env.zenith.lerp(ZEN_CLEAR, clear * 0.45 * env.day);
    env.sunIntensity *= 1 + 0.12 * clear;
    env.zenith.lerp(_grey.copy(ZEN_NIGHT).lerp(ZEN_GREY, env.day), overcast * 0.7);
    env.horizon.lerp(_grey.copy(HOR_NIGHT).lerp(HOR_GREY, env.day), Math.max(overcast * 0.55, fog * 0.8));
    env.sunIntensity *= Math.max(0.08, 1 - 0.85 * overcast - 0.45 * fog);
    env.fogK = (1 - 0.88 * fog) * (1 - 0.45 * rain);

    // Luz principal: el sol de día, la luna de noche
    const moonW = env.night;
    env.lightDir.copy(MOON_DIR).lerp(env.sunDir, 1 - moonW).normalize();
    if (env.lightDir.y < 0.08) env.lightDir.y = 0.08;
    env.lightDir.normalize();
    env.lightColor.copy(env.sunColor).lerp(MOON, moonW);
    env.lightIntensity = env.sunIntensity + moonW * 1.1;
}

// ---------------------------------------------------------------------------
// Marcador (store mínimo para useSyncExternalStore)
// ---------------------------------------------------------------------------
const listeners = new Set();
let scores = [];

export const scoreStore = {
    subscribe(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
    },
    getSnapshot() {
        return scores;
    },
    set(i, value) {
        scores = scores.slice();
        scores[i] = value;
        listeners.forEach((fn) => fn());
    },
};

/** Datos de cada pista para la cámara (posición del balón, centro…). */
export const courtRuntime = [];
