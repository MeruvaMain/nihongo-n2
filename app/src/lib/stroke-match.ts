// So nét người học vẽ với nét mẫu KanjiVG (khung 109×109). Hàm thuần để thử được.
export type Pt = [x: number, y: number];
export type StrokeResult = 'ok' | 'reversed' | 'off' | 'later';

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const lengthOf = (p: Pt[]) => p.slice(1).reduce((n, q, i) => n + dist(p[i], q), 0);

/** Chia lại thành n điểm cách đều nhau, để vẽ nhanh hay chậm không ảnh hưởng. */
export function resample(p: Pt[], n = 16): Pt[] {
  const total = lengthOf(p);
  if (p.length < 2 || !total) return Array.from({ length: n }, () => p[0] ?? [0, 0]);
  const out: Pt[] = [];
  let seg = 0;
  let before = 0;
  for (let i = 0; i < n; i++) {
    const want = (total * i) / (n - 1);
    while (seg < p.length - 2 && before + dist(p[seg], p[seg + 1]) < want) before += dist(p[seg], p[++seg]);
    const d = dist(p[seg], p[seg + 1]);
    const t = d ? Math.min(1, (want - before) / d) : 0;
    out.push([p[seg][0] + (p[seg + 1][0] - p[seg][0]) * t, p[seg][1] + (p[seg + 1][1] - p[seg][1]) * t]);
  }
  return out;
}

const mean = (a: Pt[], b: Pt[]) => a.reduce((n, p, i) => n + dist(p, b[i]), 0) / a.length;

/** Chấm nét thứ `n` của chữ. Khớp một nét viết sau rõ hơn hẳn thì báo sai thứ tự (hay gặp ở các nét ngang song song). */
export function matchNext(drawn: Pt[], models: Pt[][], n: number): StrokeResult {
  const res = matchStroke(drawn, models[n]);
  if (res === 'reversed') return res;
  const a = resample(drawn);
  const mine = res === 'ok' ? mean(a, resample(models[n])) : Infinity;
  const later = models.slice(n + 1).some((m) => matchStroke(drawn, m) === 'ok' && mean(a, resample(m)) < mine * 0.5 - 1);
  return later ? 'later' : res;
}

/** Chấm rộng tay: đúng chỗ, đúng chiều, đúng dáng là được, không cần đẹp. */
export function matchStroke(drawn: Pt[], model: Pt[]): StrokeResult {
  if (drawn.length < 2) return 'off';
  const a = resample(drawn);
  const b = resample(model);
  const la = lengthOf(a);
  const lb = lengthOf(b);
  const ratio = la / Math.max(lb, 1);
  const short = lb < 22; // nét chấm: chiều dài và hướng dễ lệch
  if (la < 3 || ratio > (short ? 3 : 1.9) || ratio < (short ? 0.25 : 0.45)) return 'off';
  const same = mean(a, b);
  const back = mean([...a].reverse(), b);
  // dáng nét: bỏ phần lệch vị trí rồi so lại, để nét đúng chỗ mà sai hình vẫn bị bắt
  const c = (p: Pt[]): Pt => [p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length];
  const shape = (p: Pt[]) => {
    const [ca, cb] = [c(p), c(b)];
    return mean(p.map(([x, y]) => [x - ca[0], y - ca[1]] as Pt), b.map(([x, y]) => [x - cb[0], y - cb[1]] as Pt));
  };
  const near = 17;
  const tight = Math.max(6, Math.min(12, lb * 0.2));
  if (same <= near && shape(a) <= tight && same <= back) return 'ok';
  if (back <= near && shape([...a].reverse()) <= tight) return 'reversed';
  return 'off';
}
