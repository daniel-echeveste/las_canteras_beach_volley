import * as THREE from "three";

// Texturas procedurales (canvas): sin descargas, se generan una vez.

function canvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return [c, c.getContext("2d")];
}

function finish(c, { srgb = true, repeat = false } = {}) {
    const tex = new THREE.CanvasTexture(c);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
}

function seeded(seed) {
    let s = seed >>> 0 || 1;
    return () => {
        s ^= s << 13; s >>>= 0;
        s ^= s >> 17;
        s ^= s << 5; s >>>= 0;
        return s / 4294967296;
    };
}

const cache = new Map();
const memo = (key, fn) => {
    if (!cache.has(key)) cache.set(key, fn());
    return cache.get(key);
};

/** Grano de arena (casi blanco, se tiñe con el color del material). */
export const sandTexture = () =>
    memo("sand", () => {
        const S = 256;
        const [c, g] = canvas(S, S);
        const img = g.createImageData(S, S);
        const r = seeded(7);
        for (let i = 0; i < S * S; i++) {
            let v = 205 + r() * 50;
            const k = r();
            if (k < 0.05) v = 120 + r() * 50; // granos oscuros (volcánicos)
            else if (k > 0.985) v = 255; // destellos
            const warm = r() * 10;
            img.data[i * 4] = v;
            img.data[i * 4 + 1] = v - warm * 0.6;
            img.data[i * 4 + 2] = v - warm;
            img.data[i * 4 + 3] = 255;
        }
        g.putImageData(img, 0, 0);
        return finish(c, { repeat: true });
    });

/**
 * Balón de vóley: 18 paneles en 6 grupos de 3 (proyección cúbica,
 * igual que la costura real). Equirectangular para una esfera.
 */
