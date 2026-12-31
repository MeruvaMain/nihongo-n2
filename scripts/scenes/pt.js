// Dò tia bằng WebGPU: nắng, trời, đèn, phản chiếu và ánh sáng dội đều tính theo đường đi của ánh sáng.
// Dùng lưới (Mesh) của engine.js. Cây BVH hai tầng: mỗi lưới một cây, các bản nhân bản nằm ở cây trên.
'use strict';

/** Dựng cây BVH theo diện tích bề mặt. `bb`: 6 số mỗi phần tử (min xyz, max xyz). */
function buildBVH(bb, n, leafMax = 4) {
  const order = new Uint32Array(n), cx = new Float32Array(n * 3); for (let i = 0; i < n; i++) { order[i] = i; for (let k = 0; k < 3; k++) cx[i * 3 + k] = (bb[i * 6 + k] + bb[i * 6 + 3 + k]) * 0.5; }
  const buf = new ArrayBuffer(Math.max(2, n * 2) * 32), F = new Float32Array(buf), U = new Uint32Array(buf); let used = 1;
  const B = 16, cnt = new Uint32Array(B), bnd = new Float32Array(B * 6), RA = new Float32Array(B), stack = [[0, 0, n]];
  const area = (b, o) => { const x = b[o + 3] - b[o], y = b[o + 4] - b[o + 1], z = b[o + 5] - b[o + 2]; return x < 0 ? 0 : x * y + y * z + z * x; }, t = new Float32Array(6);
  const reset = (b, o) => { b[o] = b[o + 1] = b[o + 2] = Infinity; b[o + 3] = b[o + 4] = b[o + 5] = -Infinity; };
  const grow = (b, o, a, p) => { for (let k = 0; k < 3; k++) { if (a[p + k] < b[o + k]) b[o + k] = a[p + k]; if (a[p + 3 + k] > b[o + 3 + k]) b[o + 3 + k] = a[p + 3 + k]; } };
  while (stack.length) {
    const [id, lo, hi] = stack.pop(), N = hi - lo; reset(t, 0); const c0 = [Infinity, Infinity, Infinity], c1 = [-Infinity, -Infinity, -Infinity];
    for (let i = lo; i < hi; i++) { const q = order[i]; grow(t, 0, bb, q * 6); for (let k = 0; k < 3; k++) { const v = cx[q * 3 + k]; if (v < c0[k]) c0[k] = v; if (v > c1[k]) c1[k] = v; } }
    const o = id * 8; F[o] = t[0]; F[o + 1] = t[1]; F[o + 2] = t[2]; F[o + 4] = t[3]; F[o + 5] = t[4]; F[o + 6] = t[5];
    const leaf = () => { U[o + 3] = lo; U[o + 7] = N; };
    if (N <= 2) { leaf(); continue; }
    let best = Infinity, ax = -1, at = 0; const whole = area(t, 0);
    for (let k = 0; k < 3; k++) {
      const w = c1[k] - c0[k]; if (w < 1e-7) continue; const s = B / w; cnt.fill(0); for (let i = 0; i < B; i++) reset(bnd, i * 6);
      for (let i = lo; i < hi; i++) { const q = order[i], b = Math.min(B - 1, ((cx[q * 3 + k] - c0[k]) * s) | 0); cnt[b]++; grow(bnd, b * 6, bb, q * 6); }
      const r = new Float32Array(6); reset(r, 0); let c = 0; for (let i = B - 1; i > 0; i--) { grow(r, 0, bnd, i * 6); c += cnt[i]; RA[i] = area(r, 0) * c; }
      reset(r, 0); c = 0; for (let i = 0; i < B - 1; i++) { grow(r, 0, bnd, i * 6); c += cnt[i]; const e = area(r, 0) * c + RA[i + 1]; if (c && c < N && e < best) { best = e; ax = k; at = i; } }
    }
    if (N <= leafMax && (ax < 0 || best >= whole * (N - 1))) { leaf(); continue; }
    let m;
    if (ax < 0) m = lo + (N >> 1); else { const s = B / (c1[ax] - c0[ax]); let i = lo, j = hi - 1; while (i <= j) { if (Math.min(B - 1, ((cx[order[i] * 3 + ax] - c0[ax]) * s) | 0) <= at) i++; else { const x = order[i]; order[i] = order[j]; order[j--] = x; } } m = i; if (m === lo || m === hi) m = lo + (N >> 1); }
    const L = used; used += 2; U[o + 3] = L; U[o + 7] = 0; stack.push([L + 1, m, hi], [L, lo, m]);
  }
  return { nodes: new Uint32Array(buf, 0, used * 8), used, order };
}

