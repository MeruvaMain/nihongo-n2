// Một lượt học: ôn thẻ đến hạn → từ mới → câu hỏi cho từ mới → mẫu câu và hội thoại khi hết bài.
import { useEffect, useRef, useState } from 'react';
import { useStopwatch } from '../components';
import { Rating, type Grade, type StoredCard } from '../lib/fsrs';
import { shuffle } from '../lib/quiz';
import { Petals } from '../visuals';
import type { ZhCtx } from './app';
import { Lantern, Quiz, WordFace } from './parts';
import { GrammarList, Talk } from './pages';
import { newWordQuiz, orderQuestion, type ZhQuestion } from './quiz';
import { hasChineseVoice, speakZh } from './speech';
import { addSeconds, finishLesson, knowWords, learnWord, planZh, rateZh, zhDb, type Plan } from './store';
import type { ZhWord } from './types';

type Step = 'review' | 'new' | 'quiz' | 'talk' | 'order' | 'end';

export function Learn({ course, settings, today, more }: ZhCtx & { more: boolean }) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [step, setStep] = useState<Step>('review');
  const [learned, setLearned] = useState<ZhWord[]>([]);
  const [quiz, setQuiz] = useState<ZhQuestion[]>([]);
  const [orders, setOrders] = useState<ZhQuestion[]>([]);
  const [reviewed, setReviewed] = useState(0);
  const clock = useStopwatch(step !== 'end');
  const rate = settings.ttsRate;

  useEffect(() => {
    // chốt việc lúc bắt đầu; học dở mà thoát thì thẻ đã chấm vẫn còn, lần sau tính lại
    void Promise.all([zhDb.cards.toArray(), zhDb.tracker.toArray()]).then(([cards, tracker]) => {
      const done = new Set(tracker.filter((t) => t.overrides.done).map((t) => t.week));
      const p = planZh(course, cards, done, today, settings.newVocabPerDay, settings.maxReviewsPerDay, more);
      setPlan(p);
      setStep(p.due.length ? 'review' : p.fresh.length ? 'new' : p.talk ? 'talk' : 'end');
    });
    return () => void addSeconds(clock.get());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const missed = useRef(new Set<string>());
  if (!plan) return null;
  const afterReview = () => setStep(plan.fresh.length ? 'new' : plan.talk ? 'talk' : 'end');
  const afterNew = (words: ZhWord[]) => {
    setLearned(words);
    if (!words.length) return setStep(plan.talk ? 'talk' : 'end');
    setQuiz(newWordQuiz(words, course.words.filter((w) => w.lesson <= Math.max(3, plan.lesson.no)), hasChineseVoice()));
    setStep('quiz');
  };
  const afterTalk = () => {
    const ex = plan.talk!.grammar.flatMap((g) => g.examples).filter((e) => e.parts.length >= 3);
    setOrders(shuffle(ex).slice(0, 3).map(orderQuestion));
    setStep('order');
  };
  // sai câu nào thì mai gặp lại từ đó; đúng cả hai câu thì thẻ qua bước học
  const onNewAnswer = (q: ZhQuestion, ok: boolean) => {
    if (q.type !== 'choice') return;
    const id = q.word.id;
    if (!ok) missed.current.add(id);
    if (q.form === 'meaning') return;
    void zhDb.cards.get(`${id}#rec`).then((c) => c && rateZh(c, (missed.current.has(id) ? Rating.Hard : Rating.Good) as Grade));
  };
  const steps: Step[] = [...(plan.due.length ? (['review'] as const) : []), ...(plan.fresh.length ? (['new', 'quiz'] as const) : []), ...(plan.talk ? (['talk', 'order'] as const) : [])];
  const NAME: Record<Step, string> = { review: 'Ôn từ', new: 'Từ mới', quiz: 'Kiểm tra từ mới', talk: 'Mẫu câu và hội thoại', order: 'Xếp câu', end: 'Xong' };
  return (
    <div className="page zh-learn">
      <header className="block-head">
        <a className="btn icon ghost" href="#/zh" aria-label="Thoát">✕</a>
        <div className="grow">
          <b>{NAME[step]}</b>
          {step !== 'end' && <div className="zh-steps" aria-hidden="true">{steps.map((s) => <i key={s} className={s === step ? 'on' : steps.indexOf(s) < steps.indexOf(step) ? 'past' : ''} />)}</div>}
        </div>
      </header>
      {step === 'review' && <Review cards={plan.due} course={course} rate={rate} pictures={settings.pictures} onDone={(n) => (setReviewed(n), afterReview())} />}
      {step === 'new' && <NewWords words={plan.fresh} rate={rate} pictures={settings.pictures} onDone={afterNew} />}
      {step === 'quiz' && <Quiz questions={quiz} rate={rate} onAnswer={onNewAnswer} onDone={() => setStep(plan.talk ? 'talk' : 'end')} />}
      {step === 'talk' && plan.talk && (
        <>
          <GrammarList lesson={plan.talk} rate={rate} />
          <Talk lesson={plan.talk} rate={rate} />
          <div className="zh-go"><button className="btn primary block" onClick={afterTalk}>Thử xếp câu →</button></div>
        </>
      )}
      {step === 'order' && <Quiz questions={orders} rate={rate} onDone={() => void finishLesson(plan.talk!.no).then(() => setStep('end'))} />}
      {step === 'end' && (
        <div className="session-end center">
          <Petals />
          <Lantern size={130} />
          <h2>{plan.talk ? `Xong bài ${plan.talk.no}!` : reviewed || learned.length ? 'Xong rồi!' : 'Hôm nay không còn gì phải học'}</h2>
          <p className="muted">{[reviewed && `Đã ôn ${reviewed} từ`, learned.length && `học ${learned.length} từ mới`].filter(Boolean).join(', ')}</p>
          {learned.length > 0 && (
            <div className="learned">
              {learned.map((w) => (
                <div key={w.id} className="learned-row"><span className="han" lang="zh-CN">{w.w} <span className="small muted">{w.py}</span></span><span className="small muted">{w.vi}</span></div>
              ))}
            </div>
          )}
          <a className="btn primary block" href="#/zh">Về trang Hôm nay</a>
        </div>
      )}
    </div>
  );
}

function Review({ cards, course, rate, pictures, onDone }: { cards: StoredCard[]; course: ZhCtx['course']; rate: number; pictures: boolean; onDone: (n: number) => void }) {
  const [queue, setQueue] = useState(cards);
  const [open, setOpen] = useState(false);
  const [n, setN] = useState(0);
  const busy = useRef(false);
  const cur = queue[0];
  const w = course.byId.get(cur.itemId)!;
  const show = () => (setOpen(true), speakZh(w.w, rate));
  const answer = async (g: Grade) => {
    if (busy.current) return;
    busy.current = true;
    const next = await rateZh(cur, g);
    busy.current = false;
    const again = g === Rating.Again && !queue.slice(1).some((c) => c.id === cur.id);
    // quên thì hỏi lại cuối lượt
    const rest = again ? [...queue.slice(1), next] : queue.slice(1);
    setN(n + 1);
    setOpen(false);
    if (rest.length) setQueue(rest);
    else onDone(cards.length);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('a')) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (open) void answer(Rating.Good as Grade);
        else show();
      } else if (open && e.key === '1') void answer(Rating.Again as Grade);
      else if (open && e.key === '2') void answer(Rating.Good as Grade);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });
  return (
    <div className="zh-cards">
      <div className="progress-line"><div style={{ width: `${(100 * n) / (n + queue.length)}%` }} /></div>
      <div className="small muted">còn {queue.length}</div>
      <div key={cur.id + n} className="flashcard" onClick={() => !open && show()}>
        <WordFace w={w} rate={rate} open={open} pictures={pictures} />
      </div>
      <div className="zh-go">
        {open ? (
          <div className="grades two">
            <button className="btn grade again" onClick={() => void answer(Rating.Again as Grade)}><span>Chưa nhớ <kbd>1</kbd></span></button>
            <button className="btn grade good" onClick={() => void answer(Rating.Good as Grade)}><span>Nhớ rồi <kbd>2</kbd></span></button>
          </div>
        ) : (
          <button className="btn primary block" onClick={show}>Xem đáp án <kbd>Space</kbd></button>
        )}
      </div>
    </div>
  );
}

