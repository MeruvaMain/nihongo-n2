// Kho mở rộng, ngoài giáo trình: đời sống, nhóm dễ nhầm, bộ từ, tiếng Nhật theo tháng. Xem tự do, không thêm việc vào mỗi ngày.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Page, QuizRunner, SaveButton, SpeakButton, useStopwatch } from '../components';
import { go, useApp } from '../lib/app-context';
import { linksOfKanji, linksOfWord, moreExamples, useExtra } from '../lib/extra';
import { counterQuiz, homophoneQuiz, kanjiAlikeQuiz, kanjiSoundQuiz, lifeQuiz, multiQuiz, nuanceQuiz, pairQuiz, paraphraseQuiz, phraseQuiz, setQuiz, wordsQuiz } from '../lib/extra-quiz';
import type { AlikeGroup, ExtraFile, LifeScene, Line, VerbPair, Word3 } from '../lib/extra-types';
import type { Mcq } from '../lib/quiz';
import { addStudySeconds } from '../lib/progress';
import { withRuby } from '../lib/ruby';
import { Ja, Mixed, plain } from '../lib/text';
import { onSpeaking, speak, stopSpeaking } from '../lib/tts';
import type { Kanji, Vocab } from '../lib/types';

// ----- Mảnh dùng chung -----

function Loading({ failed, retry }: { failed: boolean; retry: () => void }) {
  return failed ? (
    <div className="empty">
      <p>Chưa tải được phần này. Lần đầu mở cần có mạng.</p>
      <button className="btn" onClick={retry}>Tải lại</button>
    </div>
  ) : (
    <p className="muted small">Đang mở…</p>
  );
}

function Sentence({ ja, vi }: { ja: string; vi: string }) {
  const { settings } = useApp();
  return (
    <div className="example">
      <div className="row center-v">
        <Ja text={ja} furigana={settings.furigana} className="grow" />
        <SpeakButton text={ja} />
      </div>
      <div className="muted small">{vi}</div>
    </div>
  );
}

function Tips({ list }: { list: (string | undefined)[] }) {
  const { settings } = useApp();
  const tips = list.filter((t): t is string => !!t);
  return tips.length ? (
    <div className="tips">
      {tips.map((t) => (
        <p key={t}>
          <Mixed text={t} furigana={settings.furigana} />
        </p>
      ))}
    </div>
  ) : null;
}

/** Cặp tự động từ, tha động từ: loa đọc câu ví dụ, nghe luôn được trợ từ が hay を. */
function Pair({ p }: { p: VerbPair }) {
  const { settings } = useApp();
  return (
    <div className="card pair">
      {([[p.self, p.selfEx], [p.act, p.actEx]] as const).map(([w, ex], i) => (
        <div key={i}>
          <div className="row center-v">
            <Ja text={withRuby(w[0], w[1])} className="big grow" />
            <SpeakButton text={ex[0]} />
          </div>
          <Ja text={ex[0]} furigana={settings.furigana} />
          <div className="muted small">{ex[1]}</div>
        </div>
      ))}
    </div>
  );
}

function WordRows({ words }: { words: Word3[] }) {
  return (
    <ul className="list">
      {words.map(([w, r, m]) => (
        <li key={w + r} className="plain">
          <span className="grow">
            <span className="ja" lang="ja">{w === r ? w : `${w}（${r}）`}</span>
            <span className="small muted hit-sub">{m}</span>
          </span>
          <SpeakButton text={r} />
          <SaveButton word={{ word: w, reading: r, meaning: m }} />
        </li>
      ))}
    </ul>
  );
}

/** Một dòng từ + nghĩa, chạm để mở ví dụ. */
function Entry({ head, sub, children }: { head: ReactNode; sub: ReactNode; children: ReactNode }) {
  return (
    <details className="entry">
      <summary>
        <span className="ja" lang="ja">{head}</span>
        <span className="small muted">{sub}</span>
      </summary>
      <div className="entry-in">{children}</div>
    </details>
  );
}

