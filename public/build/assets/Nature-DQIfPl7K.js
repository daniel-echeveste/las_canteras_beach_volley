import{r as v,j as c}from"./app-CLT7QB-S.js";import{a1 as q,a2 as Q,j as m,V as W,K as J,P as ee,M as oe,B as te,F as E,$ as ae,Q as re,_ as se,J as ne}from"./three.module-BrukyTEl.js";import{S as P,F,c as N,M as V,a as B,d as $,r as Z,u as ie,e as t}from"./env-BgZE0ydt.js";import{b as ue,r as ce,s as le}from"./textures-BvwJP3dy.js";import{g as U,u as j}from"./events-776716bd.esm-Dq3tTca2.js";import"./suncalc-CChvoC91.js";const L=`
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
`,H=`
float bayU(float x) { return clamp(x / 700.0, -1.15, 1.15); }
float shoreZ(float x) { float u = bayU(x); float p = max(0.0, u); return -125.0 * u * u - 35.0 * p * p * p; }
float reefZ(float x) { float u = bayU(x); return -176.0 - 25.0 * u * u; }
float reefOn(float x) { float g = sin(x * 0.0093 + 1.3) + 0.6 * sin(x * 0.0231 + 0.4) + 0.3 * sin(x * 0.061 + 2.0); return smoothstep(-1.38, -1.08, g); }
`,K=`
float cloudShadow(vec2 p, float cover, float wind, float t) {
    float lo = 0.12 + (0.47 - cover) * 1.1;
    float drift = t * (0.3 + wind * 2.0);
    float n = fbm(p * 0.0035 + vec2(drift * 0.05, drift * 0.025), 3);
    float overcast = smoothstep(0.5, 0.95, cover);
    return smoothstep(lo, lo + 0.22, n) * (1.0 - overcast);
}
`,me=new m("#3a5a8c"),fe=new m("#c9a676"),de=new m("#1c2333");function ze(){const{scene:o}=U(),n=v.useRef(),e=v.useRef(),s=v.useMemo(()=>{const a=new q;return a.position.set(0,P,30),a},[]);return v.useEffect(()=>(o.fog=new Q("#bcdcec",F,N),o.add(s),()=>{o.fog=null,o.remove(s)}),[o,s]),j((a,r)=>{ie(Math.min(r,.1)),n.current&&(n.current.position.copy(s.position).addScaledVector(t.lightDir,140),n.current.color.copy(t.lightColor),n.current.intensity=t.lightIntensity),e.current&&(e.current.color.copy(t.zenith).lerp(t.horizon,.5).multiplyScalar(1.2),e.current.color.lerp(me,t.night*.7),e.current.groundColor.copy(fe).lerp(de,t.night),e.current.intensity=(.55+.6*t.day+.45*t.golden)*(1+.3*ne.smoothstep(t.wx.cloud,.5,.95))),o.fog.color.copy(t.horizon),o.fog.near=F*t.fogK,o.fog.far=N*t.fogK}),c.jsxs(c.Fragment,{children:[c.jsx("hemisphereLight",{ref:e,args:["#bde3f5","#c9a676",1]}),c.jsx("directionalLight",{ref:n,target:s,castShadow:!0,"shadow-mapSize":[2048,2048],"shadow-camera-left":-52,"shadow-camera-right":52,"shadow-camera-top":40,"shadow-camera-bottom":-40,"shadow-camera-near":10,"shadow-camera-far":320,"shadow-bias":-4e-4,"shadow-normalBias":.03})]})}const ve=`
varying vec3 vDir;
void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,he=`
uniform vec3 uZenith, uHorizon, uSunDir, uSunColor, uMoonDir;
uniform float uDay, uNight, uTime, uCloud, uWind;
varying vec3 vDir;
${L}
void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.42));
    col = mix(col, uHorizon * 0.9, smoothstep(0.0, -0.06, h));

    float sd = max(dot(d, uSunDir), 0.0);
    float above = smoothstep(-0.06, 0.02, uSunDir.y);
    col += uSunColor * (pow(sd, 6.0) * 0.22 + pow(sd, 48.0) * 0.45) * above;
    col += uSunColor * smoothstep(0.99982, 0.99992, sd) * 22.0 * above;
    // Luna
    float md = max(dot(d, uMoonDir), 0.0);
    col += vec3(0.75, 0.82, 0.95) * (smoothstep(0.99975, 0.99986, md) * 3.0 + pow(md, 300.0) * 0.25) * uNight;

    // Cúmulos dispersos (alisios)
    if (h > 0.0) {
        vec2 uv = d.xz / (h + 0.1);
        float drift = uTime * (0.3 + uWind * 2.0);
        float n = fbm(uv * 0.9 + vec2(drift * 0.006, drift * 0.003), 5);
        // nubosidad: con 0.47 son los cúmulos de siempre; con 1, cielo cubierto
        float lo = 0.12 + (0.47 - uCloud) * 1.1; // 0 = sin nubes · 0.47 = cúmulos · 1 = cubierto
        float overcast = smoothstep(0.5, 0.95, uCloud);
        float cl = smoothstep(lo, lo + 0.43, n) * smoothstep(0.0, 0.18, h);
        cl = max(cl, overcast * 0.85 * smoothstep(-0.02, 0.12, h));
        vec3 shade = mix(uHorizon * 0.8, vec3(1.0), 0.55 * uDay * (1.0 - overcast * 0.45));
        vec3 lit = shade + uSunColor * pow(sd, 3.0) * 0.8 * above;
        lit = mix(lit, uZenith * 1.6 + 0.02, uNight * 0.85);
        col = mix(col, lit, cl * mix(0.8, 0.97, overcast));
    }

    // Estrellas
    if (uNight > 0.01 && h > 0.0) {
        vec3 p = d * 260.0;
        vec3 cell = floor(p);
        float r = hash13(cell);
        float s = step(0.992, r) * smoothstep(0.3, 0.0, length(fract(p) - 0.5));
        s *= 0.6 + 0.4 * sin(uTime * 2.0 + r * 80.0);
        col += vec3(s) * uNight * smoothstep(0.0, 0.2, h) * 2.0;
    }

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}`;function De(){const o=v.useRef(),{camera:n}=U(),e=v.useMemo(()=>({uZenith:{value:new m},uHorizon:{value:new m},uSunDir:{value:new W},uSunColor:{value:new m},uMoonDir:{value:V.clone()},uDay:{value:1},uNight:{value:0},uTime:{value:0},uCloud:{value:.47},uWind:{value:.35}}),[]);return j(()=>{o.current.position.copy(n.position),e.uCloud.value=t.wx.cloud,e.uWind.value=t.wx.wind,e.uZenith.value.copy(t.zenith),e.uHorizon.value.copy(t.horizon),e.uSunDir.value.copy(t.sunDir),e.uSunColor.value.copy(t.sunColor),e.uDay.value=t.day,e.uNight.value=t.night,e.uTime.value=t.time}),c.jsxs("mesh",{ref:o,renderOrder:-10,frustumCulled:!1,children:[c.jsx("sphereGeometry",{args:[2800,48,24]}),c.jsx("shaderMaterial",{uniforms:e,vertexShader:ve,fragmentShader:he,side:J,depthWrite:!1,fog:!1})]})}const pe=`
uniform float uTime;
varying vec3 vW;
${H}
void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    float sw = smoothstep(-25.0, 85.0, reefZ(w.x) - w.z); // mar de fondo fuera de La Barra
    w.y += sin(w.z * 0.09 - uTime * 0.9 + sin(w.x * 0.01) * 1.5) * 0.35 * sw
         + sin((w.x * 0.3 + w.z) * 0.05 - uTime * 0.6) * 0.15 * sw;
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
}`,xe=`
uniform float uTime, uDay, uNight, uSunI, uFogNear, uFogFar, uWind, uCloud;
uniform vec3 uSunDir, uSunColor, uZenith, uHorizon, uMoonDir;
varying vec3 vW;
${L}
${H}
${K}

