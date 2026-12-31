// Khung cảnh 3D: ảnh dựng sẵn (scripts/scenes) cộng bản đồ độ sâu, nước và lá để cảnh có chiều sâu và chuyển động.
// Ảnh nhỏ hiện trước, ảnh nét thay sau. Máy không có WebGL hoặc tắt hoạt ảnh thì xem ảnh tĩnh.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { LandmarkId } from './lib/landmarks';

export type SceneId = LandmarkId | 'greatwall';

/** `x`: điểm nhấn theo chiều ngang (0..1), giữ trong khung khi màn hình hẹp. `fall`: thứ rơi trong gió. `rain`: đêm có mưa. */
const VIEW: Record<SceneId, { x: number; fall: [number, number, number]; round?: boolean; rain?: boolean }> = {
  yasaka: { x: 0.5, fall: [1, 0.8, 0.88] },
  honcho: { x: 0.5, fall: [1, 0.8, 0.88] },
  shibuya: { x: 0.45, fall: [1, 0.8, 0.88], rain: true },
  dotonbori: { x: 0.5, fall: [1, 0.8, 0.88] },
  yokocho: { x: 0.5, fall: [1, 0.72, 0.45] },
  kamakura: { x: 0.52, fall: [1, 0.84, 0.92] },
  otaru: { x: 0.56, fall: [1, 1, 1], round: true },
  fuji: { x: 0.62, fall: [1, 0.8, 0.88] },
  miyajima: { x: 0.5, fall: [1, 0.86, 0.8] },
  fushimi: { x: 0.5, fall: [0.95, 0.5, 0.2] },
  kinkaku: { x: 0.47, fall: [0.98, 0.5, 0.15] },
  kaminarimon: { x: 0.5, fall: [1, 0.8, 0.88] },
  tokyo: { x: 0.49, fall: [1, 0.8, 0.88] },
  osaka: { x: 0.5, fall: [1, 0.8, 0.88] },
  arashiyama: { x: 0.5, fall: [0.72, 0.86, 0.4] },
  shirakawa: { x: 0.5, fall: [1, 1, 1], round: true },
  nara: { x: 0.5, fall: [0.98, 0.7, 0.25] },
  greatwall: { x: 0.53, fall: [0.95, 0.78, 0.4] }
};

const file = (id: SceneId, name: string) => `./scenes/${id}-${name}.webp`;

/** Theo dõi một thuộc tính data-* của trang (giao diện sáng/tối, hoạt ảnh). */
function useRootData(key: 'theme' | 'motion') {
  const root = document.documentElement;
  const [v, setV] = useState(root.dataset[key]);
  useEffect(() => {
    const f = () => setV(root.dataset[key]);
    f();
    const o = new MutationObserver(f);
    o.observe(root, { attributes: true, attributeFilter: [`data-${key}`] });
    return () => o.disconnect();
  }, [root, key]);
  return v;
}

