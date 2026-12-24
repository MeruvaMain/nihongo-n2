// Luyện chia động từ và kính ngữ: câu hỏi sinh từ bảng động từ soạn tay, không cần dữ liệu tải thêm.
import { shuffle, shuffleOptions, type Mcq } from './quiz';
import { withRuby } from './ruby';

type Cls = 1 | 2 | 's' | 'k'; // nhóm 1, nhóm 2, する, 来る
export interface Verb { word: string; reading: string; cls: Cls; vi: string; /** Ngoại động từ: mới hỏi thể bị động. */ t?: boolean }

const rows = (cls: Cls, s: string): Verb[] =>
  s.trim().split('\n').map((l) => {
    const [word, reading, vi, t] = l.trim().split('|');
    return { word, reading, cls, vi, t: !!t };
  });

/** Chỉ gồm việc con người chủ động làm, để thể khả năng, ý chí, sai khiến đều tự nhiên. */
export const VERBS: Verb[] = [
  ...rows(1, `書く|かく|viết|t
聞く|きく|nghe, hỏi|t
歩く|あるく|đi bộ
働く|はたらく|làm việc
行く|いく|đi
泳ぐ|およぐ|bơi
急ぐ|いそぐ|vội, làm gấp
話す|はなす|nói chuyện|t
出す|だす|đưa ra, nộp|t
探す|さがす|tìm|t
返す|かえす|trả lại|t
待つ|まつ|chờ|t
持つ|もつ|cầm, mang|t
立つ|たつ|đứng dậy
遊ぶ|あそぶ|chơi
呼ぶ|よぶ|gọi|t
運ぶ|はこぶ|vận chuyển, bê|t
選ぶ|えらぶ|chọn|t
飲む|のむ|uống|t
読む|よむ|đọc|t
休む|やすむ|nghỉ
頼む|たのむ|nhờ|t
帰る|かえる|về nhà
走る|はしる|chạy
切る|きる|cắt|t
入る|はいる|vào
作る|つくる|làm, nấu|t
送る|おくる|gửi|t
座る|すわる|ngồi
乗る|のる|lên xe
売る|うる|bán|t
取る|とる|lấy|t
払う|はらう|trả tiền|t
買う|かう|mua|t
使う|つかう|dùng|t
手伝う|てつだう|giúp một tay
歌う|うたう|hát|t`),
  ...rows(2, `食べる|たべる|ăn|t
見る|みる|xem|t
起きる|おきる|thức dậy
寝る|ねる|ngủ
教える|おしえる|dạy, chỉ|t
覚える|おぼえる|ghi nhớ|t
考える|かんがえる|suy nghĩ|t
調べる|しらべる|tra, tìm hiểu|t
決める|きめる|quyết định|t
開ける|あける|mở|t
閉める|しめる|đóng|t
借りる|かりる|mượn|t
着る|きる|mặc|t
続ける|つづける|tiếp tục|t
伝える|つたえる|truyền đạt|t
答える|こたえる|trả lời`),
  ...rows('s', `説明する|せつめいする|giải thích|t
確認する|かくにんする|xác nhận|t
招待する|しょうたいする|mời|t
準備する|じゅんびする|chuẩn bị|t
勉強する|べんきょうする|học
運転する|うんてんする|lái xe`),
  ...rows('k', '来る|くる|đến')
];

