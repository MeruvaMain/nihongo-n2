// Hình vẽ các khung cảnh nổi tiếng ở Nhật (tự vẽ, khung 360 × 150). Giữa khung là công trình; góc phải dành cho cây hoa, góc trái cho Daruma.
import type { CSSProperties, ReactNode } from 'react';
import type { Landmark, LandmarkId } from './lib/landmarks';

/** Bầu trời, mặt trời (0 = sắp mọc, 1 = lên cao), mây, công trình; `children` nằm trên cùng. */
export function LandmarkView({ l, sun = 0.75, children }: { l: Landmark; sun?: number; children?: ReactNode }) {
  const id = `sky-${l.id}${children ? '' : '-t'}`;
  return (
    <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true" style={{ '--s1': l.sky[0], '--s2': l.sky[1] } as CSSProperties}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="sky-a" />
          <stop offset="1" className="sky-b" />
        </linearGradient>
      </defs>
      <rect width="360" height="150" fill={`url(#${id})`} />
      <g className="stars">
        {[[40, 22], [92, 40], [132, 14], [214, 24], [252, 12], [20, 54]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.3" />)}
      </g>
      <g className="sun" style={{ transform: `translateY(${-78 * sun}px)` }}>
        <circle cx="86" cy="112" r="28" className="sun-glow" />
        <circle cx="86" cy="112" r="17" className="sun-core" />
      </g>
      <g className="cloud c1"><path d="M30 44a9 9 0 0 1 16-6a12 12 0 0 1 22 3a8 8 0 0 1 2 16H32a7 7 0 0 1-2-13z" /></g>
      <g className="cloud c2"><path d="M214 34a7 7 0 0 1 13-4a10 10 0 0 1 18 2a6 6 0 0 1 1 13h-31a6 6 0 0 1-1-11z" /></g>
      <g>{ART[l.id]}</g>
      <rect width="360" height="150" className="night" />
      {children}
    </svg>
  );
}

const RED = '#d9442c';
const Hills = ({ a = '#a8cf9b', b = '#86b97c' }: { a?: string; b?: string }) => (
  <>
    <path d="M0 114Q90 98 190 112T360 106V150H0Z" fill={a} />
    <path d="M0 132Q120 120 220 130T360 124V150H0Z" fill={b} />
  </>
);
const Ripples = ({ at }: { at: [number, number, number][] }) => (
  <g className="drift">{at.map(([x, y, w]) => <path key={x + '-' + y} d={`M${x} ${y}h${w}`} stroke="#fff" strokeOpacity={0.6} strokeWidth={2} strokeLinecap="round" />)}</g>
);
/** Cổng torii: x giữa, y đỉnh, w bề ngang mái, h chiều cao. */
const Torii = ({ x, y, w, h, c = RED }: { x: number; y: number; w: number; h: number; c?: string }) => {
  const p = w * 0.34, t = w * 0.075;
  return (
    <g>
      <path d={`M${x - p - t / 2 - t * 0.3} ${y + h}L${x - p - t / 2 + t * 0.2} ${y + h * 0.12}h${t}L${x - p + t / 2 + t * 0.1} ${y + h}ZM${x + p + t / 2 + t * 0.3} ${y + h}L${x + p + t / 2 - t * 0.2} ${y + h * 0.12}h${-t}L${x + p - t / 2 - t * 0.1} ${y + h}Z`} fill={c} />
      <rect x={x - p - t * 0.95} y={y + h * 0.93} width={t * 1.5} height={h * 0.07} fill="#3a2d2a" />
      <rect x={x + p - t * 0.55} y={y + h * 0.93} width={t * 1.5} height={h * 0.07} fill="#3a2d2a" />
      <rect x={x - w * 0.42} y={y + h * 0.3} width={w * 0.84} height={h * 0.075} fill={c} />
      <rect x={x - w * 0.045} y={y + h * 0.13} width={w * 0.09} height={h * 0.18} fill={c} />
      <path d={`M${x - w * 0.5} ${y}Q${x} ${y + h * 0.1} ${x + w * 0.5} ${y}L${x + w * 0.46} ${y + h * 0.13}Q${x} ${y + h * 0.2} ${x - w * 0.46} ${y + h * 0.13}Z`} fill={c} />
      <path d={`M${x - w * 0.53} ${y - h * 0.03}Q${x} ${y + h * 0.08} ${x + w * 0.53} ${y - h * 0.03}L${x + w * 0.5} ${y + h * 0.045}Q${x} ${y + h * 0.13} ${x - w * 0.5} ${y + h * 0.045}Z`} fill="#3a2d2a" />
    </g>
  );
};
/** Mái Nhật: hai đầu hơi cong lên. */
const Roof = ({ x, y, w, h, top = 0.5, c }: { x: number; y: number; w: number; h: number; top?: number; c: string }) => (
  <path d={`M${x - (w * top) / 2} ${y}H${x + (w * top) / 2}Q${x + w * 0.4} ${y + h * 0.8} ${x + w / 2} ${y + h * 0.7}L${x + w / 2 - 2} ${y + h}H${x - w / 2 + 2}L${x - w / 2} ${y + h * 0.7}Q${x - w * 0.4} ${y + h * 0.8} ${x - (w * top) / 2} ${y}Z`} fill={c} />
);
const Pine = ({ x, y, s = 1, c = '#4f8a5b' }: { x: number; y: number; s?: number; c?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={-2} y={-12} width={4} height={13} fill="#7a5a44" />
    <path d="M0 -46L12 -28H7L16 -10H-16L-7 -28H-12Z" fill={c} />
  </g>
);
const Blossom = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill="#f7b8ca"><circle r={9} /><circle cx={11} cy={3} r={8} /><circle cx={-11} cy={3} r={8} /><circle cx={4} cy={-7} r={7} fill="#fbd0dc" /></g>
);

const Hall = () => (
  <>
    <rect x={122} y={86} width={92} height={22} fill="#fff7e6" />
    <path d="M122 86h92M130 86v22M148 86v22M168 86v22M188 86v22M206 86v22" stroke="#7a5238" strokeWidth={3} />
    <rect x={116} y={106} width={104} height={4} fill="#8f6a4c" />
    <Roof x={168} y={73} w={118} h={13} top={0.78} c="#6b5a4c" />
    <rect x={128} y={58} width={80} height={16} fill="#f0b93a" />
    <path d="M128 69h80M144 58v16M160 58v16M176 58v16M192 58v16" stroke="#c98d17" strokeWidth={2} />
    <Roof x={168} y={46} w={106} h={12} top={0.66} c="#7a6856" />
    <rect x={143} y={34} width={50} height={13} fill="#f6c84c" />
    <path d="M143 43h50M155 34v13M168 34v13M181 34v13" stroke="#c98d17" strokeWidth={2} />
    <Roof x={168} y={20} w={76} h={14} top={0.06} c="#7a6856" />
    <path d="M168 20V14M168 14q-6 -1 -8 -5q5 0 8 3q3 -4 8 -4q-2 5 -8 6" stroke="#e0a21f" strokeWidth={1.6} fill="#f6c84c" />
  </>
);
const Tier = ({ y, w, h, rw, rh }: { y: number; w: number; h: number; rw: number; rh: number }) => (
  <>
    <rect x={168 - w / 2} y={y} width={w} height={h} fill="#fffdf6" />
    <path d={`M${168 - w / 2 + 6} ${y + h * 0.62}H${168 + w / 2 - 6}`} stroke="#59686b" strokeWidth={h * 0.32} strokeDasharray="5 6" />
    <Roof x={168} y={y - rh + 1} w={rw} h={rh} top={0.72} c="#4b9384" />
  </>
);
const House = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-30 0V-22L0 -66L30 -22V0Z" fill="#a57b58" />
    <path d="M-30 -20H30M-20 -36H20" stroke="#7d5a40" strokeWidth={3} />
    <g fill="#ffd77a"><rect x={-20} y={-14} width={11} height={11} /><rect x={-5.5} y={-14} width={11} height={11} /><rect x={9} y={-14} width={11} height={11} /><rect x={-11} y={-31} width={9} height={8} /><rect x={2} y={-31} width={9} height={8} /><rect x={-4} y={-47} width={8} height={7} /></g>
    <path d="M0 -78L-43 -14L-33 -11L0 -61L33 -11L43 -14Z" fill="#8a6a50" />
    <path d="M0 -84L-45 -18Q-38 -12 -34 -19L0 -70L34 -19Q38 -12 45 -18Z" fill="#fff" />
  </g>
);
const Deer = ({ x, y, s = 1, flip, stag }: { x: number; y: number; s?: number; flip?: boolean; stag?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
    <path d="M-13 -20V0M-7 -20V0M8 -20V0M14 -20V0" stroke="#a86f3d" strokeWidth={3.6} strokeLinecap="round" />
    <path d="M-20 -27q-6 -2 -6 -7q5 0 8 3" fill="#fff" />
    <ellipse cx={0} cy={-25} rx={20} ry={10.5} fill="#c98a52" />
    <path d="M-12 -18Q0 -13 12 -18" stroke="#f3dfc4" strokeWidth={4} strokeLinecap="round" fill="none" />
    <path d="M11 -22L16 -50L25 -47L20 -20Z" fill="#c98a52" />
    <g className="sway">
      {stag && <path d="M20 -58Q12 -66 14 -78M15 -68L8 -73M24 -58Q30 -66 27 -78M28 -68L34 -73" stroke="#7d5a40" strokeWidth={2.4} strokeLinecap="round" fill="none" />}
      <path d="M17 -55q-9 -3 -11 -8q8 -1 13 4" fill="#b87b45" />
      <path d="M15 -52Q16 -60 24 -59Q33 -58 37 -50Q37 -45 30 -45Q17 -43 15 -52Z" fill="#c98a52" />
      <circle cx={25} cy={-53} r={1.8} fill="#2a211c" /><circle cx={36} cy={-49.5} r={1.8} fill="#2a211c" />
    </g>
    <g fill="#fbe9d2"><circle cx={-9} cy={-30} r={1.7} /><circle cx={-2} cy={-27} r={1.7} /><circle cx={4} cy={-31} r={1.7} /><circle cx={-13} cy={-25} r={1.7} /><circle cx={9} cy={-26} r={1.7} /></g>
  </g>
);
const Bamboo = ({ x, w, c, d }: { x: number; w: number; c: string; d: number }) => (
  <g>
    <rect x={x - w / 2} y={0} width={w} height={138} fill={c} />
    <path d={[0, 1, 2, 3, 4].map((i) => `M${x - w / 2 - 0.6} ${d + i * 31}h${w + 1.2}`).join('')} stroke="#d9ecb6" strokeWidth={2} />
    <path d={`M${x - w * 0.2} 0V138`} stroke="#fff" strokeOpacity={0.22} strokeWidth={w * 0.2} />
  </g>
);
const Leaves = ({ x, y, s = 1, c = '#8dbb57' }: { x: number; y: number; s?: number; c?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><g className="sway top"><path d="M0 0Q-18 4 -26 20Q-8 18 0 0ZM0 0Q-6 14 -2 30Q8 16 0 0ZM0 0Q16 6 22 22Q6 18 0 0ZM0 0Q20 -4 32 6Q14 12 0 0Z" fill={c} /></g></g>
);

const ART: Record<LandmarkId, ReactNode> = {
  fuji: (
    <>
      <path d="M46 130L150 40Q158 34 166 38Q174 34 182 40L290 130Z" fill="#7f98c2" />
      <path d="M150 40Q158 34 166 38Q174 34 182 40L204 58L190 56L181 68L170 57L159 71L149 57L129 58Z" fill="#fff" />
      <Hills />
    </>
  ),
  miyajima: (
    <>
      <path d="M0 98Q40 66 92 80T190 74T290 70T360 88V110H0Z" fill="#8fbf9a" />
      <path d="M0 102Q60 84 130 94T270 88T360 98V112H0Z" fill="#74ab86" />
      <rect y={98} width={360} height={52} fill="#62b2c9" />
      <path d="M0 98H360" stroke="#fff" strokeOpacity={0.5} strokeWidth={2} />
      {[122, 214].map((x) => <g key={x} fill="#c23a25"><rect x={x - 3} y={68} width={6} height={43} /><path d={`M${x - 8} 67h16l-3 -5h-10z`} fill="#3a2d2a" /></g>)}
      <rect x={114} y={82} width={108} height={4} fill="#c23a25" />
      <Torii x={168} y={24} w={122} h={88} />
      <path d="M124 113h20v24h-16zM192 113h20l-4 24h-16z" fill="#d08a84" opacity={0.6} />
      <Ripples at={[[20, 118, 34], [84, 130, 26], [150, 124, 36], [226, 118, 24], [290, 132, 40], [40, 142, 22], [200, 140, 30]]} />
    </>
  ),
  fushimi: (
    <>
      <path d="M0 40Q30 18 62 34T130 26T206 22T290 30T360 24V150H0Z" fill="#7fb283" />
      <path d="M0 70Q40 52 90 66T200 60T360 58V150H0Z" fill="#609a69" />
      <path d="M160 92H176L232 150H104Z" fill="#dccdb4" />
      <path d="M154 100H182M144 112H192M132 126H204" stroke="#c4b294" strokeWidth={2} />
      {[0.2, 0.28, 0.38, 0.52, 0.72, 1].map((k, i) => <Torii key={k} x={168} y={84 - 66 * k} w={168 * k} h={8 + 116 * k} c={['#a83520', '#b53a23', '#c24026', '#cd4429', '#da4a2c', '#e6522f'][i]} />)}
    </>
  ),
  kinkaku: (
    <>
      <path d="M0 78Q50 38 118 58T230 50T360 66V120H0Z" fill="#8dbd8b" />
      <Pine x={96} y={108} s={1.05} /><Pine x={70} y={110} s={0.8} c="#5f9a69" /><Pine x={240} y={108} s={1.15} /><Pine x={266} y={110} s={0.8} c="#5f9a69" />
      <rect y={108} width={360} height={42} fill="#7cc0c8" />
      <Hall />
      <g transform="translate(0 220) scale(1 -1)" opacity={0.32}><Hall /></g>
      <Ripples at={[[60, 122, 30], [140, 130, 44], [226, 120, 30], [280, 136, 34], [100, 142, 26]]} />
      <path d="M0 108H112M224 108H360" stroke="#6da06f" strokeWidth={5} strokeLinecap="round" />
    </>
  ),
  kaminarimon: (
    <>
      <path d="M0 118V84H30V72H58V118M270 118V74H300V88H360V118" fill="#c8d3dc" />
      <rect y={116} width={360} height={34} fill="#ddd0bd" />
      <path d="M150 150L160 116H176L186 150Z" fill="#efe6d8" />
      <rect x={98} y={56} width={140} height={62} fill="#7c2c20" />
      <rect x={140} y={62} width={56} height={56} fill="#fbe7c4" />
      {[96, 128, 196, 228].map((x) => <g key={x}><rect x={x} y={52} width={12} height={66} fill={RED} /><rect x={x - 1} y={114} width={14} height={6} fill="#4b4540" /></g>)}
      <rect x={90} y={50} width={156} height={9} fill={RED} />
      <path d="M96 48H240" stroke="#f2e6cf" strokeWidth={5} strokeDasharray="8 6" />
      <Roof x={168} y={18} w={198} h={27} top={0.62} c="#55646e" />
      <rect x={104} y={14} width={128} height={6} rx={2} fill="#3f4c55" />
      <path d="M126 22L120 38M147 22L144 38M168 22V38M189 22L192 38M210 22L216 38" stroke="#77868f" strokeWidth={2} />
      <g className="sway top">
        <rect x={150} y={56} width={36} height={6} rx={2} fill="#2f2a28" />
        <rect x={143} y={61} width={50} height={46} rx={14} fill="#e23d2a" />
        <path d="M145 71H191M143 80H193M143 89H193M145 98H191" stroke="#b92c1c" strokeWidth={1.4} />
        <rect x={150} y={106} width={36} height={6} rx={2} fill="#2f2a28" />
        <text x={168} y={82} className="spot-sign">雷</text><text x={168} y={101} className="spot-sign">門</text>
      </g>
      {[[70, 100], [84, 100], [252, 100], [266, 100]].map(([x, y]) => <g key={x}><path d={`M${x} ${y - 12}v6`} stroke="#6b5a4c" strokeWidth={1.4} /><rect x={x - 5} y={y - 7} width={10} height={13} rx={4} fill="#f2674e" /></g>)}
    </>
  ),
  tokyo: (
    <>
      <path d="M0 150V92H22V76H46V98H64V64H90V88H112V104H226V84H248V62H274V90H296V72H322V96H360V150Z" fill="#8f93c4" />
      <path d="M0 150V112H34V96H58V116H84V100H104V122H232V108H258V94H282V114H314V100H338V118H360V150Z" fill="#6d72a8" />
      <g fill="#ffe3a0">{[[70, 72], [78, 72], [70, 82], [254, 70], [264, 70], [254, 80], [302, 80], [310, 90], [30, 84], [38, 84], [40, 104], [48, 104], [90, 108], [264, 102], [272, 102], [320, 108], [66, 124], [244, 116], [24, 122], [300, 122]].map(([x, y], i) => <rect key={i} x={x} y={y} width={4.5} height={5} rx={1} />)}</g>
      <rect y={128} width={360} height={22} fill="#5f8f6c" />
      <path d="M167 6H169L171 38L178 74L206 130H190Q168 92 146 130H130L158 74L165 38Z" fill="#ee5a33" />
      <path d="M163 50H173L174 58H162ZM154 82H182L185 90H151ZM143 104H193L197 112H139Z" fill="#fff" />
      <path d="M165 40L173 50M171 40L163 50M162 60L176 72M174 60L160 72M152 92L172 103M184 92L164 103M139 113L152 122M197 113L184 122" stroke="#ffd9c7" strokeWidth={1.4} />
      <rect x={161} y={37} width={14} height={5} rx={1.5} fill="#fff" /><rect x={149} y={70} width={38} height={9} rx={2} fill="#fff" /><path d="M153 74.5H183" stroke="#6d72a8" strokeWidth={3} strokeDasharray="4 2" />
      <circle cx={168} cy={6} r={2.4} fill="#ff3b30" className="blink" />
      {[24, 58, 92, 246, 284].map((x) => <circle key={x} cx={x} cy={130} r={11} fill="#6da67a" />)}
    </>
  ),
  osaka: (
    <>
      <Hills a="#b5d8a5" b="#93c287" />
      <path d="M106 96H230L246 132H90Z" fill="#bdb6a6" />
      <path d="M102 105H234M98 114H238M94 123H242M124 96L120 105M148 96V105M172 96V105M196 96L198 105M218 96L222 105M112 105L108 114M136 105L134 114M160 105V114M184 105V114M208 105L210 114M102 114L99 123M126 114L124 123M150 114V123M176 114V123M200 114L201 123M224 114L228 123" stroke="#9a9384" strokeWidth={1.6} />
      <Tier y={82} w={104} h={15} rw={128} rh={11} />
      <path d="M150 82L168 68L186 82Z" fill="#fffdf6" stroke="#3d7d70" strokeWidth={3} />
      <Tier y={62} w={82} h={11} rw={106} rh={10} />
      <Tier y={45} w={62} h={9} rw={84} rh={9} />
      <path d="M156 45L168 35L180 45Z" fill="#fffdf6" stroke="#3d7d70" strokeWidth={2.6} />
      <rect x={146} y={27} width={44} height={10} fill="#2f3a3d" /><path d="M150 32H186" stroke="#f0c14b" strokeWidth={3} strokeDasharray="6 4" />
      <Roof x={168} y={13} w={62} h={14} top={0.5} c="#4b9384" />
      <path d="M153 13q-5 -2 -4 -8q4 2 6 7M183 13q5 -2 4 -8q-4 2 -6 7" fill="#f0c14b" />
      <Blossom x={82} y={120} /><Blossom x={104} y={130} s={0.9} /><Blossom x={250} y={122} /><Blossom x={228} y={132} s={0.85} />
    </>
  ),
  arashiyama: (
    <>
      <path d="M0 96Q80 84 168 92T360 90V150H0Z" fill="#b5d68b" />
      <path d="M162 88H174L222 150H98Z" fill="#e6d9b8" />
      {[130, 138, 145, 191, 198, 206].map((x, i) => <rect key={x} x={x} y={0} width={3} height={104} fill={i % 2 ? '#a9cc7b' : '#9cc36e'} />)}
      {([[118, 7, '#8fba5f', 12], [104, 9, '#7dac4f', 24], [86, 10, '#8fba5f', 6], [66, 12, '#6d9e43', 18], [44, 12, '#82b154', 28], [20, 14, '#66973d', 10], [218, 7, '#8fba5f', 20], [232, 9, '#7dac4f', 8], [250, 10, '#8fba5f', 26], [270, 12, '#6d9e43', 14], [294, 12, '#82b154', 4], [320, 13, '#66973d', 22], [346, 14, '#7dac4f', 12]] as [number, number, string, number][]).map(([x, w, c, d]) => <Bamboo key={x} x={x} w={w} c={c} d={d} />)}
      <path d="M0 150V128Q50 118 104 132L94 150ZM360 150V128Q300 118 232 132L242 150Z" fill="#7da957" />
      <path d="M0 131Q50 121 104 134M360 131Q300 121 232 134" stroke="#b08d5b" strokeWidth={4} fill="none" strokeDasharray="3 2" />
      <Leaves x={60} y={2} s={1.2} /><Leaves x={112} y={-2} c="#7aa948" /><Leaves x={156} y={-8} s={1.1} /><Leaves x={196} y={-4} c="#7aa948" /><Leaves x={238} y={0} s={1.2} /><Leaves x={24} y={8} c="#7aa948" />
    </>
  ),
  shirakawa: (
    <>
      <path d="M0 96L48 44L84 74L130 28L180 70L226 34L276 78L320 48L360 84V130H0Z" fill="#a3b9cd" />
      <path d="M48 44L30 63L42 60L50 68L60 58L68 61ZM130 28L104 54L120 51L130 60L142 49L156 50ZM226 34L200 56L216 54L226 64L238 52L250 55ZM320 48L302 62L318 60L334 60Z" fill="#fff" />
      <path d="M0 112Q100 92 200 106T360 100V150H0Z" fill="#dfe8ef" />
      {[60, 74, 262, 278].map((x, i) => <g key={x}><Pine x={x} y={110 + (i % 2) * 3} s={0.8} c="#6f9282" /><path d={`M${x} ${74 + (i % 2) * 3}l7 10q-7 -3 -14 0z`} fill="#fff" /></g>)}
      <House x={224} y={114} s={0.62} /><House x={106} y={118} s={0.74} /><House x={166} y={124} s={1.08} />
      <path d="M0 126Q110 112 210 124T360 118V150H0Z" fill="#f7fafc" />
      <g fill="#fff">{[[34, 0], [70, 1.6], [112, 3], [150, 0.8], [196, 2.4], [236, 3.6], [270, 1.2], [318, 2.8], [346, 0.4], [16, 2.2]].map(([x, d]) => <circle key={x} cx={x} cy={0} r={2} className="flake" style={{ animationDelay: `${-d * 1.7}s` }} />)}</g>
    </>
  ),
  nara: (
    <>
      <path d="M0 102Q60 68 130 84T270 74T360 90V130H0Z" fill="#a9cda0" />
      <g>
        <rect x={117} y={36} width={22} height={72} fill="#c9573f" />
        {[0, 1, 2, 3, 4].map((i) => <g key={i}><rect x={117 - i} y={38 + i * 14} width={22 + i * 2} height={6} fill="#fff3dc" /><Roof x={128} y={27 + i * 14} w={46 + i * 5} h={9} top={0.5} c="#5a5f66" /></g>)}
        <path d="M128 27V6M124 11H132M124 15H132M124 19H132" stroke="#8a6d3b" strokeWidth={2} />
      </g>
      {[84, 156, 262].map((x, i) => <g key={x}><rect x={x - 2} y={92} width={4} height={18} fill="#8a6a50" /><circle cx={x} cy={84} r={14} fill={['#f0a34e', '#e2874a', '#eeb458'][i]} /><circle cx={x + 10} cy={91} r={9} fill={['#e58f45', '#efa552', '#e79a4b'][i]} /></g>)}
      <path d="M0 116Q100 100 200 112T360 106V150H0Z" fill="#a4cc84" />
      <path d="M0 134Q120 122 220 132T360 126V150H0Z" fill="#8cba6e" />
      <Deer x={92} y={128} s={0.72} />
      <Deer x={214} y={124} s={0.98} flip stag />
    </>
  )
};