const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p,0.,1.);}';
/** Phần ảnh được thấy: phóng nhẹ để chuyển động không lộ mép. Khớp với .view > img trong styles.css. */
const ZOOM = 0.955;
const FRAG = `precision highp float;
varying vec2 v;uniform sampler2D img,map;uniform vec2 res,tilt;uniform float t,prog,night,fx,count,snow,rain;uniform vec3 fall;
float h(float n){return fract(sin(n*127.1)*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=dot(i,vec2(1.,57.));return mix(mix(h(a),h(a+1.),f.x),mix(h(a+57.),h(a+58.),f.x),f.y);}
void main(){
  // phủ kín khung, giữ điểm nhấn; phóng nhẹ để chuyển động không lộ mép ảnh
  float a=res.x/res.y,b=1.6;vec2 s=(a>b?vec2(1.,b/a):vec2(a/b,1.))*${ZOOM};
  vec2 c=vec2(clamp(fx,s.x*.5+.02,1.-s.x*.5-.02),.5),p=c+(v-.5)*s;
  // gần đi nhiều, xa đi ít
  vec2 u=p;for(int i=0;i<5;i++)u=p-tilt*(texture2D(map,u).r-.12);
  vec3 m=texture2D(map,u).rgb;
  float near=.35+m.r;
  float w=sin(t*1.7+u.x*17.+u.y*8.)*.6+sin(t*2.9+u.x*41.)*.4;
  u.x+=m.b*w*.0011*near;u.y+=m.b*w*.0004;
  float g=step(.4,m.g);
  float wy=(u.y-.5)*2.;
  u.x+=g*(sin(u.y*260.-t*1.9)*.0011+sin(u.y*97.+t*1.1)*.0009)*max(.3,wy);
  u.y+=g*sin(u.x*60.+u.y*180.+t*1.4)*.0009;
  vec3 col=texture2D(img,u).rgb;float l=dot(col,vec3(.3,.59,.11));
  // nước lấp lánh
  float sp=n2(vec2(u.x*170.,u.y*420.-t*1.2))*n2(vec2(u.x*90.+t*.8,u.y*300.));
  col+=g*smoothstep(.62,.85,sp)*l*vec3(1.,.95,.85)*.9;
  // vạt nắng (đêm: ánh đèn) đi qua cảnh
  float ray=n2(vec2((u.x+u.y*.55)*5.-t*.09,t*.05));
  col*=1.+(ray-.5)*mix(.2,.1,night);
  // sáng dần theo phần đã học hôm nay
  vec3 warm=mix(vec3(.9,.94,1.02),vec3(1.06,1.02,.97),prog);
  col*=mix(warm,vec3(1.),night);
  col+=night*smoothstep(.45,.95,l)*col*(.25*prog+.06*sin(t*2.3+u.x*9.));
  vec2 q=vec2(v.x*a,v.y);
  // mưa đêm: ba lớp vệt mảnh, lớp gần dài và nhanh hơn
  if(rain>.5)for(int i=0;i<3;i++){float k=float(i),g2=mix(95.,42.,k/2.);vec2 r=vec2((q.x+q.y*.045)*g2,q.y*(2.6-k*.55)-t*(3.1+k*.7));
    float id=floor(r.x),o=h(id+k*57.);r.y+=o*9.;float c=h(id*3.1+floor(r.y)*7.7+k);float s=smoothstep(.16,.0,abs(fract(r.x)-.5))*step(.72,c)*smoothstep(0.,.5,fract(r.y))*smoothstep(1.,.82,fract(r.y));col+=s*vec3(.62,.72,.95)*(.05+.045*k)*(.6+l);}
  // cánh hoa, lá, tuyết; đêm thành đom đóm
  for(int i=0;i<18;i++){float k=float(i);if(k>=count)break;
    float r1=h(k+1.),r2=h(k+31.),z=.55+r2*.9,sz=mix(.0085,.005,snow)*z;
    float y=fract(r1+t*(.028+.02*r2)*mix(1.,.35,night)),x=fract(h(k+77.)+t*.012*z+sin(t*(.5+r1)+k)*.03);
    vec2 d=q-vec2(x*(a+.1)-.05,y*1.1-.05);
    if(night>.5&&snow<.5){float f=.5+.5*sin(t*(1.+r1)+k*2.);col+=vec3(1.,.82,.42)*f*(exp(-dot(d,d)/(sz*sz*.12))*.9+exp(-dot(d,d)/(sz*sz*3.))*.22);}
    else{float an=t*(.7+r1)+k;d=mat2(cos(an),-sin(an),sin(an),cos(an))*d;d.y/=mix(.35+.3*abs(sin(t*1.3+k)),1.,snow);
      float e=smoothstep(sz,sz*mix(.72,.2,snow),length(d));col=mix(col,fall*mix(.86+.2*r1,.8,night),e*mix(.92,.8,snow));}
  }
  gl_FragColor=vec4(col,1.);
}`;

interface Live { progress: number; count: number }

