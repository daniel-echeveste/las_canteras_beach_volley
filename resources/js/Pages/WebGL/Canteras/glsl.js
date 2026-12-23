// Fragmentos GLSL compartidos.

export const NOISE = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

float snoise(vec2 v) {
    const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
    vec2 i  = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289(i);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m; m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
}

float fbm(vec2 p, int oct) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 6; i++) {
        if (i >= oct) break;
        v += a * snoise(p);
        p = p * 2.03 + 17.1;
        a *= 0.5;
    }
    return v;
}

float hash13(vec3 p3) {
    p3 = fract(p3 * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
}

vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }
`;

// Forma de la bahía (debe coincidir con shoreZ / reefZ de env.js)
export const SHORE = /* glsl */ `
float bayU(float x) { return clamp(x / 700.0, -1.15, 1.15); }
float shoreZ(float x) { float u = bayU(x); float p = max(0.0, u); return -125.0 * u * u - 35.0 * p * p * p; }
float reefZ(float x) { float u = bayU(x); return -176.0 - 25.0 * u * u; }
float reefOn(float x) { float g = sin(x * 0.0093 + 1.3) + 0.6 * sin(x * 0.0231 + 0.4) + 0.3 * sin(x * 0.061 + 2.0); return smoothstep(-1.38, -1.08, g); }
`;

// Sombras de nubes sobre el suelo y el mar: manchas que se mueven con el viento.
// Usa la misma referencia de nubosidad que el cielo (0.47 = cúmulos de siempre).
// Necesita fbm (NOISE).
export const CLOUD_SHADOW = /* glsl */ `
float cloudShadow(vec2 p, float cover, float wind, float t) {
    float lo = 0.12 + (0.47 - cover) * 1.1;
    float drift = t * (0.3 + wind * 2.0);
    float n = fbm(p * 0.0035 + vec2(drift * 0.05, drift * 0.025), 3);
    float overcast = smoothstep(0.5, 0.95, cover);
    return smoothstep(lo, lo + 0.22, n) * (1.0 - overcast);
}
`;
