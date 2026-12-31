// Thư viện: danh sách từ vựng, Kanji (F-14), tra cứu (F-15).
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { DraftTag, Empty, Page, SaveButton, SpeakButton } from '../components';
import { go, useApp } from '../lib/app-context';
import { COURSE_LEVELS, isBasic, N5_UNITS } from '../lib/course';
import { db } from '../lib/db';
import { isMature } from '../lib/fsrs';
import { loadLite, type Lite } from '../lib/lite';
import { introduce } from '../lib/progress';
import { clearRecent, recentSearches, rememberSearch, useSaved } from '../lib/saved';
import { search, type WordHit } from '../lib/search';
import { looksLikeSentence, segment } from '../lib/segment';
import { useExtra } from '../lib/extra';
import { KanjiMore, VocabMore } from './extra';
import { VocabBack } from './srs';
import type { Vocab } from '../lib/types';
import { StrokeWriter } from '../visuals';

/** Kho học và các công cụ luyện thêm, ngoài giáo trình. */
export function MorePage() {
  const { store } = useApp();
  const mistakes = useLiveQuery(() => db.mistakes.count(), []);
  const groups: { title: string; items: [string, string, string, string][] }[] = [
    { title: 'Kho học', items: [
    ['語', 'Từ vựng', `${store.vocab.size} từ`, '/vocab'],
    ['字', 'Kanji', `${store.kanji.size} chữ`, '/kanji'],
    ['文', 'Ngữ pháp', `${store.grammar.size} mẫu`, '/grammar'],
    ['読', 'Đọc hiểu', `${store.reading.size} bài`, '/reading']
    ] },
    { title: 'Kho mở rộng', items: [
    ['暮', 'Đời sống', 'đi chợ, đi khám, đi làm', '/life'],
    ['似', 'Dễ nhầm', 'từ, mẫu câu, chữ giống nhau', '/alike'],
    ['集', 'Bộ từ', 'từ láy, thành ngữ, cách đếm', '/sets'],
    ['月', 'Theo tháng', 'lễ và từ của tháng này', '/months']
    ] },
    { title: 'Ôn lại', items: [
    ['弱', 'Điểm yếu', 'dạng hay sai, từ hay quên', '/weak'],
    ['✗', 'Sổ lỗi sai', `${mistakes ?? 0} mục`, '/mistakes'],
    ['↻', 'Ôn thẻ đến hạn', 'ngoài phiên học', '/review'],
    ['聴', 'Nghe rảnh tay', 'từ đã học, tự chạy', '/listen']
    ] },
    { title: 'Luyện tập', items: [
    ['書', 'Viết Kanji', 'app chấm từng nét', '/write'],
    ['活', 'Chia động từ', 'các thể và kính ngữ', '/verbs'],
    ['練', 'Luyện đề', 'từng dạng câu JLPT', '/drill'],
    ['試', 'Thi thử', 'đề JLPT đầy đủ và rút gọn', '/mock']
    ] }
  ];
  return (
    <Page title="Luyện thêm" back="/library" wide>
      <div className="tiles">
        {groups.map((g) => (
          <section key={g.title} className="tile-group">
            <h3>{g.title}</h3>
            {g.items.map(([icon, title, sub, to]) => (
              <button key={title} className="tile" onClick={() => go(to)}>
                <span className="tile-icon ja">{icon}</span>
                <b>{title}</b>
                <span className="small muted">{sub}</span>
              </button>
            ))}
          </section>
        ))}
      </div>
    </Page>
  );
}

function useCardMap() {
  return useLiveQuery(async () => {
    const m = new Map<string, 'new' | 'learning' | 'mature'>();
    for (const c of await db.cards.toArray()) {
      const cur = m.get(c.itemId);
      const s = isMature(c) ? 'mature' : 'learning';
      if (!cur || (cur === 'mature' && s === 'learning')) m.set(c.itemId, s);
    }
    return m;
  }, []);
}

const STATUS_VI = { learning: 'đang học', mature: 'đã thuộc', new: 'mới' };

/** Chọn cấp cho danh sách; nhớ lựa chọn khi quay lại từ trang chi tiết. */
export function useLevel(key: string) {
  const { settings } = useApp();
  const [level, setLevel] = useState<string>(() => sessionStorage.getItem(key) ?? settings.level);
  const tabs = (
    <div className="tabs">
      {COURSE_LEVELS.map((l) => (
        <button key={l} className={level === l ? 'on' : ''} onClick={() => (setLevel(l), sessionStorage.setItem(key, l))}>
          {l}
        </button>
      ))}
    </div>
  );
  return { level, tabs };
}

