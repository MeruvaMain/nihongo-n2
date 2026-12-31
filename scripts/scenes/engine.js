// Hình khối cho cảnh 3D: lưới tam giác, kiến trúc Nhật, cây cối, địa hình. Không dùng thư viện ngoài. Phần chiếu sáng ở pt.js.
'use strict';
const MAT = { PLAIN: 0, LEAF: 1, GRASS: 2, WOOD: 3, STONE: 4, TILE: 5, WATER: 6, GOLD: 7, GLOW: 8, SNOW: 9, PLASTER: 10, BARK: 11, GROUND: 12, PAINT: 13, FAR: 14, WINDOW: 15, THATCH: 16, PAVE: 17, FUR: 18, BLOCKS: 19, METAL: 20, SIGN: 22, ASPHALT: 23, CLOTH: 24, GLASS: 25, CONCRETE: 26, SETTS: 27, PLANK: 28, BRICK: 29, PANE: 30, ROADPAINT: 31, CARPAINT: 32, RUBBLE: 33 };
const hex = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const rng = (s) => () => ((s = (s + 0x6d2b79f5) | 0), (s = Math.imul(s ^ (s >>> 15), s | 1)), (s ^= s + Math.imul(s ^ (s >>> 7), s | 61)), ((s ^ (s >>> 14)) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mixc = (a, b, t) => [0, 1, 2].map((i) => lerp(a[i], b[i], t));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(...a), norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// nhiễu 2D/3D
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
function noise(x, y, z = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(i, j, k), h3(i + 1, j, k), u), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w);
}
const fbm = (x, y, o = 5, z = 0) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; z *= 2.03; a *= 0.5; } return s; };
const mount = (x, y, o = 6) => 0.5 * fbm(x, y, o) + 0.5 * Math.min(0.9, ridged(x, y, o)) * (0.35 + 0.9 * fbm(x * 0.45 + 7, y * 0.45 + 7, 3));
const ridged = (x, y, o = 6) => { let s = 0, a = 0.5, p = 1; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(noise(x, y) * 2 - 1); s += a * n * n * p; p = n; x = x * 2.05 + 31.7; y = y * 2.05 + 11.3; a *= 0.5; } return s; };

