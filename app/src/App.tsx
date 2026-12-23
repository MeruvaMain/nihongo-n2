import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AppContext, type AppCtx } from './lib/app-context';
import { checkForUpdate, loadContent, type ContentStore } from './lib/data-loader';
import { todayKey } from './lib/dates';
import { db } from './lib/db';
import { setFuzz } from './lib/fsrs';
import { studyWeek, TOTAL_WEEKS, weekOf } from './lib/scheduler';
import { useSettings } from './lib/settings';
import { GrammarDetail, GrammarList } from './modules/grammar';
import { KanjiDetail, KanjiList, LibraryPage, SearchPage, VocabDetail, VocabList } from './modules/library';
import { MistakesPage } from './modules/mistakes';
import { KanjiPopup } from './lib/kanji-popup';
import { DrillPage } from './modules/drill';
import { MockPage } from './modules/mock';
import { ProgressPage } from './modules/progress';
import { ReadingList, ReadingPage } from './modules/reading';
import { SettingsPage } from './modules/settings';
import { ReviewPage } from './modules/srs';
import { ListenPage } from './modules/listen';
import { BlockRunner, StartPage, TodayPage } from './modules/today';

setFuzz(true);

function useHash() {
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

function useToday() {
  const [t, setT] = useState(todayKey());
  useEffect(() => {
    const i = setInterval(() => setT(todayKey()), 60000);
    const v = () => document.visibilityState === 'visible' && setT(todayKey());
    document.addEventListener('visibilitychange', v);
    return () => (clearInterval(i), document.removeEventListener('visibilitychange', v));
  }, []);
  return t;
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
      return <LibraryPage />;
    case 'vocab':
      return b ? <VocabDetail id={b} /> : <VocabList />;
    case 'kanji':
      return b ? <KanjiDetail id={b} /> : <KanjiList />;
    case 'grammar':
      return b ? <GrammarDetail id={b} /> : <GrammarList />;
    case 'reading':
      return b ? <ReadingPage id={b} /> : <ReadingList />;
    case 'mistakes':
      return <MistakesPage />;
    case 'drill':
      return <DrillPage />;
    case 'mock':
      return <MockPage id={b} />;
    case 'search':
      return <SearchPage />;
    case 'progress':
      return <ProgressPage />;
    case 'settings':
      return <SettingsPage />;
    default:
      return <TodayPage />;
  }
}

const NAV: [string, string, string][] = [
  ['/', '今', 'Hôm nay'],
  ['/library', '学', 'Học'],
  ['/search', '探', 'Tra cứu'],
  ['/progress', '進', 'Tiến độ'],
  ['/settings', '設', 'Cài đặt']
];

export function App() {
  const settings = useSettings();
  const today = useToday();
  const path = useHash();
  const calWeek = Math.min(TOTAL_WEEKS, Math.max(1, weekOf(today)));
  const [store, setStore] = useState<ContentStore | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => setStore(await loadContent(calWeek)), [calWeek]);
  const includeDraft = !!settings?.includeDraft;
  const week = useLiveQuery(async () => {
    if (!store) return undefined;
    const introduced = new Set((await db.cards.where('kind').equals('grammar').toArray()).map((c) => c.itemId));
    return studyWeek([...store.grammar.values()].filter((g) => g.reviewed || includeDraft), introduced);
  }, [store, includeDraft]);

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
    const dark = settings.theme === 'dark' || (settings.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.dataset.motion = settings.motion ? 'on' : 'off';
  }, [settings]);

  const ctx = useMemo<AppCtx | null>(
    () => (store && settings && week ? { store, settings, today, week, calWeek, usable: (x) => x.reviewed || settings.includeDraft, reload } : null),
    [store, settings, today, week, calWeek, reload]
  );

  if (error) return <div className="page"><div className="banner warn">Không tải được dữ liệu học: {error}. Lần đầu mở app cần có mạng.</div></div>;
  if (!ctx) return <div className="splash">
      <div className="center">
        <div className="ja">日本語</div>
        <p className="splash-note">Đang chuẩn bị bài học. Lần đầu mở mất vài giây.</p>
      </div>
    </div>;
  const top = '/' + (path.split('/')[1] ?? '');
  const inBlock = path.startsWith('/block/');
  return (
    <AppContext.Provider value={ctx}>
      <main className={inBlock ? 'focus' : ''}>
        <Route path={path} />
      </main>
      <KanjiPopup />
      {!inBlock && (
        <nav className="tabbar">
          {NAV.map(([to, icon, label]) => {
            const on = to === '/' ? top === '/' : top === to || (to === '/library' && ['/vocab', '/kanji', '/grammar', '/reading', '/mistakes', '/review', '/drill', '/mock', '/listen'].includes(top));
            return (
              <a key={to} href={`#${to}`} className={on ? 'on' : ''}>
                <span className="ja">{icon}</span>
                <small>{label}</small>
              </a>
            );
          })}
        </nav>
      )}
    </AppContext.Provider>
  );
}
