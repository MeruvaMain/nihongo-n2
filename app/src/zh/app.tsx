// Mục tiếng Trung: khung, điều hướng và trang Hôm nay. Tiến độ, bài học và màu sắc tách hẳn khỏi mục tiếng Nhật.
import { useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTheme, useToday } from '../App';
import { Ring } from '../components';
import { fmtVi, WEEKDAY_VI, weekdayOf } from '../lib/dates';
import { CHOOSE, TEAM } from '../lib/lang';
import { memberId } from '../lib/member';
import { useSettings, type Settings } from '../lib/settings';
import { isStudied } from '../lib/stats';
import { SLOTS } from '../lib/team-logic';
import { SlotPage, TEAM_SEEN, TeamPage } from '../modules/team';
import { WeekStrip } from '../modules/today';
import { Learn } from './learn';
import { LessonPage, LessonsPage, PracticePage, SearchPage, SoundsPage, TonesPage, WritePage } from './pages';
import { Han, WallScene } from './parts';
import { ZhSettingsPage } from './settings';
import { stopZh } from './speech';
import { planZh, useCourse, zhDb, type Course } from './store';
import './zh.css';

const NAV: [string, string, string][] = [
  ['', '今', 'Hôm nay'],
  ['/lessons', '课', 'Bài học'],
  ['/sounds', '音', 'Phát âm'],
  ['/write', '写', 'Tập viết'],
  ['/search', '查', 'Tra từ'],
  ['/team', '组', 'Nhóm'],
  ['/settings', '设', 'Cài đặt']
];
/** Điện thoại chỉ đủ chỗ cho 5 mục: hai mục này nằm đầu trang Bài học. */
const IN_LESSONS = ['/sounds', '/write'];
const GROUP: Record<string, string> = { lesson: '/lessons', practice: '/lessons', tones: '/sounds' };

export interface ZhCtx { course: Course; settings: Settings; today: string }

