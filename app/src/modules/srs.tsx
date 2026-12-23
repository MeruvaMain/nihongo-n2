// M2: ôn từ vựng, Kanji, ngữ pháp bằng FSRS (F-10 … F-13, F-22).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DraftTag, Empty, Page, Ring, SpeakButton } from '../components';
import { useApp } from '../lib/app-context';
import { addDays, todayKey } from '../lib/dates';
import { db } from '../lib/db';
import { previewIntervals, Rating, type CardKind, type Grade, type StoredCard } from '../lib/fsrs';
import { countIntroducedToday, getSession, introduce, markKnown, rate, snapshot, undo } from '../lib/progress';
import { pickNew, selectDue } from '../lib/scheduler';
import { Ja } from '../lib/text';
import { speak } from '../lib/tts';
import type { Grammar, Kanji, Vocab } from '../lib/types';
import { GrammarScenes } from '../grammar-scene';
import { Daruma, Petals, Picture, StrokeWriter } from '../visuals';

type Entry = { card: StoredCard; isNew: boolean };

/** Đã xếp vào học nhưng phiên trước đóng app trước khi xem tới: vẫn phải dạy như mục mới, không hỏi ngay. */
const neverSeen = (c: StoredCard) => c.reps === 0 && ['rec', 'kanji', 'grammar'].includes(c.type);

/** Đưa mục mới vào học, tối đa chỉ tiêu còn lại hôm nay của loại đó. */
async function introduceNew(ctx: ReturnType<typeof useApp>, kind: CardKind, max = Infinity): Promise<Entry[]> {
  const { store, settings, usable } = ctx;
  const introduced = new Set((await db.cards.toArray()).map((c) => c.itemId));
  const perDay: Record<CardKind, number> = { vocab: settings.newVocabPerDay, kanji: settings.newKanjiPerDay, grammar: settings.newGrammarPerDay };
  const quota = Math.min(max, perDay[kind] - (await countIntroducedToday(kind)));
  const pool = [...(kind === 'vocab' ? store.vocab : kind === 'kanji' ? store.kanji : store.grammar).values()].filter(usable);
  const out: Entry[] = [];
  for (const item of pickNew(pool, introduced, quota)) {
    const [card] = await introduce(store, settings, kind, item.id);
    if (card) out.push({ card, isNew: true });
  }
  return out;
}

/**
 * Xây hàng đợi: thẻ đến hạn (có trần mỗi ngày) xen kẽ với mục mới.
 * Tồn quá một ngày ôn thì tạm ngưng mục mới để không bị dồn thẻ. `limit`: trần riêng, không tính số thẻ đã ôn hôm nay.
 */
export async function buildQueue(
  ctx: ReturnType<typeof useApp>,
  kinds: CardKind[],
  newKinds: CardKind[],
  limit?: number
): Promise<Entry[]> {
  const { store, settings } = ctx;
  const now = Date.now();
  const all = await db.cards.toArray();
  const session = await getSession();
  const cap = limit ?? settings.maxReviewsPerDay - session.reviewed;
  const exists = (c: StoredCard) => (c.kind === 'vocab' ? store.vocab : c.kind === 'kanji' ? store.kanji : store.grammar).has(c.itemId);
  const known = all.filter(exists);
  const due = selectDue(known, kinds, now, cap).map((card) => ({ card, isNew: neverSeen(card) }));
  const backlog = selectDue(known, ['vocab', 'kanji', 'grammar'], now, Infinity).length;

  const fresh: Entry[] = [];
  // Phiên có trần riêng (quay lại sau khi nghỉ): còn thẻ cũ thì chỉ ôn, hết thẻ cũ mới đưa mục mới.
  if (limit !== undefined ? !due.length : backlog <= settings.maxReviewsPerDay) for (const kind of newKinds) fresh.push(...(await introduceNew(ctx, kind)));
  // xen kẽ: 1 thẻ mới sau mỗi 2 thẻ ôn
  const out: Entry[] = [];
  let i = 0;
  let j = 0;
  while (i < due.length || j < fresh.length) {
    if (i < due.length) out.push(due[i++]);
    if (i < due.length) out.push(due[i++]);
    if (j < fresh.length) out.push(fresh[j++]);
  }
  return out;
}