const PT_WGSL = `
struct U{eye:vec4f,X:vec4f,Y:vec4f,Z:vec4f, sun:vec4f,sunC:vec4f,zen:vec4f,hor:vec4f,haze:vec4f, fog:vec4f,vol:vec4f, water:vec4f, misc:vec4f, misc2:vec4f, res:vec4u, tile:vec4u, moon:vec4f, cirrus:vec4f, clit:vec4f, cshade:vec4f};
@group(0) @binding(0) var<uniform> u:U;
@group(0) @binding(1) var<storage,read> nodes:array<vec4u>;
@group(0) @binding(2) var<storage,read> tri:array<vec4f>;
@group(0) @binding(3) var<storage,read> att:array<u32>;
@group(0) @binding(4) var<storage,read> inst:array<vec4f>;
@group(0) @binding(5) var<storage,read> lights:array<vec4f>;
@group(0) @binding(6) var<storage,read_write> acc:array<vec4f>;
@group(0) @binding(7) var<storage,read_write> aov:array<vec4f>;
@group(0) @binding(8) var tN:texture_3d<f32>;
@group(0) @binding(9) var sN:sampler;
@group(0) @binding(10) var tEnv:texture_2d<f32>;
@group(0) @binding(11) var tBg:texture_2d<f32>;
@group(0) @binding(12) var tAt:texture_2d<f32>;
@group(0) @binding(13) var sC:sampler;
@group(0) @binding(14) var tCl:texture_3d<f32>;
const PI=3.14159265;
fn n3(p:vec3f)->f32{let i=floor(p);var f=p-i;f=f*f*(3.-2.*f);return textureSampleLevel(tN,sN,(i+f+.5)/64.,0.).r;}
fn bil(p:vec3f)->f32{return textureSampleLevel(tN,sN,p/8.,0.).g;}
fn fb(p:vec3f)->f32{return n3(p)*.5+n3(p*2.03+7.)*.25+n3(p*4.1+3.)*.125+n3(p*8.3+5.)*.0625+.03;}
fn h2(p:vec2f)->f32{var q=fract(vec3f(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
fn sat(x:f32)->f32{return clamp(x,0.,1.);}
fn lum(c:vec3f)->f32{return dot(c,vec3f(.25,.65,.1));}

// ---- ngẫu nhiên: Sobol xáo trộn theo Owen ----
var<private> seed:u32; var<private> sidx:u32; var<private> dim:u32;
fn hu(x0:u32)->u32{var x=x0;x^=x>>16u;x*=0x7feb352du;x^=x>>15u;x*=0x846ca68bu;x^=x>>16u;return x;}
fn lk(x0:u32,s:u32)->u32{var x=x0;x+=s;x^=x*0x6c50b47cu;x^=x*0xb82f1e52u;x^=x*0xc7afe638u;x^=x*0x8d22f6e6u;return x;}
fn owen(x:u32,s:u32)->u32{return reverseBits(lk(reverseBits(x),s));}
fn sob1(i0:u32)->u32{var i=i0;var r=0u;var v=0x80000000u;loop{if(i==0u){break;}if((i&1u)!=0u){r^=v;}v^=v>>1u;i>>=1u;}return r;}
fn r2()->vec2f{let s=hu(seed^(dim*0x9e3779b9u));dim++;let i=owen(sidx,s);let x=owen(reverseBits(i),hu(s^0x51u));let y=owen(sob1(i),hu(s^0xa3u));return vec2f(f32(x>>8u),f32(y>>8u))/16777216.;}

// ---- giao cắt ----
struct Hit{t:f32,tri:u32,ins:u32,uv:vec2f};
fn bx(lo:vec3f,hi:vec3f,o:vec3f,inv:vec3f,t:f32)->f32{let a=(lo-o)*inv;let b=(hi-o)*inv;let mn=min(a,b);let mx=max(a,b);let n=max(max(mn.x,mn.y),max(mn.z,0.));let f=min(min(mx.x,mx.y),min(mx.z,t));return select(1e30,n,n<=f*1.00001);}
var<private> stA:array<u32,28>; var<private> stB:array<u32,44>;
fn inv3(d:vec3f)->vec3f{return 1./select(d,vec3f(1e-9),abs(d)<vec3f(1e-9));}
fn blas(root:u32,o:vec3f,d:vec3f,h:ptr<function,Hit>,ii:u32,any:bool)->bool{
  let inv=inv3(d);var sp=0u;var cur=root;var got=false;
  loop{
    let a=nodes[cur*2u];let b=nodes[cur*2u+1u];
    if(b.w>0u){
      for(var i=a.w;i<a.w+b.w;i++){
        let A=tri[i*3u].xyz;let e1=tri[i*3u+1u].xyz-A;let e2=tri[i*3u+2u].xyz-A;let p=cross(d,e2);let det=dot(e1,p);if(abs(det)<1e-14){continue;}
        let iv=1./det;let s=o-A;let uu=dot(s,p)*iv;if(uu<0.||uu>1.){continue;}let q=cross(s,e1);let v=dot(d,q)*iv;if(v<0.||uu+v>1.){continue;}
        let t=dot(e2,q)*iv;if(t>1e-5&&t<(*h).t){(*h).t=t;(*h).tri=i;(*h).ins=ii;(*h).uv=vec2f(uu,v);got=true;if(any){return true;}}
      }
      if(sp==0u){break;}sp--;cur=stB[sp];continue;
    }
    let l=a.w;let r=l+1u;
    let tl=bx(bitcast<vec3f>(nodes[l*2u].xyz),bitcast<vec3f>(nodes[l*2u+1u].xyz),o,inv,(*h).t);
    let tr=bx(bitcast<vec3f>(nodes[r*2u].xyz),bitcast<vec3f>(nodes[r*2u+1u].xyz),o,inv,(*h).t);
    if(tl>1e29&&tr>1e29){if(sp==0u){break;}sp--;cur=stB[sp];continue;}
    if(tl<=tr){if(tr<1e29&&sp<44u){stB[sp]=r;sp++;}cur=l;}else{if(tl<1e29&&sp<44u){stB[sp]=l;sp++;}cur=r;}
  }
  return got;
}
// Tia hỏng (NaN, vô cực) lọt qua mọi hộp bao, phải duyệt cả cây và làm treo card: coi như không trúng gì.
fn bad(v:vec3f)->bool{let e=bitcast<vec3u>(v)&vec3u(0x7f800000u);return e.x==0x7f800000u||e.y==0x7f800000u||e.z==0x7f800000u;}
fn trace(o:vec3f,d:vec3f,tm:f32,any:bool,skipW:bool)->Hit{
  var h=Hit(tm,0xffffffffu,0u,vec2f(0));if(bad(o)||bad(d)){return h;}let inv=inv3(d);var sp=0u;var cur=0u;
  loop{
    let a=nodes[cur*2u];let b=nodes[cur*2u+1u];
    if(b.w>0u){
      for(var i=a.w;i<a.w+b.w;i++){
        let m0=inst[i*3u];let m1=inst[i*3u+1u];let m2=bitcast<vec4u>(inst[i*3u+2u]);if((any&&(m2.y&1u)!=0u)||(m2.y&u32(u.misc.y))!=0u){continue;}
        let k=1./m0.w;let q=(o-m0.xyz)*k;let lo=vec3f(q.x*m1.x-q.z*m1.y,q.y,q.x*m1.y+q.z*m1.x);let ld=vec3f(d.x*m1.x-d.z*m1.y,d.y,d.x*m1.y+d.z*m1.x)*k;
        if(blas(m2.x,lo,ld,&h,i,any)&&any){return h;}
      }
      if(sp==0u){break;}sp--;cur=stA[sp];continue;
    }
    let l=a.w;let r=l+1u;
    let tl=bx(bitcast<vec3f>(nodes[l*2u].xyz),bitcast<vec3f>(nodes[l*2u+1u].xyz),o,inv,h.t);
    let tr=bx(bitcast<vec3f>(nodes[r*2u].xyz),bitcast<vec3f>(nodes[r*2u+1u].xyz),o,inv,h.t);
    if(tl>1e29&&tr>1e29){if(sp==0u){break;}sp--;cur=stA[sp];continue;}
    if(tl<=tr){if(tr<1e29&&sp<28u){stA[sp]=r;sp++;}cur=l;}else{if(tl<1e29&&sp<28u){stA[sp]=l;sp++;}cur=r;}
  }
  return h;
}
fn shade1(o:vec3f,d:vec3f,t:f32)->f32{return select(0.,1.,trace(o,d,t,true,false).tri==0xffffffffu);}

// ---- trời ----
fn sky(d:vec3f)->vec3f{let h=max(d.y,0.);var c=mix(u.hor.rgb,u.zen.rgb,pow(1.-exp(-h*3.2),.85));let s=max(dot(d,u.sun.xyz),0.);
 c+=u.sunC.rgb*u.hor.w*(.05*pow(s,5.)+.12*pow(s,40.)+.4*pow(s,500.));return c;}
fn envUV(d:vec3f)->vec2f{return vec2f(atan2(d.x,-d.z)/(2.*PI)+.5,sat(1.-max(d.y,0.))*.996+.002);}
fn env(d:vec3f)->vec3f{if(d.y<0.){return mix(u.hor.rgb,u.haze.rgb,.5)*.35;}return textureSampleLevel(tEnv,sC,envUV(d),0.).rgb;}

// ---- chất liệu ----
struct S{a:vec3f,n:vec3f,e:vec3f,rough:f32,metal:f32,spec:f32,tr:f32,kind:u32};
fn bump(n:vec3f,p:vec3f,f:f32,k:f32)->vec3f{let e=.35/f;let a=fb(p*f);let g=vec3f(fb((p+vec3f(e,0,0))*f)-a,fb((p+vec3f(0,e,0))*f)-a,fb((p+vec3f(0,0,e))*f)-a)/e/f;return normalize(n-(g-n*dot(g,n))*k);}
fn wetOn(s:ptr<function,S>,P:vec3f,w:f32,lvl:f32){ if(w<=0.){return;}
  let pd=smoothstep(lvl-.1,lvl+.06,fb(vec3f(P.x*.55,3.,P.z*.55))*.75+fb(vec3f(P.x*2.1,8.,P.z*2.1))*.25)*w;
  (*s).a*=mix(1.,.42,w);(*s).rough=mix(mix((*s).rough,.22,w),.03,pd);(*s).spec=mix((*s).spec,1.6,w);(*s).n=normalize(mix((*s).n,vec3f(0,1,0),max(pd,w*.35)));
  if(pd>.3){(*s).n=bump((*s).n,P+vec3f(0,u.misc.w,0),2.6,.012*pd);} }
fn surf(m:u32,c:vec3f,n0:vec3f,q:vec3f,P:vec3f,uvw:vec2f,id:u32,ins:u32,V:vec3f,dist:f32,ng:vec3f)->S{
 var s=S(c,n0,vec3f(0),.6,0.,1.,0.,0u);let lod=sat(1.-dist/140.);let lamp=u.misc.x;let seedI=f32(ins%977u);
 switch(m){
 case 1u{s.a*=mix(.85,1.15,n3(P*.9));s.tr=.42;s.rough=.45;s.spec=.6;s.kind=1u;}
 case 2u{s.tr=.4;s.a*=mix(.75,1.2,fb(P*.35));s.kind=1u;s.spec=.4;}
 case 3u{let g=fb(q*2.+fb(q*vec3f(9.,1.2,9.))*2.);let f=fb(q*vec3f(38.,5.,38.));s.a*=mix(.55,1.25,g)*mix(.78,1.16,f);s.n=bump(s.n,q*vec3f(1.,.25,1.),26.,.22*lod);s.rough=.62;}
 case 4u{let g=fb(q*1.6);let k=fb(q*9.);s.a*=mix(.55,1.3,g)*mix(.75,1.2,k);s.a=mix(s.a,vec3f(.12,.17,.06),smoothstep(.5,.75,fb(q*.9+4.))*.6*smoothstep(.2,.9,s.n.y+.4)*(1.-u.misc2.x));s.n=bump(s.n,q,3.5,.7*lod);s.n=bump(s.n,q,17.,.25*lod);s.rough=.85;s.spec=.6;}
 case 5u{let ax=abs(s.n.x)>abs(s.n.z);let k=select(q.x,q.z,ax);let t=select(vec3f(1,0,0),vec3f(0,0,1),ax);let ph=k*21.;let r=smoothstep(-.2,.9,cos(ph));let row=q.y*3.1/max(.25,1.-s.n.y*.75);let tl=h2(vec2f(floor(ph/6.283+.5),floor(row)));
   s.a*=mix(.5,1.12,r)*mix(.6,1.,smoothstep(0.,.18,fract(row)))*mix(.72,1.2,fb(q*1.3))*mix(.82,1.18,tl);s.n=normalize(s.n+t*sin(ph)*.75*lod);s.rough=.36;s.spec=1.2;}
 case 6u{s.kind=2u;s.rough=.02;}
 case 7u{s.a*=mix(.75,1.15,fb(q*2.));s.n=bump(s.n,q,5.,.1*lod);s.metal=.85;s.rough=mix(.2,.38,fb(q*7.));}
 case 8u{s.e=c*lamp*1.6;s.kind=3u;}
 case 9u{s.a*=mix(.93,1.03,fb(q*2.));s.n=bump(s.n,q,1.3,.45*lod);s.n=bump(s.n,q,14.,.12*lod);s.rough=.5;}
 case 10u{let st=fb(vec3f(q.x*5.,q.y*.5,q.z*5.));s.a*=mix(.82,1.06,fb(q*1.1))*mix(.93,1.04,fb(q*11.))*mix(.8,1.04,smoothstep(.2,.6,st));s.n=bump(s.n,q,9.,.06*lod);s.rough=.85;s.spec=.5;}
 case 11u{let g=fb(vec3f(q.x*7.,q.y*1.6,q.z*7.));s.a*=mix(.45,1.45,g);s.n=bump(s.n,vec3f(q.x,q.y*.3,q.z),7.,1.*lod);s.rough=.9;s.spec=.4;}
 case 12u{let g=fb(P*.22);let k=fb(P*2.7);let f=fb(P*13.);s.a*=mix(.62,1.25,g)*mix(.75,1.2,k)*mix(.8,1.15,f);s.n=bump(s.n,P,2.2,.6*lod);s.n=bump(s.n,P,14.,.4*lod);s.rough=.95;s.spec=.3;}
 case 13u{s.a*=mix(.8,1.08,fb(q*1.4))*mix(.92,1.04,fb(q*13.));s.n=bump(s.n,q,8.,.04*lod);s.rough=.32;s.spec=1.2;}
 case 14u{let g=fb(P*.018);let k=fb(P*.09);let f=fb(P*.4);let sn=smoothstep(.2,.45,c.b);s.a*=mix(mix(.55,1.35,g)*mix(.7,1.25,k)*mix(.8,1.15,f),1.,sn*.85);s.n=bump(s.n,P,.09,mix(.6,.3,sn));s.n=bump(s.n,P,.4,mix(.35,.1,sn));s.rough=.95;s.spec=.2;}
 case 15u,30u{ // cửa kính: phòng bên trong có đèn, rèm; mặt kính phản chiếu
   let w=h2(vec2f(f32(id),seedI));let w2=h2(vec2f(f32(id)+41.,seedI));let on=select(0.,1.,w<mix(.12,.85,u.misc2.y));var room=mix(vec3f(.02,.03,.045),vec3f(.06,.055,.05),w2)*(.6+uvw.y*.7);
   var gl=mix(vec3f(1.,.72,.4),vec3f(.85,.93,1.),step(.62,w2))*(.35+.9*uvw.y)*mix(.7,1.2,n3(vec3f(uvw*5.,w*99.)));
   let cu=smoothstep(.02,0.,min(uvw.x,1.-uvw.x)-.3*w2+.09);let fold=.75+.25*sin(uvw.x*90.+w*20.);room=mix(room,vec3f(.42,.4,.36)*fold,cu*.8);gl=mix(gl,gl*vec3f(.8,.62,.45)*fold,cu*.7);
   if(fract(w*7.)<.16){let bl=.6+.4*step(.4,fract(uvw.y*22.));room=mix(room,vec3f(.5)*bl,.6);gl*=bl*.8;}
   s.a=select(room*.55,c*.25,m==15u&&lamp>0.);s.e=gl*on*lamp*.8;s.kind=4u;s.rough=.03;s.spec=3.4;s.n=bump(s.n,q+w*9.,.55,.012);}
 case 16u{let g=fb(vec3f(q.x*14.,q.y*2.2,q.z*2.2));let k=fb(q*.8);s.a*=mix(.45,1.35,g)*mix(.7,1.2,k);s.n=bump(s.n,vec3f(q.x*2.2,q.y*.4,q.z*.4),7.,.8*lod);s.rough=.95;s.spec=.2;}
 case 17u{var g=P.xz;let row=floor(g.y/.9);g.x+=(row-2.*floor(row/2.))*.75;let d=vec2f(1.5,.9);let k=floor(g/d);let f=fract(g/d);let e=min(min(f.x,1.-f.x)*1.5,min(f.y,1.-f.y)*.9);
   s.a*=mix(.72,1.12,h2(k))*mix(.4,1.,smoothstep(.006,.03,e))*mix(.75,1.15,fb(P*1.9))*mix(.85,1.1,fb(P*21.));s.n=bump(s.n,P,5.,.3*lod);s.n=bump(s.n,P,30.,.2*lod);s.rough=.6;wetOn(&s,P,u.misc.z,.55);}
 case 27u{ // đá lát phiến dài
   var g=P.xz;let row=floor(g.y/.42);g.x+=h2(vec2f(row,7.))*3.;let wd=.62+.36*h2(vec2f(row,2.));let k=vec2f(floor(g.x/wd),row);let f=vec2f(fract(g.x/wd)*wd,fract(g.y/.42)*.42);let e=min(min(f.x,wd-f.x),min(f.y,.42-f.y));let ed=smoothstep(.002,.02,e+(.5-fb(P*9.))*.012);
   s.a*=mix(.66,1.18,h2(k))*mix(.28,1.,ed)*mix(.72,1.18,fb(P*2.3))*mix(.8,1.14,fb(P*24.));let gx=(f.x/wd-.5);let gy=(f.y/.42-.5);s.n=normalize(s.n+vec3f(sign(gx)*pow(abs(gx)*2.,10.),0.,sign(gy)*pow(abs(gy)*2.,6.))*.35*lod+(vec3f(h2(k+3.),0.,h2(k+9.))-vec3f(.5,0.,.5))*.05);s.n=bump(s.n,P,26.,.2*lod);s.rough=.5;s.spec=1.2;wetOn(&s,P,u.misc.z,.6);}
 case 23u{s.a*=mix(.7,1.2,fb(P*.5))*mix(.65,1.3,fb(P*48.))*mix(.85,1.05,fb(P*6.));let ck=abs(fb(vec3f(P.x*.7,1.,P.z*.7))-.5);s.a*=mix(.8,1.,smoothstep(0.,.004,ck));s.n=bump(s.n,P,55.,.35*lod);s.rough=.8;wetOn(&s,P,u.misc.z,.5);}
 case 24u{s.a*=mix(.85,1.08,fb(q*3.))*(.94+.06*sin((q.x+q.z)*900.));s.n=bump(s.n,q*vec3f(1.,.15,1.),5.,.6);s.tr=.3;s.rough=.9;s.spec=.2;s.kind=1u;}
 case 25u{s.kind=4u;s.a=c*.4;s.rough=.02;s.spec=2.;}
 case 26u{let st=fb(vec3f(q.x*3.,q.y*.3,q.z*3.));s.a*=mix(.72,1.12,fb(q*.8))*mix(.72,1.05,smoothstep(.2,.62,st))*mix(.88,1.08,fb(q*19.));s.n=bump(s.n,q,14.,.12*lod);s.rough=.82;s.spec=.6;}
 case 28u{ // ván đứng
   let k=select(q.x,q.z,abs(n0.x)>abs(n0.z));let b=floor(k/.17);let f=abs(fract(k/.17)-.5)*2.;let g=fb(vec3f(q.x*30.,q.y*3.,q.z*30.)+b*7.);s.a*=mix(.6,1.3,h2(vec2f(b,3.)))*mix(.7,1.2,g)*mix(.22,1.,smoothstep(1.,.9,f))*mix(1.12,.82,sat(q.y*.12));s.n=bump(s.n,q*vec3f(1.,.15,1.),30.,.25*lod);s.rough=.7;}
 case 29u{ // gạch ốp tường nhỏ
   let k=select(q.x,q.z,abs(n0.x)>abs(n0.z));let r=floor(q.y/.075);let x=k/.24+.5*(r-2.*floor(r/2.));let f=vec2f(fract(x)*.24,fract(q.y/.075)*.075);let e=min(min(f.x,.24-f.x),min(f.y,.075-f.y));s.a*=mix(.82,1.12,h2(vec2f(floor(x),r)))*mix(.62,1.,smoothstep(.002,.006,e))*mix(.75,1.08,fb(vec3f(q.x*2.,q.y*.4,q.z*2.)));s.rough=.35;}
 case 18u{s.a*=mix(.75,1.2,fb(q*vec3f(22.,9.,22.)))*mix(.85,1.1,fb(q*3.));s.n=bump(s.n,q*vec3f(1.,.4,1.),24.,.35*lod);s.rough=.8;s.spec=.4;}
 case 19u{let ax=select(q.x,q.z,abs(n0.x)>abs(n0.z));let row0=floor(q.y/1.05);let wd=1.7+.9*h2(vec2f(row0,3.));var g=vec2f(ax/wd+row0*.37+h2(vec2f(row0,9.)),q.y/1.05);g+=.2*(vec2f(fb(q*.9),fb(q*.9+5.))-.5);let f=fract(g);let k=floor(g);
   let e=min(min(f.x,1.-f.x)*wd,min(f.y,1.-f.y));s.a*=mix(.62,1.25,h2(k))*mix(.25,1.,smoothstep(.0,.07,e))*mix(.75,1.2,fb(q*3.))*mix(.8,1.1,fb(q*17.));s.a=mix(s.a,vec3f(.1,.15,.05),smoothstep(.55,.8,fb(q*.35+2.))*.6);s.n=bump(s.n,q,2.2,.7*lod);s.n=bump(s.n,q,14.,.3*lod);s.rough=.85;s.spec=.5;}
 case 21u{s.a*=mix(.9,1.06,fb(q*3.));s.e=c*lamp*1.05*(.7+.5*sat(abs(dot(n0,V))));s.tr=.35;s.rough=.5;s.kind=3u;}
 case 20u{s.metal=.6;s.rough=mix(.22,.42,fb(q*5.));s.a*=mix(.75,1.1,fb(q*3.));}
 case 22u{let t=textureSampleLevel(tAt,sC,uvw,0.).rgb;s.a=t*.82;s.e=t*c.r*lamp*3.;s.a*=mix(.86,1.04,fb(q*3.));s.rough=mix(.28,.8,c.g);s.kind=3u;}
 case 31u{s.a*=mix(.55,1.05,smoothstep(.3,.5,fb(P*7.)));s.a*=mix(.8,1.1,fb(P*40.));s.rough=.6;wetOn(&s,P,u.misc.z,.5);}
 case 32u{s.a*=mix(.93,1.04,fb(q*4.));s.rough=.12;s.spec=1.5;} // sơn xe bóng
 case 120u{s.a*=mix(.7,1.12,fb(q*1.7))*mix(.85,1.08,fb(q*14.));let mo=smoothstep(.56,.74,fb(q*.8+3.));s.a=mix(s.a,vec3f(.16,.17,.12),mo*.35);s.rough=mix(.34,.6,mo);s.spec=1.3;} // ngói
 default{s.a*=mix(.88,1.08,fb(q*2.));}
 }
 return s;
}

fn basis(n:vec3f)->mat3x3f{let s=select(-1.,1.,n.z>=0.);let a=-1./(s+n.z);let b=n.x*n.y*a;return mat3x3f(vec3f(1.+s*n.x*n.x*a,s*b,-s*n.x),vec3f(b,s+n.y*n.y*a,-n.y),n);}
fn cosw(n:vec3f,r:vec2f)->vec3f{let a=r.x*2.*PI;let k=sqrt(r.y);return basis(n)*vec3f(cos(a)*k,sin(a)*k,sqrt(max(0.,1.-r.y)));}
fn ggxH(V:vec3f,n:vec3f,a:f32,r:vec2f)->vec3f{let B=basis(n);let v=V*B;let vh=normalize(vec3f(a*v.x,a*v.y,max(v.z,1e-4)));let l=vh.x*vh.x+vh.y*vh.y;let T1=select(vec3f(1,0,0),vec3f(-vh.y,vh.x,0)/sqrt(max(l,1e-12)),l>1e-7);let T2=cross(vh,T1);let R=sqrt(r.x);let ph=2.*PI*r.y;let t1=R*cos(ph);let sN2=.5*(1.+vh.z);let t2=mix(sqrt(max(0.,1.-t1*t1)),R*sin(ph),sN2);let N=t1*T1+t2*T2+sqrt(max(0.,1.-t1*t1-t2*t2))*vh;return normalize(B*vec3f(a*N.x,a*N.y,max(N.z,0.)));}
fn g1(c:f32,a:f32)->f32{return 2.*c/(c+sqrt(a*a+(1.-a*a)*c*c));}
/** Phần sáng trả về (đã nhân cos), đơn vị: khuếch tán = màu × cos. */
fn brdf(s:S,V:vec3f,L:vec3f)->vec3f{
  let nl=dot(s.n,L);let nv=max(dot(s.n,V),1e-3);
  if(s.kind==1u){let f=max(nl,0.)*(1.-s.tr)+max(-nl,0.)*s.tr*1.7+.12;let warm=mix(vec3f(1.),vec3f(1.15,1.08,.7),step(nl,0.)*.8);return s.a*f*warm;}
  if(nl<=0.){return vec3f(0);}
  let f0=mix(vec3f(.04*s.spec),s.a,s.metal);let H=normalize(V+L);let a=max(s.rough*s.rough,.004);let nh=max(dot(s.n,H),0.);let dd=nh*nh*(a*a-1.)+1.;let D=a*a/(PI*dd*dd);let F=f0+(1.-f0)*pow(1.-max(dot(V,H),0.),5.);
  let sp=F*min(D*g1(nl,a)*g1(nv,a)/(4.*nl*nv)*PI,60.);return (s.a*(1.-s.metal)*(1.-F)+sp)*nl;}

struct LS{L:vec3f,d:f32,E:vec3f};
fn light(i:u32,P:vec3f,r:vec2f)->LS{let a=lights[i*4u];let c=lights[i*4u+1u];let e1=lights[i*4u+2u];let e2=lights[i*4u+3u];
  if(e1.w<.5){let v=a.xyz-P;let d0=length(v);let z=r.y*2.-1.;let k=sqrt(max(0.,1.-z*z));var sp=vec3f(cos(r.x*2.*PI)*k,z,sin(r.x*2.*PI)*k);if(dot(sp,v)>0.){sp=-sp;}let q=a.xyz+sp*a.w;let w=q-P;let d=length(w);return LS(w/d,max(d-.01,.001),c.rgb/(d0*d0+c.w));}
  let q=a.xyz+e1.xyz*(r.x-.5)+e2.xyz*(r.y-.5);let w=q-P;let d=length(w);let L=w/d;let N=cross(e1.xyz,e2.xyz);let A=length(N);let co=dot(-L,N/A);return LS(L,d-.03,c.rgb*max(co,0.)*A/PI/(d*d+.02));}
fn lamps(P:vec3f,s:S,V:vec3f,o:vec3f)->vec3f{let n=u.res.w;if(n==0u||u.misc.x<=0.){return vec3f(0);}
  var ws=0.;var pick=LS(vec3f(0),0.,vec3f(0));var pw=0.;let M=min(14u,n);let r0=r2();let step0=f32(n)/f32(M);
  for(var k=0u;k<M;k++){let r=fract(r0+vec2f(f32(k)*.754877,f32(k)*.569840));let i=min(u32((f32(k)+r.x)*step0),n-1u);let l=light(i,P,fract(r.yx+vec2f(f32(k)*.618034,r0.x)));let w=lum(brdf(s,V,l.L)*l.E);ws+=w;if(w>0.&&fract(r0.x*7.13+f32(k)*.618034+r0.y*3.1)*ws<w){pick=l;pw=w;}}
  if(pw<=0.){return vec3f(0);}
  return brdf(s,V,pick.L)*pick.E*(ws*step0/pw)*shade1(o,pick.L,pick.d);}

fn waveN(p:vec2f,d:f32)->vec3f{var g=vec2f(0);let t=u.misc.w;for(var i=0;i<4;i++){let f=array<f32,4>(.35,1.1,3.4,9.)[i];let k=array<f32,4>(.05,.03,.014,.006)[i];let e=.12/f;let q=vec3f(p.x*f*.55,t+f32(i)*9.,p.y*f);let b=fb(q);g+=vec2f(fb(q+vec3f(e*f,0,0))-b,fb(q+vec3f(0,0,e*f))-b)/e*k;}let v=g*u.water.w;return normalize(vec3f(-v.x,1.,-v.y));}

fn path(px:vec2u)->vec3f{
  let W=vec2f(u.res.xy);let j=r2();let g=(j-.5)*1.3;let sp=(vec2f(px)+.5+g)/W;let nd=vec2f(sp.x*2.-1.,1.-sp.y*2.);
  let dir=normalize(u.X.xyz*(nd.x*u.X.w)+u.Y.xyz*(nd.y*u.Y.w+u.eye.w)-u.Z.xyz);var o=u.eye.xyz;var d=dir;
  if(u.misc2.z>0.){let r=r2();let a=r.x*2.*PI;let ff=o+dir*(u.misc2.w/dot(dir,-u.Z.xyz));o+=(u.X.xyz*cos(a)+u.Y.xyz*sin(a))*sqrt(r.y)*u.misc2.z;d=normalize(ff-o);}
  var T=vec3f(1);var C=vec3f(0);var specular=true;var rough0=0.;let idx=px.y*u.res.x+px.x;
  for(var b=0u;b<u.tile.w;b++){
    let h=trace(o,d,1e6,false,false);let miss=h.tri==0xffffffffu;
    if(b==0u){
      // sương và vệt nắng trên đường nhìn
      let D=min(h.t,3e4);let rs=r2();
      if(u.vol.x>0.||u.vol.w>0.){let far=min(D,u.vol.y);let tt=far*rs.x;let p=o+d*tt;let den=exp(-max(p.y-u.fog.z,0.)*u.vol.z)*(.45+1.1*fb(p*.12+2.));
        if(u.vol.x>0.){let c=max(dot(d,u.sun.xyz),0.);C+=u.sunC.rgb*u.vol.x*den*far/u.vol.y*(.07+.34*pow(c,3.))*shade1(p,u.sun.xyz,1e5);}
        if(u.vol.w>0.&&u.res.w>0u&&u.misc.x>0.){let n=f32(u.res.w);let i=min(u32(rs.y*n),u.res.w-1u);let l=light(i,p,r2());C+=min(l.E*n,vec3f(60.))*u.vol.w*den*far*shade1(p,l.L,l.d);}}
      if(!miss){let hf=exp(-max(.5*(o.y+o.y+d.y*D)-u.fog.z,0.)*u.fog.y);let f=1.-exp(-D*u.fog.x*hf);let fc=mix(u.haze.rgb,sky(normalize(vec3f(d.x,abs(d.y)*.3+.02,d.z))),.35)+u.sunC.rgb*u.hor.w*.05*pow(max(dot(d,u.sun.xyz),0.),5.);C+=fc*f;T*=1.-f;}
    }
    if(miss){
      if(b==0u){let q=d-u.eye.w*vec3f(0);let z=dot(d,-u.Z.xyz);let w=vec2f(dot(d,u.X.xyz)/z/u.X.w,(dot(d,u.Y.xyz)/z-u.eye.w)/u.Y.w)*.5+.5;C+=T*textureSampleLevel(tBg,sC,vec2f(w.x,1.-w.y),0.).rgb;aov[idx*2u]+=vec4f(1,1,1,0);}
      else{C+=T*min(env(d),vec3f(6.));}
      break;
    }
    let i3=h.tri*3u;let i6=h.tri*6u;let A=tri[i3];let B=tri[i3+1u];let D=tri[i3+2u];let w=vec3f(1.-h.uv.x-h.uv.y,h.uv.x,h.uv.y);
    let m0=inst[h.ins*3u];let m1=inst[h.ins*3u+1u];let q=A.xyz*w.x+B.xyz*w.y+D.xyz*w.z;let P=o+d*h.t;
    var nl=unpack4x8snorm(bitcast<u32>(A.w)).xyz*w.x+unpack4x8snorm(bitcast<u32>(B.w)).xyz*w.y+unpack4x8snorm(bitcast<u32>(D.w)).xyz*w.z;var gl=cross(B.xyz-A.xyz,D.xyz-A.xyz);
    nl=vec3f(nl.x*m1.x+nl.z*m1.y,nl.y,-nl.x*m1.y+nl.z*m1.x);gl=vec3f(gl.x*m1.x+gl.z*m1.y,gl.y,-gl.x*m1.y+gl.z*m1.x);
    let c0=unpack4x8unorm(att[i6]);let col=c0.rgb*w.x+unpack4x8unorm(att[i6+1u]).rgb*w.y+unpack4x8unorm(att[i6+2u]).rgb*w.z;let m=u32(c0.a*255.+.5);
    var ng=normalize(gl);if(dot(ng,d)>0.){ng=-ng;}var n=normalize(nl+ng*1e-4);let V=-d;var id=0u;var uvw:vec2f;let k0=att[i6+3u];let k1=att[i6+4u];let k2=att[i6+5u];
    if(m==22u){uvw=unpack2x16unorm(k0)*w.x+unpack2x16unorm(k1)*w.y+unpack2x16unorm(k2)*w.z;}else{id=k0>>16u;uvw=unpack4x8unorm(k0).xy*w.x+unpack4x8unorm(k1).xy*w.y+unpack4x8unorm(k2).xy*w.z;}
    if(m!=1u&&m!=2u){if(dot(n,ng)<0.){n=-n;}}
    let cc=pow(col,vec3f(2.2))*m1.z;
    var s=surf(m,cc,n,q,P,uvw,id,h.ins,V,h.t+f32(b)*60.,ng);
    if(s.kind!=1u&&dot(s.n,V)<.02){s.n=normalize(s.n+V*(.04-dot(s.n,V)));}
    if(s.kind==2u){s.n=waveN(P.xz,h.t);}
    s.a=clamp(s.a,vec3f(0),vec3f(.93));
    if(b==0u){aov[idx*2u]+=vec4f(select(s.a,vec3f(1),s.kind==2u),clamp(u.sunC.w/h.t,0.,1.));aov[idx*2u+1u]+=vec4f(s.n.xy,select(select(0.,-1.,m==22u),1.,m==6u),select(0.,1.,m==1u||m==2u));}
    // vật tự sáng: đèn đã được lấy mẫu trực tiếp nên không cộng lại ở lượt dội
    if(specular||s.kind!=3u){C+=T*s.e*select(1.,.5,b>0u&&s.kind==4u);}
    let O=P+ng*(2e-3+h.t*2e-5);
    if(s.kind==2u){ // nước
      let F=clamp((.03+.97*pow(1.-max(dot(s.n,V),0.),4.))*1.1+u.zen.w,0.,.96);let r=r2();
      if(r.x<F){d=reflect(d,s.n);if(d.y<.01){d.y=.01;d=normalize(d);}o=O;specular=true;continue;}
      T*=u.water.rgb*3.;s.a=vec3f(1);s.n=vec3f(0,1,0);C+=T*(u.sunC.rgb*.25*shade1(O,u.sun.xyz,1e5));let e=cosw(s.n,r2());d=e;o=O;specular=false;continue;
    }
    // nắng
    let rs=r2();let al=u.sun.w*sqrt(rs.x);let sb=basis(u.sun.xyz);let sd=normalize(u.sun.xyz+(sb[0]*cos(rs.y*2.*PI)+sb[1]*sin(rs.y*2.*PI))*al);
    var add=vec3f(0);let fs=brdf(s,V,sd);let leaf=s.kind==1u;let Ol=P-d*(1e-3+h.t*1e-5);let OO=select(O,Ol,leaf);
    if(lum(fs)>1e-4&&(leaf||dot(ng,sd)>0.)){add+=fs*u.sunC.rgb*shade1(select(OO,P+sd*2e-3,leaf),sd,1e5);}
    add+=lamps(P,s,V,OO);
    if(b>0u){let l=lum(add);if(l>5.){add*=5./l;}}
    C+=T*add;
    // hướng dội tiếp
    let f0=mix(vec3f(.04*s.spec),s.a,s.metal);let nv=max(dot(s.n,V),1e-3);let Fr=f0+(max(vec3f(1.-s.rough),f0)-f0)*pow(1.-nv,5.);let ps=select(clamp(lum(Fr)/(lum(Fr)+lum(s.a)*(1.-s.metal)+1e-4),.03,.97),0.,leaf||(b>=2u&&s.rough>.4));let r=r2();let rx=r2();
    if(rx.x<ps){let a=max(s.rough*s.rough,1e-3);let H=ggxH(V,s.n,a,r);d=reflect(-V,H);let nl2=dot(s.n,d);if(nl2<=0.||dot(ng,d)<=0.){break;}let F=f0+(1.-f0)*pow(1.-max(dot(V,H),0.),5.);T*=F*g1(nl2,a)/ps;specular=s.rough<.3;o=O;}
    else{var nn=s.n;var kT=s.a;if(leaf){if(rx.y<s.tr){nn=-nn;kT*=vec3f(1.15,1.08,.75);}kT*=1.02;}else{kT*=(1.-s.metal)*(1.-Fr);}
      d=cosw(nn,r);if(!leaf&&dot(ng,d)<=0.){d=normalize(d-2.*dot(ng,d)*ng);}T*=kT/(1.-ps);specular=false;o=select(O,P+d*2e-3,leaf);}
    let mx=max(T.x,max(T.y,T.z));if(mx<.02){break;}if(b>1u){let q2=min(.95,mx+.1);if(r2().x>q2){break;}T/=q2;}
  }
  let l=lum(C);if(l>40.){C*=40./l;}if(!(l<1e9)){return vec3f(0);}return C;
}
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) g:vec3u){
  let px=g.xy+vec2u(0,u.tile.x);if(px.x>=u.res.x||px.y>=min(u.res.y,u.tile.x+u.tile.y)){return;}
  let i=px.y*u.res.x+px.x;seed=hu(i*0x9e3779b1u+17u);sidx=u.tile.z;dim=0u;let c=path(px);if(!bad(c)){acc[i]+=vec4f(c,1.);}
}

// ---- mây ----
@group(1) @binding(0) var outT:texture_storage_2d<rgba16float,write>;
struct K{mode:vec4u,F:vec4f};@group(1) @binding(1) var<uniform> k:K; @group(1) @binding(2) var<storage,read_write> skA:array<vec4f>;
const CL0=vec3f(-16000.,700.,1500.);const CL1=vec3f(16000.,6500.,18500.);
fn cden(p:vec3f,fine:bool)->f32{let c=(p-CL0)/(CL1-CL0);if(any(c<vec3f(0))||any(c>vec3f(1))){return 0.;}let b=textureSampleLevel(tCl,sC,c,0.).r;if(b<=.01){return 0.;}
  var e=bil(p*.0011)*.62+bil(p*.0027+3.)*.38;var d=b*1.7-1.28+e*1.2;if(fine){d+=(bil(p*.0067+1.7)-.5)*.62+(bil(p*.0172)-.5)*.34+(n3(p*.05)-.5)*.10;}return clamp(d*2.6,0.,1.);}
fn stars(d:vec3f)->vec3f{let s=d*190.;let id=floor(s);let f=fract(s)-.5;let r=h2(id.xy+id.z*17.3);let b=step(.982,r)*smoothstep(.34,0.,length(f))*pow(fract(r*97.),4.)*3.2;let bd=exp(-pow(dot(d,normalize(vec3f(.55,.5,-.35)))*2.6,2.));let nb=fb(d*9.+3.)*fb(d*21.);
  var c=mix(vec3f(.7,.82,1.),vec3f(1.,.85,.7),fract(r*311.))*b*smoothstep(.02,.22,d.y)*(1.+bd*2.);c+=vec3f(.05,.07,.15)*bd*nb*2.6*smoothstep(0.,.3,d.y);
  let md=dot(d,u.moon.xyz);let mo=smoothstep(.99985,.99989,md);c=mix(c,vec3f(1.,.95,.84)*2.3*mix(.62,1.08,fb(d*85.)),mo);c+=vec3f(.8,.86,1.)*(pow(max(md,0.),1400.)*.35+pow(max(md,0.),90.)*.07);return c*u.moon.w;}
fn skyFull(d:vec3f,j:f32)->vec4f{
  var c=sky(d);if(u.moon.w>0.){c+=stars(d);}else{let s=dot(d,u.sun.xyz);c+=u.sunC.rgb*smoothstep(.99965,.9998,s)*9.*u.hor.w;}
  if(d.y<.004){return vec4f(c,1.);}
  let Fw=k.F.xyz;let Rt=vec3f(-Fw.z,0.,Fw.x);
  // mây ti mỏng trên cao
  if(u.cirrus.x>0.){let q=d.xz/max(d.y,.03);let v=vec2f(dot(vec3f(q.x,0.,q.y),Rt),dot(vec3f(q.x,0.,q.y),Fw));let w=fb(vec3f(v*vec2f(.55,1.5)+u.cirrus.y,2.));let f=fb(vec3f(v*vec2f(1.6,7.)+w*4.,9.));let a=smoothstep(.47,.8,w)*smoothstep(.25,.8,f)*u.cirrus.x*smoothstep(.03,.2,d.y);c=mix(c,u.clit.rgb*.62+u.hor.rgb*.25,a);}
  let ld=vec3f(dot(u.sun.xyz,Rt),u.sun.y,dot(u.sun.xyz,Fw));var r=vec3f(dot(d,Rt),d.y,dot(d,Fw));let back=r.z<0.;r.z=abs(r.z)+1e-4;let L=select(ld,vec3f(ld.x,ld.y,-ld.z),back);
  let iv=1./r;let ta=CL0*iv;let tb=CL1*iv;let t0=max(max(min(ta.x,tb.x),min(ta.y,tb.y)),max(min(ta.z,tb.z),0.));let t1=min(min(max(ta.x,tb.x),max(ta.y,tb.y)),min(max(ta.z,tb.z),40000.));if(t1<=t0||u.clit.w<=0.){return vec4f(c,1.);}
  var T=1.;var S3=vec3f(0);let N=110;let st=(t1-t0)/f32(N);var t=t0+st*j;
  for(var i=0;i<N;i++){let p=r*t;let den=cden(p,true);if(den>.004){var sh=0.;var q=p;var ls=90.;for(var z=0;z<7;z++){q+=L*ls;sh+=cden(q,z<3)*ls;ls*=1.55;}
      let co=max(dot(r,L),0.);let lt=exp(-sh*.0062)*(.72+1.5*pow(co,9.))+exp(-sh*.0012)*.34;let hh=(p.y-CL0.y)/3600.;let am=u.cshade.rgb*mix(.62,1.3,sat(hh))*(1.-.35*den);
      var e=u.clit.rgb*lt*(1.-.45*exp(-den*3.))+am;e=mix(e,mix(u.hor.rgb,u.haze.rgb,.4)*1.08,sat(1.-exp(-t/26000.))*.75);let a=1.-exp(-den*st*.0085);S3+=T*a*e;T*=1.-a;if(T<.01){break;}}t+=st;}
  let hz=smoothstep(.0,.05,d.y);return vec4f(mix(c,S3+c*T,hz),1.);
}
@compute @workgroup_size(8,8) fn skyMain(@builtin(global_invocation_id) g:vec3u){
  let R=k.mode.yz;if(g.x>=R.x||g.y>=R.y){return;}let i=g.y*R.x+g.x;seed=hu(i*77u+5u);sidx=k.mode.w;dim=0u;let j=r2();let e=r2();var d:vec3f;let s=(vec2f(g.xy)+e)/vec2f(R);
  if(k.mode.x==0u){let nd=vec2f(s.x*2.-1.,1.-s.y*2.);d=normalize(u.X.xyz*(nd.x*u.X.w)+u.Y.xyz*(nd.y*u.Y.w+u.eye.w)-u.Z.xyz);}
  else{let y=1.-s.y;let a=(s.x-.5)*2.*PI;let q=sqrt(max(0.,1.-y*y));d=vec3f(sin(a)*q,y,-cos(a)*q);}
  let v=skyA(i,skyFull(d,j.x));textureStore(outT,vec2i(g.xy),v);
}
fn skyA(i:u32,c:vec4f)->vec4f{skA[i]+=c;return vec4f(skA[i].rgb/skA[i].a,1.);}
`;