export default function ZhApp({ path }: { path: string }) {
  const settings = useSettings(zhDb);
  const today = useToday();
  const { course, error } = useCourse();
  const dark = useTheme(settings);
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#111318' : '#b3261e');
  }, [dark]);
  useEffect(() => {
    if (path === '/' && !memberId && !localStorage.getItem(TEAM_SEEN)) location.replace(TEAM.zh);
  }, [path]);
  useEffect(() => stopZh, [path]); // rời trang thì thôi đọc
  if (error) return <div className="zh page"><div className="banner warn">Không tải được bài tiếng Trung: {error}. Lần đầu mở cần có mạng. <a href={CHOOSE}>Chọn tiếng khác</a></div></div>;
  if (!course || !settings) return <div className="zh splash"><Han>中文</Han></div>;
  const [, a = '', b = ''] = path.split('/');
  const ctx: ZhCtx = { course, settings, today };
  const focus = a === 'learn' || a === 'practice' || a === 'tones';
  const tab = GROUP[a] ?? (a ? `/${a}` : '');
  const lesson = course.lessons[Number(b) - 1];
  return (
    <div className="zh">
      <main className={focus ? 'focus' : ''}>
        {a === 'learn' ? <Learn key={b} {...ctx} more={b === 'more'} />
          : a === 'lessons' ? <LessonsPage {...ctx} />
          : a === 'lesson' && lesson ? <LessonPage key={b} {...ctx} lesson={lesson} />
          : a === 'practice' && lesson ? <PracticePage key={b} {...ctx} lesson={lesson} />
          : a === 'sounds' ? <SoundsPage {...ctx} />
          : a === 'tones' ? <TonesPage {...ctx} />
          : a === 'write' ? <WritePage key={b} {...ctx} char={decodeURIComponent(b)} />
          : a === 'search' ? <SearchPage {...ctx} />
          : a === 'team' ? (Number(b) >= 1 && Number(b) <= SLOTS ? <SlotPage key={b} slot={Number(b)} lang="zh" total={course.lessons.length} /> : <TeamPage lang="zh" total={course.lessons.length} />)
          : a === 'settings' ? <ZhSettingsPage {...ctx} />
          : <Today {...ctx} />}
      </main>
      {!focus && (
        <nav className="tabbar">
          <div className="brand" aria-hidden="true"><b lang="zh-CN">中文</b><small>HSK 1</small></div>
          {NAV.map(([to, icon, label]) => (
            <a key={to} href={`#/zh${to}`} className={`${tab === to ? 'on' : ''} ${IN_LESSONS.includes(to) ? 'sub' : ''} ${to === '/lessons' && IN_LESSONS.includes(tab) ? 'on-sub' : ''}`} aria-current={tab === to ? 'page' : undefined}>
              <span className="ja" lang="zh-CN">{icon}</span>
              <small>{label}</small>
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}

function Today({ course, settings, today }: ZhCtx) {
  const data = useLiveQuery(async () => {
    const [cards, tracker, sessions] = await Promise.all([zhDb.cards.toArray(), zhDb.tracker.toArray(), zhDb.sessions.toArray()]);
    return { cards, done: new Set(tracker.filter((t) => t.overrides.done).map((t) => t.week)), studied: new Set(sessions.filter(isStudied).map((s) => s.date)), session: sessions.find((s) => s.date === today) };
  }, [today]);
  const plan = useMemo(() => data && planZh(course, data.cards, data.done, today, settings.newVocabPerDay, settings.maxReviewsPerDay), [data, course, today, settings]);
  if (!data || !plan) return null;
  const { due, fresh, talk, lesson } = plan;
  const left = due.length + fresh.length;
  const allDone = !left && !talk;
  const have = new Set(data.cards.map((c) => c.itemId));
  const learned = course.words.filter((w) => have.has(w.id)).length;
  const inLesson = lesson.words.filter((w) => have.has(w.id)).length;
  const finished = learned === course.words.length && data.done.size >= course.lessons.length;
  // phần đã làm hôm nay so với việc còn lại; đi cùng mặt trời trong cảnh
  const did = data.session?.reviewed ?? 0;
  const progress = allDone ? 1 : did / (did + left + (talk ? 3 : 0));
  const weekday = weekdayOf(today);
  return (
    <div className="page wide today">
      <header className="today-head">
        <div>
          <div className="muted small">{WEEKDAY_VI[weekday]}, {fmtVi(today)}</div>
          <h1>{allDone ? 'Xong hôm nay!' : 'Hôm nay'}</h1>
        </div>
        {data.studied.size > 0 && <div className="streak"><b>{data.studied.size}</b> <span className="small">ngày đã học</span></div>}
      </header>
      <WeekStrip today={today} weekday={weekday} studied={data.studied} />
      <section className="card hero area-main">
        {settings.pictures && <WallScene progress={progress} done={allDone} />}
        <Ring value={progress} size={156}>
          {allDone ? <b className="ring-big">✓</b> : left ? <><b className="ring-big">{left}</b><span className="muted">từ</span></> : <><span className="ring-big">{talk!.icon}</span><span className="muted">Mẫu câu</span></>}
        </Ring>
        <p className="hero-text">
          {finished && allDone ? 'Bạn đã học hết 20 bài HSK 1. Giờ chỉ cần ôn lại mỗi ngày.'
            : allDone ? 'Vậy là đủ rồi. Hẹn gặp bạn ngày mai.'
            : [due.length && `${due.length} từ ôn`, fresh.length && `${fresh.length} từ mới`, talk && `mẫu câu bài ${talk.no}`].filter(Boolean).join(', ')}
        </p>
        {!allDone ? (
          <a className="btn primary block big-start" href="#/zh/learn">{did ? 'Học tiếp' : 'Học ngay'} <small>{Math.max(2, Math.round(due.length * 0.15 + fresh.length * 0.9 + (talk ? 4 : 0)))} phút</small></a>
        ) : (
          <div className="row wrap done-more">
            {learned < course.words.length && <a className="btn small" href="#/zh/learn/more">Học thêm {settings.newVocabPerDay} từ</a>}
            <a className="btn small" href={`#/zh/practice/${lesson.no}`}>Luyện bài {lesson.no}</a>
          </div>
        )}
      </section>
      <div className="area-side">
        <a className="card zh-now" href={`#/zh/lesson/${lesson.no}`}>
          <span className="zh-icon" aria-hidden="true">{lesson.icon}</span>
          <span className="grow">
            <span className="small muted">Bài {lesson.no}/{course.lessons.length}</span>
            <b>{lesson.vi}</b>
            <Han>{lesson.zh}</Han>
          </span>
          <span className="small muted">{inLesson}/{lesson.words.length} từ</span>
        </a>
        <div className="card">
          <div className="row"><b className="grow">HSK 1</b><span className="small muted">{learned}/{course.words.length} từ</span></div>
          <div className="progress-line"><div style={{ width: `${(100 * learned) / course.words.length}%` }} /></div>
        </div>
        {learned === 0 && (
          <a className="card zh-now" href="#/zh/sounds">
            <span className="zh-icon" aria-hidden="true">🎵</span>
            <span className="grow"><b>Mới bắt đầu?</b><span className="small muted">Nghe thử 4 thanh điệu trước, chỉ mất vài phút.</span></span>
          </a>
        )}
      </div>
    </div>
  );
}
