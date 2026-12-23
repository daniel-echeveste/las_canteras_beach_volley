import React, { useMemo, useRef, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { env, bearingToDir, shoreZ, shoreSlope, reefZ } from "./env";
import { facadeTextures, paveTexture, stoneTexture, copperTexture, latticeTexture, seeded } from "./textures";
import { sandHeight } from "./Nature";
import Island, { TEIDE_BEARING, TEIDE_DIST } from "./Island";
import { isClear, CAFE_X } from "./places";
import { COURTS } from "./Match";

export const PASEO_Z = 58; // muro del paseo (distancia a la orilla: sigue la curva de la bahía)

/** Caja larga a lo largo de x, doblada para seguir la orilla. */
export function curvedBox(w, h, d, y, dist, segments = 160) {
    const g = new THREE.BoxGeometry(w, h, d, segments, 1, 1);
    g.translate(0, y, dist);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + shoreZ(p.getX(i)));
    return g;
}

/** Coloca una geometría a una distancia de la orilla, girada como la costa. */
function alongShore(g, x, y, dist) {
    g.rotateY(-Math.atan(shoreSlope(x)));
    g.translate(x, y, dist + shoreZ(x));
    return g;
}
export const PASEO_Y = 1.25;

function colorize(geo, color) {
    const c = new THREE.Color(color);
    const n = geo.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
    geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    return geo;
}

// ---------------------------------------------------------------------------
// Paseo de Las Canteras: muro bajo, pavimento, farolas y palmeras.
// ---------------------------------------------------------------------------
function Promenade() {
    const pave = useMemo(() => {
        const t = paveTexture().clone();
        t.repeat.set(1400 / 3, 16 / 3);
        t.needsUpdate = true;
        return t;
    }, []);
    const wall = useMemo(() => curvedBox(1400, PASEO_Y + 0.4, 0.6, PASEO_Y / 2 + 0.1, PASEO_Z), []);
    const walk = useMemo(() => curvedBox(1400, 0.5, 16, PASEO_Y - 0.25, PASEO_Z + 8.3), []);
    return (
        <group>
            {/* Muro */}
            <mesh geometry={wall} castShadow receiveShadow>
                <meshStandardMaterial color="#e9e2d2" roughness={0.85} />
            </mesh>
            {/* Pavimento */}
            <mesh geometry={walk} receiveShadow>
                <meshStandardMaterial map={pave} color="#ffffff" roughness={0.9} />
            </mesh>
            <Lamps />
            <Palms />
        </group>
    );
}

function Lamps() {
    const posts = useRef();
    const heads = useRef();
    const headMat = useRef();
    const xs = useMemo(() => {
        const out = [];
        for (let x = -680; x <= 680; x += 26) out.push(x);
        return out;
    }, []);
    useEffect(() => {
        const m = new THREE.Matrix4();
        xs.forEach((x, i) => {
            m.makeTranslation(x, PASEO_Y + 2.2, PASEO_Z + 1.2 + shoreZ(x));
            posts.current.setMatrixAt(i, m);
            m.makeTranslation(x, PASEO_Y + 4.5, PASEO_Z + 1.2 + shoreZ(x));
            heads.current.setMatrixAt(i, m);
        });
        posts.current.instanceMatrix.needsUpdate = true;
        heads.current.instanceMatrix.needsUpdate = true;
    }, [xs]);
    useFrame(() => {
        headMat.current.emissiveIntensity = env.night * 6 + env.golden * 0.6;
    });
    return (
        <>
            <instancedMesh ref={posts} args={[undefined, undefined, xs.length]} castShadow>
                <cylinderGeometry args={[0.06, 0.09, 4.4, 6]} />
                <meshStandardMaterial color="#2b3338" metalness={0.6} roughness={0.4} />
            </instancedMesh>
            <instancedMesh ref={heads} args={[undefined, undefined, xs.length]}>
                <sphereGeometry args={[0.22, 12, 8]} />
                <meshStandardMaterial ref={headMat} color="#f3efe6" emissive="#ffc77a" />
            </instancedMesh>
        </>
    );
}

