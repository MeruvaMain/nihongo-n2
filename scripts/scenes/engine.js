// Bộ dựng cảnh 3D cho ảnh nền (chạy trong trình duyệt, xem render.mjs). Không dùng thư viện ngoài.
// Cách chiếu sáng: vẽ cảnh vài trăm lượt, mỗi lượt một hướng nắng và một hướng trời khác nhau kèm bản đồ bóng, rồi lấy trung bình.
// Nhờ vậy có bóng mềm, chỗ khuất tự tối, vệt nắng xuyên qua kẽ lá mà không cần dò tia.
'use strict';
const MAT = { PLAIN: 0, LEAF: 1, GRASS: 2, WOOD: 3, STONE: 4, TILE: 5, WATER: 6, GOLD: 7, GLOW: 8, SNOW: 9, PLASTER: 10, BARK: 11, GROUND: 12, PAINT: 13, FAR: 14, WINDOW: 15, THATCH: 16, PAVE: 17, FUR: 18, BLOCKS: 19, METAL: 20 };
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
  constructor() { this.cap = 1 << 16; this.f = new Float32Array(this.cap * 3); this.b = new Uint8Array(this.cap * 8); this.k = 0; this.T = null; this.stack = []; }
  v(p, n, c, m) {
    if (this.k >= this.cap) { this.cap *= 2; const f = new Float32Array(this.cap * 3), b = new Uint8Array(this.cap * 8); f.set(this.f); b.set(this.b); this.f = f; this.b = b; }
    const T = this.T;
    if (T) { p = [T.x + (p[0] * T.c + p[2] * T.s) * T.k, T.y + p[1] * T.k, T.z + (-p[0] * T.s + p[2] * T.c) * T.k]; n = [n[0] * T.c + n[2] * T.s, n[1], -n[0] * T.s + n[2] * T.c]; }
    const i = this.k++, B = i * 8;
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
  quad(a, b, c, d, col, m) { this.tri(a, b, c, col, m); this.tri(a, c, d, col, m); }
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

// ----- Phần vẽ bằng card đồ họa -----
const NOISE_GLSL = `
uniform sampler3D uNoise;
float n3(vec3 p){return textureLod(uNoise,p/32.,0.).r;}
float fb(vec3 p){return n3(p)*.5+n3(p*2.03+7.)*.25+n3(p*4.1+3.)*.125+n3(p*8.3+5.)*.0625+.03;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`;
const SKY_GLSL = `
uniform vec3 uZen,uHor,uSunDir,uSunCol,uHaze;uniform float uGlow,uNight;
vec3 sky(vec3 d){float h=max(d.y,0.);vec3 c=mix(uHor,uZen,pow(1.-exp(-h*3.2),.85));float s=max(dot(d,uSunDir),0.);
 c+=uSunCol*uGlow*(.045*pow(s,6.)+.11*pow(s,48.)+.35*pow(s,600.));return c;}
`;
const VS = `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aC;
layout(location=3) in vec4 i0;layout(location=4) in vec4 i1;
uniform mat4 uVP;uniform float uMirror;out vec3 vP,vN,vL;out vec3 vC;flat out int vM;flat out vec2 vI;out float vClip;
void main(){float c=cos(i0.w),s=sin(i0.w);mat3 R=mat3(c,0,-s,0,1,0,s,0,c);vec3 p=R*(aP*i1.x)+i0.xyz;vL=aP;vP=p;vN=R*(aN.xyz);vC=pow(aC.rgb,vec3(2.2))*i1.y;vM=int(aC.a*255.+.5);vI=i1.zw;
 vClip=p.y;if(uMirror>.5)p.y=-p.y;gl_Position=uVP*vec4(p,1);}`;
const FS = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;precision highp sampler3D;
in vec3 vP,vN,vL,vC;flat in int vM;flat in vec2 vI;in float vClip;out vec4 o;
uniform vec3 uEye,uSkyDir,uBounce;uniform mat4 uSunVP,uSkyVP;uniform sampler2DShadow uSunMap,uSkyMap;uniform sampler2D uSkyTex,uRefl;
uniform vec2 uRes;uniform float uFog,uFogH,uMirror,uSkyN,uLamp,uTime,uRip,uTexel,uSnowy;uniform vec3 uWater;uniform vec4 uLamps[12];uniform vec3 uLampC[12];uniform int uNL;uniform mat4 uCam;
${NOISE_GLSL}${SKY_GLSL}
float vis(sampler2DShadow m,mat4 vp,vec3 p,vec3 n,float sz){vec4 q=vp*vec4(p+n*uTexel*sz,1);vec3 c=q.xyz*.5+.5;if(c.x<=0.||c.x>=1.||c.y<=0.||c.y>=1.||c.z>=1.)return 1.;return texture(m,vec3(c.xy,c.z-.0004));}
vec3 bump(vec3 n,vec3 p,float f,float k){float e=.35/f;float a=fb(p*f);vec3 g=vec3(fb((p+vec3(e,0,0))*f)-a,fb((p+vec3(0,e,0))*f)-a,fb((p+vec3(0,0,e))*f)-a)/e/f;return normalize(n-(g-n*dot(g,n))*k);}
void main(){
 if(uMirror>.5&&vClip<-.02)discard;
 vec3 V=normalize(uEye-(uMirror>.5?vec3(vP.x,-vP.y,vP.z):vP));if(uMirror>.5)V.y=-V.y;
 vec3 n=normalize(vN),a=vC,emi=vec3(0);float spec=.04,rough=.6,trans=0.,refl=0.;int m=vM;
 bool leafy=m==1||m==2;if(!leafy&&dot(n,V)<0.&&m!=6)n=-n;
 vec3 q=vL;float dist=length(uEye-vP);float lod=clamp(1.-dist/160.,0.,1.);
 if(m==1){a*=mix(.85,1.15,n3(vP*.9));trans=.75;rough=.55;spec=.03;}
 else if(m==2){trans=.55;a*=mix(.75,1.2,fb(vP*.35));}
 else if(m==3){float g=fb(vec3(q.x*2.,q.y*2.,q.z*2.)+fb(q*vec3(9.,1.2,9.))*2.);a*=mix(.62,1.22,g);n=bump(n,q,6.,.25*lod);rough=.7;}
 else if(m==4){float g=fb(q*1.6),k=fb(q*9.);a*=mix(.55,1.3,g)*mix(.75,1.2,k);a=mix(a,vec3(.16,.22,.08),smoothstep(.5,.75,fb(q*.9+4.))*.55*smoothstep(.2,.9,n.y+.4)*(1.-uSnowy));n=bump(n,q,3.5,.9*lod);rough=.85;}
 else if(m==5){bool ax=abs(n.x)>abs(n.z);float s=ax?q.z:q.x;vec3 t=ax?vec3(0,0,1):vec3(1,0,0);float ph=s*21.;float c=cos(ph),r=smoothstep(-.2,.9,c);
   float row=fract(q.y*3.1/max(.25,1.-n.y*.75));a*=mix(.5,1.12,r)*mix(.72,1.,smoothstep(0.,.18,row))*mix(.72,1.2,fb(q*1.3));n=normalize(n+t*sin(ph)*.75*lod);rough=.42;spec=.07;}
 else if(m==7){a*=mix(.75,1.15,fb(q*2.));n=bump(n,q,5.,.12*lod);spec=.75;rough=.28;refl=.6;}
 else if(m==8){emi=a*uLamp*1.6;}
 else if(m==9){a*=mix(.93,1.03,fb(q*2.));n=bump(n,q,1.3,.5*lod);n=bump(n,q,14.,.12*lod);trans=.15;spec=.05;rough=.5;}
 else if(m==10){a*=mix(.86,1.05,fb(q*1.1))*mix(.93,1.04,fb(q*11.));}
 else if(m==11){float g=fb(vec3(q.x*7.,q.y*1.6,q.z*7.));a*=mix(.45,1.45,g);n=bump(n,vec3(q.x,q.y*.3,q.z),7.,1.*lod);rough=.9;}
 else if(m==12){float g=fb(vP*.22),k=fb(vP*2.7),f=fb(vP*13.);a*=mix(.62,1.25,g)*mix(.75,1.2,k)*mix(.8,1.15,f);n=bump(n,vP,2.2,.7*lod);rough=.95;}
 else if(m==13){a*=mix(.8,1.08,fb(q*1.4))*mix(.92,1.04,fb(q*13.));n=bump(n,q,8.,.06*lod);spec=.05;rough=.35;}
 else if(m==14){float g=fb(vP*.018),k=fb(vP*.09),f=fb(vP*.4),sn=smoothstep(.45,.7,a.b);a*=mix(mix(.55,1.35,g)*mix(.7,1.25,k)*mix(.8,1.15,f),1.,sn*.85);n=bump(n,vP,.09,mix(.7,.35,sn));n=bump(n,vP,.4,mix(.4,.12,sn));rough=.95;}
 else if(m==15){float w=hash(floor(q.xy*vec2(1.,1.)+floor(q.z)*7.)+vI);emi=a*uLamp*mix(.35,1.7,w);a=mix(vec3(.05,.065,.08)*(.7+w),a*.4,min(1.,uLamp*2.));refl=.35;spec=.3;rough=.12;}
 else if(m==16){float g=fb(vec3(q.x*14.,q.y*2.2,q.z*2.2)),k=fb(q*.8);a*=mix(.45,1.35,g)*mix(.7,1.2,k);n=bump(n,vec3(q.x*2.2,q.y*.4,q.z*.4),7.,.8*lod);rough=.95;}
 else if(m==17){vec2 u=vP.xz;float row=floor(u.y/.9);u.x+=mod(row,2.)*.75;vec2 c=floor(u/vec2(1.5,.9)),f=fract(u/vec2(1.5,.9));float e=min(min(f.x,1.-f.x)*1.5,min(f.y,1.-f.y)*.9);
   a*=mix(.72,1.12,hash(c))*mix(.45,1.,smoothstep(.008,.035,e))*mix(.75,1.15,fb(vP*1.9));n=bump(n,vP,5.,.35*lod);spec=.05;rough=.55;}
 else if(m==18){a*=mix(.75,1.2,fb(q*vec3(22.,9.,22.)))*mix(.85,1.1,fb(q*3.));n=bump(n,q*vec3(1.,.4,1.),24.,.35*lod);trans=.12;}
 else if(m==19){float ax=abs(n.x)>abs(n.z)?q.z:q.x;float row=floor(q.y/1.05);float wd=1.7+.9*hash(vec2(row,3.));vec2 u=vec2(ax/wd+row*.37+hash(vec2(row,9.)),q.y/1.05);vec2 c=floor(u),f=fract(u);u+=.10*(vec2(fb(q*.9),fb(q*.9+5.))-.5)*2.;f=fract(u);c=floor(u);
   float e=min(min(f.x,1.-f.x)*wd,min(f.y,1.-f.y));float h=hash(c);a*=mix(.62,1.25,h)*mix(.32,1.,smoothstep(.0,.09,e))*mix(.75,1.2,fb(q*3.));a=mix(a,vec3(.13,.19,.07),smoothstep(.55,.8,fb(q*.35+2.))*.6);n=bump(n,q,2.2,.9*lod);rough=.85;}
 else if(m==21){float y=fract(vL.y);a*=mix(.9,1.06,fb(q*3.));emi=a*uLamp*1.5;trans=.35;rough=.5;}
 else if(m==20){spec=.35;rough=.3;refl=.25;a*=mix(.85,1.1,fb(q*3.));}
 vec3 L=uSunDir;float nl=dot(n,L),vs=vis(uSunMap,uSunVP,vP,normalize(vN)*sign(dot(normalize(vN),L)+1e-4),1.6);
 vec3 sun=uSunCol*vs;vec3 E=sun*(leafy?mix(max(nl,0.),max(nl*.5+.5,0.)*.8,.45):max(nl,0.));
 vec3 tr=trans*sun*max(-nl,0.)*mix(a,a*a*2.2,.35)*1.15*vec3(1.15,1.08,.7);if(leafy)tr+=trans*sun*a*pow(max(dot(-V,L),0.),6.)*.9*vec3(1.2,1.05,.6);
 float vk=vis(uSkyMap,uSkyVP,vP,normalize(vN)*sign(dot(normalize(vN),uSkyDir)+1e-4),3.2);
 vec3 Ls=mix(sky(uSkyDir),(uHor+uZen)*.5,.35);E+=Ls*(leafy?max(dot(n,uSkyDir)*.6+.4,0.):max(dot(n,uSkyDir),0.))*2.*vk*uSkyN;
 E+=uBounce*(.5-.5*n.y)*.55+uBounce*.10;
 for(int i=0;i<uNL;i++){vec3 d=uLamps[i].xyz-vP;float r2=dot(d,d);E+=uLampC[i]*uLamp*max(dot(n,normalize(d))*.7+.3,0.)*uLamps[i].w/(1.+r2);}
 vec3 c=a*E+tr;
 vec3 H=normalize(V+L);float pw=mix(260.,8.,rough);float F=spec+(1.-spec)*pow(1.-max(dot(V,H),0.),5.);vec3 sc=m==7?a*1.3:vec3(1);
 c+=sc*sun*max(nl,0.)*F*pow(max(dot(n,H),0.),pw)*(pw+8.)/25.*(1.-rough*.6);
 if(refl>0.){vec3 r=reflect(-V,n);vec3 e=r.y>0.?sky(r):mix(uHor*.35,uBounce*.5,.6);float fr=refl+(1.-refl)*pow(1.-max(dot(n,V),0.),5.);c=mix(c,sc*e*mix(.55,1.,vk),fr*.75);}
 c+=emi;
 if(m==6){ // mặt nước
   vec2 w=vP.xz;float sc2=1./(1.+dist*.02);vec3 wn=vec3(0);float t=uTime;
   for(int i=0;i<3;i++){float f=i==0?.35:i==1?1.1:3.4;float e=.12/f;vec3 p=vec3(w.x*f*.55,t+float(i)*9.,w.y*f);float b=fb(p);wn.x+=(fb(p+vec3(e*f,0,0))-b)/e*(i==0?.05:i==1?.028:.012);wn.z+=(fb(p+vec3(0,0,e*f))-b)/e*(i==0?.05:i==1?.028:.012);}
   n=normalize(vec3(-wn.x*uRip,1.,-wn.z*uRip));vec4 sp=uCam*vec4(vP,1);vec2 uv=sp.xy/sp.w*.5+.5;uv+=vec2(n.x,-abs(n.z)*.9)*.42*min(1.,14./max(dist,1.)+.25);
   vec3 r=texture(uRefl,clamp(uv,.002,.998)).rgb;float fr=.03+.97*pow(1.-max(dot(n,V),0.),4.);fr=clamp(fr*1.1+.10,0.,.94);
   c=mix(uWater*(sun*.10+Ls*.35+uBounce*.2),r,fr);vec3 HH=normalize(V+L);c+=uSunCol*vs*pow(max(dot(n,HH),0.),700.)*9.*fr;c+=a*0.;}
 float fd=dist*uFog;float hf=exp(-max(vP.y,0.)*uFogH);float fg=1.-exp(-fd*hf);vec3 vd=-V;vec3 fc=mix(uHaze,sky(normalize(vec3(vd.x,abs(vd.y)*.3+.02,vd.z))),.35)+uSunCol*uGlow*.05*pow(max(dot(vd,L),0.),5.);c=mix(c,fc,fg);
 o=vec4(max(c,0.),1);}`;
const QVS = `#version 300 es
out vec2 uv;void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0,1);}`;
const SKYFS = `#version 300 es
precision highp float;precision highp sampler3D;in vec2 uv;out vec4 o;uniform mat4 uInv;uniform vec3 uEye;uniform float uSeed,uMirror;uniform vec2 uJit;
uniform vec4 uCl;uniform vec4 uCl2;uniform vec3 uMoon;uniform vec3 uCloudLit,uCloudShade;
${NOISE_GLSL}${SKY_GLSL}
float dens(vec3 p,bool fine){float h=(p.y-uCl2.x)/(uCl2.y-uCl2.x);if(h<0.||h>1.)return 0.;vec3 q=p*uCl.y+vec3(uCl.z,0,uCl.w);
 float cov=n3(vec3(q.x*.34+3.,2.,q.z*.34+1.))*.62+n3(vec3(q.x*.9,7.,q.z*.9))*.38;float shape=smoothstep(0.,.12,h)*pow(1.-h,.5);
 float d=cov-(1.12-uCl.x)-h*.34;if(d<-.2)return 0.;float b=1.-abs(n3(q*2.1)*2.-1.),b2=1.-abs(n3(q*4.7+3.)*2.-1.);d+=b*.18+b2*.1-.16;if(fine){d+=(1.-abs(n3(q*10.3)*2.-1.))*.06+(n3(q*23.)-.5)*.05-.03;}
 return clamp(d*shape*7.,0.,1.);}