export type Form = 'te' | 'nai' | 'potential' | 'passive' | 'causative' | 'causative-passive' | 'volitional' | 'ba' | 'imperative';
export const FORMS: Record<Form, { ja: string; vi: string; gloss: (v: string) => string }> = {
  te: { ja: 'て形', vi: 'Thể て', gloss: (v) => `${v} rồi…, hãy ${v}` },
  nai: { ja: 'ない形', vi: 'Thể phủ định', gloss: (v) => `không ${v}` },
  potential: { ja: '可能形', vi: 'Thể khả năng', gloss: (v) => `có thể ${v}` },
  passive: { ja: '受身形', vi: 'Thể bị động', gloss: (v) => `bị / được ${v}` },
  causative: { ja: '使役形', vi: 'Thể sai khiến', gloss: (v) => `bắt / cho ai đó ${v}` },
  'causative-passive': { ja: '使役受身形', vi: 'Thể bị sai khiến', gloss: (v) => `bị bắt phải ${v}` },
  volitional: { ja: '意向形', vi: 'Thể ý chí', gloss: (v) => `định ${v}, ${v} thôi` },
  ba: { ja: '条件形（ば）', vi: 'Thể điều kiện ば', gloss: (v) => `nếu ${v}` },
  imperative: { ja: '命令形', vi: 'Thể mệnh lệnh', gloss: (v) => `${v} đi! (ra lệnh)` }
};
const FORM_KEYS = Object.keys(FORMS) as Form[];

const U = 'うくぐすつぬぶむる';
const A = 'わかがさたなばまら';
const I = 'いきぎしちにびみり';
const E = 'えけげせてねべめれ';
const O = 'おこごそとのぼもろ';
const TE = ['って', 'いて', 'いで', 'して', 'って', 'んで', 'んで', 'んで', 'って'];

const group2 = (s: string): Record<Form, string> => ({
  te: s + 'て', nai: s + 'ない', potential: s + 'られる', passive: s + 'られる', causative: s + 'させる',
  'causative-passive': s + 'させられる', volitional: s + 'よう', ba: s + 'れば', imperative: s + 'ろ'
});
function group1(w: string): Record<Form, string> {
  const s = w.slice(0, -1);
  const i = U.indexOf(w.at(-1)!);
  return {
    te: s + (w === '行く' ? 'って' : TE[i]),
    nai: s + A[i] + 'ない', potential: s + E[i] + 'る', passive: s + A[i] + 'れる', causative: s + A[i] + 'せる',
    // す: 話させられる; các hàng khác dùng dạng rút gọn hay gặp: 書かされる
    'causative-passive': s + A[i] + (w.endsWith('す') ? 'せられる' : 'される'),
    volitional: s + O[i] + 'う', ba: s + E[i] + 'ば', imperative: s + E[i]
  };
}
const suru = (s: string): Record<Form, string> => ({
  te: s + 'して', nai: s + 'しない', potential: s + 'できる', passive: s + 'される', causative: s + 'させる',
  'causative-passive': s + 'させられる', volitional: s + 'しよう', ba: s + 'すれば', imperative: s + 'しろ'
});
const KURU: Record<Form, string> = {
  te: 'きて', nai: 'こない', potential: 'こられる', passive: 'こられる', causative: 'こさせる',
  'causative-passive': 'こさせられる', volitional: 'こよう', ba: 'くれば', imperative: 'こい'
};

/** Dạng chia đúng. 来る trả về kana vì cái khó là cách đọc (き／く／こ). */
export function conjugate(v: Pick<Verb, 'word' | 'cls'>, form: Form): string {
  if (v.cls === 'k') return KURU[form];
  if (v.cls === 's') return suru(v.word.slice(0, -2))[form];
  return (v.cls === 1 ? group1(v.word) : group2(v.word.slice(0, -1)))[form];
}

