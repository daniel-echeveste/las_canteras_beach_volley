import React, { useMemo } from "react";
import * as THREE from "three";
import NameTag from "./NameTag";
import { hairGeometry, facialGeometry, strandTexture, COVERS_EARS } from "./hair";

/**
 * Jugador articulado (sin modelos externos) + biblioteca de poses.
 *
 * El rig mira hacia +z. Ángulos (rad):
 *   shXx  → flexión del hombro (negativo = brazo hacia delante / arriba)
 *   shXz  → abducción (positivo = brazo hacia fuera)
 *   elX   → codo (negativo = flexión)
 *   hipX  → cadera (negativo = muslo adelante)
 *   knX   → rodilla (positivo = flexión)
 *   sp    → inclinación del tronco (positivo = hacia delante)
 *   tw    → giro del tronco
 *   pitch → inclinación de todo el cuerpo (planchas)
 */

export const THIGH = 0.46;
export const SHIN = 0.46;

const BASE = { sp: 0, tw: 0, shLx: 0, shLz: 0.1, shRx: 0, shRz: 0.1, elL: -0.2, elR: -0.2, hipL: 0, hipR: 0, knL: 0, knR: 0, pitch: 0 };
export const POSE_KEYS = Object.keys(BASE);

const pose = (o) => {
    const p = { ...BASE, ...o };
    if (o.shx !== undefined) p.shLx = p.shRx = o.shx;
    if (o.shz !== undefined) p.shLz = p.shRz = o.shz;
    if (o.el !== undefined) p.elL = p.elR = o.el;
    if (o.hip !== undefined) p.hipL = p.hipR = o.hip;
    if (o.kn !== undefined) p.knL = p.knR = o.kn;
    delete p.shx; delete p.shz; delete p.el; delete p.hip; delete p.kn;
    return p;
};

export const POSES = {
    IDLE: pose({ sp: 0.05, shx: -0.05, shz: 0.1, el: -0.2, hip: -0.05, kn: 0.1 }),
    READY: pose({ sp: 0.38, shx: -0.55, shz: 0.22, el: -0.75, hip: -0.62, kn: 1.0 }),
    BUMP: pose({ sp: 0.45, shx: -1.05, shz: -0.14, el: 0, hip: -0.85, kn: 1.3 }),
    DIG: pose({ sp: 0.6, shx: -1.0, shz: -0.12, el: 0, hipL: -1.15, hipR: -0.55, knL: 1.6, knR: 0.8 }),
    DIVE: pose({ pitch: 1.3, sp: 0.1, shx: -2.95, shz: 0.15, el: -0.1, hip: 0.15, kn: 0.25 }),
    SET: pose({ sp: -0.05, shx: -2.55, shz: 0.45, el: -1.6, hip: -0.3, kn: 0.5 }),
    SET_EXT: pose({ sp: -0.12, shx: -2.95, shz: 0.2, el: -0.25, hip: -0.1, kn: 0.15 }),
    APPROACH: pose({ sp: 0.5, shx: -0.8, el: -0.3, hipL: -0.8, hipR: -0.1, knL: 1.0, knR: 0.5 }),
    SPIKE_LOAD: pose({ sp: 0.72, shx: 0.95, shz: 0.15, el: -0.1, hip: -1.0, kn: 1.5 }),
    SPIKE_COCK: pose({ sp: -0.3, tw: 0.5, shLx: -2.7, shLz: 0.2, elL: -0.3, shRx: -2.6, shRz: 0.95, elR: -2.1, hip: -0.35, kn: 0.9 }),
    SPIKE_HIT: pose({ sp: 0.45, tw: -0.25, shLx: -0.7, shLz: 0.3, elL: -1.2, shRx: -1.0, shRz: 0.1, elR: -0.05, hip: -0.6, kn: 0.7 }),
    LAND: pose({ sp: 0.45, shx: -0.6, shz: 0.25, el: -0.5, hip: -0.8, kn: 1.2 }),
    BLOCK_READY: pose({ sp: 0.1, shx: -1.4, shz: 0.3, el: -1.6, hip: -0.3, kn: 0.5 }),
    BLOCK_LOAD: pose({ sp: 0.3, shx: -1.2, shz: 0.3, el: -1.7, hip: -0.8, kn: 1.3 }),
    BLOCK: pose({ sp: -0.05, shx: -2.95, shz: 0.16, el: -0.05, hip: -0.05, kn: 0.15 }),
    SERVE_TOSS: pose({ sp: 0.05, shLx: -2.5, shLz: 0.15, elL: -0.1, shRx: -1.9, shRz: 0.7, elR: -1.7, hip: -0.25, kn: 0.4 }),
    SERVE_COCK: pose({ sp: -0.25, tw: 0.4, shLx: -2.6, shLz: 0.1, elL: -0.4, shRx: -2.6, shRz: 1.0, elR: -2.0, hip: -0.3, kn: 0.7 }),
    SERVE_HIT: pose({ sp: 0.15, tw: -0.1, shLx: -1.0, elL: -1.0, shRx: -2.65, shRz: 0.15, elR: -0.1, hip: -0.3, kn: 0.5 }),
    CELEBRATE: pose({ sp: -0.15, shx: -2.85, shz: 0.55, el: -0.35, hip: -0.15, kn: 0.3 }),
    DEJECT: pose({ sp: 0.8, shx: -0.95, shz: 0.1, el: -0.2, hip: -0.65, kn: 0.75 }),
};

