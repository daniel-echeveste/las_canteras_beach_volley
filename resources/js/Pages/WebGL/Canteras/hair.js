import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/*
 * Pelo y vello facial de los personajes (Player.jsx), hechos a medida de la
 * cabeza en lugar de una media esfera encima.
 *
 * Coordenadas de la cabeza: centro en el origen, mira a +z. La cabeza es la
 * esfera de Player escalada [0.92, 1.05, 1] → semiejes HEAD.
 * Cada peinado es una "concha" paramétrica sobre esa forma:
 *   p = ángulo desde la coronilla (0 arriba, π abajo)
 *   φ = ángulo alrededor (0 delante, ±π detrás)
 * con su línea de nacimiento (frente / sienes / nuca) y, por debajo del
 * ecuador, el pelo cae recto en vez de seguir la cabeza hacia dentro.
 */

export const HEAD = { x: 0.115 * 0.92, y: 0.115 * 1.05, z: 0.115 };
const HALF_PI = Math.PI / 2;

/** Línea de nacimiento suave: ángulo p límite según φ, dado frente / lado / nuca. */
function hairline(front, side, back) {
    const a = (front + back) / 4 + side / 2;
    const b = (front - back) / 2;
    const c = (front + back) / 4 - side / 2;
    return (phi) => a + b * Math.cos(phi) + c * Math.cos(2 * phi);
}

/**
 * Línea de nacimiento real, por tramos alrededor de la cabeza (simétrica):
 * frente, entradas, patilla delante de la oreja, encima de la oreja, detrás
 * de la oreja y nuca. Valores = ángulo p (0 coronilla, π/2 altura de la oreja).
 */
function natural({ frente = 0.9, entradas = 1.0, patilla = 1.62, oreja = 1.22, trasOreja = 1.85, nuca = 2.2 } = {}) {
    const pts = [
        [0, frente],
        [0.55, entradas],
        [1.08, patilla],
        [1.45, oreja],
        [1.85, trasOreja],
        [Math.PI, nuca],
    ];
    return (phi) => {
        const a = Math.abs(((phi + Math.PI) % (Math.PI * 2)) - Math.PI);
        for (let i = 1; i < pts.length; i++) {
            if (a <= pts[i][0]) {
                const [x0, y0] = pts[i - 1];
                const [x1, y1] = pts[i];
                const t = (a - x0) / (x1 - x0);
                const e = t * t * (3 - 2 * t);
                return y0 + (y1 - y0) * e;
            }
        }
        return pts[pts.length - 1][1];
    };
}

/**
 * Concha paramétrica.
 * @param o.from(φ), o.to(φ)  rango de p
 * @param o.phi0, o.phi1      rango de φ (por defecto la vuelta entera)
 * @param o.k(p, φ)           volumen (1 = pegado a la cabeza)
 * @param o.drop              cuánto baja el pelo por cada radián bajo el ecuador
 * @param o.flare             cuánto se abre hacia fuera al caer
 * @param o.back              cuánto se va hacia atrás al caer
 * @param o.follow            sigue la cabeza también por debajo del ecuador (barbas)
 */
function shell(o) {
    const rows = o.rows ?? 26;
    const cols = o.cols ?? 44;
    const phi0 = o.phi0 ?? -Math.PI;
    const phi1 = o.phi1 ?? Math.PI;
    const drop = o.drop ?? 1.25;
    const pos = [];
    const uv = [];
    const idx = [];
    for (let j = 0; j <= cols; j++) {
        const phi = phi0 + ((phi1 - phi0) * j) / cols;
        const p0 = o.from ? o.from(phi) : 0;
        const p1 = o.to(phi);
        for (let i = 0; i <= rows; i++) {
            const p = p0 + ((p1 - p0) * i) / rows;
            let k = o.k(p, phi);
            // en peinados pegados, el borde (frente, patillas, nuca) se pega a la piel
            if (o.follow && o.taper !== 0) {
                const e = Math.min(1, Math.max(0, (p1 - p) / (o.taper ?? 0.35)));
                k = 1.012 + (k - 1.012) * (e * e * (3 - 2 * e));
            }
            let x;
            let y;
            let z;
            if (p <= HALF_PI || o.follow) {
                x = HEAD.x * k * Math.sin(p) * Math.sin(phi);
                y = HEAD.y * k * Math.cos(p);
                z = HEAD.z * k * Math.sin(p) * Math.cos(phi);
            } else {
                // por debajo del ecuador cae casi recto
                const t = p - HALF_PI;
                const f = 1 + (o.flare ?? 0.08) * t;
                x = HEAD.x * k * f * Math.sin(phi);
                y = -HEAD.y * k * t * drop;
                z = HEAD.z * k * f * Math.cos(phi) - (o.back ?? 0.02) * t * (1 - Math.abs(Math.cos(phi)) * 0.4);
            }
            pos.push(x, y, z);
            uv.push(j / cols, i / rows);
        }
    }
    const w = rows + 1;
    for (let j = 0; j < cols; j++) {
        for (let i = 0; i < rows; i++) {
            const a = j * w + i;
            const b = (j + 1) * w + i;
            idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
}

/** Cadena de esferas (coletas y trenzas) a lo largo de una curva, afinándose. */
function strand(points, r0, r1, n = 12, braid = 0) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const parts = [];
    for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const p = curve.getPoint(t);
        const r = r0 + (r1 - r0) * t;
        const s = new THREE.SphereGeometry(r, 10, 8);
        // trenza: los "nudos" se alternan de lado
        if (braid) s.translate(Math.sin(i * Math.PI * 0.5) * braid, 0, 0);
        s.scale(1, braid ? 1.25 : 1.35, 1);
        s.translate(p.x, p.y, p.z);
        parts.push(s);
    }
    return parts;
}