void main(){vec2 u=uv+uJit;vec4 q=uInv*vec4(u*2.-1.,1,1);vec3 d=normalize(q.xyz/q.w-uEye);if(uMirror>.5)d.y=-d.y;
 vec3 c=sky(d);
 if(uNight>.5){vec3 s=d*170.;vec3 id=floor(s);vec3 f=fract(s)-.5;float r=hash(id.xy+id.z*17.3);float b=step(.984,r)*smoothstep(.42,.0,length(f))*pow(fract(r*97.),3.)*3.4;
  float band=exp(-pow(dot(d,normalize(vec3(.55,.5,-.35)))*2.6,2.));float neb=fb(d*9.+3.)*fb(d*21.);c+=vec3(.75,.85,1.)*b*smoothstep(.02,.22,d.y)*(1.+band*2.);c+=vec3(.05,.07,.15)*band*neb*2.6*smoothstep(0.,.3,d.y);
  float md=dot(d,uMoon);c+=vec3(1.,.96,.86)*(smoothstep(.99955,.99965,md)*2.6*(.75+.35*fb(d*60.))+pow(max(md,0.),900.)*.35+pow(max(md,0.),60.)*.10);}
 else {float s=dot(d,uSunDir);c+=uSunCol*smoothstep(.99965,.9998,s)*9.*uGlow;}

 float T=1.;vec3 L=vec3(0);
 if(CLOUDS&&d.y>.006&&uCl.x>0.){float a=uCl2.x/d.y,b=min(uCl2.y/d.y,uCl2.z);if(b>a){const int N=56;float st=(b-a)/float(N);float t=a+st*fract(hash(gl_FragCoord.xy)+uSeed);
  for(int i=0;i<N;i++){vec3 p=d*t;float k=dens(p,true);if(k>.003){float sh=0.;vec3 lp=p;float ls=(uCl2.y-uCl2.x)*.045;for(int j=0;j<5;j++){lp+=uSunDir*ls;sh+=dens(lp,false)*ls;ls*=1.6;}
    float lt=exp(-sh*uCl2.w*1.1)*.78+exp(-sh*uCl2.w*.2)*.22;float h=(p.y-uCl2.x)/(uCl2.y-uCl2.x);float ph=.75+1.4*pow(max(dot(d,uSunDir),0.),7.);
    vec3 e=uCloudLit*lt*ph+uCloudShade*mix(.62,1.25,h);float far=1.-exp(-t*uCl2.z*0.+-t/uCl2.z*1.5);e=mix(e,mix(uHor,uHaze,.4)*1.12,far*.42);
    float al=1.-exp(-k*st*uCl2.w*1.6);L+=T*al*e;T*=1.-al;}t+=st;}}}
 o=OUT;}`;
const VOLFS = `#version 300 es
precision highp float;precision highp sampler2DShadow;precision highp sampler3D;in vec2 uv;out vec4 o;uniform mat4 uInv,uSunVP;uniform vec3 uEye;uniform sampler2DShadow uSunMap;uniform sampler2D uDepth;uniform float uSeed,uVol,uVolFar,uVolH;
${NOISE_GLSL}${SKY_GLSL}
void main(){float z=texture(uDepth,uv).r;vec4 q=uInv*vec4(uv*2.-1.,z*2.-1.,1);vec3 p=q.xyz/q.w;vec3 d=p-uEye;float D=length(d);d/=D;D=min(D,uVolFar);float s=0.;const int N=5;
 for(int i=0;i<N;i++){float t=D*(float(i)+fract(hash(gl_FragCoord.xy+float(i)*3.1)+uSeed))/float(N);vec3 w=uEye+d*t;vec4 c=uSunVP*vec4(w,1);vec3 k=c.xyz*.5+.5;float v=(k.x<0.||k.x>1.||k.y<0.||k.y>1.||k.z>1.)?1.:texture(uSunMap,vec3(k.xy,k.z-.001));s+=v*v*exp(-max(w.y,0.)*uVolH)*(.55+.9*fb(w*.12+2.));}
 float g=max(dot(d,uSunDir),0.);o=vec4(uSunCol*uVol*s/float(N)*D/uVolFar*(.07+.34*pow(g,3.)),0);}`;
const COPYFS = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uT;uniform float uK;void main(){o=texture(uT,uv)*uK;}`;
const BLURFS = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uD;uniform float uTh;void main(){vec3 s=vec3(0);float w=0.;for(int i=-12;i<=12;i++){float g=exp(-float(i*i)/50.);vec3 c=texture(uT,uv+uD*float(i)).rgb;if(uTh>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(uTh,uTh*2.2,l);c=min(c,vec3(12.));}s+=c*g;w+=g;}o=vec4(s/w,1);}`;
const POSTFS = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uT,uB1,uB2,uB3;uniform vec2 uRes,uSunUV;uniform float uExp,uSat,uBloom,uRay,uCon,uPaint;uniform vec3 uTint,uShadowTint;
vec3 tone(vec3 x){x*=uExp;vec3 y=(x*(2.35*x+.05))/(x*(2.2*x+.62)+.13);return clamp(y,0.,1.);}
vec3 src(vec2 u){return texture(uT,u).rgb;}
void main(){vec2 px=1./uRes;vec3 c=src(uv);
 if(uPaint>0.){ // Kuwahara nhẹ: gom màu thành mảng như nét cọ
  vec3 best=c;float bv=1e9;for(int k=0;k<4;k++){vec2 s=vec2(k%2==0?-1.:1.,k<2?-1.:1.);vec3 m=vec3(0);float m2=0.,l1=0.;for(int i=0;i<=2;i++)for(int j=0;j<=2;j++){vec3 q=src(uv+s*vec2(i,j)*px);float l=dot(sqrt(max(q,0.)),vec3(.3,.6,.1));m+=q;l1+=l;m2+=l*l;}m/=9.;l1/=9.;float v=m2/9.-l1*l1;if(v<bv){bv=v;best=m;}}c=mix(c,best,uPaint);}
 vec3 bl=texture(uB1,uv).rgb*.5+texture(uB2,uv).rgb*.32+texture(uB3,uv).rgb*.28;
 vec3 ray=vec3(0);vec2 d=(uSunUV-uv)/48.;vec2 p=uv;float w=1.;for(int i=0;i<48;i++){p+=d;ray+=texture(uB1,clamp(p,0.,1.)).rgb*w;w*=.955;}
 c+=bl*uBloom+ray/22.*uRay;
 c=tone(c);float l=dot(c,vec3(.25,.65,.1));c=mix(vec3(l),c,uSat);c=mix(c,c*c*(3.-2.*c),uCon);c=mix(c+uShadowTint*(1.-l)*(1.-l),c*uTint,smoothstep(0.,.7,l));
 vec2 v=uv-.5;c*=1.-dot(v,v)*.32;o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1);}`;
