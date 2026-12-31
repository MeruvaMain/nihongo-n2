// Hình minh họa và hoạt ảnh dùng chung: hình từ vựng, nét chữ Kanji, cảnh trang Hôm nay, Daruma, nhân vật bài nghe.
// Tất cả là SVG tự vẽ hoặc emoji của máy, không tải thêm (trừ nét chữ KanjiVG đã có sẵn trong app).
import { useEffect, useState } from 'react';
import { useApp } from './lib/app-context';
import { pictureOf } from './lib/pictures';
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
export async function loadStrokes(url: string): Promise<string[]> {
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
    setFailed(!k.strokeSvg);
    if (!k.strokeSvg) return;
    loadStrokes(k.strokeSvg).then(
      (d) => live && setPaths(d),
      () => live && setFailed(true)
    );
    return () => void (live = false);
  }, [k.strokeSvg]);
  if (!settings.pictures || failed || !k.strokeSvg)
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