/** Khối mây tích: mỗi cụm [góc lệch so với hướng nhìn (độ), khoảng cách km, rộng km, cao km]. */
function cloudVolume(cl) {
  const X = 320, Y = 96, Z = 160, D = new Uint8Array(X * Y * Z), R = rng(cl.seed ?? 5), lo = [-16, 0.7, 1.5], sz = [32, 5.8, 17], dim = [X, Y, Z], F = new Float32Array(D.length);
  const blob = (c, r, sy = 0.86) => {
    const a = [0, 1, 2].map((i) => Math.max(0, Math.floor(((c[i] - r - lo[i]) / sz[i]) * dim[i]))), b = [0, 1, 2].map((i) => Math.min(dim[i] - 1, Math.ceil(((c[i] + r - lo[i]) / sz[i]) * dim[i])));
    for (let k = a[2]; k <= b[2]; k++) for (let j = a[1]; j <= b[1]; j++) for (let i = a[0]; i <= b[0]; i++) { const x = lo[0] + ((i + 0.5) / X) * sz[0] - c[0], y = (lo[1] + ((j + 0.5) / Y) * sz[1] - c[1]) / sy, z = lo[2] + ((k + 0.5) / Z) * sz[2] - c[2], q = 1 - (x * x + y * y + z * z) / (r * r); if (q > 0) { const o = (k * Y + j) * X + i; F[o] = 1 - (1 - F[o]) * (1 - q * 0.9); } }
  };
  for (const [az, dist, w, h, base = 1.15] of cl.list) {
    const cx = Math.sin((az * Math.PI) / 180) * dist, cz = Math.cos((az * Math.PI) / 180) * dist, n = Math.round(26 + w * 16), peaks = Array.from({ length: 2 + Math.round(w) }, () => [(R() - 0.5) * 0.85, 0.55 + 0.45 * R(), 0.16 + 0.16 * R()]);
    for (let i = 0; i < n; i++) { const u = (R() + R() + R()) / 1.5 - 1, v = (R() + R()) - 1; let H = 0; for (const [p, q, s] of peaks) H = Math.max(H, q * Math.exp(-(((u / 2 - p) / s) ** 2))); H = Math.max(0.12, H) * h * (1 - 0.5 * v * v); const y = Math.pow(R(), 0.85) * H, r = lerp(0.3, 0.17, y / h) * Math.min(2.2, 0.45 * w + 0.5) * (0.7 + 0.6 * R()); const c = [cx + (u * w) / 2 * (1 - 0.35 * y / h), base + 0.15 + y, cz + v * w * 0.28]; blob(c, r * 0.9);
      for (let a = 0; a < 7; a++) { const d = rdir(R); d[1] = Math.abs(d[1]) * 0.9 - 0.15; const r2 = r * (0.34 + 0.22 * R()), c2 = add(c, d, r * 0.82); blob(c2, r2); for (let b = 0; b < 3; b++) { const e = rdir(R); e[1] = Math.abs(e[1]) - 0.2; blob(add(c2, add(e, d, 0.6), r2 * 0.75), r2 * (0.4 + 0.2 * R())); } } }
  }
  for (let j = 0; j < Y; j++) { const y = lo[1] + ((j + 0.5) / Y) * sz[1]; const f = smooth(1.02, 1.24, y); for (let k = 0; k < Z; k++) for (let i = 0; i < X; i++) { const o = (k * Y + j) * X + i; if (F[o] > 0) D[o] = clamp(F[o] * f) * 255; } }
  return { D, X, Y, Z };
}
let _noise; function noiseVolume() {
  if (_noise) return _noise; const S = 64, D = new Uint8Array(S * S * S * 4), R = rng(99);
  const layer = (C) => { const P = Array.from({ length: C * C * C }, () => [R(), R(), R()]); return (x, y, z) => { const X = x * C, Y = y * C, Z = z * C, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z); let m = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const p = P[(((k + c + C) % C) * C + ((j + b + C) % C)) * C + ((i + a + C) % C)], dx = i + a + p[0] - X, dy = j + b + p[1] - Y, dz = k + c + p[2] - Z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } return 1 - Math.min(1, Math.sqrt(m) * 0.95); }; };
  const a = layer(8), b = layer(16), c = layer(32);
  for (let k = 0, o = 0; k < S; k++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++, o += 4) { const x = (i + 0.5) / S, y = (j + 0.5) / S, z = (k + 0.5) / S; D[o] = R() * 255; D[o + 1] = (a(x, y, z) * 0.6 + b(x, y, z) * 0.27 + c(x, y, z) * 0.13) * 255; D[o + 3] = 255; }
  return (_noise = { D, S });
}

