import React, { useEffect, useMemo, useSyncExternalStore } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import Player, { POSES, blendPose, newPose, hipHeight, applyPose } from "./Player";
import { env } from "./env";
import { PODIUM_POS, rankingStore, playerName } from "./places";

/*
 * Podio del ranking en la arena, entre las pistas y el paseo. Los nombres de
 * los tres primeros salen de los datos reales (rankingStore) en cuanto se cargan.
 */

// Visto desde el lado del mar (mirando hacia +z) la izquierda de la imagen es +x:
// el 2º a la izquierda y el 3º a la derecha, como en un podio de verdad
const STEPS = [
    { rank: 2, x: 1.55, h: 0.75 },
    { rank: 1, x: 0, h: 1.05 },
    { rank: 3, x: -1.55, h: 0.5 },
];
const W = 1.5;
const D = 1.3;

// Figuras del podio: chicos en el ranking masculino, chicas en el femenino
const LOOKS = {
    m: [
        { skin: "#e0ac69", hair: "#2b1d12", hairStyle: "tupe", facialHair: "barba_corta", cap: null, glasses: true, jersey: "#FFD369", shorts: "#0A2E37", build: "fuerte", height: "alta" },
        { skin: "#c68642", hair: "#111111", hairStyle: "rapado", cap: "#ffffff", capStyle: "visera", glasses: false, jersey: "#e9eef2", shorts: "#1CA9C9", topStyle: "tirantes" },
        { skin: "#f1c27d", hair: "#c9a26b", hairStyle: "corto", facialHair: "perilla", cap: null, glasses: false, jersey: "#d08a4a", shorts: "#0A2E37", topStyle: "camiseta" },
    ],
    f: [
        { female: true, skin: "#d7a27a", hair: "#2b1d12", hairStyle: "coleta_alta", cap: null, glasses: true, topStyle: "sin", jersey: "#FFD369", shorts: "#FFD369", bottomStyle: "slip", height: "alta" },
        { female: true, skin: "#f3d3b5", hair: "#c9a26b", hairStyle: "trenzas", cap: "#ffffff", capStyle: "visera", glasses: false, topStyle: "crop", jersey: "#e9eef2", shorts: "#1CA9C9", bottomStyle: "slip" },
        { female: true, skin: "#8d5524", hair: "#111111", hairStyle: "mono", cap: "#1CA9C9", capStyle: "cinta", glasses: false, topStyle: "sin", jersey: "#d08a4a", shorts: "#d08a4a", bottomStyle: "slip" },
    ],
};
const MEDALS = { 1: "#FFD369", 2: "#d9e2e8", 3: "#d08a4a" };

function plaqueTexture(rank, name, pts) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#0A2E37";
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = MEDALS[rank];
    g.fillRect(0, 0, 512, 14);
    g.textAlign = "center";
    g.font = "900 110px Figtree, system-ui, sans-serif";
    g.fillText(String(rank), 256, 128);
    g.fillStyle = "#ffffff";
    let size = 44;
    g.font = `800 ${size}px Figtree, system-ui, sans-serif`;
    while (g.measureText(name).width > 470 && size > 22) {
        size -= 2;
        g.font = `800 ${size}px Figtree, system-ui, sans-serif`;
    }
    g.fillText(name, 256, 188);
    g.fillStyle = "#1CA9C9";
    g.font = "700 30px Figtree, system-ui, sans-serif";
    g.fillText(pts ? `${pts} pts` : "", 256, 232);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
}

function bannerTexture(title) {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 256;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 1024, 0);
    grad.addColorStop(0, "#0A2E37");
    grad.addColorStop(1, "#0D5C6E");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 256);
    g.fillStyle = "#FFD369";
    g.fillRect(0, 236, 1024, 20);
    g.textAlign = "center";
    g.fillStyle = "#1CA9C9";
    g.font = "800 34px Figtree, system-ui, sans-serif";
    g.fillText("RANKING NACIONAL · VÓLEY PLAYA", 512, 76);
    g.fillStyle = "#ffffff";
    g.font = "900 92px Figtree, system-ui, sans-serif";
    g.fillText(title, 512, 182);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
}

