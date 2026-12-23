import React, { useMemo, useRef, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/** Etiqueta con el nombre sobre un personaje; se ve igual de grande de cerca y de lejos, y se oculta muy lejos. */
function tagTexture(name, me) {
    const c = document.createElement("canvas");
    const g = c.getContext("2d");
    const font = "800 44px Figtree, system-ui, sans-serif";
    g.font = font;
    const w = Math.ceil(g.measureText(name).width) + 56;
    c.width = w;
    c.height = 76;
    g.font = font;
    g.fillStyle = me ? "rgba(255,211,105,0.96)" : "rgba(10,46,55,0.78)";
    const r = 30;
    g.beginPath();
    g.roundRect(4, 6, w - 8, 64, r);
    g.fill();
    g.fillStyle = me ? "#0A2E37" : "#ffffff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(name, w / 2, 40);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return { t, aspect: w / 76 };
}

const _w = new THREE.Vector3();
export default function NameTag({ name, me = false, position = [0, 0, 0], far = 70 }) {
    const ref = useRef();
    const { t, aspect } = useMemo(() => tagTexture(name, me), [name, me]);
    useEffect(() => () => t.dispose(), [t]);
    useFrame(({ camera }) => {
        const s = ref.current;
        if (!s) return;
        s.getWorldPosition(_w);
        const d = _w.distanceTo(camera.position);
        s.visible = me || d < far;
        // tamaño casi constante en pantalla, sin heredar la escala del padre
        const h = THREE.MathUtils.clamp(d * 0.022, 0.18, 2.2);
        const ps = s.parent ? s.parent.getWorldScale(_w).x : 1;
        s.scale.set((h * aspect) / ps, h / ps, 1);
    });
    return (
        <sprite ref={ref} position={position} renderOrder={20}>
            <spriteMaterial map={t} transparent depthWrite={false} depthTest={false} toneMapped={false} />
        </sprite>
    );
}