const PT_CODE = PT_WGSL.replace(/ case 19u\{(.*(?:\n.*?)*?)s\.rough=\.85;s\.spec=\.5;\}\n/, (m, b) => m + ' case 33u{' + b.replace(/\bq\b/g, '(q*2.3)') + 's.rough=.85;s.spec=.5;}\n'); // 33: đá xây cỡ nhỏ
const GPU = {}; // thiết bị dùng chung giữa các cảnh
async function gpu() {
  if (GPU.d) return GPU; const a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }); if (!a) throw new Error('máy không có WebGPU');
  const l = a.limits, d = await a.requestDevice({ requiredLimits: { maxStorageBufferBindingSize: l.maxStorageBufferBindingSize, maxBufferSize: l.maxBufferSize, maxStorageBuffersPerShaderStage: Math.min(10, l.maxStorageBuffersPerShaderStage) } });
  GPU.err = []; d.addEventListener('uncapturederror', (e) => GPU.err.push(e.error.message)); d.lost.then((i) => GPU.err.push('mất thiết bị: ' + i.message));
  const mod = d.createShaderModule({ code: PT_CODE }), info = await mod.getCompilationInfo(), bad = info.messages.filter((m) => m.type === 'error'); if (bad.length) throw new Error(bad.slice(0, 6).map((m) => `dòng ${m.lineNum}:${m.linePos} ${m.message}\n${PT_CODE.split('\n')[m.lineNum - 1].slice(Math.max(0, m.linePos - 60), m.linePos + 60)}`).join('\n'));
  const V = GPUShaderStage.COMPUTE, buf = (b, type) => ({ binding: b, visibility: V, buffer: { type } }), tx = (b, dim = '2d') => ({ binding: b, visibility: V, texture: { sampleType: 'float', viewDimension: dim } }), sm = (b) => ({ binding: b, visibility: V, sampler: {} });
  const g0 = d.createBindGroupLayout({ entries: [buf(0, 'uniform'), ...[1, 2, 3, 4, 5].map((b) => buf(b, 'read-only-storage')), buf(6, 'storage'), buf(7, 'storage'), tx(8, '3d'), sm(9), tx(10), tx(11), tx(12), sm(13), tx(14, '3d')] });
  const g1 = d.createBindGroupLayout({ entries: [{ binding: 0, visibility: V, storageTexture: { access: 'write-only', format: 'rgba16float' } }, buf(1, 'uniform'), buf(2, 'storage')] });
  const pl = (g, e) => d.createComputePipelineAsync({ layout: d.createPipelineLayout({ bindGroupLayouts: g }), compute: { module: mod, entryPoint: e } });
  Object.assign(GPU, { d, g0, g1, main: await pl([g0], 'main'), sky: await pl([g0, g1], 'skyMain') });
  return GPU;
}