/** Dạng dễ nhầm, xếp từ dễ nhầm nhất. Không bao giờ gồm dạng cũng được coi là đúng (食べれる, 書かせられる). */
export function wrongForms(v: Verb, form: Form): string[] {
  const right = conjugate(v, form);
  if (v.cls === 'k') return [...'きくけこ'].map((c) => c + right.slice(1)).filter((x) => x !== right);
  const w = v.word;
  const s = v.cls === 's' ? w.slice(0, -2) : w.slice(0, -1);
  const other = (...fs: Form[]) => fs.map((f) => conjugate(v, f));
  const out: string[] = [];
  // chia nhầm nhóm: 帰る → 帰ない, 食べる → 食べらない
  if (v.cls === 1 && w.endsWith('る')) out.push(group2(s)[form]);
  if (v.cls === 2) out.push(group1(w)[form]);
  if (form === 'te') out.push(...(v.cls === 's' ? [s + 'すて', s + 'しって', s + 'すって'] : v.cls === 2 ? [s + 'んで', s + 'いて', s + 'して'] : ['って', 'んで', 'いて', 'いで', 'して'].map((x) => s + x)));
  if (form === 'nai') {
    if (v.cls === 's') out.push(s + 'すない', s + 'せない', s + 'するない');
    else if (v.cls === 2) out.push(s + 'りない', s + 'るない');
    else {
      const i = U.indexOf(w.at(-1)!);
      if (i === 0) out.push(s + 'あない');
      out.push(s + I[i] + 'ない', w + 'ない', s + E[i] + 'ない');
    }
  }
  if (v.cls === 1 && w.endsWith('す') && form === 'causative-passive') out.push(s + 'さされる');
  const near: Record<Form, Form[]> = {
    te: [], nai: [],
    potential: ['passive', 'causative', 'ba', 'causative-passive'],
    passive: ['causative', 'potential', 'causative-passive', 'ba'],
    causative: ['passive', 'causative-passive', 'potential'],
    'causative-passive': ['causative', 'passive', 'potential'],
    volitional: ['imperative', 'ba', 'potential', 'causative'],
    ba: ['volitional', 'imperative', 'potential', 'te'],
    imperative: ['volitional', 'ba', 'te', 'potential']
  };
  out.push(...other(...near[form]));
  // cũng đúng (văn nói hoặc dạng đầy đủ) nên không được đưa ra làm phương án sai
  const alsoRight = new Set([right]);
  if (v.cls === 2) alsoRight.add(s + 'れる');
  if (v.cls === 1 && form === 'causative-passive') alsoRight.add(group1(w).causative.slice(0, -1) + 'られる');
  return [...new Set(out)].filter((x) => !alsoRight.has(x));
}

const RULES: Record<Form, [g1: string, g2: string, s: string]> = {
  te: ['う・つ・る → って, む・ぶ・ぬ → んで, く → いて, ぐ → いで, す → して (riêng 行く → 行って)', 'bỏ る thêm て', 'する → して'],
  nai: ['đuôi đổi sang hàng あ + ない (う → わない)', 'bỏ る thêm ない', 'する → しない'],
  potential: ['đuôi đổi sang hàng え + る', 'bỏ る thêm られる', 'する → できる'],
  passive: ['đuôi đổi sang hàng あ + れる', 'bỏ る thêm られる', 'する → される'],
  causative: ['đuôi đổi sang hàng あ + せる', 'bỏ る thêm させる', 'する → させる'],
  'causative-passive': ['đuôi đổi sang hàng あ + される; riêng đuôi す là させられる', 'bỏ る thêm させられる', 'する → させられる'],
  volitional: ['đuôi đổi sang hàng お + う', 'bỏ る thêm よう', 'する → しよう'],
  ba: ['đuôi đổi sang hàng え + ば', 'bỏ る thêm れば', 'する → すれば'],
  imperative: ['đuôi đổi sang hàng え', 'bỏ る thêm ろ', 'する → しろ']
};
const LOOKS2 = new Set(['帰る', '走る', '切る', '入る']);

export const conjId = (word: string, form: Form) => `conj:${word}:${form}`;