interface Tally { total: number; done: number; again: number; combo: number; best: number; learned: { label: string; detail: string }[] }

export function SrsSession({ kinds, newKinds, limit, onEmpty }: { kinds: CardKind[]; newKinds: CardKind[]; limit?: number; onEmpty?: () => void }) {
  const ctx = useApp();
  const simple = ctx.settings.simpleGrades;
  const [queue, setQueue] = useState<Entry[] | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [tally, setTally] = useState<Tally>({ total: 0, done: 0, again: 0, combo: 0, best: 0, learned: [] });
  const busy = useRef(false); // chặn chấm hai lần khi bấm nhanh
  const [dx, setDx] = useState(0);
  /** Bước vừa làm, để hoàn tác khi bấm hoặc vuốt nhầm. */
  const [last, setLast] = useState<{ queue: Entry[]; tally: Tally; restore: () => Promise<void> } | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    void buildQueue(ctx, kinds, newKinds, limit).then((q) => {
      setTally((t) => ({ ...t, total: q.length }));
      setQueue(q);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (queue && !queue.length) onEmpty?.();
  }, [queue]); // eslint-disable-line react-hooks/exhaustive-deps

  const cur = queue?.[0];
  // Mục mới: cho xem luôn cả nghĩa để học, cuối phiên mới hỏi lại.
  const open = flipped || !!cur?.isNew;

  const once = async (fn: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await fn();
    } finally {
      busy.current = false;
      setDx(0);
    }
  };

  const answer = (g: Grade) =>
    once(async () => {
      if (!cur || !queue) return;
      const { label, detail } = describe(ctx, cur.card);
      const before = await snapshot(cur.card.itemId, cur.card.kind);
      const next = await rate(cur.card, g, label, detail);
      setLast({ queue, tally, restore: () => undo(before, { cardId: cur.card.id, correct: g !== Rating.Again }) });
      const rest = queue.slice(1);
      // thẻ còn trong bước học (đến hạn trong 20 phút) quay lại cuối hàng đợi
      if (next.dueTs - Date.now() < 20 * 60000) rest.push({ card: next, isNew: false });
      const ok = g !== Rating.Again;
      navigator.vibrate?.(ok ? 8 : [8, 40, 8]);
      setTally((t) => {
        const combo = cur.isNew ? t.combo : ok ? t.combo + 1 : 0;
        return {
          ...t,
          done: t.done + (cur.isNew ? 0 : 1),
          again: t.again + (ok ? 0 : 1),
          combo,
          best: Math.max(t.best, combo),
          learned: cur.isNew ? [...t.learned, { label, detail }] : t.learned
        };
      });
      setFlipped(false);
      setQueue(rest);
    });

  const known = () =>
    once(async () => {
      if (!cur || !queue) return;
      const { itemId, kind } = cur.card;
      const before = await snapshot(itemId, kind);
      await markKnown(itemId);
      // bỏ mọi thẻ của mục này khỏi hàng đợi, bù 1 mục mới cùng loại
      const more = await introduceNew(ctx, kind, 1);
      const rest = queue.filter((e) => e.card.itemId !== itemId);
      setLast({ queue, tally, restore: () => undo(before, undefined, more.map((e) => e.card.itemId)) });
      setFlipped(false);
      setQueue([...more, ...rest]);
    });

  const back = () =>
    once(async () => {
      if (!last) return;
      await last.restore();
      setTally(last.tally);
      setQueue(last.queue);
      setFlipped(true); // hiện sẵn đáp án để chấm lại
      setLast(null);
    });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'z' && last && !(e.target as HTMLElement).closest?.('input, textarea')) return void back();
      if (!cur || (e.target as HTMLElement).closest?.('input, textarea')) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (open) void answer(Rating.Good);
        else setFlipped(true);
      } else if (cur.isNew && e.key === '1') void known();
      else if (cur.isNew && e.key === '2') void answer(Rating.Good);
      else if (open && !cur.isNew && ['1', '2', '3', '4'].includes(e.key)) void answer(simple ? (e.key === '1' ? Rating.Again : Rating.Good) : (Number(e.key) as Grade));
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  if (!queue) return <div className="muted">Đang chuẩn bị thẻ…</div>;
  if (!cur) return <SessionEnd tally={tally} />;

  const iv = previewIntervals(cur.card, new Date());
  const canSwipe = open && !cur.isNew;
  const swipe = Math.abs(dx) > 90 ? (dx > 0 ? 'yes' : 'no') : '';
  return (
    <div className="srs">
      <div className="srs-top">
        <div className="progress-line grow">
          <div style={{ width: `${(100 * (tally.total - queue.length)) / Math.max(1, tally.total)}%` }} />
        </div>
        <span className="small muted">còn {queue.length}</span>
        {last && (
          <button className="btn ghost small undo" onClick={() => void back()}>
            ↶ Hoàn tác
          </button>
        )}
      </div>
      <div className="combo small" aria-live="polite">
        {tally.combo >= 3 && <span key={tally.combo}>{tally.combo} thẻ nhớ liên tiếp</span>}
      </div>
      <div
        key={cur.card.id + tally.done + tally.learned.length}
        className={`swipe ${swipe}`}
        style={dx ? { transform: `translateX(${dx}px) rotate(${dx / 30}deg)`, transition: 'none' } : undefined}
        onTouchStart={(e) => (touch.current = canSwipe ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null)}
        onTouchMove={(e) => {
          if (!touch.current) return;
          const x = e.touches[0].clientX - touch.current.x;
          const y = e.touches[0].clientY - touch.current.y;
          if (!dx && Math.abs(y) > Math.abs(x)) touch.current = null; // đang cuộn dọc
          else if (Math.abs(x) > 12) setDx(x);
        }}
        onTouchEnd={() => {
          touch.current = null;
          if (swipe) void answer(swipe === 'yes' ? Rating.Good : Rating.Again);
          else setDx(0);
        }}
      >
        <CardView entry={cur} flipped={open} onFlip={() => setFlipped(true)} />
      </div>
      <div className="card-actions">
        {cur.isNew ? (
          <div className="grades two">
            <button className="btn grade" onClick={() => void known()}>
              <span>Đã biết <kbd>1</kbd></span>
              <small>bỏ qua từ này</small>
            </button>
            <button className="btn grade primary" onClick={() => void answer(Rating.Good)}>
              <span>Học từ này <kbd>Space</kbd></span>
              <small>lát nữa hỏi lại</small>
            </button>
          </div>
        ) : !open ? (
          <button className="btn primary block" onClick={() => setFlipped(true)}>
            Xem đáp án <kbd>Space</kbd>
          </button>
        ) : (
          <div className={`grades ${simple ? 'two' : ''}`}>
            {(
              (simple
                ? [
                    [Rating.Again, 'Chưa nhớ', 'again'],
                    [Rating.Good, 'Nhớ rồi', 'good']
                  ]
                : [
                    [Rating.Again, 'Quên', 'again'],
                    [Rating.Hard, 'Khó', 'hard'],
                    [Rating.Good, 'Được', 'good'],
                    [Rating.Easy, 'Dễ', 'easy']
                  ]) as [Grade, string, string][]
            ).map(([g, label, cls], n) => (
              <button key={g} className={`btn grade ${cls}`} onClick={() => void answer(g)}>
                <span>{label} <kbd>{n + 1}</kbd></span>
                <small>{simple ? `gặp lại sau ${iv[g]}` : iv[g]}</small>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Màn hình cuối lượt ôn: kết quả, từ vừa học, và lượng thẻ ngày mai. */
function SessionEnd({ tally }: { tally: Tally }) {
  const [tomorrow, setTomorrow] = useState<number | null>(null);
  useEffect(() => {
    const [y, m, d] = addDays(todayKey(), 2).split('-').map(Number);
    void db.cards.where('dueTs').below(new Date(y, m - 1, d).getTime()).count().then(setTomorrow);
  }, []);
  if (!tally.done && !tally.learned.length) return <Empty>Không còn thẻ nào cần ôn lúc này.</Empty>;
  const pct = tally.done ? Math.round((100 * (tally.done - tally.again)) / tally.done) : 100;
  return (
    <div className="session-end center">
      <Petals />
      <div className="end-row">
        <Daruma done size={112} />
        <Ring value={1} size={112}>
          <b>{tally.done ? `${pct}%` : '✓'}</b>
          <span className="small muted">{tally.done ? 'nhớ đúng' : 'xong'}</span>
        </Ring>
      </div>
      <h2>Xong phần thẻ!</h2>
      <p className="muted">
        Đã ôn {tally.done} lượt thẻ
        {tally.best >= 3 && `, dài nhất ${tally.best} thẻ nhớ liên tiếp`}.
      </p>
      {tally.learned.length > 0 && (
        <div className="learned">
          <div className="small muted">Mới học hôm nay</div>
          {tally.learned.map((l) => (
            <div key={l.label} className="learned-row">
              <span className="ja" lang="ja">{l.label}</span>
              <span className="small muted">{l.detail}</span>
            </div>
          ))}
        </div>
      )}
      {!!tomorrow && <p className="small muted">Ngày mai có khoảng {tomorrow} thẻ chờ bạn.</p>}
    </div>
  );
}

function describe(ctx: ReturnType<typeof useApp>, c: StoredCard) {
  const { store } = ctx;
  if (c.kind === 'vocab') {
    const v = store.vocab.get(c.itemId)!;
    return { label: `${v.word}（${v.reading}）`, detail: v.meaningVi.join('; ') };
  }
  if (c.kind === 'kanji') {
    const k = store.kanji.get(c.itemId)!;
    return { label: k.char, detail: `${k.hanViet} – ${k.meaningVi}` };
  }
  const g = store.grammar.get(c.itemId)!;
  return { label: g.pattern, detail: g.meaningVi };
}

const TYPE_LABEL: Record<StoredCard['type'], string> = {
  rec: 'Nhận diện',
  recall: 'Nhớ lại',
  listen: 'Nghe',
  kanji: 'Kanji',
  compound: 'Đọc Kanji trong từ ghép',
  grammar: 'Ngữ pháp'
};

function CardView({ entry, flipped, onFlip }: { entry: Entry; flipped: boolean; onFlip: () => void }) {
  const { store, settings } = useApp();
  const c = entry.card;
  useEffect(() => {
    if (c.type === 'listen') {
      const v = store.vocab.get(c.itemId);
      if (v) speak(v.reading, settings.ttsRate);
    }
  }, [c.id]); // eslint-disable-line react-hooks/exhaustive-deps

  let front: ReactNode = null;
  let back: ReactNode = null;
  let reviewed = true;
  if (c.kind === 'vocab') {
    const v = store.vocab.get(c.itemId)!;
    reviewed = v.reviewed;
    if (c.type === 'rec') front = <div className="card-word ja">{v.word}</div>;
    if (c.type === 'recall')
      front = (
        <div className="card-meaning">
          <div>
            <Picture word={v.word} />
          </div>
          {v.meaningVi.join('; ')}
          <div className="muted small">Viết / nhớ lại từ tiếng Nhật</div>
        </div>
      );
    if (c.type === 'listen')
      front = (
        <div className="center">
          <SpeakButton text={v.reading} label="🔊 Nghe lại" />
          <div className="muted small">Nghe và đoán từ</div>
        </div>
      );
    back = <VocabBack v={v} wordShown={c.type === 'rec'} picture={c.type !== 'recall'} />;
  } else if (c.kind === 'kanji') {
    const k = store.kanji.get(c.itemId)!;
    reviewed = k.reviewed;
    if (c.type === 'kanji') front = entry.isNew || flipped ? <StrokeWriter k={k} size={entry.isNew ? 170 : 140} /> : <div className="card-kanji ja">{k.char}</div>;
    else {
      const b = k.basicWords?.[0];
      const w =
        k.words.map((id) => store.vocab.get(id)).find(Boolean) ??
        (b ? { word: b.word, reading: b.reading, meaningVi: [b.meaningVi] } : undefined);
      front = w ? (
        <div className="card-word ja">
          {[...w.word].map((ch, i) => (
            <span key={i} className={ch === k.char ? 'hl' : ''}>
              {ch}
            </span>
          ))}
          <div className="muted small">Đọc từ ghép chứa {k.char}</div>
        </div>
      ) : (
        <div className="card-kanji ja">{k.char}</div>
      );
      if (w)
        back = (
          <>
            <div className="ja big">
              {w.word}（{w.reading}）
            </div>
            <div>{w.meaningVi.join('; ')}</div>
          </>
        );
    }
    back = (
      <>
        {back}
        <KanjiBack k={k} />
      </>
    );
  } else {
    const g = store.grammar.get(c.itemId)!;
    reviewed = g.reviewed;
    front = <div className="card-word ja">{g.pattern}</div>;
    back = <GrammarBack g={g} full={entry.isNew} />;
  }

  return (
    <div className={`flashcard ${flipped ? 'flipped' : ''}`} onClick={onFlip} data-nopop={flipped ? undefined : ''}>
      <div className="row small muted">
        <span className="tag">{TYPE_LABEL[c.type]}</span>
        {entry.isNew && <span className="tag new">MỚI</span>}
        <DraftTag reviewed={reviewed} />
      </div>
      <div className="front">{front}</div>
      {flipped && <div className="back">{back}</div>}
    </div>
  );
}

/** `wordShown`: mặt trước đã hiện từ rồi, mặt sau chỉ cần cách đọc. */
export function VocabBack({ v, wordShown = false, picture = true }: { v: Vocab; wordShown?: boolean; picture?: boolean }) {
  const { settings } = useApp();
  return (
    <div className="stack">
      {picture && <Picture word={v.word} />}
      <div className="row center-v">
        {!wordShown && <span className="ja big">{v.word}</span>}
        {(wordShown || v.reading !== v.word) && <span className="ja reading-line">{v.reading}</span>}
        <SpeakButton text={v.reading} />
      </div>
      <div className="meaning">{v.meaningVi.join('; ')}</div>
      {v.hanViet && <div className="hanviet">{v.hanViet}</div>}
      {v.examples.map((e, i) => (
        <div key={i} className="example">
          <div className="row center-v">
            <Ja text={e.ja} furigana={settings.furigana} />
            <SpeakButton text={e.ja} />
          </div>
          <div className="muted">{e.vi}</div>
        </div>
      ))}
    </div>
  );
}

export function KanjiBack({ k }: { k: Kanji }) {
  return (
    <div className="stack">
      <div className="hanviet">
        {k.hanViet} – {k.meaningVi}
      </div>
      <div className="small">
        <b>On:</b> <span className="ja">{k.on.join('、') || '—'}</span> · <b>Kun:</b> <span className="ja">{k.kun.join('、') || '—'}</span> · {k.strokes} nét
      </div>
    </div>
  );
}

export function GrammarBack({ g, full = false }: { g: Grammar; full?: boolean }) {
  const { settings } = useApp();
  const examples = full ? g.examples : g.examples.slice(0, 1);
  return (
    <div className="stack">
      <div className="meaning">{g.meaningVi}</div>
      <GrammarScenes id={g.id} />
      <div className="small">{g.connection.map((c) => <div key={c} className="ja">{c}</div>)}</div>
      {full && <div className="small muted">{g.nuance}</div>}
      {examples.map((e, i) => (
        <div key={i} className="example">
          <div className="row center-v">
            <Ja text={e.ja} furigana={settings.furigana} />
            <SpeakButton text={e.ja} />
          </div>
          <div className="muted">{e.vi}</div>
        </div>
      ))}
    </div>
  );
}

/** Ôn thêm ngoài phiên, từng lượt 20 thẻ, không tính vào trần hôm nay. */
export function ReviewPage() {
  const [key, setKey] = useState(0);
  return (
    <Page title="Ôn thêm" right={<button className="btn ghost small" onClick={() => setKey((k) => k + 1)}>20 thẻ nữa</button>}>
      <SrsSession key={key} kinds={['vocab', 'kanji', 'grammar']} newKinds={[]} limit={20} />
    </Page>
  );
}
