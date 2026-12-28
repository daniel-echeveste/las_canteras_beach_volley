import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, ContactShadows } from "@react-three/drei";
import { Link, useForm, usePage } from "@inertiajs/react";
import { PageShell, Icon } from "@/Components/ui";
import Player, { POSES, newPose, blendPose, applyPose, hipHeight } from "@/Pages/WebGL/Canteras/Player";
import { AVATAR_OPTIONS, normalizeAvatar, avatarLook, randomAvatar } from "@/Pages/WebGL/Canteras/avatar";

// Poses que va encadenando la vista previa
const SHOWCASE = [POSES.IDLE, POSES.READY, POSES.IDLE, POSES.SPIKE_COCK, POSES.IDLE, POSES.CELEBRATE];

function Preview({ avatar, name, showName = true }) {
    const rig = useMemo(() => ({}), []);
    const pose = useMemo(() => newPose(), []);
    const look = useMemo(() => avatarLook(avatar), [avatar]);
    useFrame(({ clock }) => {
        if (!rig.hips) return;
        const t = clock.elapsedTime / 2.2;
        const i = Math.floor(t) % SHOWCASE.length;
        const k = Math.min(1, (t % 1) * 2.2);
        const e = k * k * (3 - 2 * k);
        blendPose(SHOWCASE[i], SHOWCASE[(i + 1) % SHOWCASE.length], e, pose);
        applyPose(rig, pose, hipHeight(pose));
    });
    return <Player look={look} rig={rig} name={name && showName ? { name, me: true } : null} />;
}

// Encuadres de la vista previa: cuerpo entero o primer plano de la cabeza
const VIEWS = {
    cuerpo: { target: [0, 1.1, 0], dist: 3.9, y: 1.4 },
    cara: { target: [0, 1.66, 0], dist: 1.35, y: 1.72 },
};

/** Lleva la cámara suavemente al encuadre elegido y luego deja girarla a mano. */
function CameraFocus({ view, controls }) {
    const moving = useRef(0);
    useEffect(() => {
        moving.current = 1.2;
    }, [view]);
    useFrame(({ camera }, dt) => {
        const c = controls.current;
        if (!c || moving.current <= 0) return;
        moving.current -= dt;
        const v = VIEWS[view];
        const k = Math.min(1, dt * 5);
        c.target.lerp({ x: v.target[0], y: v.target[1], z: v.target[2] }, k);
        // misma dirección horizontal, distancia y altura del encuadre
        const dx = camera.position.x - c.target.x;
        const dz = camera.position.z - c.target.z;
        const len = Math.hypot(dx, dz) || 1;
        camera.position.x += (c.target.x + (dx / len) * v.dist - camera.position.x) * k;
        camera.position.z += (c.target.z + (dz / len) * v.dist - camera.position.z) * k;
        camera.position.y += (v.y - camera.position.y) * k;
        c.update();
    });
    return null;
}

function Swatches({ colors, value, onChange, allowNone = false }) {
    return (
        <div className="flex flex-wrap gap-2">
            {colors.map((c) => (
                <button
                    key={c ?? "none"}
                    type="button"
                    onClick={() => onChange(c)}
                    aria-label={c ?? "Ninguna"}
                    aria-pressed={value === c}
                    className={`h-9 w-9 rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,0.15)] ring-2 ring-offset-2 transition ${value === c ? "ring-[#0D5C6E]" : "ring-transparent hover:ring-gray-300"}`}
                    style={{ background: c ?? "repeating-linear-gradient(45deg,#fff,#fff 4px,#e5e7eb 4px,#e5e7eb 8px)" }}
                >
                    {!c && allowNone && <span className="text-[10px] font-bold text-gray-500">No</span>}
                </button>
            ))}
        </div>
    );
}

