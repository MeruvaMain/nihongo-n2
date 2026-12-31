// Phụ kiện phố: bảng chữ, mái ngói từng viên, nhà gỗ, nhà phố, đèn, dây điện, người đi đường. Dùng cùng engine.js.
// Mọi nhà quay mặt về +z trong hệ riêng, gốc ở giữa chân mặt tiền; đặt vào phố bằng K.put(x, y, z, góc, fn).
'use strict';
const JP = { mincho: '"Yu Mincho","MS Mincho",serif', gothic: '"Yu Gothic","Meiryo","MS Gothic",sans-serif', round: '"Meiryo","Yu Gothic",sans-serif', pop: '"HGSoeiKakupoptai","Yu Gothic","Meiryo",sans-serif', kai: '"UD Digi Kyokasho N-B","HGSeikaishotaiPRO","Yu Mincho",serif' };

/** Bộ đồ nghề của một cảnh: lưới chung, tấm chữ, danh sách đèn. */
class Kit {
  constructor(size = 4096) { this.M = new Mesh(); this.lights = []; this.atlas = new OffscreenCanvas(size, size); this.x = this.atlas.getContext('2d', { willReadFrequently: true }); this.rows = []; this.sy = 2; this.cache = new Map(); this.items = [this.M]; }
  put(x, y, z, ry, fn, k = 1) { const u = this.used; this.used = []; this.M.at(x, y, z, ry, () => fn(this), k); this.used = u; return this; }
  /** Chỗ trên mặt nhà còn trống để treo bảng (x, y tâm)? */
  free(x, y, w, h) { return !(this.used ?? []).some((q) => Math.abs(q[0] - x) < (q[2] + w) / 2 && Math.abs(q[1] - y) < (q[3] + h) / 2); }
  /** Điểm trong hệ đang vẽ → toạ độ cảnh. */
  w(p) { const T = this.M.T; return T ? [T.x + (p[0] * T.c + p[2] * T.s) * T.k, T.y + p[1] * T.k, T.z + (-p[0] * T.s + p[2] * T.c) * T.k] : p; }
  wd(p) { const T = this.M.T; return T ? [(p[0] * T.c + p[2] * T.s) * T.k, p[1] * T.k, (-p[0] * T.s + p[2] * T.c) * T.k] : p; }
  lamp(p, i = 1, c = [1, 0.58, 0.26], r = 0.12) { this.lights.push({ p: this.w(p), r, c, i }); return this; }
  /** Đèn tấm: tâm p, hai cạnh a, b; sáng về phía a × b. */
  panel(p, a, b, c, i = 1) { this.lights.push({ p: this.w(p), e1: this.wd(a), e2: this.wd(b), c, i }); return this; }
  /** Vẽ một tấm hình lên bảng chữ chung; `draw(ctx, w, h)`. Trả về ô và màu trung bình. */
  tex(key, w, h, draw) {
    if (key && this.cache.has(key)) return this.cache.get(key); w = Math.round(w); h = Math.round(h); const S = this.atlas.width;
    let row = this.rows.find((q) => q.h >= h && q.h <= h * 1.15 && q.x + w + 2 <= S); if (!row) { if (this.sy + h + 2 > S) throw new Error('hết chỗ trên tấm chữ'); this.rows.push((row = { x: 2, y: this.sy, h })); this.sy += h + 4; }
    const x = this.x, X = row.x, Y = row.y; x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.translate(X, Y); x.textAlign = 'center'; x.textBaseline = 'middle'; draw(x, w, h); x.restore(); row.x += w + 4;
    const D = x.getImageData(X, Y, w, h).data, a = [0, 0, 0]; let n = 0; for (let i = 0; i < D.length; i += 4 * 37) { for (let k = 0; k < 3; k++) a[k] += (D[i + k] / 255) ** 2.2; n++; }
    const r = { r: [(X + 0.5) / S, (Y + 0.5) / S, (X + w - 0.5) / S, (Y + h - 0.5) / S], avg: a.map((v) => v / n), asp: w / h }; if (key) this.cache.set(key, r); return r;
  }
  /** Bảng hiệu chữ: `v` viết dọc. */
  text(text, { v = text.length > 1, bg = '#f6efe0', fg = '#1c1614', font = JP.gothic, w = v ? 128 : 512, h = v ? 512 : 128, edge, sub, subFg, weight = 900, pad = 0.1, grad, glow } = {}) {
    return this.tex(['t', text, v, bg, fg, font, w, h, edge, sub, grad].join('|'), w, h, (x, W, H) => {
      if (grad) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, bg); g.addColorStop(1, grad); x.fillStyle = g; } else x.fillStyle = bg; x.fillRect(0, 0, W, H);
      if (edge) { x.strokeStyle = edge; x.lineWidth = Math.min(W, H) * 0.045; x.strokeRect(x.lineWidth, x.lineWidth, W - 2 * x.lineWidth, H - 2 * x.lineWidth); }
      const ch = [...text], S = sub ? 0.24 : 0; x.fillStyle = fg; if (glow) { x.shadowColor = glow; x.shadowBlur = Math.min(W, H) * 0.12; }
      if (v) { const a = H * (1 - S) * (1 - 2 * pad), s = Math.min(W * 0.8, (a / ch.length) * 0.96); x.font = `${weight} ${s}px ${font}`; ch.forEach((c, i) => { x.save(); x.translate(W / 2, H * (1 - S) * pad + (a * (i + 0.5)) / ch.length); if ('ー～…'.includes(c)) x.rotate(Math.PI / 2); x.fillText(c, 0, s * 0.03); x.restore(); }); }
      else { let s = H * (1 - S) * (1 - 2 * pad); x.font = `${weight} ${s}px ${font}`; const m = x.measureText(text).width; if (m > W * 0.92) { s *= (W * 0.92) / m; x.font = `${weight} ${s}px ${font}`; } x.fillText(text, W / 2, H * (1 - S) * 0.53); }
      if (sub) { x.shadowBlur = 0; x.fillStyle = subFg ?? fg; let s = Math.min(H * S * 0.62, 60); x.font = `700 ${s}px ${JP.gothic}`; const m = x.measureText(sub).width; if (m > W * 0.86) { s *= (W * 0.86) / m; x.font = `700 ${s}px ${JP.gothic}`; } x.fillText(sub, W / 2, H * (1 - S * 0.6)); }
    });
  }
  /** Dán hình lên mặt phẳng z, tâm (x, y). */
  face(t, x, y, z, w, h, e = 0, g = 0.5) { this.M.sign([x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z], t.r, e, g); return this; }
  /** Hộp bảng hiệu gắn sát tường, mặt nhìn về +z. `e` độ sáng khi lên đèn. */
  board(t, x, y, z, w, h, d = 0.12, e = 0, frame = hex('#2a2422')) {
    this.used?.push([x, y, w + 0.3, h + 0.3]);
    this.M.box(x, y - h / 2 - 0.03, z - d / 2, w + 0.06, h + 0.06, d, frame, MAT.PAINT); this.face(t, x, y, z + 0.006, w, h, e, 0.35);
    if (e) this.panel([x, y, z + 0.03], [w * 0.95, 0, 0], [0, h * 0.95, 0], t.avg, e * 3); return this;
  }
  /** Bảng hiệu dọc chìa ra phố: hai mặt nhìn dọc phố (±x trong hệ riêng của nhà). */
  blade(t, x, y, z, w, h, d = 0.18, e = 0, frame = hex('#d9d6cf')) {
    this.used?.push([x, y, 1.3, h + 0.3]);
    const M = this.M; M.box(x, y - h / 2 - 0.03, z + w / 2, d, h + 0.06, w + 0.06, frame, MAT.PAINT); for (const q of [0.25, 0.75]) M.box(x, y - h / 2 + h * q, z - 0.12, 0.05, 0.05, 0.3, hex('#4a4a4a'), MAT.METAL);
    for (const s of [-1, 1]) { const X = x + s * (d / 2 + 0.006), a = z + (s > 0 ? w : 0), b = z + (s > 0 ? 0 : w); M.sign([X, y - h / 2, a], [X, y - h / 2, b], [X, y + h / 2, b], [X, y + h / 2, a], t.r, e, 0.35); if (e) this.panel([X + s * 0.03, y, z + w / 2], [0, 0, -s * w * 0.95], [0, h * 0.95, 0], t.avg, e * 3); } return this;
  }
  /** Đèn lồng giấy có chữ, treo tại (x, y đáy, z). */
  lantern(x, y, z, r = 0.2, h = 0.5, col = hex('#e8482a'), txt, i = 0.9, fg = hex('#17110f')) {
    this.M.at(x, y, z, 0, () => { paperLantern(this.M, r, h, col, Math.max(8, Math.round(h * 20))); if (txt) { const n = [...txt].length, k = Math.min(r * 1.25, (h * 0.74) / n); for (const s of [1, -1]) [...txt].forEach((c, j) => textLow(this, c, (u, v) => { const a = (u - 0.5) * (k / r), yy = h * 0.5 + ((n - 1) / 2 - j) * k + (v - 0.5) * k, R = lanternR(r, h, yy) + 0.006; return [s * Math.sin(a) * R, yy, s * Math.cos(a) * R]; }, fg)); } });
    if (i) this.lamp([x, y + h / 2, z], i, col.map((c, k) => c * 0.75 + [0.3, 0.14, 0.05][k]), r * 1.12); return this;
  }
}
/** Chữ khối nhỏ, gộp các ô liền nhau trên một hàng thành một dải. */
const _glyph = new Map(); function glyph(ch, S = 40, font = JP.kai) { const key = ch + S + font; if (_glyph.has(key)) return _glyph.get(key); const c = new OffscreenCanvas(S, S), x = c.getContext('2d'); x.fillStyle = '#fff'; x.font = `900 ${S * 0.96}px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, S / 2, S * 0.53); const D = x.getImageData(0, 0, S, S).data, runs = []; for (let j = 0; j < S; j++) for (let i = 0, s = -1; i <= S; i++) { const on = i < S && D[(j * S + i) * 4 + 3] > 120; if (on && s < 0) s = i; if (!on && s >= 0) { for (let q = s; q < i; q += 6) runs.push([q / S, Math.min(i, q + 6) / S, 1 - (j + 1) / S, 1 - j / S]); s = -1; } } _glyph.set(key, runs); return runs; }
function textLow(K, ch, map, col, m = MAT.PAINT, S = 40) { for (const [a, b, c, d] of glyph(ch, S)) K.M.quad(map(a, c), map(b, c), map(b, d), map(a, d), col, m); }

/** Mái hai dốc lợp ngói Nhật, từng viên có sóng và bậc. Sống mái dọc x, mặt trước là +z; đáy diềm ở y = 0. */
function kawara(M, { w = 7, d = 5, h = 1.5, col = hex('#4b5259'), sides = [1, -1], thick = 0.14, under = hex('#4a3325'), rafters = true, seed = 1, tile = 0.27, row = 0.24, ridge = true, wall, detail = 5 }) {
  const run = d / 2, L = Math.hypot(run, h), rows = Math.max(3, Math.round(L / row)), cols = Math.round(w / tile), dk = mixc(col, [0, 0, 0], 0.35);
  for (const s of sides) {
    const y0 = (v) => h * (v * 0.88 + 0.12 * v * v), nx = [0, L ? run / L : 1, (s * h) / L];
    const f = (u, v) => { const a = u * cols, t = v * rows, fr = t - Math.floor(t + 1e-6), c = Math.cos((a % 1) * 6.2832), wv = 0.026 * (c > 0 ? Math.pow(c, 0.8) : 0.55 * c), st = (1 - fr) * 0.03, k = wv + st; return [(u - 0.5) * w * s, y0(v) + nx[1] * k, s * run * (1 - v) + nx[2] * k]; };
    const P = [], cl = []; const nu = cols * detail, nv = rows; // mỗi hàng ngói hai mép: mép dưới nhô, mép trên thấp
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const u0 = i / nu, u1 = (i + 1) / nu, va = j / nv + 1e-5, vb = (j + 1) / nv - 1e-5, a = f(u0, va), b = f(u1, va), c = f(u1, vb), e = f(u0, vb), q = h3(Math.floor((i + 0.5) / detail), j, seed), cc = mixc(col, q > 0.86 ? hex('#6f6a62') : dk, 0.45 * q).map((x) => x * (0.82 + 0.36 * h3(j, Math.floor((i + 0.5) / detail), seed + 9)));
      const nA = norm([-(f(u0 + 1e-3, va)[1] - f(u0 - 1e-3, va)[1]) / (2e-3 * w) * s * 0.9, nx[1], nx[2]]), nB = norm([-(f(u1 + 1e-3, va)[1] - f(u1 - 1e-3, va)[1]) / (2e-3 * w) * s * 0.9, nx[1], nx[2]]);
      M.v(a, nA, cc, MAT.METAL + 100); M.v(b, nB, cc, MAT.METAL + 100); M.v(c, nB, cc, MAT.METAL + 100); M.v(a, nA, cc, MAT.METAL + 100); M.v(c, nB, cc, MAT.METAL + 100); M.v(e, nA, cc, MAT.METAL + 100);
      const g = [a[0], a[1] - 0.034, a[2]], g2 = [b[0], b[1] - 0.034, b[2]]; M.tri(g, g2, b, dk, 0); M.tri(g, b, a, dk, 0);
    }
    for (let i = 0; i < cols; i++) { const x = ((i + 0.5) / cols - 0.5) * w * s + (tile / 2) * s; if (Math.abs(x) < w / 2) { M.tube([[x, 0.02, s * (run - 0.05)], [x, 0.0, s * (run + 0.025)]], 0.058, mixc(col, [0, 0, 0], 0.15), 0, 9); M.ball(x, 0, s * (run + 0.02), 0.05, col, 0, 1, 0, 0, 8); } }
    const q = (x, v, dy) => [x, y0(v) + dy, s * run * (1 - v)]; M.quad(q((-s * w) / 2, 0, -thick), q((s * w) / 2, 0, -thick), q((s * w) / 2, 0, 0), q((-s * w) / 2, 0, 0), under, MAT.WOOD); M.quad(q((s * w) / 2, 0, -thick), q((-s * w) / 2, 0, -thick), q((-s * w) / 2, 1, -thick), q((s * w) / 2, 1, -thick), under, MAT.WOOD);
    if (rafters) for (let i = 0, n = Math.round(w / 0.36); i <= n; i++) { const x = (i / n - 0.5) * (w - 0.1), a = q(x, 0.01, -thick - 0.045), b = q(x, 0.45, -thick - 0.045); M.tube([a, b], 0.035, under, MAT.WOOD, 4); }
    for (const e of [-1, 1]) { const x = (e * w) / 2; for (let j = 0; j < rows; j++) { const v = j / rows, v2 = (j + 1) / rows; M.tube([q(x, v, 0.05), q(x, v2, 0.035)], [0.075, 0.062], mixc(col, dk, h3(j, e + 2, seed)), 0, 8); } const p = (v, dy) => q(x + e * 0.03, v, dy); e * s > 0 ? M.quad(p(0, -thick - 0.09), p(1, -thick - 0.09), p(1, 0.02), p(0, 0.02), under, MAT.WOOD) : M.quad(p(1, -thick - 0.09), p(0, -thick - 0.09), p(0, 0.02), p(1, 0.02), under, MAT.WOOD); }
  }
  if (wall) for (const e of [-1, 1]) { const x = e * (w / 2 - 0.45), a = [x, -0.05, run * 0.93], b = [x, -0.05, -run * 0.93], c = [x, h - 0.12, 0]; e > 0 ? M.tri(a, b, c, wall, MAT.PLASTER) : M.tri(b, a, c, wall, MAT.PLASTER); }
  if (ridge && sides.length > 1) { for (let i = 0; i < 4; i++) M.box(0, h - 0.03 + i * 0.055, 0, w - 0.05, 0.047, 0.3 - i * 0.03, mixc(col, dk, i % 2 ? 0.7 : 0.1), 0); M.tube([[-w / 2, h + 0.22, 0], [w / 2, h + 0.22, 0]], 0.085, col, 0, 10); for (const e of [-1, 1]) { M.box((e * w) / 2, h - 0.12, 0, 0.12, 0.5, 0.42, col, 0, 0.7); M.ball((e * w) / 2 + e * 0.05, h + 0.15, 0, 0.12, col, 0); } }
}
/** Khung lưới gỗ (kōshi) trên mặt phẳng z. */
function lattice(M, x, y, z, w, h, col, { step = 0.075, bar = 0.028, rails = 3, deep = 0.05 } = {}) {
  const n = Math.round(w / step); for (let i = 1; i < n; i++) M.box(x - w / 2 + (i * w) / n, y, z, bar, h, deep, col, MAT.WOOD); for (let i = 0; i <= rails; i++) M.box(x, y + (h - 0.05) * (i / rails), z - 0.012, w, 0.05, deep * 0.8, col, MAT.WOOD); for (const s of [-1, 1]) M.box(x + s * (w / 2 - 0.03), y, z + 0.005, 0.06, h, deep + 0.02, col, MAT.WOOD);
}
/** Rèm vải (noren) trước cửa, có nếp. */
function noren(K, x, y, z, w, h, col, txt, fg = [0.86, 0.83, 0.76], parts = 3) {
  const M = K.M, s = w / parts; M.tube([[x - w / 2 - 0.08, y + 0.02, z], [x + w / 2 + 0.08, y + 0.02, z]], 0.018, hex('#7a5a3a'), MAT.WOOD, 8);
  for (let i = 0; i < parts; i++) { const X = x - w / 2 + s * (i + 0.5), f = (u, v) => [X + (u - 0.5) * (s - 0.025), y - (1 - v) * h, z + 0.03 * Math.sin(u * 5 + i * 1.7) * (1 - v) + 0.05 * (1 - v) * Math.sin(i * 2.3 + 0.7)]; M.grid(12, 6, f, col, MAT.CLOTH); if (txt?.[i]) { const k = Math.min(s * 0.74, h * 0.6); textLow(K, txt[i], (u, v) => { const p = f(0.5 + ((u - 0.5) * k) / s, 0.5 + ((v - 0.5) * k) / h); return [p[0], p[1], p[2] + 0.006]; }, fg, MAT.CLOTH); } }
}
function pot(M, R, x, z, k = 1, cols = GREENS) { const c = [hex('#8a5a3f'), hex('#5b5f63'), hex('#b8ab93'), hex('#3d4b59')][(R() * 4) | 0]; M.lathe(x, 0, z, [[0.11 * k, 0], [0.16 * k, 0.24 * k], [0.175 * k, 0.26 * k], [0.15 * k, 0.26 * k], [0.14 * k, 0.21 * k], [0, 0.21 * k]], c, MAT.STONE, 16); clump(M, R, [x, 0.46 * k, z], 0.24 * k, 130, 0.09 * k, cols, { sy: 1.15, center: [x, 0.3 * k, z] }); }

/** Nhà gỗ phố cổ (machiya). Mặt tiền ở z = 0, thân lùi về −z. */
function machiya(K, { w = 6.4, d = 8, h1 = 2.75, h2 = 2.2, seed = 1, wall = hex('#d8c6a2'), wood = hex('#4a3022'), roof = hex('#4a5157'), cloth = hex('#24324f'), txt, sign, up = 'slat', shop = true, lantern: lt, lanternTxt, bays, litUp = true, rh = 1.75, dog = true } = {}) {
  const M = K.M, R = rng(seed * 77 + 5), W = MAT.WOOD, H = h1 + h2, dark = mixc(wood, [0, 0, 0], 0.35), warm = [1, 0.62, 0.3];
  M.box(0, 0, -d / 2 - 0.35, w, H + 0.2, d - 0.1, wall, MAT.PLASTER); M.box(0, -0.6, -d / 2 - 0.05, w + 0.04, 0.78, d + 0.12, hex('#8f897d'), MAT.STONE);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) M.box(s * (w / 2 + 0.012), 0.2, -0.4 - i * 0.02 - (i * (d - 0.8)) / 2, 0.05, H, 0.14, wood, W); for (const s of [-1, 1]) M.box(s * (w / 2 + 0.02), 0.18, -d / 2 - 0.3, 0.05, 1.3, d - 0.3, wood, MAT.PLANK);
  const n = bays?.length ?? Math.max(2, Math.round(w / 1.9)), bw = w / n, kinds = bays ?? Array.from({ length: n }, (_, i) => (i === ((R() * n) | 0) || (i === n - 1 && !shop) ? 'door' : R() < 0.55 ? 'koshi' : 'shop')); if (!kinds.includes('door')) kinds[(R() * n) | 0] = 'door';
  for (let i = 0; i <= n; i++) M.box(-w / 2 + i * bw, 0.1, -0.02, 0.13, h1 - 0.1, 0.13, wood, W); M.box(0, 0.12, -0.04, w, 0.1, 0.14, wood, W); M.box(0, h1 - 0.62, -0.03, w, 0.11, 0.13, wood, W); M.box(0, h1 - 0.12, -0.02, w + 0.1, 0.16, 0.16, wood, W); M.box(0, h1 - 0.52, -0.16, w, 0.42, 0.06, wall, MAT.PLASTER);
  kinds.forEach((k, i) => {
    const x = -w / 2 + (i + 0.5) * bw, iw = bw - 0.14, top = h1 - 0.62;
    const glow = (y0, y1, z, st, c = warm) => { M.quad([x - iw / 2, y0, z], [x + iw / 2, y0, z], [x + iw / 2, y1, z], [x - iw / 2, y1, z], c.map((q) => q * st), MAT.GLOW + 13); K.panel([x, (y0 + y1) / 2, z + 0.02], [iw, 0, 0], [0, y1 - y0, 0], c, st * 1.5); };
    if (k === 'koshi') { glow(0.55, top, -0.17, 0.55); M.box(x, 0.2, -0.13, iw, 0.4, 0.08, wood, MAT.PLANK); lattice(M, x, 0.58, -0.05, iw, top - 0.58, wood, { step: R() < 0.5 ? 0.07 : 0.1 }); if (dog && R() < 0.6) M.grid(14, 6, (u, v) => { const a = v * 1.45; return [x + (u - 0.5) * iw, 0.06 + 0.62 * Math.sin(a), 0.36 * Math.cos(a) - 0.02]; }, (p, q, u) => mixc(hex('#b29a63'), hex('#8c7442'), (Math.floor(u * 28) % 2) * 0.6 + 0.2), W); }
    else if (k === 'door') { glow(0.2, top, -0.24, 0.8); for (const s of [-1, 1]) { lattice(M, x + (s * iw) / 4, 0.2, -0.12 - (s > 0 ? 0.05 : 0), iw / 2, top - 0.2, wood, { step: 0.11, bar: 0.02, rails: 5 }); M.box(x + (s * iw) / 4, 0.2, -0.14 - (s > 0 ? 0.05 : 0), iw / 2, 0.42, 0.03, wood, W); } if (cloth) noren(K, x, top - 0.02, 0.1, iw - 0.05, 0.72, cloth, txt, undefined, 3); M.box(x, -0.05, 0.28, iw, 0.13, 0.5, hex('#a09a8d'), MAT.STONE); }
    else { // quầy hàng mở
      const by = 0.78; M.box(x, 0.12, -0.02, iw, by - 0.12, 0.1, wood, MAT.PLANK); glow(by, top, -1.3, 0.75, [1, 0.74, 0.46]); M.box(x, by, -0.65, iw, 0.05, 1.3, mixc(wood, [0.5, 0.35, 0.2], 0.4), W); for (const s of [-1, 1]) M.box(x + (s * iw) / 2, by, -0.65, 0.05, top - by, 1.3, dark, W); M.box(x, top, -0.65, iw, 0.05, 1.3, dark, W);
      K.lamp([x, top - 0.18, -0.6], 0.5, [1, 0.7, 0.4], 0.07); for (let q = 0; q < 3; q++) for (let j = 0; j < 9; j++) { const X = x - iw / 2 + (iw * (j + 0.6)) / 9.4, c = [hex('#d9442f'), hex('#e9c15a'), hex('#f2eadb'), hex('#4d7a55'), hex('#355f91'), hex('#d98ba0')][(R() * 6) | 0]; const Y = by + 0.05 + q * 0.13, Z = -0.12 - q * 0.26; if (q) M.box(x, by + 0.05, Z, iw, q * 0.13, 0.25, mixc(wood, [0.6, 0.42, 0.25], 0.5), W); R() < 0.5 ? M.box(X, Y, Z, 0.11, 0.05 + 0.1 * R(), 0.13, c, MAT.PAINT) : M.ball(X, Y + 0.06, Z, 0.065, c, MAT.PAINT, 0.9, 0, 0, 8); }
      if (cloth && R() < 0.8) noren(K, x, top + 0.02, 0.08, iw, 0.32, R() < 0.5 ? cloth : hex('#8d2f24'), null, undefined, 4);
    }
  });
  // mái hiên tầng một
  M.at(0, h1 + 0.02, 0.2, 0, () => kawara(M, { w: w + 0.25, d: 2.3, h: 0.52, col: roof, seed, sides: [1], ridge: false }));
  M.box(0, h1 + 0.52, -0.98 + 0.7, w, 0.16, 0.14, mixc(roof, [0, 0, 0], 0.2), 0);
  // tầng hai
  const y2 = h1 + 0.62, hh = h2 - 0.75, z2 = -0.32; for (let i = 0; i <= n; i++) M.box(-w / 2 + i * bw, h1 + 0.4, z2, 0.12, h2 - 0.1, 0.12, wood, W); M.box(0, y2 - 0.08, z2 + 0.02, w, 0.1, 0.14, wood, W); M.box(0, y2 + hh, z2 + 0.02, w, 0.1, 0.14, wood, W);
  for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * bw, iw = bw - 0.13, on = litUp && R() < 0.6; if (up === 'slat') { const q = iw * 0.86; M.quad([x - q / 2, y2 + 0.12, z2 - 0.04], [x + q / 2, y2 + 0.12, z2 - 0.04], [x + q / 2, y2 + hh - 0.1, z2 - 0.04], [x - q / 2, y2 + hh - 0.1, z2 - 0.04], warm.map((v) => v * (on ? 0.5 : 0.05)), MAT.GLOW + 13); for (let j = 0; j <= 13; j++) M.box(x - q / 2 + (j * q) / 13, y2 + 0.08, z2 + 0.005, 0.055, hh - 0.14, 0.06, wall, MAT.PLASTER); }
    else { M.quad([x - iw / 2, y2, z2 - 0.05], [x + iw / 2, y2, z2 - 0.05], [x + iw / 2, y2 + hh, z2 - 0.05], [x - iw / 2, y2 + hh, z2 - 0.05], warm.map((v) => v * (on ? 0.62 : 0.06)), MAT.GLOW + 13); if (on) K.panel([x, y2 + hh / 2, z2 - 0.02], [iw, 0, 0], [0, hh, 0], warm, 0.5); lattice(M, x, y2, z2 + 0.01, iw, hh, wood, { step: 0.14, bar: 0.022, rails: 4, deep: 0.03 });
      if (R() < 0.6) { const sd = hex('#c7a765'), q = hh * (0.45 + 0.4 * R()); M.grid(2, 30, (u, v) => [x + (u - 0.5) * iw * 0.96, y2 + hh - v * q, z2 + 0.13 + 0.004 * Math.sin(v * 190)], (p, nn, u, v) => mixc(sd, hex('#7d6231'), (Math.floor(v * 60) % 2) * 0.5), W, true); }
      M.box(x, y2 + 0.02, z2 + 0.32, iw + 0.13, 0.05, 0.07, wood, W); M.box(x, y2 + 0.42, z2 + 0.32, iw + 0.13, 0.05, 0.07, wood, W); for (let j = 0; j < 9; j++) M.box(x - iw / 2 + (j * iw) / 8, y2 + 0.02, z2 + 0.32, 0.03, 0.42, 0.03, wood, W); } }
  M.at(0, H + 0.05, -d / 2 - 0.05, 0, () => kawara(M, { w: w + 0.35, d: d + 1.5, h: rh, col: roof, seed: seed + 3, wall }));
  if (sign) { const t = K.text(sign, { v: false, bg: '#5d3f28', fg: '#f3e3bd', font: JP.kai, w: 440, h: 130, edge: '#8b6540' }); K.board(t, 0, h1 + 0.98, 0.32, Math.min(2.2, w * 0.4), Math.min(2.2, w * 0.4) * 0.295, 0.08, 0.001, hex('#3c281a')); }
  if (lt) { const x = -w / 2 + bw * (kinds.indexOf('door') + 0.5) + bw * 0.42; K.lantern(x, h1 - 1.12, 0.32, 0.17, 0.5, lt === 'red' ? hex('#e2432a') : hex('#f4dfb4'), lanternTxt, lt === 'red' ? 0.7 : 0.8); M.tube([[x, h1 - 0.46, 0.32], [x, h1 - 0.1, 0.32]], 0.008, hex('#222222'), 0, 5); }
}
/** Tre làm rãnh nước, cột điện, dây. */
function pole(K, { h = 9.5, arm = 1, box: tr = true, lamp = true } = {}) {
  const M = K.M, c = hex('#a9a498'), g = hex('#6b7075'); M.tube([[0, -0.3, 0], [0, h, 0]], [0.17, 0.115], c, MAT.CONCRETE, 16); for (const y of [h - 0.35, h - 1.15]) { M.box(0, y, 0.12, 1.9, 0.08, 0.08, g, MAT.METAL); for (const x of [-0.85, -0.45, 0.45, 0.85]) M.lathe(x, y + 0.08, 0.12, [[0.03, 0], [0.055, 0.04], [0.03, 0.07], [0.055, 0.11], [0.02, 0.15]], hex('#d9d4c4'), MAT.CARPAINT, 10); }
  for (let i = 0; i < 9; i++) M.box((i % 2 ? 1 : -1) * 0.2, 1.9 + i * 0.42, 0, 0.16, 0.02, 0.02, g, MAT.METAL); M.box(0, 1.15, 0.165, 0.2, 0.62, 0.02, hex('#e9c32e'), MAT.PAINT); for (let i = 0; i < 3; i++) M.box(0, 1.24 + i * 0.2, 0.176, 0.2, 0.07, 0.01, hex('#1b1b1b'), MAT.PAINT);
  if (tr) { M.lathe(0.42 * arm, h - 2.75, 0, [[0, 0], [0.27, 0.02], [0.28, 0.1], [0.28, 0.85], [0.2, 0.93], [0, 0.95]], hex('#b9bbb6'), MAT.PAINT, 20); for (let i = 0; i < 12; i++) { const a = i * 0.524; M.box(0.42 * arm + Math.cos(a) * 0.3, h - 2.6, Math.sin(a) * 0.3, 0.03, 0.62, 0.03, hex('#9fa19c'), MAT.PAINT); } for (const q of [-0.1, 0.1]) M.lathe(0.42 * arm + q, h - 1.8, 0, [[0.03, 0], [0.05, 0.05], [0.03, 0.08], [0.05, 0.13], [0.01, 0.2]], hex('#7a4b35'), MAT.CARPAINT, 10); }
  if (lamp) { M.tube([[0, h - 4.2, 0], [-0.5 * arm, h - 3.9, 0], [-1.15 * arm, h - 3.88, 0]], 0.03, g, MAT.METAL, 8); M.box(-1.35 * arm, h - 3.98, 0, 0.55, 0.1, 0.2, hex('#d5d5d0'), MAT.PAINT); M.box(-1.35 * arm, h - 4.0, 0, 0.46, 0.02, 0.15, hex('#eaf3ff'), MAT.GLOW); K.lamp([-1.35 * arm, h - 4.12, 0], 6, [0.92, 0.95, 1], 0.12); }
}
function wire(M, a, b, sag = 0.4, r = 0.011, col = hex('#15171a')) { const n = 14; M.tube(Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = mixv(a, b, t); p[1] -= 4 * sag * t * (1 - t); return p; }), r, col, 0, 5); }
/** Dây nối các cột: `ps` là chân cột [x, y, z], h chiều cao cột. */
function wires(M, ps, h = 9.5, R = rng(3)) { for (let i = 0; i + 1 < ps.length; i++) { const A = ps[i], B = ps[i + 1]; for (const [x, y] of [[-0.85, -0.2], [-0.45, -0.2], [0.45, -0.2], [0.85, -0.2], [-0.85, -1], [0.45, -1]]) wire(M, [A[0] + x, A[1] + h + y, A[2] + 0.12], [B[0] + x, B[1] + h + y, B[2] + 0.12], 0.25 + R() * 0.25); for (const y of [-2.4, -2.95]) wire(M, [A[0] + 0.15, A[1] + h + y, A[2]], [B[0] + 0.15, B[1] + h + y, B[2]], 0.35 + R() * 0.3, 0.024); } }

/** Người đi đường, nhìn về −z (quay lưng lại máy ảnh). */
function person(M, { h = 1.68, coat = hex('#3b4a63'), legs = hex('#23252d'), hair = hex('#1d1614'), umbrella, kimono = false, stride = 0.16, bag, seed = 1, skirt = false, scarf, obi = hex('#c98a3a') } = {}) {
  const k = h / 1.7, C = MAT.CLOTH, skin = hex('#e3b899'), R = rng(seed); M.at(0, 0, 0, 0, () => {
    if (kimono) { M.lathe(0, 0.07, 0, [[0.16, 0], [0.17, 0.05], [0.19, 0.5], [0.205, 0.82], [0.17, 1.02], [0.2, 1.2], [0.2, 1.32], [0.07, 1.42]], coat, C, 26, 1, 0.78); M.lathe(0, 0.98, 0, [[0.18, 0], [0.19, 0.03], [0.19, 0.24], [0.18, 0.27]], obi, C, 26, 1, 0.82); M.ball(0, 1.12, 0.17, 0.13, obi, C, 0.85, 0.2, seed, 14); M.box(0, 0.9, 0.2, 0.16, 0.3, 0.05, obi, C); for (const s of [-1, 1]) { M.box(s * 0.07, 0, 0.02, 0.085, 0.05, 0.23, hex('#7a3a2a'), MAT.WOOD); M.ball(s * 0.07, 0.075, 0, 0.05, hex('#f2efe8'), C, 0.6, 0, 0, 8); M.tube([[s * 0.19, 1.32, 0], [s * 0.27, 1.08, -0.04], [s * 0.2, 0.98, -0.18]], [0.07, 0.085, 0.07], coat, C, 10); M.grid(4, 4, (u, v) => [s * (0.25 + 0.02 * Math.sin(v * 3)), 1.02 - v * 0.38, -0.16 + u * 0.24], coat, C, s < 0); } }
    else {
      for (const s of [-1, 1]) { const f = s * stride; M.tube([[s * 0.085, 0.86, 0], [s * 0.09, 0.47, -f * 0.75 - 0.03], [s * 0.09, 0.09, -f * 1.5 + (f < 0 ? 0.06 : 0)]], [0.095, 0.068, 0.052], skirt ? skin : legs, C, 10); M.tube([[s * 0.09, 0.05, -f * 1.5 + 0.07], [s * 0.09, 0.04, -f * 1.5 - 0.15]], [0.052, 0.042], hex(R() < 0.4 ? '#e9e6df' : '#26201d'), MAT.PAINT, 8); M.tube([[s * 0.2, 1.36, 0], [s * 0.255, 1.1, f * 0.7], [s * 0.24, 0.87, f * 0.55 - 0.1]], [0.062, 0.055, 0.042], coat, C, 10); M.ball(s * 0.24, 0.83, f * 0.55 - 0.12, 0.042, skin, C, 1.1, 0, 0, 8); }
      M.lathe(0, 0.7, 0, [[skirt ? 0.25 : 0.19, -0.12], [0.2, 0.02], [0.175, 0.28], [0.205, 0.55], [0.2, 0.66], [0.085, 0.76], [0.06, 0.8]], coat, C, 24, 1, 0.66); if (bag) { M.box(0, 0.98, 0.18, 0.28, 0.38, 0.14, bag, C, 0.86); M.box(0, 1.0, 0.255, 0.2, 0.16, 0.03, mixc(bag, [0, 0, 0], 0.25), C); }
    }
    M.tube([[0, 1.4, 0], [0, 1.5, 0]], 0.047, skin, C, 8); M.ball(0, 1.585, -0.005, 0.098, skin, C, 1.18, 0, 0, 14); M.ball(0, 1.605, 0.014, 0.112, hair, MAT.FUR, 1.1, 0.06, seed, 16); if (kimono) M.ball(0, 1.66, 0.1, 0.062, hair, MAT.FUR); else if (R() < 0.45) M.tube([[0, 1.6, 0.05], [0, 1.45, 0.09], [0, 1.3, 0.1]], [0.1, 0.095, 0.04], hair, MAT.FUR, 12);
    { const lo = R() < 0.5 && !kimono ? 0.2 : 0.07; for (let i = 0; i < 11; i++) { const a = -0.35 + (i / 10) * 3.85, c = Math.cos(a), s = Math.sin(a), l = lo * (0.7 + R() * 0.6); if (!kimono) M.tube([[c * 0.09, 1.66, 0.014 + s * 0.09], [c * 0.118, 1.6, 0.014 + s * 0.118], [c * 0.112, 1.6 - l, 0.02 + s * 0.12]], [0.036, 0.036, 0.004], mixc(hair, [0.35, 0.25, 0.2], R() * 0.25), MAT.FUR, 6); } M.ball(-0.03, 1.69, 0.055, 0.045, mixc(hair, [0.75, 0.7, 0.75], 0.35), MAT.FUR, 0.35, 0, 0, 8); if (scarf) M.tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * 6.2832; return [Math.cos(a) * 0.085, 1.46, Math.sin(a) * 0.08]; }), 0.045, scarf, C, 8); }
    if (umbrella) { const y = 1.78, x = 0.1; M.tube([[x, 0.95, -0.12], [x, y + 0.32, -0.12]], 0.009, hex('#c9c9c9'), MAT.METAL, 6); M.grid(48, 7, (u, v) => { const a = -u * 6.2832, r = 0.56 * Math.sin(v * 1.35) / Math.sin(1.35), b = Math.abs(Math.sin(a * 4)), q = r * (1 - 0.05 * b * v); return [x + Math.cos(a) * q, y + 0.27 * Math.cos(v * 1.45) - 0.02 * b * v, -0.12 + Math.sin(a) * q]; }, umbrella, MAT.CLOTH, true); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; M.tube(Array.from({ length: 5 }, (_, j) => { const v = j / 4, r = 0.565 * Math.sin(v * 1.35) / Math.sin(1.35); return [x + Math.cos(a) * r, y + 0.275 * Math.cos(v * 1.45), -0.12 + Math.sin(a) * r]; }), 0.005, hex('#8d8d8d'), MAT.METAL, 4); } }
  }, k); return M;
}
const COATS = ['#3b4a63', '#7b3b36', '#c9bfa8', '#2d2f36', '#5d6b4d', '#8a6f5a', '#d8d5cd', '#4d3f5e', '#b5654a', '#30506a'].map(hex), UMB = ['#d9e4ea', '#c33b34', '#28425f', '#e7b64a', '#2c2c30', '#7c9b8a', '#e6e2da', '#c97f97'].map(hex);

/** Máy bán nước tự động. */
function vending(K, col = '#c8242b', col2 = '#ffffff') {
  const M = K.M, t = K.tex('vend' + col, 200, 380, (x, w, h) => { x.fillStyle = col; x.fillRect(0, 0, w, h); x.fillStyle = '#eef4fb'; x.fillRect(12, 16, w - 24, h * 0.52); const cs = ['#d33', '#2a6', '#27c', '#e90', '#222', '#a52', '#fff', '#6bd', '#c7a']; for (let r = 0; r < 3; r++) { for (let i = 0; i < 9; i++) { const X = 20 + i * 18, Y = 28 + r * 62; x.fillStyle = cs[(r * 5 + i * 7) % 9]; x.fillRect(X, Y + 6, 12, 32); x.fillStyle = '#ffffffaa'; x.fillRect(X + 2, Y + 14, 8, 8); x.fillStyle = '#ddd'; x.fillRect(X + 3, Y, 6, 6); x.fillStyle = i % 4 ? '#2b7de0' : '#e23'; x.fillRect(X, Y + 44, 12, 6); } x.fillStyle = '#9fb0c0'; x.fillRect(12, 28 + r * 62 + 39, w - 24, 3); } x.fillStyle = '#1b1b1f'; x.fillRect(w * 0.62, h * 0.6, 50, 60); x.fillStyle = '#8fd'; x.fillRect(w * 0.65, h * 0.62, 36, 12); x.fillStyle = '#26262b'; x.fillRect(26, h * 0.82, w - 52, 44); x.fillStyle = col2; x.font = `900 34px ${JP.gothic}`; x.fillText('自販機', w * 0.32, h * 0.7); });
  M.box(0, 0.06, -0.36, 1, 1.78, 0.68, hex(col), MAT.CARPAINT); K.face(t, 0, 0.95, 0.0, 0.98, 1.76, 0.38, 0.15); K.panel([0, 1.35, 0.03], [0.9, 0, 0], [0, 0.85, 0], [0.85, 0.95, 1], 0.9);
}
/** Cục nóng điều hòa. */
function acUnit(M, x, y, z) { M.box(x, y, z, 0.78, 0.56, 0.3, hex('#dcd9d0'), MAT.PAINT); for (let i = 1; i <= 5; i++) M.tube(Array.from({ length: 17 }, (_, j) => [x - 0.1 + Math.cos(j * 0.3927) * 0.045 * i, y + 0.28 + Math.sin(j * 0.3927) * 0.045 * i, z + 0.156]), 0.006, hex('#77756f'), 0, 4); M.tube([[x + 0.34, y + 0.1, z], [x + 0.42, y + 0.05, z - 0.05], [x + 0.42, y - 2.2, z - 0.1]], 0.025, hex('#cfcabd'), 0, 6); }

/** Nhà phố hiện đại: mặt tiền có cửa sổ, gờ tầng, cục nóng, ống nước. */
function block(K, { w = 7, h = 15, d = 9, fl = 3.1, wall = hex('#b9b1a4'), mat = MAT.BRICK, seed = 1, win = 1.5, ribbon = false, sidewin = true, ground = 3.4, ac = 0.25, glass = false, top = true } = {}) {
  const M = K.M, R = rng(seed * 31 + 7), n = Math.max(1, Math.round((h - ground) / fl)), fh = (h - ground) / n; M.box(0, 0, -d / 2, w, h, d, wall, mat); const fr = hex('#3a3d42');
  const side = (W, at) => { const c = Math.max(1, Math.round(W / (win + 0.75))), cw = W / c; for (let f = 0; f < n; f++) { const y = ground + f * fh; if (ribbon || glass) { const y0 = y + (glass ? 0.12 : fh * 0.3), y1 = y + fh * (glass ? 0.98 : 0.86); for (let i = 0; i < c; i++) at(-W / 2 + (i + 0.5) * cw, y0, cw - 0.07, y1 - y0, 0.04); } else for (let i = 0; i < c; i++) at(-W / 2 + (i + 0.5) * cw, y + fh * 0.28, win, fh * 0.52, 0.1, f, i); } };
  const pane = (x, y, W, H, dp, f, i, z = 0) => { M.quad([x - W / 2, y, z + 0.02], [x + W / 2, y, z + 0.02], [x + W / 2, y + H, z + 0.02], [x - W / 2, y + H, z + 0.02], [0.3, 0.3, 0.3], MAT.PANE); if (dp > 0.05) { M.box(x, y - 0.07, z + 0.06, W + 0.14, 0.07, 0.12, fr, MAT.METAL); M.box(x, y + H, z + 0.04, W + 0.1, 0.05, 0.08, fr, MAT.METAL); M.box(x, y, z + 0.035, 0.045, H, 0.03, fr, MAT.METAL); for (const s of [-1, 1]) M.box(x + (s * W) / 2, y, z + 0.04, 0.05, H, 0.08, fr, MAT.METAL); if (z === 0 && R() < ac) acUnit(M, x + 0.1, y - 0.72, z + 0.22); } else M.box(x + W / 2 + 0.035, y, z + 0.03, 0.07, H, 0.06, fr, MAT.METAL); };
  side(w, (x, y, W, H, dp, f, i) => pane(x, y, W, H, dp, f, i)); if (sidewin) for (const s of [-1, 1]) M.at((s * w) / 2, 0, -d / 2, (s * Math.PI) / 2, () => side(d, (x, y, W, H, dp, f, i) => pane(x, y, W, H, dp, f, i, 0.001)));
  for (let f = 0; f <= n; f++) M.box(0, ground + f * fh - 0.09, -d / 2 + 0.04, w + 0.08, 0.13, d + 0.08, mixc(wall, [0, 0, 0], 0.18), MAT.CONCRETE); M.tube([[w / 2 - 0.12, 0, 0.07], [w / 2 - 0.12, h, 0.07]], 0.05, mixc(wall, [0.5, 0.5, 0.5], 0.4), 0, 8);
  if (top) { M.box(0, h, -d / 2, w, 0.9, d, wall, mat); M.box(0, h + 0.1, -d / 2, w - 0.4, 0.82, d - 0.4, hex('#55524d'), MAT.CONCRETE); if (R() < 0.6) M.lathe(w * 0.2, h + 0.9, -d * 0.5, [[0, 0], [0.8, 0], [0.8, 1.5], [0.2, 1.7], [0, 1.7]], hex('#cfd3d2'), MAT.PAINT, 20); if (R() < 0.7) M.box(-w * 0.2, h + 0.9, -d * 0.55, w * 0.35, 1.9, d * 0.3, wall, mat); }
}
/** Mặt tiền quán: kính sáng, mái bạt, bảng ngang. */
function shopfront(K, { w = 6, h = 3.1, sign, bg = '#c8232a', fg = '#ffffff', sub, awn, seed = 1, e = 0.35, font = JP.gothic, y = 0 } = {}) {
  const M = K.M, R = rng(seed * 13 + 1), th = 0.85, fr = hex('#2c2d30'), top = h - th; M.box(0, y, 0.04, w, 0.3, 0.12, hex('#6d6a64'), MAT.STONE); const n = Math.max(2, Math.round(w / 1.4)); for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.5) * w) / n, iw = w / n - 0.08; M.quad([x - iw / 2, y + 0.3, 0.05], [x + iw / 2, y + 0.3, 0.05], [x + iw / 2, y + top, 0.05], [x - iw / 2, y + top, 0.05], [0.8, 0.8, 0.8], MAT.PANE); M.box(x + iw / 2 + 0.04, y + 0.3, 0.07, 0.07, top - 0.3, 0.09, fr, MAT.METAL); }
  K.panel([0, y + top * 0.55, 0.1], [w * 0.92, 0, 0], [0, top * 0.75, 0], [1, 0.84, 0.62], 0.55); if (sign) K.board(K.text(sign, { v: false, bg, fg, sub, font, w: Math.round(w / th) * 104, h: 104 }), 0, y + h - th / 2, 0.24, w - 0.05, th - 0.05, 0.2, e);
  if (awn) { const c = awn.map(hex), m = Math.round(w / 0.34); for (let i = 0; i < m; i++) { const a = -w / 2 + (i * w) / m, b = a + w / m, q = c[i % c.length]; M.quad([a, y + top - 0.32, 1.05], [b, y + top - 0.32, 1.05], [b, y + top + 0.03, 0.12], [a, y + top + 0.03, 0.12], q, MAT.CLOTH); M.quad([a, y + top - 0.52, 1.05], [b, y + top - 0.52, 1.05], [b, y + top - 0.32, 1.05], [a, y + top - 0.32, 1.05], q, MAT.CLOTH); } }
}
/** Ô tô nhỏ kiểu Nhật, đầu xe về +z. */
function keiCar(K, { col = hex('#dfe3e4'), lights: on = true, van = false } = {}) {
  const M = K.M, P = MAT.CARPAINT, L = 3.4, W = 1.47, dk = hex('#17191c'), prof = van ? [[-1.7, 0.5], [-1.68, 1.75], [-1.5, 1.87], [0.95, 1.87], [1.12, 1.8], [1.5, 1.05], [1.68, 0.95], [1.7, 0.5]] : [[-1.7, 0.5], [-1.68, 0.98], [-1.55, 1.05], [-1.38, 1.52], [-1.15, 1.6], [0.25, 1.6], [0.5, 1.53], [0.95, 1.05], [1.6, 0.9], [1.7, 0.75], [1.7, 0.5]];
  for (let i = 0; i + 1 < prof.length; i++) { const [z0, y0] = prof[i], [z1, y1] = prof[i + 1], g = !van && (i === 2 || i === 6) || van && (i === 4), n = (y) => W / 2 - Math.max(0, y - 0.95) * 0.17; M.quad([-n(y0), y0, z0], [-n(y1), y1, z1], [n(y1), y1, z1], [n(y0), y0, z0], g ? hex('#20262c') : col, g ? MAT.GLASS : P); for (const s of [-1, 1]) { const a = [s * n(y0), y0, z0], b = [s * n(y1), y1, z1], c = [s * n(0.5), 0.5, z1], e = [s * n(0.5), 0.5, z0]; s > 0 ? M.quad(e, c, b, a, col, P) : M.quad(c, e, a, b, col, P); } }
  for (const s of [-1, 1]) for (const [a, b] of van ? [[-1.45, -0.6], [-0.5, 0.25], [0.35, 0.95]] : [[-1.2, -0.45], [-0.38, 0.42]]) { const X = (y) => s * (W / 2 - (y - 0.95) * 0.17 + 0.006), y1 = van ? 1.68 : 1.48, q = [[X(1.03), 1.03, a], [X(1.03), 1.03, b + (van ? 0.1 : 0.12)], [X(y1), y1, b - 0.05], [X(y1), y1, a + 0.06]]; s > 0 ? M.quad(q[1], q[0], q[3], q[2], hex('#20262c'), MAT.GLASS) : M.quad(...q, hex('#20262c'), MAT.GLASS); }
  M.box(0, 0.28, 0, W + 0.02, 0.27, L + 0.06, mixc(col, [0, 0, 0], 0.25), P); for (const s of [-1, 1]) for (const z of [-1.1, 1.12]) { M.tube([[s * 0.56, 0.29, z], [s * 0.76, 0.29, z]], 0.29, dk, 0, 22); M.ball(s * 0.745, 0.29, z, 0.18, hex('#a9adb0'), MAT.METAL, 1, 0, 0, 12); }
  for (const s of [-1, 1]) { M.ball(s * 0.55, 0.76, 1.67, 0.12, hex('#fff4dc'), on ? MAT.GLOW : MAT.CARPAINT, 0.8, 0, 0, 10); M.box(s * 0.63, 0.72, -1.7, 0.14, 0.24, 0.05, hex('#d8231c'), on ? MAT.GLOW : MAT.CARPAINT); if (on) { K.lamp([s * 0.55, 0.7, 1.9], 0.6, [1, 0.93, 0.8], 0.1); K.lamp([s * 0.63, 0.82, -1.85], 0.25, [1, 0.1, 0.05], 0.08); } } M.box(0, 0.42, 1.735, 0.34, 0.17, 0.02, hex('#f2d23c'), MAT.PAINT); M.box(0, 0.6, -1.715, 0.34, 0.17, 0.02, hex('#f2d23c'), MAT.PAINT);
}
