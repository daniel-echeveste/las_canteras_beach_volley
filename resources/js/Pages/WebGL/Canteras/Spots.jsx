import React, { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import Player, { POSES, applyPose, hipHeight, newPose, blendPose } from "./Player";
import { env, shoreZ } from "./env";
import { PASEO_Y } from "./City";
import { CAFE_X, CAFE_YAW, TOWER_POS, blogStore } from "./places";

/*
 * Lugares nuevos de la escena:
 *  - El café del blog: quiosco con toldo en el paseo y una pizarra con los
 *    últimos posts (datos reales de blogStore).
 *  - La torre de grabación de la herramienta de recorte, al fondo de las pistas.
 */

const FONT = "Figtree, system-ui, sans-serif";

function canvasTexture(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
}

/** Ajusta un texto a varias líneas de ancho máximo. */
function wrap(g, text, maxW, maxLines) {
    const words = text.split(/\s+/);
    const lines = [];
    let line = "";
    for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (g.measureText(test).width > maxW && line) {
            lines.push(line);
            line = w;
            if (lines.length === maxLines) break;
        } else line = test;
    }
    if (lines.length < maxLines && line) lines.push(line);
    if (lines.length === maxLines && words.join(" ") !== lines.join(" ")) {
        let last = lines[maxLines - 1];
        while (g.measureText(`${last}…`).width > maxW && last.length) last = last.slice(0, -1);
        lines[maxLines - 1] = `${last.trimEnd()}…`;
    }
    return lines;
}

const TYPE_LABEL = { noticia: "NOTICIA", evento: "EVENTO", torneo: "TORNEO" };
const TYPE_COLOR = { noticia: "#8fe3f5", evento: "#d3b8ff", torneo: "#FFD369" };

function chalkboardTexture(posts) {
    return canvasTexture(512, 700, (g, w, h) => {
        g.fillStyle = "#23302b";
        g.fillRect(0, 0, w, h);
        // marcas de tiza borrada
        for (let i = 0; i < 40; i++) {
            g.fillStyle = `rgba(255,255,255,${0.015 + Math.random() * 0.03})`;
            g.fillRect(Math.random() * w, Math.random() * h, 60 + Math.random() * 160, 6 + Math.random() * 20);
        }
        g.textAlign = "center";
        g.fillStyle = "#f4efe2";
        g.font = `900 64px ${FONT}`;
        g.fillText("LA CARTA", w / 2, 86);
        g.fillStyle = "#FFD369";
        g.font = `700 26px ${FONT}`;
        g.fillText("del blog de Las Canteras", w / 2, 124);
        g.strokeStyle = "rgba(244,239,226,0.5)";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(70, 150);
        g.lineTo(w - 70, 150);
        g.stroke();

        g.textAlign = "left";
        if (!posts || posts.length === 0) {
            g.textAlign = "center";
            g.fillStyle = "#f4efe2";
            g.font = `700 34px ${FONT}`;
            g.fillText(posts ? "Muy pronto:" : "Cargando…", w / 2, 300);
            if (posts) {
                g.font = `600 28px ${FONT}`;
                g.fillStyle = "rgba(244,239,226,0.75)";
                ["noticias", "eventos", "torneos"].forEach((s, i) => g.fillText(`· ${s} ·`, w / 2, 360 + i * 44));
            }
            return;
        }
        let y = 200;
        for (const p of posts.slice(0, 4)) {
            g.fillStyle = TYPE_COLOR[p.post_type] ?? "#8fe3f5";
            g.font = `800 18px ${FONT}`;
            g.fillText(TYPE_LABEL[p.post_type] ?? "NOTICIA", 48, y);
            g.fillStyle = "#f4efe2";
            g.font = `700 30px ${FONT}`;
            const lines = wrap(g, p.title, w - 96, 2);
            lines.forEach((l, i) => g.fillText(l, 48, y + 36 + i * 34));
            y += 36 + lines.length * 34 + 30;
            if (y > h - 60) break;
        }
    });
}

function signTexture() {
    return canvasTexture(1024, 192, (g, w, h) => {
        g.fillStyle = "#0A2E37";
        g.fillRect(0, 0, w, h);
        g.textAlign = "center";
        g.fillStyle = "#FFD369";
        g.font = `900 104px ${FONT}`;
        g.fillText("CAFÉ LA BARRA", w / 2, 128);
        g.fillStyle = "#1CA9C9";
        g.fillRect(0, h - 14, w, 14);
    });
}

function awningTexture() {
    return canvasTexture(256, 32, (g) => {
        for (let i = 0; i < 8; i++) {
            g.fillStyle = i % 2 ? "#ffffff" : "#1CA9C9";
            g.fillRect(i * 32, 0, 32, 32);
        }
    });
}

