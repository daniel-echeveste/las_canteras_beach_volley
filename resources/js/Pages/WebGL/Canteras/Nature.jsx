import React, { useMemo, useRef, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { NOISE, SHORE, CLOUD_SHADOW } from "./glsl";
import { env, updateEnv, SAND_Y, FOG_NEAR, FOG_FAR, MOON_DIR, shoreZ, reefZ, reefOn } from "./env";
import { sandTexture, reefTexture, seeded } from "./textures";

// ---------------------------------------------------------------------------
// Luces + niebla. Actualiza el estado global de iluminación cada frame.
// ---------------------------------------------------------------------------
const NIGHT_SKY = new THREE.Color("#3a5a8c");
const SAND_BOUNCE = new THREE.Color("#c9a676");
const NIGHT_GROUND = new THREE.Color("#1c2333");

export function LightingRig() {
    const { scene } = useThree();
    const sun = useRef();
    const hemi = useRef();
    const target = useMemo(() => {
        const o = new THREE.Object3D();
        o.position.set(0, SAND_Y, 30);
        return o;
    }, []);

    useEffect(() => {
        scene.fog = new THREE.Fog("#bcdcec", FOG_NEAR, FOG_FAR);
        scene.add(target);
        return () => {
            scene.fog = null;
            scene.remove(target);
        };
    }, [scene, target]);

    useFrame((_, dt) => {
        updateEnv(Math.min(dt, 0.1));
        if (sun.current) {
            sun.current.position.copy(target.position).addScaledVector(env.lightDir, 140);
            sun.current.color.copy(env.lightColor);
            sun.current.intensity = env.lightIntensity;
        }
        if (hemi.current) {
            hemi.current.color.copy(env.zenith).lerp(env.horizon, 0.5).multiplyScalar(1.2);
            hemi.current.color.lerp(NIGHT_SKY, env.night * 0.7);
            hemi.current.groundColor.copy(SAND_BOUNCE).lerp(NIGHT_GROUND, env.night);
            hemi.current.intensity = (0.55 + 0.6 * env.day + 0.45 * env.golden) * (1 + 0.3 * THREE.MathUtils.smoothstep(env.wx.cloud, 0.5, 0.95));
        }
        scene.fog.color.copy(env.horizon);
        scene.fog.near = FOG_NEAR * env.fogK;
        scene.fog.far = FOG_FAR * env.fogK;
    });

    return (
        <>
            <hemisphereLight ref={hemi} args={["#bde3f5", "#c9a676", 1]} />
            <directionalLight
                ref={sun}
                target={target}
                castShadow
                shadow-mapSize={[2048, 2048]}
                shadow-camera-left={-52}
                shadow-camera-right={52}
                shadow-camera-top={40}
                shadow-camera-bottom={-40}
                shadow-camera-near={10}
                shadow-camera-far={320}
                shadow-bias={-0.0004}
                shadow-normalBias={0.03}
            />
        </>
    );
}

// ---------------------------------------------------------------------------
// Cielo: degradado + halo solar + cúmulos + estrellas.
// ---------------------------------------------------------------------------
const skyVert = /* glsl */ `
varying vec3 vDir;
void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const skyFrag = /* glsl */ `
uniform vec3 uZenith, uHorizon, uSunDir, uSunColor, uMoonDir;
uniform float uDay, uNight, uTime, uCloud, uWind;
varying vec3 vDir;
${NOISE}
void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.42));
    col = mix(col, uHorizon * 0.9, smoothstep(0.0, -0.06, h));

    float sd = max(dot(d, uSunDir), 0.0);
    float above = smoothstep(-0.06, 0.02, uSunDir.y);
    col += uSunColor * (pow(sd, 6.0) * 0.22 + pow(sd, 48.0) * 0.45) * above;
    col += uSunColor * smoothstep(0.99982, 0.99992, sd) * 22.0 * above;
    // Luna
    float md = max(dot(d, uMoonDir), 0.0);
    col += vec3(0.75, 0.82, 0.95) * (smoothstep(0.99975, 0.99986, md) * 3.0 + pow(md, 300.0) * 0.25) * uNight;

    // Cúmulos dispersos (alisios)
    if (h > 0.0) {
        vec2 uv = d.xz / (h + 0.1);
        float drift = uTime * (0.3 + uWind * 2.0);
        float n = fbm(uv * 0.9 + vec2(drift * 0.006, drift * 0.003), 5);
        // nubosidad: con 0.47 son los cúmulos de siempre; con 1, cielo cubierto
        float lo = 0.12 + (0.47 - uCloud) * 1.1; // 0 = sin nubes · 0.47 = cúmulos · 1 = cubierto
        float overcast = smoothstep(0.5, 0.95, uCloud);
        float cl = smoothstep(lo, lo + 0.43, n) * smoothstep(0.0, 0.18, h);
        cl = max(cl, overcast * 0.85 * smoothstep(-0.02, 0.12, h));
        vec3 shade = mix(uHorizon * 0.8, vec3(1.0), 0.55 * uDay * (1.0 - overcast * 0.45));
        vec3 lit = shade + uSunColor * pow(sd, 3.0) * 0.8 * above;
        lit = mix(lit, uZenith * 1.6 + 0.02, uNight * 0.85);
        col = mix(col, lit, cl * mix(0.8, 0.97, overcast));
    }

    // Estrellas
    if (uNight > 0.01 && h > 0.0) {
        vec3 p = d * 260.0;
        vec3 cell = floor(p);
        float r = hash13(cell);
        float s = step(0.992, r) * smoothstep(0.3, 0.0, length(fract(p) - 0.5));
        s *= 0.6 + 0.4 * sin(uTime * 2.0 + r * 80.0);
        col += vec3(s) * uNight * smoothstep(0.0, 0.2, h) * 2.0;
    }

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}`;

export function SkyDome() {
    const ref = useRef();
    const { camera } = useThree();
    const uniforms = useMemo(
        () => ({
            uZenith: { value: new THREE.Color() },
            uHorizon: { value: new THREE.Color() },
            uSunDir: { value: new THREE.Vector3() },
            uSunColor: { value: new THREE.Color() },
            uMoonDir: { value: MOON_DIR.clone() },
            uDay: { value: 1 },
            uNight: { value: 0 },
            uTime: { value: 0 },
            uCloud: { value: 0.47 },
            uWind: { value: 0.35 },
        }),
        []
    );
    useFrame(() => {
        ref.current.position.copy(camera.position);
        uniforms.uCloud.value = env.wx.cloud;
        uniforms.uWind.value = env.wx.wind;
        uniforms.uZenith.value.copy(env.zenith);
        uniforms.uHorizon.value.copy(env.horizon);
        uniforms.uSunDir.value.copy(env.sunDir);
        uniforms.uSunColor.value.copy(env.sunColor);
        uniforms.uDay.value = env.day;
        uniforms.uNight.value = env.night;
        uniforms.uTime.value = env.time;
    });
    return (
        <mesh ref={ref} renderOrder={-10} frustumCulled={false}>
            <sphereGeometry args={[2800, 48, 24]} />
            <shaderMaterial
                uniforms={uniforms}
                vertexShader={skyVert}
                fragmentShader={skyFrag}
                side={THREE.BackSide}
                depthWrite={false}
                fog={false}
            />
        </mesh>
    );
}

// ---------------------------------------------------------------------------
// Océano: laguna turquesa protegida por La Barra, mar abierto más profundo,
// espuma en la orilla y rompiente sobre el arrecife.
// ---------------------------------------------------------------------------
const oceanVert = /* glsl */ `
uniform float uTime;
varying vec3 vW;
${SHORE}
void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    float sw = smoothstep(-25.0, 85.0, reefZ(w.x) - w.z); // mar de fondo fuera de La Barra
    w.y += sin(w.z * 0.09 - uTime * 0.9 + sin(w.x * 0.01) * 1.5) * 0.35 * sw
         + sin((w.x * 0.3 + w.z) * 0.05 - uTime * 0.6) * 0.15 * sw;
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
}`;

const oceanFrag = /* glsl */ `
uniform float uTime, uDay, uNight, uSunI, uFogNear, uFogFar, uWind, uCloud;
uniform vec3 uSunDir, uSunColor, uZenith, uHorizon, uMoonDir;
varying vec3 vW;
${NOISE}
${SHORE}
${CLOUD_SHADOW}

