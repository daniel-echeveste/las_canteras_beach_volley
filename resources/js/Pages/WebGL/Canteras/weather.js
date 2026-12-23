import { setWeather } from "./env";

/*
 * Tiempo real y previsión en Las Canteras (Open-Meteo, la misma fuente que /forecast).
 * La tarjeta del tiempo muestra "ahora", un día o una hora de la previsión; si
 * "Clima real" está activado, la escena adopta el tiempo de lo seleccionado:
 * nubes, lluvia, niebla y viento.
 */

const URL =
    "https://api.open-meteo.com/v1/forecast?latitude=28.128&longitude=-15.433" +
    "&current=temperature_2m,apparent_temperature,is_day,precipitation,rain,showers,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m" +
    "&hourly=temperature_2m,apparent_temperature,weather_code,cloud_cover,precipitation,precipitation_probability,wind_speed_10m,wind_direction_10m,is_day" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_direction_10m_dominant,cloud_cover_mean" +
    "&forecast_days=7&timezone=Atlantic%2FCanary";

const PREF = "canteras3d.climaReal";
const readPref = () => {
    try {
        return window.localStorage.getItem(PREF) !== "0";
    } catch {
        return true;
    }
};

// sel: { kind: "now" } | { kind: "day", i } | { kind: "hour", i }
let state = { status: "idle", data: null, real: typeof window !== "undefined" ? readPref() : true, sel: { kind: "now" } };
const subs = new Set();
const emit = () => subs.forEach((f) => f());

export const weatherStore = {
    get: () => state,
    subscribe(f) {
        subs.add(f);
        return () => subs.delete(f);
    },
};

// ---------------------------------------------------------------------------
// Entradas normalizadas: ahora, un día o una hora
// ---------------------------------------------------------------------------
const DAY_FMT = new Intl.DateTimeFormat("es-ES", { weekday: "short", day: "numeric" });
export function dayLabel(iso, i) {
    if (i === 0) return "Hoy";
    if (i === 1) return "Mañana";
    const [y, m, d] = iso.split("-").map(Number);
    const s = DAY_FMT.format(new Date(y, m - 1, d)).replace(/\./g, "");
    return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Fecha real de una hora "local" de Open-Meteo (hora canaria). */
export function hourDate(data, iso) {
    const [d, t] = iso.split("T");
    const [y, m, dd] = d.split("-").map(Number);
    const [h, mi] = t.split(":").map(Number);
    return new Date(Date.UTC(y, m - 1, dd, h, mi) - (data.utc_offset_seconds ?? 0) * 1000);
}

/** Primera hora de la previsión que aún no ha pasado. */
export function firstHourIndex(data) {
    const cur = data.current.time.slice(0, 13);
    return Math.max(0, data.hourly.time.findIndex((t) => t.slice(0, 13) >= cur));
}

export function entry(data, sel) {
    if (!data) return null;
    if (sel.kind === "day") {
        const d = data.daily;
        const i = sel.i;
        return {
            label: dayLabel(d.time[i], i),
            code: d.weather_code[i],
            isDay: 1,
            temp: d.temperature_2m_max[i],
            min: d.temperature_2m_min[i],
            wind: d.wind_speed_10m_max[i],
            dir: d.wind_direction_10m_dominant[i],
            cloud: d.cloud_cover_mean?.[i],
            // lluvia media en las horas en que llueve
            precip: (d.precipitation_sum[i] ?? 0) / 6,
            rainProb: d.precipitation_probability_max?.[i],
            rain: (d.precipitation_sum[i] ?? 0) > 1,
            windAvg: d.wind_speed_10m_max[i] * 0.8,
        };
    }
    if (sel.kind === "hour") {
        const h = data.hourly;
        const i = sel.i;
        const today = data.daily.time[0];
        const day = h.time[i].slice(0, 10);
        return {
            label: `${day === today ? "Hoy" : dayLabel(day, data.daily.time.indexOf(day))}, ${h.time[i].slice(11, 16)}`,
            code: h.weather_code[i],
            isDay: h.is_day[i],
            temp: h.temperature_2m[i],
            feels: h.apparent_temperature?.[i],
            wind: h.wind_speed_10m[i],
            dir: h.wind_direction_10m[i],
            cloud: h.cloud_cover?.[i],
            precip: h.precipitation?.[i] ?? 0,
            rainProb: h.precipitation_probability?.[i],
            rain: (h.precipitation_probability?.[i] ?? 0) >= 60,
            date: hourDate(data, h.time[i]),
        };
    }
    const c = data.current;
    return {
        label: "Ahora",
        code: c.weather_code,
        isDay: c.is_day,
        temp: c.temperature_2m,
        feels: c.apparent_temperature,
        wind: c.wind_speed_10m,
        dir: c.wind_direction_10m,
        cloud: c.cloud_cover,
        precip: Math.max(c.precipitation ?? 0, (c.rain ?? 0) + (c.showers ?? 0)),
        rain: (c.precipitation ?? 0) > 0.2,
    };
}

/**
 * Nubosidad de la escena: manda el tipo de cielo (lo que dice el icono), afinado
 * con el % de nubes. Así "soleado" y "nublado" se ven claramente distintos.
 */
function cloudFromCode(code, cover) {
    const byCode = code === 0 ? 0.05 : code === 1 ? 0.28 : code === 2 ? 0.55 : code === 3 ? 0.92 : code >= 45 ? 0.95 : 0.5;
    if (cover === undefined || cover === null) return byCode;
    return Math.min(1, Math.max(0, byCode * 0.7 + (cover / 100) * 0.3));
}

/** Traduce una entrada del tiempo a parámetros de la escena. */
export function sceneWeather(e) {
    const code = e.code;
    let rain = Math.min(1, (e.precip ?? 0) / 2.5);
    if (code >= 51 && code <= 57) rain = Math.max(rain, 0.25); // llovizna
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) rain = Math.max(rain, code % 10 >= 3 || code === 81 ? 0.6 : 0.4);
    if (code >= 95) rain = Math.max(rain, 0.85);
    if (code < 51) rain = 0;
    return {
        cloud: cloudFromCode(code, e.cloud),
        rain,
        fog: code === 45 || code === 48 ? 1 : 0,
        wind: Math.min(1, (e.windAvg ?? e.wind ?? 14) / 40),
    };
}

