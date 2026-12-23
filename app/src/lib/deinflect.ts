// Đưa động từ/tính từ đã chia về thể từ điển để tra cứu: 行った → 行く, 食べませんでした → 食べる, 高くない → 高い.
// Luật rộng tay (có thể sinh dạng không có thật); nơi gọi chỉ giữ dạng có trong từ điển.

const A = 'わかがさたなばまら';
const I = 'いきぎしちにびみり';
const U = 'うくぐすつぬぶむる';
const E = 'えけげせてねべめれ';
const O = 'おこごそとのぼもろ';

const RULES: [string, string[]][] = [
  // thể lịch sự → ます
  ['ませんでした', ['ます']], ['ました', ['ます']], ['ません', ['ます']], ['ましょう', ['ます']],
  ['たかった', ['ます']], ['たくない', ['ます']], ['たい', ['ます']], ['ながら', ['ます']], ['なさい', ['ます']],
  // bổ trợ sau て
  ['ています', ['て']], ['ていました', ['て']], ['ている', ['て']], ['ていた', ['て']], ['てる', ['て']], ['ください', ['']], ['てしまう', ['て']],
  ['でいます', ['で']], ['でいました', ['で']], ['でいる', ['で']], ['でいた', ['で']], ['でる', ['で']],
  // phủ định
  ['なかった', ['ない']], ['なくて', ['ない']], ['なければ', ['ない']], ['ないで', ['ない']],
  // て / た
  ...(['て', 'た', 'たら', 'たり'].flatMap((t) => [
    ['っ' + t, ['う', 'つ', 'る']], ['い' + t, ['く']], ['し' + t, ['す', 'する']], [t, ['る']], ['き' + t, ['くる']],
    ['行っ' + t, ['行く']], ['いっ' + t, ['いく']]
  ]) as [string, string[]][]),
  ...(['で', 'だ', 'だら', 'だり'].flatMap((t) => [['ん' + t, ['む', 'ぶ', 'ぬ']], ['い' + t, ['ぐ']]]) as [string, string[]][]),
  // động từ nhóm 1 theo từng hàng
  ...[...U].flatMap((u, i) => [
    [A[i] + 'ない', [u]], [I[i] + 'ます', [u]], [E[i] + 'ば', [u]], [E[i] + 'る', [u]], [O[i] + 'う', [u]], [A[i] + 'れる', [u]], [A[i] + 'せる', [u]]
  ] as [string, string[]][]),
  // động từ nhóm 2 và bất quy tắc
  ['ない', ['る']], ['ます', ['る']], ['よう', ['る']], ['られる', ['る']], ['させる', ['る', 'する']], ['される', ['する']],
  ['します', ['する']], ['しない', ['する']], ['しよう', ['する']], ['すれば', ['する']], ['できる', ['する']],
  ['きます', ['くる']], ['こない', ['くる']], ['こよう', ['くる']],
  // tính từ い
  ['かった', ['い']], ['くない', ['い']], ['くて', ['い']], ['ければ', ['い']], ['くなる', ['い']], ['さ', ['い']], ['く', ['い']],
  // danh từ + する
  ['する', ['']]
];

/** Mọi thể từ điển có thể có của một dạng chia (không gồm chính nó). */
export function deinflect(s: string): string[] {
  const seen = new Set([s]);
  let cur = [s];
  for (let depth = 0; depth < 4 && cur.length; depth++) {
    const next: string[] = [];
    for (const w of cur)
      for (const [suf, reps] of RULES) {
        if (w.length <= suf.length - (suf.startsWith('行') ? 1 : 0) || !w.endsWith(suf)) {
          if (w !== suf) continue;
        }
        for (const r of reps) {
          const x = w.slice(0, w.length - suf.length) + r;
          if (x.length < 2 && !/[㐀-鿿]/.test(x)) continue;
          if (!seen.has(x)) {
            seen.add(x);
            next.push(x);
          }
        }
      }
    cur = next;
  }
  seen.delete(s);
  return [...seen];
}
