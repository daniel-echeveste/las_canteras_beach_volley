import React, { useMemo, useEffect, useSyncExternalStore } from "react";
import NameTag from "./NameTag";
import { avatarStore, avatarCrowd } from "./avatar";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { env, shoreZ, shoreSlope, reefZ } from "./env";
import { seeded } from "./textures";
import { sandHeight, reefTop } from "./Nature";
import { PASEO_Z, PASEO_Y, curvedBox, palmSpots, beachSpots } from "./City";
import { COURTS } from "./Match";
import { isClear, CAFE_X } from "./places";

/*
 * Vida en la playa y el paseo: paseantes, bañistas, gente tomando el sol,
 * terrazas con gente tomando algo, curiosos junto a las pistas y gaviotas.
 *
 * Todo con InstancedMesh (un puñado de draw calls para cientos de personas):
 * cada persona es torso + cabeza + pelo + 2 piernas + 2 brazos, y solo se
 * recalculan cada frame las que se mueven.
 */

const SKIN = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#ffdbac", "#d7a27a", "#f3d3b5"];
const HAIR = ["#2b1d12", "#5a3a1e", "#c9a26b", "#111111", "#8a5a2b", "#d8d2c4", "#d9b77a"];
const SHIRTS = ["#ffffff", "#1CA9C9", "#e63946", "#f4a261", "#2a9d8f", "#264653", "#e9c46a", "#8ecae6", "#ffb4a2", "#6d597a", "#1f2937", "#f1faee", "#FFD369"];
const PANTS = ["#1d3557", "#2b2d42", "#e5e5e5", "#6c757d", "#3d405b", "#a3b18a", "#14213d", "#c9ada7", "#f2e8cf"];
const SHOES = ["#f5f5f5", "#2b2d42", "#8d6e63", "#e5e5e5", "#1d3557"];
const HATS = ["#e9d8a6", "#f5f0e1", "#d4a373", "#ffffff"];
const SWIM = ["#e63946", "#1CA9C9", "#FFD369", "#111827", "#ff70a6", "#2a9d8f", "#f77f00", "#ffffff"];

const PASEO_L = 650;
const SHORE_L = 600;
const SWIM_L = 480;

// ---------------------------------------------------------------------------
// Utilidades de matrices
// ---------------------------------------------------------------------------
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();
const _local = new THREE.Matrix4();
const _root = new THREE.Matrix4();
const _out = new THREE.Matrix4();

function rootMatrix(out, x, y, z, yaw, pitch = 0, roll = 0, scale = 1) {
    _e.set(pitch, yaw, roll, "YXZ");
    _q.setFromEuler(_e);
    return out.compose(_p.set(x, y, z), _q, _s.set(scale, scale, scale));
}

function partMatrix(root, ox, oy, oz, rx = 0, ry = 0, rz = 0, sx = 1) {
    _e.set(rx, ry, rz, "XYZ");
    _q.setFromEuler(_e);
    _local.compose(_p.set(ox, oy, oz), _q, _s.set(sx, 1, 1));
    return _out.multiplyMatrices(root, _local);
}

function instanced(geo, mat, count, shadow = false) {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, count));
    m.count = count;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, count) * 3).fill(1), 3);
    m.castShadow = shadow;
    m.frustumCulled = false;
    return m;
}

// ---------------------------------------------------------------------------
// Terrazas del paseo (mesas, sillas, sombrillas cuadradas y vasos)
// ---------------------------------------------------------------------------
function buildTerraces() {
    const r = seeded(808);
    const palms = palmSpots();
    const out = { umbrellas: [], tables: [], chairs: [], sitters: [], glasses: [] };
    const starts = [];
    for (let x0 = -620; x0 < 620; x0 += 30 + r() * 26) {
        // el café del blog lleva su propia terraza fija
        if (r() < 0.25 || Math.abs(x0 - CAFE_X) < 22) continue;
        starts.push(x0);
    }
    starts.push(CAFE_X - 6.6);
    for (const x0 of starts) {
        const cafe = x0 === CAFE_X - 6.6;
        const n = cafe ? 4 : 2 + Math.floor(r() * 3);
        for (let k = 0; k < n; k++) {
            const x = x0 + k * 4.4;
            if (palms.some(([px]) => Math.abs(px - x) < 3.2)) continue;
            const d = 69.6 + (r() - 0.5) * 0.6;
            const z = d + shoreZ(x);
            out.umbrellas.push({ x, z, white: r() < 0.3 });
            out.tables.push({ x, z });
            const rot = r() * 0.3;
            for (let c = 0; c < 4; c++) {
                const a = rot + Math.PI / 4 + (c * Math.PI) / 2;
                const cx = x + Math.sin(a) * 0.85;
                const cz = z + Math.cos(a) * 0.85;
                const yaw = Math.atan2(x - cx, z - cz);
                out.chairs.push({ x: cx, z: cz, yaw });
                if (r() < 0.55) {
                    out.sitters.push({ x: cx + Math.sin(yaw) * 0.04, z: cz + Math.cos(yaw) * 0.04, yaw });
                    out.glasses.push({ x: x + Math.sin(a) * 0.22, z: z + Math.cos(a) * 0.22, c: r() < 0.5 ? "#e0a33a" : r() < 0.5 ? "#3f7d3a" : "#f2efe6" });
                }
            }
        }
    }
    return out;
}

