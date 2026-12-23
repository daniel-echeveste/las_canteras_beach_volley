import{j as p,r as E}from"./app-GLyD8dY5.js";import{z as g,a1 as H,D as R,g as T,f as I,e as z,V as A,x as U,y as _,_ as C,I as B,Z as y}from"./three.module-Ca03thdR.js";import{b as j,e as d}from"./env-DveY6ZFo.js";import{s as G}from"./textures-GURpvsCr.js";import{u as D}from"./events-776716bd.esm-CeBwGJJ_.js";import"./suncalc-C8D_VvLb.js";const b=new T(0,0,30),F=276,V=2600,h=(t,o,a,e,i=2)=>a*Math.exp(-Math.pow(Math.abs(t-o)/e,i)),w=(t,o,a)=>a*(Math.sin(t*.9+o)*.5+Math.sin(t*2.3+o*1.7)*.3+Math.sin(t*5.1+o*2.9)*.2),S=(t,o,a,e)=>g.smoothstep(t,o,o+e)*(1-g.smoothstep(t,a-e,a)),Y=[{name:"cumbre",b0:182,b1:256,dist:()=>2620,height:t=>S(t,182,256,10)*(Math.max(85+w(t,1,18),h(t,211,215,9,1.5),h(t,200,165,7,1.5),h(t,226,185,8,1.5),h(t,241,130,7,1.5))+w(t*3.1,5,9)),albedo:"#8a96a2",haze:.46,towns:0,seed:1},{name:"medianias",b0:188,b1:260,dist:()=>2250,height:t=>S(t,188,260,6)*Math.max(72+w(t,4,20),h(t,214,130,5),h(t,233,125,2.6,1.4),h(t,247,95,6)),albedo:"#76774a",haze:.2,towns:.55,seed:2},{name:"galdar",b0:257,b1:271,dist:()=>2080,height:t=>78*Math.max(0,1-Math.abs(t-264)/6.5)**1.25+4,albedo:"#94705a",haze:.3,towns:.15,seed:3},{name:"costa",b0:194,b1:269,dist:t=>g.lerp(1450,1980,(t-194)/75),height:t=>(1-g.smoothstep(t,265,269))*(28+w(t,7,5)+22*(1-g.smoothstep(t,206,232))+h(t,222,14,4)),albedo:"#7a6252",haze:.13,towns:1,townsTop:!0,seed:4}];function $(t,o,a){const e=G(100+t),i=2048,n=128,f=document.createElement("canvas");f.width=i,f.height=n;const s=f.getContext("2d");s.fillStyle="#b4b4b4",s.fillRect(0,0,i,n);for(let r=0;r<1400;r++){const c=150+Math.floor(e()*80);s.fillStyle=`rgba(${c+8},${c},${c-18},0.35)`,s.fillRect(e()*i,e()*n,6+e()*40,2+e()*8)}for(let r=0;r<60;r++){s.fillStyle="rgba(60,55,50,0.25)";const c=e()*i;s.fillRect(c,n*(.2+e()*.3),2+e()*3,n)}const u=Math.round(70*o);for(let r=0;r<u;r++){const c=e()*i,x=a?n*(.03+e()*.1):n*(.25+e()*.6),M=10+Math.floor(e()*40);for(let v=0;v<M;v++){const l=3+e()*4;s.fillStyle=e()<.8?"#ffffff":"#f1d9b0",s.fillRect(c+(e()-.5)*70,x+(e()-.5)*(a?8:18),l,l*.7)}}const m=new U(f);return m.colorSpace=_,m.wrapS=C,m.anisotropy=4,m}function L(t,o=360){const a=[],e=[],i=[],n=new T,f=t.b1-t.b0;for(let u=0;u<=o;u++){const m=t.b0+f*u/o,r=t.dist(m),c=Math.max(0,t.height(m));j(m,0,n);const x=n.clone().multiplyScalar(r-60).add(b),M=n.clone().multiplyScalar(r+c*1.2).add(b);a.push(x.x,-10,x.z,M.x,c,M.z);const v=f*u/o/30;if(e.push(v,0,v,1),u<o){const l=u*2;i.push(l,l+2,l+1,l+1,l+2,l+3)}}const s=new B;return s.setAttribute("position",new y(a,3)),s.setAttribute("uv",new y(e,2)),s.setIndex(i),s}const N=`
varying vec2 vUv;
void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,P=`
uniform sampler2D uMap;
uniform vec3 uAlbedo;
uniform vec3 uHorizon;
uniform float uLight;
uniform float uHaze;
varying vec2 vUv;
void main() {
    vec3 t = texture2D(uMap, vec2(vUv.x, 1.0 - vUv.y)).rgb;
    // laderas más oscuras abajo (sombra de barrancos y cara del acantilado)
    vec3 col = t * uAlbedo * uLight * mix(0.55, 1.08, smoothstep(0.0, 0.9, vUv.y));
    float haze = clamp(uHaze + (1.0 - vUv.y) * 0.12, 0.0, 1.0);
    col = mix(col, uHorizon, haze);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
`;function W({layer:t}){const{geo:o,mat:a}=E.useMemo(()=>{const e=new I({vertexShader:N,fragmentShader:P,side:R,fog:!1,uniforms:{uMap:{value:$(t.seed,t.towns,t.townsTop)},uAlbedo:{value:new z(t.albedo)},uHorizon:{value:new z},uLight:{value:1},uHaze:{value:t.haze}}});return{geo:L(t),mat:e}},[t]);return D(()=>{const e=a.uniforms;e.uHorizon.value.copy(d.horizon),e.uLight.value=.1+.95*d.day-.25*d.golden,e.uHaze.value=Math.min(1,t.haze+.12*d.golden+d.wx.fog*.9+d.wx.rain*.3)}),p.jsx("mesh",{geometry:o,material:a,frustumCulled:!1})}const k=[[0,1],[.035,.97],[.09,.8],[.15,.66],[.24,.56],[.4,.4],[.6,.22],[.8,.09],[1,0]].map(([t,o])=>new A(t,o));function O(){const{pos:t,rotY:o,mat:a}=E.useMemo(()=>{const e=j(F,0);return{pos:e.clone().multiplyScalar(V).add(b).setY(-10),rotY:Math.atan2(e.x,e.z),mat:new H({fog:!1,side:R})}},[]);return D(()=>{a.color.copy(d.horizon).lerp(d.zenith,.4).multiplyScalar(.86)}),p.jsx("mesh",{position:t,rotation:[0,o,0],scale:[640,112,220],material:a,children:p.jsx("latheGeometry",{args:[k,48]})})}function tt(){return p.jsxs("group",{children:[p.jsx(O,{}),Y.map(t=>p.jsx(W,{layer:t},t.name))]})}export{F as TEIDE_BEARING,V as TEIDE_DIST,tt as default};
