// Mười khung cảnh Nhật và Vạn Lý Trường Thành, dựng bằng engine.js. Đơn vị: mét; trục y hướng lên; máy ảnh nhìn về −z.
// Mỗi nơi có hai ánh sáng: day (giao diện sáng) và night (giao diện tối).
'use strict';
const W = (r, g, b, k = 1) => [r * k, g * k, b * k];
/** Trời quang, nắng gắt, mây tích trắng. */
const DAY = { sun: [-70, 38], sunCol: W(1, 0.93, 0.82, 3.1), zen: W(0.055, 0.2, 0.62), hor: W(0.42, 0.68, 0.98), haze: W(0.5, 0.7, 0.95), glow: 0.7, exp: 0.62, clouds: { cover: 0.56 } };
/** Hoàng hôn vàng cam. */
const GOLD = { sun: [-28, 9], sunCol: W(1, 0.62, 0.3, 3.6), zen: W(0.09, 0.17, 0.46), hor: W(1.0, 0.56, 0.32), haze: W(0.95, 0.6, 0.45), glow: 1.5, exp: 0.62, sat: 1.2, bounce: [0.22, 0.15, 0.13], clouds: { cover: 0.55, lit: W(1, 0.55, 0.36, 1.5), shade: W(0.36, 0.3, 0.5) }, shadowTint: [0.012, 0.0, 0.03] };
/** Đêm trăng: xanh sâu, đèn ấm. */
const NIGHT = { night: true, sun: [-60, 42], sunCol: W(0.36, 0.52, 1, 0.42), zen: W(0.006, 0.014, 0.055), hor: W(0.045, 0.085, 0.2), haze: W(0.05, 0.09, 0.2), glow: 0.25, exp: 1.75, sat: 1.15, lamp: 1, bounce: [0.02, 0.026, 0.05], bloom: 0.55, bloomTh: 0.6, ray: 0.05, con: 0.2, shadowTint: [0.0, 0.006, 0.03], clouds: { cover: 0.47, lit: W(0.3, 0.42, 0.8, 0.22), shade: W(0.02, 0.035, 0.09) }, moon: [0.34, 0.36, -1] };
const L = (base, o = {}) => ({ ...base, ...o, clouds: { ...base.clouds, ...(o.clouds ?? {}) } });

const GREENS = [hex('#3f6b2c'), hex('#577f34'), hex('#2f5628'), hex('#6d9440')];
const DARKG = [hex('#2c5230'), hex('#3a6335'), hex('#234528')];
const SAKURA = [hex('#f7c6d4'), hex('#fbdde5'), hex('#f2a9c0'), hex('#ffeef2')];
const MOMIJI = [hex('#d23a1c'), hex('#e8622a'), hex('#b32416'), hex('#f08a34')];
const GINGKO = [hex('#f1b82d'), hex('#f7cf4d'), hex('#dd9a22')];
const scatter = (n, seed, fn) => { const R = rng(seed), out = []; for (let i = 0; i < n * 20 && out.length < n; i++) { const q = fn(R, i); if (q) out.push(q); } return out; };
/** Rải nhiều kiểu cây khác nhau lên các vị trí. */
const spread = (meshes, list) => meshes.map((m, i) => inst(m, list.filter((_, j) => j % meshes.length === i)));
const sakuraTree = (seed, o = {}) => tree({ seed, h: 7.5, r: 0.3, spread: 0.8, levels: 4, kids: 3, leaves: 120, size: 0.13, clumpR: 0.85, cols: SAKURA, bark: hex('#3d2c26'), asp: 0.8, soft: 0.6, sy: 0.75, ...o });
const mapleTree = (seed, cols, o = {}) => tree({ seed, h: 6.5, r: 0.22, spread: 0.85, levels: 4, kids: 3, leaves: 95, size: 0.17, clumpR: 0.9, cols, flat: 0.45, sy: 0.4, asp: 0.85, soft: 0.6, ...o });

