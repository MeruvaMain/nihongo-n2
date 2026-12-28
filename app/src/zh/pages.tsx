// Các trang còn lại của mục tiếng Trung: danh sách bài, một bài, luyện tập, phát âm, tập viết, tra từ.
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Empty, Page, useStopwatch } from '../components';
import { isMature } from '../lib/fsrs';
import { shuffle } from '../lib/quiz';
import { WriteRun, type WriteItem } from '../modules/write';
import { Petals } from '../visuals';
import type { ZhCtx } from './app';
import { Han, Lantern, Pinyin, Quiz, Say, Sentence, useVoice, VoiceNote, WordFace } from './parts';
import { lessonQuiz, TONE_SETS, toneQuiz } from './quiz';
import { hasChineseVoice, speakZh, stopZh } from './speech';
import { addSeconds, finishLesson, knowWords, loadDict, loadZhStrokes, searchCourse, zhDb, type Dict, type DictHit } from './store';
import type { ZhLesson } from './types';

const doneLessons = async () => new Set((await zhDb.tracker.toArray()).filter((t) => t.overrides.done).map((t) => t.week));

export function LessonsPage({ course }: ZhCtx) {
  const data = useLiveQuery(async () => ({ have: new Set((await zhDb.cards.toArray()).map((c) => c.itemId)), done: await doneLessons() }), []);
  if (!data) return null;
  return (
    <Page title="Bài học HSK 1" wide>
      <div className="grid2 zh-subs">
        <a className="btn" href="#/zh/sounds">🎵 Phát âm</a>
        <a className="btn" href="#/zh/write">✍️ Tập viết</a>
      </div>
      <div className="zh-lessons">
        {course.lessons.map((l) => {
          const n = l.words.filter((w) => data.have.has(w.id)).length;
          const done = data.done.has(l.no) && n === l.words.length;
          return (
            <a key={l.no} className={`card zh-lesson ${done ? 'done' : ''}`} href={`#/zh/lesson/${l.no}`}>
              <span className="zh-icon" aria-hidden="true">{l.icon}</span>
              <span className="grow">
                <span className="small muted">Bài {l.no}{done ? ' · đã xong' : ''}</span>
                <b>{l.vi}</b>
                <Han>{l.zh}</Han>
                {n > 0 && !done && <span className="progress-line"><span style={{ width: `${(100 * n) / l.words.length}%` }} /></span>}
              </span>
              {done && <span className="ok" aria-hidden="true">✓</span>}
            </a>
          );
        })}
      </div>
    </Page>
  );
}

export function GrammarList({ lesson, rate }: { lesson: ZhLesson; rate: number }) {
  return (
    <>
      {lesson.grammar.map((g) => (
        <section key={g.title} className="card zh-grammar">
          <b className="zh-pattern">{g.title}</b>
          <p>{g.note}</p>
          {g.examples.map((e) => <Sentence key={e.zh} s={e} rate={rate} />)}
        </section>
      ))}
    </>
  );
}

export function Talk({ lesson, rate }: { lesson: ZhLesson; rate: number }) {
  const voice = useVoice();
  const [now, setNow] = useState(-1);
  const [help, setHelp] = useState(true);
  useEffect(() => stopZh, []);
  return (
    <section className="card">
      <div className="row">
        <b className="grow">Hội thoại</b>
        <label className="small switch"><input type="checkbox" checked={help} onChange={(e) => setHelp(e.target.checked)} /> Phiên âm, nghĩa</label>
      </div>
      <div className="zh-talk">
        {lesson.talk.map((t, i) => (
          <button key={i} type="button" className={`bubble ${t.who === 'B' ? 'b' : 'a'} ${now === i ? 'now' : ''}`} onClick={() => speakZh(t.zh, rate)}>
            <Han>{t.zh}</Han>
            {help && <><Pinyin py={t.py} /><span className="small muted">{t.vi}</span></>}
          </button>
        ))}
      </div>
      {voice && (
        <button className="btn block" onClick={() => (now >= 0 ? (stopZh(), setNow(-1)) : speakZh(lesson.talk.map((t) => t.zh), rate, setNow))}>
          {now >= 0 ? '■ Dừng' : '▶ Nghe cả đoạn'}
        </button>
      )}
    </section>
  );
}