// ---------------------------------------------------------------------------
// Palmeras: palmera canaria (tronco grueso, copa densa de hojas pinnadas) y
// palmera datilera (más esbelta y alta). Se plantan en grupos de 4-5.
// ---------------------------------------------------------------------------
const PALM_TYPES = {
    // Phoenix canariensis
    canaria: { H: 6.2, r0: 0.46, r1: 0.4, bend: 0.25, fronds: 30, L: [3.6, 4.4], leaf: ["#3c7a2e", "#4f8f36", "#5d9a3e"], trunk: "#8a6b4a", knob: 0.62 },
    // Phoenix dactylifera
    datilera: { H: 8.8, r0: 0.26, r1: 0.2, bend: 0.9, fronds: 20, L: [3.0, 3.7], leaf: ["#5f8a5a", "#6f9866", "#7ea56f"], trunk: "#7d6650", knob: 0.36 },
    // Cocos nucifera: los de la arena de Las Canteras. Tronco fino, liso y curvado,
    // copa abierta de hojas largas que cuelgan, alguna seca, y cocos.
    cocotero: {
        H: 10.5, r0: 0.24, r1: 0.15, bend: 1.6, fronds: 18, L: [4.4, 5.4],
        leaf: ["#5c8f2e", "#6c9c36", "#7fae45"], trunk: "#b8ab93", knob: 0.26, leafW: 0.6,
        smooth: true, rise: [0.85, 0.45, 0.05], droop: [0.15, 0.17, 0.2], leafV: -0.5, leafLen: 1.15, dryP: 0.4, nuts: true,
    },
};
const PALM_TYPE_IDS = Object.keys(PALM_TYPES);