/** Đưa hình học của một cảnh lên card đồ họa; dùng lại cho cả ngày và đêm. */
async function uploadScene(build) {
  const { d } = await gpu(); const items = build.items.map((it) => (it instanceof Mesh ? { mesh: it, list: [[0, 0, 0, 0, 1, 1]] } : it)).filter((it) => it.mesh.k && it.list.length);
  if (build.water) { const sea = new Mesh(), k = build.waterSize ?? 400; sea.quad([-k, 0, k], [k, 0, k], [k, 0, -k], [-k, 0, -k], [0.02, 0.06, 0.07], MAT.WATER); items.push({ mesh: sea, list: [[0, 0, 0, 0, 1, 1]], noShadow: true }); }
  const meshes = [...new Set(items.map((i) => i.mesh))]; let nT = 0; for (const m of meshes) nT += m.k / 3;
  const T = new Float32Array(nT * 12), TU = new Uint32Array(T.buffer), A = new Uint32Array(nT * 6), trees = []; let tb = 0;
  for (const m of meshes) {
    const n = m.k / 3, bb = new Float32Array(n * 6), f = m.f, B = new Uint32Array(m.b.buffer, 0, m.k * 2);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const a = f[i * 9 + k], b = f[i * 9 + 3 + k], c = f[i * 9 + 6 + k]; bb[i * 6 + k] = Math.min(a, b, c); bb[i * 6 + 3 + k] = Math.max(a, b, c); }
    const t = buildBVH(bb, n); m._box = new Float32Array(t.nodes.buffer, 0, 8).slice();
    for (let i = 0; i < n; i++) { const q = t.order[i], o = (tb + i) * 12, p = (tb + i) * 6; for (let v = 0; v < 3; v++) { const s = q * 3 + v; T[o + v * 4] = f[s * 3]; T[o + v * 4 + 1] = f[s * 3 + 1]; T[o + v * 4 + 2] = f[s * 3 + 2]; TU[o + v * 4 + 3] = B[s * 2]; A[p + v] = B[s * 2 + 1]; A[p + 3 + v] = m.uv[s]; } }
    trees.push({ m, t, tb }); tb += n; await new Promise((r) => setTimeout(r));
  }
  const I = []; let tris = 0; for (const it of items) for (const q of it.list) { I.push([it, q]); tris += it.mesh.k / 3; }
  const ib = new Float32Array(I.length * 6); I.forEach(([it, q], i) => { const b = it.mesh._box, c = Math.cos(q[3] ?? 0), s = Math.sin(q[3] ?? 0), k = q[4] ?? 1; for (let a = 0; a < 3; a++) { ib[i * 6 + a] = Infinity; ib[i * 6 + 3 + a] = -Infinity; } for (let e = 0; e < 8; e++) { const x = b[e & 1 ? 4 : 0], y = b[e & 2 ? 5 : 1], z = b[e & 4 ? 6 : 2], p = [q[0] + (x * c + z * s) * k, q[1] + y * k, q[2] + (-x * s + z * c) * k]; for (let a = 0; a < 3; a++) { ib[i * 6 + a] = Math.min(ib[i * 6 + a], p[a]); ib[i * 6 + 3 + a] = Math.max(ib[i * 6 + 3 + a], p[a]); } } });
  const top = buildBVH(ib, I.length, 1); let nn = top.used; for (const t of trees) { t.root = nn; nn += t.t.used; }
  const N = new Uint32Array(nn * 8); N.set(top.nodes); for (const t of trees) { const s = t.t.nodes, o = t.root * 8; N.set(s, o); for (let i = 0; i < t.t.used; i++) N[o + i * 8 + 3] += N[o + i * 8 + 7] ? t.tb : t.root; }
  const IF = new Float32Array(I.length * 12), IU = new Uint32Array(IF.buffer), root = new Map(trees.map((t) => [t.m, t.root]));
  for (let i = 0; i < I.length; i++) { const [it, q] = I[top.order[i]]; IF.set([q[0], q[1], q[2], q[4] ?? 1, Math.cos(q[3] ?? 0), Math.sin(q[3] ?? 0), q[5] ?? 1, 0], i * 12); IU[i * 12 + 8] = root.get(it.mesh); IU[i * 12 + 9] = (it.noShadow ? 1 : 0) | (it.when === 'night' ? 2 : it.when === 'day' ? 4 : 0); }
  const sb = (a) => { const b = d.createBuffer({ size: Math.max(64, a.byteLength), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }); for (let o = 0; o < a.byteLength; o += 1 << 26) d.queue.writeBuffer(b, o, a.buffer, a.byteOffset + o, Math.min(1 << 26, a.byteLength - o)); return b; };
  build.tris = tris; build.uniq = nT; build.gpu = { nodes: sb(N), tri: sb(T), att: sb(A), inst: sb(IF) };
  const at = build.atlas ?? new OffscreenCanvas(4, 4); if (!build.atlas) at.getContext('2d').fillRect(0, 0, 4, 4);
  const tA = d.createTexture({ size: [at.width, at.height], format: 'rgba8unorm-srgb', usage: 4 | 2 | 16 }); d.queue.copyExternalImageToTexture({ source: at }, { texture: tA }, [at.width, at.height]); build.gpu.atlas = tA;
  for (const m of meshes) { m.f = m.b = m.uv = null; } build.items = null;
}