/** Lưới tam giác: vị trí, pháp tuyến, màu, chất liệu. */
class Mesh {
  constructor() { this.cap = 1 << 16; this.f = new Float32Array(this.cap * 3); this.b = new Uint8Array(this.cap * 8); this.uv = new Uint32Array(this.cap); this.q = 0; this.k = 0; this.T = null; this.stack = []; }
  v(p, n, c, m, uv = 0) {
    if (this.k >= this.cap) { this.cap *= 2; const f = new Float32Array(this.cap * 3), b = new Uint8Array(this.cap * 8); f.set(this.f); b.set(this.b); this.f = f; this.b = b; const w = new Uint32Array(this.cap); w.set(this.uv); this.uv = w; }
    const T = this.T;
    if (T) { p = [T.x + (p[0] * T.c + p[2] * T.s) * T.k, T.y + p[1] * T.k, T.z + (-p[0] * T.s + p[2] * T.c) * T.k]; n = [n[0] * T.c + n[2] * T.s, n[1], -n[0] * T.s + n[2] * T.c]; }
    const i = this.k++, B = i * 8; this.uv[i] = uv;
    this.f.set(p, i * 3);
    for (let j = 0; j < 3; j++) { this.b[B + j] = Math.round(clamp(n[j], -1, 1) * 127) & 255; this.b[B + 4 + j] = Math.round(clamp(c[j]) ** (1 / 2.2) * 255); }
    this.b[B + 7] = m;
  }
  /** Vẽ trong hệ tọa độ dời/xoay quanh trục đứng. */
  at(x, y, z, ry, fn, k = 1) {
    const P = this.T, c = Math.cos(ry), s = Math.sin(ry);
    this.stack.push(P);
    this.T = P ? { x: P.x + (x * P.c + z * P.s) * P.k, y: P.y + y * P.k, z: P.z + (-x * P.s + z * P.c) * P.k, c: P.c * c - P.s * s, s: P.s * c + P.c * s, k: P.k * k } : { x, y, z, c, s, k };
    fn(this);
    this.T = this.stack.pop();
    return this;
  }
  tri(a, b, c, col, m) { const n = norm(cross(sub(b, a), sub(c, a))); this.v(a, n, col, m); this.v(b, n, col, m); this.v(c, n, col, m); }
  /** Tứ giác a (dưới trái) → b → c → d. Mỗi tứ giác có số riêng và toạ độ mặt để tô cửa kính. */
  quad(a, b, c, d, col, m) { const n = norm(cross(sub(b, a), sub(d, a))), k = ((this.q = (this.q + 1) & 65535) << 16) >>> 0, w = [k, k | 255, k | 65535, k | 65280]; for (const [p, i] of [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [d, 3]]) this.v(p, n, col, m, w[i] >>> 0); }
  /** Tứ giác dán hình từ tấm chữ (xem kit.js). `e`: độ tự sáng 0..1, `g`: độ nhám 0..1. */
  sign(a, b, c, d, r, e = 0, g = 0.5) { const n = norm(cross(sub(b, a), sub(d, a))), P = (u, v) => ((Math.round(u * 65535) | (Math.round(v * 65535) << 16)) >>> 0), w = [P(r[0], r[3]), P(r[2], r[3]), P(r[2], r[1]), P(r[0], r[1])]; for (const [p, i] of [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [d, 3]]) this.v(p, n, [e, g, 0], 22, w[i]); return this; }
  /** Hộp: tâm đáy (x,y,z), rộng w (x), cao h, sâu d (z). `t` thu nhỏ mặt trên. */
  box(x, y, z, w, h, d, col, m = 0, t = 1) {
    const a = w / 2, b = d / 2, A = a * t, B = b * t, Y = y + h;
    const p = [[x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b], [x - A, Y, z + B], [x + A, Y, z + B], [x + A, Y, z - B], [x - A, Y, z - B]];
    for (const [i, j, k, l] of [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]]) this.quad(p[i], p[j], p[k], p[l], col, m);
    return this;
  }
  /** Mặt cong nu × nv từ fn(u,v) với u,v trong 0..1; pháp tuyến mịn. */
  grid(nu, nv, fn, col, m = 0, flip = false) {
    const P = [], N = [], C = [], e = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = fn(u, v);
      const du = sub(fn(Math.min(1, u + e), v), fn(Math.max(0, u - e), v)), dv = sub(fn(u, Math.min(1, v + e)), fn(u, Math.max(0, v - e)));
      let n = norm(cross(du, dv)); if (flip) n = n.map((x) => -x);
      P.push(p); N.push(n); C.push(typeof col === 'function' ? col(p, n, u, v) : col);
    }
    const w = nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * w + i, q = flip ? [a, a + w, a + w + 1, a, a + w + 1, a + 1] : [a, a + 1, a + w + 1, a, a + w + 1, a + w];
      for (const k of q) this.v(P[k], N[k], C[k], m);
    }
    return this;
  }
  /** Ống theo đường gấp khúc. */
  tube(pts, r, col, m = 0, seg = 8) {
    let ref = Math.abs(norm(sub(pts[1], pts[0]))[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const R = pts.map((p, i) => {
      const t = norm(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]));
      const s = norm(cross(ref, t)), q = cross(t, s); ref = q;
      const rr = Array.isArray(r) ? r[i] : r;
      return Array.from({ length: seg + 1 }, (_, k) => { const a = (k / seg) * Math.PI * 2, n = add(s.map((x) => x * Math.cos(a)), q, Math.sin(a)); return [add(p, n, rr), n]; });
    });
    const C = (i) => (typeof col === 'function' ? col(i / (pts.length - 1)) : col);
    for (let i = 0; i + 1 < R.length; i++) for (let k = 0; k < seg; k++) {
      const a = R[i][k], b = R[i][k + 1], c = R[i + 1][k + 1], d = R[i + 1][k];
      for (const [x, ci] of [[a, i], [b, i], [c, i + 1], [a, i], [c, i + 1], [d, i + 1]]) this.v(x[0], x[1], C(ci), m);
    }
    return this;
  }
  lathe(x, y, z, prof, col, m = 0, seg = 32, sx = 1, sz = 1) {
    return this.grid(seg, prof.length * 2 - 2, (u, v) => {
      const t = v * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(t)), f = t - i, a = -u * Math.PI * 2, r = lerp(prof[i][0], prof[i + 1][0], f);
      return [x + Math.cos(a) * r * sx, y + lerp(prof[i][1], prof[i + 1][1], f), z + Math.sin(a) * r * sz];
    }, col, m);
  }
  ball(x, y, z, r, col, m = 0, sy = 1, bump = 0, seed = 0, seg = 16) {
    return this.grid(seg, seg >> 1, (u, v) => {
      const a = -u * Math.PI * 2, b = (v - 0.5) * Math.PI, d = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)];
      const k = r * (1 + bump * (fbm(d[0] * 1.7 + seed + 9, d[1] * 1.7 + 9, 4, d[2] * 1.7 + 9) - 0.48) * 2);
      return [x + d[0] * k, y + d[1] * k * sy, z + d[2] * k];
    }, col, m);
  }
}

