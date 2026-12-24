// Khung cảnh nổi tiếng ở Nhật: tên, một câu tiếng Nhật vừa sức và tông màu đi kèm. Hình vẽ ở ../landmarks.tsx.
import { daysBetween } from './dates';

export const LANDMARK_IDS = ['fuji', 'miyajima', 'fushimi', 'kinkaku', 'kaminarimon', 'tokyo', 'osaka', 'arashiyama', 'shirakawa', 'nara'] as const;
export type LandmarkId = (typeof LANDMARK_IDS)[number];

export interface Landmark {
  id: LandmarkId;
  /** Tên tiếng Nhật kèm furigana. */
  ja: string;
  vi: string;
  /** Tỉnh, thành phố. */
  where: string;
  say: string;
  sayVi: string;
  /** Bầu trời ban ngày: trên, dưới. */
  sky: [string, string];
  /** Màu chủ đạo của app: nền sáng, nền tối. */
  accent: { light: string; dark: string };
}

export const LANDMARKS: Landmark[] = [
  { id: 'fuji', ja: '富士山[ふじさん]', vi: 'Núi Phú Sĩ', where: 'Shizuoka, Yamanashi', say: '富士山[ふじさん]は日本[にほん]で一番[いちばん]高[たか]い山[やま]です。', sayVi: 'Núi Phú Sĩ là ngọn núi cao nhất Nhật Bản.', sky: ['#a9d7f5', '#fde7d3'], accent: { light: '#3f55a5', dark: '#a3b4f5' } },
  { id: 'miyajima', ja: '厳島神社[いつくしまじんじゃ]', vi: 'Đền Itsukushima', where: 'Miyajima, Hiroshima', say: '潮[しお]が満[み]ちると、鳥居[とりい]が海[うみ]に浮[う]かんでいるように見[み]えます。', sayVi: 'Khi thủy triều lên, cổng torii trông như đang nổi trên biển.', sky: ['#9fd3ee', '#fdeedd'], accent: { light: '#0b6a8f', dark: '#74c7e8' } },
  { id: 'fushimi', ja: '伏見稲荷大社[ふしみいなりたいしゃ]', vi: 'Đền Fushimi Inari', where: 'Kyoto', say: '赤[あか]い鳥居[とりい]がトンネルのように続[つづ]いています。', sayVi: 'Những cổng torii đỏ nối tiếp nhau như một đường hầm.', sky: ['#cfe8d2', '#f4f3dc'], accent: { light: '#c2410c', dark: '#fb923c' } },
  { id: 'kinkaku', ja: '金閣寺[きんかくじ]', vi: 'Chùa Vàng', where: 'Kyoto', say: '金色[きんいろ]の建物[たてもの]が池[いけ]に映[うつ]って、とてもきれいです。', sayVi: 'Tòa nhà màu vàng soi bóng xuống hồ, rất đẹp.', sky: ['#b5def2', '#fdf3d6'], accent: { light: '#856000', dark: '#ecc04f' } },
  { id: 'kaminarimon', ja: '雷門[かみなりもん]', vi: 'Cổng Kaminarimon', where: 'Asakusa, Tokyo', say: '大[おお]きな赤[あか]いちょうちんは、浅草[あさくさ]のシンボルです。', sayVi: 'Chiếc đèn lồng đỏ lớn là biểu tượng của Asakusa.', sky: ['#b7dcf3', '#fdeadb'], accent: { light: '#a8325a', dark: '#f597b4' } },
  { id: 'tokyo', ja: '東京[とうきょう]タワー', vi: 'Tháp Tokyo', where: 'Minato, Tokyo', say: '東京[とうきょう]タワーの高[たか]さは333メートルです。', sayVi: 'Tháp Tokyo cao 333 mét.', sky: ['#a9a4de', '#ffd3b5'], accent: { light: '#5b4bb0', dark: '#bcaef8' } },
  { id: 'osaka', ja: '大阪城[おおさかじょう]', vi: 'Lâu đài Osaka', where: 'Osaka', say: '春[はる]になると、大阪城[おおさかじょう]は花見[はなみ]の人[ひと]でにぎわいます。', sayVi: 'Vào mùa xuân, lâu đài Osaka đông vui người đến ngắm hoa.', sky: ['#a8d8f0', '#fde6ea'], accent: { light: '#1d6c6a', dark: '#74cfc6' } },
  { id: 'arashiyama', ja: '嵐山[あらしやま]の竹林[ちくりん]', vi: 'Rừng tre Arashiyama', where: 'Kyoto', say: '風[かぜ]が吹[ふ]くと、竹[たけ]の葉[は]の音[おと]が聞[き]こえます。', sayVi: 'Khi gió thổi, nghe được tiếng lá tre xào xạc.', sky: ['#d3ebc0', '#f6f8dc'], accent: { light: '#55702a', dark: '#b3d07c' } },
  { id: 'shirakawa', ja: '白川郷[しらかわごう]', vi: 'Làng cổ Shirakawa-go', where: 'Gifu', say: '雪[ゆき]が積[つ]もりにくいように、屋根[やね]が急[きゅう]になっています。', sayVi: 'Mái nhà được làm dốc để tuyết khó đọng lại.', sky: ['#c3d7e8', '#eef2f6'], accent: { light: '#4a647d', dark: '#a9c3db' } },
  { id: 'nara', ja: '奈良公園[ならこうえん]', vi: 'Công viên Nara', where: 'Nara', say: '奈良公園[ならこうえん]では、たくさんの鹿[しか]が自由[じゆう]に歩[ある]いています。', sayVi: 'Ở công viên Nara, rất nhiều chú nai đi lại tự do.', sky: ['#b4dcf0', '#fdeccb'], accent: { light: '#8a5a2b', dark: '#e2b182' } }
];

const BY_ID = new Map(LANDMARKS.map((l) => [l.id as string, l]));

/** 'daily': mỗi ngày một nơi, đi hết vòng rồi quay lại. */
export function landmarkOf(choice: string, today: string): Landmark {
  const n = LANDMARKS.length;
  return BY_ID.get(choice) ?? LANDMARKS[((daysBetween('2026-01-01', today) % n) + n) % n];
}

/** Trộn hai màu #rrggbb, t = phần của màu thứ nhất. */
export function mix(a: string, b: string, t: number) {
  const n = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16);
  return '#' + [1, 3, 5].map((i) => Math.round(n(a, i) * t + n(b, i) * (1 - t)).toString(16).padStart(2, '0')).join('');
}

/** Màu nhấn và nền nhạt của nó theo giao diện sáng/tối. */
export function accentVars(l: Landmark, dark: boolean) {
  return dark ? { '--accent': l.accent.dark, '--accent-soft': mix(l.accent.dark, '#1b1e25', 0.18) } : { '--accent': l.accent.light, '--accent-soft': mix(l.accent.light, '#ffffff', 0.1) };
}
