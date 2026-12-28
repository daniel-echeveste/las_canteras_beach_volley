import React, { useMemo, useRef, useEffect, useSyncExternalStore } from "react";
import { avatarStore, avatarLook } from "./avatar";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { env, SAND_Y, courtRuntime, scoreStore } from "./env";
import { ballTexture, netTexture, antennaTexture, seeded } from "./textures";
import { planRally, endState, initialStart, evalBall, evalWaypoints, BALL_R, partner } from "./rally";
import Player, { POSES, ACTIONS, blendPose, newPose, hipHeight, applyPose } from "./Player";

// Dos filas de dos pistas (una junto al paseo y otra más cerca del agua).
// La pista va a lo largo de la playa: la red queda perpendicular al paseo.
// En coordenadas locales la red va según x y los equipos en z < 0 / z > 0;
// rot = π/2 lleva el z local a lo largo de la orilla (x del mundo).
const ROW_SEA = 20;
const ROW_PASEO = 37;
export const COURT_ROT = Math.PI / 2;
export const COURTS = [
    { x: -14, z: ROW_PASEO, rot: COURT_ROT, teams: [{ name: "Guanarteme", jersey: "#1CA9C9", shorts: "#0A2E37" }, { name: "La Puntilla", jersey: "#FFD369", shorts: "#0D5C6E" }] },
    { x: 14, z: ROW_PASEO, rot: COURT_ROT, teams: [{ name: "Peña La Vieja", jersey: "#e63946", shorts: "#1d3557" }, { name: "El Confital", jersey: "#f4f4f4", shorts: "#1CA9C9" }] },
    { x: -14, z: ROW_SEA, rot: COURT_ROT, teams: [{ name: "La Cícer", jersey: "#FFA500", shorts: "#2b2d42" }, { name: "Playa Chica", jersey: "#2a9d8f", shorts: "#f1faee" }] },
    { x: 14, z: ROW_SEA, rot: COURT_ROT, teams: [{ name: "Alcaravaneras", jersey: "#7b2cbf", shorts: "#FFD369" }, { name: "Santa Catalina", jersey: "#ef476f", shorts: "#073b4c" }] },
];

/** Pasa un punto local de la pista a coordenadas del mundo. */
export function courtToWorld(def, lx, ly, lz, out) {
    const c = Math.cos(def.rot), s = Math.sin(def.rot);
    return out.set(def.x + lx * c + lz * s, SAND_Y + ly, def.z - lx * s + lz * c);
}

const SKINS = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#ffdbac", "#d7a27a"];
const HAIRS = ["#2b1d12", "#5a3a1e", "#c9a26b", "#111111", "#8a5a2b"];
const CAPS = ["#ffffff", "#0A2E37", "#1CA9C9", "#FFD369", null, null, null];
const MALE_HAIR = ["corto", "corto", "rapado", "tupe", "rizos", "cresta", "afro"];
const FEMALE_HAIR = ["coleta", "coleta_alta", "mono", "trenzas", "bob", "coleta"];

// ---------------------------------------------------------------------------
// Pista: cintas, red, postes y varillas
// ---------------------------------------------------------------------------
function CourtLines() {
    const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1f5fbf", roughness: 0.6 }), []);
    const tapes = [
        [4, 0, 0.07, 16.07],
        [-4, 0, 0.07, 16.07],
        [0, 8, 8.07, 0.07],
        [0, -8, 8.07, 0.07],
    ];
    return tapes.map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, 0.008, z]} material={mat} receiveShadow>
            <boxGeometry args={[w, 0.012, d]} />
        </mesh>
    ));
}

function Net() {
    const net = netTexture();
    const ant = antennaTexture();
    const postMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1CA9C9", roughness: 0.55 }), []);
    return (
        <group>
            <mesh position={[0, 1.93, 0]}>
                <planeGeometry args={[8.5, 1]} />
                <meshStandardMaterial map={net} transparent alphaTest={0.02} side={THREE.DoubleSide} depthWrite={false} roughness={0.9} />
            </mesh>
            {[-1, 1].map((s) => (
                <group key={s}>
                    {/* poste acolchado */}
                    <mesh position={[s * 4.85, 1.28, 0]} material={postMat} castShadow>
                        <cylinderGeometry args={[0.085, 0.085, 2.56, 14]} />
                    </mesh>
                    <mesh position={[s * 4.85, 2.6, 0]} castShadow>
                        <sphereGeometry args={[0.09, 12, 8]} />
                        <meshStandardMaterial color="#0A2E37" />
                    </mesh>
                    {/* cables de tensión */}
                    <mesh position={[s * 4.55, 2.42, 0]} rotation={[0, 0, Math.PI / 2]}>
                        <cylinderGeometry args={[0.006, 0.006, 0.6, 4]} />
                        <meshStandardMaterial color="#222" />
                    </mesh>
                    <mesh position={[s * 4.55, 1.45, 0]} rotation={[0, 0, Math.PI / 2]}>
                        <cylinderGeometry args={[0.006, 0.006, 0.6, 4]} />
                        <meshStandardMaterial color="#222" />
                    </mesh>
                    {/* varilla */}
                    <mesh position={[s * 4.0, 2.33, 0]}>
                        <cylinderGeometry args={[0.01, 0.01, 1.8, 6]} />
                        <meshStandardMaterial map={ant} />
                    </mesh>
                    {/* vientos al suelo */}
                    <mesh position={[s * 5.6, 1.3, 0]} rotation={[0, 0, s * 0.55]}>
                        <cylinderGeometry args={[0.005, 0.005, 3.1, 4]} />
                        <meshStandardMaterial color="#d8d8d8" />
                    </mesh>
                </group>
            ))}
        </group>
    );
}