export function conjQ(v: Verb, form: Form, rnd = Math.random): Mcq {
  const f = FORMS[form];
  const right = conjugate(v, form);
  const cls = v.cls === 1 ? 0 : v.cls === 2 ? 1 : 2;
  const rule =
    v.cls === 'k'
      ? '来る là động từ bất quy tắc, phải nhớ cách đọc: きて・こない・こられる・こさせる・こよう・くれば・こい.'
      : `Nhóm ${cls + 1}: ${RULES[form][cls]}.${LOOKS2.has(v.word) ? ` ${v.word} trông giống nhóm 2 nhưng thuộc nhóm 1.` : ''}`;
  const id = conjId(v.word, form);
  return shuffleOptions(
    {
      id, refId: id, skill: 'grammar', format: `conj-${form}`, stem: withRuby(v.word, v.reading),
      prompt: `${f.vi} (${f.ja}): ${f.gloss(v.vi)}`,
      options: [right, ...wrongForms(v, form).slice(0, 3)], answer: 0,
      explanationVi: `${v.word} → ${right}. ${rule}`
    },
    rnd
  );
}

// ----- Kính ngữ -----

export type Honor = 'son' | 'ken';
interface Keigo { word: string; reading: string; vi: string; son?: string[]; ken?: string[] }
/** Mỗi ô liệt kê mọi cách nói được chấp nhận; cách đầu tiên là đáp án. */
export const KEIGO: Keigo[] = [
  { word: '行く', reading: 'いく', vi: 'đi', son: ['いらっしゃる', 'お越しになる', 'おいでになる', '行かれる'], ken: ['参る', '伺う'] },
  { word: '来る', reading: 'くる', vi: 'đến', son: ['お見えになる', 'いらっしゃる', 'お越しになる', 'おいでになる', '来られる'], ken: ['参る', '伺う'] },
  { word: 'いる', reading: 'いる', vi: 'ở, có mặt', son: ['いらっしゃる', 'おいでになる'], ken: ['おる'] },
  { word: '言う', reading: 'いう', vi: 'nói', son: ['おっしゃる', '言われる'], ken: ['申す', '申し上げる'] },
  { word: 'する', reading: 'する', vi: 'làm', son: ['なさる', 'される'], ken: ['致す'] },
  { word: '食べる', reading: 'たべる', vi: 'ăn', son: ['召し上がる', 'お召し上がりになる', '食べられる'], ken: ['頂く', '頂戴する'] },
  { word: '見る', reading: 'みる', vi: 'xem', son: ['ご覧になる', '見られる'], ken: ['拝見する'] },
  { word: '読む', reading: 'よむ', vi: 'đọc', son: ['お読みになる', '読まれる'], ken: ['拝読する', 'お読みする'] },
  { word: '会う', reading: 'あう', vi: 'gặp', son: ['お会いになる', '会われる'], ken: ['お目にかかる', 'お会いする'] },
  { word: '聞く', reading: 'きく', vi: 'hỏi, nghe', son: ['お聞きになる', '聞かれる'], ken: ['伺う', 'お聞きする', '拝聴する'] },
  { word: '知っている', reading: 'しっている', vi: 'biết', son: ['ご存じだ'], ken: ['存じている', '存じておる', '存じ上げている'] },
  { word: 'もらう', reading: 'もらう', vi: 'nhận', ken: ['頂く', '頂戴する'] },
  { word: 'あげる', reading: 'あげる', vi: 'biếu, tặng', ken: ['差し上げる'] },
  { word: 'くれる', reading: 'くれる', vi: 'cho (mình)', son: ['下さる'] },
  { word: '見せる', reading: 'みせる', vi: 'cho xem', ken: ['お目にかける', 'ご覧に入れる', 'お見せする'] },
  { word: '寝る', reading: 'ねる', vi: 'ngủ', son: ['お休みになる'] },
  { word: '着る', reading: 'きる', vi: 'mặc', son: ['お召しになる'] },
  { word: '待つ', reading: 'まつ', vi: 'chờ', son: ['お待ちになる', '待たれる'], ken: ['お待ちする'] },
  { word: '書く', reading: 'かく', vi: 'viết', son: ['お書きになる', '書かれる'], ken: ['お書きする'] },
  { word: '送る', reading: 'おくる', vi: 'gửi', son: ['お送りになる', '送られる'], ken: ['お送りする'] },
  { word: '説明する', reading: 'せつめいする', vi: 'giải thích', son: ['ご説明になる', '説明なさる', '説明される'], ken: ['ご説明する', 'ご説明致す'] },
  { word: '案内する', reading: 'あんないする', vi: 'hướng dẫn, dẫn đường', son: ['ご案内になる', '案内なさる', '案内される'], ken: ['ご案内する', 'ご案内致す'] }
];
export const HONOR: Record<Honor, { ja: string; vi: string; when: string }> = {
  son: { ja: '尊敬語', vi: 'Tôn kính', when: 'nói về việc khách hoặc cấp trên làm' },
  ken: { ja: '謙譲語', vi: 'Khiêm nhường', when: 'nói về việc mình làm với khách hoặc cấp trên' }
};

