// Sân khấu bài nghe: bối cảnh + nhân vật cử động theo giọng đọc, thanh lượt lời, và lời thoại dạng tin nhắn sau khi trả lời.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useApp } from './lib/app-context';
import { chime } from './lib/chime';
import { PLACE_VI, placeOf, type Place } from './lib/listen-places';
import type { Mcq } from './lib/quiz';
import { Ja, plain } from './lib/text';
import { onSpeaking, parseLine, speak, stopSpeaking } from './lib/tts';

interface Person { who: string; male: boolean }
const lines = (text: string) => text.split(/\n+/).map((s) => s.trim()).filter(Boolean);
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

function peopleOf(q: Mcq): Person[] {
  const m = new Map<string, boolean>();
  for (const l of lines(q.audio!)) {
    const { who, male } = parseLine(l);
    if (who && !m.has(who)) m.set(who, male);
  }
  const out = [...m].map(([who, male]) => ({ who, male })).slice(0, 3);
  // Phản hồi tức thì: người thứ hai là người sẽ đáp lại. Diễn đạt bằng lời: người học tự nói.
  if (q.format === 'listen-reply' && out.length === 1) out.push({ who: out[0].male ? '女' : '男', male: !out[0].male });
  if (!out.length) out.push(q.format === 'listen-say' ? { who: 'あなた', male: true } : { who: '', male: false });
  return out;
}

/** Câu trả lời đúng của người đáp, để nhân vật nói nốt sau khi người học đã chọn. */
function replyOf(q: Mcq, people: Person[]): string | null {
  if (q.format !== 'listen-reply' && q.format !== 'listen-say') return null;
  return `${people[people.length - 1].who}：${q.options[q.answer]}`;
}

export function ListenStage({ q, answered, correct }: { q: Mcq; answered: boolean; correct: boolean }) {
  const { settings } = useApp();
  const [now, setNow] = useState<{ who: string; line: number } | null>(null);
  const [replying, setReplying] = useState(false);
  const wait = useRef<() => void>(undefined);
  const place = placeOf(q.id, q.format);
  const people = useMemo(() => peopleOf(q), [q]);
  const turns = useMemo(() => lines(q.audio!), [q]);
  const reply = replyOf(q, people);

  useEffect(() => onSpeaking((who, line) => setNow(who === null ? null : { who, line })), []);
  useEffect(() => {
    // tự phát lần đầu: tiếng mở cảnh rồi mới tới lời thoại
    const read = () => speak(q.audio!, settings.ttsRate);
    // chờ một nhịp để hình lên trước; rời trang ngay thì không phát
    const t = setTimeout(() => (settings.sounds ? (wait.current = chime(place, read)) : read()));
    wait.current = () => clearTimeout(t);
    return () => {
      wait.current?.();
      stopSpeaking();
    };
  }, [q.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!answered) return;
    wait.current?.();
    if (reply) {
      setReplying(true);
      speak(reply, settings.ttsRate);
    } else stopSpeaking();
  }, [answered]); // eslint-disable-line react-hooks/exhaustive-deps

  const play = (rate: number, from = 0) => {
    wait.current?.();
    setReplying(false);
    speak(q.audio!, rate, { from });
  };
  const stop = () => (wait.current?.(), stopSpeaking());
  // lời dẫn không ghi người nói: chỉ hiện sóng âm, trừ khi trên hình có đúng một người kể
  const narrated = now?.who === '' && q.format === 'listen-say';
  const talking = now === null || narrated ? -1 : now.who === '' ? 0 : people.findIndex((p) => p.who === now.who);
  const mood = answered && correct ? 'happy' : '';

  return (
    <div className="stage-wrap">
      {settings.pictures && (
        <div className={`stage at-${place} ${mood}`} aria-hidden="true">
          <Scene place={place} people={people} talking={talking} seed={hash(q.id)} />
          {PLACE_VI[place] && <span className="stage-place">{PLACE_VI[place]}</span>}
          {narrated && <span className="stage-narr">🔊</span>}
          {reply && answered && (
            <div className={`stage-say ${people.length > 1 ? 'right' : ''}`} lang="ja">
              {plain(q.options[q.answer])}
            </div>
          )}
        </div>
      )}
      {turns.length > 1 && (
        <div className="turns" role="group" aria-label="Nghe từ lượt lời">
          {turns.map((t, i) => {
            const { male } = parseLine(t);
            return (
              <button key={i} className={`${male ? 'm' : 'f'} ${now && !replying && i < now.line ? 'past' : ''} ${now && !replying && i === now.line ? 'on' : ''}`} aria-label={`Nghe từ lượt ${i + 1}`} onClick={() => play(settings.ttsRate, i)}>
                <i />
              </button>
            );
          })}
        </div>
      )}
      <div className="audio-row">
        {now ? (
          <button className="btn grow" onClick={stop}>
            ■ Dừng
          </button>
        ) : (
          <button className="btn grow" onClick={() => play(1)}>
            ▶ Nghe lại
          </button>
        )}
        <button className="btn grow" onClick={() => play(0.75)}>
          ▶ Nghe chậm
        </button>
      </div>
    </div>
  );
}