export function LessonPage({ course, settings, lesson }: ZhCtx & { lesson: ZhLesson }) {
  const rate = settings.ttsRate;
  const [open, setOpen] = useState('');
  const data = useLiveQuery(async () => ({ cards: new Map((await zhDb.cards.toArray()).map((c) => [c.itemId, c])), done: await doneLessons() }), []);
  if (!data) return null;
  const fresh = lesson.words.filter((w) => !data.cards.has(w.id));
  const next = course.lessons[lesson.no];
  return (
    <Page title={`Bài ${lesson.no}: ${lesson.vi}`} back="/zh/lessons" wide right={<span className="zh-icon" aria-hidden="true">{lesson.icon}</span>}>
      <VoiceNote />
      <div className="zh-cols">
        <section>
          <h3>Từ vựng</h3>
          <ul className="list">
            {lesson.words.map((w) => {
              const c = data.cards.get(w.id);
              const on = open === w.id;
              return (
                <li key={w.id} className={on ? 'zh-open' : ''}>
                  <button type="button" className="zh-row" aria-expanded={on} onClick={() => (setOpen(on ? '' : w.id), !on && speakZh(w.w, rate))}>
                    <Han className="w">{w.w}</Han>
                    <span className="grow"><Pinyin py={w.py} /><span className="small">{w.vi}</span></span>
                    {c && <span className={`tag ${isMature(c) ? 'mature' : 'learning'}`}>{isMature(c) ? 'thuộc' : 'đang học'}</span>}
                  </button>
                  {on && (
                    <div className="zh-more">
                      <WordFace w={w} rate={rate} pictures={settings.pictures} />
                      <div className="row wrap">{[...new Set(w.w)].map((ch) => <a key={ch} className="btn small" href={`#/zh/write/${encodeURIComponent(ch)}`}>Viết <Han>{ch}</Han></a>)}</div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
        <section>
          <h3>Mẫu câu</h3>
          <GrammarList lesson={lesson} rate={rate} />
          <Talk lesson={lesson} rate={rate} />
          <a className="btn primary block" href={`#/zh/practice/${lesson.no}`}>Luyện bài này</a>
          {(fresh.length > 0 || !data.done.has(lesson.no)) && (
            <button className="btn ghost block small" onClick={() => confirm(`Đánh dấu đã biết bài ${lesson.no}? ${fresh.length} từ chưa học sẽ được bỏ qua, lâu lâu mới hỏi lại.`) && void knowWords(lesson.words).then(() => finishLesson(lesson.no))}>
              Mình đã biết bài này
            </button>
          )}
          {next && <a className="btn ghost block small" href={`#/zh/lesson/${next.no}`}>Bài {next.no}: {next.vi} →</a>}
        </section>
      </div>
    </Page>
  );
}

function RunEnd({ right, total, what, onAgain, back }: { right: number; total: number; what: string; onAgain: () => void; back: string }) {
  return (
    <div className="session-end center">
      <Petals />
      <Lantern size={120} />
      <div className="score">{right}/{total}</div>
      <p className="muted">{what}</p>
      <button className="btn primary block" onClick={onAgain}>Luyện thêm lượt nữa</button>
      <a className="btn ghost block" href={back}>Quay lại</a>
    </div>
  );
}
function RunHead({ title, back }: { title: string; back: string }) {
  return (
    <header className="block-head">
      <a className="btn icon ghost" href={back} aria-label="Thoát">✕</a>
      <b className="grow">{title}</b>
    </header>
  );
}

/** Luyện tự do, không đổi lịch ôn của từ. */
export function PracticePage({ course, settings, lesson }: ZhCtx & { lesson: ZhLesson }) {
  const [round, setRound] = useState(0);
  const [right, setRight] = useState<number | null>(null);
  const clock = useStopwatch(right === null);
  useEffect(() => () => void addSeconds(clock.get()), []); // eslint-disable-line react-hooks/exhaustive-deps
  const questions = useMemo(() => lessonQuiz(lesson, course.words.filter((w) => w.lesson <= Math.max(3, lesson.no)), hasChineseVoice()), [lesson, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const back = `#/zh/lesson/${lesson.no}`;
  return (
    <div className="page zh-learn">
      <RunHead title={`Luyện bài ${lesson.no}`} back={back} />
      {right === null ? <Quiz key={round} questions={questions} rate={settings.ttsRate} onDone={setRight} /> : <RunEnd right={right} total={questions.length} what="câu đúng" onAgain={() => (setRight(null), setRound(round + 1))} back={back} />}
    </div>
  );
}

export function TonesPage({ settings }: ZhCtx) {
  const [round, setRound] = useState(0);
  const [right, setRight] = useState<number | null>(null);
  const voice = useVoice();
  const clock = useStopwatch(right === null && voice);
  useEffect(() => () => void addSeconds(clock.get()), []); // eslint-disable-line react-hooks/exhaustive-deps
  const questions = useMemo(() => toneQuiz(), [round]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="page zh-learn">
      <RunHead title="Nghe chọn thanh" back="#/zh/sounds" />
      {!voice ? <VoiceNote /> : right === null ? <Quiz key={round} questions={questions} rate={settings.ttsRate} onDone={setRight} /> : <RunEnd right={right} total={questions.length} what="câu nghe đúng" onAgain={() => (setRight(null), setRound(round + 1))} back="#/zh/sounds" />}
    </div>
  );
}

// ----- Phát âm -----
const TONES: { tone: number; c: string; py: string; d: string; how: string }[] = [
  { tone: 1, c: '妈', py: 'mā', d: 'M8 12H72', how: 'Cao và ngang, kéo đều. Gần giống không dấu nhưng cao hơn.' },
  { tone: 2, c: '麻', py: 'má', d: 'M8 36L72 10', how: 'Đi lên từ giữa. Gần giống dấu sắc.' },
  { tone: 3, c: '马', py: 'mǎ', d: 'M8 38Q32 66 44 54T72 24', how: 'Xuống thấp rồi lên. Gần giống dấu hỏi, đọc chậm.' },
  { tone: 4, c: '骂', py: 'mà', d: 'M8 10L72 56', how: 'Rơi nhanh và dứt khoát từ cao xuống. Không phải dấu huyền: mạnh và ngắn hơn.' }
];
const INITIALS: [string, string, string, string][] = [
  ['b', '八', 'bā', 'như "p" nhẹ, không bật hơi'],
  ['p', '朋', 'péng', '"p" bật hơi mạnh'],
  ['d', '大', 'dà', 'như "t" tiếng Việt'],
  ['t', '他', 'tā', 'như "th", bật hơi'],
  ['g', '哥', 'gē', 'như "c/k" tiếng Việt'],
  ['k', '看', 'kàn', '"kh" bật hơi, không cọ họng'],
  ['h', '喝', 'hē', 'giữa "h" và "kh"'],
  ['j', '家', 'jiā', 'như "ch" nhẹ, môi dẹt'],
  ['q', '七', 'qī', 'như "ch" bật hơi mạnh, môi dẹt'],
  ['x', '小', 'xiǎo', 'như "x", môi dẹt, lưỡi gần vòm'],
  ['zh', '这', 'zhè', 'như "tr", cong lưỡi'],
  ['ch', '吃', 'chī', '"tr" cong lưỡi và bật hơi'],
  ['sh', '是', 'shì', 'như "s" cong lưỡi'],
  ['r', '人', 'rén', 'như "r" miền Nam, lưỡi cong, không rung'],
  ['z', '字', 'zì', 'gần như "dz" không rung, đầu lưỡi chạm răng trên'],
  ['c', '菜', 'cài', 'như "ts" và bật hơi mạnh'],
  ['s', '三', 'sān', 'như "x", đầu lưỡi sát răng']
];
const FINALS: [string, string, string, string][] = [
  ['e', '喝', 'hē', 'gần "ưa/ơ", không phải "e"'],
  ['ü', '去', 'qù', 'nói "i" mà tròn môi. Sau j, q, x viết là u nhưng vẫn đọc ü'],
  ['-i', '四', 'sì', 'sau z, c, s, zh, ch, sh, r thì đọc như "ư"'],
  ['ian', '天', 'tiān', 'đọc "iên", không phải "ian"'],
  ['ui', '水', 'shuǐ', 'viết gọn của uei, đọc "uây"'],
  ['iu', '六', 'liù', 'viết gọn của iou, đọc "iâu"'],
  ['un', '春', 'chūn', 'viết gọn của uen, đọc "uân"'],
  ['er', '二', 'èr', 'như "ơ" rồi cuộn lưỡi']
];
const RULES: { title: string; note: string; ex: [string, string, string][] }[] = [
  { title: 'Hai thanh 3 đi liền', note: 'Thanh 3 đứng trước đọc thành thanh 2. Phiên âm vẫn viết thanh 3.', ex: [['你好', 'nǐ hǎo', 'đọc: ní hǎo']] },
  { title: '不 trước thanh 4', note: '不 vốn là bù, đứng trước thanh 4 thì đọc bú. Trong app ghi luôn theo cách đọc.', ex: [['不好', 'bù hǎo', 'không tốt'], ['不是', 'bú shì', 'không phải']] },
  { title: '一 đổi thanh', note: 'Trước thanh 4 đọc yí, trước các thanh khác đọc yì. Đếm số hay nói ngày tháng thì giữ yī.', ex: [['一下', 'yíxià', 'một chút'], ['一起', 'yìqǐ', 'cùng nhau'], ['星期一', 'xīngqīyī', 'thứ hai']] },
  { title: 'Thanh nhẹ', note: 'Âm không có dấu thì đọc ngắn và nhẹ.', ex: [['妈妈', 'māma', 'mẹ'], ['谢谢', 'xièxie', 'cảm ơn']] }
];

export function SoundsPage({ settings }: ZhCtx) {
  const rate = settings.ttsRate;
  const voice = useVoice();
  const table = (rows: [string, string, string, string][]) => (
    <div className="zh-sounds">
      {rows.map(([s, c, py, how]) => (
        <button key={s} type="button" className="zh-sound" onClick={() => speakZh(c, rate)}>
          <b>{s}</b>
          <span className="grow"><span><Han>{c}</Han> <Pinyin py={py} /></span><span className="small muted">{how}</span></span>
        </button>
      ))}
    </div>
  );
  return (
    <Page title="Phát âm" wide>
      <VoiceNote />
      <section>
        <h3>Bốn thanh điệu</h3>
        <div className="zh-tones">
          {TONES.map((t) => (
            <button key={t.tone} type="button" className="card zh-tone" onClick={() => speakZh(t.c, rate)}>
              <svg viewBox="0 0 80 64" className={`tone-line t${t.tone}`} aria-hidden="true"><path className="tone-grid" d="M0 8H80M0 24H80M0 40H80M0 56H80" /><path d={t.d} pathLength={1} /></svg>
              <span><Han>{t.c}</Han> <Pinyin py={t.py} className="big" /></span>
              <span className="small muted">Thanh {t.tone}. {t.how}</span>
            </button>
          ))}
        </div>
        {voice && <a className="btn primary block" href="#/zh/tones">Nghe và chọn thanh</a>}
      </section>
      <section>
        <h3>Nghe so sánh</h3>
        <div className="zh-sets">
          {TONE_SETS.slice(0, 6).map((set) => (
            <div key={set[0].c} className="zh-set">{set.map((x) => <button key={x.c} type="button" className="btn" onClick={() => speakZh(x.c, rate)}><Pinyin py={x.py} /></button>)}</div>
          ))}
        </div>
      </section>
      <section>
        <h3>Khi nào đổi thanh</h3>
        <div className="zh-lessons">
          {RULES.map((r) => (
            <div key={r.title} className="card">
              <b>{r.title}</b>
              <p className="small">{r.note}</p>
              {r.ex.map(([zh, py, vi]) => <Sentence key={zh} s={{ zh, py, vi }} rate={rate} />)}
            </div>
          ))}
        </div>
      </section>
      <section><h3>Phụ âm đầu dễ nhầm</h3>{table(INITIALS)}</section>
      <section><h3>Vần dễ đọc sai</h3>{table(FINALS)}</section>
    </Page>
  );
}

// ----- Tập viết -----
const N = 6;
export function WritePage({ course, char }: ZhCtx & { char: string }) {
  const [round, setRound] = useState(0);
  const cards = useLiveQuery(async () => (await zhDb.cards.toArray()).map((c) => ({ id: c.itemId, s: c.stability })), []);
  const [list, setList] = useState<WriteItem[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!cards || (list && !char)) return;
    // chữ của các từ đã học, nhớ kém nhất trước; chưa học gì thì lấy chữ bài 1
    const learned = [...cards].sort((a, b) => a.s - b.s).map((c) => course.byId.get(c.id)).filter((w) => !!w);
    const chars = char ? [char] : [...new Set((learned.length ? learned : course.lessons[0].words).flatMap((w) => [...w.w]))];
    const pick = char ? chars : [...new Set([...chars.slice(0, N / 2), ...shuffle(chars.slice(N / 2))])].slice(0, N);
    Promise.all(
      pick.map(async (c): Promise<WriteItem> => {
        const w = course.words.find((x) => x.w === c) ?? course.words.find((x) => x.w.includes(c));
        const n = (await loadZhStrokes(c)).length;
        return { char: c, strokes: n, load: () => loadZhStrokes(c), ask: w && w.w !== c ? <>chữ thứ {[...w.w].indexOf(c) + 1} trong <b>{w.py}</b> – {w.vi}</> : <><b>{w?.py}</b> – {w?.vi}</>, sub: w?.hv ?? '', lang: 'zh-CN' };
      })
    ).then(setList, () => setError(true));
  }, [!cards, round, char]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Page title="Tập viết" back={char ? '' : undefined}>
      {error ? <Empty>Chưa có nét của chữ này.</Empty> : list && <WriteRun key={round} list={list} single={!!char} guide={!!char || !cards?.length} art={<Lantern />} onAgain={() => (char || setList(null), setRound(round + 1))} onSave={(_c, _t, sec) => void addSeconds(sec)} />}
    </Page>
  );
}

// ----- Tra từ -----
export function SearchPage({ course, settings }: ZhCtx) {
  const rate = settings.ttsRate;
  const [q, setQ] = useState(() => sessionStorage.getItem('zh-q') ?? '');
  const late = useDeferredValue(q);
  const [dict, setDict] = useState<Dict | null>(null);
  const [state, setState] = useState<'' | 'loading' | 'error'>('');
  const [open, setOpen] = useState('');
  useEffect(() => sessionStorage.setItem('zh-q', q), [q]);
  useEffect(() => {
    if (!late.trim() || dict || state === 'loading') return;
    setState('loading');
    loadDict().then((d) => (setDict(() => d), setState('')), () => setState('error'));
  }, [late, dict]); // eslint-disable-line react-hooks/exhaustive-deps
  const mine = useMemo(() => searchCourse(course.words, late), [course, late]);
  const more = useMemo(() => {
    const have = new Set(mine.map((w) => w.w));
    // cùng một từ có thể có nhiều âm; từ đã có nghĩa tiếng Việt ở trên thì không lặp lại
    return dict && late.trim() ? dict(late).filter((h) => !have.has(h.w)) : [];
  }, [dict, late, mine]);
  const row = (h: DictHit, i: number) => (
    <li key={`${h.w}${h.py}${i}`} className="plain zh-hit">
      <div className="grow">
        <Han className="w">{h.w}</Han> {h.trad !== h.w && <Han className="muted small">({h.trad})</Han>} <Pinyin py={h.py} />
        {h.hv && <div className="hanviet small">{h.hv}</div>}
        <div className="small" lang="en">{h.en}</div>
      </div>
      <Say text={h.w} rate={rate} />
    </li>
  );
  return (
    <Page title="Tra từ">
      <input className="search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chữ Hán, pinyin, tiếng Việt, tiếng Anh" aria-label="Tra từ tiếng Trung" autoCapitalize="none" autoCorrect="off" />
      {!late.trim() ? (
        <Empty>Gõ 你好, nihao, xin chào hoặc hello đều được.</Empty>
      ) : (
        <>
          {mine.length > 0 && (
            <>
              <h3>Trong bài học</h3>
              <ul className="list">
                {mine.slice(0, 20).map((w) => {
                  const on = open === w.id;
                  return (
                    <li key={w.id} className={on ? 'zh-open' : ''}>
                      <button type="button" className="zh-row" aria-expanded={on} onClick={() => (setOpen(on ? '' : w.id), !on && speakZh(w.w, rate))}>
                        <Han className="w">{w.w}</Han>
                        <span className="grow"><Pinyin py={w.py} /><span className="small">{w.vi}</span></span>
                        <span className="small muted">Bài {w.lesson}</span>
                      </button>
                      {on && <div className="zh-more"><WordFace w={w} rate={rate} pictures={settings.pictures} /></div>}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {state === 'loading' && <p className="muted small">Đang tải từ điển, khoảng 3 MB, chỉ lần đầu…</p>}
          {state === 'error' && <p className="warn small">Chưa tải được từ điển. Có mạng thì gõ lại để thử.</p>}
          {more.length > 0 && (
            <>
              <h3>Từ điển Trung–Anh</h3>
              <ul className="list">{more.map(row)}</ul>
              <p className="small muted center">CC-CEDICT, CC BY-SA 4.0. Phần này có nghĩa tiếng Anh, chưa có tiếng Việt.</p>
            </>
          )}
          {dict && !mine.length && !more.length && <Empty>Không tìm thấy “{late}”. Tiếng Việt chỉ tra được từ trong bài; từ khác bạn thử chữ Hán, pinyin hoặc tiếng Anh.</Empty>}
        </>
      )}
    </Page>
  );
}