float hgt(vec2 p, float rd, float detail) {
    float sw = smoothstep(-25.0, 85.0, rd);
    float h = sin(p.y * 0.09 - uTime * 0.9 + sin(p.x * 0.01) * 1.5) * 0.35 * sw;
    h += snoise(p * vec2(0.07, 0.11) + vec2(uTime * 0.05, -uTime * 0.12)) * 0.12;
    float chop = 0.6 + 1.15 * uWind; // más viento, más rizado
    h += snoise(p * 0.33 + vec2(-uTime * 0.2, -uTime * 0.33)) * 0.035 * detail * chop;
    h += snoise(p * 1.05 + vec2(uTime * 0.4, -uTime * 0.5)) * 0.012 * detail * chop;
    return h;
}

void main() {
    vec2 p = vW.xz;
    float off = shoreZ(p.x) - vW.z; // distancia a la orilla (hacia el mar)
    if (off < -0.5) discard;
    float rd = reefZ(p.x) - vW.z;   // distancia a La Barra (positivo = mar abierto)
    float camDist = length(vW - cameraPosition);
    float detail = 1.0 - smoothstep(60.0, 500.0, camDist);

    float e = 0.12 + camDist * 0.002;
    float h0 = hgt(p, rd, detail);
    float hx = hgt(p + vec2(e, 0.0), rd, detail);
    float hz = hgt(p + vec2(0.0, e), rd, detail);
    vec3 N = normalize(vec3(-(hx - h0) / e, 1.0, -(hz - h0) / e));
    vec3 V = normalize(cameraPosition - vW);

    // --- color por profundidad ---
    vec3 cShallow = toLinear(vec3(0.42, 0.80, 0.74));
    vec3 cLagoon = toLinear(vec3(0.06, 0.56, 0.60));
    vec3 cRock = toLinear(vec3(0.10, 0.25, 0.25));
    vec3 cDeep = toLinear(vec3(0.02, 0.16, 0.30));
    vec3 wc = mix(cShallow, cLagoon, smoothstep(0.5, 16.0, off)); // agua clara solo junto a la arena
    float patches = smoothstep(0.15, 0.55, fbm(p * 0.022, 3)) * smoothstep(35.0, 110.0, off) * (1.0 - smoothstep(-5.0, 10.0, rd));
    wc = mix(wc, cRock, patches * 0.6);
    wc = mix(wc, cRock * 0.75, exp(-abs(rd) * 0.14) * 0.75);
    wc = mix(wc, cDeep, smoothstep(4.0, 70.0, rd));
    float ca = pow(1.0 - abs(snoise(p * 0.55 + uTime * 0.18)), 7.0) * (1.0 - smoothstep(4.0, 30.0, off));
    wc += ca * 0.07 * uDay;

    vec3 ambient = mix(vec3(0.05, 0.08, 0.13), vec3(1.0), uDay);
    float cs = cloudShadow(p, uCloud, uWind, uTime) * uDay;
    // cielo cubierto: el mar pierde el turquesa y se apaga
    float ovc = smoothstep(0.5, 0.95, uCloud);
    wc = mix(wc, vec3(dot(wc, vec3(0.3, 0.5, 0.2))) * vec3(0.85, 0.95, 1.0), ovc * 0.45) * (1.0 - 0.25 * ovc);
    vec3 base = wc * ambient * mix(vec3(1.0), uSunColor, 0.3) * (1.0 - 0.35 * cs);

    // --- reflejo del cielo + sol ---
    float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
    vec3 R = reflect(-V, N);
    R.y = abs(R.y);
    vec3 sky = mix(uHorizon, uZenith, pow(R.y, 0.5));
    vec3 col = mix(base, sky, fres * 0.7);
    float sp = max(dot(R, uSunDir), 0.0);
    col += uSunColor * (pow(sp, 500.0) * 10.0 + pow(sp, 70.0) * 0.3) * (uSunI / 3.0) * (1.0 - cs);
    float mp = max(dot(R, uMoonDir), 0.0);
    col += vec3(0.7, 0.8, 1.0) * (pow(mp, 400.0) * 4.0 + pow(mp, 40.0) * 0.12) * uNight;

    // --- espuma ---
    float reefMask = 0.25 + 0.75 * reefOn(p.x);
    float pulse = 0.55 + 0.45 * sin(uTime * 0.55 - p.x * 0.015 + snoise(p * 0.01) * 2.0);
    float crest = exp(-abs(rd - 8.0) * 0.28) * pulse; // rompe contra el borde exterior de la roca
    float roll = fract(uTime * 0.05 + p.x * 0.0006);
    float lagoonFoam = exp(-abs(rd + 4.0 + roll * 22.0) * 0.45) * (1.0 - roll) * 0.6;
    float brk = snoise(p * vec2(0.22, 0.55) + vec2(0.0, uTime * 0.35)) * 0.5 + 0.5;
    float foam = (crest + lagoonFoam) * reefMask * smoothstep(0.35, 0.8, brk + crest * 0.25);
    float shore = exp(-off * 0.9) * (0.5 + 0.5 * snoise(p * vec2(0.45, 1.4) + uTime * 0.3));
    foam += shore * 0.8;
    // borreguitos: crecen con el viento
    float caps = smoothstep(0.8 - max(0.0, uWind - 0.35) * 0.45, 0.95, snoise(p * vec2(0.18, 0.3) + vec2(0.0, uTime * 0.25)));
    foam += caps * 0.16 * (0.3 + 2.0 * uWind) * smoothstep(25.0, 85.0, rd) * detail;
    foam = clamp(foam, 0.0, 1.0);
    col = mix(col, mix(vec3(0.06, 0.08, 0.12), vec3(0.95), uDay) * mix(vec3(1.0), uSunColor, 0.25), foam * 0.92);

    // --- niebla y transparencia en la orilla ---
    col = mix(col, uHorizon, smoothstep(uFogNear, uFogFar, camDist));
    float a = smoothstep(0.0, 9.0, off);
    a = max(a, foam * smoothstep(-0.2, 0.6, off));
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}`;function Te(){const o=v.useMemo(()=>({uTime:{value:0},uDay:{value:1},uNight:{value:0},uMoonDir:{value:V.clone()},uSunI:{value:3},uFogNear:{value:F},uFogFar:{value:N},uSunDir:{value:new W},uSunColor:{value:new m},uZenith:{value:new m},uHorizon:{value:new m},uWind:{value:.35},uCloud:{value:.47}}),[]);return j(()=>{o.uWind.value=t.wx.wind,o.uCloud.value=t.wx.cloud,o.uFogNear.value=F*t.fogK,o.uFogFar.value=N*t.fogK,o.uTime.value=t.time,o.uDay.value=t.day,o.uNight.value=t.night,o.uSunI.value=t.sunIntensity,o.uSunDir.value.copy(t.sunDir),o.uSunColor.value.copy(t.sunColor),o.uZenith.value.copy(t.zenith),o.uHorizon.value.copy(t.horizon)}),c.jsxs("mesh",{rotation:[-Math.PI/2,0,0],position:[0,0,-1150],renderOrder:1,children:[c.jsx("planeGeometry",{args:[4600,2300,360,180]}),c.jsx("shaderMaterial",{uniforms:o,vertexShader:pe,fragmentShader:xe,transparent:!0,fog:!1})]})}function ge(o,n){const e=n-B(o);if(e<0)return e*.09;const s=Math.min(e*.05,P),a=e>44?(Math.sin(o*.11)*Math.sin(e*.37)*.08+Math.sin(o*.031+1.3)*.12)*Math.min(1,(e-44)/6):0;return s+a}function We(){const o=v.useMemo(()=>{const e=new ee(1610,110,322,110);e.rotateX(-Math.PI/2),e.translate(0,0,25);const s=e.attributes.position;for(let r=0;r<s.count;r++){const l=s.getX(r),u=s.getZ(r)+B(l);s.setZ(r,u),s.setY(r,ge(l,u))}e.computeVertexNormals();const a=e.attributes.uv;for(let r=0;r<a.count;r++)a.setXY(r,s.getX(r)/3,s.getZ(r)/3);return e},[]),n=v.useMemo(()=>{const e=ue(),s=new oe({color:"#e8c999",map:e,bumpMap:e,bumpScale:.6,roughness:.95}),a={value:0},r={value:.47},l={value:.35},u={value:1};return Object.assign(s.userData,{uTime:a,uCloud:r,uWind:l,uDay:u}),s.onBeforeCompile=i=>{Object.assign(i.uniforms,{uTime:a,uCloud:r,uWind:l,uDay:u}),i.vertexShader=i.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vW;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vW = (modelMatrix * vec4(transformed, 1.0)).xyz;`),i.fragmentShader=i.fragmentShader.replace("#include <common>",`#include <common>
varying vec3 vW;
uniform float uTime, uCloud, uWind, uDay;
${L}
${H}
${K}`).replace("#include <color_fragment>",`#include <color_fragment>
                    float big = fbm(vW.xz * 0.02, 4);
                    diffuseColor.rgb *= 0.93 + big * 0.16 + snoise(vW.xz * 0.3) * 0.035;
                    float darkP = smoothstep(0.2, 0.6, fbm(vW.xz * 0.04 + 7.3, 3));
                    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.6, 0.56, 0.53), darkP * 0.5);
                    float swash = 0.9 + 1.7 * (0.5 + 0.5 * sin(uTime * 0.7 + snoise(vW.xz * vec2(0.04, 0.01)) * 2.5));
                    float dS = vW.z - shoreZ(vW.x);
                    float wet = 1.0 - smoothstep(swash * 0.7, swash + 3.0, dS);
                    diffuseColor.rgb *= mix(1.0, 0.58, wet);
                    float sheet = 1.0 - smoothstep(swash - 0.6, swash, dS);
                    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.7, 0.92, 0.95), sheet * 0.6);
                    float foamL = smoothstep(0.35, 0.0, abs(dS - swash)) * smoothstep(-0.3, 0.6, snoise(vW.xz * vec2(0.6, 1.6) + uTime * 0.25));
                    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92), foamL * 0.75);
                    // sombras de nubes que pasan
                    diffuseColor.rgb *= 1.0 - 0.38 * cloudShadow(vW.xz, uCloud, uWind, uTime) * uDay;`).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.22, max(wet * 0.7, sheet));`)},s},[]);return j(()=>{const e=n.userData;e.uTime.value=t.time,e.uCloud.value=t.wx.cloud,e.uWind.value=t.wx.wind,e.uDay.value=t.day}),c.jsx("mesh",{geometry:o,material:n,receiveShadow:!0})}const b=-640,T=600,C=9,k=11;function D(o,n){const e=Math.sin(o*127.1+n*311.7)*43758.5453;return e-Math.floor(e)}function S(o,n){const e=Math.floor(o),s=Math.floor(n),a=o-e,r=n-s,l=a*a*(3-2*a),u=r*r*(3-2*r),i=D(e,s),h=D(e+1,s),f=D(e,s+1),y=D(e+1,s+1);return i+(h-i)*l+(f-i)*u+(i-h-f+y)*l*u}function G(o,n){if(o<b||o>T)return-2;const e=Z(o),s=1+.22*Math.sin(o*.017+1)+.12*Math.sin(o*.051),a=(n-(e-C*s))/((C+k)*s);if(a<0||a>1)return-2;const r=(p,x,w)=>{const d=Math.min(1,Math.max(0,(w-p)/(x-p)));return d*d*(3-2*d)},l=r(0,.16,a)*(1-r(.72,1,a)),u=$(o),i=(S(o*.35,n*.5)-.5)*.28+(S(o*1.3,n*1.7)-.5)*.08;let h=-1.4+l*u*(1.65+i);const f=S(o*.32+7.3,n*.38),y=r(.25,.4,a)*(1-r(.6,.72,a));return f>.66&&(h-=Math.min(.45,(f-.66)*3.5)*y*u),h}function Fe(){const o=v.useMemo(()=>{const a=Math.round((T-b)/1.1),r=30,l=[],u=[],i=[],h=[],f=[new m("#c9ab66"),new m("#d4b874"),new m("#b5a35e"),new m("#bf9c5c")],y=new m("#6b5a36"),p=new m;for(let w=0;w<=a;w++){const d=b+w/a*(T-b),_=Z(d),z=1+.22*Math.sin(d*.017+1)+.12*Math.sin(d*.051);for(let g=0;g<=r;g++){const X=g/r,I=(S(d*.2,g*.7)-.5)*2.4,M=_-C*z+X*(C+k)*z+(g===0||g===r?I:I*.3),A=Math.max(G(d,Math.min(Math.max(M,_-C*z+.01),_+k*z-.01)),-1.4);l.push(d,A,M),h.push(d/7,M/7);const Y=S(d*.06,M*.08);if(p.copy(f[Math.floor(S(d*.03+3,M*.05)*f.length*.999)]).lerp(f[(Math.floor(Y*4)+1)%4],.4),p.lerp(y,Math.min(1,Math.max(0,(.1-A)/.3))*.7),u.push(p.r,p.g,p.b),w>0&&g>0){const R=(w-1)*(r+1)+g-1,O=w*(r+1)+g-1;i.push(R,R+1,O,O,R+1,O+1)}}}const x=new te;return x.setAttribute("position",new E(l,3)),x.setAttribute("color",new E(u,3)),x.setAttribute("uv",new E(h,2)),x.setIndex(i),x.computeVertexNormals(),x},[]),n=v.useMemo(ce,[]),e=v.useRef(),s=70;return v.useEffect(()=>{const a=le(11),r=new se,l=new re,u=new ae;let i=0;for(let h=0;h<600&&i<s;h++){const f=b+a()*(T-b);if($(f)>.95&&a()<.7)continue;const p=Z(f)-9+a()*20,x=Math.max(G(f,p),-.9);u.set(a()*.4,a()*Math.PI,a()*.4),l.setFromEuler(u),r.compose(new W(f,x+.05,p),l,new W(.5+a()*.9,.15+a()*.2,.4+a()*.8)),e.current.setMatrixAt(i++,r)}e.current.count=i,e.current.instanceMatrix.needsUpdate=!0},[]),c.jsxs("group",{children:[c.jsx("mesh",{geometry:o,receiveShadow:!0,castShadow:!0,children:c.jsx("meshStandardMaterial",{vertexColors:!0,map:n,roughness:.93})}),c.jsxs("instancedMesh",{ref:e,args:[void 0,void 0,s],frustumCulled:!1,castShadow:!0,children:[c.jsx("dodecahedronGeometry",{args:[1,1]}),c.jsx("meshStandardMaterial",{color:"#7d6b44",roughness:.95,flatShading:!0})]})]})}export{ze as LightingRig,Te as Ocean,Fe as Reef,We as Sand,De as SkyDome,G as reefTop,ge as sandHeight};