// ----- Kiến trúc Nhật -----

/** Mái dốc bốn phía: diềm w × d ở y = 0, đỉnh rw × rd ở y = h; mặt mái võng, bốn góc cong lên. */
function hipRoof(M, { w, d, h, rw, rd = 0, lift = 0.4, curve = 1.45, col, mat = MAT.TILE, thick = 0.16, under = hex('#5b3a26'), rafters = true, ridge = true, nu = 40 }) {
  const y = (u, v) => h * Math.pow(v, curve) + lift * Math.pow(Math.abs(u * 2 - 1), 4) * (1 - v) * (1 - v);
  const S = [[w, rw, d, rd, 0], [w, rw, d, rd, 2], [d, rd, w, rw, 1], [d, rd, w, rw, 3]];
  const at = (side, u, v, dy = 0) => {
    const [a0, a1, o0, o1, q] = side, al = (u - 0.5) * lerp(a0, a1, v), o = lerp(o0, o1, v) / 2, Y = y(u, v) + dy;
    return q === 0 ? [al, Y, o] : q === 1 ? [o, Y, -al] : q === 2 ? [-al, Y, -o] : [-o, Y, al];
  };
  for (const s of S) {
    M.grid(nu, 12, (u, v) => at(s, u, v), col, mat);
    M.grid(nu, 6, (u, v) => at(s, u, v * 0.7, -thick), under, MAT.WOOD, true);
    M.grid(nu, 1, (u, v) => at(s, u, 0, -thick * (1 - v)), mixc(col, [0, 0, 0], 0.35), mat === MAT.TILE ? 0 : mat);
    if (rafters) {
      const n = Math.round(s[0] / 0.42);
      for (let i = 1; i < n; i++) { const u = i / n, a = at(s, u, 0.015, -thick - 0.07), b = at(s, 0.5 + (u - 0.5) * 0.92, 0.5, -thick - 0.07); M.tube([a, b], 0.055, under, MAT.WOOD, 4); }
    }
    if (ridge) M.tube(Array.from({ length: 13 }, (_, i) => at(s, 1, i / 12, 0.05)), 0.13, mixc(col, [0, 0, 0], 0.15), 0, 6);
  }
  if (ridge && rw > 0.3) { M.box(0, h - 0.05, 0, rw + 0.3, 0.34, 0.3, mixc(col, [0, 0, 0], 0.15)); M.tube([[-rw / 2 - 0.2, h + 0.34, 0], [rw / 2 + 0.2, h + 0.34, 0]], 0.12, col, 0, 8); }
}
/** Mái hai dốc, sống mái dọc theo x. */
function gableRoof(M, { w, d, h, curve = 1.25, lift = 0.2, col, mat = MAT.TILE, thick = 0.18, wall, under = hex('#5b3a26'), ridge = true, inset = 0.5, trim }) {
  const y = (u, v) => h * Math.pow(v, curve) + lift * Math.pow(Math.abs(u * 2 - 1), 4) * (1 - v);
  for (const s of [1, -1]) {
    const f = (dy, k = 1) => (u, v) => [(u - 0.5) * w * s, y(u, v * k) + dy, (s * d * (1 - v * k)) / 2];
    M.grid(30, 12, f(0), col, mat);
    M.grid(20, 8, f(-thick, 0.99), under, MAT.WOOD, true);
    M.grid(30, 1, (u, v) => [(u - 0.5) * w * s, y(u, 0) - thick * (1 - v), (s * d) / 2], mixc(col, [0, 0, 0], 0.35), 0);
    for (const e of [0, 1]) M.tube(Array.from({ length: 11 }, (_, i) => [(e - 0.5) * w, y(e, i / 10) - thick * 0.4, (s * d * (1 - i / 10)) / 2]), thick * 0.75, trim ?? mixc(col, [0, 0, 0], 0.2), 0, 6);
  }
  if (wall) for (const e of [-1, 1]) for (let i = 0; i < 12; i++) for (const s of [-1, 1]) {
    const x = e * (w / 2 - inset), a = i / 12, b = (i + 1) / 12, p = (v) => (s * d * 0.92 * (1 - v)) / 2;
    const q = [[x, 0, p(a)], [x, 0, p(b)], [x, y(0.5, b) - 0.1, p(b)], [x, y(0.5, a) - 0.1, p(a)]];
    e * s > 0 ? M.quad(q[3], q[2], q[1], q[0], wall, MAT.PLASTER) : M.quad(q[0], q[1], q[2], q[3], wall, MAT.PLASTER);
  }
  if (ridge) { M.box(0, h - 0.08, 0, w * 0.99, 0.42, 0.34, mixc(col, [0, 0, 0], 0.12)); M.tube([[-w / 2, h + 0.4, 0], [w / 2, h + 0.4, 0]], 0.14, col, 0, 8); }
}
/** Mái chùa/lâu đài (irimoya): dưới bốn dốc, trên hai dốc có đầu hồi. */
function irimoya(M, { w, d, h, k = 0.42, lift = 0.5, col, wall = hex('#f4efe2'), ...o }) {
  const h1 = h * k, w2 = w - d * 0.42, d2 = d * 0.56;
  hipRoof(M, { w, d, h: h1, rw: w2, rd: d2, lift, col, curve: 1.2, ...o, ridge: false });
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) M.tube([[a * w / 2, lift, b * d / 2], [a * lerp(w, w2, 0.35) / 2, h1 * 0.3 + lift * 0.3, b * lerp(d, d2, 0.35) / 2], [a * w2 / 2, h1, b * d2 / 2]], 0.14, mixc(col, [0, 0, 0], 0.15), 0, 6);
  M.at(0, h1 - 0.03, 0, 0, () => gableRoof(M, { w: w2 + 0.5, d: d2 + 0.25, h: h - h1, col, wall, lift: 0.12, curve: 1.15, ...o, inset: 0.55 }));
}
/** Cổng torii cao h (mặt nhìn theo trục z). */
function torii(M, h, { col = hex('#d8401f'), black = hex('#1d1715'), dark = hex('#2b1d18'), legs = false, rope = false, plaque = true, myojin = true } = {}) {
  const w = h * 0.82, r = h * 0.045, P = MAT.PAINT;
  for (const s of [-1, 1]) {
    const foot = [(s * w) / 2 * 1.07, 0, 0], head = [(s * w) / 2, h * 0.88, 0];
    M.tube([foot, [lerp(foot[0], head[0], 0.08), h * 0.08, 0], head], [r * 1.12, r * 1.05, r * 0.92], col, P, 28);
    M.lathe(foot[0], -0.05, 0, [[r * 1.5, 0], [r * 1.5, h * 0.07], [r * 1.25, h * 0.085], [r, h * 0.085]], dark, MAT.PAINT, 28);
    if (legs) for (const z of [-1, 1]) {
      M.tube([[foot[0], 0, z * h * 0.27], [foot[0] * 0.985, h * 0.47, z * h * 0.255]], [r * 0.62, r * 0.55], col, P, 20);
      M.at(foot[0], h * 0.47, z * h * 0.255, 0, () => M.box(0, 0, 0, r * 3.1, h * 0.018, r * 3.1, black, P).box(0, h * 0.018, 0, r * 2.3, h * 0.03, r * 2.3, black, P, 0.2));
    }
    if (legs) for (const y of [0.17, 0.36]) M.box(foot[0], h * y, 0, r * 0.7, h * 0.035, h * 0.62, col, P);
    M.box((s * w) / 2, h * 0.86, 0, r * 2.9, h * 0.022, r * 2.9, black, P);
  }
  M.box(0, h * 0.665, 0, w * 1.24, h * 0.062, r * 1.15, col, P);
  for (const s of [-1, 1]) for (const q of [-1, 1]) M.box((s * w) / 2 + q * r * 1.25, h * 0.675, 0, r * 0.5, h * 0.045, r * 1.7, black, P);
  if (plaque) { M.box(0, h * 0.725, 0, w * 0.1, h * 0.15, r * 0.9, hex('#2a211c'), P); M.box(0, h * 0.735, r * 0.5, w * 0.082, h * 0.13, r * 0.1, hex('#e0b04a'), MAT.GOLD); }
  // hai thanh ngang trên cùng cong lên ở hai đầu, trên lợp mái mỏng
  const bow = (x, k) => k * h * 0.05 * Math.pow(Math.abs(x), 2.4) * (myojin ? 1 : 0);
  const beam = (y0, H, W, D, c, m, slope = 0.06) => {
    for (const [f, fl] of [[(u, v) => [(u - 0.5) * W * (1 + slope * (v - 0.5)), y0 + v * H + bow(u * 2 - 1, 1), D / 2], false], [(u, v) => [(u - 0.5) * W * (1 + slope * (v - 0.5)), y0 + v * H + bow(u * 2 - 1, 1), -D / 2], true], [(u, v) => [(u - 0.5) * W * (1 + slope / 2), y0 + H + bow(u * 2 - 1, 1), (0.5 - v) * D], false], [(u, v) => [(u - 0.5) * W * (1 - slope / 2), y0 + bow(u * 2 - 1, 1), (0.5 - v) * D], true]]) M.grid(36, 1, f, c, m, fl);
    for (const s of [-1, 1]) { const e = (v, z) => [s * 0.5 * W * (1 + slope * (v - 0.5)), y0 + v * H + bow(1, 1), z * D / 2]; s > 0 ? M.quad(e(0, 1), e(0, -1), e(1, -1), e(1, 1), c, m) : M.quad(e(1, 1), e(1, -1), e(0, -1), e(0, 1), c, m); }
  };
  beam(h * 0.88, h * 0.052, w * 1.42, r * 2.1, col, P);
  beam(h * 0.932, h * 0.05, w * 1.54, r * 2.5, col, P, 0.08);
  beam(h * 0.982, h * 0.022, w * 1.62, r * 3.4, black, P, 0.02);
}

