import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AppContext, type AppCtx } from './lib/app-context';
import { buildCourse, inLevel } from './lib/course';
import { checkForUpdate, loadContent, type ContentStore } from './lib/data-loader';
import { todayKey } from './lib/dates';
import { db } from './lib/db';
import { setFuzz } from './lib/fsrs';
import { accentVars, landmarkOf } from './lib/landmarks';
import { studyWeek, TOTAL_WEEKS, weekOf } from './lib/scheduler';
import { applyStartLevel, useSettings, type Settings } from './lib/settings';
import { AlikeDetail, AlikeList, LifeDetail, LifeList, MonthsPage, SetDetail, SetsList } from './modules/extra';
import { GrammarDetail, GrammarList } from './modules/grammar';
import { KanjiDetail, KanjiList, MorePage, SearchPage, VocabDetail, VocabList } from './modules/library';
import { LearnHome, LearnPage, LessonPage, LessonsPage } from './modules/lesson';
import { KanaPage } from './modules/kana';
import { MistakesPage } from './modules/mistakes';
import { KanjiPopup } from './lib/kanji-popup';
import { DrillPage } from './modules/drill';
import { MockPage } from './modules/mock';
import { VerbsPage } from './modules/verbs';
import { WeakPage } from './modules/weak';
import { WritePage } from './modules/write';
import { PlacesPage } from './modules/places';
import { ProgressPage } from './modules/progress';
import { ReadingList, ReadingPage } from './modules/reading';
import { SettingsPage } from './modules/settings';
import { ReviewPage } from './modules/srs';
import { ListenPage } from './modules/listen';
import { BlockRunner, StartPage, TodayPage } from './modules/today';
import { SlotPage, TEAM_SEEN, TeamPage } from './modules/team';
import { memberId } from './lib/member';
import { REPLACED } from './lib/team';
import { SLOTS } from './lib/team-logic';

setFuzz(true);