function palmGeometry(type) {
    const T = PALM_TYPES[type];
    const r = seeded(71 + PALM_TYPE_IDS.indexOf(type));
    const parts = [];
    const H = T.H;
    // eje del tronco con una ligera curva
    const axis = (t) => new THREE.Vector3(Math.pow(t, 2.2) * T.bend, t * H, 0);

    // Tronco: anillos de bases de hojas cortadas (patrón en rombo con color)
    const RS = 9, YS = 26;
    const tv = [], tc = [], ti = [];
    const cA = new THREE.Color(T.trunk), cB = new THREE.Color(T.trunk).multiplyScalar(T.smooth ? 0.84 : 0.72), tmp = new THREE.Color();
    for (let j = 0; j <= YS; j++) {
        const t = j / YS;
        const c = axis(t);
        const base = T.r0 + (T.r1 - T.r0) * t + (t < 0.08 ? (0.08 - t) * 2.2 : 0) + (t > 0.9 ? (t - 0.9) * 2.4 : 0);
        for (let i = 0; i <= RS; i++) {
            const a = (i / RS) * Math.PI * 2 + (j % 2) * (Math.PI / RS);
            const bump = 1 + (T.smooth ? 0.025 : 0.07) * (j % 2);
            tv.push(c.x + Math.cos(a) * base * bump, c.y, c.z + Math.sin(a) * base * bump);
            tmp.copy(j % 2 ? cA : cB).multiplyScalar(0.9 + r() * 0.2);
            tc.push(tmp.r, tmp.g, tmp.b);
            if (j > 0 && i > 0) {
                const p = (j - 1) * (RS + 1), n = j * (RS + 1);
                ti.push(p + i - 1, n + i - 1, p + i, p + i, n + i - 1, n + i);
            }
        }
    }
    const trunk = new THREE.BufferGeometry();
    trunk.setAttribute("position", new THREE.Float32BufferAttribute(tv, 3));
    trunk.setAttribute("color", new THREE.Float32BufferAttribute(tc, 3));
    trunk.setIndex(ti);
    trunk.computeVertexNormals();
    parts.push(trunk.toNonIndexed());

    const top = axis(1);
    // "Piña" donde nacen las hojas
    const knob = new THREE.SphereGeometry(T.knob, 9, 6);
    knob.scale(1, 1.25, 1);
    knob.translate(top.x, top.y + T.knob * 0.3, top.z);
    parts.push(colorize(knob, "#6d6a32"));

    // Cocos bajo la copa
    if (T.nuts)
        for (let k = 0; k < 7; k++) {
            const a = (k / 7) * Math.PI * 2 + r() * 0.5;
            const g = new THREE.SphereGeometry(0.17, 7, 5);
            g.scale(1, 1.15, 1);
            g.translate(top.x + Math.cos(a) * 0.3, top.y - 0.12 - (k % 2) * 0.22, top.z + Math.sin(a) * 0.3);
            parts.push(colorize(g, k % 3 ? "#6d7b2a" : "#8a5a2b"));
        }
    // Racimos de dátiles naranjas bajo la copa
    for (let k = 0; k < (T.nuts ? 0 : 4); k++) {
        const a = (k / 4) * Math.PI * 2 + r();
        const g = new THREE.ConeGeometry(0.22, 0.75, 6);
        g.rotateX(Math.PI);
        g.translate(top.x + Math.cos(a) * T.knob * 0.9, top.y - 0.35, top.z + Math.sin(a) * T.knob * 0.9);
        parts.push(colorize(g, k % 2 ? "#d9822b" : "#e39a35"));
    }

    // Hojas pinnadas: raquis curvado + folíolos en V a ambos lados
    const fv = [], fc = [];
    const leafCols = T.leaf.map((c) => new THREE.Color(c));
    const tip = new THREE.Color("#a8b85a");
    const dry = new THREE.Color(T.nuts ? "#b59a63" : "#a48a52");
    const pushTri = (a, b, c, col) => {
        fv.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
        for (let k = 0; k < 3; k++) fc.push(col.r, col.g, col.b);
    };
    for (let f = 0; f < T.fronds; f++) {
        // tres pisos: arriba (erguidas), medio (arqueadas) y abajo (colgantes)
        const tier = f % 3;
        const ang = (f / T.fronds) * Math.PI * 2 * 2.618 + r() * 0.3;
        const dir = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
        const side = new THREE.Vector3(-dir.z, 0, dir.x);
        const L = T.L[0] + r() * (T.L[1] - T.L[0]) - (tier === 0 ? 0.6 : 0);
        const isDry = tier === 2 && r() < (T.dryP ?? 0.18);
        // las hojas secas cuelgan pegadas al tronco
        const rise = isDry ? -1.1 : (T.rise ?? [1.35, 0.75, 0.15])[tier] + (r() - 0.5) * 0.2;
        const droop = isDry ? 0.05 : (T.droop ?? [0.2, 0.3, 0.42])[tier];
        const base = leafCols[Math.floor(r() * leafCols.length)];
        const SEG = 11;
        const pt = (s) => {
            const l = (s / SEG) * L;
            const p = top.clone().addScaledVector(dir, l + T.knob * 0.5);
            p.y += T.knob * 0.4 + rise * l - droop * l * l;
            return p;
        };
        let prev = pt(0);
        for (let s = 1; s <= SEG; s++) {
            const c = pt(s);
            const t = s / SEG;
            const col = (isDry ? dry : base).clone().lerp(isDry ? dry : tip, t * t * 0.55);
            // raquis
            pushTri(prev, c, prev.clone().add(new THREE.Vector3(0, -0.06, 0)), col);
            // folíolos: más largos en el centro, cortos en base y punta
            const len = (T.leafLen ?? 1) * 0.95 * Math.sin(Math.PI * Math.min(1, t * 1.1)) + 0.12;
            const fwd = c.clone().sub(prev).normalize();
            for (const sg of [1, -1]) {
                const out = side.clone().multiplyScalar(sg * len).addScaledVector(fwd, len * 0.55);
                out.y += len * (T.leafV ?? (tier === 2 ? -0.15 : 0.18)); // forma de V (o colgando, en el cocotero)
                const a = prev.clone().lerp(c, T.leafW ?? 0.2);
                const b = c.clone();
                const e = a.clone().add(out);
                const e2 = b.clone().add(out).addScaledVector(fwd, -0.05);
                pushTri(a, b, e, col);
                pushTri(b, e2, e, col.clone().multiplyScalar(0.9));
            }
            prev = c;
        }
    }
    const fronds = new THREE.BufferGeometry();
    fronds.setAttribute("position", new THREE.Float32BufferAttribute(fv, 3));
    fronds.setAttribute("color", new THREE.Float32BufferAttribute(fc, 3));
    fronds.computeVertexNormals();
    parts.push(fronds);

    return mergeGeometries(
        parts.map((g) => {
            const out = g.index ? g.toNonIndexed() : g;
            if (out.attributes.uv) out.deleteAttribute("uv");
            if (out.attributes.normal === undefined) out.computeVertexNormals();
            return out;
        })
    );
}

/** Un grupo de 4-5 palmeras alrededor de (cx, cz), inclinadas hacia fuera. */
function palmCluster(r, cx, cy, cz, spread, out, yFn, pickType) {
    const n = 4 + (r() < 0.5 ? 1 : 0);
    const a0 = r() * Math.PI * 2;
    for (let k = 0; k < n; k++) {
        const a = a0 + (k / n) * Math.PI * 2 + (r() - 0.5) * 0.6;
        const d = k === 0 ? r() * 0.4 : spread * (0.6 + r() * 0.5);
        const x = cx + Math.cos(a) * d;
        const z = cz + Math.sin(a) * d;
        const type = pickType ? pickType(r) : r() < 0.68 ? "canaria" : "datilera";
        const coco = type === "cocotero";
        out.push({
            x,
            y: yFn ? yFn(x, z) : cy,
            z,
            // el cocotero curva el tronco hacia el mismo lado al que se inclina
            rot: coco ? -a + (r() - 0.5) * 0.5 : r() * Math.PI * 2,
            s: (coco ? 0.78 : 0.8) + r() * 0.45 - (k === 0 ? 0 : 0.05),
            type,
            // inclinación hacia fuera del grupo
            lean: coco ? (k === 0 ? 0.03 + r() * 0.06 : 0.07 + r() * 0.16) : k === 0 ? (r() - 0.5) * 0.06 : 0.05 + r() * 0.1,
            leanDir: a,
        });
    }
}