function chairGeometry() {
    const parts = [
        new THREE.BoxGeometry(0.44, 0.04, 0.44).translate(0, 0.45, 0),
        new THREE.BoxGeometry(0.44, 0.4, 0.035).translate(0, 0.67, -0.21),
    ];
    for (const [x, z] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) {
        parts.push(new THREE.CylinderGeometry(0.014, 0.014, 0.45, 5).translate(x, 0.225, z));
    }
    return mergeGeometries(parts.map((g) => g.toNonIndexed()));
}

function tableGeometry() {
    return mergeGeometries([
        new THREE.CylinderGeometry(0.4, 0.4, 0.03, 18).translate(0, 0.74, 0).toNonIndexed(),
        new THREE.CylinderGeometry(0.03, 0.03, 0.74, 6).translate(0, 0.37, 0).toNonIndexed(),
        new THREE.CylinderGeometry(0.22, 0.22, 0.03, 10).translate(0, 0.015, 0).toNonIndexed(),
    ]);
}

function umbrellaGeometry() {
    // Sombrilla cuadrada de terraza (pirámide de 4 caras) + mástil
    const canopy = new THREE.ConeGeometry(1.9, 0.55, 4, 1, true).rotateY(Math.PI / 4).translate(0, 2.55, 0);
    const top = new THREE.ConeGeometry(0.35, 0.18, 4, 1).rotateY(Math.PI / 4).translate(0, 2.92, 0);
    const pole = new THREE.CylinderGeometry(0.03, 0.03, 2.9, 6).translate(0, 1.45, 0);
    return { canopy: mergeGeometries([canopy.toNonIndexed(), top.toNonIndexed()]), pole };
}

function Terraces({ data }) {
    const meshes = useMemo(() => {
        const um = umbrellaGeometry();
        const canopy = instanced(um.canopy, new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), data.umbrellas.length, true);
        const poles = instanced(um.pole, new THREE.MeshStandardMaterial({ color: "#5b5550", metalness: 0.5, roughness: 0.4 }), data.umbrellas.length);
        const tables = instanced(tableGeometry(), new THREE.MeshStandardMaterial({ color: "#c9cdd1", metalness: 0.6, roughness: 0.35 }), data.tables.length);
        const chairs = instanced(chairGeometry(), new THREE.MeshStandardMaterial({ color: "#2f2a26", roughness: 0.8 }), data.chairs.length);
        const glasses = instanced(new THREE.CylinderGeometry(0.035, 0.03, 0.14, 8), new THREE.MeshStandardMaterial({ roughness: 0.2, transparent: true, opacity: 0.85 }), data.glasses.length);
        const c = new THREE.Color();
        const m = new THREE.Matrix4();
        data.umbrellas.forEach((u, i) => {
            rootMatrix(m, u.x, PASEO_Y, u.z, -Math.atan(shoreSlope(u.x)));
            canopy.setMatrixAt(i, m);
            canopy.setColorAt(i, c.set(u.white ? "#ffffff" : "#efe6d2"));
            poles.setMatrixAt(i, m);
        });
        data.tables.forEach((t, i) => tables.setMatrixAt(i, rootMatrix(m, t.x, PASEO_Y, t.z, 0)));
        data.chairs.forEach((t, i) => chairs.setMatrixAt(i, rootMatrix(m, t.x, PASEO_Y, t.z, t.yaw)));
        data.glasses.forEach((g, i) => {
            glasses.setMatrixAt(i, rootMatrix(m, g.x, PASEO_Y + 0.825, g.z, 0));
            glasses.setColorAt(i, c.set(g.c));
        });
        return [canopy, poles, tables, chairs, glasses];
    }, [data]);
    return meshes.map((m, i) => <primitive key={i} object={m} />);
}

