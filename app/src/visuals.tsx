// Hình minh họa và hoạt ảnh dùng chung: hình từ vựng, nét chữ Kanji, cảnh trang Hôm nay, Daruma, nhân vật bài nghe.
// Tất cả là SVG tự vẽ hoặc emoji của máy, không tải thêm (trừ nét chữ KanjiVG đã có sẵn trong app).
import { useEffect, useMemo, useState } from 'react';
import { useApp } from './lib/app-context';
import { pictureOf } from './lib/pictures';
import { onSpeaking, parseLine } from './lib/tts';
import type { Kanji } from './lib/types';

// ----- Từ vựng -----

export function Picture({ word, size = 'big' }: { word: string; size?: 'big' | 'small' }) {
  const { settings } = useApp();
  const pic = settings.pictures ? pictureOf(word) : undefined;
  if (!pic) return null;
  return (
    <span className={`pic ${size} ${pic.parts.length > 1 ? 'multi' : ''} ${pic.motion ? `m-${pic.motion}` : ''}`} aria-hidden="true">
      {pic.parts.map((p, i) => (
        <span key={i} className="pic-e">
          {p}
        </span>
      ))}
    </span>
  );
}

// ----- Kanji -----

const strokeCache = new Map<string, string[]>();
async function loadStrokes(url: string): Promise<string[]> {
  const hit = strokeCache.get(url);
  if (hit) return hit;
  const res = await fetch(`./${url}`);
  if (!res.ok) throw new Error(String(res.status));
  const d = [...(await res.text()).matchAll(/<path\b[^>]*?\sd="([^"]+)"/g)].map((m) => m[1]);
  if (!d.length) throw new Error('không có nét');
  strokeCache.set(url, d);
  return d;
}

/** Chữ Kanji tự viết từng nét; chạm để viết lại. Không tải được hình nét thì hiện chữ thường. */
export function StrokeWriter({ k, size = 150 }: { k: Kanji; size?: number }) {
  const { settings } = useApp();
  const [paths, setPaths] = useState<string[] | null>(() => strokeCache.get(k.strokeSvg) ?? null);
  const [failed, setFailed] = useState(false);
  const [run, setRun] = useState(0);
  useEffect(() => {
    let live = true;
    setFailed(false);
    loadStrokes(k.strokeSvg).then(
      (d) => live && setPaths(d),
      () => live && setFailed(true)
    );
    return () => void (live = false);
  }, [k.strokeSvg]);
  if (!settings.pictures || failed)
    return (
      <div className="ja kanji-plain" style={{ fontSize: size * 0.72, height: size }}>
        {k.char}
      </div>
    );
  return (
    <button type="button" className="writer" style={{ width: size, height: size }} aria-label={`Chữ ${k.char}, ${k.strokes} nét. Chạm để xem viết lại`} onClick={(e) => (e.stopPropagation(), setRun((r) => r + 1))}>
      <svg key={run} viewBox="0 0 109 109" aria-hidden="true">
        <path d="M54.5 4V105M4 54.5H105" className="writer-grid" />
        {paths?.map((d, i) => <path key={`g${i}`} d={d} className="writer-ghost" />)}
        {paths?.map((d, i) => <path key={i} d={d} pathLength={1} className="writer-ink" style={{ animationDelay: `${0.25 + i * 0.42}s` }} />)}
      </svg>
    </button>
  );
}

// ----- Daruma & cánh hoa -----