let PALM_SPOTS = null;
let SAND_PALMS = null;
/** Palmeras del paseo: [x, y, z, giro, escala]. Compartido con las terrazas para no chocar. */
export function palmSpots() {
    if (!PALM_SPOTS) {
        const r = seeded(5);
        const list = [];
        for (let x = -650; x <= 650; x += 70 + r() * 40) {
            if (Math.abs(x - CAFE_X) < 14) continue;
            palmCluster(r, x, PASEO_Y, PASEO_Z + 13.6 + shoreZ(x), 1.6, list);
        }
        PALM_SPOTS = list.map((p) => Object.assign([p.x, p.y, p.z, p.rot, p.s], { meta: p }));
    }
    return PALM_SPOTS;
}

/** Grupos de cocoteros en la arena junto al muro del paseo. */
function sandPalmSpots() {
    if (!SAND_PALMS) {
        const r = seeded(55);
        SAND_PALMS = [];
        for (let x = -600; x <= 600; x += 55 + r() * 45) {
            // dejar libre la vista de las pistas desde el paseo
            if (x > -25 && x < 50) continue;
            const cz = PASEO_Z - 5.2 - r() * 1.5 + shoreZ(x);
            if (!isClear(x, cz)) continue;
            palmCluster(r, x, 0, cz, 2.4, SAND_PALMS, (px, pz) => sandHeight(px, pz) - 0.1, () => "cocotero");
        }
        // Grupo entre el paseo y la pista 1
        const p1 = COURTS[0];
        palmCluster(r, p1.x - 1, 0, (p1.z + 4 + PASEO_Z + shoreZ(p1.x)) / 2 + 1, 2.3, SAND_PALMS, (px, pz) => sandHeight(px, pz) - 0.1, () => "cocotero");
    }
    return SAND_PALMS;
}

/** Balanceo con el viento: más en la copa que en la base. */
function swayMaterial() {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
    const uniforms = { uTime: { value: 0 }, uWind: { value: 0.35 } };
    mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, uniforms);
        sh.vertexShader = sh.vertexShader
            .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uWind;")
            .replace(
                "#include <begin_vertex>",
                `#include <begin_vertex>
                {
                    vec2 ph = vec2(instanceMatrix[3][0], instanceMatrix[3][2]) * 0.37;
                    float h = max(transformed.y, 0.0) / 7.0;
                    float amp = (0.05 + 0.16 * uWind) * h * h;
                    float sw = sin(uTime * (0.9 + 0.5 * uWind) + ph.x + ph.y);
                    transformed.x += sw * amp;
                    transformed.z += cos(uTime * 0.7 + ph.x) * amp * 0.5;
                    // aleteo de las hojas
                    float leaf = smoothstep(0.85, 1.1, h);
                    transformed.y += sin(uTime * (2.4 + 2.0 * uWind) + transformed.x * 1.7 + transformed.z * 1.3 + ph.y) * 0.07 * (0.4 + uWind) * leaf;
                }`
            );
    };
    mat.userData.uniforms = uniforms;
    mat.customProgramCacheKey = () => "palm-sway";
    return mat;
}

function Palms() {
    const refs = useRef({});
    const geos = useMemo(() => Object.fromEntries(PALM_TYPE_IDS.map((t) => [t, palmGeometry(t)])), []);
    const mat = useMemo(swayMaterial, []);
    const all = useMemo(() => [...palmSpots().map((p) => p.meta), ...sandPalmSpots()], []);
    const counts = useMemo(() => Object.fromEntries(PALM_TYPE_IDS.map((t) => [t, all.filter((p) => p.type === t).length])), [all]);
    useEffect(() => {
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const tilt = new THREE.Quaternion();
        const idx = {};
        all.forEach((p) => {
            q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rot);
            tilt.setFromAxisAngle(new THREE.Vector3(Math.sin(p.leanDir), 0, -Math.cos(p.leanDir)), p.lean);
            q.premultiply(tilt);
            m.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(p.s, p.s, p.s));
            idx[p.type] = idx[p.type] ?? 0;
            refs.current[p.type].setMatrixAt(idx[p.type]++, m);
        });
        PALM_TYPE_IDS.forEach((t) => refs.current[t] && (refs.current[t].instanceMatrix.needsUpdate = true));
    }, [all]);
    useFrame(() => {
        mat.userData.uniforms.uTime.value = env.time;
        mat.userData.uniforms.uWind.value = env.wx.wind;
    });
    return (
        <>
            {PALM_TYPE_IDS.filter((t) => counts[t] > 0).map((t) => (
                <instancedMesh key={t} ref={(el) => (refs.current[t] = el)} args={[geos[t], mat, counts[t]]} castShadow receiveShadow frustumCulled={false} />
            ))}
        </>
    );
}