// ---------------------------------------------------------------------------
// Barandilla metálica sobre el muro del paseo y casetas a rayas
// ---------------------------------------------------------------------------
function Railing() {
    const { rail, posts } = useMemo(() => {
        const mat = new THREE.MeshStandardMaterial({ color: "#9aa2a8", metalness: 0.7, roughness: 0.35 });
        const rail = new THREE.Mesh(curvedBox(1400, 0.06, 0.06, PASEO_Y + 1.25, PASEO_Z, 280), mat);
        const xs = [];
        for (let x = -700; x <= 700; x += 2.5) xs.push(x);
        const posts = instanced(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 5), mat, xs.length);
        const m = new THREE.Matrix4();
        xs.forEach((x, i) => posts.setMatrixAt(i, rootMatrix(m, x, PASEO_Y + 0.78, PASEO_Z + shoreZ(x), 0)));
        return { rail, posts };
    }, []);
    return (
        <>
            <primitive object={rail} />
            <primitive object={posts} />
        </>
    );
}

function stripeTexture() {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 8;
    const g = c.getContext("2d");
    for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? "#ffffff" : "#5aa9e6";
        g.fillRect(i * 8, 0, 8, 8);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

function Kiosks() {
    const tex = useMemo(stripeTexture, []);
    const spots = [-310, -140, 190, 470].map((x) => {
        const z = 50 + shoreZ(x);
        return { x, z, y: sandHeight(x, z), yaw: -Math.atan(shoreSlope(x)) };
    });
    return spots.map((s, i) => (
        <group key={i} position={[s.x, s.y, s.z]} rotation={[0, s.yaw, 0]}>
            <mesh position={[0, 1.2, 0]} castShadow>
                <boxGeometry args={[2.2, 2.4, 2.2]} />
                <meshStandardMaterial map={tex} roughness={0.8} />
            </mesh>
            <mesh position={[0, 2.65, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[1.85, 0.6, 4]} />
                <meshStandardMaterial color="#ffffff" roughness={0.8} />
            </mesh>
        </group>
    ));
}

// ---------------------------------------------------------------------------
// Gente
// ---------------------------------------------------------------------------
function buildPeople(terraces, fans = []) {
    const r = seeded(404);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const base = (over = {}) => ({
        scale: 0.9 + r() * 0.16,
        skin: pick(SKIN),
        hair: pick(HAIR),
        shirt: pick(SHIRTS),
        pants: pick(PANTS),
        shoes: pick(SHOES),
        female: r() < 0.5,
        longHair: r(),
        tee: r() < 0.7, // camiseta de manga corta (si no, de tirantes)
        longPants: r() < 0.4,
        hat: r() < 0.1 ? pick(HATS) : null,
        onePiece: r() < 0.3,
        phase: r() * 100,
        ...over,
    });
    const swimwear = () => ({ swim: pick(SWIM) });
    const P = [];
    const awayFromCourts = (x, z) =>
        COURTS.every((c) => Math.abs(x - c.x) > 13 || Math.abs(z - c.z) > 8) &&
        isClear(x, z);

    // Paseantes por el paseo (algunos en pareja, algún niño)
    for (let i = 0; i < 130; i++) {
        const p = base({ type: "walk", where: "paseo", x: (r() * 2 - 1) * PASEO_L, d: 60.5 + r() * 5.6, dir: r() < 0.5 ? -1 : 1, speed: 1.0 + r() * 0.55 });
        P.push(p);
        if (r() < 0.3) P.push(base({ type: "walk", where: "paseo", x: p.x, d: p.d + 0.65, dir: p.dir, speed: p.speed, scale: r() < 0.3 ? 0.62 : 0.9 + r() * 0.16 }));
    }
    // Paseo por la orilla, con los pies en el agua
    for (let i = 0; i < 45; i++) {
        P.push(base({ type: "walk", where: "shore", x: (r() * 2 - 1) * SHORE_L, d: 0.6 + r() * 3.2, dir: r() < 0.5 ? -1 : 1, speed: 0.75 + r() * 0.5, ...(r() < 0.7 ? swimwear() : {}) }));
    }
    // Una pareja paseando por La Barra, y alguien más un poco más allá
    P.push(base({ type: "walk", where: "reef", x: -40, x0: -40, span: 45, d: 1.2, dir: 1, speed: 0.6, ...swimwear() }));
    P.push(base({ type: "walk", where: "reef", x: -40, x0: -40, span: 45, d: 1.85, dir: 1, speed: 0.6, ...swimwear() }));
    P.push(base({ type: "walk", where: "reef", x: 95, x0: 95, span: 30, d: -0.5, dir: -1, speed: 0.55, ...swimwear() }));
    // Corrillos de pie en la arena
    let groups = 0;
    while (groups < 26) {
        const x = (r() * 2 - 1) * 520;
        const z = 6 + r() * 40 + shoreZ(x);
        if (!awayFromCourts(x, z)) continue;
        groups++;
        const n = 2 + Math.floor(r() * 2);
        const sw = r() < 0.7;
        for (let k = 0; k < n; k++) {
            const a = (k / n) * Math.PI * 2 + r();
            const px = x + Math.sin(a) * 0.55;
            const pz = z + Math.cos(a) * 0.55;
            P.push(base({ type: "stand", x: px, z: pz, y: sandHeight(px, pz), yaw: Math.atan2(x - px, z - pz), ...(sw ? swimwear() : {}) }));
        }
    }
    // Gente de pie en el agua (hasta la cintura) y nadando en la laguna
    for (let i = 0; i < 26; i++) {
        const x = (r() * 2 - 1) * 500;
        const z = -1 - r() * 7 + shoreZ(x);
        P.push(base({ type: "stand", x, z, y: Math.max(sandHeight(x, z), -0.75), yaw: (r() - 0.5) * 2 + Math.PI, ...swimwear() }));
    }
    for (let i = 0; i < 34; i++) {
        const crawl = r() < 0.6;
        P.push(base({ type: crawl ? "swim" : "tread", x: (r() * 2 - 1) * SWIM_L, d: -10 - r() * 80, dir: r() < 0.5 ? -1 : 1, speed: crawl ? 0.5 + r() * 0.4 : 0.05, ...swimwear() }));
    }
    // Tomando el sol en las toallas, y alguno sentado bajo la sombrilla
    for (const s of beachSpots()) {
        if (r() < 0.78) {
            const tx = s.x + 1.6;
            const tz = s.z + 0.5;
            P.push(base({ type: "lie", x: tx, z: tz, y: sandHeight(tx, tz), yaw: s.rot + 0.4, ...swimwear() }));
        }
        if (r() < 0.35) {
            const yaw = r() * Math.PI * 2;
            P.push(base({ type: "sitSand", x: s.x + 0.3, z: s.z - 0.4, y: sandHeight(s.x, s.z), yaw, ...swimwear() }));
        }
    }
    // Curiosos mirando los partidos
    for (const c of COURTS) {
        const n = 4 + Math.floor(r() * 4);
        for (let k = 0; k < n; k++) {
            // en la banda exterior de cada fila (hacia el mar o hacia el paseo) o en los fondos
            const outer = c.z < 28 ? -1 : 1;
            let x, z;
            if (r() < 0.75) {
                x = c.x + (r() * 2 - 1) * 7;
                z = c.z + outer * (5.6 + r() * 2);
            } else {
                x = c.x + Math.sign(c.x) * (9.6 + r() * 2);
                z = c.z + (r() * 2 - 1) * 3;
            }
            const yaw = Math.atan2((c.x - x) * 0.3, c.z - z);
            P.push(base({ type: r() < 0.55 ? "sitSand" : "stand", x, z, y: sandHeight(x, z), yaw, ...(r() < 0.6 ? swimwear() : {}) }));
        }
    }
    // Terrazas
    for (const s of terraces.sitters) P.push(base({ type: "sitChair", x: s.x, z: s.z, y: PASEO_Y, yaw: s.yaw }));
    // Personajes de los usuarios mirando los partidos, en primera fila
    fans.forEach((f, k) => {
        const c = COURTS[k % COURTS.length];
        const row = Math.floor(k / COURTS.length);
        const outer = c.z < 28 ? -1 : 1;
        const side = row % 2 ? 1 : -1;
        const x = c.x + side * (2.2 + Math.floor(row / 2) * 1.7) + (r() - 0.5) * 0.4;
        const z = c.z + outer * (5.2 + (row % 4 >= 2 ? 1.1 : 0));
        const sit = r() < 0.6;
        P.push({
            ...base({ type: sit ? "sitSand" : "stand", x, z, y: sandHeight(x, z), yaw: Math.atan2((c.x - x) * 0.3, c.z - z) }),
            ...avatarCrowd(f.look),
            scale: 1,
            fan: f,
        });
    });
    return P;
}

// Cuerpo con forma: tronco torneado (hombros, pecho, cintura), cadera,
// muslo/espinilla con rodilla, brazo/antebrazo con codo, pies y cabeza con
// pelo corto o melena. Cada pieza va con su origen en la articulación.
function lathe(profile, seg = 10, flatZ = 0.7) {
    const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
    g.scale(1, 1, flatZ);
    return g;
}
function limb(r0, r1, len, seg = 7) {
    // cápsula que se estrecha hacia abajo y cuelga del origen hacia -y
    const g = new THREE.CapsuleGeometry((r0 + r1) / 2, len, 3, seg);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const t = Math.min(1, Math.max(0, (len / 2 - p.getY(i)) / len)); // 0 arriba, 1 abajo
        const k = (r0 + (r1 - r0) * t) / ((r0 + r1) / 2);
        p.setX(i, p.getX(i) * k);
        p.setZ(i, p.getZ(i) * k);
    }
    g.translate(0, -len / 2, 0);
    g.computeVertexNormals();
    return g;
}
const THIGH_L = 0.44, SHIN_L = 0.42, UARM_L = 0.27, FARM_L = 0.25;
const PERSON = {
    torso: lathe([[0.001, 0.02], [0.135, 0.04], [0.128, 0.16], [0.148, 0.34], [0.168, 0.5], [0.15, 0.58], [0.075, 0.64], [0.001, 0.645]], 12, 0.66),
    hips: lathe([[0.001, -0.08], [0.11, -0.07], [0.152, 0.0], [0.142, 0.1], [0.001, 0.11]], 12, 0.72),
    top: lathe([[0.158, 0.36], [0.172, 0.4], [0.17, 0.47], [0.16, 0.49]], 12, 0.72),
    head: new THREE.SphereGeometry(0.108, 12, 10).scale(0.9, 1.08, 1),
    hair: new THREE.SphereGeometry(0.115, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(0.92, 1.08, 1.02),
    hairLong: new THREE.CapsuleGeometry(0.09, 0.2, 3, 8).scale(1.15, 1, 0.55).translate(0, -0.1, -0.06),
    hat: (() => {
        const brim = new THREE.CylinderGeometry(0.22, 0.22, 0.012, 16);
        const crown = new THREE.CylinderGeometry(0.1, 0.115, 0.1, 12).translate(0, 0.05, 0);
        return mergeGeometries([brim, crown]);
    })(),
    thigh: limb(0.09, 0.066, THIGH_L),
    shin: limb(0.062, 0.04, SHIN_L),
    foot: new THREE.BoxGeometry(0.085, 0.05, 0.2, 1, 1, 2).translate(0, -0.02, 0.05),
    uarm: limb(0.052, 0.042, UARM_L),
    farm: mergeGeometries([limb(0.04, 0.032, FARM_L), new THREE.SphereGeometry(0.042, 7, 5).scale(0.8, 1.1, 0.6).translate(0, -FARM_L - 0.06, 0)].map((g) => g.toNonIndexed())),
};
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4();
function chain(parent, ox, oy, oz, rx, ry, rz, out, sx = 1, sy = 1, sz = 1) {
    _e.set(rx, ry, rz, "XYZ");
    _q.setFromEuler(_e);
    _local.compose(_p.set(ox, oy, oz), _q, _s.set(sx, sy, sz));
    return out.multiplyMatrices(parent, _local);
}

/** Rodillas y codos según lo que esté haciendo cada uno: [kL, kR, eL, eR]. */
function jointsFor(p) {
    switch (p.type) {
        case "walk": {
            const ph = p.phase;
            return [0.08 + 0.6 * Math.max(0, Math.sin(ph - 1.1)), 0.08 + 0.6 * Math.max(0, Math.sin(ph - 1.1 + Math.PI)), -0.35, -0.35];
        }
        case "sitChair":
            return [1.35, 1.2, -1.2, -0.9];
        case "sitSand":
            return [1.55, 1.4, 0, 0];
        case "swim":
            return [0.15, 0.15, -0.2, -0.2];
        case "tread":
            return [0.5, 0.5, -0.6, -0.6];
        case "lie":
            return [0, 0.25, 0, 0];
        default:
            return [0.04, 0.04, -0.15, -0.15];
    }
}

function poseFor(p, t) {
    // Devuelve [x, y, z, yaw, pitch, aL, aR, bL, bR, abd]
    const s = p.scale;
    switch (p.type) {
        case "walk": {
            if (p.where === "reef") {
                // va y vuelve por un tramo de la roca
                if (p.x > p.x0 + p.span) p.dir = -1;
                if (p.x < p.x0 - p.span) p.dir = 1;
                const z = reefZ(p.x) + p.d;
                const y = Math.max(reefTop(p.x, z), 0.05);
                const ph = p.phase;
                const a = Math.sin(ph) * 0.38;
                return [p.x, y + 0.88 * s + Math.abs(Math.cos(ph)) * 0.02, z, Math.atan2(p.dir, 0), 0.06, a, -a, -a * 0.8, a * 0.8, 0.08];
            }
            const L = p.where === "paseo" ? PASEO_L : SHORE_L;
            if (p.x > L) p.x -= 2 * L;
            if (p.x < -L) p.x += 2 * L;
            const z = p.d + shoreZ(p.x);
            const y = p.where === "paseo" ? PASEO_Y : sandHeight(p.x, z);
            const ph = p.phase;
            const a = Math.sin(ph) * 0.42;
            const yaw = Math.atan2(p.dir, p.dir * shoreSlope(p.x));
            return [p.x, y + 0.88 * s + Math.abs(Math.cos(ph)) * 0.025, z, yaw, 0.04, a, -a, -a * 0.8, a * 0.8, 0.06];
        }
        case "swim": {
            if (p.x > SWIM_L) p.x -= 2 * SWIM_L;
            if (p.x < -SWIM_L) p.x += 2 * SWIM_L;
            const z = p.d + shoreZ(p.x);
            const ph = p.phase;
            return [p.x, -0.1 + Math.sin(t * 1.3 + p.phase) * 0.04, z, Math.atan2(p.dir, 0), 1.45, Math.sin(ph * 3) * 0.2, -Math.sin(ph * 3) * 0.2, -ph, -ph - Math.PI, 0.1];
        }
        case "tread": {
            const z = p.d + shoreZ(p.x);
            return [p.x, -0.78 + Math.sin(t * 1.1 + p.phase) * 0.06, z, p.phase, 0, 0.2, -0.2, -0.5, -0.5, 0.5];
        }
        case "stand": {
            const g = Math.sin(t * 0.7 + p.phase);
            return [p.x, p.y + 0.88 * s, p.z, p.yaw + Math.sin(t * 0.2 + p.phase) * 0.15, 0.02, 0, 0, -0.1 + (g > 0.7 ? -0.6 * (g - 0.7) * 3 : 0), -0.1, 0.08];
        }
        case "sitChair":
            return [p.x, p.y + 0.47, p.z, p.yaw, -0.05, -1.35, -1.25, -0.75, -0.6 + Math.sin(t * 0.5 + p.phase) * 0.1, 0.1];
        case "sitSand":
            return [p.x, p.y + 0.12, p.z, p.yaw, -0.18, -2.0, -1.85, 0.55, 0.55, 0.15];
        case "lie":
            return [p.x, p.y + 0.14, p.z, p.yaw, -Math.PI / 2, 0, 0.08, 0, 0, 0.3];
        default:
            return [p.x, p.y, p.z, 0, 0, 0, 0, 0, 0, 0];
    }
}

function People({ terraces }) {
    const cast = useSyncExternalStore(avatarStore.subscribe, avatarStore.get).cast;
    const people = useMemo(() => buildPeople(terraces, cast?.spectators ?? []), [terraces, cast]);
    const n = people.length;
    const meshes = useMemo(() => {
        const mat = (rough) => new THREE.MeshStandardMaterial({ roughness: rough });
        return {
            torso: instanced(PERSON.torso, mat(0.8), n, true),
            hips: instanced(PERSON.hips, mat(0.8), n, true),
            top: instanced(PERSON.top, mat(0.7), n),
            head: instanced(PERSON.head, mat(0.6), n, true),
            hair: instanced(PERSON.hair, mat(0.9), n),
            hairLong: instanced(PERSON.hairLong, mat(0.9), n),
            hat: instanced(PERSON.hat, mat(0.9), n, true),
            thigh: instanced(PERSON.thigh, mat(0.8), n * 2, true),
            shin: instanced(PERSON.shin, mat(0.7), n * 2, true),
            foot: instanced(PERSON.foot, mat(0.7), n * 2),
            uarm: instanced(PERSON.uarm, mat(0.7), n * 2, true),
            farm: instanced(PERSON.farm, mat(0.6), n * 2, true),
        };
    }, [n]);
    const dynamic = useMemo(() => people.map((p, i) => (p.type === "walk" || p.type === "swim" || p.type === "tread" || p.type === "stand" ? i : -1)).filter((i) => i >= 0), [people]);

    const write = (i, t) => {
        const p = people[i];
        const [x, y, z, yaw, pitch, aL, aR, bL, bR, abd] = poseFor(p, t);
        const [kL, kR, eL, eR] = jointsFor(p);
        rootMatrix(_root, x, y, z, yaw, pitch, 0, p.scale);
        const M = meshes;
        const f = p.female;
        // cuerpo: ellas algo más estrechas de hombros y anchas de cadera
        M.hips.setMatrixAt(i, chain(_root, 0, 0, 0, 0, 0, 0, _m1, f ? 1.06 : 0.97, 1, 1));
        M.torso.setMatrixAt(i, chain(_root, 0, 0.04, 0, 0, 0, 0, _m1, f ? 0.88 : 1, 1, f ? 1.05 : 1));
        M.top.setMatrixAt(i, p.bikini ? chain(_root, 0, 0.04, 0, 0, 0, 0, _m1, 0.88, 1, 1.05) : HIDE);
        const hy = 0.79;
        M.head.setMatrixAt(i, chain(_root, 0, hy, 0.005, 0, 0, 0, _m1));
        M.hair.setMatrixAt(i, p.hat ? HIDE : chain(_root, 0, hy + 0.014, -0.012, 0, 0, 0, _m1));
        M.hairLong.setMatrixAt(i, p.long && !p.swimming ? chain(_root, 0, hy, 0, 0, 0, 0, _m1) : HIDE);
        M.hat.setMatrixAt(i, p.hat ? chain(_root, 0, hy + 0.075, 0, -0.05, 0, 0, _m1) : HIDE);
        // piernas
        const hipW = f ? 0.088 : 0.09;
        [[hipW, aL, kL], [-hipW, aR, kR]].forEach(([ox, a, k], s2) => {
            chain(_root, ox, -0.01, 0, a, 0, 0, _m1);
            M.thigh.setMatrixAt(i * 2 + s2, _m1);
            chain(_m1, 0, -THIGH_L, 0, k, 0, 0, _m2);
            M.shin.setMatrixAt(i * 2 + s2, _m2);
            M.foot.setMatrixAt(i * 2 + s2, chain(_m2, 0, -SHIN_L - 0.035, 0, p.type === "lie" ? 0.5 : -k * 0.3, 0, 0, _m1));
        });
        // brazos
        const shW = f ? 0.175 : 0.195;
        [[shW, bL, eL, abd], [-shW, bR, eR, -abd]].forEach(([ox, b2, e, ab], s2) => {
            chain(_root, ox, 0.56, 0, b2, 0, ab, _m1);
            M.uarm.setMatrixAt(i * 2 + s2, _m1);
            M.farm.setMatrixAt(i * 2 + s2, chain(_m1, 0, -UARM_L, 0, e, 0, 0, _m2));
        });
    };

    useEffect(() => {
        const c = new THREE.Color();
        const set = (m, k, col) => m.setColorAt(k, c.set(col));
        people.forEach((p, i) => {
            const sw = !!p.swim;
            p.long = p.female ? p.longHair < 0.75 : p.longHair < 0.05;
            p.swimming = p.type === "swim" || p.type === "tread";
            p.bikini = sw && p.female && !p.onePiece;
            const M = meshes;
            // tronco: piel (bañador de hombre o bikini), bañador entero o camiseta
            set(M.torso, i, sw ? (p.female && p.onePiece ? p.swim : p.skin) : p.shirt);
            set(M.top, i, p.swimTop ?? p.swim ?? p.shirt);
            set(M.hips, i, sw ? p.swim : p.pants);
            set(M.head, i, p.skin);
            set(M.hair, i, p.hair);
            set(M.hairLong, i, p.hair);
            set(M.hat, i, p.hat ?? "#ffffff");
            for (const k of [i * 2, i * 2 + 1]) {
                set(M.thigh, k, sw ? p.skin : p.pants);
                set(M.shin, k, !sw && p.longPants ? p.pants : p.skin);
                set(M.foot, k, sw || p.where === "shore" || p.where === "reef" ? p.skin : p.shoes);
                set(M.uarm, k, !sw && p.tee ? p.shirt : p.skin);
                set(M.farm, k, p.skin);
            }
            write(i, 0);
        });
        Object.values(meshes).forEach((m) => {
            m.instanceMatrix.needsUpdate = true;
            m.instanceColor.needsUpdate = true;
        });
    }, [people, meshes]); // eslint-disable-line react-hooks/exhaustive-deps

    useFrame((_, rawDt) => {
        const dt = Math.min(rawDt, 0.1) * env.timeScale;
        const t = env.time;
        for (const i of dynamic) {
            const p = people[i];
            if (p.type === "walk" || p.type === "swim") {
                p.x += p.dir * p.speed * dt;
                p.phase += p.speed * dt * (p.type === "swim" ? 2.2 : 4.6);
            }
            write(i, t);
        }
        Object.values(meshes).forEach((m) => (m.instanceMatrix.needsUpdate = true));
    });

    return (
        <>
            {Object.values(meshes).map((m, i) => (
                <primitive key={i} object={m} />
            ))}
            {people.map((p, i) =>
                p.fan ? <NameTag key={`n${i}`} name={p.fan.name} position={[p.x, p.y + (p.type === "sitSand" ? 1.35 : 2.05), p.z]} /> : null
            )}
        </>
    );
}

// ---------------------------------------------------------------------------
// Gaviotas: volando en círculos (aleteo + planeo) y algunas posadas en la arena
// ---------------------------------------------------------------------------
function wingGeometry() {
    const pos = [
        0, 0, 0.12, 0, 0, -0.1, 0.45, 0.03, -0.12,
        0, 0, 0.12, 0.45, 0.03, -0.12, 0.45, 0.03, 0.06,
        0.45, 0.03, 0.06, 0.45, 0.03, -0.12, 0.88, 0, -0.2,
    ];
    const light = [0.86, 0.88, 0.9];
    const tip = [0.16, 0.16, 0.17];
    const col = [...light, ...light, ...light, ...light, ...light, ...light, ...light, ...light, ...tip];
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col.map((v) => Math.pow(v, 2.2)), 3));
    g.computeVertexNormals();
    return g;
}