// ----- Chi tiết dùng chung -----
/** Chùa năm tầng, cao khoảng 32 m. */
function pagoda(M, { red = false } = {}) {
  const post = red ? hex('#d23f22') : hex('#6d432a'), P = red ? MAT.PAINT : MAT.WOOD, white = hex('#f6efe0'), roof = red ? hex('#4c5b66') : hex('#4a4d50'), under = red ? hex('#c8432a') : hex('#6d432a');
  M.box(0, -3, 0, 12, 4.2, 12, hex('#aaa295'), MAT.STONE); let y = 1.2;
  for (let i = 0; i < 5; i++) {
    const s = 7.4 - i * 0.62, h = i ? 2.7 : 3.7, rw = s + 5.4 - i * 0.18;
    M.box(0, y, 0, s, h, s, white, MAT.PLASTER);
    for (let q = 0; q < 4; q++) M.at(0, 0, 0, (q * Math.PI) / 2, () => {
      for (let k = 0; k < 4; k++) M.tube([[-s / 2 + (k * s) / 3, y, s / 2], [-s / 2 + (k * s) / 3, y + h, s / 2]], 0.19, post, P, 10);
      for (const v of [0.02, 0.3, 0.8, 0.93]) M.box(0, y + h * v, s / 2 + 0.02, s + 0.5, 0.17, 0.24, post, P);
      M.box(0, y + h * 0.05, s / 2 + 0.04, s / 3 - 0.3, h * 0.72, 0.12, red ? hex('#a02a18') : hex('#4b2d1c'), P); for (const e of [-1, 1]) for (let k = 0; k < 7; k++) M.box((e * s) / 3 - s / 9 + (k * s) / 27, y + h * 0.34, s / 2 + 0.08, 0.07, h * 0.42, 0.07, red ? hex('#2f7d5c') : hex('#5a3a26'), P);
      for (let k = 0; k <= 9; k++) M.box(-s / 2 + (k * s) / 9, y + h * 0.93, s / 2 + 0.45, 0.2, 0.34, 1.15, post, P);
      if (i) { for (const v of [0.45, 0.85]) M.box(0, y + v, s / 2 + 0.72, s + 1.6, 0.09, 0.09, post, P); for (let k = 0; k <= 8; k++) M.box(-s / 2 - 0.7 + (k * (s + 1.4)) / 8, y, s / 2 + 0.72, 0.09, 0.95, 0.09, post, P); M.box(0, y - 0.12, s / 2 + 0.4, s + 1.7, 0.14, 0.9, post, P); }
    });
    M.at(0, y + h + 0.2, 0, 0, () => hipRoof(M, { w: rw, d: rw, h: i === 4 ? 2.6 : 1.75, rw: i === 4 ? 0.7 : s - 0.9, rd: i === 4 ? 0.7 : s - 0.9, lift: 0.72, curve: 1.35, col: roof, under, thick: 0.24, nu: 30 }));
    y += h + 1.72;
  }
  y += 0.75; const br = hex('#8a7a4c'); M.box(0, y, 0, 1.1, 0.5, 1.1, br, MAT.METAL); M.ball(0, y + 0.65, 0, 0.5, br, MAT.METAL, 0.7); M.tube([[0, y, 0], [0, y + 8.6, 0]], [0.11, 0.06], br, MAT.METAL, 8);
  for (let i = 0; i < 9; i++) M.lathe(0, y + 1.5 + i * 0.6, 0, [[0.2, 0], [0.66 - i * 0.045, 0.02], [0.66 - i * 0.045, 0.14], [0.2, 0.16]], br, MAT.METAL, 18); M.ball(0, y + 7.4, 0, 0.24, br, MAT.GOLD); M.ball(0, y + 8.3, 0, 0.17, br, MAT.GOLD, 1.4);
}
/** Đèn đá (tōrō), cao khoảng 2 m. */
function stoneLantern(M) {
  const c = hex('#9b968a'), S = MAT.STONE; M.lathe(0, 0, 0, [[0.52, 0], [0.5, 0.16], [0.34, 0.24], [0.2, 0.3], [0.17, 0.75], [0.2, 0.8], [0.17, 0.85], [0.19, 1.2], [0.4, 1.34], [0.42, 1.44], [0.3, 1.46]], c, S, 20);
  for (const s of [-1, 1]) for (const z of [-1, 1]) M.box(s * 0.2, 1.46, z * 0.2, 0.11, 0.38, 0.11, c, S); M.box(0, 1.46, 0, 0.33, 0.38, 0.33, hex('#ffc46b'), MAT.GLOW); M.box(0, 1.8, 0, 0.56, 0.08, 0.56, c, S);
  M.at(0, 1.86, 0, 0, () => hipRoof(M, { w: 1.06, d: 1.06, h: 0.32, rw: 0.18, rd: 0.18, lift: 0.1, col: c, mat: S, under: c, thick: 0.07, rafters: false, ridge: false, nu: 12 })); M.lathe(0, 2.16, 0, [[0.1, 0], [0.15, 0.08], [0.07, 0.14], [0.12, 0.24], [0.0, 0.38]], c, S, 14);
}
const lanternR = (r, h, y) => { const t = clamp(y / h) * 2 - 1; return r * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 3.4)), 0.42) * 0.34 + r * 0.66 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 6)), 0.3); };
/** Đèn lồng giấy: có nan ngang, vành đen trên dưới. Đáy ở y = 0. */
function paperLantern(M, r, h, col, ribs = 14) {
  const y0 = h * 0.07, H = h * 0.86; M.grid(48, ribs * 6, (u, v) => { const a = -u * 6.28318, y = y0 + v * H, R = lanternR(r, h, y) * (1 - 0.02 * Math.abs(Math.cos(v * ribs * Math.PI)) ** 6); return [Math.cos(a) * R, y, Math.sin(a) * R]; }, col, MAT.GLOW + 13);
  const k = lanternR(r, h, y0) * 1.03, b = hex('#1c1512'); for (const y of [0, h * 0.91]) M.lathe(0, y, 0, [[0, 0], [k, 0], [k * 1.02, h * 0.045], [k, h * 0.09], [0, h * 0.09]], b, MAT.PAINT, 32); for (const y of [0.02, 0.07]) M.lathe(0, h * y, 0, [[k * 1.03, 0], [k * 1.03, h * 0.012]], hex('#c9993a'), MAT.GOLD, 32); M.tube([[0, h, 0], [0, h * 1.35, 0]], r * 0.05, b, 0, 6);
}
/** Chữ thành hình khối: tô chữ lên khung vẽ rồi đặt từng ô lên bề mặt. */
function textOn(M, text, w, h, map, col, rows = 1) {
  const S = 110, c = document.createElement('canvas'); c.width = S * 1; c.height = S * rows; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.font = `900 ${S * 0.98}px "HGSoeiKakupoptai","Yu Mincho","MS Mincho",serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 5; x.strokeStyle = '#fff'; [...text].forEach((ch, i) => { x.fillText(ch, S / 2, S * (i + 0.52)); x.strokeText(ch, S / 2, S * (i + 0.52)); });
  const D = x.getImageData(0, 0, c.width, c.height).data; for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) if (D[(j * c.width + i) * 4] > 120) { const u = i / c.width, v = 1 - j / c.height, a = 1 / c.width, b = 1 / c.height; M.quad(map(u, v - b), map(u + a, v - b), map(u + a, v), map(u, v), col, MAT.PAINT); }
}
function fox(M) {
  const c = hex('#d9d4c8'), S = MAT.STONE; M.box(0, 0, 0, 0.7, 0.8, 0.95, hex('#a39d92'), S); M.box(0, 0.8, 0, 0.8, 0.1, 1.05, hex('#8d877c'), S);
  M.tube([[0, 0.92, -0.26], [0, 1.15, -0.2], [0, 1.45, 0.02], [0, 1.68, 0.12], [0, 1.86, 0.17]], [0.17, 0.21, 0.15, 0.1, 0.1], c, S, 14); for (const s of [-1, 1]) { M.tube([[s * 0.08, 1.42, 0.1], [s * 0.09, 0.92, 0.2]], [0.06, 0.05], c, S, 8); M.ball(s * 0.13, 1.02, -0.12, 0.15, c, S, 0.8); M.tube([[s * 0.06, 1.9, 0.12], [s * 0.09, 2.12, 0.1]], [0.05, 0.008], c, S, 6); }
  M.tube([[0, 1.88, 0.12], [0, 1.85, 0.28], [0, 1.8, 0.42]], [0.11, 0.08, 0.03], c, S, 10); M.tube([[0, 1.0, -0.35], [0.05, 1.35, -0.5], [0, 1.75, -0.42], [0, 1.98, -0.36]], [0.05, 0.12, 0.11, 0.01], c, S, 10); M.tube([[-0.13, 1.6, 0.07], [0, 1.52, 0.22], [0.13, 1.6, 0.07]], [0.055, 0.075, 0.055], hex('#d5321f'), MAT.PAINT, 8);
}
function guardian(M, x, y, z, s) {
  const c = hex(s > 0 ? '#5f8f7a' : '#b5553a'), g = hex('#c99a3a'); M.at(x, y, z, 0, () => { M.ball(0, 0.25, 0, 0.8, hex('#4b4640'), MAT.STONE, 0.45, 0.6, s + 3); for (const k of [-1, 1]) M.tube([[k * 0.42, 0.4, 0.1], [k * 0.34, 1.1, 0.15], [k * 0.2, 1.7, 0]], [0.16, 0.2, 0.26], c, MAT.PAINT, 10); M.tube([[0, 1.6, 0], [0, 2.2, 0.05], [0, 2.7, 0]], [0.42, 0.5, 0.36], c, MAT.PAINT, 14); M.ball(0, 3.05, 0.06, 0.3, c, MAT.PAINT); M.tube([[0.4, 2.55, 0], [0.85, 2.7, 0.15], [0.8, 3.3, 0.2]], [0.16, 0.13, 0.1], c, MAT.PAINT, 8); M.tube([[-0.4, 2.55, 0], [-0.85, 2.2, 0.2], [-0.5, 1.8, 0.4]], [0.16, 0.13, 0.1], c, MAT.PAINT, 8); M.lathe(0, 1.35, 0, [[0.62, 0], [0.46, 0.4], [0.48, 0.5]], g, MAT.GOLD, 16); for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; M.tube([[Math.cos(a) * 0.3, 3.05 + Math.sin(a) * 0.3, -0.02], [Math.cos(a) * 0.52, 3.05 + Math.sin(a) * 0.55, -0.05]], [0.07, 0.01], hex('#2b2320'), 0, 5); } });
}
/** Nai Nara, nhìn về +x, cao vai khoảng 0,9 m. */
function deer({ stag = false, graze = false, lie = false }) {
  const M = new Mesh(), c = hex('#a8693a'), b = hex('#8a5230'), lt = hex('#ead9bf'), F = MAT.FUR, k = hex('#2a1c14'), y = lie ? 0.42 : 0.92;
  M.tube([[-0.62, y - 0.02, 0], [-0.55, y + 0.02, 0], [-0.3, y + 0.03, 0], [0.05, y - 0.02, 0], [0.38, y + 0.02, 0], [0.56, y + 0.07, 0], [0.64, y + 0.1, 0]], [0.05, 0.19, 0.235, 0.24, 0.225, 0.17, 0.08], c, F, 22);
  M.tube([[-0.42, y - 0.16, 0], [0, y - 0.19, 0], [0.36, y - 0.14, 0]], [0.08, 0.12, 0.08], lt, F, 14);
  const R = rng(3); for (let i = 0; i < 70; i++) { const s = i % 2 ? 1 : -1, x = -0.5 + R() * 0.95, a = 0.25 + R() * 0.95, r = 0.236 - 0.09 * Math.pow(Math.abs(x) * 1.5, 3); M.ball(x, y + 0.01 + Math.sin(a) * r, s * Math.cos(a) * r, 0.016 + R() * 0.008, lt, F, 1, 0, 0, 6); }
  const nk = graze ? [[0.5, y + 0.06, 0], [0.74, y - 0.1, 0.02], [0.9, y - 0.42, 0.04], [0.98, y - 0.62, 0.05]] : [[0.5, y + 0.06, 0], [0.66, y + 0.26, 0], [0.75, y + 0.5, 0.01], [0.78, y + 0.66, 0.02]];
  M.tube(nk, [0.18, 0.125, 0.095, 0.09], c, F, 16); const h = nk[3], q = (dx, dy, dz) => (graze ? [h[0] + dx * 0.45 + dy * 0.7, h[1] + dy * 0.6 - dx * 0.75, h[2] + dz] : [h[0] + dx, h[1] + dy, h[2] + dz]);
  M.tube([q(-0.09, 0.05, 0), q(0.02, 0.07, 0), q(0.14, 0.03, 0), q(0.27, -0.03, 0), q(0.33, -0.045, 0)], [0.05, 0.1, 0.085, 0.052, 0.034], c, F, 16); M.ball(...q(0.345, -0.04, 0), 0.03, k, MAT.PAINT, 0.8, 0, 0, 10); M.tube([q(0.12, -0.03, 0), q(0.3, -0.075, 0)], [0.05, 0.03], lt, F, 10);
  for (const s of [-1, 1]) { M.ball(...q(0.11, 0.055, s * 0.078), 0.021, hex('#120c08'), MAT.METAL, 1, 0, 0, 10); M.tube([q(-0.02, 0.1, s * 0.06), q(-0.07, 0.17, s * 0.15), q(-0.1, 0.2, s * 0.24)], [0.025, 0.055, 0.008], b, F, 8); if (stag) { const an = hex('#8b6b4a'), t = [q(0, 0.14, s * 0.045), q(-0.08, 0.32, s * 0.12), q(-0.08, 0.52, s * 0.2), q(0.0, 0.7, s * 0.2)]; M.tube(t, [0.024, 0.021, 0.017, 0.006], an, MAT.WOOD, 7); M.tube([t[1], q(0.08, 0.42, s * 0.16)], [0.017, 0.005], an, MAT.WOOD, 6); M.tube([t[2], q(-0.17, 0.66, s * 0.27)], [0.015, 0.005], an, MAT.WOOD, 6); } }
  M.tube([[-0.6, y + 0.1, 0], [-0.7, y, 0], [-0.7, y - 0.12, 0]], [0.05, 0.05, 0.01], b, F, 8); M.ball(-0.6, y - 0.03, 0, 0.13, lt, F, 1, 0, 0, 12);
  if (lie) for (const s of [-1, 1]) { M.tube([[0.38, 0.3, s * 0.13], [0.6, 0.12, s * 0.17], [0.36, 0.06, s * 0.2]], [0.07, 0.045, 0.03], b, F, 8); M.tube([[-0.4, 0.34, s * 0.14], [-0.15, 0.14, s * 0.24], [-0.45, 0.07, s * 0.26]], [0.13, 0.06, 0.03], b, F, 8); }
  else for (const s of [-1, 1]) { const f = s * 0.05; M.tube([[0.42, y - 0.08, s * 0.1], [0.43 + f, 0.5, s * 0.105], [0.42 + f * 1.6, 0.27, s * 0.1], [0.43 + f * 1.6, 0.04, s * 0.1]], [0.095, 0.05, 0.032, 0.028], c, F, 10); M.tube([[-0.42, y - 0.02, s * 0.11], [-0.4 - f, 0.62, s * 0.125], [-0.54 - f, 0.4, s * 0.12], [-0.49 - f, 0.04, s * 0.115]], [0.16, 0.085, 0.036, 0.028], c, F, 10); for (const x of [0.44 + f * 1.6, -0.48 - f]) M.box(x, 0, s * 0.105, 0.075, 0.055, 0.055, k); }
  return M;
}

const PLACES = {
  kinkaku() {
    const M = new Mesh(), gold = hex('#f3a93a'), goldD = hex('#c47d1c'), wood = hex('#6b4527'), white = hex('#f3ede0'), shingle = hex('#5b4a3d');
    const floor = (w, d, y, h, wall, post, mat, nx, nz, open) => {
      M.box(0, y, 0, w, h, d, wall, mat === MAT.GOLD ? MAT.GOLD : MAT.PLASTER);
      for (const [n, len, off, ax] of [[nx, w, d, 0], [nz, d, w, 1]]) for (const s of [-1, 1]) for (let i = 0; i <= n; i++) {
        const t = -len / 2 + (len * i) / n, x = ax ? (s * off) / 2 : t, z = ax ? t : (s * off) / 2;
        M.box(x, y, z, 0.2, h, 0.2, post, mat);
        if (i < n) { const c = t + len / n / 2, X = ax ? (s * off) / 2 + s * 0.05 : c, Z = ax ? c : (s * off) / 2 + s * 0.05, k = len / n - 0.24; if (open) M.box(X, y + h * 0.5, Z, ax ? 0.08 : k, h * 0.42, ax ? k : 0.08, hex('#3a2415'), MAT.WOOD); else { M.box(X, y + h * 0.14, Z, ax ? 0.05 : k * 0.86, h * 0.62, ax ? k * 0.86 : 0.05, i % 2 ? goldD : hex('#8a5a14'), mat); M.box(X, y + h * 0.42, Z, ax ? 0.08 : k * 0.9, 0.07, ax ? k * 0.9 : 0.08, gold, mat); } }
      }
      for (const k of [0, 0.86]) { M.box(0, y + h * k, d / 2, w + 0.24, 0.18, 0.26, post, mat); M.box(0, y + h * k, -d / 2, w + 0.24, 0.18, 0.26, post, mat); M.box(w / 2, y + h * k, 0, 0.26, 0.18, d + 0.24, post, mat); M.box(-w / 2, y + h * k, 0, 0.26, 0.18, d + 0.24, post, mat); }
    };
    const rail = (w, d, y, col, mat) => { M.box(0, y - 0.16, 0, w + 0.2, 0.16, d + 0.2, col, mat); for (const s of [-1, 1]) { for (const h of [0.35, 0.62, 0.9]) { M.box(0, y + h, (s * d) / 2, w + 0.5, 0.07, 0.08, col, mat); M.box((s * w) / 2, y + h, 0, 0.08, 0.07, d + 0.5, col, mat); } for (let i = 0; i <= 12; i++) { M.box(-w / 2 + (w * i) / 12, y, (s * d) / 2, 0.07, 0.95, 0.07, col, mat); M.box((s * w) / 2, y, -d / 2 + (d * i) / 12, 0.07, 0.95, 0.07, col, mat); } } };
    const roofY = (y, o) => M.at(0, y, 0, 0, () => hipRoof(M, { col: shingle, mat: MAT.THATCH, curve: 1.5, thick: 0.2, lift: 0.55, ...o }));
    M.at(0, 0.75, 0, 0, () => {
      M.box(0, -0.9, 0, 14.6, 0.75, 11, hex('#8d877c'), MAT.STONE); rail(13.4, 9.8, 0.05, wood, MAT.WOOD);
      floor(11.4, 8, 0.05, 3.1, white, wood, MAT.WOOD, 6, 4, true); M.box(0, 3.1, 0, 12.2, 0.2, 8.8, wood, MAT.WOOD);
      rail(13, 9.5, 3.5, gold, MAT.GOLD); floor(11.4, 8, 3.5, 2.9, gold, goldD, MAT.GOLD, 6, 4);
      roofY(6.3, { w: 16.2, d: 12.8, h: 1.75, rw: 7.2, rd: 6.8, ridge: false, under: hex('#c98a18') });
      rail(7.4, 7.2, 8.15, gold, MAT.GOLD); floor(5.7, 5.7, 8.15, 2.5, gold, goldD, MAT.GOLD, 3, 3);
      roofY(10.5, { w: 9.8, d: 9.8, h: 2.5, rw: 0.5, rd: 0.5, lift: 0.6, under: hex('#c98a18') });
      M.lathe(0, 12.95, 0, [[0.4, 0], [0.42, 0.18], [0.16, 0.32], [0.2, 0.5], [0.02, 0.62]], gold, MAT.GOLD, 16);
      // phượng hoàng trên đỉnh
      M.at(0, 13.55, 0, 0.5, () => { M.ball(0, 0.42, 0, 0.22, gold, MAT.GOLD, 0.8); M.tube([[0.1, 0.5, 0], [0.26, 0.82, 0], [0.36, 0.9, 0]], [0.09, 0.05, 0.03], gold, MAT.GOLD); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) M.tube([[0, 0.45, s * 0.1], [-0.12 - i * 0.05, 0.75 + i * 0.07, s * (0.3 + i * 0.07)]], [0.045, 0.02], gold, MAT.GOLD, 5); for (let i = 0; i < 5; i++) M.tube([[-0.15, 0.4, 0], [-0.5 - i * 0.03, 0.55 + i * 0.14, (i - 2) * 0.07]], [0.05, 0.02], gold, MAT.GOLD, 5); M.tube([[0, 0, 0.05], [0, 0.35, 0.05]], 0.03, gold, MAT.GOLD, 5); });
      M.at(-8.6, 0, 1.6, 0, () => { M.box(0, -0.05, 0, 4.4, 0.18, 3, wood, MAT.WOOD); for (const x of [-1.9, 1.9]) for (const z of [-1.2, 1.2]) M.box(x, -0.9, z, 0.2, 3.4, 0.2, wood, MAT.WOOD); M.at(0, 2.5, 0, 0, () => gableRoof(M, { w: 5.4, d: 4.2, h: 1.2, col: shingle, mat: MAT.THATCH, wall: white, ridge: false })); });
    });
    // bờ hồ, đảo đá, đồi
    const shore = (x, z) => { const d = Math.max(0, -z - 4 + 2.4 * Math.sin(x * 0.13) + 1.6 * Math.sin(x * 0.37 + 2)); return -0.7 + Math.min(1.15, d * 0.4) + 0.5 * fbm(x * 0.12, z * 0.12, 3) * Math.min(1, d) + Math.max(0, d - 14) * 0.24 + Math.max(0, d - 34) * 0.34; };
    const T = new Mesh(); terrain(T, -90, 90, -120, 3, 180, 120, shore, (p) => mixc(hex('#6f7f3a'), hex('#4f6a30'), fbm(p[0] * 0.2, p[2] * 0.2, 3)));
    const isl = new Mesh(); for (const [x, z, r] of [[-15, 9, 2.3], [15.5, 7, 1.9], [19, 11, 1.2], [-20, 12, 1.1]]) { isl.ball(x, -0.25, z, r, hex('#5d7436'), MAT.GROUND, 0.33, 0.3, x); for (let i = 0; i < 9; i++) { const a = i * 0.7 + x; rock(isl, x + Math.cos(a) * r * 0.95, 0.02, z + Math.sin(a) * r * 0.95, 0.3 + 0.25 * Math.abs(Math.sin(i * 5.1)), hex('#77736b'), i + x); } }
    for (let i = 0; i < 90; i++) { const x = -44 + i * 1.0 + Math.sin(i * 7) * 0.4; let z = 2; while (z > -14 && shore(x, z) < -0.05) z -= 0.25; rock(isl, x, 0.02, z + 0.1, 0.35 + 0.4 * Math.abs(Math.sin(i * 3.3)), hex('#807b72'), i); }
    const pines = [1, 2, 3].map((s) => pine({ seed: s, h: 6 })), maple = [mapleTree(3, MOMIJI), mapleTree(5, [...MOMIJI, ...GINGKO])], round = [bush({ seed: 1, r: 2.8, n: 1700, cols: GREENS, size: 0.34, trunk: 2.6 }), bush({ seed: 2, r: 3.1, n: 1700, cols: DARKG, size: 0.36, trunk: 3 }), bush({ seed: 3, r: 2.7, n: 1700, cols: MOMIJI, size: 0.32, trunk: 2.4 }), bush({ seed: 4, r: 2.9, n: 1700, cols: [hex('#a9a03a'), hex('#7f9438'), hex('#c78f2e')], size: 0.33, trunk: 2.6 })], cd = [cedar({ seed: 1, h: 15 }), cedar({ seed: 2, h: 18 })];
    const g = (x, z) => shore(x, z);
    const forest = scatter(420, 4, (R) => { const x = -70 + R() * 140, z = -13 - R() * 62; if (Math.abs(x) < 13 && z > -17) return null; return [x, g(x, z) - 0.2, z, R() * 6, 0.8 + R() * 0.7, 0.85 + R() * 0.3]; });
    return {
      items: [M, T, isl, ...spread(pines, [[-15, 0.2, 8.6, 1, 0.72], [15.4, 0.15, 7, 2.6, 0.62], [11.5, g(11.5, -7) - 0.1, -7, 0.4, 1.0], [-13.5, g(-13.5, -8), -8, 2, 1.05], [19, g(19, -8), -8, 3.4, 1.15], [-22, g(-22, -9), -9, 5, 1.1]]), ...spread(maple, [[-18.5, g(-18.5, -8), -8.5, 0, 0.95], [15.5, g(15.5, -9.5), -9.5, 2, 1.0], [25, g(25, -8), -8, 4, 1.1], [-27, g(-27, -9), -9, 1, 1.15]]), ...spread(round, forest), ...spread(cd, scatter(120, 8, (R) => { const x = -65 + R() * 130, z = -24 - R() * 50; return [x, g(x, z) - 0.3, z, R() * 6, 0.7 + R() * 0.55, 0.8 + R() * 0.3]; }))],
      water: true, nearest: 14, focus: { c: [0, 4, -4], r: 34 }, cam: { eye: [7.5, 3.4, 32], at: [0.4, 6.6, 0], fov: 44 },
      lamps: [{ p: [0, 3, 5.6], r: 9 }, { p: [-5, 5.2, 7], r: 11 }, { p: [5, 5.2, 7], r: 11 }, { p: [9, 5, 1], r: 10 }, { p: [0, 9.6, 6], r: 9 }],
      day: L(DAY, { sun: [-148, 24], sunCol: W(1, 0.86, 0.66, 3.4), clouds: { cover: 0.55, x: 4, z: 2 }, rip: 0.9 }), night: L(NIGHT, { sun: [150, 40], rip: 0.7, clouds: { x: 2 } })
    };
  },
  fuji() {
    const M = new Mesh(), F = new Mesh();
    // núi Phú Sĩ: hình nón thoải, miệng núi bằng, rãnh chạy dọc sườn, tuyết phủ phần trên
    const cx = -330, cz = -5200, H = 1400;
    const prof = (r) => { const t = r / 3700; return t < 0.06 ? H * (0.975 + 0.025 * smooth(0.03, 0.06, t)) : (H * (Math.exp(-(t - 0.06) * 2.0) - 0.152)) / 0.848; };
    F.grid(420, 150, (u, v) => {
      const a = u * 6.28318, r = 3700 * Math.pow(v, 1.5), g = Math.pow(ridged(Math.cos(a) * 5 + 9 + r * 0.0004, Math.sin(a) * 5 + 9, 5), 1.2), k = smooth(0.03, 0.2, r / 3300) * (1 - smooth(0.6, 1, r / 3300));
      return [cx + Math.cos(a) * r, prof(r) - 130 * k * (1 - g) + (r < 200 ? 26 * noise(Math.cos(a) * 3 + 5, Math.sin(a) * 3 + 5) : 0) - 190, cz + Math.sin(a) * r];
    }, (p, n) => { const q = p[1] + 190, line = H * 0.56 + 190 * (fbm(p[0] * 0.007, p[2] * 0.007, 4) - 0.5) + (ridged(p[0] * 0.012, p[2] * 0.004, 3) - 0.5) * 260; const s = smooth(line - 40, line + 60, q); return mixc(mixc(hex('#3d5a5c'), hex('#5a5f77'), smooth(200, 700, q)), hex('#f4f8ff'), s); }, MAT.FAR, true);
    // núi thấp và thung lũng
    for (const [z, h, x, c, k] of [[-3000, 330, 0, '#42685f', 1], [-2050, 230, 7, '#3f6b50', 2], [-1350, 150, 15, '#3d6a3d', 3]]) terrain(F, -3200, 3200, z - 500, z + 420, 220, 26, (X, Z) => { const e = smooth(z + 420, z, Z); const gap = smooth(120, 1100, Math.abs(X + 230 - 60 * k)); return -205 + h * e * (0.16 + 0.95 * gap) * (0.35 + 1.25 * ridged(X * 0.0011 + x, Z * 0.0011 + x, 5)); }, hex(c), MAT.FAR);
    terrain(M, -2600, 2600, -3400, -60, 60, 60, (x, z) => -206 + 3 * fbm(x * 0.01, z * 0.01, 3), (p) => mixc(hex('#7f9a56'), hex('#a7a66c'), noise(p[0] * 0.012, p[2] * 0.012)), MAT.FAR);
    const house = [0, 1, 2, 3].map((i) => { const m = new Mesh(), c = ['#3f4d63', '#7b4436', '#4a4f57', '#58697a'][i]; m.box(0, 0, 0, 9, 6 + i, 8, hex(['#efe7d8', '#e2dccd', '#f5f2ea', '#d9cfbd'][i]), MAT.PLASTER); m.at(0, 6 + i, 0, 0, () => gableRoof(m, { w: 10.5, d: 9.6, h: 2.6, col: hex(c), ridge: false, wall: hex('#efe7d8') })); for (const x of [-2.4, 1.6]) for (const y of [1.2, 3.8]) m.box(x, y, 4.03, 1.6, 1.3, 0.1, hex('#ffd98a'), MAT.WINDOW); return m; });
    const town = scatter(1900, 3, (R) => { const x = -1100 + R() * 2100, z = -420 - R() * 1500, d = noise(x * 0.004 + 4, z * 0.004); return d < 0.42 ? null : [x, -205, z, Math.floor(R() * 4) * 1.57 + 0.2, 0.9 + R() * 0.7, 0.85 + R() * 0.3]; });
    // đồi gần và chùa năm tầng
    const hill = (x, z) => -1.7 - Math.max(0, -z - 26) * 0.16 - Math.pow(Math.max(0, -z - 46), 1.35) * 0.35 - Math.pow(Math.max(0, -x - 6), 1.5) * 0.05 + 1.2 * fbm(x * 0.09, z * 0.09, 3) + smooth(4, 18, x) * 2.2;
    terrain(M, -70, 70, -130, 24, 120, 100, hill, (p) => mixc(hex('#4d6a30'), hex('#76833f'), fbm(p[0] * 0.3, p[2] * 0.3, 3)));
    const P = new Mesh(); pagoda(P, { red: true });
    const sk = [1, 2, 3].map((s) => sakuraTree(s * 11)), hd = [bush({ seed: 9, r: 3, n: 1800, cols: DARKG, size: 0.32, trunk: 1.5 }), bush({ seed: 10, r: 3.2, n: 1800, cols: SAKURA, size: 0.3, trunk: 1.7 }), bush({ seed: 12, r: 2.8, n: 1800, cols: GREENS, size: 0.32, trunk: 1.5 })];
    const T = (x, z, s, a = x) => [x, hill(x, z) - 0.2, z, a, s, 1], gr = [1, 2, 3].map((s) => grassTuft({ seed: s + 40, n: 26, h: 0.42, w: 0.02, cols: [hex('#5d8436'), hex('#7a9a44'), hex('#94a653')] }));
    return {
      items: [M, { ...inst(F, [[0, 0, 0, 0, 1, 1]]), noShadow: true }, inst(P, [[13.5, hill(13.5, -36) - 0.7, -36, 0.35, 1, 1]]), ...spread(house, town).map((x) => ({ ...x, noShadow: true })), ...spread(sk, [T(-12.5, -13, 1.05), T(-17, -20, 1.2), T(22, -24, 1.15), T(4.5, -43, 0.95), T(-9.5, -31, 1.0), T(26.5, -34, 1.2), T(19.5, -14, 0.95), T(-25, -30, 1.3), T(0, -52, 1), T(-14, -45, 1.1), T(11.5, -20, 0.62)]), ...spread(gr, scatter(9000, 41, (R) => { const z = 5 - Math.pow(R(), 1.5) * 42, x = (R() - 0.5) * (20 + (8 - z) * 1.3); return [x, hill(x, z) - 0.04, z, R() * 6, 0.5 + R() * 0.8, 0.8 + R() * 0.35]; })), ...spread(hd, scatter(130, 6, (R) => { const x = -48 + R() * 100, z = -46 - R() * 46; return [x, hill(x, z) - 0.4, z, R() * 6, 0.7 + R() * 0.5, 0.9 + R() * 0.2]; }))],
      nearest: 11, focus: { c: [2, 4, -30], r: 44 }, cam: { eye: [0, 5.2, 9], at: [0.6, 8.4, -30], fov: 44, far: 16000 },
      lamps: [{ p: [11.5, 5, -27], r: 60 }, { p: [16, 12, -28], r: 40 }, { p: [-12, 2, -8], r: 10 }],
      day: L(DAY, { sun: [-112, 27], sunCol: W(1, 0.9, 0.78, 3.2), fog: 0.00016, fogH: 0.0012, clouds: { cover: 0.5, base: 1500, top: 3300, x: 1.4, z: 0.6 } }), night: L(NIGHT, { sun: [-120, 36], fog: 0.00014, fogH: 0.001, lamp: 1.4, moon: [-0.4, 0.44, -1], clouds: { cover: 0.4, base: 1500, top: 3000 } })
    };
  },
  miyajima() {
    const M = new Mesh(), F = new Mesh(), G = new Mesh();
    torii(G, 16.6, { legs: true, col: hex('#e0431f') });
    M.at(0, 0, 0, 0, () => { for (let i = 0; i < 16; i++) rock(M, Math.sin(i * 9) * 8.4, -0.5, Math.cos(i * 5) * 5, 0.5 + 0.35 * Math.abs(Math.sin(i * 3)), hex('#5c574e'), i, 0.6); });
    for (const [z, h, s, c] of [[-2600, 520, 3, '#4d6b7c'], [-1700, 330, 8, '#46685f'], [-900, 150, 21, '#3f6444']]) terrain(F, -3400, 3400, z - 460, z + 300, 260, 30, (x, Z) => -12 + h * smooth(z + 300, z - 60, Z) * (0.25 + 1.35 * mount(x * 0.0013 + s, Z * 0.0016 + s, 5)) * (z === -900 ? smooth(60, 700, Math.abs(x + 60)) : 1), hex(c), MAT.FAR);
    // bờ đá, đèn đá và thông ở tiền cảnh
    const sh = (x, z) => -0.75 + 1.5 * smooth(20.5, 24, z + 0.05 * Math.abs(x) + 1.1 * Math.sin(x * 0.5)) + 0.25 * fbm(x * 0.5, z * 0.5, 3);
    terrain(M, -26, 26, 16, 34, 120, 50, sh, hex('#8f8468')); for (let i = 0; i < 46; i++) { const x = -20 + i * 0.9; rock(M, x, 0.05, 21.6 - 0.05 * Math.abs(x) - 1.1 * Math.sin(x * 0.5), 0.35 + 0.3 * Math.abs(Math.sin(i * 7)), hex('#6e685d'), i); }
    M.at(6.3, 0.6, 24.2, 0.2, () => stoneLantern(M), 1.05); M.at(-6.9, 0.65, 24.4, 0.2, () => stoneLantern(M), 1.05);
    // hành lang đền sơn đỏ trên mặt nước ở xa
    const S = new Mesh(); for (const s of [-1, 1]) S.at(s * 62, 0, -64, 0, () => { for (let i = -9; i <= 9; i++) for (const z of [-2, 2]) S.tube([[i * 2.6, -1, z], [i * 2.6, 5, z]], 0.2, hex('#d8431f'), MAT.PAINT, 8); S.box(0, 1.6, 0, 50, 0.35, 5, hex('#7a4c30'), MAT.WOOD); S.box(0, 2.6, 2.2, 50, 0.18, 0.15, hex('#d8431f'), MAT.PAINT); S.at(0, 5, 0, 0, () => gableRoof(S, { w: 54, d: 8.6, h: 2.6, col: hex('#5a4a40'), mat: MAT.THATCH, wall: hex('#f2ead8') })); });
    const pn = [pine({ seed: 4, h: 7, lean: -1.4 }), pine({ seed: 7, h: 7, lean: 1.2 })], hd = [bush({ seed: 5, r: 7, n: 1500, cols: DARKG, size: 0.9, trunk: 2 }), bush({ seed: 6, r: 6, n: 1500, cols: GREENS, size: 0.9, trunk: 2 })];
    return {
      items: [M, G, S, { ...inst(F, [[0, 0, 0, 0, 1, 1]]), noShadow: true }, inst(pn[0], [[11.6, 0.5, 22.5, 2.6, 1.25, 1]]), inst(pn[1], [[-12.4, 0.5, 22, 0.4, 1.3, 1]]), ...spread(hd, scatter(150, 2, (R) => { const s = R() < 0.5 ? -1 : 1, x = s * (44 + R() * 120), z = -82 - R() * 50; return [x, 1 + R() * 8, z, R() * 6, 0.9 + R() * 0.8, 0.8 + R() * 0.3]; }))],
      water: true, waterSize: 4000, nearest: 16, focus: { c: [0, 6, 4], r: 34 }, cam: { eye: [0, 3.7, 40], at: [0, 8.6, 0], fov: 41 },
      lamps: [{ p: [6.3, 2.4, 24.6], r: 7 }, { p: [-6.9, 2.4, 24.8], r: 7 }, { p: [0, 1.5, 9], r: 120 }],
      day: L(GOLD, { sun: [-17, 8.5], skyK: 1.7, fog: 0.00028, fogH: 0.003, bounce: [0.42, 0.26, 0.2], exp: 0.78, sat: 1.18, zen: W(0.07, 0.18, 0.5), hor: W(1, 0.62, 0.36), clouds: { cover: 0.52, x: 3.1, z: 1.2, base: 1000, top: 2300 } }), night: L(NIGHT, { sun: [150, 34], fog: 0.0004, fogH: 0.003, moon: [-0.2, 0.44, -1], lamp: 1.2, clouds: { cover: 0.42, x: 5 } })
    };
  },
  fushimi() {
    const M = new Mesh(), G = new Mesh(); torii(G, 3.7, { col: hex('#ee4a1c'), plaque: false, dark: hex('#231a17') });
    const px = (z) => -2.3 * (1 - Math.cos(Math.max(0, -z) * 0.075)) + 0.00001, py = (z) => Math.max(0, -z - 5) * 0.115, gates = [];
    for (let i = 0; i < 64; i++) { const z = 1.2 - i * 0.68, e = 0.05, a = Math.atan2(px(z - e) - px(z + e), -2 * e); gates.push([px(z), py(z), z, -a * 0 + Math.atan((px(z - 0.1) - px(z + 0.1)) / -0.2) * 1, 1 + 0.03 * Math.sin(i * 2.7), 0.9 + 0.2 * Math.abs(Math.sin(i * 1.9))]); }
    const gy = (x, z) => py(z) + smooth(1.9, 6, Math.abs(x - px(z))) * (1.0 + 1.1 * fbm(x * 0.3 + 5, z * 0.3 + 5, 3)) + Math.max(0, Math.abs(x - px(z)) - 6) * 0.22;
    terrain(M, -46, 46, -70, 14, 150, 150, (x, z) => gy(x, z) - 0.06, (p) => mixc(hex('#4a6a2c'), hex('#6d5a3a'), smooth(0.4, 0.62, fbm(p[0] * 0.5, p[2] * 0.5, 3))));
    for (let i = 0; i < 130; i++) { const z = 9 - i * 0.4, y = py(z); M.box(px(z), y - 0.22, z, 2.75, 0.24, 0.4, hex(i % 2 ? '#a39c90' : '#938c80'), MAT.STONE); }
    M.at(px(2) + 2.5, 0.1, 2.8, -0.3, () => stoneLantern(M), 0.98); M.at(-2.6, 0.1, 2.9, 0.3, () => stoneLantern(M), 0.98);
    for (const s of [-1, 1]) M.at(s * 2.25, 0.05, 4.5, s > 0 ? Math.PI : 0, () => fox(M, s), 0.95);
    const cd = [cedar({ seed: 3, h: 17, n: 7000 }), cedar({ seed: 5, h: 20, n: 7000 })], hd = [bush({ seed: 2, r: 2.6, n: 2400, cols: GREENS, size: 0.2, trunk: 2.4 }), bush({ seed: 3, r: 2.9, n: 2400, cols: [hex('#6f9a35'), hex('#8db244'), hex('#4c7d2e')], size: 0.2, trunk: 2.8 })], mp = [mapleTree(7, [hex('#8fbf45'), hex('#a8cf55'), hex('#6fa336')]), mapleTree(9, MOMIJI)];
    const ferns = [1, 2, 3].map((s) => grassTuft({ seed: s, n: 34, h: 0.3, w: 0.022, r: 0.3, cols: [hex('#4f8a35'), hex('#6da63f'), hex('#3d6f2c')] }));
    const off = (R, a, b) => { const z = 8 - R() * 62, s = R() < 0.5 ? -1 : 1, x = px(z) + s * (a + R() * b); return [x, gy(x, z) - 0.1, z]; };
    return {
      items: [M, inst(G, gates), ...spread(cd, scatter(90, 4, (R) => { const [x, y, z] = off(R, 6, 26); return [x, y - 0.3, z, R() * 6, 0.75 + R() * 0.5, 0.8 + R() * 0.3]; })), ...spread(hd, scatter(120, 5, (R) => { const [x, y, z] = off(R, 5, 24); return [x, y - 0.6, z, R() * 6, 0.7 + R() * 0.5, 0.85 + R() * 0.3]; })), ...spread(mp, [[-6.2, gy(-6.2, -1), -1.5, 0, 0.85, 1], [6.4, gy(6.4, -3), -3, 2, 0.95, 1], [7.5, gy(7.5, 3), 3, 1, 0.8, 1], [-8, gy(-8, -9), -9, 4, 1, 1]]), ...spread(ferns, scatter(5200, 6, (R) => { const [x, y, z] = off(R, 1.7, 9); return [x, y - 0.06, z, R() * 6, 0.6 + R() * 0.9, 0.8 + R() * 0.4]; }))],
      nearest: 6, focus: { c: [-1, 4, -10], r: 26 }, cam: { eye: [0.35, 1.75, 11.2], at: [-0.35, 2.55, -6], fov: 50 },
      lamps: [{ p: [-2.6, 1.9, 2.9], r: 3.2 }, { p: [2.4, 1.9, 2.8], r: 3.2 }, { p: [-0.4, 3.2, -4], r: 7 }, { p: [-1.4, 3.6, -12], r: 9 }, { p: [-3, 4.5, -20], r: 9 }],
      day: L(DAY, { sun: [62, 40], sunCol: W(1, 0.86, 0.62, 4.2), vol: 1.15, volFar: 46, volH: 0.05, fog: 0.004, fogH: 0.02, haze: W(0.55, 0.72, 0.5), exp: 0.74, skyK: 1.25, bounce: [0.3, 0.2, 0.12], clouds: { cover: 0.3 } }), night: L(NIGHT, { sun: [55, 44], vol: 0.35, volFar: 46, fog: 0.004, exp: 2, lamp: 1.15 })
    };
  },
  kaminarimon() {
    const M = new Mesh(), red = hex('#c8321d'), dred = hex('#8f2316'), tile = hex('#57616b'), wood = hex('#4a2a1c'), P = MAT.PAINT;
    // cổng: hai khoang tượng hai bên, đèn lồng treo giữa
    for (const x of [-5.6, -2.45, 2.45, 5.6]) for (const z of [-2.3, 0, 2.3]) { M.tube([[x, 0.35, z], [x, 7.1, z]], 0.36, red, P, 28); M.lathe(x, 0, z, [[0.62, 0], [0.62, 0.22], [0.46, 0.4], [0.37, 0.4]], hex('#a9a296'), MAT.STONE, 24); M.tube([[x, 0.4, z], [x, 0.85, z]], 0.375, hex('#b98a2e'), MAT.GOLD, 28); }
    for (const z of [-2.3, 2.3]) { M.box(0, 6.25, z, 12.4, 0.5, 0.42, red, P); M.box(0, 7.0, z, 13.2, 0.34, 0.5, dred, P); for (let i = 0; i < 27; i++) M.box(-6.2 + i * 0.477, 7.34, z + Math.sign(z) * 0.1, 0.22, 0.3, 0.9, i % 2 ? red : hex('#f0e6d2'), P); M.box(0, 7.62, z + Math.sign(z) * 0.35, 13.6, 0.24, 0.45, red, P); for (let i = 0; i < 24; i++) M.box(-6.2 + i * 0.54, 6.75, z + Math.sign(z) * 0.05, 0.3, 0.26, 0.5, hex('#2f7d5c'), P); }
    for (const x of [-5.6, -2.45, 2.45, 5.6]) M.box(x, 6.25, 0, 0.42, 0.5, 4.8, red, P);
    for (const s of [-1, 1]) { const c = s * 4.02; M.box(c, 0.35, -0.1, 2.5, 5.9, 0.2, hex('#5e1a12'), P); M.box(c, 0.3, 1.0, 2.45, 0.75, 2.2, hex('#7c2417'), P); for (let i = 0; i < 9; i++) M.box(c - 1.2 + i * 0.3, 1.05, 2.25, 0.07, 3.7, 0.07, dred, P); for (const y of [1.05, 2.9, 4.7]) M.box(c, y, 2.25, 2.5, 0.12, 0.1, dred, P); guardian(M, c, 1.05, 1.0, s); M.box(c, 4.9, 2.25, 2.45, 1.3, 0.1, hex('#f4ead6'), MAT.PLASTER); M.at(c, 5.05, 2.75, 0, () => paperLantern(M, 0.42, 0.95, hex('#f03a22')), 1); }
    M.at(0, 7.85, 0, 0, () => gableRoof(M, { w: 16.6, d: 10.4, h: 3.5, col: tile, wall: hex('#f3ead8'), lift: 0.55, inset: 1.5, trim: red, thick: 0.26 }));
    M.box(0, 11.75, 0, 15.6, 0.32, 0.7, tile); for (const s of [-1, 1]) { M.box(s * 7.95, 11.2, 0, 0.35, 1.7, 0.9, hex('#454d55')); M.tube([[s * 7.9, 12.7, 0], [s * 8.2, 13.2, 0], [s * 8.0, 13.55, 0]], [0.16, 0.12, 0.03], hex('#454d55')); }
    // đèn lồng khổng lồ
    M.at(0, 1.95, 0.2, 0, () => { paperLantern(M, 1.62, 3.9, hex('#e8331f'), 26); textOn(M, '雷門', 2.0, 3.3, (u, v) => { const a = (u - 0.5) * 1.25, y = 0.42 + v * 3.1, r = lanternR(1.62, 3.9, y) + 0.035; return [Math.sin(a) * r, y, Math.cos(a) * r]; }, hex('#171210'), 2); });
    M.at(-3.2, 7.3, 0, 0, () => {}, 1);
    // nền đá, phố Nakamise phía sau
    terrain(M, -60, 60, -120, 40, 40, 60, () => 0, hex('#b9afa0'), MAT.PAVE); M.box(0, 0, 0, 13.6, 0.2, 7.2, hex('#a8a094'), MAT.STONE);
    const shop = (s, i) => { const z = -8 - i * 5.2, x = s * 6.2; M.at(x, 0, z, 0, () => { M.box(s * 1.8, 0, 0, 5, 3.4, 5, hex('#efe3cc'), MAT.PLASTER); M.box(-s * 0.8, 0.5, 0, 0.3, 2.1, 4.2, hex('#ffcf87'), MAT.WINDOW); M.box(-s * 1.35, 2.75, 0, 1.3, 0.12, 5, i % 2 ? hex('#c5341f') : hex('#2f6f58'), P); M.at(s * 1.4, 3.4, 0, Math.PI / 2, () => gableRoof(M, { w: 5.2, d: 7.4, h: 1.5, col: hex('#3d6b5c'), wall: hex('#efe3cc') })); for (const k of [-1.6, 0, 1.6]) M.at(-s * 1.9, 2.15, k, 0, () => paperLantern(M, 0.22, 0.6, hex(k ? '#f5472c' : '#fff0d0'), 8)); }); };
    for (let i = 0; i < 14; i++) { shop(-1, i); shop(1, i); }
    const K = new Kit(), SN = [['人形焼', '#7a1f16', '#f7e6c4'], ['天ぷら', '#1f3a5c', '#f4efe2'], ['せんべい', '#c8322a', '#fff3da'], ['和菓子', '#efe4cd', '#3a1f16'], ['甘味処', '#2f5a46', '#f6efdc'], ['お土産', '#d9a127', '#2b1a12']];
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) K.put(s * (10.6 + i * 7.3), 0, -1.6 - i * 0.7, 0, () => { const n = SN[(s > 0 ? 3 : 0) + i], h = [8.6, 12.4, 10][(i + (s > 0 ? 1 : 0)) % 3];
      block(K, { w: 7, h, d: 9, wall: hex(['#c9b79b', '#a7705a', '#d8cfbf', '#8f8577', '#cdbfa6', '#b58d6c'][(s > 0 ? 3 : 0) + i]), mat: i % 2 ? MAT.BRICK : MAT.PLASTER, seed: 11 + i * 3 + (s > 0 ? 20 : 0), ac: 0.3 }); shopfront(K, { w: 6.8, sign: n[0], bg: n[1], fg: n[2], awn: [i % 2 ? '#b5341f' : '#2d5f8a', '#f4f0e6'], seed: 5 + i + (s > 0 ? 9 : 0), font: JP.kai });
      K.blade(K.text(n[0], { bg: n[1], fg: n[2], font: JP.kai }), -s * 2.9, 3.9, 0.5, 0.62, 2.4, 0.16, 0.5); for (let k = 0; k < 5; k++) K.lantern(-2.6 + k * 1.3, 2.62, 1.15, 0.17, 0.42, hex(k % 2 ? '#fff0d0' : '#e8402a'), undefined, 0.7); });
    crowd(K, [[-1.5, 0, 6.2, 0.1, { kimono: true, coat: hex('#c96f8d'), obi: hex('#e7c25a'), seed: 2, h: 1.6 }], [-0.75, 0, 6.0, -0.05, { kimono: true, coat: hex('#4a6fa5'), obi: hex('#e08a4a'), seed: 3, h: 1.64 }], [2.9, 0, 7.4, -0.3, { coat: hex('#d8d5cd'), seed: 5, bag: hex('#7a4a33') }], [0.6, 0, -4.5, 0, { coat: hex('#3b4a63'), seed: 8 }], [-0.9, 0, -8, 0.1, { coat: hex('#b5654a'), seed: 12 }], [1.1, 0, -11, 0, { coat: hex('#5d6b4d'), seed: 14 }], [-6.8, 0, 6.6, -1.3, { coat: hex('#7b3b36'), seed: 17 }], [7.4, 0, 5.4, 1.4, { coat: hex('#c9bfa8'), seed: 21, skirt: true }], [8.3, 0, 5.8, 1.5, { coat: hex('#30506a'), seed: 24 }]]);
    M.at(0, 0, -92, 0, () => { for (const x of [-9, -3, 3, 9]) M.tube([[x, 0, 0], [x, 10, 0]], 0.7, red, P, 12); M.box(0, 9.6, 0, 21, 2.6, 7, red, P); M.at(0, 6.6, 0, 0, () => {}); M.at(0, 12.2, 0, 0, () => irimoya(M, { w: 27, d: 14, h: 7.5, col: tile, lift: 0.9 })); });
    const Pg = new Mesh(); pagoda(Pg, { red: true });
    const sk = [sakuraTree(21), sakuraTree(33)], wl = [bush({ seed: 21, r: 3.2, n: 2600, cols: [hex('#7fae3d'), hex('#9cc34e'), hex('#5f9434')], size: 0.24, trunk: 3 })];
    return {
      items: [M, K.M, ...K.items.filter((x) => x !== K.M), inst(Pg, [[-27, 0, -66, 0.2, 1.05, 1]]), ...spread(sk, [[-11.8, 0, 5.8, 0, 0.92, 1], [12.4, 0, 5.4, 2, 0.95, 1], [-19, 0, 7, 1, 1, 1], [20, 0, 6.6, 3, 1.05, 1]]), inst(wl[0], [[-14, 0, -20, 0, 1.2, 1], [15, 0, -24, 1, 1.3, 1], [-18, 0, -34, 2, 1.4, 1], [19, 0, -44, 2, 1.4, 1]])],
      K, atlas: K.atlas, lights: K.lights, nearest: 13, focus: { c: [0, 5, 0], r: 27 }, cam: { eye: [1.9, 1.75, 21.5], at: [0.15, 5.7, 0], fov: 47 },
      lamps: [{ p: [0, 3.2, 3.4], r: 5.8, c: [1, 0.34, 0.14] }, { p: [-4, 4, 4.2], r: 2.4 }, { p: [4, 4, 4.2], r: 2.4 }, { p: [0, 3, -9], r: 4.9 }, { p: [0, 3, -20], r: 5.8 }, { p: [0, 3, -34], r: 6.7 }, { p: [0, 3, -52], r: 7.6 }, { p: [0, 6.6, 3.6], r: 3.6 }],
      day: L(DAY, { sun: [-142, 36], sunCol: W(1, 0.92, 0.8, 3.0), clouds: { cover: 0.55, x: 7, z: 3 }, fog: 0.002 }), night: L(NIGHT, { sun: [-150, 40], fog: 0.002, lamp: 1.0 })
    };
  },
  tokyo() {
    const M = new Mesh(), C = new Mesh(), F = new Mesh(), or = hex('#ff4d17'), wh = hex('#f6f1ea');
    // tháp 333 m: bốn chân cong, giằng chữ X
    const half = (y) => 3.2 + 44 * Math.pow(1 - Math.min(1, y / 262), 2.15) + 1.5 * (1 - Math.min(1, y / 262)), band = (y) => (y < 145 ? or : Math.floor((y - 145) / 21) % 2 ? wh : or);
    const ys = [0]; while (ys[ys.length - 1] < 255) { const y = ys[ys.length - 1]; ys.push(Math.min(256, y + Math.max(5.5, half(y) * 0.46))); }
    const cn = (y, i) => { const h = half(y); return [[-h, y, -h], [h, y, -h], [h, y, h], [-h, y, h]][i & 3]; };
    for (let k = 0; k + 1 < ys.length; k++) for (let i = 0; i < 4; i++) {
      const a = cn(ys[k], i), b = cn(ys[k + 1], i), c = cn(ys[k], i + 1), d = cn(ys[k + 1], i + 1), col = band(ys[k] + 2), t = 0.5 + 1.25 * (1 - ys[k] / 260);
      M.tube([a, b], t, col, MAT.PAINT, 6); M.tube([b, d], t * 0.42, col, MAT.PAINT, 4); if (ys[k] > 28) { M.tube([a, d], t * 0.34, col, MAT.PAINT, 4); M.tube([c, b], t * 0.34, col, MAT.PAINT, 4); const m1 = mixv(a, b, 0.5), m2 = mixv(c, d, 0.5); M.tube([m1, m2], t * 0.25, col, MAT.PAINT, 4); }
      else { const e = mixv(a, b, 0.5), f = mixv(c, d, 0.5), g = mixv(b, d, 0.5); M.tube([mixv(a, c, 0.16), g], t * 0.4, col, MAT.PAINT, 4); M.tube([mixv(c, a, 0.16), g], t * 0.4, col, MAT.PAINT, 4); }
      // lõi nhỏ bên trong mỗi chân cho dày nét
      const s = 0.78; M.tube([[a[0] * s, a[1], a[2] * s], [b[0] * s, b[1], b[2] * s]], t * 0.5, col, MAT.PAINT, 5); M.tube([[a[0] * s, a[1], a[2] * s], b], t * 0.22, col, MAT.PAINT, 4); M.tube([a, [b[0] * s, b[1], b[2] * s]], t * 0.22, col, MAT.PAINT, 4);
    }
    M.box(0, 145, 0, 29, 4, 29, wh, MAT.PAINT); M.box(0, 149, 0, 31, 5.2, 31, hex('#ffdf9e'), MAT.WINDOW); M.box(0, 154.2, 0, 32, 1.4, 32, wh, MAT.PAINT); M.box(0, 155.6, 0, 27, 4.4, 27, hex('#ffdf9e'), MAT.WINDOW); M.box(0, 160, 0, 28, 1.6, 28, wh, MAT.PAINT);
    M.lathe(0, 248, 0, [[4, 0], [6.4, 1.5], [6.4, 5.5], [4, 7]], wh, MAT.PAINT, 16); M.lathe(0, 250, 0, [[6.5, 0], [6.5, 2.6]], hex('#ffdf9e'), MAT.WINDOW, 16);
    M.tube([[0, 255, 0], [0, 290, 0]], [2, 1.7], or, MAT.PAINT, 8); M.tube([[0, 290, 0], [0, 312, 0]], [1.3, 1.1], wh, MAT.PAINT, 8); M.tube([[0, 312, 0], [0, 333, 0]], [0.8, 0.3], or, MAT.PAINT, 8);
    // nhà cao tầng: ô cửa sổ là khối riêng để có chiều sâu
    const towers = [0, 1, 2, 3, 4, 5].map((i) => { const m = new Mesh(), w = [22, 26, 18, 30, 24, 20][i], d = [20, 18, 18, 22, 24, 16][i], h = [60, 92, 128, 44, 160, 76][i], c = hex(['#8e98a8', '#b9aea2', '#5d6980', '#a08f80', '#6b7990', '#c9bca9'][i]); m.box(0, 0, 0, w, h, d, c, MAT.PLASTER); m.box(w * 0.1, h, 0, w * 0.4, 4, d * 0.4, c.map((x) => x * 0.8)); m.box(-w * 0.3, h, d * 0.2, 0.5, 9, 0.5, hex('#c0c4cc')); const ny = Math.floor(h / 4), R = rng(i + 5); for (let y = 0; y < ny; y++) for (const [L0, s] of [[w, 0], [d, 1], [w, 2], [d, 3]]) { const n = Math.floor(L0 / 3.1); for (let k = 0; k < n; k++) { const u = -L0 / 2 + (k + 0.5) * (L0 / n), lit = R() < 0.52, col = lit ? mixc(hex('#ffd08a'), hex('#fff2d2'), R()).map((x) => x * (0.45 + R())) : hex('#26324a'); const W0 = (L0 / n) * 0.9; m.at(0, 0, 0, (s * Math.PI) / 2, () => m.quad(...[[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([a, b]) => [u + (a * W0) / 2, y * 4 + 0.8 + b * 2.7, (s % 2 ? w : d) / 2 + 0.06]), [0.3, 0.32, 0.36], MAT.PANE)); } } for (const [x, z] of [[-1, -1], [1, 1]]) m.box((x * w) / 2.1, h + 0.2, (z * d) / 2.1, 0.9, 0.9, 0.9, hex('#ff3a2a'), MAT.GLOW); return m; });
    const low = [0, 1, 2].map((i) => { const m = new Mesh(), h = [12, 20, 9][i]; m.box(0, 0, 0, 14, h, 12, hex(['#d8d0c4', '#a8a6a6', '#c9b8a5'][i]), MAT.PLASTER); m.box(3, h, 1, 4, 2.5, 4, hex('#8d8d90')); const R = rng(i + 50); for (let y = 0; y < h / 3.4 - 1; y++) for (const s of [0, 1, 2, 3]) for (let k = 0; k < 4; k++) m.at(0, 0, 0, (s * Math.PI) / 2, () => { const lit = R() < 0.5, D = (s % 2 ? 14 : 12) / 2 + 0.05, u = -4.5 + k * 3; m.quad([u - 1, y * 3.4 + 1, D], [u + 1, y * 3.4 + 1, D], [u + 1, y * 3.4 + 2.7, D], [u - 1, y * 3.4 + 2.7, D], [0.3, 0.32, 0.36], MAT.PANE); }); return m; });
    const free = (x, z) => Math.hypot(x, z) > 95 && !(z > 40 && Math.abs(x) < 46 + (z - 40) * 0.12) && !(Math.abs(x) < 62 && z > 88);
    const big = scatter(430, 11, (R) => { const x = -1500 + R() * 3000, z = 210 - R() * 2700; if (!free(x, z)) return null; const near = z > -260; if (near && Math.abs(x) < 180 && R() < 0.75) return null; return [x, 0, z, Math.floor(R() * 4) * 1.5708 + 0.12, near ? 0.75 + R() * 0.35 : 0.8 + R() * 0.65, 0.75 + R() * 0.45]; });
    const small = scatter(2100, 12, (R) => { const x = -900 + R() * 1800, z = 260 - R() * 1500; return free(x, z) ? [x, 0, z, Math.floor(R() * 4) * 1.5708 + 0.12, 0.8 + R() * 0.7, 0.75 + R() * 0.45] : null; });
    terrain(C, -5000, 5000, -7000, 420, 30, 30, () => -0.1, hex('#5a5f6c'), MAT.FAR);
    // chùa Zojoji và công viên Shiba
    const Z = new Mesh(); Z.at(-6, 0, 150, 0, () => { Z.box(0, 0, 0, 44, 2.4, 30, hex('#a39c90'), MAT.STONE); for (let i = 0; i <= 8; i++) Z.tube([[-18 + i * 4.5, 2.4, 11], [-18 + i * 4.5, 10.6, 11]], 0.45, hex('#6a3f28'), MAT.WOOD, 10); Z.box(0, 2.4, 0, 34, 8.4, 20, hex('#f0e6d3'), MAT.PLASTER); for (let i = 0; i < 8; i++) Z.box(-15.7 + i * 4.5, 3.2, 10.05, 3.2, 5, 0.1, hex('#ffcb7e'), MAT.WINDOW); Z.at(0, 10.6, 0, 0, () => irimoya(Z, { w: 48, d: 32, h: 17, col: hex('#4a545f'), lift: 1.6, thick: 0.5 })); });
    const tr = [bush({ seed: 31, r: 6.5, n: 2000, cols: DARKG, size: 0.75, trunk: 4 }), bush({ seed: 32, r: 6, n: 2000, cols: GREENS, size: 0.7, trunk: 4 }), bush({ seed: 33, r: 5.6, n: 2000, cols: SAKURA, size: 0.6, trunk: 3.4 })];
    terrain(F, -9000, 9000, -9400, -8000, 200, 20, (x, z) => -60 + 520 * smooth(-8000, -8700, z) * ridged(x * 0.0006 + 3, z * 0.0006, 5), hex('#4b4f7c'), MAT.FAR);
    return {
      items: [M, C, Z, { ...inst(F, [[0, 0, 0, 0, 1, 1]]), noShadow: true }, ...spread(towers, big), ...spread(low, small), ...spread(tr, scatter(330, 13, (R) => { const x = -130 + R() * 260, z = 30 + R() * 220; return (Math.abs(x + 6) < 31 && z > 126 && z < 178) || Math.hypot(x, z) < 62 ? null : [x, 0, z, R() * 6, 0.75 + R() * 0.5, 0.8 + R() * 0.35]; }))],
      nearest: 110, focus: { c: [0, 60, 20], r: 260 }, cam: { eye: [58, 74, 395], at: [6, 134, 0], fov: 46, near: 5, far: 14000 },
      lamps: [{ p: [0, 60, 34], r: 5200, c: [1, 0.42, 0.12] }, { p: [0, 128, 18], r: 2600, c: [1, 0.45, 0.14] }, { p: [0, 200, 12], r: 1500, c: [1, 0.45, 0.14] }, { p: [30, 25, 40], r: 3600, c: [1, 0.42, 0.12] }, { p: [-30, 25, 40], r: 3600, c: [1, 0.42, 0.12] }, { p: [-6, 8, 172], r: 420 }],
      day: L(GOLD, { sun: [-64, 11], sunCol: W(1, 0.58, 0.36, 3.6), zen: W(0.07, 0.17, 0.5), hor: W(1, 0.6, 0.36), haze: W(0.95, 0.6, 0.42), fog: 0.00022, fogH: 0.003, lamp: 0.42, sat: 1.12, ink: 0.22, paintK: 0.5, cel: 0.2, skyK: 1.25, clouds: { cover: 0.56, base: 1300, top: 2900, x: 9, z: 2, far: 30000, lit: W(1, 0.66, 0.42, 2.1), shade: W(0.4, 0.42, 0.66) } }), night: L(NIGHT, { sun: [120, 40], fog: 0.00022, fogH: 0.003, haze: W(0.1, 0.1, 0.24), hor: W(0.1, 0.1, 0.26), lamp: 0.5, lit: 0.34, ink: 0.2, paintK: 0.5, cel: 0.2, moon: [0.42, 0.42, -1], exp: 1.6 })
    };
  },
  osaka() {
    const M = new Mesh(), white = hex('#f7f4ea'), roof = hex('#4f9a86'), dark = hex('#23302e'), gold = hex('#f0b52e');
    // tường đá cong, hào nước
    const wall = (cx, cz, w, d, h, t, y0 = 0, col = hex('#b9ae98')) => M.at(cx, y0, cz, 0, () => { const p = (v) => Math.pow(1 - v, 1.7) * t; for (const [L0, o, q] of [[w, d, 0], [d, w, 1], [w, d, 2], [d, w, 3]]) M.at(0, 0, 0, (q * Math.PI) / 2, () => M.grid(Math.ceil(L0 / 3), 14, (u, v) => [(u - 0.5) * (L0 + 2 * p(v)), v * h, o / 2 + p(v)], col, MAT.BLOCKS)); M.quad([-w / 2, h, d / 2], [w / 2, h, d / 2], [w / 2, h, -d / 2], [-w / 2, h, -d / 2], hex('#8f9a5c'), MAT.GROUND); });
    wall(0, -46, 190, 70, 9, 4); wall(0, -40, 27, 25, 13.5, 5.2, 9);
    const tier = (y, w, d, h, rw, rd, rh, o = {}) => {
      M.box(0, y, 0, w, h, d, o.black ? dark : white, MAT.PLASTER);
      for (const [L0, D, q] of [[w, d, 0], [d, w, 1], [w, d, 2], [d, w, 3]]) M.at(0, 0, 0, (q * Math.PI) / 2, () => { const n = Math.round(L0 / 2.5); for (let i = 0; i < n; i++) { const x = -L0 / 2 + ((i + 0.5) * L0) / n; M.box(x, y + h * 0.36, D / 2 + 0.03, 1.0, h * 0.36, 0.12, hex('#2c3634'), MAT.WOOD); for (const k of [-0.3, 0, 0.3]) M.box(x + k, y + h * 0.36, D / 2 + 0.1, 0.1, h * 0.36, 0.1, o.black ? gold : white, o.black ? MAT.GOLD : MAT.PLASTER); } M.box(0, y + h * 0.84, D / 2 + 0.06, L0, 0.16, 0.12, o.black ? gold : hex('#d8d2c2'), o.black ? MAT.GOLD : MAT.PLASTER); if (o.black) for (const x of [-0.27, 0.27]) M.at(x * L0, y + h * 0.1, D / 2 + 0.1, 0, () => { M.ball(0, 0.35, 0, 0.32, gold, MAT.GOLD, 0.6); M.tube([[-0.5, 0.3, 0], [0.55, 0.42, 0]], [0.12, 0.2], gold, MAT.GOLD, 6); }); });
      if (rh) M.at(0, y + h, 0, 0, () => hipRoof(M, { w: rw, d: rd, h: rh, rw: o.iw, rd: o.id, col: roof, lift: 0.75, under: white, thick: 0.3, rafters: false }));
    };
    const gb = (x, y, z, w, h, d, ry) => M.at(x, y, z, ry, () => { M.at(0, 0, 0, Math.PI / 2, () => gableRoof(M, { w: d, d: w, h, col: roof, wall: white, inset: 0.35, lift: 0.1, thick: 0.26, trim: hex('#3f8071') })); M.ball(0, h * 0.42, d / 2 - 0.28, 0.42, gold, MAT.GOLD, 1.1); for (const s of [-1, 1]) M.tube([[0, h * 0.82, d / 2 - 0.2], [s * w * 0.2, h * 0.5, d / 2 - 0.2]], 0.07, gold, MAT.GOLD, 5); });
    M.at(0, 22.5, -40, 0, () => {
      tier(0, 25, 23, 6.2, 31, 29, 3.4, { iw: 21, id: 19 }); tier(8.6, 21, 19, 5.2, 26.4, 24.4, 2.9, { iw: 17.6, id: 15.6 }); tier(16, 17.6, 15.6, 4.8, 22.6, 20.6, 2.7, { iw: 14.4, id: 12.6 }); tier(22.8, 14.2, 12.4, 4.4, 18.6, 16.8, 2.3, { iw: 11, id: 9.4 }); tier(28.8, 10.8, 9.2, 4.6, 0, 0, 0, { black: true });
      M.box(0, 28.6, 0, 12.4, 0.22, 10.8, dark, MAT.WOOD); for (const s of [-1, 1]) for (const h of [0.5, 1]) { M.box(0, 28.8 + h, s * 5.3, 12.4, 0.09, 0.09, gold, MAT.GOLD); M.box(s * 6.1, 28.8 + h, 0, 0.09, 0.09, 10.7, gold, MAT.GOLD); }
      M.at(0, 33.4, 0, 0, () => irimoya(M, { w: 16.4, d: 14.4, h: 7, col: roof, wall: white, lift: 0.8, thick: 0.3, under: white, rafters: false, trim: hex('#3f8071') }));
      for (const s of [-1, 1]) M.tube([[s * 5.1, 40.3, 0], [s * 5.6, 41.3, 0], [s * 5.1, 42.4, 0], [s * 5.5, 43.2, 0]], [0.55, 0.45, 0.28, 0.05], gold, MAT.GOLD, 10);
      for (const s of [1, -1]) { gb(0, 6.6, s * 11.9, 15, 5.4, 5.6, s > 0 ? 0 : Math.PI); gb(0, 21.1, s * 7.9, 9, 3.4, 4.6, s > 0 ? 0 : Math.PI); gb(s * 12.4, 14.2, 0, 9.5, 3.8, 4.6, (s * Math.PI) / 2); }
      gb(-5.4, 14.1, 10.6, 6.4, 2.7, 4.2, 0); gb(5.4, 14.1, 10.6, 6.4, 2.7, 4.2, 0);
    });
    // tường trắng và vọng lâu góc trên thành ngoài
    for (const [x0, x1] of [[-94, -40], [40, 94]]) M.at((x0 + x1) / 2, 9, -12, 0, () => { M.box(0, 0, 0, x1 - x0, 2.5, 0.7, white, MAT.PLASTER); M.at(0, 2.5, 0, 0, () => gableRoof(M, { w: x1 - x0 + 0.6, d: 2, h: 0.8, col: hex('#5a646a'), ridge: true })); });
    for (const s of [-1, 1]) M.at(s * 58, 9, -17, 0, () => { M.box(0, 0, 0, 11, 5, 9, white, MAT.PLASTER); M.at(0, 5, 0, 0, () => hipRoof(M, { w: 14, d: 12, h: 2, rw: 8, rd: 6, col: hex('#5a646a'), rafters: false, under: white })); M.box(0, 6.6, 0, 8, 3.4, 6, white, MAT.PLASTER); M.at(0, 10, 0, 0, () => irimoya(M, { w: 11, d: 9, h: 4, col: hex('#5a646a'), rafters: false, under: white })); for (let i = 0; i < 3; i++) M.box(-3 + i * 3, 1.8, 4.55, 0.9, 1.6, 0.1, dark, MAT.WOOD); });
    const near = (x, z) => -1.4 + 3.2 * smooth(20, 27, z + 1.2 * Math.sin(x * 0.2)) + 0.4 * fbm(x * 0.2, z * 0.2, 3), G = new Mesh(); terrain(G, -80, 80, 16, 60, 140, 50, near, (p) => mixc(hex('#6c9436'), hex('#8aa845'), fbm(p[0] * 0.3, p[2] * 0.3, 3)));
    const sk = [41, 42, 43, 44].map((s) => sakuraTree(s)), hd = [bush({ seed: 41, r: 4.2, n: 2000, cols: SAKURA, size: 0.4, trunk: 2.4 }), bush({ seed: 42, r: 4.6, n: 2000, cols: DARKG, size: 0.45, trunk: 3 })], gr = [1, 2].map((s) => grassTuft({ seed: s + 9, h: 0.35 }));
    const S = (x, z, k, a = x) => [x, near(x, z) - 0.2, z, a, k, 1];
    return {
      items: [M, G, ...spread(sk, [S(-17, 25, 1.25), S(18.5, 26, 1.3), S(-25, 31, 1.4), S(27, 32, 1.4), S(-33, 27, 1.35), S(35, 28, 1.3), S(-13.5, 35, 0.9), S(14.5, 36, 0.9)]), ...spread(hd, [...scatter(46, 14, (R) => { const x = -92 + R() * 184; return Math.abs(x) < 6 ? null : [x, 8.8, -14 - R() * 12, R() * 6, 0.8 + R() * 0.55, 1]; }), ...scatter(60, 15, (R) => [-110 + R() * 220, 8, -84 - R() * 22, R() * 6, 1.4 + R(), 0.9])]), ...spread(gr, scatter(2600, 16, (R) => { const x = -30 + R() * 60, z = 25 + R() * 18; return [x, near(x, z) - 0.03, z, R() * 6, 0.7 + R() * 0.8, 1]; }))],
      water: true, waterSize: 500, nearest: 26, focus: { c: [0, 18, -10], r: 74 }, cam: { eye: [5, 9.5, 60], at: [0, 25.5, -40], fov: 48 },
      lamps: [{ p: [0, 21, -20], r: 62, c: [1, 0.72, 0.42] }, { p: [-14, 30, -22], r: 62, c: [1, 0.72, 0.42] }, { p: [14, 30, -22], r: 62, c: [1, 0.72, 0.42] }, { p: [0, 48, -26], r: 34, c: [1, 0.72, 0.42] }, { p: [-17, 2.6, 27], r: 14, c: [1, 0.6, 0.4] }, { p: [18, 2.6, 28], r: 14, c: [1, 0.6, 0.4] }],
      day: L(DAY, { sun: [-140, 40], exp: 0.5, fog: 0.0008, rip: 2.2, water: [0.015, 0.09, 0.08], clouds: { cover: 0.6, x: 2.2, z: 7, top: 3000 } }), night: L(NIGHT, { sun: [150, 40], fog: 0.0008, lamp: 1.1, moon: [0.42, 0.52, -1] })
    };
  },
  arashiyama() {
    const M = new Mesh(), px = (z) => 1.6 * Math.sin(z * 0.075 + 0.35) - 0.55, half = 1.55;
    const gy = (x, z) => 0.5 * smooth(half, half + 2.2, Math.abs(x - px(z))) * (0.6 + 1.2 * fbm(x * 0.35, z * 0.35, 3)) + Math.max(0, Math.abs(x - px(z)) - 4) * 0.09;
    terrain(M, -34, 34, -76, 14, 160, 180, gy, (p) => { const d = Math.abs(p[0] - px(p[2])); return mixc(mixc(hex('#cdbb95'), hex('#b8a47c'), fbm(p[0], p[2], 3)), mixc(hex('#7c6a3e'), hex('#6d8a36'), fbm(p[0] * 0.4, p[2] * 0.4, 3)), smooth(half - 0.25, half + 0.25, d)); });
    // hàng rào cành khô hai bên lối
    const Fn = new Mesh(), Rf = rng(5); for (const s of [-1, 1]) for (let i = 0; i < 1500; i++) { const z = 9 - Rf() * 66, x = px(z) + s * (half + 0.42 + (Rf() - 0.5) * 0.22), H = 0.95 + Rf() * 0.3; Fn.tube([[x, 0.05, z], [x + (Rf() - 0.5) * 0.12, H, z + (Rf() - 0.5) * 0.3]], 0.013 + Rf() * 0.01, mixc(hex('#8a6b45'), hex('#5f472e'), Rf()), MAT.WOOD, 4); }
    for (const s of [-1, 1]) for (const y of [0.35, 0.9]) Fn.tube(Array.from({ length: 60 }, (_, i) => { const z = 9 - i * 1.1; return [px(z) + s * (half + 0.28), y, z]; }), 0.035, hex('#b39a5e'), MAT.WOOD, 6);
    const culm = (seed) => { const m = new Mesh(), R = rng(seed), h = 15 + R() * 3, b = [(R() - 0.5) * 1.4, (R() - 0.5) * 1.4], at = (t) => [b[0] * t * t * 1.2, t * h, b[1] * t * t * 1.2], c0 = mixc(hex('#5f9a3a'), hex('#8dbb4c'), R()), r = 0.065 + R() * 0.03; const n = 34;
      for (let i = 0; i < n; i++) { const a = at(i / n), e = at((i + 1) / n), rr = r * (1 - (i / n) * 0.75); m.tube([a, mixv(a, e, 0.5), mixv(a, e, 0.965)], [rr, rr * 0.985, rr], (t) => mixc(c0, hex('#b7cf73'), 0.25 * (1 - t)), MAT.PAINT, 10); m.tube([mixv(a, e, 0.965), mixv(a, e, 0.985), e], [rr * 1.12, rr * 1.18, rr * 1.05], hex('#d7e0ae'), MAT.PAINT, 10); }
      for (let i = 0; i < 30; i++) { const t = 0.42 + 0.58 * R(), p = at(t), a = R() * 6.28, l = (1.25 - t) * 2.2 + 0.4, q = [p[0] + Math.cos(a) * l, p[1] + 0.35 + R() * 0.5, p[2] + Math.sin(a) * l]; m.tube([p, q], [0.012, 0.004], c0, MAT.PAINT, 4); for (let k = 0; k < 34; k++) { const e = mixv(p, q, 0.25 + 0.85 * R()), d = norm([Math.cos(a) + (R() - 0.5) * 1.6, -0.75 - R() * 0.6, Math.sin(a) + (R() - 0.5) * 1.6]); leaf(m, add(e, rdir(R), 0.22), d, norm(add([0, 1, 0], rdir(R), 0.6)), 0.24 + R() * 0.12, 0.038, mixc(hex('#6fae35'), hex('#a9d154'), R())); } }
      return m; };
    const cs = [1, 2, 3, 4, 5, 6].map((s) => culm(s * 13)), gr = [1, 2].map((s) => grassTuft({ seed: s + 3, n: 18, h: 0.3, w: 0.02, cols: [hex('#6d9a35'), hex('#8fb444'), hex('#a08c4a')] }));
    return {
      items: [{ mesh: person(new Mesh(), { kimono: true, coat: hex('#c2557a'), obi: hex('#efd27a'), umbrella: hex('#c8322a'), seed: 2, h: 1.6 }), list: [[px(-5.5) - 0.42, 0, -5.5, 0.05, 1, 1]] }, { mesh: person(new Mesh(), { kimono: true, coat: hex('#3f6f9c'), obi: hex('#e9e2cf'), seed: 3, h: 1.68 }), list: [[px(-5.6) + 0.42, 0, -5.6, -0.05, 1, 1]] }, M, Fn, ...spread(cs, scatter(1050, 7, (R) => { const z = 9 - R() * 82, s = R() < 0.5 ? -1 : 1, d = half + 0.8 + Math.pow(R(), 1.3) * 22, x = px(z) + s * d; if (z > 5 && d < 2.6) return null; return [x, gy(x, z) - 0.1, z, R() * 6, 0.85 + R() * 0.35, 0.75 + R() * 0.45]; })), ...spread(gr, scatter(1500, 8, (R) => { const z = 9 - R() * 50, s = R() < 0.5 ? -1 : 1, x = px(z) + s * (half + 0.55 + R() * 6); return [x, gy(x, z) - 0.03, z, R() * 6, 0.6 + R() * 0.8, 1]; }))],
      nearest: 4, focus: { c: [0, 7, -14], r: 30 }, cam: { eye: [0.1, 1.65, 9.6], at: [-0.25, 3.7, -12], fov: 54 },
      lamps: [-1, 1].flatMap((s) => [6, 0, -7, -15, -24].map((z) => ({ p: [px(z) + s * (half - 0.1), 0.5, z], r: 1.5 }))),
      day: L(DAY, { sun: [24, 47], sunCol: W(1, 0.92, 0.66, 4.8), zen: W(0.16, 0.38, 0.6), hor: W(0.6, 0.86, 0.72), haze: W(0.5, 0.78, 0.5), vol: 1.05, volFar: 60, volH: 0.02, fog: 0.007, fogH: 0.01, exp: 0.68, skyK: 1.35, bounce: [0.26, 0.3, 0.12], sat: 1.05, ray: 0.2, clouds: { cover: 0.2 } }), night: L(NIGHT, { sun: [20, 52], vol: 0.55, volFar: 60, fog: 0.007, haze: W(0.03, 0.09, 0.13), hor: W(0.04, 0.12, 0.2), exp: 2.1, lamp: 1.6 })
    };
  },
  shirakawa() {
    const M = new Mesh(), H = new Mesh(), F = new Mesh(), th = hex('#6d5a45'), wood = hex('#5a3c28'), snow = hex('#f3f7ff');
    // nhà gassho: mái tranh dốc 60°, phủ tuyết dày
    const w = 10, d = 14, rh = 10.6, y0 = 3; H.box(0, 0, 0, w - 1.6, y0 + 0.4, d - 1.2, wood, MAT.WOOD); H.box(0, 0.7, d / 2 - 0.58, w - 2.2, 1.9, 0.1, hex('#ffca78'), MAT.WINDOW); for (let i = 0; i <= 6; i++) H.box(-4 + i * 1.33, 0, d / 2 - 0.5, 0.2, y0, 0.2, hex('#3f2818'), MAT.WOOD); H.box(0, 1.6, d / 2 - 0.5, w - 2, 0.12, 0.16, hex('#3f2818'), MAT.WOOD);
    for (const s of [-1, 1]) { H.grid(22, 26, (u, v) => { const t = v; return [s * (w / 2 + 0.5) * (1 - t), y0 - 0.5 + (rh + 0.5) * t, (0.5 - u) * s * (d + 0.6 + 1.0 * t)]; }, th, MAT.THATCH); for (const e of [-1, 1]) H.quad([s * (w / 2 + 0.5), y0 - 0.5, (e * (d + 0.6)) / 2], [0, y0 + rh, (e * (d + 1.6)) / 2], [0, y0 + rh - 1.3, (e * (d + 1.5)) / 2], [s * (w / 2 - 0.25), y0 - 0.5, (e * (d + 0.6)) / 2], hex('#4b3b2c'), MAT.THATCH);
      H.grid(40, 34, (u, v) => { const t = v * 1.02 - 0.02, k = 0.42 + 0.35 * noise(u * 7 + s * 5, v * 7) + 0.2 * noise(u * 22, v * 22), e = Math.min(1, 9 * Math.min(u, 1 - u) + 0.15) * smooth(-0.02, 0.06, v); return [s * ((w / 2 + 0.55) * (1 - t) + 0.62 * k * e), y0 - 0.55 + (rh + 0.55) * t + 0.42 * k * e, (0.5 - u) * s * (d + 0.75 + 1.0 * t)]; }, snow, MAT.SNOW); }
    H.tube(Array.from({ length: 16 }, (_, i) => [0, y0 + rh + 0.22 + 0.12 * Math.sin(i * 1.7), (i / 15 - 0.5) * (d + 1.9)]), Array.from({ length: 16 }, (_, i) => 0.42 * Math.pow(Math.sin(Math.PI * clamp((i + 0.15) / 15.3)), 0.35)), snow, MAT.SNOW, 12);
    for (const e of [-1, 1]) for (let k = 0; k < 3; k++) { const y = y0 + 0.5 + k * 2.75, W0 = (w - 1.6) * (1 - (y - y0 + 1.6) / rh); H.box(0, y - 0.35, (e * d) / 2 - e * 0.15, W0 + 1.7, 0.16, 0.3, hex('#3f2818'), MAT.WOOD); const n = [3, 2, 1][k]; for (let i = 0; i < n; i++) { const x = n === 1 ? 0 : (i / (n - 1) - 0.5) * W0 * 0.66; H.box(x, y + 0.1, (e * d) / 2 - e * 0.1, 1.15, 1.35, 0.1, hex('#ffc977'), MAT.WINDOW); H.box(x, y + 0.1, (e * d) / 2 - e * 0.02, 0.07, 1.35, 0.06, hex('#3f2818'), MAT.WOOD); H.box(x, y + 0.72, (e * d) / 2 - e * 0.02, 1.15, 0.07, 0.06, hex('#3f2818'), MAT.WOOD); } }
    for (const e of [-1, 1]) H.tri([-(w / 2 - 0.5), y0, (e * d) / 2 - e * 0.3], [w / 2 - 0.5, y0, (e * d) / 2 - e * 0.3], [0, y0 + rh - 0.9, (e * d) / 2 - e * 0.3], hex('#c9b797'), MAT.PLASTER);
    const gy = (x, z) => 0.9 * fbm(x * 0.035 + 3, z * 0.035 + 3, 3) * 2 - 1 + 0.16 * noise(x * 0.4, z * 0.4) + Math.max(0, -z - 78) * 0.05 + Math.pow(Math.max(0, Math.abs(x) - 62), 1.3) * 0.12 + Math.pow(Math.max(0, -z - 110), 1.2) * 0.12;
    terrain(M, -210, 210, -230, 34, 260, 200, gy, snow, MAT.SNOW);
    for (const [z, h, s] of [[-900, 460, 3], [-1500, 820, 9]]) terrain(F, -2200, 2200, z - 420, z + 520, 260, 60, (x, Z) => -30 + h * smooth(z + 520, z - 100, Z) * (0.22 + 1.05 * ridged(x * 0.0016 + s, Z * 0.0016 + s, 6)), (p, n) => mixc(hex('#4d6270'), hex('#f2f6ff'), smooth(0.62, 0.86, n[1]) * 0.9 + 0.1 * noise(p[0] * 0.05, p[2] * 0.05)), MAT.FAR);
    const hs = [[-7.5, -4, 0.42, 1.05], [13, -15, 0.3, 0.92], [-25, -23, 0.55, 0.95], [1.5, -39, 0.35, 0.9], [30, -40, 0.25, 0.95], [-19, -55, 0.4, 0.9], [18, -66, 0.4, 0.88], [-44, -46, 0.5, 0.95], [48, -68, 0.3, 0.9], [-6, -82, 0.3, 0.88], [-38, -84, 0.4, 0.88], [34, -92, 0.3, 0.85]].map(([x, z, a, k]) => [x, gy(x, z) - 0.35, z, a, k, 1]);
    const cd = [1, 2, 3].map((s) => cedar({ seed: s + 20, h: 15, n: 5200, snow: 0.62, w: 0.2 }));
    for (let i = 0; i < 26; i++) { const z = 22 - i * 1.6, x = 3.4 + 2.6 * Math.sin(i * 0.22); M.ball(x + 1.9, gy(x, z) + 0.05, z, 0.75, snow, MAT.SNOW, 0.55, 0.3, i); M.ball(x - 1.9, gy(x, z) + 0.05, z, 0.75, snow, MAT.SNOW, 0.55, 0.3, i + 50); }
    const wn = [tree({ seed: 6, h: 8, r: 0.22, levels: 5, kids: 2, leaves: 0, cols: [snow], spread: 0.6 })];
    return {
      snowy: true, items: [M, inst(H, hs), { ...inst(F, [[0, 0, 0, 0, 1, 1]]), noShadow: true }, inst(wn[0], [[-15.5, gy(-15.5, 7), 7, 0, 1, 1], [23, gy(23, -2), -2, 2, 0.95, 1]]), ...spread(cd, [[-17.5, gy(-17.5, -4), -4, 0, 0.92, 1], [24, gy(24, -14), -14, 1, 1, 1], [19.5, gy(19.5, 3), 3, 1, 0.75, 1], ...scatter(520, 21, (R) => { const x = -170 + R() * 340, z = -46 - R() * 175; if (z > -108 && Math.abs(x) < 58) return null; return [x, gy(x, z) - 0.3, z, R() * 6, 0.75 + R() * 0.6, 0.85 + R() * 0.25]; })])],
      nearest: 15, focus: { c: [0, 6, -16], r: 48 }, cam: { eye: [3.5, 5.8, 26], at: [0.2, 6.9, -8], fov: 47 },
      lamps: hs.slice(0, 9).map((h) => ({ p: [h[0] + 9.5 * Math.sin(h[3]), h[1] + 2, h[2] + 9.5 * Math.cos(h[3])], r: 15, c: [1, 0.6, 0.24] })),
      day: L(DAY, { sun: [-98, 20], sunCol: W(1, 0.84, 0.66, 2.7), zen: W(0.07, 0.22, 0.6), hor: W(0.55, 0.72, 0.96), bounce: [0.3, 0.36, 0.5], fog: 0.0009, fogH: 0.004, exp: 0.52, lamp: 0.55, clouds: { cover: 0.5, x: 5.4, z: 1 }, sat: 1.1 }), night: L(NIGHT, { sun: [-110, 38], fog: 0.001, fogH: 0.004, zen: W(0.012, 0.03, 0.11), hor: W(0.08, 0.14, 0.32), haze: W(0.07, 0.12, 0.27), exp: 1.35, lamp: 1.35, bounce: [0.03, 0.045, 0.09] })
    };
  },
  nara() {
    const M = new Mesh(), gy = (x, z) => 1.1 * fbm(x * 0.045 + 8, z * 0.045 + 8, 3) - 0.55 + 0.12 * noise(x * 0.5, z * 0.5) + Math.max(0, -z - 45) * 0.06 + Math.pow(Math.max(0, -z - 85), 1.15) * 0.1;
    const F = new Mesh(); for (const [z, h, s, c] of [[-420, 95, 5, '#6d7a3a'], [-800, 190, 17, '#5f7458']]) terrain(F, -1300, 1300, z - 220, z + 240, 260, 40, (x, Z) => -14 + h * smooth(z + 240, z - 40, Z) * (0.3 + 1.1 * mount(x * 0.004 + s, Z * 0.004 + s, 6)), (P) => mixc(mixc(hex(c), hex('#a8762f'), smooth(0.45, 0.7, fbm(P[0] * 0.03, P[2] * 0.03, 4))), hex('#4b5f34'), smooth(0.5, 0.75, noise(P[0] * 0.08, P[2] * 0.08))), MAT.FAR);
    terrain(M, -110, 110, -190, 22, 200, 190, gy, (p) => mixc(mixc(hex('#7d9a3a'), hex('#a3ab45'), fbm(p[0] * 0.16, p[2] * 0.16, 3)), hex('#b98a3c'), smooth(0.55, 0.75, fbm(p[0] * 0.09 + 4, p[2] * 0.09, 3)) * 0.7));
    const Pg = new Mesh(); pagoda(Pg, {}); const dA = deer({ stag: true }), dB = deer({ graze: true }), dC = deer({}), dD = deer({ lie: true });
    const mp = [mapleTree(3, MOMIJI, { h: 8 }), mapleTree(5, [...MOMIJI, ...GINGKO], { h: 8 }), mapleTree(8, GINGKO, { h: 9 })], hd = [bush({ seed: 51, r: 4, n: 2000, cols: MOMIJI, size: 0.4, trunk: 3 }), bush({ seed: 52, r: 4.4, n: 2000, cols: GINGKO, size: 0.42, trunk: 3.4 }), bush({ seed: 53, r: 4.2, n: 2000, cols: [hex('#7c8f35'), hex('#a3a03d'), hex('#5e7d30')], size: 0.42, trunk: 3.2 }), bush({ seed: 54, r: 4.6, n: 2000, cols: DARKG, size: 0.44, trunk: 3.4 })];
    const gr = [1, 2, 3].map((s) => grassTuft({ seed: s + 30, n: 24, h: 0.26, w: 0.014, cols: [hex('#8aa63e'), hex('#a8b84a'), hex('#c2a84c')] })), fall = new Mesh(), R0 = rng(61); for (let i = 0; i < 9000; i++) { const x = -26 + R0() * 52, z = 16 - R0() * 52; leaf(fall, [x, gy(x, z) + 0.03 + R0() * 0.05, z], norm([R0() - 0.5, 0.05, R0() - 0.5]), norm([R0() * 0.4 - 0.2, 1, R0() * 0.4 - 0.2]), 0.11, 0.09, mixc(MOMIJI[(R0() * 4) | 0], GINGKO[(R0() * 3) | 0], R0() < 0.5 ? 0 : 1)); }
    const D = (x, z, a, k = 1) => [x, gy(x, z) - 0.02, z, a, k, 1], T = (x, z, k, a = x) => [x, gy(x, z) - 0.2, z, a, k, 1];
    for (const [x, z] of [[-5.8, -8], [6.8, -9.5], [-6.6, -17], [8, -19]]) M.at(x, gy(x, z) - 0.05, z, 0.1, () => stoneLantern(M), 1.05);
    return {
      items: [M, { ...inst(F, [[0, 0, 0, 0, 1, 1]]), noShadow: true }, fall, inst(Pg, [[3.2, gy(3.2, -52) - 0.2, -52, 0.25, 0.94, 1]]), inst(dA, [D(2.1, 4.4, 2.5, 1.0)]), inst(dB, [D(-2.7, 2.6, 0.5, 0.95), D(-8.6, -5, 2.4, 0.95), D(9.5, -12, 0.9, 0.95)]), inst(dC, [D(-0.6, -5.4, 0.2, 0.92), D(5.6, -4.2, 3.6, 0.92), D(-4, -16, 1.2, 0.95), D(1.9, -14, 2.2, 0.95)]), inst(dD, [D(-5.2, 5.9, 0.7, 0.95), D(5.4, 1.4, 2.7, 0.95)]),
        ...spread(mp, [T(-9.8, -2, 1), T(10.8, -1.5, 1.05), T(-15, -12, 1.25), T(15.5, -11, 1.15), T(-13, 6, 0.95), T(15, 7, 0.95), T(-9.5, -24, 1.05), T(12.5, -27, 1.1)]), ...spread(hd, scatter(760, 17, (R) => { const x = -108 + R() * 216, z = -34 - R() * 152; return Math.abs(x - 3) < 12 && z > -72 ? null : [x, gy(x, z) - 0.4, z, R() * 6, 0.9 + R() * 0.6, 0.85 + R() * 0.3]; })), ...spread(gr, scatter(15000, 18, (R) => { const z = 15 - Math.pow(R(), 1.4) * 46, x = (R() - 0.5) * (22 + (15 - z) * 1.5); return [x, gy(x, z) - 0.03, z, R() * 6, 0.6 + R() * 0.75, 0.85 + R() * 0.3]; }))],
      nearest: 6.5, focus: { c: [0, 5, -12], r: 36 }, cam: { eye: [0.2, 1.75, 13.4], at: [0.4, 3.6, -14], fov: 46 },
      lamps: [{ p: [-5.8, 2.1, -7.4], r: 7 }, { p: [6.8, 2.1, -8.9], r: 7 }, { p: [-6.6, 2.1, -16.4], r: 7 }, { p: [8, 2.1, -18.4], r: 7 }, { p: [0, 6, -42], r: 60 }, { p: [6, 14, -43], r: 40 }],
      day: L(GOLD, { sun: [-52, 21], sunCol: W(1, 0.76, 0.45, 3.9), zen: W(0.13, 0.32, 0.68), hor: W(1, 0.8, 0.56), haze: W(1, 0.76, 0.48), vol: 1.0, volFar: 70, volH: 0.05, fog: 0.0026, fogH: 0.02, skyK: 1.35, bounce: [0.3, 0.24, 0.1], exp: 0.62, clouds: { cover: 0.46, lit: W(1, 0.86, 0.7, 1.5), shade: W(0.5, 0.52, 0.66) } }), night: L(NIGHT, { sun: [-50, 44], vol: 0.35, volFar: 70, fog: 0.0026, fogH: 0.02, exp: 1.9, lamp: 1.2, moon: [-0.3, 0.38, -1] })
    };
  },
  greatwall() {
    const M = new Mesh(), F = new Mesh(), st = hex('#b5a486'), st2 = hex('#a08e70');
    // sống núi uốn lượn; tường thành chạy trên sống
    const px = (t) => 26 * Math.sin(t * 5.2 + 0.4) * (0.15 + t * 1.15) + 6 * Math.sin(t * 13) * t, pz = (t) => 14 - 330 * t, py = (t) => 0 + 62 * Math.pow(t, 1.15) + 17 * Math.sin(t * 9.5 + 3.4) * Math.min(1, t * 3.2) + 5 * Math.sin(t * 21) * t;
    const N = 330, path = Array.from({ length: N + 1 }, (_, i) => [px(i / N), py(i / N), pz(i / N)]);
    const near = (x, z) => { let b = 1e9, k = 0; for (let i = 0; i <= N; i += 3) { const d = (path[i][0] - x) ** 2 + (path[i][2] - z) ** 2; if (d < b) { b = d; k = i; } } return [Math.sqrt(b), path[k][1]]; };
    const gy = (x, z) => { const [d, h] = near(x, z), t = clamp((14 - z) / 330); return lerp(h - 3.6 - Math.min(d, 60) * 0.42, -26 + 74 * t + 62 * ridged(x * 0.0085 + 4, z * 0.0085 + 4, 5), smooth(14, 80, d)) + 3 * (fbm(x * 0.06, z * 0.06, 3) - 0.5); };
    terrain(M, -240, 240, -380, 26, 190, 170, gy, (p) => mixc(hex('#66813a'), hex('#9a8a4a'), fbm(p[0] * 0.05, p[2] * 0.05, 3)));
    for (const [z, h, s, c] of [[-900, 360, 3, '#587050'], [-1700, 620, 12, '#56706e'], [-2800, 900, 27, '#5a7390']]) terrain(F, -3600, 3600, z - 480, z + 420, 280, 40, (x, Z) => -60 + h * smooth(z + 420, z - 60, Z) * (0.2 + 1.35 * mount(x * 0.0012 + s, Z * 0.0014 + s, 6)), hex(c), MAT.FAR);
    const W0 = 2.9, nrm = path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(N, i + 1)], d = norm([b[0] - a[0], 0, b[2] - a[2]]); return [-d[2], 0, d[0]]; });
    const at = (i, o, y) => { const p = path[i], n = nrm[i]; return [p[0] + n[0] * o, p[1] + y, p[2] + n[2] * o]; };
    for (let i = 0; i < N; i++) { const j = i + 1; M.quad(at(i, -W0, 0), at(i, W0, 0), at(j, W0, 0), at(j, -W0, 0), hex('#a59a86'), MAT.PAVE); for (const s of [-1, 1]) { const o = s * W0, e = s * (W0 + 0.55); M.quad(at(i, e * 1.12, -7), at(j, e * 1.12, -7), at(j, e, 1.05), at(i, e, 1.05), st, MAT.BLOCKS); M.quad(at(i, o, 0), at(j, o, 0), at(j, o, 1.05), at(i, o, 1.05), st2, MAT.STONE); M.quad(at(i, o, 1.05), at(j, o, 1.05), at(j, e, 1.05), at(i, e, 1.05), st2, MAT.STONE); if (i % 2 === 0) { const y1 = 1.95; M.quad(at(i, o, 1.05), at(j, o, 1.05), at(j, o, y1), at(i, o, y1), st, MAT.STONE); M.quad(at(i, e, 1.05), at(j, e, 1.05), at(j, e, y1), at(i, e, y1), st, MAT.STONE); M.quad(at(i, o, y1), at(j, o, y1), at(j, e, y1), at(i, e, y1), st, MAT.STONE); for (const k of [i, j]) M.quad(at(k, o, 1.05), at(k, e, 1.05), at(k, e, y1), at(k, o, y1), st2, MAT.STONE); } } }
    const Tw = new Mesh(); Tw.box(0, -9, 0, 11, 17, 10, st, MAT.BLOCKS, 0.94); for (const [L0, D, q] of [[10.4, 9.5, 0], [9.4, 10.5, 1], [10.4, 9.5, 2], [9.4, 10.5, 3]]) Tw.at(0, 0, 0, (q * Math.PI) / 2, () => { for (const x of [-2.9, 0, 2.9]) { Tw.box(x, 3.6, D / 2 - 0.08, 1.15, 1.7, 0.3, hex('#2a221a')); Tw.tube([[x, 5.2, D / 2 - 0.25], [x, 5.2, D / 2 + 0.08]], 0.57, hex('#2a221a'), 0, 14); } Tw.box(0, 7.4, D / 2 + 0.05, L0 + 0.5, 0.35, 0.4, st2, MAT.STONE); for (let i = 0; i < 6; i++) Tw.box(-L0 / 2 + 0.7 + i * (L0 - 1.4) / 5, 8, D / 2 - 0.2, 1.05, 1.3, 0.55, st, MAT.STONE); }); Tw.box(0, 8, 0, 5.4, 2.9, 4.4, hex('#b08d68'), MAT.STONE); Tw.at(0, 10.9, 0, 0, () => gableRoof(Tw, { w: 7, d: 6.2, h: 1.9, col: hex('#6a6f6a'), wall: hex('#b08d68') }));
    const tw = [0.215, 0.4, 0.6, 0.79, 0.97].map((t) => { const i = Math.round(t * N), n = nrm[i]; return [path[i][0], path[i][1], path[i][2], Math.atan2(-n[2], n[0]), 1, 1]; });
    const hd = [bush({ seed: 61, r: 3, n: 1300, cols: GREENS, size: 0.36, trunk: 1.4 }), bush({ seed: 62, r: 3.2, n: 1300, cols: DARKG, size: 0.38, trunk: 1.6 }), bush({ seed: 63, r: 2.8, n: 1300, cols: MOMIJI, size: 0.34, trunk: 1.3 }), bush({ seed: 64, r: 3, n: 1300, cols: [hex('#c9a13a'), hex('#8f9a3a'), hex('#d98a34')], size: 0.36, trunk: 1.4 })];
    return {
      items: [M, inst(Tw, tw), { ...inst(F, [[0, 0, 0, 0, 1, 1]]), noShadow: true }, ...spread(hd, scatter(5600, 22, (R) => { const x = -190 + R() * 380, z = 8 - R() * 330, [d] = near(x, z); return d < 6.5 ? null : [x, gy(x, z) - 0.4, z, R() * 6, 0.45 + R() * 0.75, 0.8 + R() * 0.35]; }))],
      nearest: 14, focus: { c: [0, 16, -70], r: 105 }, cam: { eye: [-15, 16.5, 27], at: [2, 17.5, -60], fov: 47 },
      lamps: tw.slice(0, 5).map((t) => ({ p: [t[0], t[1] + 6, t[2] + 9], r: 60, c: [1, 0.5, 0.2] })),
      day: L(GOLD, { sun: [-74, 17], sunCol: W(1, 0.74, 0.45, 3.7), zen: W(0.1, 0.27, 0.64), hor: W(1, 0.74, 0.5), haze: W(0.92, 0.7, 0.56), fog: 0.00062, fogH: 0.004, skyK: 1.25, clouds: { cover: 0.52, x: 6.3, lit: W(1, 0.8, 0.62, 1.5), shade: W(0.45, 0.45, 0.62) } }), night: L(NIGHT, { sun: [-80, 40], fog: 0.0006, fogH: 0.004, lamp: 1.2, moon: [0.3, 0.46, -1] })
    };
  }
};