export function keigoQ(k: Keigo, h: Honor, rnd = Math.random): Mcq {
  const ok = new Set(k[h]);
  const other = h === 'son' ? k.ken : k.son;
  // cùng động từ nhưng sai chiều là bẫy hay gặp nhất, còn lại lấy từ động từ khác
  const wrong = [...(other ?? []).slice(0, 1), ...shuffle(KEIGO.filter((x) => x !== k).flatMap((x) => [x.son?.[0], x.ken?.[0]]).filter((x): x is string => !!x), rnd)];
  const picked = [...new Set(wrong)].filter((x) => !ok.has(x)).slice(0, 3);
  const id = `keigo:${k.word}:${h}`;
  const both = (['son', 'ken'] as Honor[]).filter((x) => k[x]).map((x) => `${HONOR[x].vi.toLowerCase()}: ${k[x]![0]}`).join('; ');
  return shuffleOptions(
    {
      id, refId: id, skill: 'grammar', format: `keigo-${h}`, stem: withRuby(k.word, k.reading),
      prompt: `${HONOR[h].vi} (${HONOR[h].ja}), ${HONOR[h].when}: ${k.vi}`,
      options: [k[h]![0], ...picked], answer: 0, explanationVi: `${k.word} (${k.vi}) – ${both}.`
    },
    rnd
  );
}

// ----- Bộ câu hỏi -----

export type VerbSet = Form | Honor | 'forms' | 'keigo';
/** Tên dạng dùng cho thống kê điểm yếu. */
export const verbFormatLabel = (f: string) =>
  f.startsWith('conj-') ? FORMS[f.slice(5) as Form]?.vi : f.startsWith('keigo-') ? `Kính ngữ: ${HONOR[f.slice(6) as Honor]?.vi.toLowerCase()}` : undefined;

export function verbQuiz(set: VerbSet, n = 10, rnd = Math.random): Mcq[] {
  const forms = set === 'forms' ? FORM_KEYS : FORM_KEYS.filter((f) => f === set);
  const honors = (['son', 'ken'] as Honor[]).filter((h) => set === 'keigo' || set === h);
  const make: { word: string; q: () => Mcq }[] = [
    ...forms.flatMap((f) => VERBS.filter((v) => f !== 'passive' || v.t).map((v) => ({ word: v.word, q: () => conjQ(v, f, rnd) }))),
    ...honors.flatMap((h) => KEIGO.filter((k) => k[h]).map((k) => ({ word: k.word, q: () => keigoQ(k, h, rnd) })))
  ];
  const seen = new Set<string>();
  return shuffle(make, rnd).filter((m) => !seen.has(m.word) && seen.add(m.word)).slice(0, n).map((m) => m.q());
}

/** Sinh lại câu từ sổ lỗi. */
export function verbQFromId(id: string): Mcq | null {
  const [kind, word, x] = id.split(':');
  if (kind === 'conj') {
    const v = VERBS.find((y) => y.word === word);
    return v && x in FORMS ? conjQ(v, x as Form) : null;
  }
  const k = kind === 'keigo' ? KEIGO.find((y) => y.word === word) : undefined;
  return k?.[x as Honor] ? keigoQ(k, x as Honor) : null;
}