async function renderScene(build, light, { W = 1920, H = 1200, spp = 256, bounces = 6, raw = false } = {}) {
  const { d, g0, g1, main, sky } = await gpu(); GPU.err.length = 0; if (!build.gpu) await uploadScene(build); const G = build.gpu;
  const cam = { shift: 0, dof: 0, ...build.cam, ...(light.cam ?? {}) }, th = Math.tan((cam.fov * Math.PI) / 360), Zv = norm(sub(cam.eye, cam.at)), Xv = norm(cross([0, 1, 0], Zv)), Yv = cross(Zv, Xv);
  const L = { fog: 0.0012, fogH: 0.012, vol: 0, volFar: 80, volH: 0.03, volLamp: 0, glow: 1, exp: 1, sat: 1.07, con: 0.35, bloom: 0.3, ray: 0.1, paint: 0.35, lamp: 0, rip: 1, wet: 0, tint: [1, 1, 1], shadowTint: [0, 0, 0], bloomTh: 1.1, water: [0.02, 0.06, 0.07], cirrus: 0.5, soft: 0.009, clamp: 1, lit: 0.5, ...light };
  const az = (L.sun[0] * Math.PI) / 180, el = (L.sun[1] * Math.PI) / 180, sd = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)], mo = norm(L.moon ?? [0.3, 0.5, -1]);
  const cl = { seed: 5, ...(L.clouds ?? {}) }; cl.list ??= L.night ? [[-24, 9, 5, 1.1], [16, 12, 7, 1.4], [38, 8, 4, 0.9]] : [[-27, 11, 6.5, 3.6], [-6, 15, 6, 1.7], [15, 13, 7, 2.6], [33, 9, 5, 3.0], [2, 6.5, 2.2, 0.6]];
  const lights = [...(build.lights ?? []), ...(build.lamps ?? []).map((l) => ({ p: l.p, c: l.c ?? [1, 0.6, 0.28], i: (l.r ?? 1) * (L.lampK ?? 1), r: 0.25, soft: 1 })), ...(L.lights ?? [])].filter((l) => !l.night || L.night), LF = new Float32Array(Math.max(1, lights.length) * 16);
  lights.forEach((l, i) => { const c = (l.c ?? [1, 0.55, 0.22]).map((x) => x * (l.i ?? 1)); if (l.e1) LF.set([...l.p, 0, ...c, 0, ...l.e1, 1, ...l.e2, 0], i * 16); else LF.set([...l.p, l.r ?? 0.12, ...c, l.soft ?? 0.02], i * 16); });
  const UB = new ArrayBuffer(352), uf = new Float32Array(UB), uu = new Uint32Array(UB); let o = 0; const put = (a, w = 0) => { uf.set([a[0], a[1], a[2], w], o); o += 4; };
  put(cam.eye, cam.shift * th); put(Xv, (th * W) / H); put(Yv, th); put(Zv); put(sd, L.soft); put(L.sunCol, build.nearest ?? 4); put(L.zen, L.reflect ?? 0.06); put(L.hor, L.glow); put(L.haze ?? L.hor);
  put([L.fog, L.fogH, L.fogY ?? 0]); put([L.vol, L.volFar, L.volH], L.volLamp); put(L.water, L.rip); put([L.lamp, L.night ? 4 : 2, L.wet], L.time ?? 3); put([build.snowy ? 1 : 0, L.lit, cam.dof], cam.focus ?? len(sub(cam.eye, cam.at)));
  uu.set([W, H, 0, lights.length], o); o += 4; const tileAt = o; uu.set([0, 0, 0, bounces], o); o += 4; put(mo, L.night ? 1 : 0); put([L.cirrus, cl.seed * 1.7, 0]); put(cl.lit ?? L.sunCol.map((x) => x * 0.42), cl.off ? 0 : 1); put(cl.shade ?? mixc(L.zen, L.hor, 0.75).map((x, i) => x * 0.6 + [0.16, 0.14, 0.11][i]));
  const UD = GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST, ub = d.createBuffer({ size: 352, usage: UD }); d.queue.writeBuffer(ub, 0, UB);
  const st = (n) => d.createBuffer({ size: n, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC }), acc = st(W * H * 16), aov = st(W * H * 32), lb = d.createBuffer({ size: LF.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }); d.queue.writeBuffer(lb, 0, LF);
  const t3 = (D, s, format, bpp) => { const t = d.createTexture({ size: s, dimension: '3d', format, usage: 4 | 2 }); d.queue.writeTexture({ texture: t }, D, { bytesPerRow: s[0] * bpp, rowsPerImage: s[1] }, s); return t; };
  const nv = noiseVolume(), cv = cloudVolume(cl), tN = t3(nv.D, [nv.S, nv.S, nv.S], 'rgba8unorm', 4), tC = t3(cv.D, [cv.X, cv.Y, cv.Z], 'r8unorm', 1);
  const t2 = (w, h) => d.createTexture({ size: [w, h], format: 'rgba16float', usage: 4 | 8 }), EW = 1536, EH = 512, tE = t2(EW, EH), tB = t2(W, H), dum = t2(1, 1);
  const lin = { magFilter: 'linear', minFilter: 'linear' }, sN = d.createSampler({ ...lin, addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' }), sC = d.createSampler({ ...lin });
  const bg = (e, b) => { const r = (x) => ({ buffer: x }), v = [r(ub), r(G.nodes), r(G.tri), r(G.att), r(G.inst), r(lb), r(acc), r(aov), tN.createView(), sN, e.createView(), b.createView(), G.atlas.createView(), sC, tC.createView()]; return d.createBindGroup({ layout: g0, entries: v.map((resource, binding) => ({ binding, resource })) }); };
  const b0 = bg(dum, dum), b1 = bg(tE, tB), Fh = norm([-Zv[0], 0, -Zv[2]]);
  for (const [mode, t, w, h, n] of [[1, tE, EW, EH, 12], [0, tB, W, H, raw ? 4 : 24]]) {
    const sb = st(w * h * 16), kb = d.createBuffer({ size: 32, usage: UD }), g = d.createBindGroup({ layout: g1, entries: [{ binding: 0, resource: t.createView() }, { binding: 1, resource: { buffer: kb } }, { binding: 2, resource: { buffer: sb } }] });
    for (let i = 0; i < n; i++) { const a = new ArrayBuffer(32); new Uint32Array(a).set([mode, w, h, i]); new Float32Array(a).set(Fh, 4); d.queue.writeBuffer(kb, 0, a); const e = d.createCommandEncoder(), p = e.beginComputePass(); p.setPipeline(sky); p.setBindGroup(0, b0); p.setBindGroup(1, g); p.dispatchWorkgroups(Math.ceil(w / 8), Math.ceil(h / 8)); p.end(); d.queue.submit([e.finish()]); await d.queue.onSubmittedWorkDone(); } sb.destroy();
  }
  // Mỗi lượt tính phải ngắn, quá 2 giây là Windows ngắt card. Lượt đầu đo từng dải 16 hàng, các lượt sau gom dải cho đủ khoảng 150 ms.
  const t0 = performance.now(), BAND = 16, NB = Math.ceil(H / BAND), cost = new Float32Array(NB);
  for (let s = 0; s < spp; s++) for (let a = 0; a < NB; ) {
    let z = a + 1, est = cost[a]; if (s) while (z < NB && est + cost[z] < 150) est += cost[z++];
    const y = a * BAND, n = Math.min(z * BAND, H) - y, t1 = performance.now(); uu.set([y, n, s, bounces], tileAt); d.queue.writeBuffer(ub, tileAt * 4, UB, tileAt * 4, 16);
    const e = d.createCommandEncoder(), p = e.beginComputePass(); p.setPipeline(main); p.setBindGroup(0, b1); p.dispatchWorkgroups(Math.ceil(W / 8), Math.ceil(n / 8)); p.end(); d.queue.submit([e.finish()]); await d.queue.onSubmittedWorkDone();
    const ms = performance.now() - t1; if (!s) cost[a] = ms; else for (let i = a; i < z; i++) cost[i] *= 0.6 + 0.4 * Math.min(3, Math.max(0.4, ms / est));
    if (GPU.err.length) throw new Error(`mẫu ${s}, dải ${a}-${z} (${Math.round(ms)} ms, dải nặng nhất ${Math.round(Math.max(...cost))} ms): ${GPU.err[0]}`);
    a = z;
  }
  const ms = performance.now() - t0;
  const read = async (b, n) => { const r = d.createBuffer({ size: n, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }), e = d.createCommandEncoder(); e.copyBufferToBuffer(b, 0, r, 0, n); d.queue.submit([e.finish()]); await r.mapAsync(1); const v = new Float32Array(r.getMappedRange().slice(0)); r.destroy(); return v; };
  const col = await read(acc, W * H * 16), av = await read(aov, W * H * 32); for (const x of [acc, aov, lb, ub, tN, tC, tE, tB, dum]) x.destroy();
  for (let i = 0; i < W * H; i++) { const k = 1 / col[i * 4 + 3]; col[i * 4] *= k; col[i * 4 + 1] *= k; col[i * 4 + 2] *= k; } for (let i = 0; i < av.length; i++) av[i] /= spp;
  const sp = [dot3(sub(L.night ? mo : sd, [0, 0, 0]), Xv), dot3(L.night ? mo : sd, Yv), -dot3(L.night ? mo : sd, Zv)], suv = sp[2] > 0 ? [sp[0] / sp[2] / ((th * W) / H) / 2 + 0.5, 0.5 - (sp[1] / sp[2] / th - cam.shift) / 2] : null;
  const dump = globalThis.DUMP && (await dumpRaw(globalThis.DUMP, col, av, W, H, L, suv, spp));
  const out = finish(col, av, W, H, L, suv, spp); out.dump = dump; out.stat = { tris: Math.round(build.tris), uniq: build.uniq, lights: lights.length, sec: ms / 1000, sun: suv }; return out;
}

/** Lưu ảnh thô (số thực 16 bit) để chỉnh lại nét vẽ mà không phải dò tia lại. */
async function dumpRaw(url, col, av, W, H, L, suv, spp) {
  const N = W * H, D = new Float16Array(N * 11); for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) D[i * 11 + k] = Math.min(6e4, col[i * 4 + k]); for (let k = 0; k < 8; k++) D[i * 11 + 3 + k] = av[i * 8 + k]; }
  const head = new TextEncoder().encode(JSON.stringify({ W, H, L, suv, spp })), b = new Blob([new Uint32Array([head.length]), head, D]); return (await fetch(url, { method: 'PUT', body: b })).ok;
}
async function refinish(url, over = {}) {
  const b = await (await fetch(url)).arrayBuffer(), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), N = h.W * h.H, D = new Float16Array(b.slice(4 + n)), col = new Float32Array(N * 4), av = new Float32Array(N * 8);
  for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) col[i * 4 + k] = D[i * 11 + k]; col[i * 4 + 3] = 1; for (let k = 0; k < 8; k++) av[i * 8 + k] = D[i * 11 + 3 + k]; }
  return finish(col, av, h.W, h.H, { ...h.L, ...over }, h.suv, h.spp);
}