export function VocabList({ sel }: { sel: string }) {
  const { store, usable } = useApp();
  const cards = useCardMap();
  const { level, tabs } = useLevel('vocab-level');
  const groups = useMemo(() => {
    const byWeek = Object.values(Object.groupBy([...store.vocab.values()].filter((v) => v.jlpt === level && !v.unit), (v) => v.week)) as Vocab[][];
    if (!isBasic(level)) return byWeek.map((list, i) => ({ title: `Bài ${i + 1}`, list }));
    const units = (store.curriculum.basic ?? []).filter((u) => u.unit <= N5_UNITS === (level === 'N5'));
    return [
      ...units.map((u) => ({ title: `Bài ${u.unit} · ${u.vi}`, list: u.vocab.flatMap((id) => store.vocab.get(id) ?? []) })),
      ...byWeek.map((list, i) => ({ title: `Kính ngữ ${i + 1}`, list }))
    ];
  }, [store, level]);
  return (
    <Page title="Từ vựng" back="/more">
      {tabs}
      {groups.map(({ title, list }) => (
        <section key={title} className="lazy">
          <h3>{title}</h3>
          <ul className="list cols">
            {list.map((v) => (
              <li key={v.id} onClick={() => go(`/vocab/${v.id}`)} className={`${usable(v) ? '' : 'dim'} ${sel === `/vocab/${v.id}` ? 'sel' : ''}`}>
                <span className="ja">{v.word}</span>
                <span className="ja muted small">{v.reading}</span>
                <span className="grow small">{v.meaningVi[0]}</span>
                {cards?.get(v.id) && <span className={`tag ${cards.get(v.id)}`}>{STATUS_VI[cards.get(v.id)!]}</span>}
                <DraftTag reviewed={v.reviewed} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!store.vocab.size && <Empty>Chưa có dữ liệu.</Empty>}
    </Page>
  );
}

function AddToSrs({ kind, id }: { kind: 'vocab' | 'kanji'; id: string }) {
  const { store, settings } = useApp();
  const has = useLiveQuery(async () => (await db.cards.where('itemId').equals(id).count()) > 0, [id]);
  if (has === undefined) return null;
  return has ? (
    <span className="tag learning">trong lịch ôn</span>
  ) : (
    <button className="btn small" onClick={() => void introduce(store, settings, kind, id)}>
      + Thêm vào lịch ôn
    </button>
  );
}

export function VocabDetail({ id }: { id: string }) {
  const { store } = useApp();
  const v = store.vocab.get(id) ?? [...store.vocab.values()].find((x) => x.formerIds?.includes(id));
  if (!v) return <Page title="Không tìm thấy" back="/vocab">—</Page>;
  const kanji = v.kanji.map((ch) => [...store.kanji.values()].find((k) => k.char === ch)).filter(Boolean);
  return (
    <Page title={v.word} back="">
      <div className="card">
        <div className="row">
          <span className="tag">{v.jlpt}</span>
          {v.pos.map((p) => (
            <span key={p} className="tag">
              {p}
            </span>
          ))}
          <DraftTag reviewed={v.reviewed} />
          <span className="grow" />
          <AddToSrs kind="vocab" id={v.id} />
          <SaveButton word={{ word: v.word, reading: v.reading, meaning: v.meaningVi.join('; '), id: v.id }} />
        </div>
        <VocabBack v={v} />
        {v.variants?.length ? (
          <div className="small">
            Cách viết khác: <span className="ja">{v.variants.join('、')}</span>
          </div>
        ) : null}
        {v.meaningEn.length > 0 && <div className="small muted">EN: {v.meaningEn.join('; ')}</div>}
        <div className="small muted">Nguồn: {v.source}{v.license ? ` · ${v.license}` : ''}</div>
      </div>
      {kanji.length > 0 && (
        <>
          <h3>Kanji trong từ</h3>
          <div className="row wrap">
            {kanji.map((k) => (
              <a key={k!.id} className="chip big ja" href={`#/kanji/${k!.id}`}>
                {k!.char} <small>{k!.hanViet}</small>
              </a>
            ))}
          </div>
        </>
      )}
      <VocabMore v={v} />
    </Page>
  );
}

export function KanjiList({ sel }: { sel: string }) {
  const { store, usable } = useApp();
  const cards = useCardMap();
  const { level, tabs } = useLevel('kanji-level');
  return (
    <Page title="Kanji" back="/more">
      {tabs}
      <div className="kanji-grid">
        {[...store.kanji.values()].filter((k) => k.jlpt === level).map((k) => (
          <button key={k.id} className={`kanji-cell ${cards?.get(k.id) ?? ''} ${usable(k) ? '' : 'dim'} ${sel === `/kanji/${k.id}` ? 'sel' : ''}`} onClick={() => go(`/kanji/${k.id}`)}>
            <span className="ja">{k.char}</span>
            <small>{k.hanViet}</small>
          </button>
        ))}
      </div>
      {!store.kanji.size && <Empty>Chưa có dữ liệu.</Empty>}
    </Page>
  );
}

export function KanjiDetail({ id }: { id: string }) {
  const { store } = useApp();
  const [svgOk, setSvgOk] = useState(true);
  const k = store.kanji.get(id);
  if (!k) return <Page title="Không tìm thấy" back="/kanji">—</Page>;
  return (
    <Page title={`${k.char} – ${k.hanViet}`} back="">
      <div className="card kanji-detail">
        <div className="kanji-big ja">{k.char}</div>
        <div className="stack grow">
          <div className="hanviet">
            {k.hanViet} – {k.meaningVi}
          </div>
          <div>
            <b>On:</b> <span className="ja">{k.on.join('、') || '—'}</span>
          </div>
          <div>
            <b>Kun:</b> <span className="ja">{k.kun.join('、') || '—'}</span>
          </div>
          <div>
            {k.strokes} nét · {k.jlpt} <DraftTag reviewed={k.reviewed} />
          </div>
          <AddToSrs kind="kanji" id={k.id} />
        </div>
      </div>
      {k.strokeSvg && (
        <div className="row center-v">
          <h3 className="grow">Thứ tự nét</h3>
          <button className="btn small" onClick={() => go(`/write/${k.id}`)}>
            Luyện viết
          </button>
        </div>
      )}
      {!k.strokeSvg ? null : svgOk ? (
        <div className="stroke-row">
          <StrokeWriter k={k} size={150} />
          <img className="strokes" src={`./${k.strokeSvg}`} alt={`Thứ tự nét chữ ${k.char}`} onError={() => setSvgOk(false)} />
        </div>
      ) : (
        <p className="small muted">Chưa tải được hình nét. Lần đầu xem mỗi chữ cần có mạng.</p>
      )}
      {k.words.length > 0 && <h3>Từ ghép</h3>}
      <ul className={k.words.length ? 'list' : 'hidden'}>
        {k.words.map((wid) => {
          const v = store.vocab.get(wid);
          return v ? (
            <li key={wid} onClick={() => go(`/vocab/${wid}`)}>
              <span className="ja">{v.word}</span>
              <span className="ja muted">{v.reading}</span>
              <span className="grow small">{v.meaningVi.join('; ')}</span>
              <SpeakButton text={v.reading} />
            </li>
          ) : null;
        })}
      </ul>
      {!!k.basicWords?.length && (
        <>
          <h3>Từ cơ bản (N5–N4)</h3>
          <ul className="list">
            {k.basicWords.map((b) => (
              <li key={b.word}>
                <span className="ja">{b.word}</span>
                <span className="ja muted">{b.reading}</span>
                <span className="grow small">{b.meaningVi}</span>
                <SpeakButton text={b.reading} />
              </li>
            ))}
          </ul>
        </>
      )}
      <KanjiMore k={k} />
      <p className="small muted">Nguồn: {k.source} · {k.license}</p>
    </Page>
  );
}

const KIND = { vocab: 'Từ', kanji: 'Kanji', grammar: 'Ngữ pháp', life: 'Đời sống', dict: 'Từ' };
/** Ô tra cứu giữ nguyên khi mở một từ rồi quay lại. */
export const QUERY_KEY = 'search-q';

function HitRow({ h, surface, onOpen, sel }: { h: WordHit; surface?: string; onOpen: () => void; sel: string }) {
  const dict = h.kind === 'dict';
  const word = dict && !h.id.startsWith('kanji|') ? h.id.split('|')[0] : '';
  return (
    <li className={dict ? 'plain' : sel === `/${h.kind}/${h.id}` ? 'sel' : ''} onClick={() => (onOpen(), dict || go(`/${h.kind}/${h.id}`))}>
      <span className="tag">{h.kind === 'vocab' || dict ? (h.level ?? 'Từ') : KIND[h.kind]}</span>
      <span className="grow">
        <span className="ja" lang="ja">{h.title}</span>
        {surface && !h.title.startsWith(surface) && <span className="ja small muted" lang="ja"> ← {surface}</span>}
        <span className="small muted hit-sub">
          {h.en && <span className="kpop-tag">EN</span>} {h.sub}
        </span>
      </span>
      {h.reading && <SpeakButton text={h.reading} />}
      {word && <SaveButton word={{ word, reading: h.reading!, meaning: h.sub }} />}
    </li>
  );
}

export function SearchPage({ sel }: { sel: string }) {
  const { store } = useApp();
  const [q, setQuery] = useState(() => sessionStorage.getItem(QUERY_KEY) ?? '');
  const [lite, setLite] = useState<Lite | null>(null);
  const [liteError, setLiteError] = useState(false);
  const [recent, setRecent] = useState(recentSearches);
  const saved = useSaved();
  const input = useRef<HTMLInputElement>(null);
  const setQ = (s: string) => (sessionStorage.setItem(QUERY_KEY, s), setQuery(s));
  useEffect(() => {
    loadLite().then(setLite, () => setLiteError(true));
  }, []);
  const { x } = useExtra();
  const dq = useDeferredValue(q);
  const hits = useMemo(() => search(store, dq, lite, x), [store, dq, lite, x]);
  // Dán cả câu: tách ra từng từ thay vì liệt kê chữ Kanji rời
  const words = useMemo(
    () => (looksLikeSentence(dq) && !hits.some((h) => h.score >= 80 && (h.kind === 'vocab' || h.kind === 'dict' || h.kind === 'grammar') && !h.id.startsWith('kanji|')) ? segment(store, dq, lite) : []),
    [store, dq, lite, hits]
  );
  const keep = () => (rememberSearch(q), setRecent(recentSearches()));
  const canPaste = !!navigator.clipboard?.readText;
  return (
    <Page title="Tra cứu">
      <div className="search-box">
        <input
          ref={input}
          className="search"
          autoFocus={!q}
          enterKeyHint="search"
          placeholder="Từ, nghĩa hoặc cả câu…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (keep(), e.currentTarget.blur())}
        />
        {q ? (
          <button className="btn ghost small" aria-label="Xóa ô tra cứu" onClick={() => (setQ(''), input.current?.focus())}>
            ✕
          </button>
        ) : (
          canPaste && (
            <button className="btn ghost small" onClick={() => void navigator.clipboard.readText().then((t) => t.trim() && setQ(t.trim().slice(0, 300)), () => input.current?.focus())}>
              Dán
            </button>
          )
        )}
      </div>
      {!q && (
        <p className="small muted">
          Ví dụ: đi · 行った · kankei · quan hệ. Dán cả câu để xem từng từ{lite ? '' : liteError ? ' (từ điển N5–N4 chưa tải được, cần có mạng lần đầu)' : ''}.
        </p>
      )}
      {!q && recent.length > 0 && (
        <>
          <div className="row center-v">
            <h3 className="grow">Tra gần đây</h3>
            <button className="btn ghost small" onClick={() => (clearRecent(), setRecent([]))}>
              Xóa
            </button>
          </div>
          <div className="row wrap">
            {recent.map((r) => (
              <button key={r} className="chip ja small" onClick={() => setQ(r)}>
                {r}
              </button>
            ))}
          </div>
        </>
      )}
      {!q && !!saved?.length && (
        <>
          <div className="row center-v">
            <h3 className="grow">Từ đã lưu</h3>
            <button className="btn ghost small" onClick={() => go('/listen')}>
              Nghe
            </button>
          </div>
          <ul className="list">
            {saved.map((s) => (
              <li key={s.word + s.reading} className={!s.id ? 'plain' : sel === `/vocab/${s.id}` ? 'sel' : ''} onClick={() => s.id && go(`/vocab/${s.id}`)}>
                <span className="grow">
                  <span className="ja" lang="ja">{s.word === s.reading ? s.word : `${s.word}（${s.reading}）`}</span>
                  <span className="small muted hit-sub">{s.meaning}</span>
                </span>
                <SpeakButton text={s.reading} />
                <SaveButton word={s} />
              </li>
            ))}
          </ul>
        </>
      )}
      {words.length > 1 && <h3>Các từ trong câu</h3>}
      <ul className="list">
        {words.length > 1
          ? words.map((t) => <HitRow key={t.hit.id} h={t.hit} surface={t.surface} onOpen={() => {}} sel={sel} />)
          : hits.map((h) => <HitRow key={h.kind + h.id} h={h} onOpen={keep} sel={sel} />)}
      </ul>
      {q && q === dq && (lite || liteError) && !hits.length && words.length < 2 && <Empty>Không tìm thấy “{q}”.</Empty>}
    </Page>
  );
}
