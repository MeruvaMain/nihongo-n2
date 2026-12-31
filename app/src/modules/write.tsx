// Luyện viết Kanji: nhìn nghĩa rồi viết bằng tay, app so từng nét với nét mẫu KanjiVG. Không đụng tới lịch ôn.
import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Empty, Page, useStopwatch } from '../components';
import { inLevel } from '../lib/course';
import { useApp } from '../lib/app-context';
import { db } from '../lib/db';
import { addStudySeconds, recordAttempt } from '../lib/progress';
import { shuffle } from '../lib/quiz';
import { matchNext, type Pt } from '../lib/stroke-match';
import type { Kanji } from '../lib/types';
import { Daruma, loadStrokes, Petals } from '../visuals';

const N = 8;
/** Sai một nét tới lần này thì hiện nét mẫu. */
const HINT_AFTER = 2;

function sample(d: string): Pt[] {
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d);
  const len = p.getTotalLength();
  return Array.from({ length: 24 }, (_, i) => {
    const q = p.getPointAtLength((len * i) / 23);
    return [q.x, q.y];
  });
}

/** Một chữ để viết. Dùng chung cho Kanji và chữ Trung, nên mỗi mục tự biết cách tải nét của mình. */
export interface WriteItem { char: string; strokes: number; load: () => Promise<string[]>; ask: ReactNode; sub: string; lang: 'ja' | 'zh-CN' }
const kanjiItem = (k: Kanji): WriteItem => ({
  char: k.char,
  strokes: k.strokes,
  load: () => loadStrokes(k.strokeSvg),
  ask: <><b>{k.hanViet}</b> – {k.meaningVi}</>,
  sub: [...k.on, ...k.kun].slice(0, 4).join('、'),
  lang: 'ja'
});
/** Có hình nét thì mới chấm được. */
const drawable = (k: Kanji | undefined): k is Kanji => !!k?.strokeSvg;
const saveKanji = (correct: number, total: number, seconds: number) => {
  void recordAttempt({ kind: 'write', correct, total, seconds });
  void addStudySeconds(seconds);
};

export function WritePage({ id }: { id?: string }) {
  const { store, usable, settings } = useApp();
  const [round, setRound] = useState(0);
  const cards = useLiveQuery(async () => (await db.cards.where('kind').equals('kanji').toArray()).map((c) => ({ id: c.itemId, s: c.stability })), []);
  // chốt danh sách lúc vào trang, học thêm thẻ ở máy khác cũng không đổi giữa chừng
  const list = useMemo(() => {
    if (id) return [store.kanji.get(id)].filter(drawable).map(kanjiItem);
    if (!cards) return null;
    const learned = [...new Map([...cards].sort((a, b) => b.s - a.s).map((c) => [c.id, c.s])).entries()].sort((a, b) => a[1] - b[1]).map(([x]) => store.kanji.get(x)).filter(drawable);
    // một nửa là chữ nhớ kém nhất, nửa kia lấy ngẫu nhiên trong các chữ đã học
    const weak = learned.slice(0, N / 2);
    const mine = [...weak, ...shuffle(learned.slice(N / 2)).slice(0, N - weak.length)];
    const fill = [...store.kanji.values()].filter((k) => inLevel(k, settings.level) && drawable(k) && usable(k) && !mine.includes(k)).sort((a, b) => a.week - b.week || a.strokes - b.strokes);
    return [...shuffle(mine), ...fill.slice(0, N - mine.length)].map(kanjiItem);
  }, [id, !cards, round, store]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!list) return null;
  if (!list.length) return <Page title="Viết Kanji" back="/more"><Empty>{id ? 'Chưa có hình nét của chữ này.' : `Chưa có hình nét cho chữ ${settings.level}.`}</Empty></Page>;
  return (
    <Page title="Viết Kanji" back={id ? '' : '/more'}>
      <WriteRun key={round} list={list} single={!!id} onAgain={() => setRound(round + 1)} onSave={saveKanji} />
    </Page>
  );
}