/** Lời thoại dạng tin nhắn: mỗi lượt có nút nghe riêng, lượt đang đọc được tô sáng. */
export function Dialogue({ q }: { q: Mcq }) {
  const { settings } = useApp();
  const [line, setLine] = useState(-1);
  useEffect(() => onSpeaking((who, n) => setLine(who === null ? -1 : n)), []);
  const people = useMemo(() => peopleOf(q), [q]);
  const seed = hash(q.id);
  return (
    <div className="chat">
      {lines(q.transcript!).map((raw, i) => {
        const m = parseLine(raw);
        const k = Math.max(0, people.findIndex((p) => p.who === m.who));
        const p = people[k];
        return (
          <div key={i} className={`chat-row ${k % 2 ? 'right' : ''} ${line === i ? 'on' : ''}`}>
            {settings.pictures && m.who && (
              <svg viewBox="8 2 84 84" className="chat-face" aria-hidden="true">
                <Bust male={p.male} look={(seed + k) % 3} place={placeOf(q.id, q.format)} />
              </svg>
            )}
            <div className="chat-bubble">
              {m.who && <small className="muted ja">{m.who}</small>}
              <Ja text={m.text} furigana={settings.furigana} />
            </div>
            <button className="btn icon ghost" aria-label={`Nghe lượt ${i + 1}`} onClick={() => speak(q.audio!, settings.ttsRate, { from: i, only: true })}>
              🔊
            </button>
          </div>
        );
      })}
    </div>
  );
}

// ---------- Hình vẽ (tự vẽ, khung 360 × 190) ----------

const HAIR = ['#33261f', '#4d372b', '#241d1a'];
const WEAR: Record<'m' | 'f', string[]> = { m: ['#4a7ab5', '#4f8f74', '#8a6bb0'], f: ['#df7d97', '#e0975a', '#5fa3a8'] };
const SUIT = { m: ['#3b4a63', '#4b4f58', '#2f4858'], f: ['#6b5876', '#47596e', '#7a4f5c'] };

function Scene({ place, people, talking, seed }: { place: Place; people: Person[]; talking: number; seed: number }) {
  const xs = people.length === 1 ? [118] : people.length === 2 ? [34, 202] : [0, 118, 236];
  return (
    <svg viewBox="0 0 360 190" preserveAspectRatio="xMidYMax slice">
      {BACK[place]}
      {people.map((p, i) => (
        <g key={p.who + i} transform={`translate(${xs[i]} 40) scale(1.24)`}>
          <g className={`person ${talking === i ? 'on' : talking >= 0 ? 'hear' : ''}`} style={{ animationDelay: `${i * 0.35}s` }}>
            {/* nhìn về phía người kia */}
            <Bust male={p.male} look={(seed + i) % 3} place={place} gaze={people.length === 1 ? 0 : i === 0 ? 1.6 : i === people.length - 1 ? -1.6 : 0} flip={i > 0} />
          </g>
          {talking === i && (
            <g className="sound" transform={i > 0 ? 'translate(-6 14)' : 'translate(92 14)'}>
              {[0, 1, 2].map((n) => <rect key={n} x={n * 7} y={0} width={4} height={18} rx={2} style={{ animationDelay: `${n * 0.13}s` }} />)}
            </g>
          )}
        </g>
      ))}
      {FRONT[place]}
    </svg>
  );
}