const MAPFS = `#version 300 es
precision highp float;precision highp int;in vec3 vP,vN,vL,vC;flat in int vM;flat in vec2 vI;in float vClip;out vec4 o;uniform vec3 uEye;uniform float uNear;
void main(){float d=length(uEye-vP);o=vec4(clamp(uNear/d,0.,1.),vM==6?1.:0.,(vM==1||vM==2)?1.:0.,1);}`;

function mat4mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
function lookAt(e, t, up = [0, 1, 0]) { const z = norm(sub(e, t)), x = norm(cross(up, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot3(x, e), -dot3(y, e), -dot3(z, e), 1]); }
function persp(fy, asp, n, f, jx = 0, jy = 0) { const t = 1 / Math.tan(fy / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, jx, jy, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]); }
function ortho(r, n, f) { return new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); }
function invert(m) { const i = new Float32Array(16), a = m; const b = [a[0] * a[5] - a[1] * a[4], a[0] * a[6] - a[2] * a[4], a[0] * a[7] - a[3] * a[4], a[1] * a[6] - a[2] * a[5], a[1] * a[7] - a[3] * a[5], a[2] * a[7] - a[3] * a[6], a[8] * a[13] - a[9] * a[12], a[8] * a[14] - a[10] * a[12], a[8] * a[15] - a[11] * a[12], a[9] * a[14] - a[10] * a[13], a[9] * a[15] - a[11] * a[13], a[10] * a[15] - a[11] * a[14]]; const d = 1 / (b[0] * b[11] - b[1] * b[10] + b[2] * b[9] + b[3] * b[8] - b[4] * b[7] + b[5] * b[6]); i[0] = (a[5] * b[11] - a[6] * b[10] + a[7] * b[9]) * d; i[1] = (a[2] * b[10] - a[1] * b[11] - a[3] * b[9]) * d; i[2] = (a[13] * b[5] - a[14] * b[4] + a[15] * b[3]) * d; i[3] = (a[10] * b[4] - a[9] * b[5] - a[11] * b[3]) * d; i[4] = (a[6] * b[8] - a[4] * b[11] - a[7] * b[7]) * d; i[5] = (a[0] * b[11] - a[2] * b[8] + a[3] * b[7]) * d; i[6] = (a[14] * b[2] - a[12] * b[5] - a[15] * b[1]) * d; i[7] = (a[8] * b[5] - a[10] * b[2] + a[11] * b[1]) * d; i[8] = (a[4] * b[10] - a[5] * b[8] + a[7] * b[6]) * d; i[9] = (a[1] * b[8] - a[0] * b[10] - a[3] * b[6]) * d; i[10] = (a[12] * b[4] - a[13] * b[2] + a[15] * b[0]) * d; i[11] = (a[9] * b[2] - a[8] * b[4] - a[11] * b[0]) * d; i[12] = (a[5] * b[7] - a[4] * b[9] - a[6] * b[6]) * d; i[13] = (a[0] * b[9] - a[1] * b[7] + a[2] * b[6]) * d; i[14] = (a[13] * b[1] - a[12] * b[3] - a[14] * b[0]) * d; i[15] = (a[8] * b[3] - a[9] * b[1] + a[10] * b[0]) * d; return i; }
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

