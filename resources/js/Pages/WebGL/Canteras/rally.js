/**
 * Planificador de jugadas de vóley playa (2 contra 2).
 *
 * Cada punto se planifica entero al empezar: trayectorias balísticas del
 * balón entre contactos (gravedad real), recorridos de los jugadores para
 * llegar a tiempo y las acciones (saque, recepción, colocación, remate,
 * bloqueo, defensa, plancha, celebración).
 *
 * Coordenadas locales de la pista: red en z = 0, equipo 0 en z < 0
 * (mirando a +z), equipo 1 en z > 0 (mirando a -z). Pista de 8 × 16 m.
 */

export const G = 9.81;
export const BALL_R = 0.12;

export const side = (team) => (team === 0 ? -1 : 1);
export const partner = (i) => i ^ 1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (u) => u * u * (3 - 2 * u);

/** Posición interpolada de una lista de waypoints {t,x,z}. */
export function evalWaypoints(list, t, out) {
    if (t <= list[0].t) {
        out.x = list[0].x;
        out.z = list[0].z;
        return out;
    }
    for (let i = 1; i < list.length; i++) {
        const b = list[i];
        if (t < b.t) {
            const a = list[i - 1];
            const u = smooth((t - a.t) / (b.t - a.t));
            out.x = a.x + (b.x - a.x) * u;
            out.z = a.z + (b.z - a.z) * u;
            return out;
        }
    }
    const l = list[list.length - 1];
    out.x = l.x;
    out.z = l.z;
    return out;
}

/** Posición del balón en t según los segmentos. Devuelve el índice usado. */
export function evalBall(segs, t, out, hint = 0) {
    let i = Math.min(hint, segs.length - 1);
    while (i > 0 && t < segs[i].t0) i--;
    while (i < segs.length - 1 && t >= segs[i].t1) i++;
    const s = segs[i];
    const dt = Math.max(0, Math.min(t, s.t1) - s.t0);
    if (s.kind === "fly") {
        out[0] = s.p0[0] + s.vx * dt;
        out[1] = s.p0[1] + s.vy0 * dt - 0.5 * G * dt * dt;
        out[2] = s.p0[2] + s.vz * dt;
    } else {
        const u = s.kind === "roll" ? 1 - Math.pow(1 - Math.min(1, dt / (s.t1 - s.t0)), 2) : 0;
        out[0] = s.p0[0] + (s.p1[0] - s.p0[0]) * u;
        out[1] = s.p0[1];
        out[2] = s.p0[2] + (s.p1[2] - s.p0[2]) * u;
    }
    return i;
}

class Plan {
    constructor() {
        this.segs = [];
        this.wps = [[], [], [], []];
        this.acts = [[], [], [], []];
        this.fx = [];
        this._p = { x: 0, z: 0 };
    }
    last(i) {
        const l = this.wps[i];
        return l[l.length - 1];
    }
    wp(i, t, x, z) {
        const l = this.wps[i];
        if (l.length && t <= l[l.length - 1].t) t = l[l.length - 1].t + 0.05;
        l.push({ t, x: clamp(x, -6, 6), z: clamp(z, -11, 11) });
    }
    /** Mantener la posición actual hasta t. */
    hold(i, t) {
        const l = this.last(i);
        if (t > l.t) this.wp(i, t, l.x, l.z);
    }
    posAt(i, t) {
        const p = evalWaypoints(this.wps[i], t, this._p);
        return { x: p.x, z: p.z };
    }
    /** Corta el recorrido en t (para encadenar la celebración). */
    cut(i, t) {
        const p = this.posAt(i, t);
        this.wps[i] = this.wps[i].filter((w) => w.t < t);
        this.wps[i].push({ t, x: p.x, z: p.z });
    }
    act(i, type, tc) {
        this.acts[i].push({ type, tc });
    }
    fly(t0, t1, p0, p1, spin = 6) {
        const T = t1 - t0;
        this.segs.push({
            kind: "fly", t0, t1, p0, p1, spin,
            vx: (p1[0] - p0[0]) / T,
            vz: (p1[2] - p0[2]) / T,
            vy0: (p1[1] - p0[1] + 0.5 * G * T * T) / T,
        });
    }
    still(t0, t1, p) {
        this.segs.push({ kind: "still", t0, t1, p0: p, p1: p, spin: 0 });
    }
    roll(t0, t1, p0, p1) {
        this.segs.push({ kind: "roll", t0, t1, p0, p1, spin: 3 });
    }
}