function NewWords({ words, rate, pictures, onDone }: { words: ZhWord[]; rate: number; pictures: boolean; onDone: (learned: ZhWord[]) => void }) {
  const [i, setI] = useState(0);
  const learned = useRef<ZhWord[]>([]);
  const busy = useRef(false);
  const w = words[i];
  useEffect(() => speakZh(w.w, rate), [i]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = async (known: boolean) => {
    if (busy.current) return;
    busy.current = true;
    if (known) await knowWords([w]);
    else {
      await learnWord(w);
      learned.current.push(w);
    }
    busy.current = false;
    if (i + 1 < words.length) setI(i + 1);
    else onDone(learned.current);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('a')) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        void next(false);
      } else if (e.key === '1') void next(true);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });
  return (
    <div className="zh-cards">
      <div className="progress-line"><div style={{ width: `${(100 * i) / words.length}%` }} /></div>
      <div className="small muted">Từ {i + 1}/{words.length}</div>
      <div key={w.id} className="flashcard"><WordFace w={w} rate={rate} pictures={pictures} /></div>
      <div className="zh-go">
        <div className="grades two">
          <button className="btn grade" onClick={() => void next(true)}><span>Đã biết <kbd>1</kbd></span><small>bỏ qua từ này</small></button>
          <button className="btn grade primary" onClick={() => void next(false)}><span>Học từ này <kbd>Space</kbd></span><small>lát nữa hỏi lại</small></button>
        </div>
      </div>
    </div>
  );
}