const TABS_KEY = 'extra-tab-';
/** Tab nhớ khi chuyển sang mục khác trong cùng danh sách. */
function useTab(key: string, tabs: [string, string][]) {
  const [on, setOn] = useState(() => sessionStorage.getItem(TABS_KEY + key) ?? tabs[0][0]);
  const cur = tabs.some(([id]) => id === on) ? on : tabs[0][0];
  const bar = (
    <div className="tabs">
      {tabs.map(([id, label]) => (
        <button key={id} className={cur === id ? 'on' : ''} onClick={() => (setOn(id), sessionStorage.setItem(TABS_KEY + key, id))}>
          {label}
        </button>
      ))}
    </div>
  );
  return [cur, bar] as const;
}

/** Trang xem có nút luyện: bấm thì cả trang đổi thành câu hỏi, xong thì quay lại. */
function Study({ title, back, make, label = 'Thử nhớ', children }: { title: string; back: string; make?: () => Mcq[]; label?: string; children: ReactNode }) {
  const [run, setRun] = useState<{ key: number; qs: Mcq[]; done?: boolean } | null>(null);
  const start = () => {
    stopSpeaking();
    setRun((r) => ({ key: (r?.key ?? 0) + 1, qs: make!() }));
  };
  if (run)
    return (
      <Page title={title} back={back} right={!run.done && <button className="btn small" onClick={() => setRun(null)}>Xem lại bài</button>}>
        <Round key={run.key} qs={run.qs} onDone={() => setRun({ ...run, done: true })} />
        {run.done && (
          <div className="row end-actions">
            <button className="btn grow" onClick={() => setRun(null)}>Xem lại bài</button>
            <button className="btn primary grow" onClick={start}>Làm lượt nữa</button>
          </div>
        )}
      </Page>
    );
  return (
    <Page title={title} back={back} right={make && <button className="btn primary small" onClick={start}>{label}</button>}>
      {children}
    </Page>
  );
}

function Round({ qs, onDone }: { qs: Mcq[]; onDone: () => void }) {
  const clock = useStopwatch();
  return <QuizRunner questions={qs} title="Thử nhớ" onFinish={() => (onDone(), void addStudySeconds(clock.get()))} />;
}

// ----- Đời sống -----