float hgt(vec2 p, float rd, float detail) {
    float sw = smoothstep(-25.0, 85.0, rd);
    float h = sin(p.y * 0.09 - uTime * 0.9 + sin(p.x * 0.01) * 1.5) * 0.35 * sw;
    h += snoise(p * vec2(0.07, 0.11) + vec2(uTime * 0.05, -uTime * 0.12)) * 0.12;
    float chop = 0.6 + 1.15 * uWind; // más viento, más rizado
    h += snoise(p * 0.33 + vec2(-uTime * 0.2, -uTime * 0.33)) * 0.035 * detail * chop;
    h += snoise(p * 1.05 + vec2(uTime * 0.4, -uTime * 0.5)) * 0.012 * detail * chop;
    return h;
}

void main() {
    vec2 p = vW.xz;
    float off = shoreZ(p.x) - vW.z; // distancia a la orilla (hacia el mar)
    if (off < -0.5) discard;
    float rd = reefZ(p.x) - vW.z;   // distancia a La Barra (positivo = mar abierto)
    float camDist = length(vW - cameraPosition);
    float detail = 1.0 - smoothstep(60.0, 500.0, camDist);

    float e = 0.12 + camDist * 0.002;
    float h0 = hgt(p, rd, detail);
    float hx = hgt(p + vec2(e, 0.0), rd, detail);
    float hz = hgt(p + vec2(0.0, e), rd, detail);
    vec3 N = normalize(vec3(-(hx - h0) / e, 1.0, -(hz - h0) / e));
    vec3 V = normalize(cameraPosition - vW);

    // --- color por profundidad ---
    vec3 cShallow = toLinear(vec3(0.42, 0.80, 0.74));
    vec3 cLagoon = toLinear(vec3(0.06, 0.56, 0.60));
    vec3 cRock = toLinear(vec3(0.10, 0.25, 0.25));
    vec3 cDeep = toLinear(vec3(0.02, 0.16, 0.30));
    vec3 wc = mix(cShallow, cLagoon, smoothstep(0.5, 16.0, off)); // agua clara solo junto a la arena
    float patches = smoothstep(0.15, 0.55, fbm(p * 0.022, 3)) * smoothstep(35.0, 110.0, off) * (1.0 - smoothstep(-5.0, 10.0, rd));
    wc = mix(wc, cRock, patches * 0.6);
    wc = mix(wc, cRock * 0.75, exp(-abs(rd) * 0.14) * 0.75);
    wc = mix(wc, cDeep, smoothstep(4.0, 70.0, rd));
    float ca = pow(1.0 - abs(snoise(p * 0.55 + uTime * 0.18)), 7.0) * (1.0 - smoothstep(4.0, 30.0, off));
    wc += ca * 0.07 * uDay;

    vec3 ambient = mix(vec3(0.05, 0.08, 0.13), vec3(1.0), uDay);
    float cs = cloudShadow(p, uCloud, uWind, uTime) * uDay;
    // cielo cubierto: el mar pierde el turquesa y se apaga
    float ovc = smoothstep(0.5, 0.95, uCloud);
    wc = mix(wc, vec3(dot(wc, vec3(0.3, 0.5, 0.2))) * vec3(0.85, 0.95, 1.0), ovc * 0.45) * (1.0 - 0.25 * ovc);
    vec3 base = wc * ambient * mix(vec3(1.0), uSunColor, 0.3) * (1.0 - 0.35 * cs);

    // --- reflejo del cielo + sol ---
    float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
    vec3 R = reflect(-V, N);
    R.y = abs(R.y);
    vec3 sky = mix(uHorizon, uZenith, pow(R.y, 0.5));
    vec3 col = mix(base, sky, fres * 0.7);
    float sp = max(dot(R, uSunDir), 0.0);
    col += uSunColor * (pow(sp, 500.0) * 10.0 + pow(sp, 70.0) * 0.3) * (uSunI / 3.0) * (1.0 - cs);
    float mp = max(dot(R, uMoonDir), 0.0);
    col += vec3(0.7, 0.8, 1.0) * (pow(mp, 400.0) * 4.0 + pow(mp, 40.0) * 0.12) * uNight;

    // --- espuma ---
    float reefMask = 0.25 + 0.75 * reefOn(p.x);
    float pulse = 0.55 + 0.45 * sin(uTime * 0.55 - p.x * 0.015 + snoise(p * 0.01) * 2.0);
    float crest = exp(-abs(rd - 8.0) * 0.28) * pulse; // rompe contra el borde exterior de la roca
    float roll = fract(uTime * 0.05 + p.x * 0.0006);
    float lagoonFoam = exp(-abs(rd + 4.0 + roll * 22.0) * 0.45) * (1.0 - roll) * 0.6;
    float brk = snoise(p * vec2(0.22, 0.55) + vec2(0.0, uTime * 0.35)) * 0.5 + 0.5;
    float foam = (crest + lagoonFoam) * reefMask * smoothstep(0.35, 0.8, brk + crest * 0.25);
    float shore = exp(-off * 0.9) * (0.5 + 0.5 * snoise(p * vec2(0.45, 1.4) + uTime * 0.3));
    foam += shore * 0.8;
    // borreguitos: crecen con el viento
    float caps = smoothstep(0.8 - max(0.0, uWind - 0.35) * 0.45, 0.95, snoise(p * vec2(0.18, 0.3) + vec2(0.0, uTime * 0.25)));
    foam += caps * 0.16 * (0.3 + 2.0 * uWind) * smoothstep(25.0, 85.0, rd) * detail;
    foam = clamp(foam, 0.0, 1.0);
    col = mix(col, mix(vec3(0.06, 0.08, 0.12), vec3(0.95), uDay) * mix(vec3(1.0), uSunColor, 0.25), foam * 0.92);

    // --- niebla y transparencia en la orilla ---
    col = mix(col, uHorizon, smoothstep(uFogNear, uFogFar, camDist));
    float a = smoothstep(0.0, 9.0, off);
    a = max(a, foam * smoothstep(-0.2, 0.6, off));
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}`;

export function Ocean() {
    const uniforms = useMemo(
        () => ({
            uTime: { value: 0 },
            uDay: { value: 1 },
            uNight: { value: 0 },
            uMoonDir: { value: MOON_DIR.clone() },
            uSunI: { value: 3 },
            uFogNear: { value: FOG_NEAR },
            uFogFar: { value: FOG_FAR },
            uSunDir: { value: new THREE.Vector3() },
            uSunColor: { value: new THREE.Color() },
            uZenith: { value: new THREE.Color() },
            uHorizon: { value: new THREE.Color() },
            uWind: { value: 0.35 },
            uCloud: { value: 0.47 },
        }),
        []
    );
    useFrame(() => {
        uniforms.uWind.value = env.wx.wind;
        uniforms.uCloud.value = env.wx.cloud;
        uniforms.uFogNear.value = FOG_NEAR * env.fogK;
        uniforms.uFogFar.value = FOG_FAR * env.fogK;
        uniforms.uTime.value = env.time;
        uniforms.uDay.value = env.day;
        uniforms.uNight.value = env.night;
        uniforms.uSunI.value = env.sunIntensity;
        uniforms.uSunDir.value.copy(env.sunDir);
        uniforms.uSunColor.value.copy(env.sunColor);
        uniforms.uZenith.value.copy(env.zenith);
        uniforms.uHorizon.value.copy(env.horizon);
    });
    return (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -1150]} renderOrder={1}>
            <planeGeometry args={[4600, 2300, 360, 180]} />
            <shaderMaterial
                uniforms={uniforms}
                vertexShader={oceanVert}
                fragmentShader={oceanFrag}
                transparent
                fog={false}
            />
        </mesh>
    );
}

// ---------------------------------------------------------------------------
// Arena: dorada con manchas oscuras, franja mojada y lavado de las olas.
// ---------------------------------------------------------------------------
/** Altura de la arena; z en coordenadas del mundo (se mide desde la orilla curva). */
export function sandHeight(x, zWorld) {
    const z = zWorld - shoreZ(x);
    if (z < 0) return z * 0.09;
    const rise = Math.min(z * 0.05, SAND_Y);
    const dunes = z > 44 ? (Math.sin(x * 0.11) * Math.sin(z * 0.37) * 0.08 + Math.sin(x * 0.031 + 1.3) * 0.12) * Math.min(1, (z - 44) / 6) : 0;
    return rise + dunes;
}

export function Sand() {
    const geometry = useMemo(() => {
        // La malla se genera en coordenadas (x, distancia a la orilla) y se curva con la bahía
        const g = new THREE.PlaneGeometry(1610, 110, 322, 110);
        g.rotateX(-Math.PI / 2);
        g.translate(0, 0, 25); // z de -30 a 80
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const z = pos.getZ(i) + shoreZ(x);
            pos.setZ(i, z);
            pos.setY(i, sandHeight(x, z));
        }
        g.computeVertexNormals();
        // UV en metros para la textura de grano
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 3, pos.getZ(i) / 3);
        return g;
    }, []);

    const material = useMemo(() => {
        const map = sandTexture();
        const m = new THREE.MeshStandardMaterial({ color: "#e8c999", map, bumpMap: map, bumpScale: 0.6, roughness: 0.95 });
        const uTime = { value: 0 };
        const uCloud = { value: 0.47 };
        const uWind = { value: 0.35 };
        const uDay = { value: 1 };
        Object.assign(m.userData, { uTime, uCloud, uWind, uDay });
        m.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, { uTime, uCloud, uWind, uDay });
            shader.vertexShader = shader.vertexShader
                .replace("#include <common>", "#include <common>\nvarying vec3 vW;")
                .replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
            shader.fragmentShader = shader.fragmentShader
                .replace("#include <common>", `#include <common>\nvarying vec3 vW;\nuniform float uTime, uCloud, uWind, uDay;\n${NOISE}\n${SHORE}\n${CLOUD_SHADOW}`)
                .replace(
                    "#include <color_fragment>",
                    `#include <color_fragment>
                    float big = fbm(vW.xz * 0.02, 4);
                    diffuseColor.rgb *= 0.93 + big * 0.16 + snoise(vW.xz * 0.3) * 0.035;
                    float darkP = smoothstep(0.2, 0.6, fbm(vW.xz * 0.04 + 7.3, 3));
                    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.6, 0.56, 0.53), darkP * 0.5);
                    float swash = 0.9 + 1.7 * (0.5 + 0.5 * sin(uTime * 0.7 + snoise(vW.xz * vec2(0.04, 0.01)) * 2.5));
                    float dS = vW.z - shoreZ(vW.x);
                    float wet = 1.0 - smoothstep(swash * 0.7, swash + 3.0, dS);
                    diffuseColor.rgb *= mix(1.0, 0.58, wet);
                    float sheet = 1.0 - smoothstep(swash - 0.6, swash, dS);
                    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.7, 0.92, 0.95), sheet * 0.6);
                    float foamL = smoothstep(0.35, 0.0, abs(dS - swash)) * smoothstep(-0.3, 0.6, snoise(vW.xz * vec2(0.6, 1.6) + uTime * 0.25));
                    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92), foamL * 0.75);
                    // sombras de nubes que pasan
                    diffuseColor.rgb *= 1.0 - 0.38 * cloudShadow(vW.xz, uCloud, uWind, uTime) * uDay;`
                )
                .replace(
                    "#include <roughnessmap_fragment>",
                    "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.22, max(wet * 0.7, sheet));"
                );
        };
        return m;
    }, []);

    useFrame(() => {
        const u = material.userData;
        u.uTime.value = env.time;
        u.uCloud.value = env.wx.cloud;
        u.uWind.value = env.wx.wind;
        u.uDay.value = env.day;
    });

    return <mesh geometry={geometry} material={material} receiveShadow />;
}