function tie(x, y, z, r, rotX = 0) {
    const t = new THREE.TorusGeometry(r, r * 0.35, 6, 14);
    t.rotateX(rotX);
    t.translate(x, y, z);
    return t;
}

function blob(x, y, z, r, sx = 1, sy = 1, sz = 1) {
    const s = new THREE.SphereGeometry(r, 16, 12);
    s.scale(sx, sy, sz);
    s.translate(x, y, z);
    return s;
}

// Rizos: relieve ondulado que da textura sin miles de esferas
const curls = (amp, f = 9) => (p, phi) => amp * (Math.sin(p * f) * Math.sin(phi * (f - 2)) * 0.6 + Math.sin(p * f * 1.7 + phi * 3) * 0.4);
const gauss = (x, w) => Math.exp(-(x * x) / w);

// Líneas de nacimiento habituales
const LINE = {
    corto: natural(),
    rapado: natural({ frente: 0.95, entradas: 1.08, patilla: 1.55, oreja: 1.2, trasOreja: 1.75, nuca: 2.1 }),
    pegado: natural({ frente: 0.92, entradas: 1.0, patilla: 1.6, oreja: 1.25, trasOreja: 1.9, nuca: 2.25 }),
};

const BUILD = {
    corto: () => [shell({ to: LINE.corto, k: (p) => 1.04 + 0.06 * Math.max(0, Math.cos(p)), cols: 60, follow: true })],
    rapado: () => [shell({ to: LINE.rapado, k: () => 1.018, cols: 60, follow: true })],
    tupe: () => [
        shell({
            to: LINE.corto,
            cols: 60,
            follow: true,
            k: (p, phi) => 1.035 + 0.03 * Math.max(0, Math.cos(p)) + 0.2 * gauss(p - 0.62, 0.06) * Math.max(0, Math.cos(phi)) ** 2,
        }),
    ],
    cresta: () => [
        shell({
            to: LINE.rapado,
            follow: true,
            k: (p, phi) => 1.016 + 0.22 * gauss(Math.sin(p) * Math.sin(phi), 0.012) * (0.55 + 0.45 * Math.cos(p * 0.9)),
            cols: 72,
        }),
    ],
    rizos: () => [shell({ to: natural({ frente: 0.85, entradas: 0.95, patilla: 1.55, oreja: 1.2, trasOreja: 1.9, nuca: 2.25 }), k: (p, phi) => 1.09 + 0.06 * Math.max(0, Math.cos(p)) + curls(0.03)(p, phi), rows: 34, cols: 60, follow: true })],
    afro: () => [shell({ to: natural({ frente: 0.72, entradas: 0.82, patilla: 1.25, oreja: 1.3, trasOreja: 1.65, nuca: 1.95 }), k: (p, phi) => 1.36 + 0.22 * Math.max(0, Math.cos(p)) + curls(0.035, 11)(p, phi), rows: 34, cols: 60, follow: true })],
    bob: () => [
        shell({
            to: hairline(1.0, 2.25, 2.4),
            k: (p) => 1.06 + 0.04 * Math.max(0, Math.cos(p)),
            flare: 0.18,
            drop: 1.0,
        }),
    ],
    largo: () => [
        shell({
            to: hairline(0.95, 2.6, 3.05),
            k: (p) => 1.05 + 0.04 * Math.max(0, Math.cos(p)),
            flare: 0.12,
            drop: 1.35,
            back: 0.05,
        }),
    ],
    ondulado: () => [
        shell({
            to: hairline(0.95, 2.7, 3.1),
            k: (p, phi) => 1.08 + 0.05 * Math.max(0, Math.cos(p)) + (p > HALF_PI ? 0.035 * Math.sin((p - HALF_PI) * 14 + phi * 2) : 0),
            flare: 0.22,
            drop: 1.3,
            back: 0.05,
            rows: 34,
        }),
    ],
    coleta: () => [
        shell({ to: LINE.pegado, k: () => 1.03, cols: 60, follow: true }),
        tie(0, 0.02, -0.128, 0.022, 0.35),
        ...strand([[0, 0.02, -0.14], [0, -0.05, -0.17], [0, -0.15, -0.175], [0, -0.24, -0.16]], 0.034, 0.016, 13),
    ],
    coleta_alta: () => [
        shell({ to: LINE.pegado, k: () => 1.03, cols: 60, follow: true }),
        tie(0, 0.105, -0.075, 0.022, -0.6),
        ...strand([[0, 0.12, -0.085], [0, 0.13, -0.15], [0, 0.04, -0.2], [0, -0.08, -0.2], [0, -0.17, -0.18]], 0.036, 0.016, 15),
    ],
    mono: () => [shell({ to: LINE.pegado, k: () => 1.03, cols: 60, follow: true }), blob(0, 0.095, -0.075, 0.058, 1, 0.85, 1), tie(0, 0.07, -0.06, 0.03, -0.9)],
    trenzas: () => [
        shell({
            to: LINE.pegado,
            follow: true,
            // raya en medio
            k: (p, phi) => 1.03 - 0.012 * gauss(Math.sin(phi) * Math.sin(p), 0.0006) * Math.max(0, Math.cos(phi)),
            cols: 60,
        }),
        ...strand([[0.085, -0.02, -0.05], [0.11, -0.12, -0.01], [0.105, -0.24, 0.07], [0.095, -0.34, 0.112]], 0.026, 0.017, 16, 0.006),
        ...strand([[-0.085, -0.02, -0.05], [-0.11, -0.12, -0.01], [-0.105, -0.24, 0.07], [-0.095, -0.34, 0.112]], 0.026, 0.017, 16, 0.006),
        tie(0.095, -0.32, 0.108, 0.016, 1.2),
        tie(-0.095, -0.32, 0.108, 0.016, 1.2),
    ],
};