/**
 * @param state  { serving, serverIdx:[a,b] }
 * @param start  { pos: [[x,z]×4], ball: [x,y,z] }
 * @param r      generador aleatorio
 */
export function planRally(state, start, r) {
    const P = new Plan();
    const ST = state.serving;
    const RT = 1 - ST;
    const sS = side(ST);
    const sR = side(RT);
    const server = 2 * ST + state.serverIdx[ST];
    const sPartner = partner(server);
    const rcv = [2 * RT, 2 * RT + 1];

    for (let i = 0; i < 4; i++) P.wp(i, 0, start.pos[i][0], start.pos[i][1]);

    // --- Colocación para el saque ---
    const sx = (r() < 0.5 ? -1 : 1) * (0.5 + r() * 2.4);
    const walkT = 2.3;
    P.wp(server, walkT, sx, sS * 10.4);
    P.wp(sPartner, walkT, -sx * 0.25 + (r() - 0.5), sS * 1.2);
    P.wp(rcv[0], walkT, -2.1, sR * 5.9);
    P.wp(rcv[1], walkT, 2.1, sR * 5.9);

    // El balón vuelve a la mano del sacador
    const tS = 3.9; // contacto del saque
    const hand = [sx + sS * 0.22, 1.1, sS * 10.4 - sS * 0.35];
    P.still(0, 0.35, start.ball);
    if (Math.sign(start.ball[2]) !== sS) {
        // Como en la realidad: el balón se pasa rodando por debajo de la red
        const under = [start.ball[0] * 0.5, BALL_R, sS * 2.2];
        P.roll(0.35, 1.3, [start.ball[0], BALL_R, start.ball[2]], under);
        P.fly(1.3, 2.2, under, hand, 3);
    } else {
        P.fly(0.35, 2.2, start.ball, hand, 3);
    }
    P.still(2.2, tS - 0.8, hand);

    // --- Saque en salto flotado (lanzamiento + golpeo) ---
    const servePt = [sx + sS * 0.3, 2.9, sS * 9.15];
    P.fly(tS - 0.8, tS, hand, servePt, 2);
    P.hold(server, tS - 0.75);
    P.wp(server, tS - 0.05, sx, sS * 9.6);
    P.wp(server, tS + 0.35, sx, sS * 9.1);
    P.wp(server, tS + 1.4, sx * 0.5, sS * 5.6);
    P.act(server, "serve", tS);

    // --- Recepción ---
    const rp = rcv[r() < 0.5 ? 0 : 1];
    const rb = P.last(rp);
    const passPt = [clamp(rb.x + (r() - 0.5) * 2.8, -3.7, 3.7), 0.8, sR * clamp(5.9 + (r() - 0.5) * 3.2, 2.8, 7.6)];
    const Tsv = 1.3 + r() * 0.25;
    let tC = tS + Tsv;
    P.fly(tS, tC, servePt, passPt, 0.4);
    P.hold(rp, tS + 0.15);
    P.wp(rp, tC - 0.1, passPt[0], passPt[2] + sR * 0.45);
    P.act(rp, "pass", tC);
    // el compañero se prepara para colocar
    P.hold(partner(rp), tS + 0.25);

    // --- Intercambio ---
    let T = RT;
    let p1 = rp;
    let first = passPt;
    let kind = "pass";
    let k = 0;
    let winner;
    let land;
    let landT;

    for (;;) {
        const s = side(T);
        const O = 1 - T;
        const so = side(O);
        const p2 = partner(p1);

        // Colocación
        const setX = clamp(first[0] * 0.35 + (r() - 0.5) * 1.6, -2.6, 2.6);
        const setPt = [setX, 2.5, s * 1.3];
        const tSet = tC + (kind === "pass" ? 1.55 : 1.75);
        P.fly(tC, tSet, first, setPt, kind === "pass" ? 5 : 7);
        P.hold(p2, tC + 0.05);
        P.wp(p2, tSet - 0.22, setX, s * 1.5);
        P.act(p2, "set", tSet);
        P.wp(p2, tSet + 0.9, setX * 0.7, s * 2.8);

        // Remate
        const tA = tSet + 1.25;
        const atkX = clamp(setX + (r() - 0.5) * 2.4, -3.3, 3.3);
        const bodyX = atkX - s * 0.28; // el balón va por el lado del brazo derecho
        const atkPt = [atkX, 3.0, s * 0.75];
        P.fly(tSet, tA, setPt, atkPt, 2);
        P.hold(p1, tC + 0.35);
        P.wp(p1, tA - 1.05, bodyX + (r() - 0.5) * 1.4, s * 4.5);
        P.wp(p1, tA - 0.36, bodyX, s * 1.55);
        P.wp(p1, tA + 0.36, bodyX, s * 1.05);
        P.wp(p1, tA + 1.15, bodyX * 0.8, s * 2.6);
        P.act(p1, "spike", tA);

        // Bloqueo y defensa rivales
        const oa = 2 * O;
        const ob = 2 * O + 1;
        const za = Math.abs(P.posAt(oa, tSet).z);
        const zb = Math.abs(P.posAt(ob, tSet).z);
        const blocker = za < zb ? oa : ob;
        const defender = partner(blocker);
        P.hold(blocker, tSet - 0.3);
        P.wp(blocker, tA - 0.45, atkX, so * 0.55);
        P.act(blocker, "block", tA + 0.05);
        P.wp(blocker, tA + 0.5, atkX, so * 0.65);
        const defX = clamp(-atkX * 0.35 + (r() - 0.5) * 1.4, -3, 3);
        const defZ = so * 5.4;
        P.hold(defender, tSet - 0.2);
        P.wp(defender, tA - 0.12, defX, defZ);

        const shot = r() < 0.7 ? "spike" : "shot";
        const Tf = shot === "spike" ? 0.46 + r() * 0.1 : 1.0 + r() * 0.15;
        const spin = shot === "spike" ? 32 : 9;
        const pCont = k < 6 ? 0.62 * Math.pow(0.8, k) : 0;

        if (r() < pCont) {
            // Defensa: la jugada sigue en el otro campo
            const dig = [clamp(defX + (r() - 0.5) * 2.6, -3.8, 3.8), 0.55, so * clamp(5.4 + (r() - 0.5) * 2.8, 2.6, 7.6)];
            const td = tA + Tf;
            P.fly(tA, td, atkPt, dig, spin);
            P.wp(defender, td - 0.06, dig[0], dig[2] + so * 0.45);
            P.act(defender, "dig", td);
            P.fx.push({ t: td, x: dig[0], z: dig[2] + so * 0.4, s: 0.5 });
            T = O;
            p1 = defender;
            first = dig;
            tC = td;
            kind = "dig";
            k++;
            continue;
        }

        const r2 = r();
        if (r2 < 0.6) {
            // Punto directo: lejos del defensor, que se tira en plancha
            let best = null;
            for (let n = 0; n < 10; n++) {
                const c = [(r() * 2 - 1) * 3.6, so * (shot === "spike" ? 3 + r() * 4.6 : 1.4 + r() * 6.2)];
                const d = Math.hypot(c[0] - defX, c[1] - defZ);
                if (!best || d > best.d) best = { c, d };
            }
            land = [best.c[0], BALL_R, best.c[1]];
            landT = tA + Tf;
            P.fly(tA, landT, atkPt, land, spin);
            const dx = land[0] - defX;
            const dz = land[2] - defZ;
            const reach = Math.min(1, 1.8 / Math.hypot(dx, dz));
            P.wp(defender, landT - 0.12, defX + dx * reach * 0.5, defZ + dz * reach * 0.5);
            P.act(defender, "dive", landT - 0.1);
            winner = T;
        } else if (r2 < 0.78) {
            // Bloqueo ganador
            const tb = tA + 0.09;
            const hit = [atkX, 2.75, so * 0.15];
            P.fly(tA, tb, atkPt, hit, 20);
            land = [clamp(atkX + (r() - 0.5) * 1.6, -3.8, 3.8), BALL_R, s * (0.6 + r() * 1.5)];
            landT = tb + 0.62;
            P.fly(tb, landT, hit, land, 12);
            winner = O;
        } else {
            // Fuera
            const wide = r() < 0.5;
            land = wide
                ? [(r() < 0.5 ? -1 : 1) * (4.5 + r() * 1.2), BALL_R, so * (3 + r() * 4.5)]
                : [(r() * 2 - 1) * 3.5, BALL_R, so * (8.6 + r() * 1.6)];
            landT = tA + Tf * 1.1;
            P.fly(tA, landT, atkPt, land, spin);
            winner = O;
        }
        break;
    }

    // --- Botes y rodadura ---
    const last = P.segs[P.segs.length - 1];
    let vx = last.vx;
    let vz = last.vz;
    let vy = last.vy0 - G * (last.t1 - last.t0);
    let p = land.slice();
    let t = landT;
    P.fx.push({ t, x: p[0], z: p[2], s: 1 });
    for (let b = 0; b < 3; b++) {
        vy = -vy * 0.36;
        vx *= 0.5;
        vz *= 0.5;
        const Tb = (2 * vy) / G;
        if (Tb < 0.08) break;
        const q = [p[0] + vx * Tb, BALL_R, p[2] + vz * Tb];
        P.fly(t, t + Tb, p, q, 4);
        p = q;
        t += Tb;
        P.fx.push({ t, x: p[0], z: p[2], s: 0.3 });
    }
    const rest = [clamp(p[0] + vx * 0.4, -7, 7), BALL_R, clamp(p[2] + vz * 0.4, -11, 11)];
    P.roll(t, t + 0.8, p, rest);
    P.still(t + 0.8, t + 60, rest);

    // --- Celebración ---
    const tc = landT + 0.45;
    for (let i = 0; i < 4; i++) P.cut(i, tc);
    const w0 = 2 * winner;
    const w1 = w0 + 1;
    const a = P.last(w0);
    const b = P.last(w1);
    const mx = (a.x + b.x) / 2;
    const mz = (a.z + b.z) / 2;
    const dx = a.x - b.x;
    const dz = a.z - b.z;
    const dl = Math.hypot(dx, dz) || 1;
    P.wp(w0, tc + 0.7, mx + (dx / dl) * 0.45, mz + (dz / dl) * 0.45);
    P.wp(w1, tc + 0.7, mx - (dx / dl) * 0.45, mz - (dz / dl) * 0.45);
    P.act(w0, "celebrate", tc + 0.8);
    P.act(w1, "celebrate", tc + 0.8);
    P.act(2 * (1 - winner), "deject", tc + 0.2);
    P.act(2 * (1 - winner) + 1, "deject", tc + 0.35);

    const duration = landT + 3.8;
    return {
        segs: P.segs,
        wps: P.wps,
        acts: P.acts,
        fx: P.fx.sort((x, y) => x.t - y.t),
        landT,
        winner,
        duration,
        rest,
        // Para que la cámara sepa quién saca
        server,
        receiver: rp,
    };
}

/** Posiciones finales para encadenar el siguiente punto. */
export function endState(plan) {
    const tmp = { x: 0, z: 0 };
    return {
        pos: plan.wps.map((l) => {
            evalWaypoints(l, plan.duration, tmp);
            return [tmp.x, tmp.z];
        }),
        ball: plan.rest,
    };
}

/** Saque inicial: todos en su sitio y el balón en manos del sacador. */
export function initialStart(state) {
    const pos = [
        [-2, -5.5],
        [2, -5.5],
        [-2, 5.5],
        [2, 5.5],
    ];
    const s = side(state.serving);
    const sv = 2 * state.serving + state.serverIdx[state.serving];
    pos[sv] = [1.5, s * 10];
    return { pos, ball: [1.5, 1.1, s * 9.7] };
}