// ---------------------------------------------------------------------------
// Partículas de arena (aterrizajes, defensas, planchas)
// ---------------------------------------------------------------------------
const NP = 160;
function useSandParticles() {
    return useMemo(() => {
        const pos = new Float32Array(NP * 3).fill(-50);
        const vel = new Float32Array(NP * 3);
        const life = new Float32Array(NP);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        const material = new THREE.PointsMaterial({ color: "#d6b07c", size: 0.05, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false });
        let cursor = 0;
        const rnd = seeded(77);
        return {
            geo,
            material,
            spawn(x, z, s) {
                const n = Math.round(36 * s);
                for (let k = 0; k < n; k++) {
                    const i = cursor;
                    cursor = (cursor + 1) % NP;
                    const a = rnd() * Math.PI * 2;
                    const sp = (0.4 + rnd() * 1.6) * (0.5 + s);
                    pos[i * 3] = x + (rnd() - 0.5) * 0.25;
                    pos[i * 3 + 1] = 0.04;
                    pos[i * 3 + 2] = z + (rnd() - 0.5) * 0.25;
                    vel[i * 3] = Math.cos(a) * sp;
                    vel[i * 3 + 1] = (1.2 + rnd() * 2.2) * (0.6 + s * 0.6);
                    vel[i * 3 + 2] = Math.sin(a) * sp;
                    life[i] = 0.9 + rnd() * 0.6;
                }
            },
            update(dt) {
                for (let i = 0; i < NP; i++) {
                    if (life[i] <= 0) continue;
                    life[i] -= dt;
                    vel[i * 3 + 1] -= 9.81 * dt;
                    pos[i * 3] += vel[i * 3] * dt;
                    pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
                    pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
                    if (pos[i * 3 + 1] < 0.02) {
                        pos[i * 3 + 1] = 0.02;
                        vel[i * 3] = vel[i * 3 + 1] = vel[i * 3 + 2] = 0;
                    }
                    if (life[i] <= 0) pos[i * 3 + 1] = -50;
                }
                geo.attributes.position.needsUpdate = true;
            },
        };
    }, []);
}

// ---------------------------------------------------------------------------
// Pista con partido
// ---------------------------------------------------------------------------
const tmpP = { x: 0, z: 0 };
const ballArr = [0, 0, 0];
const axis = new THREE.Vector3();
const ss = THREE.MathUtils.smoothstep;

function dampAngle(a, b, k) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * k;
}