// ---------------------------------------------------------------------------
// Fachada urbana: hoteles y edificios de viviendas frente al mar.
// ---------------------------------------------------------------------------
const FACADE_COLORS = ["#f6f1e8", "#efe2c9", "#e8d6b5", "#f3e9d9", "#dce6ea", "#f1dbc6", "#ffffff", "#e9d29f", "#cfe0d9", "#f2d0c2"];

function buildingBox(w, h, d, color, uOffset) {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv;
    const TW = 12, TH = 6.4;
    // orden de caras: +x, -x, +y, -y, +z, -z (4 vértices cada una)
    for (let face = 0; face < 6; face++) {
        for (let k = 0; k < 4; k++) {
            const i = face * 4 + k;
            if (face === 2 || face === 3) {
                uv.setXY(i, 0.02, 0.97);
                continue;
            }
            const horiz = face < 2 ? d : w;
            uv.setXY(i, uv.getX(i) * (horiz / TW) + uOffset, uv.getY(i) * (h / TH));
        }
    }
    g.translate(0, h / 2, 0);
    return colorize(g, color);
}

function Buildings() {
    const { geometry, material } = useMemo(() => {
        const r = seeded(21);
        const parts = [];
        const rows = [
            { z: 76, hMin: 10, hMax: 34, depth: [14, 22] },
            { z: 104, hMin: 16, hMax: 46, depth: [18, 26] },
            { z: 140, hMin: 20, hMax: 54, depth: [20, 30] },
        ];
        rows.forEach((row, ri) => {
            let x = -660 + r() * 10;
            while (x < 640) {
                const w = 14 + r() * 20;
                // calles perpendiculares al paseo
                if (r() < 0.12) {
                    x += 9 + r() * 5;
                    continue;
                }
                const h = row.hMin + Math.pow(r(), 1.6) * (row.hMax - row.hMin);
                const d = row.depth[0] + r() * (row.depth[1] - row.depth[0]);
                const col = new THREE.Color(FACADE_COLORS[Math.floor(r() * FACADE_COLORS.length)]);
                if (ri > 0) col.multiplyScalar(0.94 - ri * 0.04);
                const g = buildingBox(w, h, d, col, r());
                alongShore(g, x + w / 2, PASEO_Y - 0.5, row.z + d / 2 + r() * 3);
                parts.push(g);
                // ático retranqueado en algunos edificios
                if (r() < 0.35 && h > 18) {
                    const a = buildingBox(w * 0.6, 3.2, d * 0.6, col, r());
                    alongShore(a, x + w / 2, PASEO_Y - 0.5 + h, row.z + d / 2 + 2);
                    parts.push(a);
                }
                x += w + 0.4;
            }
        });
        const geometry = mergeGeometries(parts);
        const { map, emissive } = facadeTextures();
        const material = new THREE.MeshStandardMaterial({
            vertexColors: true,
            map,
            emissiveMap: emissive,
            emissive: new THREE.Color("#ffd29a"),
            emissiveIntensity: 0,
            roughness: 0.75,
        });
        return { geometry, material };
    }, []);
    useFrame(() => {
        material.emissiveIntensity = env.night * 2.2 + env.golden * 0.15;
    });
    return <mesh geometry={geometry} material={material} castShadow receiveShadow />;
}

// ---------------------------------------------------------------------------
// Sombrillas y toallas para dar vida a la playa (fuera de las pistas).
// ---------------------------------------------------------------------------
const UMBRELLA_COLORS = ["#1CA9C9", "#FFD369", "#FFA500", "#e63946", "#ffffff", "#0D5C6E", "#f28482", "#84a59d"];