export function useHash() {
  const [h, setH] = useState(location.hash.slice(1) || '/');
  useEffect(() => {
    const f = () => {
      setH(location.hash.slice(1) || '/');
      window.scrollTo(0, 0);
    };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return h;
}

export function useToday() {
  const [t, setT] = useState(todayKey());
  useEffect(() => {
    const i = setInterval(() => setT(todayKey()), 60000);
    const v = () => document.visibilityState === 'visible' && setT(todayKey());
    document.addEventListener('visibilitychange', v);
    return () => (clearInterval(i), document.removeEventListener('visibilitychange', v));
  }, []);
  return t;
}

/** Đủ rộng (iPad ngang, laptop) thì hiện danh sách và chi tiết cạnh nhau. Khớp với mốc 1000px trong styles.css. */
function useWide() {
  const [wide, setWide] = useState(() => matchMedia('(min-width: 1000px)').matches);
  useEffect(() => {
    const m = matchMedia('(min-width: 1000px)');
    const f = () => setWide(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return wide;
}

/** Các mục có danh sách bên trái, chi tiết bên phải. */
const MASTERS: Record<string, { list: (p: { sel: string }) => ReactNode; detail?: (p: { id: string }) => ReactNode; icon: string; hint: string }> = {
  vocab: { list: VocabList, detail: VocabDetail, icon: '語', hint: 'Chọn một từ để xem nghĩa, ví dụ và Kanji.' },
  kanji: { list: KanjiList, detail: KanjiDetail, icon: '字', hint: 'Chọn một chữ để xem cách đọc, thứ tự nét và từ ghép.' },
  grammar: { list: GrammarList, detail: GrammarDetail, icon: '文', hint: 'Chọn một mẫu để xem cách nối, sắc thái và ví dụ.' },
  life: { list: LifeList, detail: LifeDetail, icon: '暮', hint: 'Chọn một tình huống để xem câu cần nói, câu sẽ nghe và hội thoại.' },
  alike: { list: AlikeList, detail: AlikeDetail, icon: '似', hint: 'Chọn một nhóm để xem khác nhau ở đâu.' },
  sets: { list: SetsList, detail: SetDetail, icon: '集', hint: 'Chọn một bộ để xem và luyện.' },
  search: { list: SearchPage, icon: '探', hint: 'Kết quả tra cứu mở ở đây, danh sách bên trái vẫn giữ nguyên.' }
};

/**
 * Máy hẹp: mỗi lúc một khung. Máy rộng: hai khung.
 * Đang ở danh sách nào thì khung trái giữ danh sách đó, kể cả khi khung phải mở sang mục khác (Kanji → từ ghép).
 */
function Split({ path, master, wide }: { path: string; master: string; wide: boolean }) {
  const [, a, id] = path.split('/');
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  const { list: List, hint, icon } = MASTERS[master];
  const Detail = MASTERS[a]?.detail;

  useEffect(() => {
    right.current?.scrollTo(0, 0);
    left.current?.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
  }, [path]);
  useEffect(() => {
    if (!wide) return;
    // ↑ ↓: chuyển mục trong danh sách
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const t = e.target as HTMLElement;
      if (t.closest?.('input, textarea, select') && !t.classList.contains('search')) return;
      const items = [...(left.current?.querySelectorAll<HTMLElement>('.list li:not(.plain), .kanji-cell') ?? [])];
      const next = items[items.findIndex((x) => x.classList.contains('sel')) + (e.key === 'ArrowDown' ? 1 : -1)];
      if (!next) return;
      e.preventDefault();
      next.click();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [wide]);

  return (
    <div className={`split ${wide ? 'two' : ''}`}>
      <div className="pane-list" ref={left}>
        {(wide || !id) && <List key={master} sel={path} />}
      </div>
      <div className={`pane-detail ${a === master ? 'same' : ''}`} ref={right}>
        {id && Detail ? (
          <div key={path}><Detail id={id} /></div>
        ) : (
          wide && (
            <div className="pane-empty">
              <span className="ja">{icon}</span>
              <p>{hint}</p>
            </div>
          )
        )}
      </div>
    </div>
  );
}

function Route({ path }: { path: string }) {
  const [, a, b] = path.split('/');
  switch (a) {
    case '':
      return <TodayPage />;
    case 'block':
      return <BlockRunner index={Number(b)} />;
    case 'start':
      return <StartPage />;
    case 'listen':
      return <ListenPage />;
    case 'review':
      return <ReviewPage />;
    case 'library':
      return <LearnHome />;
    case 'lessons':
      return <LessonsPage />;
    case 'lesson':
      return <LessonPage key={b} id={b} />;
    case 'kana':
      return <KanaPage />;
    case 'learn':
      return <LearnPage key={path} id={b} part={Number(path.split('/')[3]) || undefined} />;
    case 'more':
      return <MorePage />;
    case 'reading':
      return b ? <ReadingPage id={b} /> : <ReadingList />;
    case 'mistakes':
      return <MistakesPage />;
    case 'drill':
      return <DrillPage />;
    case 'mock':
      return <MockPage id={b} />;
    case 'verbs':
      return <VerbsPage />;
    case 'weak':
      return <WeakPage />;
    case 'write':
      return <WritePage key={b} id={b} />;
    case 'progress':
      return <ProgressPage />;
    case 'months':
      return <MonthsPage />;
    case 'places':
      return <PlacesPage />;
    case 'settings':
      return <SettingsPage />;
    case 'team':
      return Number(b) >= 1 && Number(b) <= SLOTS ? <SlotPage key={b} slot={Number(b)} /> : <TeamPage />;
    default:
      return <TodayPage />;
  }
}

const NAV: [string, string, string][] = [
  ['/', '今', 'Hôm nay'],
  ['/library', '学', 'Học'],
  ['/search', '探', 'Tra cứu'],
  ['/progress', '進', 'Tiến độ'],
  ['/team', '組', 'Nhóm'],
  ['/settings', '設', 'Cài đặt']
];

/** Sáng/tối và hoạt ảnh theo cài đặt, dùng chung cho hai mục tiếng. */
export function useTheme(settings?: Settings): boolean {
  const dark = !!settings && (settings.theme === 'dark' || (settings.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches));
  const motion = settings?.motion;
  useEffect(() => {
    if (motion === undefined) return;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.dataset.motion = motion ? 'on' : 'off';
  }, [dark, motion]);
  return dark;
}

export function App() {
  const settings = useSettings();
  const dark = useTheme(settings);
  const today = useToday();
  const path = useHash();
  const wide = useWide();
  const master = useRef('');
  const calWeek = Math.min(TOTAL_WEEKS, Math.max(1, weekOf(today)));
  const [store, setStore] = useState<ContentStore | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => setStore(await loadContent(calWeek)), [calWeek]);
  useEffect(() => {
    const f = () => void reload();
    addEventListener(REPLACED, f);
    return () => removeEventListener(REPLACED, f);
  }, [reload]);
  useEffect(() => void applyStartLevel(), []);
  useEffect(() => {
    // chưa chọn khung: mở bảng 11 khung một lần, có nút để sau
    if (path === '/' && !memberId && !localStorage.getItem(TEAM_SEEN)) location.replace('#/team');
  }, [path]);
  const includeDraft = !!settings?.includeDraft;
  const level = settings?.level;
  const week = useLiveQuery(async () => {
    if (!store || !level) return undefined;
    const introduced = new Set((await db.cards.where('kind').equals('grammar').toArray()).map((c) => c.itemId));
    return studyWeek([...store.grammar.values()].filter((g) => inLevel(g, level) && (g.reviewed || includeDraft)), introduced);
  }, [store, includeDraft, level]);
  const course = useMemo(() => store && level && buildCourse(store, level, (x) => x.reviewed || includeDraft), [store, level, includeDraft]);

  useEffect(() => {
    loadContent(calWeek)
      .then(async (s) => {
        setStore(s);
        // F-81: có mạng thì kiểm tra gói dữ liệu mới, giữ nguyên tiến độ nhờ khớp id
        try {
          if (await checkForUpdate(calWeek)) setStore(await loadContent(calWeek));
        } catch {
          /* offline hoặc lỗi mạng: dùng dữ liệu đã có */
        }
      })
      .catch((e: Error) => setError(e.message));
  }, [calWeek]);

  useEffect(() => {
    if (!settings) return;
    // tông màu theo khung cảnh; tắt hình minh họa thì về màu gốc
    const l = landmarkOf(settings.landmark, today);
    const colors = accentVars(l, dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', settings.pictures ? l.accent.light : '#c2410c');
    for (const [k, v] of Object.entries(colors)) {
      if (settings.pictures) document.documentElement.style.setProperty(k, v);
      else document.documentElement.style.removeProperty(k);
    }
  }, [settings, today, dark]);

  useEffect(() => {
    // phím "/": sang ô tra cứu, trừ lúc đang gõ hoặc đang làm bài
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest?.('input, textarea, select') || /^#\/(block|learn|mock)(\/|$)/.test(location.hash)) return;
      e.preventDefault();
      location.hash = '#/search';
      setTimeout(() => document.querySelector<HTMLInputElement>('.search')?.select(), 60);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const ctx = useMemo<AppCtx | null>(
    () => (store && settings && week && course ? { store, settings, course, today, week, calWeek, usable: (x) => x.reviewed || settings.includeDraft, reload } : null),
    [store, settings, course, today, week, calWeek, reload]
  );

  if (error) return <div className="page"><div className="banner warn">Không tải được dữ liệu học: {error}. Lần đầu mở app cần có mạng.</div></div>;
  if (!ctx) return <div className="splash">
      <div className="center">
        <div className="ja">日本語</div>
        <p className="splash-note">Đang chuẩn bị bài học. Lần đầu mở mất vài giây.</p>
      </div>
    </div>;
  const top = '/' + (path.split('/')[1] ?? '');
  const inBlock = /^\/(block|learn)(\/|$)/.test(path);
  const [, section, item] = path.split('/');
  // mở chi tiết thì giữ danh sách đang xem; vào thẳng một danh sách hoặc rời đi thì đổi theo
  if (!(section in MASTERS)) master.current = '';
  else if (!item || !master.current) master.current = section;
  const tab = wide && master.current === 'search' ? '/search' : top;
  return (
    <AppContext.Provider value={ctx}>
      <main className={inBlock ? 'focus' : ''}>{master.current ? <Split path={path} master={master.current} wide={wide} /> : <Route path={path} />}</main>
      <KanjiPopup />
      {!inBlock && (
        <nav className="tabbar">
          <div className="brand" aria-hidden="true">
            <b className="ja">日本語</b>
            <small>N5 → N1</small>
          </div>
          {NAV.map(([to, icon, label]) => {
            const on = to === '/' ? tab === '/' : tab === to || (to === '/settings' && tab === '/places') || (to === '/library' && ['/lessons', '/lesson', '/kana', '/more', '/vocab', '/kanji', '/grammar', '/reading', '/mistakes', '/review', '/drill', '/mock', '/listen', '/verbs', '/weak', '/write', '/life', '/alike', '/sets', '/months'].includes(tab));
            return (
              <a key={to} href={`#${to}`} className={on ? 'on' : ''}>
                <span className="ja">{icon}</span>
                <small>{label}</small>
              </a>
            );
          })}
          <div className="keys">
            <span><kbd>/</kbd> Tra cứu</span>
            <span><kbd>↑</kbd> <kbd>↓</kbd> Chuyển mục</span>
            <span><kbd>Space</kbd> Lật thẻ</span>
            <span><kbd>1</kbd>–<kbd>4</kbd> Trả lời</span>
            <span><kbd>Z</kbd> Hoàn tác thẻ</span>
          </div>
        </nav>
      )}
    </AppContext.Provider>
  );
}