function Gulls() {
    const birds = useMemo(() => {
        const r = seeded(1234);
        const out = [];
        for (let i = 0; i < 24; i++) {
            out.push({
                fly: true,
                cx: (r() * 2 - 1) * 260,
                cz: -130 + r() * 170,
                rad: 12 + r() * 38,
                h: 10 + r() * 28,
                w: (6 + r() * 4) / (12 + r() * 38),
                dir: r() < 0.5 ? -1 : 1,
                ph: r() * 100,
            });
        }
        let k = 0;
        while (k < 12) {
            const x = (r() * 2 - 1) * 420;
            if (Math.abs(x) < 60) continue;
            const z = 2 + r() * 9 + shoreZ(x);
            out.push({ fly: false, x, z, y: sandHeight(x, z), yaw: r() * Math.PI * 2, ph: r() * 100 });
            k++;
        }
        return out;
    }, []);

    const meshes = useMemo(() => {
        const n = birds.length;
        const bodyGeo = new THREE.SphereGeometry(1, 10, 8).scale(0.1, 0.095, 0.3);
        const headGeo = new THREE.SphereGeometry(0.065, 8, 6).translate(0, 0.06, 0.27);
        const body = instanced(mergeGeometries([bodyGeo.toNonIndexed(), headGeo.toNonIndexed()]), new THREE.MeshStandardMaterial({ color: "#f4f4f2", roughness: 0.7 }), n);
        const wings = instanced(wingGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), n * 2);
        return { body, wings };
    }, [birds]);

    useFrame(() => {
        const t = env.time;
        birds.forEach((b, i) => {
            let flap;
            if (b.fly) {
                const th = b.ph + t * b.w * b.dir;
                const x = b.cx + Math.cos(th) * b.rad;
                const z = b.cz + Math.sin(th) * b.rad;
                const y = b.h + Math.sin(t * 0.4 + b.ph) * 3;
                const vx = -Math.sin(th) * b.dir;
                const vz = Math.cos(th) * b.dir;
                rootMatrix(_root, x, y, z, Math.atan2(vx, vz), 0, -b.dir * 0.32);
                flap = Math.sin(t * 0.3 + b.ph) > 0.25 ? Math.sin(t * 9 + b.ph) * 0.6 : 0.14 + Math.sin(t * 1.5 + b.ph) * 0.04;
                meshes.wings.setMatrixAt(i * 2, partMatrix(_root, 0.05, 0.02, 0, 0, 0, flap));
                meshes.wings.setMatrixAt(i * 2 + 1, partMatrix(_root, -0.05, 0.02, 0, 0, 0, flap, -1));
            } else {
                const peck = Math.max(0, Math.sin(t * 0.8 + b.ph)) > 0.9 ? 0.35 : -0.1;
                rootMatrix(_root, b.x, b.y + 0.2, b.z, b.yaw, peck);
                meshes.wings.setMatrixAt(i * 2, partMatrix(_root, 0.08, 0.04, 0.05, 0, 1.85, 0.15));
                meshes.wings.setMatrixAt(i * 2 + 1, partMatrix(_root, -0.08, 0.04, 0.05, 0, 1.85, 0.15, -1));
            }
            meshes.body.setMatrixAt(i, _root);
        });
        meshes.body.instanceMatrix.needsUpdate = true;
        meshes.wings.instanceMatrix.needsUpdate = true;
    });

    return (
        <>
            <primitive object={meshes.body} />
            <primitive object={meshes.wings} />
        </>
    );
}

export default function Life() {
    const terraces = useMemo(buildTerraces, []);
    return (
        <>
            <Railing />
            <Terraces data={terraces} />
            <Kiosks />
            <People terraces={terraces} />
            <Gulls />
        </>
    );
}