/** Búp bê Daruma: vẽ một mắt khi bắt đầu, vẽ nốt mắt kia khi xong việc. */
export function Daruma({ done, size = 96 }: { done: boolean; size?: number }) {
  return (
    <svg className={`daruma ${done ? 'done' : ''}`} width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={done ? 'Daruma đã đủ hai mắt' : 'Daruma mới có một mắt'}>
      <DarumaShape done={done} />
    </svg>
  );
}
function DarumaShape({ done }: { done: boolean }) {
  return (
    <g className="daruma-body">
      <path d="M50 6C78 6 94 30 94 56C94 82 76 95 50 95S6 82 6 56C6 30 22 6 50 6Z" fill="#d63a2f" />
      <path d="M14 70C20 88 34 95 50 95S80 88 86 70C76 80 62 84 50 84S24 80 14 70Z" fill="#b22a22" />
      <path d="M50 22C70 22 80 32 80 45S68 66 50 66S20 58 20 45S30 22 50 22Z" fill="#fff3e2" />
      <path d="M24 34C30 26 40 27 45 34M76 34C70 26 60 27 55 34" stroke="#2a211c" strokeWidth="5" strokeLinecap="round" fill="none" />
      <circle cx="37" cy="45" r="8" fill="#fff" stroke="#2a211c" strokeWidth="1.6" />
      <circle cx="63" cy="45" r="8" fill="#fff" stroke="#2a211c" strokeWidth="1.6" />
      <circle cx="37" cy="45" r="4.6" fill="#2a211c" />
      {done && <circle cx="63" cy="45" r="4.6" fill="#2a211c" className="daruma-eye" />}
      <path d={done ? 'M42 57Q50 64 58 57' : 'M44 59H56'} stroke="#2a211c" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      <path d="M36 76Q50 70 64 76M40 84Q50 79 60 84" stroke="#f4c04e" strokeWidth="3.2" strokeLinecap="round" fill="none" />
    </g>
  );
}

/** Cánh hoa rơi một lượt khi xong việc. */
export function Petals({ n = 14 }: { n?: number }) {
  return (
    <div className="petals" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{ left: `${(i * 37 + 6) % 100}%`, animationDelay: `${(i % 7) * 0.22}s`, animationDuration: `${2.6 + (i % 4) * 0.5}s` }} />
      ))}
    </div>
  );
}

// ----- Cảnh trang Hôm nay -----

/** Vị trí cụm hoa trên tán cây, xếp từ trong ra ngoài để cây nở dần. */
const BLOOMS: [number, number][] = [
  [306, 62], [322, 50], [292, 50], [336, 64], [310, 40], [280, 64], [326, 74], [296, 74], [346, 50], [300, 28],
  [324, 30], [272, 48], [284, 34], [340, 36], [352, 70], [266, 66], [312, 82], [336, 84], [288, 86], [354, 38]
];

/** Mặt trời lên theo phần đã học hôm nay; cây nở thêm theo tổng số ngày đã học (nghỉ không bị rụng). */
export function DayScene({ progress, days, done }: { progress: number; days: number; done: boolean }) {
  const { settings } = useApp();
  const [tip, setTip] = useState(false);
  if (!settings.pictures) return null;
  const p = Math.min(1, Math.max(0, progress));
  const blooms = Math.min(BLOOMS.length, days + 1); // ngày đầu đã có sẵn một cụm
  return (
    <button type="button" className={`scene ${done ? 'done' : ''}`} onClick={() => setTip((t) => !t)} aria-label={`Cảnh hôm nay: đã học ${Math.round(p * 100)}%, cây có ${blooms} cụm hoa`}>
      <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="sky-a" />
            <stop offset="1" className="sky-b" />
          </linearGradient>
          <linearGradient id="fuji" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="fuji-a" />
            <stop offset="1" className="fuji-b" />
          </linearGradient>
        </defs>
        <rect width="360" height="150" fill="url(#sky)" />
        <g className="stars">
          {[[40, 22], [92, 40], [132, 14], [214, 24], [252, 12], [20, 54]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.3" />)}
        </g>
        <g className="sun" style={{ transform: `translateY(${-78 * p}px)` }}>
          <circle cx="96" cy="112" r="30" className="sun-glow" />
          <circle cx="96" cy="112" r="18" className="sun-core" />
        </g>
        <g className="cloud c1"><path d="M30 44a9 9 0 0 1 16-6a12 12 0 0 1 22 3a8 8 0 0 1 2 16H32a7 7 0 0 1-2-13z" /></g>
        <g className="cloud c2"><path d="M214 34a7 7 0 0 1 13-4a10 10 0 0 1 18 2a6 6 0 0 1 1 13h-31a6 6 0 0 1-1-11z" /></g>
        <path d="M60 130L150 48Q158 42 166 46Q174 42 182 48L276 130Z" fill="url(#fuji)" />
        <path d="M150 48Q158 42 166 46Q174 42 182 48L200 64L188 62L180 72L170 62L160 74L150 62L134 63Z" className="snow" />
        <path d="M0 122Q90 104 190 120T360 114V150H0Z" className="hill-a" />
        <path d="M0 136Q120 122 220 134T360 128V150H0Z" className="hill-b" />
        <g className="tree">
          <path d="M308 134C310 110 304 100 308 84M308 100C300 88 290 84 282 68M308 92C318 80 330 76 336 60M308 84C308 66 306 56 312 40" />
          {BLOOMS.slice(0, blooms).map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <g className="bloom" style={{ animationDelay: `${i * 0.04}s` }}>
                <circle r="8.5" /><circle cx="6" cy="4" r="6" /><circle cx="-6" cy="3" r="6" /><circle r="2" className="heart" />
              </g>
            </g>
          ))}
        </g>
        <g transform="translate(20 98) scale(.36)"><DarumaShape done={done} /></g>
      </svg>
      {done && <Petals n={10} />}
      {tip && (
        <span className="scene-tip">
          Mặt trời lên theo phần đã học hôm nay. Cây nở thêm một cụm hoa sau mỗi ngày học, nghỉ cũng không rụng. Xong bài thì Daruma có đủ hai mắt.
        </span>
      )}
    </button>
  );
}