function Figure({ look, rank, top }) {
    const rig = useMemo(() => ({}), []);
    const pose = useMemo(() => newPose(), []);
    useFrame(() => {
        if (!rig.hips) return;
        const t = env.time;
        if (rank === 1) {
            // brazos arriba, con un pequeño balanceo
            blendPose(POSES.IDLE, POSES.CELEBRATE, 0.82 + Math.sin(t * 2.2) * 0.18, pose);
        } else {
            blendPose(POSES.IDLE, POSES.IDLE, 0, pose);
            pose.shLx = pose.shRx = -0.15 + Math.sin(t * 1.3 + rank) * 0.04;
            if (rank === 2) pose.shRx = -2.2 + Math.sin(t * 1.7) * 0.15; // saludando
        }
        applyPose(rig, pose, hipHeight(pose));
        rig.root.position.y = top;
        rig.root.rotation.y = Math.PI + Math.sin(t * 0.4 + rank) * 0.12; // de cara al mar
    });
    return <Player look={look} rig={rig} />;
}

export default function Podium() {
    const st = useSyncExternalStore(rankingStore.subscribe, rankingStore.get);
    const list = st.data ? (st.gender === "f" ? st.data.rankingFemenino : st.data.rankingMasculino) : null;

    const plaques = useMemo(
        () =>
            STEPS.map((s) => {
                const p = list?.[s.rank - 1];
                return plaqueTexture(s.rank, p ? playerName(p.player).short : "· · ·", p?.points);
            }),
        [list]
    );
    const banner = useMemo(() => bannerTexture(st.gender === "f" ? "FEMENINO" : "MASCULINO"), [st.gender]);
    useEffect(() => () => plaques.forEach((t) => t.dispose()), [plaques]);
    useEffect(() => () => banner.dispose(), [banner]);

    return (
        <group position={PODIUM_POS}>
            {STEPS.map((s, i) => (
                <group key={s.rank} position={[s.x, 0, 0]}>
                    <mesh position={[0, s.h / 2, 0]} castShadow receiveShadow>
                        <boxGeometry args={[W, s.h, D]} />
                        <meshStandardMaterial color="#f4f1ea" roughness={0.7} />
                    </mesh>
                    <mesh position={[0, s.h + 0.012, 0]} receiveShadow>
                        <boxGeometry args={[W + 0.02, 0.025, D + 0.02]} />
                        <meshStandardMaterial color={MEDALS[s.rank]} roughness={0.5} metalness={0.2} />
                    </mesh>
                    {/* placa con el nombre, en la cara que mira al mar */}
                    <mesh position={[0, Math.min(s.h * 0.5, 0.42), -D / 2 - 0.005]} rotation={[0, Math.PI, 0]}>
                        <planeGeometry args={[1.3, Math.min(s.h * 0.9, 0.65)]} />
                        <meshStandardMaterial map={plaques[i]} roughness={0.6} emissive="#ffffff" emissiveMap={plaques[i]} emissiveIntensity={0.18} />
                    </mesh>
                    <Figure key={st.gender} look={LOOKS[st.gender === "f" ? "f" : "m"][s.rank - 1]} rank={s.rank} top={s.h + 0.025} />
                </group>
            ))}
            {/* pancarta detrás */}
            <group position={[0, 0, 1.9]}>
                {[-2.6, 2.6].map((x) => (
                    <mesh key={x} position={[x, 1.6, 0]} castShadow>
                        <cylinderGeometry args={[0.05, 0.05, 3.2, 8]} />
                        <meshStandardMaterial color="#c9cdd1" metalness={0.6} roughness={0.35} />
                    </mesh>
                ))}
                <mesh position={[0, 2.55, -0.01]} rotation={[0, Math.PI, 0]} castShadow>
                    <planeGeometry args={[5.2, 1.3]} />
                    <meshStandardMaterial map={banner} roughness={0.8} emissive="#ffffff" emissiveMap={banner} emissiveIntensity={0.15} />
                </mesh>
                {/* trasera lisa (vista desde el paseo) */}
                <mesh position={[0, 2.55, 0.01]}>
                    <planeGeometry args={[5.2, 1.3]} />
                    <meshStandardMaterial color="#0A2E37" roughness={0.8} />
                </mesh>
            </group>
        </group>
    );
}