/**
 * Acciones: poses clave relativas al instante de contacto (tc).
 * 'BASE' = postura de base del momento (espera / carrera).
 * jump: [inicio, fin, altura] relativos a tc.
 */
export const ACTIONS = {
    serve: { kf: [[-0.9, "BASE"], [-0.75, "SERVE_TOSS"], [-0.28, "SERVE_COCK"], [-0.02, "SERVE_COCK"], [0.08, "SERVE_HIT"], [0.55, "BASE"]], jump: [-0.28, 0.3, 0.42], face: "net" },
    pass: { kf: [[-0.5, "BASE"], [-0.22, "BUMP"], [0.15, "BUMP"], [0.6, "BASE"]], face: "ball" },
    dig: { kf: [[-0.35, "BASE"], [-0.12, "DIG"], [0.28, "DIG"], [0.75, "BASE"]], face: "ball" },
    dive: { kf: [[-0.3, "BASE"], [0.0, "DIVE"], [0.9, "DIVE"], [1.6, "BASE"]], face: "ball" },
    set: { kf: [[-0.6, "BASE"], [-0.28, "SET"], [0.0, "SET"], [0.12, "SET_EXT"], [0.55, "BASE"]], face: "net" },
    spike: { kf: [[-1.1, "BASE"], [-0.6, "APPROACH"], [-0.4, "SPIKE_LOAD"], [-0.2, "SPIKE_COCK"], [-0.03, "SPIKE_COCK"], [0.1, "SPIKE_HIT"], [0.38, "LAND"], [0.85, "BASE"]], jump: [-0.36, 0.36, 0.68], face: "net" },
    block: { kf: [[-0.65, "BASE"], [-0.4, "BLOCK_READY"], [-0.22, "BLOCK_LOAD"], [-0.04, "BLOCK"], [0.32, "BLOCK"], [0.5, "LAND"], [0.85, "BASE"]], jump: [-0.2, 0.44, 0.52], face: "net" },
    celebrate: { kf: [[-0.4, "BASE"], [-0.1, "CELEBRATE"], [0.9, "CELEBRATE"], [1.4, "BASE"]], jump: [-0.05, 0.38, 0.22], face: "partner" },
    deject: { kf: [[-0.3, "BASE"], [0.25, "DEJECT"], [1.7, "DEJECT"], [2.3, "BASE"]], face: "net" },
};

export function blendPose(a, b, w, out) {
    for (let i = 0; i < POSE_KEYS.length; i++) {
        const k = POSE_KEYS[i];
        out[k] = a[k] + (b[k] - a[k]) * w;
    }
    return out;
}

export function newPose() {
    return { ...BASE };
}

/** Altura de la cadera para que los pies toquen la arena. */
export function hipHeight(p) {
    const l = THIGH * Math.cos(p.hipL) + SHIN * Math.cos(p.hipL + p.knL);
    const r = THIGH * Math.cos(p.hipR) + SHIN * Math.cos(p.hipR + p.knR);
    return Math.max(l, r) + 0.07;
}