// ----- Bài nghe -----

/** Nhân vật trong hội thoại: người đang nói thì cử động. Câu không ghi người nói thì chỉ hiện sóng âm. */
export function Speakers({ text }: { text: string }) {
  const { settings } = useApp();
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => onSpeaking(setNow), []);
  const people = useMemo(() => {
    const m = new Map<string, boolean>();
    for (const raw of text.split(/\n+/)) {
      const { who, male } = parseLine(raw.trim());
      if (who && !m.has(who)) m.set(who, male);
    }
    return [...m].slice(0, 4);
  }, [text]);
  if (!settings.pictures) return null;
  return (
    <div className="speakers" aria-hidden="true">
      {people.map(([who, male]) => (
        <div key={who} className={`speaker ${now === who ? 'on' : ''}`}>
          <Face male={male} />
          <small className="ja">{who}</small>
        </div>
      ))}
      <div className={`wave ${now !== null ? 'on' : ''}`}>
        {[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ animationDelay: `${i * 0.12}s` }} />)}
      </div>
    </div>
  );
}

function Face({ male }: { male: boolean }) {
  return (
    <svg viewBox="0 0 80 80" width="64" height="64">
      <circle cx="40" cy="40" r="39" className={male ? 'face-bg m' : 'face-bg f'} />
      {!male && <path d="M18 62C12 26 24 12 40 12S68 26 62 62Z" fill="#4a332a" />}
      <path d="M14 80C16 62 28 58 40 58S64 62 66 80Z" fill={male ? '#3f6ea8' : '#d9688a'} />
      <rect x="34" y="50" width="12" height="13" rx="5" fill="#eebf9c" />
      <ellipse cx="40" cy="38" rx="16" ry="18" fill="#f8d3b4" />
      {male ? <path d="M23 36C21 18 30 13 41 13S60 19 57 36C54 27 48 25 40 26S26 27 23 36Z" fill="#33261f" /> : <path d="M23 38C22 22 30 17 40 17S58 22 57 38C54 28 46 27 38 24C34 29 26 29 23 38Z" fill="#4a332a" />}
      <circle cx="33.5" cy="39" r="2.1" fill="#2a211c" />
      <circle cx="46.5" cy="39" r="2.1" fill="#2a211c" />
      <ellipse cx="40" cy="48" rx="4.4" ry="1.5" fill="#b4473f" className="mouth" />
    </svg>
  );
}