function Bust({ male, look, place, gaze = 0, flip = false }: { male: boolean; look: number; place: Place; gaze?: number; flip?: boolean }) {
  const g = male ? 'm' : 'f';
  const formal = place === 'office' || place === 'counter' || place === 'talk';
  const cloth = (formal ? SUIT : WEAR)[g][look];
  const hair = HAIR[look];
  return (
    <g>
      {!male && look !== 1 && <path d={look === 0 ? 'M24 70C16 28 30 10 50 10S84 28 76 70Z' : 'M26 56C18 24 32 9 50 9S82 24 74 56Z'} fill={hair} />}
      {!male && look === 1 && <circle cx={50} cy={9} r={9} fill={hair} />}
      <path d="M8 136C8 92 24 75 50 75S92 92 92 136Z" fill={cloth} />
      {formal ? (
        <>
          <path d="M39 76L50 101L61 76Z" fill="#fff" />
          {male && <path d="M47 80H53L55 97L50 103L45 97Z" fill="#c2410c" />}
        </>
      ) : (
        <path d="M40 76Q50 88 60 76" fill="none" stroke="#fff" strokeOpacity={0.65} strokeWidth={3} />
      )}
      <path d="M41 62H59V75Q50 86 41 75Z" fill="#eebf9c" />
      <g className="head">
        <circle cx={29} cy={48} r={5} fill="#f2c6a4" />
        <circle cx={71} cy={48} r={5} fill="#f2c6a4" />
        <ellipse cx={50} cy={46} rx={22} ry={25} fill="#f8d3b4" />
        {male ? (
          <path
            d={['M27 44C22 18 34 11 51 11S79 19 73 44C69 32 62 29 50 30S31 32 27 44Z', 'M27 42C22 20 36 9 54 11C72 13 78 24 73 42C70 34 66 30 60 28C50 34 34 32 27 42Z', 'M27 40C24 18 38 11 50 11S76 18 73 40C71 32 68 27 50 27S29 32 27 40Z'][look]}
            fill={hair}
          />
        ) : (
          <path d={look === 1 ? 'M27 44C24 20 36 13 50 13S76 20 73 44C70 32 62 27 50 27S30 32 27 44Z' : 'M27 48C22 22 34 12 50 12S78 22 73 48C70 34 60 32 46 27C41 35 30 36 27 48Z'} fill={hair} />
        )}
        <g className="eyes" transform={`translate(${gaze} 0)`}>
          <ellipse cx={41} cy={48} rx={2.7} ry={3.3} fill="#2a211c" />
          <ellipse cx={59} cy={48} rx={2.7} ry={3.3} fill="#2a211c" />
        </g>
        <circle cx={35} cy={56} r={4} className="cheek" />
        <circle cx={65} cy={56} r={4} className="cheek" />
        <path d="M45 60Q50 64 55 60" className="smile" />
        <ellipse cx={50} cy={60.5} rx={5} ry={3.4} className="talk-mouth" />
      </g>
      {place === 'phone' ? (
        <g transform={flip ? 'translate(100 0) scale(-1 1)' : undefined}>
          <path d="M20 128Q4 102 22 72" fill="none" stroke={cloth} strokeWidth={14} strokeLinecap="round" />
          <circle cx={23} cy={64} r={7.5} fill="#f8d3b4" />
          <rect x={17} y={38} width={9} height={26} rx={3} fill="#2b2f38" transform="rotate(8 21 50)" />
        </g>
      ) : (
        <g transform={flip ? 'translate(100 0) scale(-1 1)' : undefined}>
          <g className="hand">
            <path d="M84 126Q98 116 95 96" fill="none" stroke={cloth} strokeWidth={13} strokeLinecap="round" />
            <circle cx={95} cy={88} r={7.5} fill="#f8d3b4" />
          </g>
        </g>
      )}
    </g>
  );
}