export function LifeList({ sel }: { sel: string }) {
  const { x, failed, retry } = useExtra();
  return (
    <Page title="Đời sống" back="/more">
      {!x && <Loading failed={failed} retry={retry} />}
      {Object.entries(Object.groupBy(x?.life ?? [], (s) => s.group)).map(([group, list]) => (
        <section key={group}>
          <h3>{group}</h3>
          <ul className="list cols">
            {list!.map((s) => (
              <li key={s.id} className={sel === `/life/${s.id}` ? 'sel' : ''} onClick={() => go(`/life/${s.id}`)}>
                <span className="life-icon" aria-hidden="true">{s.icon}</span>
                <span className="grow">
                  {s.vi}
                  <span className="ja small muted hit-sub" lang="ja">{s.ja}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Page>
  );
}

export function LifeDetail({ id }: { id: string }) {
  const { x, failed, retry } = useExtra();
  const [tab, bar] = useTab('life', [['say', 'Câu cần dùng'], ['talk', 'Hội thoại'], ['words', 'Từ vựng']]);
  const s = x?.life.find((l) => l.id === id);
  if (!s) return <Page title="Đời sống" back="/life">{x ? 'Không có tình huống này.' : <Loading failed={failed} retry={retry} />}</Page>;
  return (
    <Study title={`${s.icon} ${s.vi}`} back="/life" make={() => lifeQuiz(s)}>
      {bar}
      {tab === 'say' && (
        <>
          <div className="cards2">
            <section>
              <h3>Bạn nói</h3>
              <Lines lines={s.say} />
            </section>
            {s.hear.length > 0 && (
              <section>
                <h3>Bạn sẽ nghe</h3>
                <Lines lines={s.hear} />
              </section>
            )}
          </div>
          <Tips list={s.tips} />
        </>
      )}
      {tab === 'talk' && <Talk s={s} />}
      {tab === 'words' && <WordRows words={s.words} />}
    </Study>
  );
}

function Lines({ lines }: { lines: Line[] }) {
  return (
    <div className="card lines">
      {lines.map(([ja, vi]) => <Sentence key={ja} ja={ja} vi={vi} />)}
    </div>
  );
}

/** Hội thoại dạng tin nhắn: nghe cả đoạn hoặc từng lượt, lượt đang đọc được tô sáng. */
function Talk({ s }: { s: LifeScene }) {
  const { settings } = useApp();
  const [line, setLine] = useState(-1);
  useEffect(() => {
    const off = onSpeaking((who, n) => setLine(who === null ? -1 : n));
    return () => (off(), stopSpeaking());
  }, []);
  const people = useMemo(() => [...new Set(s.talk.map((t) => t[0]))], [s]);
  // giọng đọc: người đầu giọng nữ, người sau giọng nam, để dễ phân biệt
  const audio = useMemo(() => s.talk.map(([who, ja]) => `${['女', '男', '女2'][people.indexOf(who)] ?? '男2'}：${plain(ja)}`).join('\n'), [s, people]);
  return (
    <>
      <div className="audio-row">
        {line >= 0 ? (
          <button className="btn grow" onClick={stopSpeaking}>■ Dừng</button>
        ) : (
          <button className="btn primary grow" onClick={() => speak(audio, settings.ttsRate)}>▶ Nghe cả đoạn</button>
        )}
        <button className="btn grow" onClick={() => speak(audio, 0.75)}>▶ Nghe chậm</button>
      </div>
      <div className="chat talk">
        {s.talk.map(([who, ja, vi], i) => (
          <div key={i} className={`chat-row ${people.indexOf(who) % 2 ? 'right' : ''} ${line === i ? 'on' : ''}`}>
            <div className="chat-bubble">
              <small className="muted ja" lang="ja">{who}</small>
              <Ja text={ja} furigana={settings.furigana} />
              <small className="muted">{vi}</small>
            </div>
            <button className="btn icon ghost" aria-label={`Nghe lượt ${i + 1}`} onClick={() => speak(audio, settings.ttsRate, { from: i, only: true })}>
              🔊
            </button>
          </div>
        ))}
      </div>
    </>
  );
}

// ----- Dễ nhầm -----

const ALIKE_TABS: [string, string][] = [['w', 'Từ gần nghĩa'], ['h', 'Đồng âm'], ['p', 'Ngữ pháp'], ['k', 'Kanji']];
const LEVELS = ['N4', 'N3', 'N2', 'N1'];

export function AlikeList({ sel }: { sel: string }) {
  const { settings } = useApp();
  const { x, failed, retry } = useExtra();
  const [tab, bar] = useTab('alike', ALIKE_TABS);
  const groups = x && (tab === 'w' ? x.words : tab === 'h' ? x.homophones : tab === 'p' ? x.patterns : []);
  // cấp đang học đứng đầu
  const levels = [settings.level as string, ...LEVELS.filter((l) => l !== settings.level)];
  const row = (id: string, title: ReactNode, sub: string) => (
    <li key={id} className={sel === `/alike/${id}` ? 'sel' : ''} onClick={() => go(`/alike/${id}`)}>
      <span className="grow">
        {title}
        <span className="ja small muted hit-sub" lang="ja">{sub}</span>
      </span>
    </li>
  );
  return (
    <Page title="Dễ nhầm" back="/more">
      {bar}
      {!x && <Loading failed={failed} retry={retry} />}
      {x && tab === 'k' && (
        <>
          <section className="lazy">
            <h3>Nhìn giống nhau</h3>
            <ul className="list cols">{x.kanjiAlike.map((g, i) => row(`k${i}`, <span className="ja big" lang="ja">{g.items.map((it) => it[0]).join('　')}</span>, g.items.map((it) => it[1]).join('・')))}</ul>
          </section>
          <section className="lazy">
            <h3>Cùng bộ phận, cùng âm</h3>
            <ul className="list cols">{x.kanjiSound.map((g, i) => row(`s${i}`, <span className="ja big" lang="ja">{g.chars.join('　')}</span>, `${g.part} → ${g.on}`))}</ul>
          </section>
        </>
      )}
      {levels.map((lv) => {
        const list = groups?.filter((g) => g.level === lv);
        return list?.length ? (
          <section key={lv}>
            <h3>{lv}</h3>
            <ul className="list cols">
              {list.map((g) => (g.id[0] === 'w' ? row(g.id, g.title, names(g)) : g.id[0] === 'h' ? row(g.id, <span className="ja" lang="ja">{g.title}</span>, names(g)) : row(g.id, <Title t={g.title} />, '')))}
            </ul>
          </section>
        ) : null;
      })}
    </Page>
  );
}

/** Tên các mục trong nhóm; hai mục viết giống nhau (開く・開く) thì kèm cách đọc. */
const names = (g: AlikeGroup) => g.items.map((i) => (i.r && g.items.some((o) => o !== i && o.w === i.w) ? `${i.w}（${i.r}）` : i.w)).join('・');

/** "Kết cục: 末に・あげく" → tên nhóm, rồi các mẫu ở dòng dưới. */
function Title({ t }: { t: string }) {
  const [a, b] = t.split(/: (.*)/);
  return b ? (
    <>
      {a}
      <span className="ja small muted hit-sub" lang="ja">{b}</span>
    </>
  ) : (
    <>{a}</>
  );
}

export function AlikeDetail({ id }: { id: string }) {
  const { store } = useApp();
  const { x, failed, retry } = useExtra();
  const n = Number(id.slice(1));
  const back = '/alike';
  if (!x) return <Page title="Dễ nhầm" back={back}><Loading failed={failed} retry={retry} /></Page>;

  if (id[0] === 'k' && x.kanjiAlike[n]) {
    const g = x.kanjiAlike[n];
    return (
      <Study key={id} title={g.items.map((i) => i[0]).join(' ')} back={back} label="Thử phân biệt" make={() => kanjiAlikeQuiz(g)}>
        <div className="alike-kanji">
          {g.items.map(([c, w, r, m]) => {
            const k = [...store.kanji.values()].find((e) => e.char === c);
            return (
              <div key={c} className="card" role={k ? 'link' : undefined} onClick={() => k && go(`/kanji/${k.id}`)}>
                <span className="ja huge" lang="ja">{c}</span>
                {x.hv[c] && <span className="hanviet small">{x.hv[c]}</span>}
                <Ja text={withRuby(w, r)} className="big" />
                <span className="small muted">{m}</span>
                <SpeakButton text={r} />
              </div>
            );
          })}
        </div>
        <Tips list={[g.tip]} />
      </Study>
    );
  }
  if (id[0] === 's' && x.kanjiSound[n]) {
    const g = x.kanjiSound[n];
    const find = (c: string) => [...store.kanji.values()].find((e) => e.char === c);
    return (
      <Study key={id} title={`${g.part} → ${g.on}`} back={back} label="Thử 5 nhóm" make={() => soundRound(x, n, (c) => find(c)?.on ?? [])}>
        <p className="muted">Các chữ có phần {g.part} thường đọc âm On là {g.on}. Gặp chữ lạ có phần này thì đoán âm được ngay.</p>
        <div className="row wrap">
          {g.chars.map((c) => {
            const k = find(c);
            return k ? (
              <a key={c} className="chip big ja" href={`#/kanji/${k.id}`}>{c} <small>{x.hv[c]}</small></a>
            ) : (
              <span key={c} className="chip big ja">{c} <small>{x.hv[c]}</small></span>
            );
          })}
        </div>
        <Tips list={[g.other && `Ngoại lệ: ${g.other}`]} />
      </Study>
    );
  }

  const g = [...x.words, ...x.patterns, ...x.homophones].find((q) => q.id === id);
  if (!g) return <Page title="Dễ nhầm" back={back}>Không có nhóm này.</Page>;
  const lessons = g.id[0] === 'p' ? [...store.grammar.values(), ...x.grammar].filter((m) => x.compare[m.id]?.includes(g.id)) : [];
  return (
    <Study key={id} title={g.title.split(':')[0]} back={back} label="Thử phân biệt" make={() => (g.id[0] === 'h' ? homophoneQuiz(g) : nuanceQuiz(g))}>
      <AlikeCards g={g} />
      <Tips list={[g.tip]} />
      {lessons.length > 0 && (
        <>
          <h3>Xem kỹ từng mẫu</h3>
          <div className="row wrap">
            {lessons.map((m) => (
              <a key={m.id} className="chip ja small" href={`#/grammar/${m.id}`}>{m.pattern}</a>
            ))}
          </div>
        </>
      )}
    </Study>
  );
}

/** Luyện âm theo nhóm: nhóm đang xem rồi tới bốn nhóm ngẫu nhiên khác. */
function soundRound(x: ExtraFile, n: number, onOf: (c: string) => string[]): Mcq[] {
  const rest = x.kanjiSound.map((_, i) => i).filter((i) => i !== n).sort(() => Math.random() - 0.5).slice(0, 4);
  return [n, ...rest].flatMap((i) => kanjiSoundQuiz(x.kanjiSound[i], x.kanjiSound, onOf));
}

function AlikeCards({ g }: { g: AlikeGroup }) {
  return (
    <div className="alike">
      {g.items.map((i) => (
        <div key={i.w + i.r + i.note} className="card">
          <div className="row center-v">
            <Ja text={i.r ? withRuby(i.w, i.r) : i.w} className="big grow" />
            {i.r && <SpeakButton text={i.r} />}
          </div>
          <div className="sense">{i.note}</div>
          <Sentence ja={i.ja} vi={i.vi} />
        </div>
      ))}
    </div>
  );
}

// ----- Bộ từ -----

/** Các bộ ngoài 8 bộ có dạng "từ – nghĩa – câu". */
const OTHER_SETS: Record<string, { title: string; note: string; count: (x: ExtraFile) => string }> = {
  'cap-dong-tu': { title: 'Cặp tự động từ, tha động từ', note: 'Cửa tự mở hay ai đó mở cửa', count: (x) => `${x.verbPairs.length} cặp` },
  'cum-tu': { title: 'Cụm đi cùng nhau', note: 'Học cả cụm thì nói tự nhiên và đọc nhanh', count: (x) => `${x.phrases.reduce((n, g) => n + g.items.length, 0)} cụm` },
  'cach-noi': { title: 'Cách nói tương đương', note: 'Đúng dạng câu “chọn cách nói gần nghĩa” trong đề', count: (x) => `${x.paraphrase.reduce((n, g) => n + g.items.length, 0)} từ` },
  'nhieu-nghia': { title: 'Một từ nhiều nghĩa', note: 'かける, 取る, つく… đổi nghĩa theo câu', count: (x) => `${x.multi.length} từ` },
  'tien-hau-to': { title: 'Tiền tố, hậu tố', note: 'Biết 不, 再, 化, 的 là đoán được hàng trăm từ', count: (x) => `${x.affix.length} mảnh` },
  'cach-dem': { title: 'Cách đếm', note: 'Một cái, ba con, sáu tầng đọc thế nào', count: (x) => `${x.counters.length} đơn vị` },
  'kinh-ngu': { title: 'Kính ngữ theo cặp', note: 'Một động từ, hai cách nói: nâng người khác, hạ mình', count: (x) => `${x.keigo.length} động từ` }
};

export function SetsList({ sel }: { sel: string }) {
  const { x, failed, retry } = useExtra();
  const row = (id: string, title: string, note: string, count: string) => (
    <li key={id} className={sel === `/sets/${id}` ? 'sel' : ''} onClick={() => go(`/sets/${id}`)}>
      <span className="grow">
        {title}
        <span className="small muted hit-sub">{note}</span>
      </span>
      <span className="small muted nowrap">{count}</span>
    </li>
  );
  return (
    <Page title="Bộ từ" back="/more">
      {!x && <Loading failed={failed} retry={retry} />}
      {x && (
        <ul className="list">
          {Object.entries(OTHER_SETS).map(([id, s]) => row(id, s.title, s.note, s.count(x)))}
          {x.sets.map((s) => row(s.id, s.title, s.note, `${s.items.length} mục`))}
        </ul>
      )}
    </Page>
  );
}

export function SetDetail({ id }: { id: string }) {
  const { settings } = useApp();
  const { x, failed, retry } = useExtra();
  const back = '/sets';
  if (!x) return <Page title="Bộ từ" back={back}><Loading failed={failed} retry={retry} /></Page>;
  const set = x.sets.find((s) => s.id === id);
  if (set)
    return (
      // từ nối câu có nhiều từ gần như cùng nghĩa, hỏi nghĩa rời thì mơ hồ nên chỉ để xem
      <Study title={set.title} back={back} make={id === 'tu-noi' ? undefined : () => setQuiz(id, set.items)}>
        <div className="entries">
          {set.items.map(([w, r, m, ja, vi]) => (
            <Entry key={w + r} head={!r || w === r ? w : <Ja text={withRuby(w, r)} />} sub={m}>
              <Sentence ja={ja} vi={vi} />
            </Entry>
          ))}
        </div>
      </Study>
    );
  const other = OTHER_SETS[id];
  if (!other) return <Page title="Bộ từ" back={back}>Không có bộ này.</Page>;
  const make: Record<string, () => Mcq[]> = {
    'cap-dong-tu': () => pairQuiz(x.verbPairs),
    'cum-tu': () => mix(x.phrases.map((g) => phraseQuiz(g, 2))),
    'cach-noi': () => mix(x.paraphrase.map((g) => paraphraseQuiz(g.items, 2))),
    'nhieu-nghia': () => multiQuiz(x.multi),
    'tien-hau-to': () => wordsQuiz(x.affix.flatMap((a) => a.words)),
    'cach-dem': () => counterQuiz(x.counters)
  };
  return (
    <Study title={other.title} back={back} make={make[id]}>
      {id === 'cap-dong-tu' && (
        <>
          <p className="muted small">Bên trái: việc tự xảy ra, đi với が. Bên phải: có người làm, đi với を.</p>
          <div className="pairs">
            {x.verbPairs.map((p) => <Pair key={p.self[0] + p.act[0]} p={p} />)}
          </div>
        </>
      )}
      {id === 'cum-tu' &&
        x.phrases.map((g) => (
          <section key={g.title}>
            <h3>{g.title}</h3>
            <div className="entries">
              {g.items.map(([c, m, ja, vi]) => <Entry key={c} head={<Ja text={c} furigana={settings.furigana} />} sub={m}><Sentence ja={ja} vi={vi} /></Entry>)}
            </div>
          </section>
        ))}
      {id === 'cach-noi' &&
        x.paraphrase.map((g) => (
          <section key={g.title}>
            <h3>{g.title}</h3>
            <div className="entries">
              {g.items.map((i) => (
                <Entry key={i.w} head={<Ja text={withRuby(i.w, i.r)} />} sub={<>≈ <Ja text={i.same} furigana={settings.furigana} /></>}>
                  <div className="sense">{i.vi}</div>
                  <Sentence ja={i.ex[0]} vi={i.ex[1]} />
                </Entry>
              ))}
            </div>
          </section>
        ))}
      {id === 'nhieu-nghia' && (
        <div className="entries">
          {x.multi.map((m) => (
            <Entry key={m.w + m.r} head={<Ja text={withRuby(m.w, m.r)} />} sub={m.uses.map((u) => u[0]).join(' · ')}>
              {m.uses.map(([vi, ja, line]) => (
                <div key={ja}>
                  <div className="sense">{vi}</div>
                  <Sentence ja={ja} vi={line} />
                </div>
              ))}
            </Entry>
          ))}
        </div>
      )}
      {id === 'tien-hau-to' && (
        <div className="entries">
          {x.affix.map((a) => (
            <Entry key={a.form + a.reading} head={`${a.form}（${a.reading}）`} sub={a.vi}>
              <WordRows words={a.words} />
            </Entry>
          ))}
        </div>
      )}
      {id === 'cach-dem' && (
        <div className="entries">
          {x.counters.map((c) => (
            <Entry key={c.unit} head={c.unit} sub={c.use}>
              <div className="counts">
                {[...c.reads, c.ask].map(([r, odd], i) => (
                  <button key={i} className={`count ${odd ? 'odd' : ''}`} onClick={() => speak(r, settings.ttsRate)}>
                    <small>{i < 10 ? i + 1 : '?'}</small>
                    <span className="ja" lang="ja">{r}</span>
                  </button>
                ))}
              </div>
              {c.note && <p className="small muted"><Mixed text={c.note} furigana={settings.furigana} /></p>}
              <Sentence ja={c.ex[0]} vi={c.ex[1]} />
            </Entry>
          ))}
        </div>
      )}
      {id === 'kinh-ngu' && (
        <>
          <div className="entries">
            {x.keigo.map((k) => (
              <Entry key={k.word[0]} head={<Ja text={withRuby(k.word[0], k.word[1])} />} sub={k.word[2]}>
                {k.up && (
                  <>
                    <div className="sense">Người khác làm: <Ja text={k.up} furigana={settings.furigana} /></div>
                    {k.upEx && <Sentence ja={k.upEx[0]} vi={k.upEx[1]} />}
                  </>
                )}
                {k.down && (
                  <>
                    <div className="sense">Mình làm: <Ja text={k.down} furigana={settings.furigana} /></div>
                    {k.downEx && <Sentence ja={k.downEx[0]} vi={k.downEx[1]} />}
                  </>
                )}
              </Entry>
            ))}
          </div>
          <button className="btn block" onClick={() => go('/verbs')}>Luyện kính ngữ</button>
        </>
      )}
    </Study>
  );
}
const mix = (lists: Mcq[][]) => lists.flat().sort(() => Math.random() - 0.5).slice(0, 8);

// ----- Theo tháng -----

export function MonthsPage() {
  const { today, settings } = useApp();
  const { x, failed, retry } = useExtra();
  const [m, setM] = useState(() => Number(today.slice(5, 7)));
  const cur = x?.months.find((q) => q.month === m);
  if (!x || !cur) return <Page title="Nhật theo tháng" back="/more"><Loading failed={failed} retry={retry} /></Page>;
  return (
    <Study key={m} title={cur.vi} back="/more" make={() => wordsQuiz(cur.words, 6)}>
      <div className="months">
        {x.months.map((q) => (
          <button key={q.month} className={q.month === m ? 'on' : ''} aria-label={q.vi} onClick={() => setM(q.month)}>
            {q.month}
          </button>
        ))}
      </div>
      <p className="muted small">
        Tên cổ: <Ja text={cur.old} furigana={settings.furigana} />
      </p>
      <div className="cards2">
        <section>
          <h3>Ngày đáng nhớ</h3>
          <ul className="list">
            {[...cur.days, ...cur.events].map(([d, ja, vi], i) => (
              <li key={d + ja} className="plain">
                <span className="grow">
                  <Ja text={ja} furigana={settings.furigana} />
                  <span className="small muted hit-sub">{d} · {vi}</span>
                </span>
                {i < cur.days.length && <span className="tag">nghỉ lễ</span>}
                <SpeakButton text={ja} />
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3>Từ của tháng</h3>
          <WordRows words={cur.words} />
        </section>
      </div>
      <h3>Câu hay dùng</h3>
      <Lines lines={cur.say} />
      <Tips list={cur.tips} />
    </Study>
  );
}

// ----- Phần nối vào trang chi tiết -----

/** Trang từ vựng: các nghĩa, cặp động từ, cụm hay đi cùng, nhóm dễ nhầm, câu khác có từ này. */
export function VocabMore({ v }: { v: Vocab }) {
  const { store, settings } = useApp();
  const { x } = useExtra();
  const links = useMemo(() => x && linksOfWord(x, v.word, v.reading), [x, v]);
  const lines = useMemo(() => (x ? moreExamples(x, store, v.id) : []), [x, store, v]);
  if (!links) return null;
  const { groups, pairs, phrases, same, multi } = links;
  return (
    <>
      {lines.length > 0 && (
        <>
          <h3>Câu khác có từ này</h3>
          <Lines lines={lines} />
        </>
      )}
      {multi && (
        <>
          <h3>Các nghĩa hay gặp</h3>
          <div className="card lines">
            {multi.uses.map(([vi, ja, line]) => (
              <div key={ja}>
                <div className="sense">{vi}</div>
                <Sentence ja={ja} vi={line} />
              </div>
            ))}
          </div>
        </>
      )}
      {pairs.map((p) => (
        <div key={p.self[0] + p.act[0]}>
          <h3>Tự động từ và tha động từ</h3>
          <Pair p={p} />
        </div>
      ))}
      {phrases.length > 0 && (
        <>
          <h3>Cụm hay gặp</h3>
          <div className="entries">
            {phrases.map(([c, m, ja, vi]) => <Entry key={c} head={<Ja text={c} furigana={settings.furigana} />} sub={m}><Sentence ja={ja} vi={vi} /></Entry>)}
          </div>
        </>
      )}
      {same.length > 0 && (
        <>
          <h3>Cách nói tương đương</h3>
          <div className="card lines">
            {same.map((s) => (
              <div key={s.w}>
                <Ja text={s.same} furigana={settings.furigana} />
                <Sentence ja={s.ex[0]} vi={s.ex[1]} />
              </div>
            ))}
          </div>
        </>
      )}
      {groups.length > 0 && (
        <>
          <h3>Dễ nhầm với</h3>
          <ul className="list">
            {groups.map((g) => (
              <li key={g.id} onClick={() => go(`/alike/${g.id}`)}>
                <span className="grow">
                  <span className="ja" lang="ja">{names(g)}</span>
                  <span className="small muted hit-sub">{g.id[0] === 'h' ? 'cùng cách đọc, khác nghĩa' : g.title}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

/** Trang Kanji: từ ví dụ cho chữ chưa có từ trong giáo trình, chữ nhìn giống, chữ cùng âm. */
export function KanjiMore({ k }: { k: Kanji }) {
  const { x } = useExtra();
  if (!x) return null;
  const { alike, sound } = linksOfKanji(x, k.char);
  const words = x.kanjiWords[k.char];
  return (
    <>
      {words && (
        <>
          <h3>Từ có chữ này</h3>
          <WordRows words={words} />
        </>
      )}
      {alike.length + sound.length > 0 && (
        <>
          <h3>Dễ nhầm, dễ nhớ cùng</h3>
          <ul className="list">
            {alike.map(([i, g]) => (
              <li key={`k${i}`} onClick={() => go(`/alike/k${i}`)}>
                <span className="grow">
                  <span className="ja big" lang="ja">{g.items.map((it) => it[0]).join('　')}</span>
                  <span className="small muted hit-sub">nhìn giống nhau</span>
                </span>
              </li>
            ))}
            {sound.map(([i, g]) => (
              <li key={`s${i}`} onClick={() => go(`/alike/s${i}`)}>
                <span className="grow">
                  <span className="ja big" lang="ja">{g.chars.join('　')}</span>
                  <span className="small muted hit-sub">cùng phần {g.part}, cùng âm {g.on}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

/** Trang ngữ pháp: các nhóm so sánh có mẫu này. */
export function CompareLinks({ id }: { id: string }) {
  const { x } = useExtra();
  const groups = x?.patterns.filter((g) => x.compare[id]?.includes(g.id)) ?? [];
  return groups.length ? (
    <>
      <h3>So sánh với mẫu gần nghĩa</h3>
      <ul className="list">
        {groups.map((g) => (
          <li key={g.id} onClick={() => go(`/alike/${g.id}`)}>
            <span className="grow"><Title t={g.title} /></span>
          </li>
        ))}
      </ul>
    </>
  ) : null;
}
