// M2: ôn từ vựng, Kanji, ngữ pháp bằng FSRS (F-10 … F-13, F-22).
import { useEffect, useState, type ReactNode } from 'react';
import { DraftTag, Empty, Page, SpeakButton } from '../components';
import { useApp } from '../lib/app-context';
import { db } from '../lib/db';
import { previewIntervals, Rating, type CardKind, type Grade, type StoredCard } from '../lib/fsrs';
import { countIntroducedToday, getSession, introduce, markKnown, rate } from '../lib/progress';
import { pickNew, selectDue } from '../lib/scheduler';
import { Ja } from '../lib/text';
import { speak } from '../lib/tts';
import type { Grammar, Kanji, Vocab } from '../lib/types';

type Entry = { card: StoredCard; isNew: boolean };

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
  const due = selectDue(known, kinds, now, cap).map((card) => ({ card, isNew: false }));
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

export function SrsSession({ kinds, newKinds, limit, onEmpty }: { kinds: CardKind[]; newKinds: CardKind[]; limit?: number; onEmpty?: () => void }) {
  const ctx = useApp();
  const [queue, setQueue] = useState<Entry[] | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(0);

  useEffect(() => {
    void buildQueue(ctx, kinds, newKinds, limit).then(setQueue);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (queue && !queue.length) onEmpty?.();
  }, [queue]); // eslint-disable-line react-hooks/exhaustive-deps

  const cur = queue?.[0];

  const answer = async (g: Grade) => {
    if (!cur || !queue) return;
    const { label, detail } = describe(ctx, cur.card);
    const next = await rate(cur.card, g, label, detail);
    const rest = queue.slice(1);
    // thẻ còn trong bước học (đến hạn trong 20 phút) quay lại cuối hàng đợi
    if (next.dueTs - Date.now() < 20 * 60000) rest.push({ card: next, isNew: false });
    setQueue(rest);
    setFlipped(false);
    setDone((d) => d + 1);
  };

  const known = async () => {
    if (!cur || !queue) return;
    const { itemId, kind } = cur.card;
    await markKnown(itemId);
    // bỏ mọi thẻ của mục này khỏi hàng đợi, bù 1 mục mới cùng loại
    const more = await introduceNew(ctx, kind, 1);
    setQueue([...queue.filter((e) => e.card.itemId !== itemId), ...more]);
    setFlipped(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!cur) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setFlipped(true);
      } else if (flipped && ['1', '2', '3', '4'].includes(e.key)) void answer(Number(e.key) as Grade);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  if (!queue) return <div className="muted">Đang chuẩn bị thẻ…</div>;
  if (!cur)
    return (
      <Empty>
        {done ? `Xong! Đã ôn ${done} lượt thẻ.` : 'Không còn thẻ nào cần ôn lúc này.'}
      </Empty>
    );

  const iv = previewIntervals(cur.card, new Date());
  return (
    <div>
      <div className="muted small row">
        <span>Còn {queue.length} thẻ</span>
        <span className="grow" />
        <span>Đã ôn {done}</span>
      </div>
      <CardView entry={cur} flipped={flipped} onFlip={() => setFlipped(true)} />
      {cur.isNew && (
        <button className="btn ghost small block known-btn" onClick={() => void known()} title="Bỏ qua mục đã quen: hẹn ôn lại sau 4 tháng">
          ✓ Đã biết – bỏ qua
        </button>
      )}
      {!flipped ? (
        <button className="btn primary block" onClick={() => setFlipped(true)}>
          Hiện đáp án
        </button>
      ) : (
        <div className="grades">
          {([
            [Rating.Again, 'Quên', 'again'],
            [Rating.Hard, 'Khó', 'hard'],
            [Rating.Good, 'Được', 'good'],
            [Rating.Easy, 'Dễ', 'easy']
          ] as [Grade, string, string][]).map(([g, label, cls]) => (
            <button key={g} className={`btn grade ${cls}`} onClick={() => void answer(g)}>
              <span>{label}</span>
              <small>{iv[g]}</small>
            </button>
          ))}
        </div>
      )}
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
    back = <VocabBack v={v} />;
  } else if (c.kind === 'kanji') {
    const k = store.kanji.get(c.itemId)!;
    reviewed = k.reviewed;
    if (c.type === 'kanji') front = <div className="card-kanji ja">{k.char}</div>;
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

export function VocabBack({ v }: { v: Vocab }) {
  const { settings } = useApp();
  return (
    <div className="stack">
      <div className="row center-v">
        <span className="ja big">{settings.furigana ? <Ja text={`${v.word}[${v.reading}]`} /> : v.word}</span>
        <span className="ja muted">{v.reading}</span>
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