export function Court({ index }) {
    const def = COURTS[index];
    const ball = useRef();
    const particles = useSandParticles();

    const cast = useSyncExternalStore(avatarStore.subscribe, avatarStore.get).cast;
    const users = useMemo(() => [0, 1, 2, 3].map((i) => cast?.players[`${index}-${i}`] ?? null), [cast, index]);
    const looks = useMemo(() => {
        const r = seeded(100 + index * 13);
        return [0, 1, 2, 3].map((i) => {
            const team = def.teams[i >> 1];
            // personaje de un usuario: su aspecto con los colores del equipo
            if (users[i]) return avatarLook(users[i].look, team);
            const pickR = (arr) => arr[Math.floor(r() * arr.length)];
            // pistas 2 y 4: partido femenino; 1 y 3: masculino
            const female = index % 2 === 1;
            return {
                female,
                skin: pickR(SKINS),
                hair: pickR(HAIRS),
                hairStyle: female ? pickR(FEMALE_HAIR) : pickR(MALE_HAIR),
                facialHair: female ? "no" : pickR(["no", "no", "no", "barba_corta", "perilla", "bigote"]),
                build: pickR(["delgado", "normal", "normal", "fuerte"]),
                height: pickR(["media", "media", "alta", "baja"]),
                topStyle: female ? (r() < 0.75 ? "sin" : "crop") : r() < 0.8 ? "tirantes" : "camiseta",
                bottomStyle: female ? "slip" : "corto",
                cap: pickR(CAPS),
                capStyle: pickR(["gorra", "gorra", "visera", "cinta"]),
                glasses: r() < 0.4,
                jersey: team.jersey,
                shorts: female ? team.jersey : team.shorts,
            };
        });
    }, [def, index, users]);

    const rigs = useMemo(() => [{}, {}, {}, {}], []);

    const sim = useMemo(() => {
        const r = seeded(900 + index * 31);
        const state = { serving: r() < 0.5 ? 0 : 1, serverIdx: [0, 0], score: [0, 0], sets: [0, 0] };
        const plan = planRally(state, initialStart(state), r);
        return {
            r,
            state,
            plan,
            t: r() * 6,
            hint: 0,
            scored: false,
            fxIdx: 0,
            prevBall: new THREE.Vector3(),
            players: [0, 1, 2, 3].map(() => ({
                x: 0, z: 0, vx: 0, vz: 0, speed: 0, ph: 0, yaw: 0, alert: 0,
                base: newPose(), run: newPose(), out: newPose(),
            })),
        };
    }, [index]);

    useEffect(() => {
        courtRuntime[index] = {
            def,
            center: new THREE.Vector3(def.x, SAND_Y, def.z),
            ball: new THREE.Vector3(),
            local: new THREE.Vector3(),
            vel: new THREE.Vector3(),
        };
        const { score, sets, serving } = sim.state;
        scoreStore.set(index, { score: [...score], sets: [...sets], serving, teams: def.teams });
    }, [index, def, sim]);

    useFrame((_, rawDt) => {
        const dt = Math.min(rawDt, 0.1) * env.timeScale;
        if (dt <= 0) return;
        const S = sim;
        S.t += dt;
        let P = S.plan;

        // --- Marcador ---
        if (!S.scored && S.t >= P.landT) {
            S.scored = true;
            const st = S.state;
            st.score[P.winner]++;
            if (P.winner !== st.serving) {
                st.serving = P.winner;
                st.serverIdx[P.winner] ^= 1;
            }
            const [a, b] = st.score;
            if ((a >= 21 || b >= 21) && Math.abs(a - b) >= 2) {
                st.sets[a > b ? 0 : 1]++;
                st.score = [0, 0];
                if (st.sets[0] + st.sets[1] >= 3 || Math.max(...st.sets) >= 2) st.sets = [0, 0];
            }
            scoreStore.set(index, { score: [...st.score], sets: [...st.sets], serving: st.serving, teams: def.teams, last: P.winner, at: performance.now() });
        }

        // --- Siguiente punto ---
        if (S.t >= P.duration) {
            const start = endState(P);
            S.t -= P.duration;
            S.plan = P = planRally(S.state, start, S.r);
            S.hint = 0;
            S.scored = false;
            S.fxIdx = 0;
        }
        const t = S.t;

        // --- Balón ---
        S.hint = evalBall(P.segs, t, ballArr, S.hint);
        const seg = P.segs[S.hint];
        const bm = ball.current;
        S.prevBall.copy(bm.position);
        bm.position.set(ballArr[0], Math.max(ballArr[1], BALL_R), ballArr[2]);
        const vx = (bm.position.x - S.prevBall.x) / dt;
        const vz = (bm.position.z - S.prevBall.z) / dt;
        const hv = Math.hypot(vx, vz);
        if (hv > 0.05 && seg.spin) {
            axis.set(vz / hv, 0, -vx / hv);
            bm.rotateOnWorldAxis(axis, -seg.spin * dt * Math.min(1, hv / 4 + 0.3));
        }
        const rt = courtRuntime[index];
        if (rt) {
            rt.local.copy(bm.position);
            courtToWorld(def, bm.position.x, bm.position.y, bm.position.z, rt.ball);
            const c = Math.cos(def.rot), sn = Math.sin(def.rot);
            rt.vel.set(vx * c + vz * sn, (bm.position.y - S.prevBall.y) / dt, -vx * sn + vz * c);
        }

        // --- Arena ---
        while (S.fxIdx < P.fx.length && P.fx[S.fxIdx].t <= t) {
            const f = P.fx[S.fxIdx++];
            particles.spawn(f.x, f.z, f.s);
        }
        particles.update(dt);

        // --- Jugadores: posiciones ---
        const pl = S.players;
        for (let i = 0; i < 4; i++) {
            const p = pl[i];
            evalWaypoints(P.wps[i], t, tmpP);
            const nvx = (tmpP.x - p.x) / dt;
            const nvz = (tmpP.z - p.z) / dt;
            const jump = Math.hypot(nvx, nvz) > 12; // cambio de punto
            p.vx = jump ? 0 : nvx;
            p.vz = jump ? 0 : nvz;
            p.x = tmpP.x;
            p.z = tmpP.z;
            const sp = Math.hypot(p.vx, p.vz);
            p.speed += (sp - p.speed) * Math.min(1, dt * 10);
        }

        // --- Jugadores: poses ---
        for (let i = 0; i < 4; i++) {
            const p = pl[i];
            const rig = rigs[i];
            if (!rig.root) continue;
            const team = i >> 1;
            const forwardYaw = team === 0 ? 0 : Math.PI;

            // Postura base (espera ↔ alerta) + carrera
            const alertT = t > 2.6 && t < P.landT + 0.3 ? 1 : 0;
            p.alert += (alertT - p.alert) * Math.min(1, dt * 3);
            blendPose(POSES.IDLE, POSES.READY, p.alert, p.base);
            const w = Math.min(1, p.speed / 2.4);
            p.ph += p.speed * dt * 4.4;
            const s1 = Math.sin(p.ph);
            const base = p.run;
            Object.assign(base, p.base);
            if (w > 0.01) {
                base.hipL += s1 * 0.75 * w;
                base.hipR -= s1 * 0.75 * w;
                base.knL += Math.max(0, Math.sin(p.ph + 1.2)) * 1.1 * w;
                base.knR += Math.max(0, Math.sin(p.ph + 1.2 + Math.PI)) * 1.1 * w;
                base.shLx += -s1 * 0.7 * w;
                base.shRx += s1 * 0.7 * w;
                base.elL -= 0.9 * w;
                base.elR -= 0.9 * w;
                base.sp += 0.12 * w;
            }

            // Acción activa
            let act = null;
            let rel = 0;
            const acts = P.acts[i];
            for (let a = 0; a < acts.length; a++) {
                const d = ACTIONS[acts[a].type];
                const r = t - acts[a].tc;
                if (r >= d.kf[0][0] && r <= d.kf[d.kf.length - 1][0]) {
                    act = d;
                    rel = r;
                }
            }
            let final = base;
            let lift = 0;
            if (act) {
                const kf = act.kf;
                let j = 0;
                while (j < kf.length - 2 && rel >= kf[j + 1][0]) j++;
                const A = kf[j][1] === "BASE" ? base : POSES[kf[j][1]];
                const B = kf[j + 1][1] === "BASE" ? base : POSES[kf[j + 1][1]];
                const u = ss(rel, kf[j][0], kf[j + 1][0]);
                final = blendPose(A, B, u, p.out);
                if (act.jump) {
                    const [j0, j1, h] = act.jump;
                    if (rel > j0 && rel < j1) {
                        const v = (rel - j0) / (j1 - j0);
                        lift = h * 4 * v * (1 - v);
                    }
                }
            } else if (w > 0.01) {
                lift = Math.abs(Math.cos(p.ph)) * 0.05 * w;
            }

            applyPose(rig, final, hipHeight(final));
            rig.root.position.set(p.x, lift, p.z);

            // Orientación
            let yaw;
            const bx = bm.position.x - p.x;
            const bz = bm.position.z - p.z;
            if (act && act.face === "net") yaw = forwardYaw;
            else if (act && act.face === "partner") {
                const q = pl[partner(i)];
                yaw = Math.atan2(q.x - p.x, q.z - p.z);
            } else if (!act && p.speed > 2.6) yaw = Math.atan2(p.vx, p.vz);
            else if (Math.hypot(bx, bz) > 0.3) yaw = Math.atan2(bx, bz);
            else yaw = forwardYaw;
            p.yaw = dampAngle(p.yaw, yaw, Math.min(1, dt * 7));
            rig.root.rotation.y = p.yaw;

            // La cabeza sigue al balón
            if (rig.neck) {
                const headY = lift + hipHeight(final) + 0.75;
                const pitchToBall = Math.atan2(bm.position.y - headY, Math.max(0.5, Math.hypot(bx, bz)));
                rig.neck.rotation.x = THREE.MathUtils.clamp(-final.sp * 0.7 - pitchToBall * 0.6, -1.1, 0.45) * (1 - Math.min(1, final.pitch));
            }
        }
    });

    return (
        <group position={[def.x, SAND_Y, def.z]} rotation={[0, def.rot, 0]}>
            <CourtLines />
            <Net />
            <mesh ref={ball} castShadow>
                <sphereGeometry args={[BALL_R, 32, 20]} />
                <meshStandardMaterial map={ballTexture()} roughness={0.45} />
            </mesh>
            {looks.map((look, i) => (
                <Player key={i} look={look} rig={rigs[i]} name={users[i]} />
            ))}
            <points geometry={particles.geo} material={particles.material} frustumCulled={false} />
        </group>
    );
}

export default function Courts() {
    return COURTS.map((_, i) => <Court key={i} index={i} />);
}