export const ballTexture = () =>
    memo("ball", () => {
        const W = 512, H = 256;
        const [c, g] = canvas(W, H);
        const img = g.createImageData(W, H);
        const cols = {
            yellow: [255, 205, 70],
            blue: [22, 120, 190],
            white: [248, 245, 236],
            seam: [70, 60, 50],
        };
        const sec = [1, 2, 0]; // eje de las franjas para cada grupo
        for (let y = 0; y < H; y++) {
            const lat = (0.5 - (y + 0.5) / H) * Math.PI;
            for (let x = 0; x < W; x++) {
                const lon = ((x + 0.5) / W) * Math.PI * 2 - Math.PI;
                const d = [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
                const a = d.map(Math.abs);
                const ax = a[0] > a[1] ? (a[0] > a[2] ? 0 : 2) : a[1] > a[2] ? 1 : 2;
                const s = d[sec[ax]] / a[ax];
                const others = a.filter((_, i) => i !== ax);
                const edge = a[ax] - Math.max(...others);
                const group = ax * 2 + (d[ax] > 0 ? 1 : 0);
                let col;
                if (edge < 0.025 || Math.abs(Math.abs(s) - 1 / 3) < 0.02) col = cols.seam;
                else if (Math.abs(s) < 1 / 3) col = group % 3 === 0 ? cols.blue : group % 3 === 1 ? cols.yellow : cols.white;
                else col = group % 2 ? cols.white : cols.yellow;
                const o = (y * W + x) * 4;
                img.data[o] = col[0];
                img.data[o + 1] = col[1];
                img.data[o + 2] = col[2];
                img.data[o + 3] = 255;
            }
        }
        g.putImageData(img, 0, 0);
        return finish(c);
    });

/** Red: malla de 10 cm con bandas superior e inferior. Pensada para 8.5 × 1 m. */
export const netTexture = () =>
    memo("net", () => {
        const W = 1024, H = 128;
        const [c, g] = canvas(W, H);
        g.clearRect(0, 0, W, H);
        const cell = W / 85;
        g.strokeStyle = "rgba(25,25,28,0.95)";
        g.lineWidth = 1.6;
        for (let x = 0; x <= W; x += cell) {
            g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke();
        }
        for (let y = 0; y <= H; y += cell) {
            g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
        }
        // Banda superior (7 cm) y ribete inferior
        g.fillStyle = "#f4f6f8";
        g.fillRect(0, 0, W, H * 0.075);
        g.fillStyle = "#1CA9C9";
        g.fillRect(0, H * 0.075, W, H * 0.012);
        g.fillStyle = "#f4f6f8";
        g.fillRect(0, H * 0.95, W, H * 0.05);
        // Bandas laterales
        g.fillRect(0, 0, 6, H);
        g.fillRect(W - 6, 0, 6, H);
        const t = finish(c);
        t.anisotropy = 16;
        return t;
    });

/** Varilla: franjas rojas y blancas de 10 cm. */
export const antennaTexture = () =>
    memo("antenna", () => {
        const [c, g] = canvas(8, 128);
        for (let i = 0; i < 18; i++) {
            g.fillStyle = i % 2 ? "#ffffff" : "#e0262b";
            g.fillRect(0, (i * 128) / 18, 8, 128 / 18 + 1);
        }
        return finish(c);
    });

/**
 * Fachada: un "tile" de 4 ventanas × 2 plantas (12 m × 6.4 m).
 * Devuelve color y emisivo (ventanas encendidas al anochecer).
 */
export const facadeTextures = () =>
    memo("facade", () => {
        const W = 256, H = 256;
        const [c, g] = canvas(W, H);
        const [ce, ge] = canvas(W, H);
        const r = seeded(42);
        g.fillStyle = "#ffffff";
        g.fillRect(0, 0, W, H);
        ge.fillStyle = "#000000";
        ge.fillRect(0, 0, W, H);
        const fw = W / 4, fh = H / 2;
        for (let fy = 0; fy < 2; fy++) {
            for (let fx = 0; fx < 4; fx++) {
                const x = fx * fw, y = fy * fh;
                const wx = x + fw * 0.2, wy = y + fh * 0.24, ww = fw * 0.6, wh = fh * 0.5;
                const grad = g.createLinearGradient(0, wy, 0, wy + wh);
                grad.addColorStop(0, "#9fb3c2");
                grad.addColorStop(1, "#5f7383");
                g.fillStyle = grad;
                g.fillRect(wx, wy, ww, wh);
                // marco y barandilla del balcón
                g.fillStyle = "rgba(0,0,0,0.18)";
                g.fillRect(x + fw * 0.08, y + fh * 0.8, fw * 0.84, fh * 0.05);
                g.fillStyle = "#e9e6df";
                g.fillRect(x + fw * 0.08, y + fh * 0.7, fw * 0.84, fh * 0.1);
                // cortinas aleatorias
                if (r() < 0.4) {
                    g.fillStyle = `rgba(240,230,210,${0.4 + r() * 0.4})`;
                    g.fillRect(wx, wy, ww * (0.3 + r() * 0.5), wh);
                }
                if (r() < 0.55) {
                    const k = 0.55 + r() * 0.45;
                    ge.fillStyle = `rgba(255,${190 + r() * 40},${120 + r() * 50},${k})`;
                    ge.fillRect(wx, wy, ww, wh * 0.85);
                }
            }
        }
        return { map: finish(c, { repeat: true }), emissive: finish(ce, { repeat: true }) };
    });

/** Ladrillo rojizo del paseo de Las Canteras (aparejo a soga; tile de 3 × 3 m). */
export const paveTexture = () =>
    memo("pave", () => {
        const S = 256;
        const [c, g] = canvas(S, S);
        const r = seeded(3);
        g.fillStyle = "#9c6a5c";
        g.fillRect(0, 0, S, S);
        const rows = 12, cols = 6;
        const bw = S / cols, bh = S / rows;
        for (let y = 0; y < rows; y++) {
            const off = y % 2 ? bw / 2 : 0;
            for (let x = -1; x <= cols; x++) {
                const k = 0.9 + r() * 0.2;
                g.fillStyle = `rgb(${Math.round(196 * k)},${Math.round(122 * k)},${Math.round(104 * k)})`;
                g.fillRect(x * bw + off + 1, y * bh + 1, bw - 2, bh - 2);
            }
        }
        return finish(c, { repeat: true });
    });

/** Sillería de piedra arenisca (bloques de 1 × 0.5 m; el tile son 4 × 4 m). */
export const stoneTexture = () =>
    memo("stone", () => {
        const S = 256;
        const [c, g] = canvas(S, S);
        const r = seeded(31);
        const bw = S / 4, bh = S / 8;
        for (let row = 0; row < 8; row++) {
            const off = row % 2 ? bw / 2 : 0;
            for (let col = -1; col < 5; col++) {
                const v = 240 + (r() - 0.5) * 22;
                g.fillStyle = `rgb(${v},${v - 3},${v - 9})`;
                g.fillRect(col * bw + off, row * bh, bw, bh);
            }
        }
        // grano
        const img = g.getImageData(0, 0, S, S);
        for (let i = 0; i < S * S; i++) {
            const n = (r() - 0.5) * 12;
            img.data[i * 4] += n;
            img.data[i * 4 + 1] += n;
            img.data[i * 4 + 2] += n;
        }
        g.putImageData(img, 0, 0);
        g.strokeStyle = "rgba(150,125,95,0.35)";
        g.lineWidth = 1.5;
        for (let row = 0; row <= 8; row++) {
            g.beginPath(); g.moveTo(0, row * bh); g.lineTo(S, row * bh); g.stroke();
            const off = row % 2 ? bw / 2 : 0;
            for (let col = 0; col <= 4; col++) {
                g.beginPath(); g.moveTo(col * bw + off, row * bh); g.lineTo(col * bw + off, row * bh + bh); g.stroke();
            }
        }
        return finish(c, { repeat: true });
    });

/** Paneles de cobre oxidado en retícula (el bloque lateral del Auditorio). Tile 4 × 4 m. */
export const copperTexture = () =>
    memo("copper", () => {
        const S = 128;
        const [c, g] = canvas(S, S);
        const r = seeded(17);
        g.fillStyle = "#5a3523";
        g.fillRect(0, 0, S, S);
        const cw = S / 2, ch = S / 3;
        for (let y = 0; y < 3; y++)
            for (let x = 0; x < 2; x++) {
                const k = 0.85 + r() * 0.3;
                g.fillStyle = `rgb(${Math.round(205 * k)},${Math.round(116 * k)},${Math.round(64 * k)})`;
                g.fillRect(x * cw + 2, y * ch + 2, cw - 4, ch - 4);
            }
        return finish(c, { repeat: true });
    });

/** Retícula del lucernario acristalado bajo la cúpula. */
export const latticeTexture = () =>
    memo("lattice", () => {
        const S = 128;
        const [c, g] = canvas(S, S);
        g.fillStyle = "#8fd0de";
        g.fillRect(0, 0, S, S);
        g.strokeStyle = "#e8f6f8";
        g.lineWidth = 3;
        for (let i = -S; i <= S * 2; i += S / 4) {
            g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke();
            g.beginPath(); g.moveTo(i, S); g.lineTo(i + S, 0); g.stroke();
        }
        return finish(c, { repeat: true });
    });

/** Arenisca de La Barra: manchas de algas, grietas y huecos (gris-neutro, se tiñe con el color de vértice). */
export const reefTexture = () =>
    memo("reef", () => {
        const S = 512;
        const [c, g] = canvas(S, S);
        const r = seeded(77);
        g.fillStyle = "rgb(200,200,200)";
        g.fillRect(0, 0, S, S);
        // manchas claras y oscuras (algas, arenisca seca)
        for (let k = 0; k < 900; k++) {
            const x = r() * S, y = r() * S, rad = 4 + r() * 28;
            const v = r() < 0.5 ? 150 + r() * 40 : 215 + r() * 40;
            g.fillStyle = `rgba(${v},${v},${v * 0.96},0.35)`;
            for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
                g.beginPath();
                g.ellipse(x + ox, y + oy, rad, rad * (0.5 + r() * 0.5), r() * 3, 0, Math.PI * 2);
                g.fill();
            }
        }
        // grietas
        g.strokeStyle = "rgba(70,62,50,0.55)";
        for (let k = 0; k < 60; k++) {
            let x = r() * S, y = r() * S;
            g.lineWidth = 0.8 + r() * 1.8;
            g.beginPath();
            g.moveTo(x, y);
            for (let s = 0; s < 6; s++) {
                x += (r() - 0.5) * 40;
                y += (r() - 0.3) * 30;
                g.lineTo(x, y);
            }
            g.stroke();
        }
        // huequitos
        for (let k = 0; k < 500; k++) {
            g.fillStyle = `rgba(60,55,45,${0.25 + r() * 0.35})`;
            g.beginPath();
            g.arc(r() * S, r() * S, 0.8 + r() * 2.4, 0, Math.PI * 2);
            g.fill();
        }
        const img = g.getImageData(0, 0, S, S);
        for (let i = 0; i < S * S; i++) {
            const n = (r() - 0.5) * 26;
            img.data[i * 4] += n;
            img.data[i * 4 + 1] += n;
            img.data[i * 4 + 2] += n;
        }
        g.putImageData(img, 0, 0);
        return finish(c, { repeat: true });
    });

export { seeded };