let BEACH_SPOTS = null;
/** Sombrillas con su toalla (la toalla está en x+1.6, z+0.5, girada rot+0.4). */
export function beachSpots() {
    if (!BEACH_SPOTS) {
        const r = seeded(9);
        BEACH_SPOTS = [];
        while (BEACH_SPOTS.length < 90) {
            const x = (r() * 2 - 1) * 520;
            if (Math.abs(x) < 62) continue;
            const z = 9 + r() * 40 + shoreZ(x);
            BEACH_SPOTS.push({ x, z, y: sandHeight(x, z), c: UMBRELLA_COLORS[Math.floor(r() * UMBRELLA_COLORS.length)], tilt: (r() - 0.5) * 0.3, rot: r() * 6.28, tc: UMBRELLA_COLORS[Math.floor(r() * UMBRELLA_COLORS.length)] });
        }
    }
    return BEACH_SPOTS;
}

function BeachLife() {
    const poles = useRef();
    const tops = useRef();
    const towels = useRef();
    const spots = beachSpots();
    useEffect(() => {
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const e = new THREE.Euler();
        const c = new THREE.Color();
        spots.forEach((s, i) => {
            e.set(s.tilt, s.rot, s.tilt * 0.5);
            q.setFromEuler(e);
            m.compose(new THREE.Vector3(s.x, s.y + 1.1, s.z), q, new THREE.Vector3(1, 1, 1));
            poles.current.setMatrixAt(i, m);
            const top = new THREE.Vector3(0, 1.1, 0).applyQuaternion(q);
            m.compose(new THREE.Vector3(s.x + top.x, s.y + 1.1 + top.y, s.z + top.z), q, new THREE.Vector3(1, 1, 1));
            tops.current.setMatrixAt(i, m);
            tops.current.setColorAt(i, c.set(s.c));
            e.set(0, s.rot + 0.4, 0);
            q.setFromEuler(e);
            m.compose(new THREE.Vector3(s.x + 1.6, s.y + 0.02, s.z + 0.5), q, new THREE.Vector3(1, 1, 1));
            towels.current.setMatrixAt(i, m);
            towels.current.setColorAt(i, c.set(s.tc));
        });
        [poles, tops, towels].forEach((r) => {
            r.current.instanceMatrix.needsUpdate = true;
            if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true;
        });
    }, [spots]);
    return (
        <>
            <instancedMesh ref={poles} args={[undefined, undefined, spots.length]}>
                <cylinderGeometry args={[0.025, 0.025, 2.2, 5]} />
                <meshStandardMaterial color="#d9d4ca" />
            </instancedMesh>
            <instancedMesh ref={tops} args={[undefined, undefined, spots.length]} castShadow>
                <coneGeometry args={[1.15, 0.42, 10, 1, true]} />
                <meshStandardMaterial side={THREE.DoubleSide} roughness={0.8} />
            </instancedMesh>
            <instancedMesh ref={towels} args={[undefined, undefined, spots.length]} receiveShadow>
                <boxGeometry args={[0.9, 0.02, 1.8]} />
                <meshStandardMaterial roughness={0.95} />
            </instancedMesh>
        </>
    );
}

// ---------------------------------------------------------------------------
// Hitos del paisaje
// ---------------------------------------------------------------------------
function hillGeometry(seed, detail = 5) {
    const g = new THREE.IcosahedronGeometry(1, detail);
    const p = g.attributes.position;
    const r = seeded(seed);
    const ph = [r() * 10, r() * 10, r() * 10];
    for (let i = 0; i < p.count; i++) {
        const v = new THREE.Vector3().fromBufferAttribute(p, i);
        const n =
            Math.sin(v.x * 3.1 + ph[0]) * Math.sin(v.z * 2.7 + ph[1]) * 0.12 +
            Math.sin(v.x * 7.3 + v.z * 5.1 + ph[2]) * 0.05 +
            Math.sin(v.x * 15 + v.z * 13) * 0.02;
        v.multiplyScalar(1 + n);
        p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
}

function Isleta() {
    const geos = useMemo(() => [hillGeometry(1), hillGeometry(2), hillGeometry(3), hillGeometry(4)], []);
    const hills = [
        [820, -40, 150, 230, 160, 0],
        [1000, 60, 220, 300, 200, 1],
        [930, -260, 140, 200, 150, 2],
        [1180, -120, 260, 260, 260, 3],
    ];
    return (
        <group>
            {hills.map(([x, z, h, rx, rz, gi], i) => (
                <mesh key={i} geometry={geos[gi]} position={[x, -h * 0.25, z]} scale={[rx, h, rz]}>
                    <meshStandardMaterial color={i % 2 ? "#7b5a44" : "#8a6650"} roughness={1} flatShading />
                </mesh>
            ))}
        </group>
    );
}

/** Caja con UV en metros (la textura se repite cada 4 m en todas las caras). */
function meterBox(w, h, d, x, y, z, tile = 4) {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let face = 0; face < 6; face++)
        for (let k = 0; k < 4; k++) {
            const i = face * 4 + k;
            uv.setXY(i, (uv.getX(i) * dims[face][0]) / tile, (uv.getY(i) * dims[face][1]) / tile);
        }
    g.translate(x, y + h / 2, z);
    return g;
}