const Wall = ({ top, floor, y = 150 }: { top: string; floor: string; y?: number }) => (
  <>
    <rect width={360} height={190} fill={top} />
    <rect y={y} width={360} height={190 - y} fill={floor} />
  </>
);
const Cloud = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path className="drift" d="M0 16C-2 8 8 4 13 8C16 -2 32 -2 34 8C44 5 48 16 40 18H4C2 18 0 17 0 16Z" fill="#fff" opacity={0.9} />
  </g>
);
const Window = ({ x, y = 18, w = 80, h = 62, children }: { x: number; y?: number; w?: number; h?: number; children?: ReactNode }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect width={w} height={h} rx={4} fill="#cfe8f7" />
    {children}
    <path d={`M${w / 2} 0V${h}M0 ${h / 2}H${w}`} stroke="#fff" strokeWidth={3} />
    <rect width={w} height={h} rx={4} fill="none" stroke="#fff" strokeWidth={5} />
  </g>
);
const Plant = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <g className="sway"><path d="M0 0C-16 -14 -14 -32 -8 -38C-2 -28 -2 -14 0 0ZM0 0C16 -12 18 -28 12 -36C4 -28 0 -14 0 0ZM0 0C-3 -18 0 -36 3 -44C8 -32 6 -14 0 0Z" fill="#6fae7c" /></g>
    <path d="M-10 -1H10L7 16H-7Z" fill="#c98a62" />
  </g>
);
const Lamp = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 0)`}>
    <g className="sway top"><path d="M0 0V24" stroke="#8a6d57" strokeWidth={2} /><path d="M-15 38Q-13 22 0 22T15 38Z" fill="#e58a4a" /><ellipse cy={39} rx={8} ry={3} fill="#fff1c4" /></g>
  </g>
);
const Tree = ({ x, y = 150, s = 1 }: { x: number; y?: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={-4} y={-30} width={8} height={32} fill="#9a7357" />
    <g className="sway"><circle cy={-52} r={24} fill="#8cc48f" /><circle cx={-16} cy={-38} r={16} fill="#7db782" /><circle cx={16} cy={-38} r={16} fill="#9bcf9c" /></g>
  </g>
);
const Goods = ({ y }: { y: number }) => (
  <>
    {['#e9a178', '#8fb8d8', '#e6c46a', '#9cc9a0', '#d995a8', '#a9a3d6', '#e9a178', '#8fb8d8', '#e6c46a', '#9cc9a0', '#d995a8'].map((c, i) => <rect key={i} x={14 + i * 31} y={y - 14 - (i % 3) * 5} width={20} height={14 + (i % 3) * 5} rx={3} fill={c} />)}
    <rect y={y} width={360} height={5} fill="#c9a27f" />
  </>
);

const BACK: Record<Place, ReactNode> = {
  office: (<><Wall top="#e8edf3" floor="#cfd6de" /><Window x={24}><path d="M4 60V34H18V24H30V60M34 60V40H48V60M52 60V28H66V60" fill="#a9c3d8" /></Window><Window x={256}><path d="M8 60V30H24V60M28 60V42H44V60M48 60V22H62V60" fill="#a9c3d8" /></Window><rect x={132} y={22} width={96} height={48} rx={4} fill="#fff" /><path d="M144 36H200M144 46H214M144 56H184" stroke="#cdd6e0" strokeWidth={4} strokeLinecap="round" /><Plant x={344} y={142} /></>),
  school: (<><Wall top="#f5ecd9" floor="#dcc09a" /><rect x={40} y={14} width={280} height={74} rx={4} fill="#3f7560" stroke="#a87c55" strokeWidth={6} /><path d="M62 34H120M62 48H146M220 34H292M240 48H292" stroke="#fff" strokeOpacity={0.45} strokeWidth={3} strokeLinecap="round" /><rect x={160} y={86} width={40} height={5} rx={2} fill="#fff" opacity={0.8} /></>),
  home: (<><Wall top="#fbeee0" floor="#e6c9a8" /><Window x={136} w={88} h={58}><Cloud x={14} y={14} s={0.9} /></Window><path d="M132 14H142V80Q134 60 132 14ZM228 14H218V80Q226 60 228 14Z" fill="#f0b28d" /><rect x={34} y={26} width={42} height={34} rx={3} fill="#fff" stroke="#c99a72" strokeWidth={4} /><path d="M40 54L52 40L60 48L66 42L72 54Z" fill="#a8cf9b" /><Plant x={318} y={140} /><rect x={84} y={112} width={192} height={52} rx={18} fill="#d58d6d" /></>),
  shop: (<><Wall top="#fdf3e2" floor="#e9d3b4" /><Goods y={62} /><Goods y={104} />{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${i * 30} 0H${i * 30 + 30}V16Q${i * 30 + 15} 28 ${i * 30} 16Z`} fill={i % 2 ? '#fff' : '#e07a5f'} />)}</>),
  food: (<><Wall top="#f7e3cb" floor="#c99d74" /><rect x={20} y={48} width={320} height={6} fill="#c08a60" />{[34, 78, 262, 306].map((x) => <rect key={x} x={x} y={62} width={22} height={40} rx={2} fill="#fffaf0" stroke="#dcb993" />)}<Lamp x={90} /><Lamp x={180} /><Lamp x={270} /></>),
  street: (<><rect width={360} height={190} fill="#cfe9f8" /><Cloud x={50} y={14} /><Cloud x={250} y={24} s={0.8} /><path d="M0 150V70H44V150M48 150V46H96V150M262 150V56H308V150M312 150V80H360V150" fill="#b7c9da" />{[56, 74, 270, 288].map((x) => [58, 78, 98].map((y) => <rect key={x + '-' + y} x={x} y={y + 6} width={10} height={10} rx={2} fill="#eef6fb" />))}<Tree x={180} /><rect y={148} width={360} height={42} fill="#d9d5cc" /><path d="M0 150H360" stroke="#c4bfb3" strokeWidth={3} /></>),
  train: (<><rect width={360} height={190} fill="#eef1f0" /><svg x={24} y={28} width={312} height={74} viewBox="0 0 312 74"><rect width={312} height={74} rx={10} fill="#bfe3f5" /><g className="scenery">{[0, 312].map((o) => <g key={o} transform={`translate(${o} 0)`}><path d="M0 74V50Q60 28 120 50T240 48T312 50V74Z" fill="#a8cf9b" /><path d="M40 74V40H64V74M84 74V30H104V74M180 74V44H214V74M250 74V34H270V74" fill="#c3d1de" /></g>)}</g></svg><path d="M128 28V102M232 28V102" stroke="#eef1f0" strokeWidth={8} /><rect y={12} width={360} height={5} fill="#b9c0c4" />{[60, 120, 180, 240, 300].map((x) => <g key={x} transform={`translate(${x} 15)`}><g className="sway top"><path d="M0 0V14" stroke="#9aa3a8" strokeWidth={3} /><circle cy={20} r={7} fill="none" stroke="#fff" strokeWidth={4} /><circle cy={20} r={9} fill="none" stroke="#c9cfd2" strokeWidth={1} /></g></g>)}<rect y={122} width={360} height={68} fill="#7fa7c9" /></>),
  counter: (<><Wall top="#eaf1ee" floor="#cfdad4" /><rect x={130} y={16} width={100} height={30} rx={6} fill="#4f8f74" /><text x={180} y={37} className="stage-sign">受付</text><rect x={24} y={56} width={80} height={60} rx={3} fill="#fff" /><path d="M24 76H104M24 96H104" stroke="#d3ddd8" strokeWidth={3} /><rect x={256} y={56} width={80} height={60} rx={3} fill="#fff" /><path d="M256 76H336M256 96H336" stroke="#d3ddd8" strokeWidth={3} /><Plant x={180} y={134} /></>),
  phone: (<><rect width={360} height={190} fill="#dcecf8" /><path d="M196 0H360V190H164Z" fill="#fbe4d6" /><path d="M196 0L164 190" stroke="#fff" strokeWidth={6} /><g className="ring-wave" transform="translate(180 92)"><circle r={18} fill="#fff" /><path d="M-7 -5C-7 4 -2 9 7 9L9 4L4 1L1 3C-2 1 -3 0 -4 -3L-2 -6L-5 -10Z" fill="#4f8f74" /></g></>),
  talk: (<><rect width={360} height={190} fill="#f3dcc9" />{Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${i * 40} 0H${i * 40 + 22}V150H${i * 40}Z`} fill="#eccdb4" />)}<circle cx={180} cy={92} r={86} fill="#fff6e4" opacity={0.75} /><rect y={150} width={360} height={40} fill="#b98a68" /></>),
  plain: (<><rect width={360} height={190} fill="#d8ecf7" /><Cloud x={44} y={26} /><Cloud x={258} y={16} s={0.85} /><path d="M0 150Q90 104 180 138T360 124V190H0Z" fill="#b6d8a9" /></>)
};
const Table = ({ c, top }: { c: string; top: string }) => (<><rect y={166} width={360} height={24} fill={c} /><rect y={160} width={360} height={8} fill={top} /></>);
const Steam = ({ x }: { x: number }) => (<g transform={`translate(${x} 132)`}><path className="steam" d="M0 8Q-4 3 0 -2T0 -12" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" /></g>);
const Cup = ({ x }: { x: number }) => (<g><Steam x={x} /><path d={`M${x - 9} 145H${x + 9}L${x + 6} 161H${x - 6}Z`} fill="#fff" /></g>);
const FRONT: Record<Place, ReactNode> = {
  office: <Table c="#a98363" top="#c79f7c" />,
  school: <Table c="#c1935f" top="#dcb381" />,
  home: null,
  shop: <Table c="#d9744f" top="#f0b28d" />,
  food: (<><Table c="#8f6447" top="#b98660" /><Cup x={20} /><Cup x={340} /></>),
  street: null,
  train: null,
  counter: <Table c="#4f8f74" top="#7fb79d" />,
  phone: null,
  talk: (<><path d="M112 156H248L240 190H120Z" fill="#8a5f43" /><path d="M150 156Q152 138 164 132" fill="none" stroke="#4b4f58" strokeWidth={3} /><circle cx={166} cy={130} r={5} fill="#2b2f38" />{[24, 62, 300, 338].map((x, i) => <g key={x} fill="#6d4a35"><circle cx={x} cy={166 + (i % 2) * 4} r={12} /><path d={`M${x - 20} 192Q${x} 170 ${x + 20} 192Z`} /></g>)}</>),
  plain: null
};