/** Peinados que tapan las orejas. */
export const COVERS_EARS = new Set(["bob", "largo", "ondulado", "afro"]);

/** Bajo una gorra los peinados con volumen se aplastan. */
const UNDER_CAP = { tupe: "corto", cresta: "rapado", afro: "rizos", mono: "coleta" };

const CACHE = new Map();
/** Geometría (única, ya fusionada) de un peinado. `capped`: lleva gorra. */
export function hairGeometry(style, capped = false) {
    let s = BUILD[style] ? style : "corto";
    if (capped && UNDER_CAP[s]) s = UNDER_CAP[s];
    const key = s;
    if (!CACHE.has(key)) {
        const parts = BUILD[s]();
        CACHE.set(key, parts.length === 1 ? parts[0] : mergeGeometries(parts, false));
    }
    return CACHE.get(key);
}

// ---------------------------------------------------------------------------
// Vello facial
// ---------------------------------------------------------------------------
const FACIAL = {
    bigote: () => [blob(0, -0.031, 0.101, 0.021, 1.3, 0.3, 0.42)],
    perilla: () => [blob(0, -0.031, 0.101, 0.021, 1.3, 0.3, 0.42), blob(0, -0.09, 0.088, 0.02, 1, 1.05, 0.6)],
    barba_corta: () => [
        shell({
            phi0: -1.75,
            phi1: 1.75,
            from: hairline(2.2, 1.75, 1.75),
            to: hairline(2.75, 2.4, 2.4),
            k: () => 1.014,
            follow: true,
            taper: 0,
            rows: 12,
            cols: 30,
        }),
        blob(0, -0.031, 0.1, 0.02, 1.3, 0.28, 0.4),
    ],
    barba: () => [
        shell({
            phi0: -1.8,
            phi1: 1.8,
            from: hairline(2.2, 1.75, 1.75),
            to: hairline(2.85, 2.45, 2.45),
            k: (p, phi) => 1.025 + 0.045 * Math.max(0, Math.cos(phi)) * Math.max(0, p - 2.2),
            follow: true,
            taper: 0,
            rows: 14,
            cols: 32,
        }),
        blob(0, -0.031, 0.102, 0.022, 1.35, 0.32, 0.42),
    ],
};

/** Geometría del bigote / barba, o null. */
export function facialGeometry(style) {
    if (!FACIAL[style]) return null;
    const key = "f:" + style;
    if (!CACHE.has(key)) {
        const parts = FACIAL[style]();
        CACHE.set(key, parts.length === 1 ? parts[0] : mergeGeometries(parts, false));
    }
    return CACHE.get(key);
}

// ---------------------------------------------------------------------------
// Textura de mechones (se multiplica por el color del pelo)
// ---------------------------------------------------------------------------
let STRANDS = null;
export function strandTexture() {
    if (STRANDS || typeof document === "undefined") return STRANDS;
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = "#d9d9d9";
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 260; i++) {
        const x = Math.random() * 128;
        const v = 150 + Math.random() * 105;
        g.strokeStyle = `rgba(${v},${v},${v},${0.35 + Math.random() * 0.4})`;
        g.lineWidth = 0.6 + Math.random() * 1.4;
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x + (Math.random() - 0.5) * 8, 40, x + (Math.random() - 0.5) * 8, 90, x + (Math.random() - 0.5) * 6, 128);
        g.stroke();
    }
    STRANDS = new THREE.CanvasTexture(c);
    STRANDS.wrapS = STRANDS.wrapT = THREE.RepeatWrapping;
    STRANDS.repeat.set(6, 1);
    STRANDS.colorSpace = THREE.SRGBColorSpace;
    return STRANDS;
}