// ---------------------------------------------------------------------------
// La Barra: arrecife de arenisca que asoma frente a la playa.
// ---------------------------------------------------------------------------
// La Barra: una gran plataforma de roca arenisca, plana y cubierta de algas,
// con charcos y unas pocas roturas por donde entra el mar.
const REEF_X0 = -640, REEF_X1 = 600;
const REEF_SEA = 9, REEF_LAGOON = 11; // ancho hacia mar abierto / hacia la laguna

function hash2(x, z) {
    const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
    return h - Math.floor(h);
}
function vnoise(x, z) {
    const xi = Math.floor(x), zi = Math.floor(z);
    const fx = x - xi, fz = z - zi;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Altura de la roca de La Barra (el agua está a y = 0). */
export function reefTop(x, z) {
    if (x < REEF_X0 || x > REEF_X1) return -2;
    const rz = reefZ(x);
    const w = 1 + 0.22 * Math.sin(x * 0.017 + 1.0) + 0.12 * Math.sin(x * 0.051);
    const v = (z - (rz - REEF_SEA * w)) / ((REEF_SEA + REEF_LAGOON) * w); // 0 = borde exterior, 1 = laguna
    if (v < 0 || v > 1) return -2;
    const ss = (a, b, t) => {
        const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
        return k * k * (3 - 2 * k);
    };
    const prof = ss(0, 0.16, v) * (1 - ss(0.72, 1, v));
    const on = reefOn(x);
    // escalones y grietas de la arenisca
    const rough = (vnoise(x * 0.35, z * 0.5) - 0.5) * 0.28 + (vnoise(x * 1.3, z * 1.7) - 0.5) * 0.08;
    let y = -1.4 + prof * on * (1.65 + rough);
    // charcos
    // charcos pequeños, solo por dentro (no parten la roca)
    const pool = vnoise(x * 0.32 + 7.3, z * 0.38);
    const inner = ss(0.25, 0.4, v) * (1 - ss(0.6, 0.72, v));
    if (pool > 0.66) y -= Math.min(0.45, (pool - 0.66) * 3.5) * inner * on;
    return y;
}

export function Reef() {
    const geo = useMemo(() => {
        const COLS = Math.round((REEF_X1 - REEF_X0) / 1.1), ROWS = 30;
        const pos = [], col = [], idx = [], uv = [];
        const algae = [new THREE.Color("#c9ab66"), new THREE.Color("#d4b874"), new THREE.Color("#b5a35e"), new THREE.Color("#bf9c5c")];
        const wet = new THREE.Color("#6b5a36");
        const c = new THREE.Color();
        for (let i = 0; i <= COLS; i++) {
            const x = REEF_X0 + (i / COLS) * (REEF_X1 - REEF_X0);
            const rz = reefZ(x);
            const w = 1 + 0.22 * Math.sin(x * 0.017 + 1.0) + 0.12 * Math.sin(x * 0.051);
            for (let j = 0; j <= ROWS; j++) {
                const v = j / ROWS;
                // borde irregular
                const jag = (vnoise(x * 0.2, j * 0.7) - 0.5) * 2.4;
                const z = rz - REEF_SEA * w + v * (REEF_SEA + REEF_LAGOON) * w + (j === 0 || j === ROWS ? jag : jag * 0.3);
                const y = Math.max(reefTop(x, Math.min(Math.max(z, rz - REEF_SEA * w + 0.01), rz + REEF_LAGOON * w - 0.01)), -1.4);
                pos.push(x, y, z);
                uv.push(x / 7, z / 7);
                const n = vnoise(x * 0.06, z * 0.08);
                c.copy(algae[Math.floor(vnoise(x * 0.03 + 3, z * 0.05) * algae.length * 0.999)]).lerp(algae[(Math.floor(n * 4) + 1) % 4], 0.4);
                // más oscura y mojada cerca del agua
                c.lerp(wet, Math.min(1, Math.max(0, (0.1 - y) / 0.3)) * 0.7);
                col.push(c.r, c.g, c.b);
                if (i > 0 && j > 0) {
                    const a = (i - 1) * (ROWS + 1) + j - 1, b = i * (ROWS + 1) + j - 1;
                    idx.push(a, a + 1, b, b, a + 1, b + 1);
                }
            }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
        g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
    }, []);
    const reefMap = useMemo(reefTexture, []);
    // bloques sueltos junto a las roturas y en el borde exterior
    const blocks = useRef();
    const count = 70;
    useEffect(() => {
        const r = seeded(11);
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const e = new THREE.Euler();
        let i = 0;
        for (let k = 0; k < 600 && i < count; k++) {
            const x = REEF_X0 + r() * (REEF_X1 - REEF_X0);
            const on = reefOn(x);
            if (on > 0.95 && r() < 0.7) continue;
            const z = reefZ(x) - 9 + r() * 20;
            const y = Math.max(reefTop(x, z), -0.9);
            e.set(r() * 0.4, r() * Math.PI, r() * 0.4);
            q.setFromEuler(e);
            m.compose(new THREE.Vector3(x, y + 0.05, z), q, new THREE.Vector3(0.5 + r() * 0.9, 0.15 + r() * 0.2, 0.4 + r() * 0.8));
            blocks.current.setMatrixAt(i++, m);
        }
        blocks.current.count = i;
        blocks.current.instanceMatrix.needsUpdate = true;
    }, []);
    return (
        <group>
            <mesh geometry={geo} receiveShadow castShadow>
                <meshStandardMaterial vertexColors map={reefMap} roughness={0.93} />
            </mesh>
            <instancedMesh ref={blocks} args={[undefined, undefined, count]} frustumCulled={false} castShadow>
                <dodecahedronGeometry args={[1, 1]} />
                <meshStandardMaterial color="#7d6b44" roughness={0.95} flatShading />
            </instancedMesh>
        </group>
    );
}