/*
 * Auditorio Alfredo Kraus (Óscar Tusquets), visto desde la playa: volúmenes
 * escalonados de arenisca clara con una torre en cada extremo, terrazas bajas
 * delante, lucernario acristalado con cúpula blanca en el centro, el bloque de
 * paneles de cobre a la izquierda y el muro de piedra volcánica frente al mar.
 *
 * Coordenadas locales: x a lo ancho de la fachada, +z hacia la playa.
 */
const AUD_X = -742; // al final de la playa, en La Cícer
const AUD_BASE = 6; // altura del zócalo
// [cx, ancho, alto, cz, fondo, nº de plantas con ventanas]
const AUD_VOLUMES = [
    [4, 56, 33, -20, 32, 0], // sala principal
    [-28, 12, 42, -7, 14, 7], // torre izquierda
    [-17, 34, 22, 0, 12, 4], // escalón izquierdo
    [-21, 18, 12, 8, 8, 2], // terraza baja izquierda
    [6, 12, 7, 5, 18, 0], // plataforma central (escaleras)
    [23, 22, 25, -1, 10, 5], // escalón derecho
    [27, 26, 13, 7, 10, 2], // terraza baja derecha
    [39, 10, 38, -12, 16, 7], // torre derecha
    [47, 14, 9, -3, 22, 1], // remate derecho
];

