import React, { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { env, bearingToDir } from "./env";
import { seeded } from "./textures";

/*
 * Orografía de Gran Canaria vista desde Las Canteras, hacia el oeste y suroeste
 * (por detrás del Auditorio), de delante hacia atrás:
 *   - Costa norte: acantilados con el llano de arriba salpicado de casas
 *     (El Rincón, Arucas, Bañaderos...) que acaban en Gáldar.
 *   - Montaña de Gáldar: el cono que asoma al final de la costa.
 *   - Medianías: lomas pardo-verdosas con pueblos blancos y la Montaña de Arucas.
 *   - La cumbre: la silueta azulada del centro de la isla (Pico de las Nieves).
 *   - Tenerife y el Teide al fondo, sobre el mar.
 *
 * Son "telones" curvos alrededor de las pistas: a esa distancia basta la silueta,
 * y la neblina (color del horizonte) los va separando por capas como en la foto.
 */

const CENTER = new THREE.Vector3(0, 0, 30);
export const TEIDE_BEARING = 276;
export const TEIDE_DIST = 2600;

// ---------------------------------------------------------------------------
// Perfiles
// ---------------------------------------------------------------------------
const bump = (b, c, h, w, p = 2) => h * Math.exp(-Math.pow(Math.abs(b - c) / w, p));
const ripple = (b, seed, amp) =>
    amp * (Math.sin(b * 0.9 + seed) * 0.5 + Math.sin(b * 2.3 + seed * 1.7) * 0.3 + Math.sin(b * 5.1 + seed * 2.9) * 0.2);
const ends = (b, b0, b1, fade) => THREE.MathUtils.smoothstep(b, b0, b0 + fade) * (1 - THREE.MathUtils.smoothstep(b, b1 - fade, b1));

const LAYERS = [
    {
        // La cumbre
        name: "cumbre",
        b0: 182, b1: 256, dist: () => 2620,
        height: (b) =>
            ends(b, 182, 256, 10) *
            (Math.max(85 + ripple(b, 1, 18), bump(b, 211, 215, 9, 1.5), bump(b, 200, 165, 7, 1.5), bump(b, 226, 185, 8, 1.5), bump(b, 241, 130, 7, 1.5)) + ripple(b * 3.1, 5, 9)),
        albedo: "#8a96a2", haze: 0.46, towns: 0, seed: 1,
    },
    {
        // Medianías
        name: "medianias",
        b0: 188, b1: 260, dist: () => 2250,
        height: (b) =>
            ends(b, 188, 260, 6) *
            Math.max(72 + ripple(b, 4, 20), bump(b, 214, 130, 5), bump(b, 233, 125, 2.6, 1.4), bump(b, 247, 95, 6)),
        albedo: "#76774a", haze: 0.2, towns: 0.55, seed: 2,
    },
    {
        // Montaña de Gáldar
        name: "galdar",
        b0: 257, b1: 271, dist: () => 2080,
        height: (b) => 78 * Math.max(0, 1 - Math.abs(b - 264) / 6.5) ** 1.25 + 4,
        albedo: "#94705a", haze: 0.3, towns: 0.15, seed: 3,
    },
    {
        // Costa norte: lomas de la ciudad y acantilados hasta Gáldar
        name: "costa",
        b0: 194, b1: 269, dist: (b) => THREE.MathUtils.lerp(1450, 1980, (b - 194) / 75),
        height: (b) =>
            (1 - THREE.MathUtils.smoothstep(b, 265, 269)) *
            (28 + ripple(b, 7, 5) + 22 * (1 - THREE.MathUtils.smoothstep(b, 206, 232)) + bump(b, 222, 14, 4)),
        albedo: "#7a6252", haze: 0.13, towns: 1, townsTop: true, seed: 4,
    },
];

// ---------------------------------------------------------------------------
// Textura de ladera: tierra y matorral con pueblos blancos
// ---------------------------------------------------------------------------
function slopeTexture(seed, towns, top) {
    const r = seeded(100 + seed);
    const W = 2048, H = 128;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    g.fillStyle = "#b4b4b4";
    g.fillRect(0, 0, W, H);
    // manchas de tierra/matorral
    for (let i = 0; i < 1400; i++) {
        const v = 150 + Math.floor(r() * 80);
        g.fillStyle = `rgba(${v + 8},${v},${v - 18},0.35)`;
        g.fillRect(r() * W, r() * H, 6 + r() * 40, 2 + r() * 8);
    }
    // barrancos (vetas verticales más oscuras)
    for (let i = 0; i < 60; i++) {
        g.fillStyle = "rgba(60,55,50,0.25)";
        const x = r() * W;
        g.fillRect(x, H * (0.2 + r() * 0.3), 2 + r() * 3, H);
    }
    // pueblos: racimos de puntitos blancos
    const clusters = Math.round(70 * towns);
    for (let k = 0; k < clusters; k++) {
        const cx = r() * W;
        const cy = top ? H * (0.03 + r() * 0.1) : H * (0.25 + r() * 0.6);
        const n = 10 + Math.floor(r() * 40);
        for (let i = 0; i < n; i++) {
            const w = 3 + r() * 4;
            g.fillStyle = r() < 0.8 ? "#ffffff" : "#f1d9b0";
            g.fillRect(cx + (r() - 0.5) * 70, cy + (r() - 0.5) * (top ? 8 : 18), w, w * 0.7);
        }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
}

// ---------------------------------------------------------------------------
// Geometría: un telón curvo con la cresta según el perfil
// ---------------------------------------------------------------------------
function ridgeGeometry(L, segs = 360) {
    const pos = [];
    const uv = [];
    const idx = [];
    const d = new THREE.Vector3();
    const span = L.b1 - L.b0;
    for (let i = 0; i <= segs; i++) {
        const b = L.b0 + (span * i) / segs;
        const R = L.dist(b);
        const h = Math.max(0, L.height(b));
        bearingToDir(b, 0, d);
        // base bajo el horizonte y cresta un poco más atrás (ladera inclinada)
        const base = d.clone().multiplyScalar(R - 60).add(CENTER);
        const top = d.clone().multiplyScalar(R + h * 1.2).add(CENTER);
        pos.push(base.x, -10, base.z, top.x, h, top.z);
        const u = (span * i) / segs / 30;
        uv.push(u, 0, u, 1);
        if (i < segs) {
            const a = i * 2;
            idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
}

const vert = /* glsl */ `
varying vec2 vUv;
void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const frag = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uAlbedo;
uniform vec3 uHorizon;
uniform float uLight;
uniform float uHaze;
varying vec2 vUv;
void main() {
    vec3 t = texture2D(uMap, vec2(vUv.x, 1.0 - vUv.y)).rgb;
    // laderas más oscuras abajo (sombra de barrancos y cara del acantilado)
    vec3 col = t * uAlbedo * uLight * mix(0.55, 1.08, smoothstep(0.0, 0.9, vUv.y));
    float haze = clamp(uHaze + (1.0 - vUv.y) * 0.12, 0.0, 1.0);
    col = mix(col, uHorizon, haze);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
`;

function Ridge({ layer }) {
    const { geo, mat } = useMemo(() => {
        const mat = new THREE.ShaderMaterial({
            vertexShader: vert,
            fragmentShader: frag,
            side: THREE.DoubleSide,
            fog: false,
            uniforms: {
                uMap: { value: slopeTexture(layer.seed, layer.towns, layer.townsTop) },
                uAlbedo: { value: new THREE.Color(layer.albedo) },
                uHorizon: { value: new THREE.Color() },
                uLight: { value: 1 },
                uHaze: { value: layer.haze },
            },
        });
        return { geo: ridgeGeometry(layer), mat };
    }, [layer]);

    useFrame(() => {
        const u = mat.uniforms;
        u.uHorizon.value.copy(env.horizon);
        // de día iluminadas; al atardecer se quedan a contraluz; de noche casi negras
        u.uLight.value = 0.1 + 0.95 * env.day - 0.25 * env.golden;
        // con el sol bajo hay más calima
        u.uHaze.value = Math.min(1, layer.haze + 0.12 * env.golden + env.wx.fog * 0.9 + env.wx.rain * 0.3);
    });

    return <mesh geometry={geo} material={mat} frustumCulled={false} />;
}

// ---------------------------------------------------------------------------
// Tenerife: laderas suaves y el pico del Teide, muy azulado por la distancia
// ---------------------------------------------------------------------------
const TEIDE_PROFILE = [
    [0, 1.0], [0.035, 0.97], [0.09, 0.8], [0.15, 0.66], [0.24, 0.56], [0.4, 0.4], [0.6, 0.22], [0.8, 0.09], [1.0, 0],
].map(([x, y]) => new THREE.Vector2(x, y));

function Teide() {
    const { pos, rotY, mat } = useMemo(() => {
        const d = bearingToDir(TEIDE_BEARING, 0);
        return {
            pos: d.clone().multiplyScalar(TEIDE_DIST).add(CENTER).setY(-10),
            rotY: Math.atan2(d.x, d.z),
            mat: new THREE.MeshBasicMaterial({ fog: false, side: THREE.DoubleSide }),
        };
    }, []);
    useFrame(() => {
        mat.color.copy(env.horizon).lerp(env.zenith, 0.4).multiplyScalar(0.86);
    });
    return (
        <mesh position={pos} rotation={[0, rotY, 0]} scale={[640, 112, 220]} material={mat}>
            <latheGeometry args={[TEIDE_PROFILE, 48]} />
        </mesh>
    );
}

export default function Island() {
    return (
        <group>
            <Teide />
            {LAYERS.map((l) => (
                <Ridge key={l.name} layer={l} />
            ))}
        </group>
    );
}
