import React, { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect, SMAAEffect } from "postprocessing";
import { courtRuntime, SAND_Y } from "./env";
import { courtToWorld } from "./Match";
import { placeById } from "./places";

const easeInOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const CENTER = new THREE.Vector3(0, SAND_Y + 1.5, 28);
// Plano por defecto: desde el lado del paseo, pistas delante y el mar (La Barra) detrás
const ORBIT_POS = new THREE.Vector3(34, 11, 60);
const ORBIT_TARGET = new THREE.Vector3(0, SAND_Y + 1.2, 27);

/**
 * Cámaras:
 *  intro  → vuelo desde el mar, sobre La Barra, hasta las pistas
 *  orbit  → libre (OrbitControls)
 *  tv     → retransmisión: detrás del fondo de pista, de cara al mar
 *  ball   → persecución del balón
 *  place  → vuelo hasta un lugar (Liga, Ranking...) y plano fijo allí
 *
 * `panel` ("right" | "wide" | "bottom" | null) desplaza el encuadre para dejar sitio al
 * panel HTML sin mover la cámara (setViewOffset).
 */
export function CameraDirector({ mode, court, onIntroDone, place, panel, onPlaceDone }) {
    const { camera, size } = useThree();
    const fly = useRef({ t: 1, dur: 1, from: new THREE.Vector3(), fromLook: new THREE.Vector3(), arc: 0 });
    const shift = useRef({ x: 0, y: 0 });
    const controls = useRef();
    const look = useRef(ORBIT_TARGET.clone());
    const snapped = useRef(false);
    const introT = useRef(0);
    const tmpPos = useMemo(() => new THREE.Vector3(), []);
    const tmpLook = useMemo(() => new THREE.Vector3(), []);
    const chaseDir = useMemo(() => new THREE.Vector3(0, 0, 1), []);

    const path = useMemo(
        () =>
            new THREE.CatmullRomCurve3([
                new THREE.Vector3(-160, 70, -420),
                new THREE.Vector3(-70, 34, -215),
                new THREE.Vector3(10, 20, -70),
                new THREE.Vector3(42, 15, 14),
                new THREE.Vector3(34, 11, 60),
            ]),
        []
    );
    const lookPath = useMemo(
        () =>
            new THREE.CatmullRomCurve3([
                new THREE.Vector3(0, 30, 120),
                new THREE.Vector3(0, 12, 60),
                new THREE.Vector3(0, 3, 34),
                new THREE.Vector3(-2, 1.8, 30),
                ORBIT_TARGET.clone(),
            ]),
        []
    );

    const prevMode = useRef(mode);
    useEffect(() => {
        const fromIntro = prevMode.current === "intro";
        prevMode.current = mode;
        if (mode === "orbit" && controls.current) {
            // Al acabar o saltar la intro, o entrando sin ella (p. ej. ?camara=libre),
            // empezar en el plano de inicio junto a las pistas
            if (fromIntro || camera.position.distanceTo(CENTER) > 300) {
                camera.position.copy(ORBIT_POS);
                look.current.copy(ORBIT_TARGET);
            }
            controls.current.target.copy(look.current);
            controls.current.update();
        }
        if (mode === "intro") introT.current = 0;
    }, [mode]);

    // Al elegir un lugar: vuelo desde donde esté la cámara
    useEffect(() => {
        const p = mode === "place" && placeById(place);
        if (!p) return;
        const f = fly.current;
        f.from.copy(camera.position);
        f.fromLook.copy(look.current);
        const dist = f.from.distanceTo(p.pos);
        f.dur = THREE.MathUtils.clamp(dist / 22, 1.4, 3.4);
        f.arc = Math.min(dist * 0.18, 14);
        // Entrando directamente con ?lugar=: plano directo, sin vuelo desde el mar
        f.t = dist > 300 ? 1 : 0;
        f.done = false;
    }, [mode, place]); // eslint-disable-line react-hooks/exhaustive-deps

    // Encuadre desplazado para el panel
    useFrame((_, rawDt) => {
        const k = 1 - Math.exp(-Math.min(rawDt, 0.1) * 4);
        const tx = panel === "right" ? 0.21 : panel === "wide" ? 0.32 : 0;
        const ty = panel === "bottom" ? 0.2 : 0;
        const sh = shift.current;
        sh.x += (tx - sh.x) * k;
        sh.y += (ty - sh.y) * k;
        if (Math.abs(sh.x) < 1e-3 && Math.abs(sh.y) < 1e-3) {
            if (camera.view?.enabled) camera.clearViewOffset();
        } else {
            camera.setViewOffset(size.width, size.height, sh.x * size.width, sh.y * size.height, size.width, size.height);
        }
    });

    useFrame((_, rawDt) => {
        const dt = Math.min(rawDt, 0.1);
        if (mode === "intro") {
            introT.current = Math.min(1, introT.current + dt / 10);
            const u = easeInOut(introT.current);
            camera.position.copy(path.getPoint(u));
            look.current.copy(lookPath.getPoint(u));
            camera.lookAt(look.current);
            snapped.current = true;
            if (introT.current >= 1) onIntroDone?.();
            return;
        }
        if (mode === "orbit") {
            look.current.copy(controls.current?.target ?? CENTER);
            snapped.current = true;
            return;
        }
        if (mode === "place") {
            const p = placeById(place);
            if (!p) return;
            const f = fly.current;
            f.t = Math.min(1, f.t + dt / f.dur);
            const u = easeInOut(f.t);
            camera.position.lerpVectors(f.from, p.pos, u);
            camera.position.y += Math.sin(Math.PI * u) * f.arc;
            // la mirada llega un poco antes que la cámara
            look.current.lerpVectors(f.fromLook, p.look, easeInOut(Math.min(1, f.t * 1.25)));
            // ya en el sitio: respiración muy suave de cámara en mano
            const tt = performance.now() / 1000;
            camera.position.x += Math.sin(tt * 0.31) * 0.08 * u;
            camera.position.y += Math.sin(tt * 0.23) * 0.05 * u;
            camera.lookAt(look.current);
            snapped.current = true;
            // lugares sin panel (Pistas): al llegar, cámara libre desde ahí
            if (f.t >= 1 && !p.panel && !f.done) {
                f.done = true;
                onPlaceDone?.();
            }
            return;
        }
        const rt = courtRuntime[court];
        if (!rt) return;
        const c = rt.center;
        const b = rt.ball;
        // Si arrancamos directamente en esta cámara, colocarla sin transición
        const k = snapped.current ? 1 : 0;
        snapped.current = true;
        if (mode === "tv") {
            // Retransmisión desde la banda del lado del paseo, de cara al mar
            const L = rt.local;
            courtToWorld(rt.def, -18, 9, 3 + L.z * 0.3, tmpPos);
            courtToWorld(rt.def, 1.5, 1.6 + Math.max(0, L.y - 3) * 0.25, L.z * 0.55, tmpLook);
            camera.position.lerp(tmpPos, k ? 1 - Math.exp(-dt * 2.2) : 1);
            look.current.lerp(tmpLook, k ? 1 - Math.exp(-dt * 3.5) : 1);
        } else if (mode === "ball") {
            const v = rt.vel;
            const hv = Math.hypot(v.x, v.z);
            if (hv > 1.5) chaseDir.lerp(tmpLook.set(v.x / hv, 0, v.z / hv), 1 - Math.exp(-dt * 1.5)).normalize();
            tmpPos.copy(b).addScaledVector(chaseDir, -6.5);
            tmpPos.y = Math.max(c.y + 1.2, b.y * 0.5 + c.y * 0.5 + 2.2);
            camera.position.lerp(tmpPos, k ? 1 - Math.exp(-dt * 2.5) : 1);
            look.current.lerp(b, k ? 1 - Math.exp(-dt * 6) : 1);
        }
        camera.lookAt(look.current);
    });

    return (
        <OrbitControls
            ref={controls}
            makeDefault
            enabled={mode === "orbit"}
            enableDamping
            dampingFactor={0.07}
            minDistance={4}
            maxDistance={520}
            maxPolarAngle={Math.PI / 2 - 0.04}
        />
    );
}

/**
 * Postprocesado con la librería `postprocessing` (compatible con R3F 8;
 * @react-three/postprocessing 3.x exige R3F 9 / React 19).
 * El <Canvas> va con `flat` y el tone mapping se aplica aquí.
 */
export function Effects() {
    const { gl, scene, camera, size } = useThree();
    const composer = useMemo(() => {
        const c = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType });
        c.addPass(new RenderPass(scene, camera));
        c.addPass(
            new EffectPass(
                camera,
                new BloomEffect({ intensity: 0.65, luminanceThreshold: 0.92, luminanceSmoothing: 0.25, mipmapBlur: true, radius: 0.7 }),
                new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }),
                new VignetteEffect({ offset: 0.32, darkness: 0.5 }),
                new SMAAEffect()
            )
        );
        return c;
    }, [gl, scene, camera]);

    useEffect(() => {
        composer.setSize(size.width, size.height);
    }, [composer, size]);

    useEffect(() => () => composer.dispose(), [composer]);

    useFrame((_, dt) => composer.render(dt), 1);

    return null;
}