// ---------------------------------------------------------------------------
// Aplicar a la escena
// ---------------------------------------------------------------------------
// ?clima=despejado|nubes|nublado|lluvia|tormenta|niebla|viento fuerza un tiempo (para enseñar o probar la escena)
const FORCED = {
    despejado: { cloud: 0.05, wind: 0.2 },
    nubes: { cloud: 0.6, wind: 0.4 },
    nublado: { cloud: 0.92, wind: 0.4 },
    lluvia: { cloud: 1, rain: 0.6, wind: 0.5 },
    tormenta: { cloud: 1, rain: 1, wind: 0.9 },
    niebla: { cloud: 0.8, fog: 1, wind: 0.1 },
    viento: { cloud: 0.35, wind: 1 },
};
const forced = typeof window !== "undefined" ? FORCED[new URLSearchParams(window.location.search).get("clima")] : undefined;

// La primera vez (al cargar la página) el tiempo se aplica de golpe; después, con transición
let first = true;
function apply() {
    const immediate = first;
    first = false;
    if (forced) return setWeather(forced, true);
    const e = state.real ? entry(state.data, state.sel) : null;
    setWeather(e ? sceneWeather(e) : null, immediate);
}

export function setRealWeather(real) {
    state = { ...state, real };
    try {
        window.localStorage.setItem(PREF, real ? "1" : "0");
    } catch {
        // sin almacenamiento: solo para esta visita
    }
    apply();
    emit();
}

/** Elige qué tiempo mostrar (y, con clima real, poner en la escena). */
export function selectWeather(sel) {
    state = { ...state, sel };
    if (!state.real && sel.kind !== "now") return setRealWeather(true);
    apply();
    emit();
}

let timer = null;
export async function loadWeather() {
    if (state.status === "loading") return;
    state = { ...state, status: state.data ? "ok" : "loading" };
    if (forced) apply();
    emit();
    try {
        const res = await fetch(URL);
        if (!res.ok) throw new Error(res.status);
        state = { ...state, status: "ok", data: await res.json(), at: Date.now() };
    } catch {
        state = { ...state, status: state.data ? "ok" : "error" };
    }
    apply();
    emit();
    // se actualiza cada 15 minutos mientras la página está abierta
    clearTimeout(timer);
    timer = setTimeout(loadWeather, 15 * 60 * 1000);
}