// ---------------------------------------------------------------------------
// Café del blog
// ---------------------------------------------------------------------------
export function Cafe() {
    const st = useSyncExternalStore(blogStore.subscribe, blogStore.get);
    const posts = st.status === "ok" ? st.data?.posts ?? [] : st.status === "error" ? [] : null;
    const board = useMemo(() => chalkboardTexture(posts), [posts]);
    useEffect(() => () => board.dispose(), [board]);
    const sign = useMemo(signTexture, []);
    const awning = useMemo(awningTexture, []);
    const glass = useRef();

    useFrame(() => {
        // de noche el interior se enciende
        if (glass.current) glass.current.emissiveIntensity = 0.15 + env.night * 1.4;
    });

    const FRONT = 74.4; // fachada del quiosco (distancia a la orilla)
    return (
        <group position={[CAFE_X, PASEO_Y, shoreZ(CAFE_X)]} rotation={[0, CAFE_YAW, 0]}>
            {/* quiosco */}
            <mesh position={[0, 1.7, FRONT + 1.6]} castShadow receiveShadow>
                <boxGeometry args={[8, 3.4, 3.2]} />
                <meshStandardMaterial color="#f4f1ea" roughness={0.8} />
            </mesh>
            <mesh position={[0, 1.45, FRONT - 0.01]} rotation={[0, Math.PI, 0]}>
                <planeGeometry args={[6.6, 1.9]} />
                <meshStandardMaterial ref={glass} color="#2a3a40" roughness={0.15} metalness={0.3} emissive="#ffc77a" emissiveIntensity={0.15} />
            </mesh>
            {/* barra */}
            <mesh position={[0, 0.55, FRONT - 0.35]} castShadow>
                <boxGeometry args={[6.8, 1.1, 0.7]} />
                <meshStandardMaterial color="#0D5C6E" roughness={0.6} />
            </mesh>
            <mesh position={[0, 1.12, FRONT - 0.42]}>
                <boxGeometry args={[7, 0.05, 0.85]} />
                <meshStandardMaterial color="#e8dcc4" roughness={0.5} />
            </mesh>
            {/* rótulo */}
            <mesh position={[0, 4.4, FRONT - 0.04]} rotation={[0, Math.PI, 0]}>
                <planeGeometry args={[6.4, 1.2]} />
                <meshStandardMaterial map={sign} emissive="#ffffff" emissiveMap={sign} emissiveIntensity={0.35} roughness={0.6} />
            </mesh>
            <mesh position={[0, 4.4, FRONT]}>
                <boxGeometry args={[6.6, 1.3, 0.06]} />
                <meshStandardMaterial color="#0A2E37" />
            </mesh>
            {/* toldo a rayas */}
            <mesh position={[0, 2.8, FRONT - 0.9]} rotation={[-0.45, Math.PI, 0]} castShadow>
                <planeGeometry args={[7.8, 1.9]} />
                <meshStandardMaterial map={awning} side={THREE.DoubleSide} roughness={0.85} />
            </mesh>
            {/* pizarra en caballete, de cara a la playa */}
            <group position={[0, 0, 66.6]}>
                <mesh position={[0, 0.78, -0.2]} rotation={[0.2, Math.PI, 0]} castShadow>
                    <boxGeometry args={[0.92, 1.3, 0.04]} />
                    <meshStandardMaterial color="#6b4a2f" roughness={0.8} />
                </mesh>
                <mesh position={[0, 0.79, -0.235]} rotation={[0.2, Math.PI, 0]}>
                    <planeGeometry args={[0.8, 1.1]} />
                    <meshStandardMaterial map={board} roughness={0.95} emissive="#ffffff" emissiveMap={board} emissiveIntensity={0.12} />
                </mesh>
                <mesh position={[0, 0.78, 0.2]} rotation={[-0.2, 0, 0]} castShadow>
                    <boxGeometry args={[0.92, 1.3, 0.04]} />
                    <meshStandardMaterial color="#6b4a2f" roughness={0.8} />
                </mesh>
            </group>
        </group>
    );
}

// ---------------------------------------------------------------------------
// Cámara de la herramienta: un operador con su cámara en trípode, en la arena
// ---------------------------------------------------------------------------
const OPERATOR = { skin: "#d7a27a", hair: "#2b1d12", cap: "#0A2E37", glasses: false, jersey: "#1CA9C9", shorts: "#0A2E37" };

function Operator() {
    const rig = useMemo(() => ({}), []);
    const pose = useMemo(() => newPose(), []);
    useFrame(() => {
        if (!rig.hips) return;
        // manos en la cámara
        blendPose(POSES.IDLE, POSES.SET, 0.45, pose);
        applyPose(rig, pose, hipHeight(pose));
        rig.root.rotation.y = Math.PI / 2 + Math.sin(env.time * 0.3) * 0.05;
    });
    return (
        <group position={[-0.75, 0, 0.1]}>
            <Player look={OPERATOR} rig={rig} />
        </group>
    );
}

export function CameraTower() {
    const rec = useRef();
    const steel = useMemo(() => new THREE.MeshStandardMaterial({ color: "#b9c0c5", metalness: 0.7, roughness: 0.35 }), []);
    useFrame(() => {
        if (rec.current) rec.current.emissiveIntensity = Math.sin(env.time * 4) > 0 ? 3 : 0.2;
    });

    return (
        <group position={TOWER_POS}>
            {/* trípode y cámara, apuntando a las pistas (+x) */}
            <group position={[0.25, 0, 0.1]}>
                {[0, 2.1, 4.2].map((a) => (
                    <mesh key={a} position={[Math.cos(a) * 0.25, 0.7, Math.sin(a) * 0.25]} rotation={[Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35]} material={steel} castShadow>
                        <cylinderGeometry args={[0.015, 0.015, 1.45, 5]} />
                    </mesh>
                ))}
                <group position={[0, 1.48, 0]} rotation={[0, 0, -0.04]}>
                    <mesh castShadow>
                        <boxGeometry args={[0.5, 0.26, 0.22]} />
                        <meshStandardMaterial color="#1f2328" roughness={0.5} />
                    </mesh>
                    <mesh position={[0.38, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                        <cylinderGeometry args={[0.09, 0.1, 0.32, 16]} />
                        <meshStandardMaterial color="#111316" roughness={0.3} metalness={0.4} />
                    </mesh>
                    <mesh position={[-0.12, 0.17, 0]}>
                        <sphereGeometry args={[0.025, 8, 6]} />
                        <meshStandardMaterial ref={rec} color="#e63946" emissive="#ff2030" emissiveIntensity={2} />
                    </mesh>
                </group>
            </group>
            <Operator />
        </group>
    );
}