function Auditorio() {
    const lantern = useRef();
    const winMat = useRef();

    const { stone, plinth, windows } = useMemo(() => {
        const stone = mergeGeometries(AUD_VOLUMES.map(([cx, w, h, cz, d]) => meterBox(w, h, d, cx, AUD_BASE, cz)));
        const plinth = mergeGeometries([
            meterBox(116, AUD_BASE, 58, 0, 0, -11), // zócalo
            meterBox(150, 3.2, 2.4, -4, 0, 24), // muro de piedra volcánica de la orilla
        ]);
        // Ventanas pequeñas y dispersas en las fachadas delanteras
        const r = seeded(61);
        const windows = [];
        AUD_VOLUMES.forEach(([cx, w, h, cz, d, floors]) => {
            const front = cz + d / 2 + 0.1;
            for (let f = 0; f < floors; f++) {
                const y = AUD_BASE + 3 + f * 4.2;
                if (y + 2 > AUD_BASE + h) break;
                for (let x = cx - w / 2 + 2.5; x < cx + w / 2 - 2; x += 3.2) {
                    if (r() < 0.45) windows.push([x, y, front]);
                }
            }
        });
        return { stone, plinth, windows };
    }, []);

    const winRef = useRef();
    useEffect(() => {
        const m = new THREE.Matrix4();
        windows.forEach(([x, y, z], i) => {
            m.makeTranslation(x, y, z);
            winRef.current.setMatrixAt(i, m);
        });
        winRef.current.instanceMatrix.needsUpdate = true;
    }, [windows]);

    useFrame(() => {
        lantern.current.emissiveIntensity = env.night * 1.4 + env.golden * 0.2;
        winMat.current.emissiveIntensity = env.night * 1.8;
    });

    const stoneMap = stoneTexture();
    const top = AUD_BASE + 33;

    return (
        <group position={[AUD_X, 0, 40 + shoreZ(AUD_X)]} rotation={[0, Math.PI / 2 - Math.atan(shoreSlope(AUD_X)), 0]}>
            {/* Explanada bajo el edificio */}
            <mesh position={[-10, 0.5, -20]} receiveShadow>
                <boxGeometry args={[140, 1, 120]} />
                <meshStandardMaterial color="#cbbfa8" roughness={0.95} />
            </mesh>
            <mesh geometry={plinth} castShadow receiveShadow>
                <meshStandardMaterial map={stoneMap} color="#6f655b" roughness={0.95} />
            </mesh>
            <mesh geometry={stone} castShadow receiveShadow>
                <meshStandardMaterial map={stoneMap} color="#f6e6c4" roughness={0.85} />
            </mesh>
            {/* Cubierta clara de la sala */}
            <mesh position={[4, top + 0.3, -20]}>
                <boxGeometry args={[56.4, 0.6, 32.4]} />
                <meshStandardMaterial color="#efe6d6" roughness={0.7} />
            </mesh>
            {/* Bloque de paneles de cobre */}
            <mesh position={[-43, AUD_BASE + 14, -1]} castShadow>
                <boxGeometry args={[14, 28, 10]} />
                <meshStandardMaterial map={copperTexture()} color="#ffffff" roughness={0.6} metalness={0.25} />
            </mesh>
            {/* Lucernario acristalado + cúpula blanca + veleta */}
            <mesh position={[4, top + 5, -20]}>
                <cylinderGeometry args={[5.4, 5.8, 10, 24, 1, true]} />
                <meshStandardMaterial ref={lantern} map={latticeTexture()} metalness={0.3} roughness={0.2} emissive="#bfefff" emissiveIntensity={0} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[4, top + 10.2, -20]} castShadow>
                <sphereGeometry args={[6, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color="#f7f7f4" roughness={0.4} />
            </mesh>
            <mesh position={[4, top + 10.2, -20]}>
                <cylinderGeometry args={[6.3, 6.3, 0.6, 24]} />
                <meshStandardMaterial color="#f7f7f4" roughness={0.4} />
            </mesh>
            <mesh position={[4, top + 18.5, -20]}>
                <cylinderGeometry args={[0.15, 0.15, 5, 6]} />
                <meshStandardMaterial color="#555" metalness={0.6} />
            </mesh>
            {/* Ventanas */}
            <instancedMesh ref={winRef} args={[undefined, undefined, windows.length]}>
                <boxGeometry args={[1.3, 1.8, 0.3]} />
                <meshStandardMaterial ref={winMat} color="#2a3138" roughness={0.3} emissive="#ffd39a" emissiveIntensity={0} />
            </instancedMesh>
            {/* Escollera de bolos volcánicos delante del muro */}
            {Array.from({ length: 34 }).map((_, i) => (
                <mesh key={i} position={[-70 + i * 4.2, 0.5, 27 + (i % 3) * 1.4]} scale={[1.8 + (i % 4) * 0.4, 1, 1.6]} rotation={[0, i * 1.7, 0]}>
                    <dodecahedronGeometry args={[1, 0]} />
                    <meshStandardMaterial color="#3a3532" roughness={1} flatShading />
                </mesh>
            ))}
        </group>
    );
}

// ---------------------------------------------------------------------------
// Rótulos de lugares
// ---------------------------------------------------------------------------
const LABELS = [
    { text: "La Barra", sub: "arrecife natural", pos: [-60, 6, reefZ(-60)] },
    { text: "Paseo de Las Canteras", pos: [140, 9, PASEO_Z + 4 + shoreZ(140)] },
    { text: "La Isleta", pos: [900, 190, 40] },
    { text: "Auditorio Alfredo Kraus", pos: [AUD_X, 66, 36 + shoreZ(AUD_X)] },
    { text: "Teide", sub: "Tenerife", pos: bearingToDir(TEIDE_BEARING, 0).multiplyScalar(TEIDE_DIST).setY(125).toArray() },
    { text: "Montaña de Gáldar", pos: bearingToDir(264, 0).multiplyScalar(2080).setY(90).toArray() },
    { text: "La cumbre", sub: "Pico de las Nieves", pos: bearingToDir(211, 0).multiplyScalar(2620).setY(200).toArray() },
];

export function Labels() {
    return LABELS.map((l) => (
        <Html key={l.text} position={l.pos} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
            <div className="whitespace-nowrap rounded-full bg-[#0A2E37]/70 backdrop-blur px-3 py-1 text-center text-white shadow-lg ring-1 ring-white/20">
                <span className="text-[12px] font-bold tracking-wide">{l.text}</span>
                {l.sub && <span className="ml-1.5 text-[11px] text-white/70">{l.sub}</span>}
            </div>
        </Html>
    ));
}

/** Terreno más allá de los extremos de la playa (La Cícer y La Puntilla). */
function Land() {
    const sides = [-1, 1].map((sgn) => {
        const x0 = 805, x1 = 3000;
        const z0 = shoreZ(sgn * x0);
        const z1 = 1500;
        return { pos: [(sgn * (x0 + x1)) / 2, 0, (z0 + z1) / 2], size: [x1 - x0, 0.8, z1 - z0] };
    });
    return sides.map((l, i) => (
        <mesh key={i} position={l.pos} receiveShadow>
            <boxGeometry args={l.size} />
            <meshStandardMaterial color="#b3a58f" roughness={1} />
        </mesh>
    ));
}

export default function City() {
    return (
        <>
            <Land />
            <Promenade />
            <Buildings />
            <BeachLife />
            <Isleta />
            <Auditorio />
            <Island />
        </>
    );
}
