// Khung cảnh nổi tiếng ở Nhật: tên, một câu tiếng Nhật vừa sức và tông màu đi kèm. Ảnh ở public/scenes, dựng bằng scripts/scenes.
import { daysBetween } from './dates';

export const LANDMARK_IDS = ['yasaka', 'honcho', 'shibuya', 'dotonbori', 'yokocho', 'kamakura', 'otaru', 'fuji', 'miyajima', 'fushimi', 'kinkaku', 'kaminarimon', 'tokyo', 'osaka', 'arashiyama', 'shirakawa', 'nara'] as const;
export type LandmarkId = (typeof LANDMARK_IDS)[number];

export interface Landmark {
  id: LandmarkId;
  /** Con đường, góc phố (nhóm riêng trong trang chọn cảnh). */
  street?: boolean;
  /** Tên tiếng Nhật kèm furigana. */
  ja: string;
  vi: string;
  /** Tỉnh, thành phố. */
  where: string;
  say: string;
  sayVi: string;
  /** Màu chủ đạo của app: nền sáng, nền tối. */
  accent: { light: string; dark: string };
}

export const LANDMARKS: Landmark[] = [
  { id: 'yasaka', street: true, ja: '八坂通[やさかどお]り', vi: 'Phố dốc Yasaka', where: 'Kyoto', say: '坂[さか]を上[のぼ]ると、五重塔[ごじゅうのとう]が見[み]えてきます。', sayVi: 'Đi lên dốc, tháp năm tầng dần hiện ra.', accent: { light: '#9a3f2b', dark: '#f0a58c' } },
  { id: 'honcho', street: true, ja: '富士吉田[ふじよしだ]の本町通[ほんちょうどお]り', vi: 'Phố Honchō, Phú Sĩ', where: 'Fujiyoshida, Yamanashi', say: '商店街[しょうてんがい]の向[む]こうに、大[おお]きな富士山[ふじさん]が見[み]えます。', sayVi: 'Phía cuối phố buôn bán, thấy núi Phú Sĩ thật lớn.', accent: { light: '#35618e', dark: '#9cc4ee' } },
  { id: 'shibuya', street: true, ja: '渋谷[しぶや]スクランブル交差点[こうさてん]', vi: 'Ngã tư Shibuya', where: 'Shibuya, Tokyo', say: '信号[しんごう]が青[あお]になると、大勢[おおぜい]の人[ひと]が一度[いちど]に渡[わた]り始[はじ]めます。', sayVi: 'Khi đèn chuyển xanh, rất đông người cùng lúc bắt đầu sang đường.', accent: { light: '#7a3fb0', dark: '#d0aaf7' } },
  { id: 'dotonbori', street: true, ja: '道頓堀[どうとんぼり]', vi: 'Phố kênh Dōtonbori', where: 'Osaka', say: '夜[よる]の道頓堀[どうとんぼり]は、看板[かんばん]の明[あ]かりが川[かわ]に映[うつ]ってにぎやかです。', sayVi: 'Dōtonbori về đêm thật nhộn nhịp, ánh đèn bảng hiệu soi xuống dòng kênh.', accent: { light: '#b02a5b', dark: '#f79bbb' } },
  { id: 'yokocho', street: true, ja: '新宿[しんじゅく]の横丁[よこちょう]', vi: 'Ngõ quán nhỏ Shinjuku', where: 'Shinjuku, Tokyo', say: '仕事[しごと]の帰[かえ]りに、横丁[よこちょう]で焼[や]き鳥[とり]を食[た]べました。', sayVi: 'Trên đường đi làm về, tôi ăn gà nướng xiên ở con ngõ nhỏ.', accent: { light: '#b3321f', dark: '#ff9d85' } },
  { id: 'kamakura', street: true, ja: '鎌倉[かまくら]の踏切[ふみきり]', vi: 'Đường tàu ven biển Kamakura', where: 'Kamakura, Kanagawa', say: '踏切[ふみきり]の向[む]こうに、青[あお]い海[うみ]が広[ひろ]がっています。', sayVi: 'Bên kia đường tàu, biển xanh trải rộng.', accent: { light: '#0f6f7c', dark: '#74cfdb' } },
  { id: 'otaru', street: true, ja: '小樽運河[おたるうんが]', vi: 'Kênh Otaru', where: 'Otaru, Hokkaido', say: '雪[ゆき]の夜[よる]は、運河[うんが]のガス灯[とう]が温[あたた]かく見[み]えます。', sayVi: 'Đêm tuyết, ánh đèn khí bên kênh trông thật ấm áp.', accent: { light: '#3f5f92', dark: '#a9c0f0' } },
  { id: 'fuji', ja: '富士山[ふじさん]', vi: 'Núi Phú Sĩ', where: 'Shizuoka, Yamanashi', say: '富士山[ふじさん]は日本[にほん]で一番[いちばん]高[たか]い山[やま]です。', sayVi: 'Núi Phú Sĩ là ngọn núi cao nhất Nhật Bản.', accent: { light: '#3f55a5', dark: '#a3b4f5' } },
  { id: 'miyajima', ja: '厳島神社[いつくしまじんじゃ]', vi: 'Đền Itsukushima', where: 'Miyajima, Hiroshima', say: '潮[しお]が満[み]ちると、鳥居[とりい]が海[うみ]に浮[う]かんでいるように見[み]えます。', sayVi: 'Khi thủy triều lên, cổng torii trông như đang nổi trên biển.', accent: { light: '#0b6a8f', dark: '#74c7e8' } },
  { id: 'fushimi', ja: '伏見稲荷大社[ふしみいなりたいしゃ]', vi: 'Đền Fushimi Inari', where: 'Kyoto', say: '赤[あか]い鳥居[とりい]がトンネルのように続[つづ]いています。', sayVi: 'Những cổng torii đỏ nối tiếp nhau như một đường hầm.', accent: { light: '#c2410c', dark: '#fb923c' } },
  { id: 'kinkaku', ja: '金閣寺[きんかくじ]', vi: 'Chùa Vàng', where: 'Kyoto', say: '金色[きんいろ]の建物[たてもの]が池[いけ]に映[うつ]って、とてもきれいです。', sayVi: 'Tòa nhà màu vàng soi bóng xuống hồ, rất đẹp.', accent: { light: '#856000', dark: '#ecc04f' } },
  { id: 'kaminarimon', ja: '雷門[かみなりもん]', vi: 'Cổng Kaminarimon', where: 'Asakusa, Tokyo', say: '大[おお]きな赤[あか]いちょうちんは、浅草[あさくさ]のシンボルです。', sayVi: 'Chiếc đèn lồng đỏ lớn là biểu tượng của Asakusa.', accent: { light: '#a8325a', dark: '#f597b4' } },
  { id: 'tokyo', ja: '東京[とうきょう]タワー', vi: 'Tháp Tokyo', where: 'Minato, Tokyo', say: '東京[とうきょう]タワーの高[たか]さは333メートルです。', sayVi: 'Tháp Tokyo cao 333 mét.', accent: { light: '#5b4bb0', dark: '#bcaef8' } },
  { id: 'osaka', ja: '大阪城[おおさかじょう]', vi: 'Lâu đài Osaka', where: 'Osaka', say: '春[はる]になると、大阪城[おおさかじょう]は花見[はなみ]の人[ひと]でにぎわいます。', sayVi: 'Vào mùa xuân, lâu đài Osaka đông vui người đến ngắm hoa.', accent: { light: '#1d6c6a', dark: '#74cfc6' } },
  { id: 'arashiyama', ja: '嵐山[あらしやま]の竹林[ちくりん]', vi: 'Rừng tre Arashiyama', where: 'Kyoto', say: '風[かぜ]が吹[ふ]くと、竹[たけ]の葉[は]の音[おと]が聞[き]こえます。', sayVi: 'Khi gió thổi, nghe được tiếng lá tre xào xạc.', accent: { light: '#55702a', dark: '#b3d07c' } },
  { id: 'shirakawa', ja: '白川郷[しらかわごう]', vi: 'Làng cổ Shirakawa-go', where: 'Gifu', say: '雪[ゆき]が積[つ]もりにくいように、屋根[やね]が急[きゅう]になっています。', sayVi: 'Mái nhà được làm dốc để tuyết khó đọng lại.', accent: { light: '#4a647d', dark: '#a9c3db' } },
  { id: 'nara', ja: '奈良公園[ならこうえん]', vi: 'Công viên Nara', where: 'Nara', say: '奈良公園[ならこうえん]では、たくさんの鹿[しか]が自由[じゆう]に歩[ある]いています。', sayVi: 'Ở công viên Nara, rất nhiều chú nai đi lại tự do.', accent: { light: '#8a5a2b', dark: '#e2b182' } }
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