/** Aplica una pose al rig. */
export function applyPose(rig, p, hipsY) {
    rig.body.rotation.x = p.pitch;
    rig.hips.position.y = hipsY;
    rig.spine.rotation.set(p.sp, p.tw, 0);
    rig.shL.rotation.set(p.shLx, 0, p.shLz);
    rig.shR.rotation.set(p.shRx, 0, -p.shRz);
    rig.elL.rotation.x = p.elL;
    rig.elR.rotation.x = p.elR;
    rig.hipL.rotation.x = p.hipL;
    rig.hipR.rotation.x = p.hipR;
    rig.knL.rotation.x = p.knL;
    rig.knR.rotation.x = p.knR;
}

// ---------------------------------------------------------------------------
// Geometrías y materiales compartidos
// ---------------------------------------------------------------------------
let GEO = null;
/** Extremidad torneada: perfil de radios [r, t] (t de 0 arriba a 1 abajo), centrada en y. */
function shaped(len, prof, seg = 10) {
    const pts = prof.map(([r, t]) => new THREE.Vector2(r, len / 2 - t * len));
    pts.unshift(new THREE.Vector2(0.001, len / 2 + prof[0][0] * 0.6));
    pts.push(new THREE.Vector2(0.001, -len / 2 - prof[prof.length - 1][0] * 0.6));
    return new THREE.LatheGeometry(pts.reverse(), seg);
}
function geos() {
    if (GEO) return GEO;
    GEO = {
        // tronco en V: hombros anchos, pecho, cintura (centrado en y como la cápsula de antes)
        torso: new THREE.LatheGeometry(
            [[0.001, -0.3], [0.125, -0.28], [0.122, -0.18], [0.138, -0.02], [0.158, 0.13], [0.165, 0.2], [0.13, 0.27], [0.06, 0.31], [0.001, 0.315]].map(([r, y]) => new THREE.Vector2(r, y)),
            14
        ),
        deltoid: new THREE.SphereGeometry(0.054, 10, 8),
        ear: new THREE.SphereGeometry(0.026, 6, 5),
        nose: new THREE.ConeGeometry(0.018, 0.045, 5).rotateX(Math.PI / 2),
        pelvis: new THREE.CapsuleGeometry(0.14, 0.06, 4, 12),
        head: new THREE.SphereGeometry(0.115, 18, 14),
        eye: new THREE.SphereGeometry(0.0125, 8, 6).scale(1, 0.85, 0.5),
        brow: new THREE.CapsuleGeometry(0.0055, 0.03, 2, 6).rotateZ(Math.PI / 2),
        mouth: new THREE.CapsuleGeometry(0.0055, 0.026, 2, 6).rotateZ(Math.PI / 2).scale(1, 1, 0.6),
        neck: new THREE.CylinderGeometry(0.045, 0.05, 0.1, 8),
        upperArm: shaped(0.26, [[0.05, 0], [0.054, 0.3], [0.046, 0.7], [0.04, 1]]),
        foreArm: shaped(0.24, [[0.04, 0], [0.043, 0.25], [0.033, 0.8], [0.03, 1]]),
        hand: new THREE.SphereGeometry(0.048, 8, 6),
        thigh: shaped(0.4, [[0.082, 0], [0.08, 0.3], [0.066, 0.75], [0.056, 1]]),
        shorts: new THREE.CylinderGeometry(0.088, 0.082, 0.2, 10),
        bermuda: new THREE.CylinderGeometry(0.09, 0.086, 0.36, 10),
        shin: shaped(0.4, [[0.052, 0], [0.06, 0.25], [0.046, 0.6], [0.034, 0.95]]),
        foot: new THREE.CapsuleGeometry(0.04, 0.15, 3, 8).rotateX(Math.PI / 2).scale(1.05, 0.7, 1),
        capTop: new THREE.SphereGeometry(0.125, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.95, 0.92, 1.0),
        brim: new THREE.CylinderGeometry(0.11, 0.11, 0.012, 16, 1, false, -Math.PI / 2, Math.PI),
        band: new THREE.TorusGeometry(0.112, 0.014, 6, 28).rotateX(Math.PI / 2).scale(0.93, 1, 1),
        glasses: new THREE.BoxGeometry(0.17, 0.035, 0.03),
        sleeve: new THREE.CylinderGeometry(0.062, 0.058, 0.13, 10),
        bikini: new THREE.CylinderGeometry(0.168, 0.168, 0.09, 14),
    };
    return GEO;
}