function Choice({ options, value, onChange }) {
    return (
        <div className="flex flex-wrap gap-2">
            {options.map((o) => (
                <button
                    key={o.id}
                    type="button"
                    onClick={() => onChange(o.id)}
                    aria-pressed={value === o.id}
                    className={`rounded-full px-4 py-2 text-sm font-bold ring-1 transition-colors ${
                        value === o.id ? "bg-[#0D5C6E] text-white ring-[#0D5C6E]" : "bg-white text-gray-700 ring-gray-200 hover:ring-[#1CA9C9]"
                    }`}
                >
                    {o.label}
                </button>
            ))}
        </div>
    );
}

function Field({ label, children }) {
    return (
        <div>
            <div className="mb-2 text-xs font-black uppercase tracking-[0.18em] text-[#0D5C6E]">{label}</div>
            {children}
        </div>
    );
}

/** Bloque de opciones con título (Cuerpo, Cara y pelo, Ropa, Complementos). */
function Group({ icon, title, children }) {
    return (
        <fieldset className="space-y-5 rounded-2xl border border-gray-100 p-4 sm:p-5">
            <legend className="flex items-center gap-2 px-1 text-sm font-extrabold text-gray-900">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#1CA9C9]/10 text-[#1CA9C9]">
                    <Icon name={icon} className="h-4 w-4" />
                </span>
                {title}
            </legend>
            {children}
        </fieldset>
    );
}