// ----- Cây cối -----
const rdir = (R) => { const z = R() * 2 - 1, a = R() * 6.2832, s = Math.sqrt(1 - z * z); return [s * Math.cos(a), z, s * Math.sin(a)]; };
/** Một lá: hai tam giác hình thoi. `soft`: pháp tuyến nghiêng về mặt tán để khối lá sáng tối mềm. */
function leaf(M, p, dir, nrm, L, W, col, m = MAT.LEAF) {
  const s = norm(cross(dir, Math.abs(dir[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), t = norm(add(s, rngv(), 0.6));
  const a = add(p, dir, -L / 2), b = add(p, dir, L / 2), c = add(p, t, W / 2), d = add(p, t, -W / 2);
  for (const q of [a, c, b, a, b, d]) M.v(q, nrm, col, m);
}
let _lr = rng(7); const rngv = () => rdir(_lr);
function clump(M, R, c, r, n, size, cols, { sy = 0.7, soft = 0.75, center, asp = 0.62, m = MAT.LEAF, droop = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    const d = rdir(R), k = Math.cbrt(0.15 + 0.85 * R()), p = [c[0] + d[0] * r * k, c[1] + d[1] * r * sy * k, c[2] + d[2] * r * k];
    const o = norm(center ? add(norm(sub(p, center)), d, 0.8) : d), nn = norm(add(o, rdir(R), 1 - soft));
    const col = mixc(cols[(R() * cols.length) | 0], cols[(R() * cols.length) | 0], R()).map((x) => x * (0.82 + 0.36 * R()));
    const dir = norm(add(rdir(R), [0, -1, 0], droop)), L = size * (0.7 + 0.6 * R());
    leaf(M, p, dir, nn, L, L * asp, col, m);
  }
}
/** Cây phân cành: trả về lưới để nhân bản. */
function tree({ seed = 1, h = 8, r = 0.28, spread = 0.75, levels = 4, kids = 3, first = 0.32, leaves = 70, size = 0.22, clumpR = 0.95, cols, bark = hex('#4a3527'), flat = 0, bend = 0.25, sy = 0.7, asp = 0.62, soft = 0.75, droop = 0, up = 0.35 }) {
  const M = new Mesh(), R = rng(seed), tips = [];
  const grow = (p, d, L, rad, lv) => {
    const pts = [p], rs = [rad]; let q = p, dd = d; const n = 5;
    for (let i = 1; i <= n; i++) { dd = norm(add(add(dd, rdir(R), bend * 0.5), [0, 1, 0], lv ? up * 0.12 : 0.05)); if (flat && lv > 1) dd = norm([dd[0], dd[1] * (1 - flat), dd[2]]); q = add(q, dd, L / n); pts.push(q); rs.push(rad * lerp(1, 0.62, i / n)); }
    M.tube(pts, rs, (t) => bark.map((x) => x * (0.85 + 0.3 * R())), MAT.BARK, lv === 0 ? 14 : lv < 3 ? 8 : 5);
    if (lv >= levels - 2) tips.push(pts[3]);
    if (lv >= levels) { tips.push(q); return; }
    const k = kids + (R() < 0.4 ? 1 : 0), a0 = R() * 6.28;
    for (let i = 0; i < k; i++) {
      const a = a0 + (i / k) * 6.283 + (R() - 0.5) * 0.8, sp = spread * (0.75 + 0.5 * R()), side = norm(cross(dd, Math.abs(dd[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), o = cross(dd, side);
      const nd = norm(add(add(dd.map((x) => x * Math.cos(sp)), side, Math.sin(sp) * Math.cos(a)), o, Math.sin(sp) * Math.sin(a)));
      const from = i === 0 ? q : pts[Math.max(2, 5 - i)];
      grow(from, nd, L * (0.68 + 0.18 * R()), rad * 0.6, lv + 1);
    }
  };
  grow([0, -0.2, 0], norm([(R() - 0.5) * 0.2, 1, (R() - 0.5) * 0.2]), h * first, r, 0);
  const c = tips.reduce((s, p) => add(s, p, 1 / tips.length), [0, 0, 0]); c[1] -= h * 0.12;
  for (const p of tips) clump(M, R, p, clumpR * (0.75 + 0.5 * R()), leaves, size, cols, { sy, center: c, asp, soft, droop });
  M.tips = tips; return M;
}
/** Thông Nhật: thân uốn, từng tầng lá dẹt. */
function pine({ seed = 1, h = 7, cols = [hex('#2f5a34'), hex('#3f6f3c'), hex('#274a2f')], pads = 9, lean = 0.5, n = 520 }) {
  const M = new Mesh(), R = rng(seed), pts = []; let a = R() * 6.28;
  for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([Math.sin(t * 4 + a) * 0.09 * h * t + lean * t * t * h * 0.25, t * h * 0.88, Math.cos(t * 3.1 + a) * 0.07 * h * t]); }
  const bark = hex('#6b4a38'); M.tube(pts, pts.map((_, i) => h * 0.034 * (1 - i / 13)), bark, MAT.BARK, 12);
  for (let i = 0; i < pads; i++) {
    const t = 0.38 + 0.6 * (i / (pads - 1)), k = Math.min(9, Math.floor(t * 10)), b = pts[k], ang = a + i * 2.4, rr = h * (0.36 * (1.12 - t) + 0.05), e = add(b, [Math.cos(ang) * rr, h * 0.03, Math.sin(ang) * rr]);
    if (i === pads - 1) e.splice(0, 3, pts[10][0], pts[10][1] + 0.1, pts[10][2]);
    M.tube([b, add(mixv(b, e, 0.5), [0, h * 0.02, 0]), e], [h * 0.013, h * 0.01, h * 0.005], bark, MAT.BARK, 6);
    const pr = h * (0.17 * (1.35 - t) + 0.03);
    for (let j = 0; j < n; j++) {
      const q = Math.sqrt(R()), th = R() * 6.28, yy = Math.sqrt(1 - q * q) * pr * 0.42 * (R() < 0.75 ? 1 : R()), p = [e[0] + Math.cos(th) * q * pr, e[1] + yy, e[2] + Math.sin(th) * q * pr];
      const o = norm([Math.cos(th) * q * 0.8, 0.75, Math.sin(th) * q * 0.8]);
      const col = mixc(cols[(R() * cols.length) | 0], cols[(R() * cols.length) | 0], R()).map((x) => x * (0.75 + 0.5 * R()));
      leaf(M, p, norm(add(o, rdir(R), 0.7)), norm(add(o, rdir(R), 0.25)), h * 0.028 * (0.8 + R() * 0.6), h * 0.0045, col);
      leaf(M, p, norm(add(o, rdir(R), 0.7)), norm(add(o, rdir(R), 0.25)), h * 0.028 * (0.8 + R() * 0.6), h * 0.0045, col);
    }
  }
  return M;
}
const mixv = (a, b, t) => [0, 1, 2].map((i) => lerp(a[i], b[i], t));
/** Tuyết tùng (sugi): chóp cao, cành rũ. */
function cedar({ seed = 1, h = 14, cols = [hex('#2b5232'), hex('#3a6638'), hex('#20422c')], n = 5200, w = 0.17, snow = 0 }) {
  const M = new Mesh(), R = rng(seed); M.tube([[0, -0.3, 0], [0, h * 0.5, 0], [0, h * 0.98, 0]], [h * 0.02, h * 0.013, h * 0.002], hex('#5a3f30'), MAT.BARK, 8);
  for (let i = 0; i < n; i++) {
    const t = Math.pow(R(), 0.75), y = h * lerp(0.13, 1, 1 - t), rr = h * w * Math.pow(t, 0.72) * (0.86 + 0.28 * noise(y * 1.7, seed)), a = R() * 6.283, tier = 0.66 + 0.34 * Math.cos(y * 4.1 + a + 2 * noise(a * 1.3, y * 0.6, seed)), k = Math.sqrt(0.25 + 0.75 * R()) * tier;
    const o = [Math.cos(a), 0.25, Math.sin(a)], p = [o[0] * rr * k, y - k * rr * 0.28, o[2] * rr * k];
    const top = snow && R() < snow * (0.45 + 0.55 * k), col = top ? [0.86, 0.9, 0.97] : mixc(cols[(R() * 3) | 0], cols[(R() * 3) | 0], R()).map((x) => x * (0.55 + 0.6 * k) * (0.8 + 0.4 * R()));
    leaf(M, top ? add(p, [0, h * 0.012, 0]) : p, norm(add([o[0], -0.55, o[2]], rdir(R), 0.45)), norm(add(top ? [0, 1, 0] : o, rdir(R), 0.35)), h * 0.045 * (0.7 + 0.6 * R()), h * 0.014, col, top ? MAT.SNOW : MAT.LEAF);
  }
  return M;
}
/** Tán cây tròn nhìn xa. */
function bush({ seed = 1, r = 1, n = 900, cols, size = 0.2, sy = 0.8, lumps = 6, trunk = 0 }) {
  const M = new Mesh(), R = rng(seed); if (trunk) M.tube([[0, -0.3, 0], [0, trunk + r * 0.4, 0]], [r * 0.13, r * 0.08], hex('#4d3a2c'), MAT.BARK, 7);
  for (let i = 0; i < lumps; i++) { const a = R() * 6.28, q = r * 0.55 * Math.sqrt(R()), c = [Math.cos(a) * q, trunk + r * sy * (0.45 + 0.65 * R()), Math.sin(a) * q]; clump(M, R, c, r * (0.5 + 0.25 * R()), (n / lumps) | 0, size, cols, { sy: 0.85, center: [0, trunk + r * sy * 0.3, 0] }); }
  return M;
}
function grassTuft({ seed = 1, n = 26, h = 0.32, w = 0.018, r = 0.22, cols = [hex('#5f9a35'), hex('#7fb544'), hex('#4c8430')] }) {
  const M = new Mesh(), R = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = R() * 6.28, q = r * Math.sqrt(R()), x = Math.cos(a) * q, z = Math.sin(a) * q, H = h * (0.5 + 0.7 * R()), b = R() * 6.28, lx = Math.cos(b) * H * 0.4 * R(), lz = Math.sin(b) * H * 0.4 * R(), W = w * (0.7 + 0.6 * R());
    const s = [Math.cos(b + 1.57) * W, 0, Math.sin(b + 1.57) * W], c = cols[(R() * cols.length) | 0], n1 = norm([lx * 0.6, 1, lz * 0.6]), lo = c.map((v) => v * 0.45), hi = c.map((v) => v * 1.15);
    const p0 = [x, 0, z], p1 = [x + lx * 0.35, H * 0.6, z + lz * 0.35], p2 = [x + lx, H, z + lz];
    for (const [p, k, cc] of [[p0, -1, lo], [p0, 1, lo], [p1, 0.7, c], [p0, -1, lo], [p1, 0.7, c], [p1, -0.7, c], [p1, -0.7, c], [p1, 0.7, c], [p2, 0, hi]]) M.v(add(p, s, k), n1, cc, MAT.GRASS);
  }
  return M;
}
/** Địa hình theo hàm cao độ. */
function terrain(M, x0, x1, z0, z1, nx, nz, fn, col, mat = MAT.GROUND) { return M.grid(nx, nz, (u, v) => { const x = lerp(x0, x1, u), z = lerp(z1, z0, v); return [x, fn(x, z), z]; }, col, mat); }
function rock(M, x, y, z, r, col = hex('#7d7a74'), seed = 1, sy = 0.7) { return M.ball(x, y, z, r, col, MAT.STONE, sy, 0.55, seed * 3.7, 22); }

/** Nhân bản một lưới: mỗi bản [x, y, z, xoay, cỡ, độ sáng]. */
const inst = (mesh, list) => ({ mesh, list });
