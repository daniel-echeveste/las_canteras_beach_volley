import React, { useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { env } from "./env";

/*
 * Lluvia: trazos que caen en una caja alrededor de la cámara.
 * Solo se ve (y solo se calcula) cuando el clima tiene lluvia.
 */
const N = 2400;
const BOX = { x: 70, y: 36, z: 70 };

export default function Rain() {
    const { camera } = useThree();
    const { lines, pos, drops } = useMemo(() => {
        const pos = new Float32Array(N * 6);
        const drops = new Float32Array(N * 4); // x, y, z, velocidad
        for (let i = 0; i < N; i++) {
            drops[i * 4] = (Math.random() - 0.5) * BOX.x;
            drops[i * 4 + 1] = Math.random() * BOX.y;
            drops[i * 4 + 2] = (Math.random() - 0.5) * BOX.z;
            drops[i * 4 + 3] = 8 + Math.random() * 4;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
        const m = new THREE.LineBasicMaterial({ color: "#d6dee6", transparent: true, opacity: 0, depthWrite: false });
        const lines = new THREE.LineSegments(g, m);
        lines.frustumCulled = false;
        return { lines, pos, drops };
    }, []);

    useFrame((_, rawDt) => {
        const rain = env.wx.rain;
        lines.visible = rain > 0.02;
        if (!lines.visible) return;
        const dt = Math.min(rawDt, 0.1);
        lines.material.opacity = 0.1 + 0.2 * rain;
        const count = Math.floor(N * Math.min(1, 0.15 + rain));
        lines.geometry.setDrawRange(0, count * 2);
        const slant = 0.15 + env.wx.wind * 0.6; // inclinación con el viento (sopla del NE)
        const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
        for (let i = 0; i < count; i++) {
            const j = i * 4;
            const v = drops[j + 3];
            drops[j + 1] -= v * dt;
            drops[j] -= v * slant * 0.5 * dt;
            if (drops[j + 1] < 0) {
                drops[j + 1] += BOX.y;
                drops[j] = (Math.random() - 0.5) * BOX.x;
                drops[j + 2] = (Math.random() - 0.5) * BOX.z;
            }
            // posición relativa a la cámara, con la caja "envuelta"
            const x = cx + (((drops[j] % BOX.x) + BOX.x * 1.5) % BOX.x) - BOX.x / 2;
            const y = Math.max(0, cy - BOX.y * 0.4) + drops[j + 1];
            const z = cz + drops[j + 2];
            const k = i * 6;
            const len = 0.35 + v * 0.03;
            pos[k] = x;
            pos[k + 1] = y;
            pos[k + 2] = z;
            pos[k + 3] = x + slant * 0.5 * len;
            pos[k + 4] = y + len;
            pos[k + 5] = z;
        }
        lines.geometry.attributes.position.needsUpdate = true;
    });

    return <primitive object={lines} />;
}