export function WriteRun({ list, single, guide = single, onAgain, onSave, art = <Daruma done /> }: { list: WriteItem[]; single: boolean; /** Hiện sẵn chữ mờ, cho chữ chưa học. */ guide?: boolean; onAgain: () => void; onSave: (correct: number, total: number, seconds: number) => void; art?: ReactNode }) {
  const [i, setI] = useState(0);
  const [clean, setClean] = useState(0);
  const [ghost, setGhost] = useState(guide);
  const [result, setResult] = useState<{ misses: number; hinted: boolean } | null>(null);
  const [again, setAgain] = useState(0);
  const clock = useStopwatch(i < list.length);
  const saved = useRef(false);

  useEffect(() => {
    if (i < list.length || saved.current) return;
    saved.current = true;
    onSave(clean, list.length, clock.get());
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps

  if (i >= list.length)
    return (
      <div className="card center session-end">
        <Petals />
        {art}
        <div className="score">
          {clean}/{list.length}
        </div>
        <p className="muted">chữ viết được mà không cần gợi ý</p>
        <button className="btn primary block" onClick={onAgain}>
          {single ? 'Viết lại' : `Viết thêm ${list.length} chữ`}
        </button>
      </div>
    );

  const k = list[i];
  const next = () => {
    if (result && !result.hinted) setClean(clean + 1);
    setResult(null);
    setAgain(0);
    setI(i + 1);
  };
  return (
    <div className="write">
      {!single && (
        <>
          <div className="progress-line">
            <div style={{ width: `${(100 * i) / list.length}%` }} />
          </div>
          <div className="muted small">
            Chữ {i + 1}/{list.length}
          </div>
        </>
      )}
      <div className="write-ask">
        <div>{k.ask}</div>
        <div className="ja small muted" lang={k.lang}>
          {k.sub}
        </div>
      </div>
      <Board key={`${i}-${again}`} k={k} ghost={ghost} onDone={setResult} onSkip={next} />
      <div className="write-foot">
        {result ? (
          <>
            <button className="btn" onClick={() => (setResult(null), setAgain(again + 1))}>
              Viết lại
            </button>
            <button className="btn primary" autoFocus onClick={next}>
              {i + 1 < list.length ? 'Chữ tiếp →' : 'Xong'}
            </button>
          </>
        ) : (
          <label className="small">
            <input type="checkbox" checked={ghost} onChange={(e) => setGhost(e.target.checked)} /> Hiện chữ mờ để tô theo
          </label>
        )}
      </div>
    </div>
  );
}

function Board({ k, ghost, onDone, onSkip }: { k: WriteItem; ghost: boolean; onDone: (r: { misses: number; hinted: boolean }) => void; onSkip: () => void }) {
  const [paths, setPaths] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [n, setN] = useState(0);
  const [misses, setMisses] = useState(0);
  const [total, setTotal] = useState(0);
  const [hinted, setHinted] = useState(ghost);
  const [drawn, setDrawn] = useState<Pt[]>([]);
  const [note, setNote] = useState('');
  const active = useRef<number | null>(null);
  const pts = useRef<Pt[]>([]);

  useEffect(() => {
    let live = true;
    k.load().then((d) => live && setPaths(d), () => live && setFailed(true));
    return () => void (live = false);
  }, [k.char]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (ghost) setHinted(true);
  }, [ghost]);
  const models = useMemo(() => paths?.map(sample) ?? [], [paths]);
  const done = !!paths && n >= paths.length;

  const at = (e: PointerEvent<SVGSVGElement>): Pt => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 109, ((e.clientY - r.top) / r.height) * 109];
  };
  const down = (e: PointerEvent<SVGSVGElement>) => {
    // một ngón hoặc một bút mỗi lần, để lòng bàn tay chạm vào không phá nét
    if (!paths || done || active.current !== null || e.button > 0) return;
    active.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    pts.current = [at(e)];
    setDrawn(pts.current);
    setNote('');
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (active.current !== e.pointerId) return;
    pts.current = [...pts.current, at(e)];
    setDrawn(pts.current);
  };
  const up = (e: PointerEvent<SVGSVGElement>) => {
    if (active.current !== e.pointerId) return;
    active.current = null;
    const res = e.type === 'pointercancel' ? null : matchNext(pts.current, models, n);
    setDrawn([]);
    if (!res) return;
    if (res === 'ok') {
      setN(n + 1);
      setMisses(0);
      setNote('');
      if (n + 1 >= models.length) onDone({ misses: total, hinted: hinted || ghost });
      return;
    }
    const m = misses + 1;
    setMisses(m);
    setTotal(total + 1);
    if (m >= HINT_AFTER) setHinted(true);
    setNote(res === 'reversed' ? 'Đúng chỗ rồi nhưng ngược chiều.' : res === 'later' ? 'Nét này viết sau. Còn một nét trước đó.' : m >= HINT_AFTER ? 'Viết theo nét đang chạy.' : 'Chưa khớp, thử lại nét này.');
  };

  if (failed)
    return (
      <Empty>
        Chưa tải được nét chữ này. Lần đầu viết mỗi chữ cần có mạng.
        <div>
          <button className="btn" onClick={onSkip}>
            Bỏ qua chữ này
          </button>
        </div>
      </Empty>
    );
  const hint = !!paths && !done && misses >= HINT_AFTER;
  return (
    <>
      <svg className={`board ${done ? 'done' : ''}`} viewBox="0 0 109 109" role="img" aria-label={done ? `Chữ ${k.char}` : `Ô viết, nét ${n + 1} trên ${paths?.length ?? k.strokes}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <path d="M54.5 4V105M4 54.5H105" className="writer-grid" />
        {ghost && paths?.slice(n).map((d, i) => <path key={i} d={d} className="writer-ghost" />)}
        {paths?.slice(0, n).map((d, i) => <path key={i} d={d} className="board-ink" />)}
        {hint && <path key={`h${misses}`} d={paths[n]} pathLength={1} className="board-hint" />}
        {drawn.length > 1 && <polyline points={drawn.map((p) => p.join()).join(' ')} className="board-draw" />}
      </svg>
      <div className="write-note small" aria-live="polite">
        {done ? (
          <span className="ok">
            <span className="ja" lang={k.lang}>{k.char}</span> – {total ? `xong, ${total} lần viết lại nét` : 'đúng hết các nét'}
          </span>
        ) : note ? (
          <span className="warn">{note}</span>
        ) : (
          <span className="muted">
            Nét {Math.min(n + 1, paths?.length ?? k.strokes)}/{paths?.length ?? k.strokes}
          </span>
        )}
        {!done && paths && !hint && (
          <button className="btn ghost small" onClick={() => (setMisses(HINT_AFTER), setHinted(true), setNote('Viết theo nét đang chạy.'))}>
            Gợi ý nét
          </button>
        )}
      </div>
    </>
  );
}