const ANI_SH = [0.93, 0.98, 1.16], ANI_HI = [1.035, 1.005, 0.965];
/** Nét anime 1: gộp sáng tối thành mảng rồi quét như màu bột (chọn vùng phẳng nhất quanh mỗi điểm). Chữ trên bảng hiệu giữ nguyên. */
function paintCel(S, A, av, W, H, L) {
  const N = W * H, cel = L.cel ?? 0.5, band = L.band ?? 1.15, G = [0, 1, 2].map(() => new Float32Array(N));
  for (let i = 0; i < N; i++) {
    let r = S[0][i], g = S[1][i], b = S[2][i]; const z = av[i * 8 + 3], w = av[i * 8 + 6];
    if (z > 1e-5 && Math.abs(w) < 0.3 && cel > 0) { const la = A[0][i] * 0.25 + A[1][i] * 0.65 + A[2][i] * 0.1, l = r * 0.25 + g * 0.65 + b * 0.1, t = Math.log2(l / la + 1e-3) / band, q = Math.floor(t), fr = t - q, s = q + smooth(0.32, 0.68, fr), k = 2 ** ((s - t) * band * cel); r *= k; g *= k; b *= k; }
    G[0][i] = Math.log1p(r * 6); G[1][i] = Math.log1p(g * 6); G[2][i] = Math.log1p(b * 6);
  }
  const R0 = Math.max(1, Math.round((L.brush ?? 3) * (W / 1920))), sat = (f) => { const T = new Float64Array((W + 1) * (H + 1)); for (let y = 0; y < H; y++) { let s = 0; for (let x = 0; x < W; x++) { s += f(y * W + x); T[(y + 1) * (W + 1) + x + 1] = T[y * (W + 1) + x + 1] + s; } } return T; };
  const Q = G.map((g) => sat((i) => g[i])), V = sat((i) => { const l = G[0][i] * 0.3 + G[1][i] * 0.6 + G[2][i] * 0.1; return l * l; }), Y = sat((i) => G[0][i] * 0.3 + G[1][i] * 0.6 + G[2][i] * 0.1), O = [0, 1, 2].map(() => new Float32Array(N));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, leaf = av[i * 8 + 7], sg = Math.max(0, -av[i * 8 + 6]), sky = av[i * 8 + 3] < 1e-5, R = sky ? R0 + 1 : leaf > 0.5 ? R0 + 1 : R0, h = R >> 1; let w = 0, c0 = 0, c1 = 0, c2 = 0;
    for (let q = 0; q < 8; q++) { const bx0 = q === 0 || q === 3 || q === 6 ? -R : q === 1 || q === 5 ? -h : 0, bx1 = q === 2 || q === 4 || q === 7 ? R : q === 1 || q === 5 ? h : 0, by0 = q < 3 ? -R : q === 3 || q === 4 || q === 5 ? -h : 0, by1 = q >= 6 ? R : q === 3 || q === 4 ? h : q === 5 ? R : 0;
      const x0 = Math.max(0, x + bx0), x1 = Math.min(W, x + bx1 + 1), y0 = Math.max(0, y + by0), y1 = Math.min(H, y + by1 + 1), n = 1 / ((x1 - x0) * (y1 - y0)), a = y0 * (W + 1) + x0, b = y0 * (W + 1) + x1, c = y1 * (W + 1) + x0, d = y1 * (W + 1) + x1, m = (Y[d] - Y[b] - Y[c] + Y[a]) * n, v = Math.max(0, (V[d] - V[b] - V[c] + V[a]) * n - m * m), k = 1 / (1e-3 + v * 60) ** 3;
      w += k; c0 += (Q[0][d] - Q[0][b] - Q[0][c] + Q[0][a]) * n * k; c1 += (Q[1][d] - Q[1][b] - Q[1][c] + Q[1][a]) * n * k; c2 += (Q[2][d] - Q[2][b] - Q[2][c] + Q[2][a]) * n * k; }
    const mx = (L.paintK ?? 0.82) * (1 - Math.min(1, sg * 1.5)); O[0][i] = Math.expm1(lerp(G[0][i], c0 / w, mx)) / 6; O[1][i] = Math.expm1(lerp(G[1][i], c1 / w, mx)) / 6; O[2][i] = Math.expm1(lerp(G[2][i], c2 / w, mx)) / 6;
  }
  return O;
}
/** Nét anime 2: viền mực mảnh ở chỗ gãy chiều sâu và gãy mặt; xa thì nhạt dần, lá cỏ thì rất nhẹ. */
function inkLines(av, W, H, L) {
  const N = W * H, E = new Float32Array(N), z = (i) => av[i * 8 + 3], nx = (i) => av[i * 8 + 4], ny = (i) => av[i * 8 + 5];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, c = z(i), l = i - 1, r = i + 1, u = i - W, d = i + W, m = Math.max(c, z(l), z(r), z(u), z(d)); if (m < 1e-5) continue; if (av[i * 8 + 6] > 0.3) continue;
    const dz = Math.max(Math.abs(z(l) + z(r) - 2 * c), Math.abs(z(u) + z(d) - 2 * c)) / m, dn = Math.hypot(nx(l) - nx(r), ny(l) - ny(r)) + Math.hypot(nx(u) - nx(d), ny(u) - ny(d)), lf = Math.max(av[i * 8 + 7], av[l * 8 + 7], av[r * 8 + 7], av[u * 8 + 7], av[d * 8 + 7]);
    const near = 0.25 + 0.75 * smooth(0.012, 0.09, m), e = Math.max(smooth(0.03, 0.16, dz), smooth(0.45, 1.15, dn) * 0.62) * near * (1 - 0.84 * Math.min(1, lf)); E[i] = e; }
  const O = new Float32Array(N); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; O[i] = (E[i] * 4 + (E[i - 1] + E[i + 1] + E[i - W] + E[i + W]) * 1.4) / 8; } for (let i = 0; i < N; i++) O[i] = Math.min(1, O[i]) * (L.ink ?? 0.62); return O;
}