/** Bật lớp chuyển động. Trả về hàm dọn; null = máy không chạy được. */
function animate(canvas: HTMLCanvasElement, photo: HTMLImageElement, map: HTMLImageElement, view: (typeof VIEW)[SceneId], night: boolean, live: { current: Live }): (() => void) | null {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
  [photo, map].forEach((im, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  });
  const at = (n: string) => gl.getUniformLocation(prog, n);
  gl.uniform1i(at('img'), 0);
  gl.uniform1i(at('map'), 1);
  gl.uniform1f(at('fx'), view.x);
  gl.uniform1f(at('night'), night ? 1 : 0);
  gl.uniform1f(at('snow'), view.round ? 1 : 0);
  gl.uniform1f(at('rain'), view.rain && night ? 1 : 0);
  gl.uniform3f(at('fall'), ...view.fall);
  const [uRes, uTilt, uT, uProg, uCount] = ['res', 'tilt', 't', 'prog', 'count'].map(at);

  // con trỏ hoặc độ nghiêng máy đẩy góc nhìn; không có thì tự trôi nhẹ
  let px = 0;
  let py = 0;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    px = (e.clientX / innerWidth) * 2 - 1;
    py = (e.clientY / innerHeight) * 2 - 1;
  };
  const onTilt = (e: DeviceOrientationEvent) => {
    if (e.gamma === null || e.beta === null) return;
    px = Math.max(-1, Math.min(1, e.gamma / 25));
    py = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
  };
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('deviceorientation', onTilt);

  let raf = 0;
  let visible = true;
  let last = 0;
  let x = 0;
  let y = 0;
  let p = live.current.progress;
  const start = performance.now();
  const frame = (now: number) => {
    raf = 0;
    if (!visible || document.hidden) return;
    raf = requestAnimationFrame(frame);
    if (now - last < 30) return; // ~30 hình/giây là đủ mượt và đỡ tốn pin
    last = now;
    const k = Math.min(1.5, devicePixelRatio || 1, 1600 / Math.max(1, canvas.clientWidth));
    const w = Math.round(canvas.clientWidth * k);
    const h = Math.round(canvas.clientHeight * k);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    const t = (now - start) / 1000 + 20;
    x += (px * 0.6 + Math.sin(t * 0.31) * 0.6 - x) * 0.06;
    y += (py * 0.4 + Math.sin(t * 0.23) * 0.35 - y) * 0.06;
    p += (live.current.progress - p) * 0.03;
    gl.uniform2f(uRes, w, h);
    gl.uniform2f(uTilt, x * 0.02, y * 0.014);
    gl.uniform1f(uT, t);
    gl.uniform1f(uProg, p);
    gl.uniform1f(uCount, view.rain && night ? 0 : live.current.count);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.classList.add('on');
  };
  const wake = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const io = new IntersectionObserver(([e]) => ((visible = e.isIntersecting), wake()));
  io.observe(canvas);
  document.addEventListener('visibilitychange', wake);
  wake();
  return () => {
    cancelAnimationFrame(raf);
    io.disconnect();
    document.removeEventListener('visibilitychange', wake);
    removeEventListener('pointermove', onMove);
    removeEventListener('deviceorientation', onTilt);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
}

const load = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = no;
    im.src = src;
  });

/** Ảnh nhỏ, đứng yên: dùng trong danh sách chọn. */
export function SceneThumb({ id }: { id: SceneId }) {
  const night = useRootData('theme') === 'dark';
  return <img className="scene-thumb" src={file(id, `${night ? 'night' : 'day'}-s`)} alt="" loading="lazy" />;
}

/** `progress`: phần đã học hôm nay, cảnh sáng dần. `days`: số ngày đã học, mỗi ngày thêm một cánh hoa trong gió. */
export function Scene({ id, progress = 1, days = 6, className = '' }: { id: SceneId; progress?: number; days?: number; className?: string }) {
  const night = useRootData('theme') === 'dark';
  const motion = useRootData('motion') !== 'off';
  const time = night ? 'night' : 'day';
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef<Live>({ progress, count: 0 });
  live.current = { progress: Math.min(1, Math.max(0, progress)), count: Math.min(18, 4 + days) };
  const [sharp, setSharp] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const src = file(id, time);

  // Ảnh lót canh khung đúng như lớp chuyển động (FRAG), để lúc lớp này hiện lên không bị nhòe hai hình.
  useLayoutEffect(() => {
    const el = box.current!;
    const place = () => {
      const wide = Math.min(1, el.clientWidth / Math.max(1, el.clientHeight) / 1.6);
      const half = wide * ZOOM * 0.5 + 0.02;
      const mid = Math.min(1 - half, Math.max(half, VIEW[id].x));
      el.style.setProperty('--fx', `${wide < 0.999 ? ((mid - wide / 2) / (1 - wide)) * 100 : 50}%`);
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => ro.disconnect();
  }, [id]);

  useEffect(() => {
    let stop: (() => void) | null = null;
    let gone = false;
    void (async () => {
      try {
        const photo = await load(src);
        if (gone) return;
        setSharp(src);
        if (!motion || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const map = await load(file(id, 'map'));
        if (!gone && canvas.current) stop = animate(canvas.current, photo, map, VIEW[id], night, live);
      } catch {
        /* mất mạng: giữ ảnh nhỏ */
      }
    })();
    return () => {
      gone = true;
      stop?.();
    };
  }, [src, id, night, motion]);

  return (
    <div ref={box} className={`view ${className}`} aria-hidden="true">
      <img src={file(id, `${time}-s`)} alt="" />
      {sharp === src && <img src={src} alt="" className="sharp" />}
      {motion && <canvas key={src} ref={canvas} />}
    </div>
  );
}