const MATS = new Map();
function mat(color, rough = 0.7) {
    const key = color + rough;
    if (!MATS.has(key)) MATS.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough }));
    return MATS.get(key);
}
/** Barba de 3 días: el color del pelo medio transparente. */
function stubbleMat(color) {
    const key = "stubble" + color;
    if (!MATS.has(key)) MATS.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.95, transparent: true, opacity: 0.55, depthWrite: false }));
    return MATS.get(key);
}
/** Pelo: color con textura de mechones y visible por dentro (melenas). */
function hairMat(color) {
    const key = "hair" + color;
    if (!MATS.has(key)) {
        MATS.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.78, map: strandTexture(), side: THREE.DoubleSide }));
    }
    return MATS.get(key);
}
// Labios: la piel un poco más oscura y rojiza
function lipMat(skin) {
    const key = "lip" + skin;
    if (!MATS.has(key)) {
        const c = new THREE.Color(skin).lerp(new THREE.Color("#8a3b3b"), 0.45);
        MATS.set(key, new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
    }
    return MATS.get(key);
}
const BUILD = { delgado: 0.9, normal: 1, fuerte: 1.12 };
const HEIGHT = { baja: 0.94, media: 1, alta: 1.06 };

function M({ geometry, material, ...rest }) {
    return <mesh geometry={geometry} material={material} castShadow receiveShadow {...rest} />;
}

/**
 * @param look { skin, hair, jersey, shorts, cap, glasses, number }
 * @param rig  objeto que se rellena con las referencias de las articulaciones
 */
export default function Player({ look, rig, name }) {
    const g = geos();
    const skin = mat(look.skin, 0.6);
    const top = look.topStyle ?? "tirantes";
    const female = !!look.female;
    // sin camiseta: tronco de piel (y bikini si es chica)
    const jersey = top === "sin" || top === "crop" ? skin : mat(look.jersey, 0.75);
    const shirtMat = mat(look.jersey, 0.75);
    const shorts = mat(look.shorts, 0.8);
    const hair = hairMat(look.hair);
    const bw = BUILD[look.build] ?? 1;
    const bottom = look.bottomStyle ?? "corto";
    const limb = [bw, 1, bw];
    const set = (k) => (o) => {
        if (o) rig[k] = o;
    };

    const arm = (sideX, key, elKey) => (
        <group ref={set(key)} position={[sideX * (female ? 0.195 : 0.21) * (0.6 + 0.4 * bw), 0.5, 0]}>
            <M geometry={g.deltoid} material={top === "camiseta" ? shirtMat : skin} position={[0, -0.02, 0]} scale={[bw, 1.15, bw]} />
            {top === "camiseta" && <M geometry={g.sleeve} material={shirtMat} position={[0, -0.08, 0]} scale={limb} />}
            <M geometry={g.upperArm} material={skin} position={[0, -0.15, 0]} scale={limb} />
            <group ref={set(elKey)} position={[0, -0.3, 0]}>
                <M geometry={g.foreArm} material={skin} position={[0, -0.14, 0]} scale={limb} />
                <M geometry={g.hand} material={skin} position={[0, -0.3, 0.01]} />
            </group>
        </group>
    );

    const leg = (sideX, key, knKey) => (
        <group ref={set(key)} position={[sideX * 0.095, 0, 0]}>
            {bottom === "corto" && <M geometry={g.shorts} material={shorts} position={[0, -0.1, 0]} scale={limb} />}
            {bottom === "largo" && <M geometry={g.bermuda} material={shorts} position={[0, -0.18, 0]} scale={limb} />}
            <M geometry={g.thigh} material={skin} position={[0, -0.23, 0]} scale={limb} />
            <group ref={set(knKey)} position={[0, -THIGH, 0]}>
                <M geometry={g.shin} material={skin} position={[0, -0.22, 0]} scale={limb} />
                <M geometry={g.foot} material={skin} position={[0, -0.445, 0.05]} />
            </group>
        </group>
    );

    const hs = look.hairStyle ?? "corto";
    const capStyle = look.capStyle ?? "gorra";
    const headWear = useMemo(() => {
        const capMat = look.cap ? mat(look.cap, 0.8) : null;
        const capped = !!look.cap && capStyle === "gorra";
        const facial = facialGeometry(look.facialHair);
        return (
            <>
                <M geometry={hairGeometry(hs, capped)} material={hair} />
                {facial && <M geometry={facial} material={look.facialHair === "barba_corta" ? stubbleMat(look.hair) : hair} castShadow={false} />}
                {capMat && capStyle === "gorra" && (
                    <>
                        <M geometry={g.capTop} material={capMat} position={[0, 0.03, -0.004]} scale={1.04} />
                        <M geometry={g.brim} material={capMat} position={[0, 0.035, 0.065]} rotation={[0.08, 0, 0]} />
                    </>
                )}
                {capMat && capStyle === "visera" && (
                    <>
                        <M geometry={g.band} material={capMat} position={[0, 0.045, -0.004]} rotation={[0.18, 0, 0]} scale={1.06} />
                        <M geometry={g.brim} material={capMat} position={[0, 0.05, 0.065]} rotation={[0.12, 0, 0]} />
                    </>
                )}
                {capMat && capStyle === "cinta" && (
                    <M geometry={g.band} material={capMat} position={[0, 0.052, -0.006]} rotation={[0.28, 0, 0]} scale={[1.02, 0.7, 1.02]} />
                )}
            </>
        );
    }, [look.cap, capStyle, look.facialHair, g, hair, hs]);

    // Cara: ojos, cejas (del color del pelo) y boca
    const face = (
        <>
            {[1, -1].map((sx) => (
                <React.Fragment key={sx}>
                    <M geometry={g.eye} material={mat("#1b1410", 0.35)} position={[sx * 0.036, 0.014, 0.099]} />
                    <M geometry={g.brow} material={hair} position={[sx * 0.038, 0.041, 0.1]} rotation={[0, 0, sx * (female ? 0.12 : 0.06)]} />
                </React.Fragment>
            ))}
            <M geometry={g.mouth} material={lipMat(look.skin)} position={[0, -0.05, 0.101]} />
        </>
    );

    return (
        <group ref={set("root")}>
            <group ref={set("body")} scale={HEIGHT[look.height] ?? 1}>
                <group ref={set("hips")} position={[0, 0.98, 0]}>
                    <M geometry={g.pelvis} material={shorts} scale={[(female ? 1.14 : 1.05) * (0.7 + 0.3 * bw), bottom === "slip" ? 0.8 : 1, 0.75 * (0.7 + 0.3 * bw)]} position={[0, 0.02, 0]} />
                    <group ref={set("spine")}>
                        <M geometry={g.torso} material={jersey} scale={[(female ? 0.97 : 1.12) * bw, 1, 0.68 * (0.75 + 0.25 * bw)]} position={[0, 0.3, 0]} />
                        {top === "sin" && female && <M geometry={g.bikini} material={shirtMat} scale={[bw, 1, 0.72]} position={[0, 0.4, 0]} />}
                        {top === "crop" && <M geometry={g.bikini} material={shirtMat} scale={[bw * (female ? 1 : 1.12), 1.75, 0.72]} position={[0, 0.39, 0]} />}
                        {arm(1, "shL", "elL")}
                        {arm(-1, "shR", "elR")}
                        <group ref={set("neck")} position={[0, 0.6, 0]}>
                            <M geometry={g.neck} material={skin} position={[0, 0.02, 0]} />
                            <group position={[0, 0.15, 0.01]}>
                                <M geometry={g.head} material={skin} scale={[0.92, 1.05, 1]} />
                                <M geometry={g.nose} material={skin} position={[0, -0.01, 0.112]} />
                                {!COVERS_EARS.has(hs) && (
                                    <>
                                        <M geometry={g.ear} material={skin} position={[0.105, 0, 0]} scale={[0.5, 1, 0.8]} />
                                        <M geometry={g.ear} material={skin} position={[-0.105, 0, 0]} scale={[0.5, 1, 0.8]} />
                                    </>
                                )}
                                {face}
                                {headWear}
                                {look.glasses && <M geometry={g.glasses} material={mat("#111111", 0.2)} position={[0, 0.015, 0.1]} />}
                                {name && <NameTag name={name.name} me={name.me} position={[0, 0.38, 0]} />}
                            </group>
                        </group>
                    </group>
                    {leg(1, "hipL", "knL")}
                    {leg(-1, "hipR", "knR")}
                </group>
            </group>
        </group>
    );
}