/** Điểm hỏng (NaN, vô cực) mà để nguyên thì bước làm mờ sẽ loang thành ô đen: mượn giá trị của điểm lành bên cạnh. */
function heal(col, av, W, H) {
  const N = W * H, bad = (i) => { for (let k = 0; k < 3; k++) if (!Number.isFinite(col[i * 4 + k])) return true; for (let k = 0; k < 8; k++) if (!Number.isFinite(av[i * 8 + k])) return true; return false; };
  for (let i = 0; i < N; i++) if (bad(i)) for (const o of [-1, 1, -W, W, -2, 2, -2 * W, 2 * W]) if (i + o >= 0 && i + o < N && !bad(i + o)) { col.copyWithin(i * 4, (i + o) * 4, (i + o) * 4 + 4); av.copyWithin(i * 8, (i + o) * 8, (i + o) * 8 + 8); break; }
}

/** Khử nhiễu, tỏa sáng, chỉnh màu và xuất ảnh (chạy trên CPU). */
function finish(col, av, W, H, L, suv, spp) {
  heal(col, av, W, H);
  const N = W * H, C = [0, 1, 2].map(() => new Float32Array(N)), A = [0, 1, 2].map(() => new Float32Array(N)), lumi = new Float32Array(N);
  for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) { const a = (A[k][i] = av[i * 8 + k] + 0.03); C[k][i] = Math.log1p(Math.max(0, col[i * 4 + k]) / a); }
  // lọc theo cạnh: chỉ trộn điểm cùng hướng mặt, cùng độ sâu, sáng gần nhau
  const pass = L.denoise ?? 3; let src = C;
  for (let it = 0; it < pass; it++) {
    const st = 1 << it, dst = [0, 1, 2].map(() => new Float32Array(N)), sc = (L.dnK ?? 1) * 1.5 / Math.sqrt(spp) / (1 + it * 0.6), ic = 1 / (sc * sc * 2 + 1e-6);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, nx = av[i * 8 + 4], ny = av[i * 8 + 5], z = av[i * 8 + 3], a0 = src[0][i], a1 = src[1][i], a2 = src[2][i]; let w = 1, r0 = a0, r1 = a1, r2 = a2;
      for (let dy = -1; dy <= 1; dy++) { const yy = y + dy * st; if (yy < 0 || yy >= H) continue; for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const xx = x + dx * st; if (xx < 0 || xx >= W) continue; const j = yy * W + xx, dn = (av[j * 8 + 4] - nx) ** 2 + (av[j * 8 + 5] - ny) ** 2, dz = (av[j * 8 + 3] - z) / (z + 1e-4), c0 = src[0][j] - a0, c1 = src[1][j] - a1, c2 = src[2][j] - a2, e = dn * 30 + dz * dz * 400 + (c0 * c0 + c1 * c1 + c2 * c2) * ic; if (e > 9) continue; const q = Math.exp(-e) * (dx && dy ? 0.6 : 0.85); w += q; r0 += src[0][j] * q; r1 += src[1][j] * q; r2 += src[2][j] * q; } }
      dst[0][i] = r0 / w; dst[1][i] = r1 / w; dst[2][i] = r2 / w;
    } src = dst;
  }
  for (let k = 0; k < 3; k++) { const s = src[k], a = A[k]; for (let i = 0; i < N; i++) s[i] = Math.expm1(s[i]) * a[i]; }
  if (L.anime !== false) src = paintCel(src, A, av, W, H, L);
  // tỏa sáng: ảnh thu nhỏ rồi làm mờ nhiều cỡ
  const w4 = W >> 2, h4 = H >> 2, br = [0, 1, 2].map(() => new Float32Array(w4 * h4));
  for (let y = 0; y < h4; y++) for (let x = 0; x < w4; x++) { const c = [0, 0, 0]; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const o = (y * 4 + j) * W + x * 4 + i, l = Math.max(src[0][o], src[1][o], src[2][o]), k = smooth(L.bloomTh * 0.8, L.bloomTh * 2.2, l); for (let q = 0; q < 3; q++) c[q] += Math.min(10, src[q][o]) * k; } for (let q = 0; q < 3; q++) br[q][y * w4 + x] = c[q] / 16; }
  const box = (s, w, h, r) => { let a = s; for (let p = 0; p < 3; p++) { const b = new Float32Array(w * h), c = new Float32Array(w * h), k = 1 / (2 * r + 1); for (let y = 0; y < h; y++) { let t = 0; for (let x = -r; x <= r; x++) t += a[y * w + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { b[y * w + x] = t * k; t += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)]; } } for (let x = 0; x < w; x++) { let t = 0; for (let y = -r; y <= r; y++) t += b[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { c[y * w + x] = t * k; t += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; } } a = c; } return a; };
  const R4 = (W / 1920), g = [2, 8, 28].map((r) => br.map((s) => box(s, w4, h4, Math.max(1, Math.round(r * R4))))), rays = [0, 1, 2].map(() => new Float32Array(w4 * h4));
  if (suv && L.ray > 0) for (let y = 0; y < h4; y++) for (let x = 0; x < w4; x++) { const dx = (suv[0] * w4 - x) / 60, dy = (suv[1] * h4 - y) / 60; let px = x, py = y, w = 1; for (let i = 0; i < 60; i++) { px += dx; py += dy; if (px < 0 || py < 0 || px >= w4 || py >= h4) break; const o = (py | 0) * w4 + (px | 0); for (let q = 0; q < 3; q++) rays[q][y * w4 + x] += g[0][q][o] * w; w *= 0.962; } }
  const up = (s, x, y) => { const X = clamp(x / 4 - 0.375, 0, w4 - 1.001), Y = clamp(y / 4 - 0.375, 0, h4 - 1.001), i = X | 0, j = Y | 0, f = X - i, q = Y - j, o = j * w4 + i; return (s[o] * (1 - f) + s[o + 1] * f) * (1 - q) + (s[o + w4] * (1 - f) + s[o + w4 + 1] * f) * q; };
  const tone = (x) => { x *= L.exp; return clamp((x * (2.35 * x + 0.05)) / (x * (2.2 * x + 0.62) + 0.13)); }, img = new ImageData(W, H), px = img.data, F = [0, 1, 2].map(() => new Float32Array(N));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, c = [0, 0, 0]; for (let k = 0; k < 3; k++) c[k] = tone(src[k][i] + (up(g[0][k], x, y) * 0.4 + up(g[1][k], x, y) * 0.35 + up(g[2][k], x, y) * 0.45) * L.bloom + (up(rays[k], x, y) / 26) * L.ray);
    const l = c[0] * 0.25 + c[1] * 0.65 + c[2] * 0.1, vx = x / W - 0.5, vy = y / H - 0.5, vg = 1 - (vx * vx + vy * vy) * 0.34, m = smooth(0, 0.7, l); for (let k = 0; k < 3; k++) { if (L.anime !== false) c[k] = lerp(c[k] * ANI_SH[k], c[k] * ANI_HI[k], smooth(0.05, 0.6, l)); let v = clamp(l + (c[k] - l) * L.sat * (L.anime === false ? 1 : 1.13 + 0.1 * (1 - l))); v = L.anime === false ? lerp(v, v * v * (3 - 2 * v), L.con) : lerp(lerp(v, Math.pow(v, 0.8), 0.75 * (1 - smooth(0.05, 0.5, l))), v * v * (3 - 2 * v), L.con * 0.62); v = lerp(v + L.shadowTint[k] * (1 - l) * (1 - l), v * L.tint[k], m); F[k][i] = Math.pow(clamp(v * vg), 1 / 2.2); } }
  if (L.anime !== false) { const E = inkLines(av, W, H, L), ink = [0.13, 0.085, 0.13]; for (let i = 0; i < N; i++) { const e = E[i]; if (e > 0.004) for (let k = 0; k < 3; k++) F[k][i] = lerp(F[k][i], F[k][i] * 0.3 + ink[k] * 0.4, e); } }
  // làm nét
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, a = y ? i - W : i, b = y < H - 1 ? i + W : i, l = x ? i - 1 : i, r = x < W - 1 ? i + 1 : i; for (let k = 0; k < 3; k++) { const s = F[k], v = s[i] + (s[i] * 4 - s[a] - s[b] - s[l] - s[r]) * (L.sharp ?? 0.16); px[i * 4 + k] = clamp(v) * 255 + (h3(x, y, k) - 0.5); } px[i * 4 + 3] = 255; }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').putImageData(img, 0, 0);
  const small = (c, w) => { const s = document.createElement('canvas'); s.width = w; s.height = Math.round((w * H) / W); const t = s.getContext('2d'); t.imageSmoothingQuality = 'high'; let q = c; while (q.width > w * 2) { const h = document.createElement('canvas'); h.width = q.width >> 1; h.height = q.height >> 1; h.getContext('2d').drawImage(q, 0, 0, h.width, h.height); q = h; } t.drawImage(q, 0, 0, s.width, s.height); return s; };
  // bản đồ chiều sâu (đỏ), nước (lục), lá (lam)
  const mi = new ImageData(W, H); for (let i = 0; i < N; i++) { mi.data[i * 4] = clamp(av[i * 8 + 3]) * 255; mi.data[i * 4 + 1] = Math.max(0, av[i * 8 + 6]) * 255; mi.data[i * 4 + 2] = av[i * 8 + 7] * 255; mi.data[i * 4 + 3] = 255; }
  const mc = document.createElement('canvas'); mc.width = W; mc.height = H; mc.getContext('2d').putImageData(mi, 0, 0);
  return { img: cv.toDataURL('image/webp', L.q ?? 0.84), thumb: small(cv, 480).toDataURL('image/webp', 0.8), map: small(mc, 640).toDataURL('image/webp', 0.86) };
}