async function renderScene(build, light, { W = 1600, H = 1000, passes = 200, shadow = 4096 } = {}) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const gl = cv.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  for (const e of ['EXT_color_buffer_float', 'EXT_float_blend', 'OES_texture_float_linear']) if (!gl.getExtension(e)) throw new Error('thiếu ' + e);
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h) + '\n' + s.split('\n').slice(0, 3)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = [gl.getUniformLocation(p, a.name), a.type]; } return { p, u }; };
  let cur; const use = (P) => { cur = P; gl.useProgram(P.p); };
  const set = (k, v) => { const q = cur.u[k]; if (!q) return; const [l, t] = q; if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v); else gl.uniform1i(l, v); };
  const tex = (k, unit, t, target = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t); set(k, unit); };
  const target = (w, h, fmt = gl.RGBA16F, depth = false) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); let d; if (depth) { d = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, d); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); } return { t, f, w, h, d }; };
  const smap = (s) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, s, s); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); return { t, f, w: s, h: s }; };
  const bind = (T) => { gl.bindFramebuffer(gl.FRAMEBUFFER, T ? T.f : null); gl.viewport(0, 0, T ? T.w : W, T ? T.h : H); };
  // nhiễu 3D lặp vòng
  let noiseD; const nt = gl.createTexture(); { const S = 32, D = (noiseD = new Uint8Array(S ** 3)); const R = rng(99); for (let i = 0; i < D.length; i++) D[i] = R() * 255; gl.bindTexture(gl.TEXTURE_3D, nt); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, S, S, S, 0, gl.RED, gl.UNSIGNED_BYTE, D); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D, a, b); }
  // dữ liệu cảnh
  if (build.water && !build.sea) { build.sea = new Mesh(); const k = build.waterSize ?? 400; build.sea.grid(8, 8, (u, v) => [(u - 0.5) * k * 2, 0, (0.5 - v) * k * 2], [0.02, 0.06, 0.07], MAT.WATER); build.items.push({ mesh: build.sea, list: [[0, 0, 0, 0, 1, 1]], noShadow: true, noRefl: true }); }
  const items = (build.items ?? []).map((it) => (it instanceof Mesh ? { mesh: it, list: [[0, 0, 0, 0, 1, 1]] } : it));
  const vb = new Map(); let tris = 0;
  for (const it of items) {
    const m = it.mesh; if (!m.k || !it.list.length) continue;
    if (!vb.has(m)) { const a = gl.createBuffer(), b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, a); gl.bufferData(gl.ARRAY_BUFFER, m.f.subarray(0, m.k * 3), gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, m.b.subarray(0, m.k * 8), gl.STATIC_DRAW); vb.set(m, [a, b]); }
    const [a, b] = vb.get(m); it.vao = gl.createVertexArray(); gl.bindVertexArray(it.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, a); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 8, 0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 8, 4);
    const I = new Float32Array(it.list.length * 8); it.list.forEach((q, i) => I.set([q[0], q[1], q[2], q[3] ?? 0, q[4] ?? 1, q[5] ?? 1, i * 7.3, i * 3.1], i * 8));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, I, gl.STATIC_DRAW); for (const [l, o] of [[3, 0], [4, 16]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(l, 1); }
    tris += (m.k / 3) * it.list.length;
  }
  const empty = gl.createVertexArray();
  const draw = (skip) => { for (const it of items) if (it.vao && !(skip && it[skip])) { gl.bindVertexArray(it.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, it.mesh.k, it.list.length); } };
  const full = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  const cam = { ...build.cam, ...(light.cam ?? {}) }, fy = (cam.fov * Math.PI) / 180, V = lookAt(cam.eye, cam.at), near = cam.near ?? 0.3, far = cam.far ?? 12000;
  const L = { fog: 0.0012, fogH: 0.012, vol: 0, volFar: 80, volH: 0.03, glow: 1, exp: 1, sat: 1.07, con: 0.35, bloom: 0.45, ray: 0.12, paint: 0.6, lamp: 0, rip: 1, tint: [1, 1, 1], shadowTint: [0, 0, 0], bounce: [0.2, 0.2, 0.16], bloomTh: 1.1, water: [0.02, 0.06, 0.07], ...light };
  const az = (L.sun[0] * Math.PI) / 180, el = (L.sun[1] * Math.PI) / 180, sunDir = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)]; // 0° = trước mặt (−z)
  const cl = { cover: 0.5, scale: 0.0016, x: 0, z: 0, base: 1100, top: 2600, far: 26000, dens: 0.0022, ...(L.clouds ?? {}) };
  const common = () => { set('uZen', L.zen); set('uHor', L.hor); set('uHaze', L.haze ?? L.hor); set('uSunCol', L.sunCol); set('uGlow', L.glow); set('uNight', L.night ? 1 : 0); tex('uNoise', 9, nt, gl.TEXTURE_3D); };
  const Pm = prog(VS, FS), Ps = prog(VS, `#version 300 es\nprecision highp float;out vec4 o;void main(){o=vec4(1);}`), Psky = prog(QVS, SKYFS.replace('CLOUDS', 'false').replace('OUT', 'vec4(c,1)')), Pcl = prog(QVS, SKYFS.replace('CLOUDS', 'true').replace('OUT', 'vec4(L,T)')), Pvol = prog(QVS, VOLFS), Pcopy = prog(QVS, COPYFS), Pblur = prog(QVS, BLURFS), Ppost = prog(QVS, POSTFS), Pmap = prog(VS, MAPFS);

  const Vm = lookAt([cam.eye[0], cam.eye[1], cam.eye[2]], cam.at), P0 = persp(fy, W / H, near, far), VP0 = mat4mul(P0, V);
  // chọn vị trí mây sao cho đúng tỉ lệ mây trong khung hình, có chỗ dày chỗ thưa
  if (cl.cover > 0) {
    const n3 = (x, y, z) => { const S = 32, w = (v) => ((Math.floor(v) % S) + S) % S, X = x - 0.5, Y = y - 0.5, Z = z - 0.5, fx = X - Math.floor(X), fy2 = Y - Math.floor(Y), fz = Z - Math.floor(Z), g = (i, j, k) => noiseD[w(Z + k) * S * S + w(Y + j) * S + w(X + i)] / 255; const l = (a, b, t) => a + (b - a) * t; return l(l(l(g(0, 0, 0), g(1, 0, 0), fx), l(g(0, 1, 0), g(1, 1, 0), fx), fy2), l(l(g(0, 0, 1), g(1, 0, 1), fx), l(g(0, 1, 1), g(1, 1, 1), fx), fy2), fz); };
    const iv = invert(VP0), rays = []; for (let j = 0; j < 14; j++) for (let i = 0; i < 20; i++) { const x = i / 9.5 - 1, y = j / 6.5 - 1, h4 = [0, 1, 2, 3].map((k) => iv[k] * x + iv[4 + k] * y + iv[8 + k] + iv[12 + k]), d = norm([h4[0] / h4[3] - cam.eye[0], h4[1] / h4[3] - cam.eye[1], h4[2] / h4[3] - cam.eye[2]]); if (d[1] > 0.05) rays.push([d, i]); }
    const fill = cl.fill ?? (L.night ? 0.24 : 0.27); let best = -1;
    for (let t = 0; t < 120; t++) {
      const ox = t * 1.37, oz = (t * 2.71) % 29, v = rays.map(([d]) => { let m = 0; for (const h of [0.08, 0.2, 0.34, 0.5, 0.7]) { const k = (cl.base + (cl.top - cl.base) * h) / d[1]; if (k > cl.far) break; const X = d[0] * k * cl.scale + ox, Z = d[2] * k * cl.scale + oz; m = Math.max(m, n3(X * 0.34 + 3, 2, Z * 0.34 + 1) * 0.62 + n3(X * 0.9, 7, Z * 0.9) * 0.38 - h * 0.34); } return m; });
      const w = [...v].sort((x, y) => x - y), thr = w[Math.floor(w.length * (1 - fill))], m = v.reduce((x, y) => x + y, 0) / v.length, sd = Math.sqrt(v.reduce((x, y) => x + (y - m) ** 2, 0) / v.length), side = [0, 0]; v.forEach((x, i) => { if (x > thr) side[rays[i][1] > 9 ? 1 : 0]++; });
      const e = sd * (0.6 + Math.min(...side) / (v.length * fill)); if (e > best) { best = e; cl.x = ox; cl.z = oz; cl.cover = 1.12 - thr - 0.02; }
    }
  }

  // trời và mây
  const skyOf = async (vp, w, h, n, mirror) => {
    const A = target(w, h, gl.RGBA32F); bind(A); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const tmp = target(w, h);
    for (let i = 0; i < n; i++) { for (const P of [Psky, Pcl]) { if (P === Pcl) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.SRC_ALPHA); } else gl.disable(gl.BLEND); bind(tmp); use(P); common(); set('uSunDir', sunDir); set('uMoon', norm(L.moon ?? [0.3, 0.5, -1])); set('uInv', invert(vp)); set('uEye', cam.eye); set('uSeed', halton(i + 1, 2)); set('uMirror', mirror ? 1 : 0); set('uJit', [(halton(i + 1, 3) - 0.5) / w, (halton(i + 1, 5) - 0.5) / h]); set('uCl', [cl.cover, cl.scale, cl.x, cl.z]); set('uCl2', [cl.base, cl.top, cl.far, cl.dens]); set('uCloudLit', cl.lit ?? L.sunCol.map((x) => x * 1.05)); set('uCloudShade', cl.shade ?? mixc(L.zen, L.hor, 0.8).map((x, i) => x * 0.62 + [0.2, 0.17, 0.12][i])); full(); } gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); bind(A); use(Pcopy); tex('uT', 0, tmp.t); set('uK', 1 / n); full(); if (i % 4 === 3) { gl.finish(); await new Promise((r) => setTimeout(r)); } }
    gl.disable(gl.BLEND); return A;
  };
  const skyT = await skyOf(VP0, W, H, Math.min(40, Math.max(8, passes / 4 | 0)), false);
  // gương: lật cảnh qua mặt nước y = 0 rồi nhìn bằng máy ảnh cũ
  const hasWater = !!build.water, RW = W >> 1, RH = H >> 1; let skyR, reflT;
  if (hasWater) { skyR = await skyOf(VP0, RW, RH, 12, true); reflT = target(RW, RH, gl.RGBA16F, true); }

  const C = build.focus?.c ?? cam.at, R0 = build.focus?.r ?? 40;
  const sunMap = smap(shadow), skyMap = smap(2048), hdr = target(W, H, gl.RGBA16F, true), acc = target(W, H, gl.RGBA32F); bind(acc); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  const lightVP = (d, r) => mat4mul(ortho(r, 0, r * 6), lookAt(add(C, d, r * 3), C, Math.abs(d[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0]));
  const side = norm(cross(sunDir, [0, 1, 0])), upv = cross(side, sunDir), lamps = (build.lamps ?? []).slice(0, 12);
  for (let i = 0; i < passes; i++) {
    const u1 = halton(i + 1, 2), u2 = halton(i + 1, 3), u3 = halton(i + 1, 5), u4 = halton(i + 1, 7), sr = (L.soft ?? 0.012) * Math.sqrt(u1), sa = u2 * 6.283;
    const sd = norm(add(add(sunDir, side, sr * Math.cos(sa)), upv, sr * Math.sin(sa))), kz = 0.06 + 0.94 * u3, ka = u4 * 6.283, kr = Math.sqrt(1 - kz * kz), kd = [Math.cos(ka) * kr, kz, Math.sin(ka) * kr];
    const sunVP = lightVP(sd, R0), skyVP = lightVP(kd, R0);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); use(Ps); set('uMirror', 0);
    bind(sunMap); gl.clear(gl.DEPTH_BUFFER_BIT); set('uVP', sunVP); draw('noShadow'); bind(skyMap); gl.clear(gl.DEPTH_BUFFER_BIT); set('uVP', skyVP); draw('noShadow'); gl.disable(gl.POLYGON_OFFSET_FILL);
    const jx = ((halton(i + 1, 11) - 0.5) * 2) / W, jy = ((halton(i + 1, 13) - 0.5) * 2) / H, vp = mat4mul(persp(fy, W / H, near, far, jx, jy), V);
    const main = (T, mirror) => {
      bind(T); gl.disable(gl.DEPTH_TEST); use(Pcopy); tex('uT', 0, mirror ? skyR.t : skyT.t); set('uK', 1); full(); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
      use(Pm); common(); set('uSunDir', sd); set('uSkyDir', kd); set('uEye', cam.eye); set('uVP', mirror ? VP0 : vp); set('uCam', VP0); set('uSunVP', sunVP); set('uSkyVP', skyVP); tex('uSunMap', 1, sunMap.t); tex('uSkyMap', 2, skyMap.t); tex('uRefl', 3, mirror || !hasWater ? skyT.t : reflT.t); set('uRes', [W, H]);
      set('uFog', L.fog); set('uFogH', L.fogH); set('uMirror', mirror ? 1 : 0); set('uSkyN', L.skyK ?? 1); set('uLamp', L.lamp); set('uTime', L.time ?? 3); set('uRip', L.rip); set('uTexel', (2 * R0) / shadow); set('uBounce', L.bounce); set('uWater', L.water); set('uSnowy', build.snowy ? 1 : 0);
      set('uNL', lamps.length); if (lamps.length && cur.u.uLamps) { gl.uniform4fv(cur.u.uLamps[0], lamps.flatMap((l) => [l.p[0], l.p[1], l.p[2], l.r ?? 1])); gl.uniform3fv(cur.u.uLampC[0], lamps.flatMap((l) => l.c ?? [1, 0.55, 0.22])); }
      draw(mirror ? 'noRefl' : undefined);
    };
    if (hasWater) main(reflT, true);
    main(hdr, false);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); bind(acc); use(Pcopy); tex('uT', 0, hdr.t); set('uK', 1 / passes); full();
    if (L.vol) { gl.blendColor(0, 0, 0, 1 / passes); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE); use(Pvol); common(); set('uSunDir', sunDir); set('uInv', invert(vp)); set('uSunVP', sunVP); set('uEye', cam.eye); tex('uSunMap', 1, sunMap.t); tex('uDepth', 4, hdr.d); set('uSeed', halton(i + 1, 17)); set('uVol', L.vol); set('uVolFar', L.volFar); set('uVolH', L.volH); full(); }
    gl.disable(gl.BLEND); if (i % 3 === 2) { gl.finish(); await new Promise((r) => setTimeout(r)); }
  }
  // hậu kỳ
  gl.disable(gl.DEPTH_TEST); const blur = (T, s, th) => { const w = W >> s, h = H >> s, a = target(w, h), b = target(w, h); use(Pblur); bind(a); tex('uT', 0, T.t); set('uD', [1 / w, 0]); set('uTh', th); full(); bind(b); tex('uT', 0, a.t); set('uD', [0, 1 / h]); set('uTh', 0); full(); return b; };
  const b1 = blur(acc, 2, L.bloomTh), b2 = blur(b1, 3, 0), b3 = blur(b2, 5, 0); const sp = mulv(VP0, add(cam.eye, L.night && L.moon ? norm(L.moon) : sunDir, 5000));
  bind(null); use(Ppost); tex('uT', 0, acc.t); tex('uB1', 1, b1.t); tex('uB2', 2, b2.t); tex('uB3', 3, b3.t); set('uRes', [W, H]); set('uSunUV', sp[3] > 0 ? [sp[0] / sp[3] / 2 + 0.5, sp[1] / sp[3] / 2 + 0.5] : [0.5, 1.4]); for (const [k, v] of [['uExp', L.exp], ['uSat', L.sat], ['uBloom', L.bloom], ['uRay', sp[3] > 0 ? L.ray : 0], ['uCon', L.con], ['uPaint', L.paint], ['uTint', L.tint], ['uShadowTint', L.shadowTint]]) set(k, v); full(); gl.finish();
  const err = gl.getError(); const url = (q, c = cv, type = 'image/webp') => c.toDataURL(type, q);
  const small = (w) => { const c = document.createElement('canvas'); c.width = w; c.height = Math.round((w * H) / W); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, c.width, c.height); return c; };
  const out = { tris: Math.round(tris), err, sun: sp[3] > 0 ? [sp[0] / sp[3] / 2 + 0.5, 0.5 - sp[1] / sp[3] / 2] : null, img: url(0.82), thumb: url(0.78, small(480)) };
  // bản đồ chiều sâu (đỏ), nước (lục), lá cây (lam) cho chuyển động trong app
  const mp = target(W, H, gl.RGBA8, true); bind(mp); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); use(Pmap); set('uVP', VP0); set('uEye', cam.eye); set('uMirror', 0); set('uNear', build.nearest ?? 4); draw();
  bind(null); gl.disable(gl.DEPTH_TEST); use(Pcopy); tex('uT', 0, mp.t); set('uK', 1); full(); gl.finish(); out.map = url(0.8, small(480));
  gl.getExtension('WEBGL_lose_context')?.loseContext(); return out;
}
const mulv = (m, p) => [0, 1, 2, 3].map((i) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]);