export default function Edit({ avatar, avatarPublic, welcome, skipUrl }) {
    const { auth } = usePage().props;
    const firstName = (auth?.user?.name || "").trim().split(/\s+/)[0] || "Jugador";
    const { data, setData, patch, processing, recentlySuccessful, errors } = useForm({
        avatar: normalizeAvatar(avatar),
        avatarPublic: avatarPublic ?? true,
    });
    const a = data.avatar;
    const set = (k) => (v) => setData("avatar", { ...a, [k]: v });
    const [saved, setSaved] = useState(false);
    const [view, setView] = useState("cuerpo");
    const controls = useRef();

    const submit = (e) => {
        e.preventDefault();
        patch(route("avatar.update"), { preserveScroll: true, onSuccess: () => setSaved(true) });
    };

    return (
        <PageShell title="Tu personaje - Las Canteras Beach Volley">
            <section className="relative bg-gradient-to-br from-[#1CA9C9] via-[#127F98] to-[#0B3F4C] pt-28 pb-10">
                <div className="mx-auto max-w-6xl px-4 sm:px-6 text-white">
                    <span className="text-xs font-black uppercase tracking-[0.3em] text-[#FFD369]">{welcome ? "¡Bienvenido!" : "Playa 3D"}</span>
                    <h1 className="mt-2 text-3xl sm:text-5xl font-black">Crea tu personaje</h1>
                    <p className="mt-3 max-w-2xl text-sm sm:text-base text-white/85">
                        Aparecerá en Las Canteras 3D: unas veces jugando en las pistas y otras sentado mirando los partidos, con tu nombre encima.
                        {welcome && " Es opcional: puedes hacerlo ahora o más tarde desde tu perfil."}
                    </p>
                </div>
            </section>

            <form onSubmit={submit} className="mx-auto -mt-6 grid max-w-6xl gap-6 px-4 pb-16 sm:px-6 lg:grid-cols-[1fr_1.1fr]">
                {/* Vista previa */}
                <div className="relative h-[26rem] lg:h-[36rem] overflow-hidden rounded-3xl bg-gradient-to-b from-[#bfe6f2] to-[#f3e2bd] shadow-xl lg:sticky lg:top-24">
                    <Canvas shadows camera={{ position: [0, 1.4, 3.9], fov: 35 }} dpr={[1, 2]}>
                        <ambientLight intensity={0.7} />
                        <directionalLight position={[3, 5, 4]} intensity={1.6} castShadow />
                        <Suspense fallback={null}>
                            <Preview avatar={a} name={(a.displayName || "").trim() || firstName} showName={view !== "cara"} />
                            <ContactShadows position={[0, 0, 0]} opacity={0.45} scale={4} blur={2.4} far={2} />
                        </Suspense>
                        <OrbitControls ref={controls} target={[0, 1.1, 0]} enablePan={false} minDistance={0.9} maxDistance={5} minPolarAngle={0.6} maxPolarAngle={1.75} autoRotate={view !== "cara"} autoRotateSpeed={1.2} />
                        <CameraFocus view={view} controls={controls} />
                    </Canvas>
                    <button
                        type="button"
                        onClick={() => setData("avatar", { ...randomAvatar(), displayName: a.displayName })}
                        title="Personaje al azar (mantiene tu nombre)"
                        className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full bg-white/85 px-4 py-2 text-sm font-bold text-[#0D5C6E] shadow hover:bg-white"
                    >
                        <Icon name="sparkles" className="h-4 w-4" /> Aleatorio
                    </button>
                    <div className="absolute right-4 top-4 inline-flex rounded-full bg-white/85 p-1 shadow" role="tablist" aria-label="Encuadre">
                        {[["cuerpo", "Cuerpo"], ["cara", "Cara"]].map(([id, label]) => (
                            <button
                                key={id}
                                type="button"
                                role="tab"
                                aria-selected={view === id}
                                onClick={() => setView(id)}
                                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${view === id ? "bg-[#0D5C6E] text-white" : "text-[#0D5C6E] hover:bg-white"}`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                    <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/25 px-3 py-1 text-[11px] font-semibold text-white">Arrastra para girarlo</span>
                </div>

                {/* Opciones */}
                <div className="space-y-6 rounded-3xl bg-white p-5 sm:p-7 shadow-xl">
                    <Field label="Nombre en la playa">
                        <input
                            type="text"
                            maxLength={16}
                            value={a.displayName ?? ""}
                            onChange={(e) => set("displayName")(e.target.value)}
                            placeholder={firstName}
                            className="w-full max-w-xs rounded-xl border-gray-200 font-semibold focus:border-[#1CA9C9] focus:ring-[#1CA9C9]"
                        />
                        <p className="mt-1.5 text-xs text-gray-500">
                            Es el nombre que se verá encima de tu personaje. Si lo dejas vacío, se usa tu nombre de pila. Máximo 16 caracteres.
                        </p>
                        {errors["avatar.displayName"] && (
                            <p className="mt-1 text-xs font-semibold text-red-600">{errors["avatar.displayName"]}</p>
                        )}
                    </Field>
                    <Group icon="users" title="Cuerpo">
                        <Field label="Tipo">
                            <Choice
                                options={AVATAR_OPTIONS.body}
                                value={a.body}
                                onChange={(body) => setData("avatar", { ...a, body, ...(body === "f" ? { facialHair: "no" } : {}) })}
                            />
                        </Field>
                        <div className="grid gap-5 sm:grid-cols-2">
                            <Field label="Complexión">
                                <Choice options={AVATAR_OPTIONS.build} value={a.build} onChange={set("build")} />
                            </Field>
                            <Field label="Altura">
                                <Choice options={AVATAR_OPTIONS.height} value={a.height} onChange={set("height")} />
                            </Field>
                        </div>
                        <Field label="Tono de piel">
                            <Swatches colors={AVATAR_OPTIONS.skin} value={a.skin} onChange={set("skin")} />
                        </Field>
                    </Group>

                    <Group icon="sparkles" title="Pelo y cara">
                        <Field label="Peinado">
                            <Choice
                                options={AVATAR_OPTIONS.hairStyle}
                                value={a.hairStyle}
                                onChange={(v) => {
                                    set("hairStyle")(v);
                                    setView("cara");
                                }}
                            />
                        </Field>
                        <Field label="Color de pelo">
                            <Swatches colors={AVATAR_OPTIONS.hairColor} value={a.hairColor} onChange={set("hairColor")} />
                        </Field>
                        <Field label="Barba y bigote">
                            <Choice
                                options={AVATAR_OPTIONS.facialHair}
                                value={a.facialHair}
                                onChange={(v) => {
                                    set("facialHair")(v);
                                    setView("cara");
                                }}
                            />
                        </Field>
                    </Group>

                    <Group icon="bag" title="Ropa">
                        <Field label="Arriba">
                            <Choice options={AVATAR_OPTIONS.top} value={a.top} onChange={set("top")} />
                            <div className="mt-3">
                                <Swatches colors={AVATAR_OPTIONS.clothes} value={a.topColor} onChange={set("topColor")} />
                            </div>
                        </Field>
                        <Field label="Abajo">
                            <Choice options={AVATAR_OPTIONS.bottom} value={a.bottom} onChange={set("bottom")} />
                            <div className="mt-3">
                                <Swatches colors={AVATAR_OPTIONS.clothes} value={a.bottomColor} onChange={set("bottomColor")} />
                            </div>
                        </Field>
                        <p className="text-xs text-gray-500">Cuando juegas en una pista, la ropa toma los colores de tu equipo.</p>
                    </Group>

                    <Group icon="sun" title="Complementos">
                        <Field label="En la cabeza">
                            <Choice options={AVATAR_OPTIONS.capStyle} value={a.capStyle} onChange={set("capStyle")} />
                            <div className="mt-3">
                                <Swatches colors={AVATAR_OPTIONS.cap} value={a.cap} onChange={set("cap")} allowNone />
                            </div>
                        </Field>
                        <div className="grid gap-5 sm:grid-cols-2">
                            <Field label="Gafas de sol">
                                <Choice options={[{ id: false, label: "No" }, { id: true, label: "Sí" }]} value={a.glasses} onChange={set("glasses")} />
                            </Field>
                            <Field label="Dorsal (opcional)">
                                <input
                                    type="number"
                                    min="0"
                                    max="99"
                                    value={a.number ?? ""}
                                    onChange={(e) => set("number")(e.target.value === "" ? null : Math.max(0, Math.min(99, parseInt(e.target.value, 10) || 0)))}
                                    className="w-28 rounded-xl border-gray-200 focus:border-[#1CA9C9] focus:ring-[#1CA9C9]"
                                    placeholder="—"
                                />
                            </Field>
                        </div>
                    </Group>

                    <label className="flex items-start gap-3 rounded-2xl bg-[#FFF8E8] p-4">
                        <input
                            type="checkbox"
                            checked={data.avatarPublic}
                            onChange={(e) => setData("avatarPublic", e.target.checked)}
                            className="mt-0.5 rounded text-[#0D5C6E] focus:ring-[#1CA9C9]"
                        />
                        <span className="text-sm text-gray-700">
                            <span className="font-bold text-gray-900">Aparecer en la playa 3D.</span> Otros visitantes verán tu personaje con tu nombre de pila encima. Tú siempre te verás.
                        </span>
                    </label>

                    <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-5">
                        <button
                            type="submit"
                            disabled={processing}
                            className="rounded-full bg-[#0D5C6E] px-6 py-3 text-sm font-bold text-white shadow hover:bg-[#0A2E37] disabled:opacity-60"
                        >
                            Guardar personaje
                        </button>
                        {(saved || recentlySuccessful) && (
                            <Link href="/webgl/exp6" className="inline-flex items-center gap-1.5 rounded-full bg-[#FFD369] px-5 py-3 text-sm font-bold text-[#0A2E37] shadow hover:brightness-95">
                                Verlo en la playa 3D <Icon name="arrowRight" className="h-4 w-4" />
                            </Link>
                        )}
                        {welcome && (
                            <Link href={skipUrl} className="ml-auto text-sm font-semibold text-gray-500 hover:text-gray-800">
                                {saved ? "Continuar" : "Ahora no"}
                            </Link>
                        )}
                        {recentlySuccessful && <span className="text-sm font-semibold text-emerald-600">Guardado ✓</span>}
                    </div>
                </div>
            </form>
        </PageShell>
    );
}
