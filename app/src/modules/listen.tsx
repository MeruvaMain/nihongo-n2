// Nghe rảnh tay: đọc từ → chờ nhớ lại → nghĩa → câu ví dụ, tự chuyển từ. Không chấm điểm, không tính vào bài hôm nay.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Empty, Page } from '../components';
import { useApp } from '../lib/app-context';
import { db } from '../lib/db';
import { addStudySeconds } from '../lib/progress';
import { useSaved } from '../lib/saved';
import { Ja, plain } from '../lib/text';
import { hasJapaneseVoice, hasVietnameseVoice, say, stopSpeaking } from '../lib/tts';
import { Picture } from '../visuals';

interface Item { key: string; word: string; reading: string; meaning: string; ex?: { ja: string; vi: string } }
type Source = 'recent' | 'hard' | 'saved';
const LABEL: Record<Source, string> = { recent: 'Mới học', hard: 'Hay quên', saved: 'Đã lưu' };
const LIMIT = 30;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function ListenPage() {
  const { store } = useApp();
  const cards = useLiveQuery(() => db.cards.where('kind').equals('vocab').toArray(), []);
  const saved = useSaved();
  const [picked, setPicked] = useState<Source | null>(null);

  const lists = useMemo(() => {
    if (!cards || !saved) return null;
    const fromId = (id: string): Item | null => {
      const v = store.vocab.get(id);
      return v ? { key: id, word: v.word, reading: v.reading, meaning: v.meaningVi.join(', '), ex: v.examples[0] } : null;
    };
    const items = (ids: string[]) => [...new Set(ids)].map(fromId).filter((x): x is Item => !!x).slice(0, LIMIT);
    const own = cards.filter((c) => c.introducedOn !== 'known' && c.reps > 0);
    return {
      recent: items([...own].sort((a, b) => b.introducedOn.localeCompare(a.introducedOn)).map((c) => c.itemId)),
      hard: items(own.filter((c) => c.lapses > 0).sort((a, b) => b.lapses - a.lapses).map((c) => c.itemId)),
      saved: saved.slice(0, LIMIT).map((s) => (s.id && fromId(s.id)) || { key: s.word + s.reading, word: s.word, reading: s.reading, meaning: s.meaning })
    } satisfies Record<Source, Item[]>;
  }, [cards, saved, store]);

  if (!lists) return null;
  const sources = (Object.keys(LABEL) as Source[]).filter((s) => lists[s].length);
  const source = picked && lists[picked].length ? picked : sources[0];
  return (
    <Page title="Nghe rảnh tay" back="/library">
      {sources.length > 1 && (
        <div className="tabs">
          {sources.map((s) => (
            <button key={s} className={s === source ? 'on' : ''} onClick={() => setPicked(s)}>
              {LABEL[s]} ({lists[s].length})
            </button>
          ))}
        </div>
      )}
      {source ? <Player key={source} list={lists[source]} /> : <Empty>Học vài từ hoặc bấm ☆ lưu từ, rồi quay lại đây để nghe.</Empty>}
    </Page>
  );
}

function Player({ list }: { list: Item[] }) {
  const { settings } = useApp();
  const [items] = useState(list); // giữ nguyên thứ tự khi đang nghe
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [shown, setShown] = useState(true);
  const played = useRef(0);
  const cur = items[i];

  useEffect(() => {
    if (!playing) return;
    let on = true;
    const started = Date.now();
    const step = async (fn: () => Promise<unknown>) => {
      if (on) await fn();
    };
    void (async () => {
      setShown(false);
      await step(() => say(cur.reading, 'ja', settings.ttsRate));
      await step(() => wait(1500)); // khoảng lặng để tự nhớ nghĩa
      if (!on) return;
      setShown(true);
      await step(() => (hasVietnameseVoice() ? say(cur.meaning, 'vi') : wait(2200)));
      await step(() => wait(300));
      await step(() => say(cur.reading, 'ja', settings.ttsRate));
      if (cur.ex) {
        await step(() => wait(500));
        await step(() => say(plain(cur.ex!.ja), 'ja', settings.ttsRate));
      }
      await step(() => wait(1200));
      if (on) setI((n) => (n + 1) % items.length);
    })();
    return () => {
      on = false;
      played.current += (Date.now() - started) / 1000;
      stopSpeaking();
    };
  }, [i, playing]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(
    () => () => {
      if (played.current > 5) void addStudySeconds(played.current);
    },
    []
  );

  // Giữ màn hình sáng khi đang nghe: máy khóa màn hình là giọng đọc dừng.
  useEffect(() => {
    if (!playing || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let on = true;
    const take = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(
        (l) => (on ? (lock = l) : void l.release()),
        () => {}
      );
    };
    take();
    document.addEventListener('visibilitychange', take);
    return () => {
      on = false;
      document.removeEventListener('visibilitychange', take);
      void lock?.release();
    };
  }, [playing]);

  const move = (d: number) => {
    setShown(!playing);
    setI((n) => (n + d + items.length) % items.length);
  };
  return (
    <>
      <div className="card listen">
        <div className="small muted">
          {i + 1}/{items.length}
        </div>
        <div className="card-word ja" lang="ja">{cur.word}</div>
        <div className="ja reading-line" lang="ja">{cur.reading}</div>
        <div className={`listen-more ${shown ? '' : 'wait'}`} aria-hidden={!shown}>
          <Picture word={cur.word} />
          <div className="meaning">{cur.meaning}</div>
          {cur.ex && (
            <div className="example">
              <Ja text={cur.ex.ja} furigana={settings.furigana} />
              <div className="muted">{cur.ex.vi}</div>
            </div>
          )}
        </div>
      </div>
      <div className="listen-bar">
        <button className="btn" aria-label="Từ trước" onClick={() => move(-1)}>
          ⏮︎
        </button>
        <button className="btn primary" onClick={() => setPlaying((p) => (setShown(true), !p))}>
          {playing ? 'Tạm dừng' : 'Nghe'}
        </button>
        <button className="btn" aria-label="Từ sau" onClick={() => move(1)}>
          ⏭︎
        </button>
      </div>
      <p className="small muted center">
        {!hasJapaneseVoice()
          ? 'Máy chưa có giọng đọc tiếng Nhật.'
          : !hasVietnameseVoice()
            ? 'Máy chưa có giọng tiếng Việt nên nghĩa chỉ hiện bằng chữ.'
            : 'Để màn hình mở khi nghe.'}
      </p>
    </>
  );
}
