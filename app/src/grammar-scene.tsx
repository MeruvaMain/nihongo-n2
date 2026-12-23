// Sơ đồ động cho mẫu ngữ pháp: vẽ bằng SVG, chạy một lần rồi đứng yên (chạm để xem lại).
// Trạng thái gốc của mỗi hình là trạng thái CUỐI; hoạt ảnh chỉ có mốc "from" nên tắt hoạt ảnh vẫn đọc được sơ đồ.
import { useState, type CSSProperties, type ReactNode } from 'react';
import { useApp } from './lib/app-context';
import { SCENES, scenesOf, type Scene } from './lib/grammar-scenes';

type Tone = 'a' | 'b' | 'ok' | 'ng' | 'dim';
type Anim = 'pop' | 'up' | 'down' | 'left' | 'right' | 'far' | 'shake' | 'rise' | 'wide' | 'turn' | 'fade' | 'fall';
const at = (d: number, extra?: CSSProperties) => ({ '--d': `${d}s`, ...extra }) as CSSProperties;

/** Ô tròn góc có chữ. */
function Box({ x, y = 50, t = 'A', c = 'a', d = 0, anim = 'pop', w = 38, h = 34 }: { x: number; y?: number; t?: string; c?: Tone; d?: number; anim?: Anim; w?: number; h?: number }) {
  return (
    <g className={`gs-${anim}`} style={at(d)}>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={11} className={`gs-box ${c}`} />
      <text x={x} y={y + 5.5} className={`gs-t ${c}`}>
        {t}
      </text>
    </g>
  );
}
function Line({ p, c = 'dim', d = 0, dash = false, wide = false }: { p: string; c?: Tone; d?: number; dash?: boolean; wide?: boolean }) {
  // nét đứt không vẽ dần được (dùng chung stroke-dasharray) nên chỉ hiện dần
  return <path d={p} pathLength={dash ? undefined : 1} className={`gs-line ${c} ${dash ? 'dash gs-fade' : 'gs-draw'} ${wide ? 'wide' : ''}`} style={at(d)} />;
}
/** Mũi tên từ (x1,y1) tới (x2,y2). */
function Arrow({ x1, y1 = 50, x2, y2 = 50, c = 'dim', d = 0, dash = false }: { x1: number; y1?: number; x2: number; y2?: number; c?: Tone; d?: number; dash?: boolean }) {
  const a = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return (
    <>
      <Line p={`M${x1} ${y1}L${x2} ${y2}`} c={c} d={d} dash={dash} />
      <g transform={`translate(${x2} ${y2}) rotate(${a})`}>
        <path d="M-8 -6L1 0L-8 6" className={`gs-line ${c} gs-fade`} style={at(d + 0.35)} />
      </g>
    </>
  );
}
const Dot = ({ x, y = 50, r = 6, c = 'dim', d = 0, anim = 'pop' }: { x: number; y?: number; r?: number; c?: Tone; d?: number; anim?: Anim }) => (
  <circle cx={x} cy={y} r={r} className={`gs-fill ${c} gs-${anim}`} style={at(d)} />
);
const Cross = ({ x, y = 50, s = 9, d = 0 }: { x: number; y?: number; s?: number; d?: number }) => (
  <path d={`M${x - s} ${y - s}L${x + s} ${y + s}M${x + s} ${y - s}L${x - s} ${y + s}`} className="gs-line ng wide gs-pop" style={at(d)} />
);
const Tick = ({ x, y = 50, d = 0 }: { x: number; y?: number; d?: number }) => (
  <path d={`M${x - 8} ${y}L${x - 2} ${y + 7}L${x + 9} ${y - 7}`} pathLength={1} className="gs-line ok wide gs-draw" style={at(d)} />
);
const Bar = ({ x, y = 50, w, h = 14, c = 'a', d = 0, anim = 'wide' }: { x: number; y?: number; w: number; h?: number; c?: Tone; d?: number; anim?: Anim }) => (
  <rect x={x} y={y - h / 2} width={w} height={h} rx={Math.min(7, h / 2)} className={`gs-fill ${c} gs-${anim}`} style={at(d)} />
);
const Txt = ({ x, y = 50, t, c = 'dim', d = 0, s = 13 }: { x: number; y?: number; t: string; c?: Tone; d?: number; s?: number }) => (
  <text x={x} y={y + s * 0.36} className={`gs-t ${c} gs-fade`} style={at(d, { fontSize: s })}>
    {t}
  </text>
);
/** Người: đầu + thân. */
const Person = ({ x, y = 50, c = 'a', d = 0, anim = 'pop', s = 1 }: { x: number; y?: number; c?: Tone; d?: number; anim?: Anim; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <g className={`gs-${anim}`} style={at(d)}>
      <circle cy={-13} r={9} className={`gs-fill ${c}`} />
      <path d="M-15 18a15 15 0 0 1 30 0z" className={`gs-fill ${c}`} />
    </g>
  </g>
);
const Bubble = ({ x, y, w = 56, t, d = 0, flip = false }: { x: number; y: number; w?: number; t: string; d?: number; flip?: boolean }) => (
  <g className="gs-pop" style={at(d)}>
    <rect x={x - w / 2} y={y - 15} width={w} height={30} rx={13} className="gs-box b" />
    <path d={flip ? `M${x + 8} ${y + 14}l12 9l-3 -12z` : `M${x - 8} ${y + 14}l-12 9l3 -12z`} className="gs-fill b" />
    <text x={x} y={y + 5} className="gs-t b">
      {t}
    </text>
  </g>
);
/** Trục thời gian. */
const Axis = ({ y = 72 }: { y?: number }) => <Arrow x1={16} y1={y} x2={244} y2={y} />;
const Gauge = ({ v, c = 'a', d = 0.3 }: { v: number; c?: Tone; d?: number }) => (
  <>
    <Bar x={40} w={180} c="dim" anim="fade" />
    <Bar x={40} w={180 * v} c={c} d={d} />
  </>
);

const DRAW: Record<Scene, () => ReactNode> = {
  cause: () => (<><Box x={50} /><Arrow x1={78} x2={178} d={0.5} /><Box x={208} t="B" c="b" d={1} /></>),
  causeGood: () => (<><Box x={50} /><Arrow x1={78} x2={178} c="ok" d={0.5} /><Box x={208} t="B" c="ok" d={1} anim="up" /><Tick x={208} y={20} d={1.4} /></>),
  causeBad: () => (<><Box x={50} /><Arrow x1={78} x2={178} c="ng" d={0.5} /><Box x={208} t="B" c="ng" d={1} anim="down" /><Cross x={208} y={19} s={6} d={1.4} /></>),
  purpose: () => (<><Box x={50} /><Arrow x1={78} x2={176} d={0.9} /><circle cx={208} cy={50} r={27} className="gs-line b gs-pop" style={at(0.3)} /><circle cx={208} cy={50} r={16} className="gs-line b gs-pop" style={at(0.4)} /><Txt x={208} t="B" c="a" d={0.5} s={16} /></>),
  cond: () => (<><Box x={50} /><Arrow x1={76} x2={112} d={0.4} /><Line p="M128 14V30M128 70V86" c="a" wide /><Line p="M128 30L160 14" c="ok" wide d={0.7} /><Arrow x1={136} x2={180} d={0.9} c="ok" /><Box x={208} t="B" c="b" d={1.3} /></>),
  need: () => (<><Arrow x1={20} x2={92} y1={28} y2={28} d={0.2} /><Cross x={112} y={28} s={8} d={0.6} /><Box x={52} y={68} d={0.9} /><Arrow x1={78} y1={68} x2={174} y2={56} c="ok" d={1.3} /><Box x={208} t="B" c="b" d={1.7} /></>),
  contrast: () => (<><Box x={42} /><Arrow x1={70} x2={216} dash d={0.3} /><Line p="M70 50H122Q136 50 142 60L150 72" c="ng" d={0.8} /><Arrow x1={150} y1={74} x2={182} y2={76} c="ng" d={1.2} /><Box x={214} y={76} t="B" c="b" d={1.5} /></>),
  evenif: () => (<><Box x={44} y={26} t="A" d={0} /><Box x={44} y={74} t="không A" c="dim" w={62} d={0.2} /><Arrow x1={72} y1={28} x2={176} y2={46} d={0.6} /><Arrow x1={82} y1={72} x2={176} y2={55} d={0.6} /><Box x={208} t="B" c="b" d={1.1} /></>),
  opposite: () => (<><Box x={86} y={50} /><Arrow x1={86} y1={30} x2={86} y2={8} c="ok" d={0.4} /><Box x={174} y={50} t="B" c="b" d={0.6} /><Arrow x1={174} y1={70} x2={174} y2={92} c="ng" d={1} /></>),
  instant: () => (<><Axis /><Box x={106} y={42} /><Box x={150} y={42} t="B" c="b" d={0.45} anim="right" /><path d="M128 8l-6 10h6l-4 10" className="gs-line ng wide gs-pop" style={at(0.4)} /></>),
  just: () => (<><Axis /><Box x={140} y={42} /><Line p="M190 28V80" c="ng" d={0.6} /><Txt x={190} y={16} t="bây giờ" c="ng" d={0.6} /><Bar x={162} y={72} w={26} h={6} c="b" d={1} /></>),
  moment: () => (<><Axis y={64} /><Bar x={90} y={64} w={80} h={14} d={0.3} /><Dot x={74} y={64} r={7} c="b" d={0.8} /><Dot x={130} y={64} r={7} c="b" d={1.1} /><Dot x={186} y={64} r={7} c="b" d={1.4} /><Txt x={66} y={36} t="sắp" d={0.8} /><Txt x={130} y={36} t="đang" d={1.1} /><Txt x={194} y={36} t="vừa xong" d={1.4} /></>),
  when: () => (<><Axis /><Box x={130} y={74} /><Line p="M130 55V44" d={0.4} /><Box x={130} y={26} t="B" c="b" d={0.6} anim="down" /></>),
  before: () => (<><Axis /><Box x={76} y={42} t="B" c="b" d={0.2} /><Arrow x1={102} y1={42} x2={156} y2={42} d={0.7} /><Box x={186} y={42} d={1.1} /></>),
  after: () => (<><Axis /><Box x={66} y={42} /><Tick x={90} y={22} d={0.5} /><Arrow x1={96} y1={42} x2={156} y2={42} d={0.9} /><Box x={186} y={42} t="B" c="b" d={1.3} /></>),
  during: () => (<><Axis /><Bar x={40} y={50} w={180} h={22} d={0.1} /><Txt x={64} y={50} t="A" c="b" s={14} d={0.3} /><Box x={140} y={36} t="B" c="b" d={0.9} anim="down" /></>),
  window: () => (<><Axis /><rect x={40} y={36} width={180} height={24} rx={8} className="gs-line dim" /><Bar x={40} y={48} w={130} h={24} d={0.1} /><Txt x={60} y={48} t="A" c="b" s={14} d={0.3} /><Box x={132} y={30} t="B" c="b" d={0.8} anim="down" /><Txt x={196} y={48} t="hết" d={1.1} s={11} /></>),
  since: () => (<><Axis /><Box x={56} y={40} /><Bar x={56} y={72} w={156} h={10} c="b" d={0.5} /><Line p="M212 28V84" c="ng" d={1.1} /><Txt x={212} y={16} t="nay" c="ng" d={1.1} /></>),
  span: () => (<><Bar x={50} y={50} w={160} h={14} c="b" d={0.4} /><Box x={44} /><Box x={216} t="B" d={1} /></>),
  repeat: () => (<>{[44, 122, 200].map((x, i) => (<g key={x}><Box x={x} y={28} w={32} h={28} d={i * 0.6} /><Arrow x1={x} y1={44} x2={x} y2={58} d={i * 0.6 + 0.2} /><Box x={x} y={78} w={32} h={28} t="B" c="b" d={i * 0.6 + 0.4} /></g>))}</>),
  interval: () => (<><Axis y={60} />{[40, 90, 140, 190].map((x, i) => (<g key={x}><Dot x={x} y={60} r={9} c="a" d={i * 0.4} />{i < 3 && <Line p={`M${x + 4} 46Q${x + 25} 24 ${x + 46} 46`} c="b" d={i * 0.4 + 0.2} />}</g>))}</>),
  together: () => (<>{[0, 1, 2, 3].map((i) => (<g key={i}><rect x={34 + i * 20} y={76 - 14 - i * 13} width={14} height={14 + i * 13} rx={4} className="gs-fill a gs-rise" style={at(i * 0.35)} /><rect x={148 + i * 20} y={76 - 14 - i * 13} width={14} height={14 + i * 13} rx={4} className="gs-fill b gs-rise" style={at(i * 0.35 + 0.12)} /></g>))}<Txt x={70} y={90} t="A" c="a" /><Txt x={184} y={90} t="B" c="a" /></>),
  trend: () => (<><Line p="M30 84Q110 80 150 54T226 20" c="a" d={0.2} wide /><path d="M212 20L228 19L222 34" className="gs-line a wide gs-fade" style={at(0.8)} />{[60, 110, 160].map((x, i) => (<Dot key={x} x={x} y={[82, 73, 49][i]} r={5} c="b" d={0.3 + i * 0.25} />))}</>),
  lean: () => (<><path d="M130 78L112 92H148Z" className="gs-fill dim" /><g className="gs-turn" style={at(0.3)}><Line p="M50 66L210 90" c="dim" wide /><Box x={186} y={64} w={34} h={30} d={0} /></g></>),
  only: () => (<>{[28, 68, 130, 192, 232].map((x, i) => (<Dot key={x} x={x} r={i === 2 ? 1 : 11} c="dim" anim="fade" />))}<Box x={130} d={0.5} /><circle cx={130} cy={50} r={32} className="gs-line b wide gs-pop" style={at(0.9)} /></>),
  add: () => (<><Box x={78} /><Txt x={130} t="+" c="a" d={0.5} s={26} /><Box x={182} t="B" c="b" d={0.8} anim="left" /></>),
  combine: () => (<><Box x={44} y={28} w={32} h={28} anim="right" /><Box x={44} y={74} w={32} h={28} t="B" c="b" anim="right" d={0.2} /><Arrow x1={66} y1={32} x2={118} y2={46} d={0.5} /><Arrow x1={66} y1={70} x2={118} y2={54} d={0.5} /><circle cx={172} cy={50} r={40} className="gs-fill ok gs-pop" style={at(0.9)} /><Txt x={172} t="A + B" c="b" s={17} d={1} /></>),
  compare: () => (<><rect x={72} y={22} width={40} height={56} rx={8} className="gs-fill a gs-rise" /><rect x={148} y={48} width={40} height={30} rx={8} className="gs-fill b gs-rise" style={at(0.3)} /><Txt x={92} y={90} t="A" c="a" /><Txt x={168} y={90} t="B" c="a" /><Line p="M112 22H196" dash d={0.7} c="ng" /><Arrow x1={204} y1={46} x2={204} y2={24} c="ng" d={0.9} /></>),
  best: () => (<><rect x={60} y={64} width={44} height={24} rx={6} className="gs-fill dim gs-rise" /><rect x={108} y={48} width={44} height={40} rx={6} className="gs-fill b gs-rise" style={at(0.2)} /><rect x={156} y={70} width={44} height={18} rx={6} className="gs-fill dim gs-rise" style={at(0.1)} /><Box x={130} y={28} d={0.6} anim="down" /></>),
  replace: () => (<><rect x={105} y={24} width={50} height={52} rx={14} className="gs-line dim dash" /><g opacity={0.35}><Box x={48} d={0.2} anim="right" /></g><Arrow x1={98} x2={74} d={0.2} /><Box x={130} t="B" c="b" d={0.7} anim="far" /></>),
  except: () => (<>{[34, 72, 110, 148].map((x, i) => (<g key={x}><Dot x={x} r={13} c="ok" d={i * 0.12} /></g>))}<Line p="M176 18V82" dash d={0.6} /><Box x={214} c="dim" d={0.8} anim="left" /><Cross x={214} y={50} s={14} d={1.2} /></>),
  without: () => (<><g opacity={0.4}><Box x={56} /></g><Cross x={56} s={15} d={0.4} /><Arrow x1={86} x2={176} d={0.8} /><Box x={208} t="B" c="b" d={1.2} /></>),
  base: () => (<><Bar x={62} y={78} w={136} h={24} d={0} /><Txt x={130} y={78} t="A" c="b" s={15} d={0.3} /><Box x={130} y={42} t="B" c="b" w={76} h={42} d={0.6} anim="down" /></>),
  under: () => (<><path d="M52 50Q60 10 130 10T208 50Z" className="gs-fill a gs-pop" /><Txt x={130} y={32} t="A" c="b" s={16} d={0.2} /><Line p="M130 50V60" d={0.3} /><Box x={130} y={76} t="B" c="b" d={0.6} anim="up" /></>),
  along: () => (<><Line p="M30 70Q80 10 130 50T230 34" c="a" wide d={0} /><Txt x={40} y={88} t="A" c="a" s={15} /><path d="M30 60Q80 0 130 40T222 25" pathLength={1} className="gs-line b gs-draw slow" style={at(0.7)} /><Box x={226} y={62} t="B" c="b" w={30} h={26} d={1.5} /></>),
  around: () => (<><Box x={130} /><ellipse cx={130} cy={50} rx={78} ry={36} className="gs-line dim dash" /><g className="gs-turn full" style={at(0.3)}><Dot x={130} y={14} r={9} c="b" anim="fade" /><Dot x={62} y={68} r={9} c="b" anim="fade" /><Dot x={198} y={68} r={9} c="b" anim="fade" /></g></>),
  via: () => (<><Dot x={30} r={10} c="dim" /><Arrow x1={46} x2={94} d={0.3} /><Box x={130} w={56} h={46} d={0.1} /><Arrow x1={164} x2={196} d={0.8} c="ok" /><Box x={224} t="B" c="b" d={1.2} w={36} /></>),
  depend: () => (<>{([[22, 'A¹', 'B¹', 'ok'], [50, 'A²', 'B²', 'b'], [78, 'A³', 'B³', 'ng']] as [number, string, string, Tone][]).map(([y, a, b, c], i) => (<g key={y}><Box x={58} y={y} w={36} h={23} t={a} d={i * 0.4} /><Arrow x1={82} y1={y} x2={172} y2={y} d={i * 0.4 + 0.15} /><Box x={204} y={y} w={36} h={23} t={b} c={c} d={i * 0.4 + 0.4} /></g>))}</>),
  view: () => (<><Person x={48} y={52} /><Txt x={48} y={84} t="A" c="a" s={14} /><path d="M68 40L206 18V82Z" className="gs-cone gs-wide" style={at(0.4)} /><Dot x={194} r={16} c="b" d={0.9} /></>),
  toward: () => (<><Dot x={36} r={11} c="b" /><Arrow x1={54} x2={170} d={0.4} c="b" /><Box x={204} w={46} h={42} d={0.2} /></>),
  topic: () => (<><path d="M130 4L78 88H182Z" className="gs-cone gs-fade" style={at(0.2)} /><Dot x={40} y={68} r={10} anim="fade" /><Dot x={220} y={68} r={10} anim="fade" /><Box x={130} y={64} w={46} d={0.5} /></>),
  hear: () => (<><Person x={40} y={62} c="dim" /><Bubble x={92} y={28} t="…A…" d={0.4} /><Arrow x1={126} y1={36} x2={176} y2={56} d={0.9} dash /><Person x={208} y={62} d={0.2} /></>),
  guess: () => (<><Person x={60} y={62} /><circle cx={92} cy={38} r={4} className="gs-fill dim gs-pop" style={at(0.3)} /><circle cx={106} cy={30} r={6} className="gs-fill dim gs-pop" style={at(0.45)} /><g className="gs-pop" style={at(0.7)}><rect x={122} y={10} width={92} height={50} rx={24} className="gs-line b dash" /><text x={168} y={41} className="gs-t a">A ?</text></g></>),
  maybe: () => (<><Gauge v={0.2} c="b" /><Txt x={76} y={26} t="vẫn có thể" d={0.9} c="a" /><Txt x={40} y={76} t="0%" s={11} /><Txt x={220} y={76} t="100%" s={11} /></>),
  sure: () => (<><Gauge v={0.95} c="ok" /><Tick x={212} y={24} d={1} /><Txt x={40} y={76} t="0%" s={11} /><Txt x={220} y={76} t="100%" s={11} /></>),
  risk: () => (<><Box x={52} /><Arrow x1={80} x2={150} dash d={0.5} c="ng" /><path d="M196 16L232 80H160Z" className="gs-box ng gs-pop gs-warn" style={at(0.9)} /><Txt x={196} y={58} t="!" c="b" s={30} d={1.1} /></>),
  notall: () => (<>{[0, 1, 2, 3, 4].map((i) => (<g key={i}><Dot x={42 + i * 44} r={15} c={i === 3 ? 'dim' : 'a'} d={i * 0.15} /></g>))}<Cross x={174} s={8} d={1} /></>),
  seem: () => (<><Box x={74} d={0} w={50} h={46} /><Txt x={130} t="≈" c="a" d={0.5} s={28} /><g className="gs-pop" style={at(0.8)}><rect x={161} y={27} width={50} height={46} rx={11} className="gs-line b dash wide" /><text x={186} y={56} className="gs-t a">A?</text></g></>),
  no: () => (<><Dot x={36} r={11} c="b" /><Arrow x1={54} x2={108} d={0.3} /><rect x={122} y={14} width={12} height={72} rx={4} className="gs-fill ng gs-down" style={at(0.6)} /><g opacity={0.45}><Box x={204} d={0.1} /></g><Cross x={128} y={50} s={12} d={1} /></>),
  forbid: () => (<><Box x={130} w={44} /><circle cx={130} cy={50} r={38} className="gs-line ng wide gs-pop" style={at(0.5)} /><Line p="M103 23L157 77" c="ng" wide d={0.8} /></>),
  hard: () => (<><path d="M30 88L190 26H236V88Z" className="gs-fill dim gs-fade" /><Box x={212} y={14} w={34} h={24} d={0.2} /><g className="gs-climb" style={at(0.4)}><circle cx={104} cy={47} r={11} className="gs-fill b" /></g><Txt x={76} y={34} t="…" c="ng" s={20} d={1.3} /></>),
  must: () => (<><Dot x={34} r={11} c="b" /><Line p="M50 44L120 20" d={0.2} /><Cross x={136} y={18} s={8} d={0.6} /><Line p="M50 50H120" d={0.2} /><Cross x={136} y={50} s={8} d={0.8} /><Arrow x1={50} y1={57} x2={176} y2={80} c="ok" d={1.2} /><Box x={208} y={80} h={30} d={1.6} /></>),
  noneed: () => (<><g opacity={0.4}><Box x={74} y={30} /></g><Cross x={74} y={30} s={13} d={0.5} /><Line p="M30 78H186" c="ok" d={0.8} wide /><circle cx={212} cy={72} r={18} className="gs-line ok wide gs-pop" style={at(1.3)} /><Tick x={212} y={72} d={1.5} /></>),
  should: () => (<><Line p="M130 92V20" d={0} wide /><path d="M130 22H196L212 36L196 50H130Z" className="gs-box ok gs-pop" style={at(0.5)} /><text x={166} y={42} className="gs-t ok gs-fade" style={at(0.6)}>A</text><path d="M130 54H78L64 66L78 78H130Z" className="gs-box dim gs-pop" style={at(0.2)} /><Tick x={230} y={36} d={1} /></>),
  rule: () => (<><rect x={92} y={10} width={76} height={82} rx={8} className="gs-line a wide gs-pop" /><Line p="M106 30H154" d={0.3} /><Line p="M106 44H154" d={0.45} /><Line p="M106 58H132" d={0.6} /><g className="gs-stamp" style={at(1)}><circle cx={156} cy={74} r={17} className="gs-line ng wide" /><text x={156} y={79} className="gs-t ng" style={{ fontSize: 14 }}>定</text></g></>),
  decide: () => (<><Dot x={34} r={11} c="b" /><Line p="M50 44L178 22" dash /><Line p="M50 50H178" dash /><Arrow x1={50} y1={57} x2={174} y2={78} c="ok" d={0.9} /><Dot x={196} y={20} r={10} /><Dot x={196} y={50} r={10} /><Box x={206} y={80} h={30} d={1.3} /></>),
  force: () => (<><Person x={48} y={58} c="ng" s={1.2} anim="right" /><Arrow x1={76} x2={118} c="ng" d={0.4} /><Person x={142} y={62} c="b" d={0.1} anim="shake" /><Arrow x1={164} x2={192} d={0.9} /><Box x={220} w={34} d={1.2} /></>),
  burst: () => (<><rect x={92} y={24} width={76} height={62} rx={12} className="gs-line a wide" /><rect x={97} y={42} width={66} height={39} rx={8} className="gs-fill b gs-rise" style={at(0.1)} />{([[130, 20, 130, 4], [100, 18, 78, 6], [160, 18, 182, 6]] as const).map(([a, b, c, d], i) => (<Arrow key={i} x1={a} y1={b} x2={c} y2={d} c="ng" d={0.8 + i * 0.1} />))}</>),
  extreme: () => (<><rect x={40} y={40} width={150} height={20} rx={8} className="gs-line dim" /><Bar x={40} w={184} h={20} c="ng" d={0.2} /><Line p="M190 28V72" d={0} c="a" /><Txt x={190} y={16} t="mức thường" s={11} /><Txt x={234} y={30} t="!!" c="ng" s={18} d={0.8} /></>),
  level: () => (<><rect x={40} y={40} width={180} height={20} rx={8} className="gs-line dim" /><Bar x={40} w={140} h={20} c="b" d={0.4} /><Line p="M180 34V66" c="a" wide d={0.1} /><Box x={180} y={18} w={30} h={24} d={0.9} anim="down" /></>),
  keep: () => (<>{[52, 130, 208].map((x, i) => (<g key={x}><Box x={x} y={40} d={i * 0.5} />{i < 2 && <Txt x={x + 39} y={40} t="=" c="a" s={20} d={i * 0.5 + 0.3} />}</g>))}<Axis y={78} /></>),
  part: () => (<><Gauge v={0.45} c="a" /><Line p="M121 30V70" c="ng" wide d={1} /><Txt x={121} y={16} t="mới tới đây" c="ng" s={12} d={1} /></>),
  full: () => (<><Gauge v={1} c="ok" /><Tick x={130} y={24} d={1.1} /></>),
  covered: () => (<>{Array.from({ length: 15 }, (_, i) => (<g key={i}><circle cx={46 + (i % 5) * 42} cy={22 + Math.floor(i / 5) * 28} r={11} className="gs-fill a gs-pop" style={at((i * 7) % 15 * 0.07)} /><text x={46 + (i % 5) * 42} y={26 + Math.floor(i / 5) * 28} className="gs-t b gs-fade" style={at((i * 7) % 15 * 0.07, { fontSize: 11 })}>A</text></g>))}</>),
  list: () => (<><Box x={56} /><Box x={114} t="B" c="b" d={0.4} /><Dot x={160} r={5} d={0.8} /><Dot x={182} r={5} d={0.95} /><Dot x={204} r={5} d={1.1} /></>),
  trigger: () => (<>{[0, 1, 2, 3, 4].map((i) => (<rect key={i} x={48 + i * 38} y={24} width={13} height={62} rx={4} className={`gs-fill ${i ? 'b' : 'a'} gs-domino`} style={at(i * 0.22)} />))}<Txt x={36} y={34} t="A" c="a" s={15} /><Line p="M24 88H236" /></>),
  once: () => (<><Line p="M130 12V88" c="ng" wide d={0.2} /><Box x={86} d={0} anim="right" /><Arrow x1={114} x2={186} c="ok" d={0.6} /><Box x={216} t="B" c="b" d={1} /><Line p="M186 78H150" dash d={1.3} /><Cross x={140} y={78} s={7} d={1.4} /></>),
  stop: () => (<><Line p="M24 50H118" c="b" wide d={0.1} /><Box x={136} d={0.6} /><Line p="M166 50H236" dash d={0.9} /><Txt x={200} y={30} t="hết" c="ng" d={1.1} /></>),
  longend: () => (<><Dot x={26} y={24} r={8} c="a" /><path d="M34 24H176Q200 24 200 38T176 52H70Q50 52 50 66T70 80H176" pathLength={1} className="gs-line dim wide gs-draw slow" style={at(0.2)} /><Box x={208} y={80} t="B" c="b" h={30} d={1.6} /><Txt x={26} y={44} t="A" c="a" /></>),
  side: () => (<><Bar x={30} y={36} w={200} h={24} d={0.1} /><Txt x={60} y={36} t="A" c="b" s={15} d={0.3} /><Line p="M120 48V64H136" c="b" d={0.7} /><Bar x={138} y={66} w={64} h={18} c="b" d={0.9} /><Txt x={170} y={66} t="B" c="b" s={13} d={1.1} /></>),
  aside: () => (<><g opacity={0.45}><Box x={56} y={26} w={34} h={28} d={0.2} anim="down" /></g><Line p="M112 74Q86 66 72 46" dash d={0.3} /><Box x={162} y={58} t="B" c="b" w={62} h={52} d={0.7} /></>),
  ignore: () => (<><rect x={110} y={14} width={34} height={30} rx={9} className="gs-box a gs-pop" /><text x={127} y={35} className="gs-t a">A</text><Line p="M108 46L96 54M127 50V58M146 46L158 54" c="ng" d={0.3} /><Line p="M50 76H180" c="ok" wide d={0.7} /><Box x={36} y={76} t="B" c="b" w={32} h={28} /><Arrow x1={180} y1={76} x2={222} y2={76} c="ok" d={1.1} /></>),
  both: () => (<><Bar x={50} y={34} w={170} h={22} d={0.2} /><Bar x={50} y={66} w={170} h={22} c="b" d={0.2} /><Txt x={34} y={34} t="A" c="a" s={15} /><Txt x={34} y={66} t="B" c="a" s={15} /></>),
  about: () => (<><Line p="M176 14V86" c="ng" wide d={0} /><Dot x={150} r={13} c="b" d={0.4} anim="right" /><Line p="M40 50H124" d={0.3} /><Box x={212} d={0.1} /></>),
  role: () => (<><Person x={130} y={62} c="b" s={1.3} /><path d="M112 34L118 12H142L148 34Z" className="gs-fill a gs-down" style={at(0.5)} /><rect x={104} y={32} width={52} height={6} rx={3} className="gs-fill a gs-down" style={at(0.5)} /><Txt x={130} y={24} t="A" c="b" s={13} d={0.8} /></>),
  want: () => (<><Person x={60} y={64} /><path d="M176 14l9 19l21 3l-15 14l4 21l-19 -10l-19 10l4 -21l-15 -14l21 -3z" className="gs-fill b gs-pop" style={at(0.6)} /><Txt x={176} y={46} t="A" c="b" s={14} d={0.8} />{[90, 108, 126].map((x, i) => (<Dot key={x} x={x} y={56 - i * 7} r={3 + i} d={0.2 + i * 0.12} />))}</>),
  heart: () => (<><rect x={98} y={48} width={64} height={42} rx={8} className="gs-box b gs-pop" /><text x={130} y={76} className="gs-t b">B</text><path d="M130 42C110 28 112 8 122 10C127 11 130 17 130 17C130 17 133 11 138 10C148 8 150 28 130 42Z" className="gs-fill ng gs-down" style={at(0.5)} /></>),
  regret: () => (<><Dot x={36} r={11} c="b" /><Arrow x1={52} y1={56} x2={184} y2={80} c="ng" d={0.2} /><Dot x={210} y={82} r={11} c="ng" d={0.6} /><Line p="M52 44L180 22" dash c="ok" d={1} /><Dot x={208} y={18} r={13} c="ok" d={1.2} /><Txt x={116} y={18} t="giá mà…" c="a" d={1.3} s={12} /></>),
  ask: () => (<><Person x={48} y={62} anim="shake" /><Bubble x={106} y={26} t="A nhé?" w={68} d={0.4} /><Person x={206} y={62} c="b" d={0.1} /></>),
  honor: () => (<><rect x={150} y={62} width={64} height={28} rx={6} className="gs-fill a gs-rise" style={at(0.3)} /><Person x={182} y={42} c="b" d={0.5} anim="up" /><Txt x={182} y={76} t="người trên" c="b" s={11} d={0.7} /><Person x={66} y={70} c="dim" /><Arrow x1={228} y1={64} x2={228} y2={24} c="ok" d={0.9} /></>),
  humble: () => (<><Person x={182} y={46} c="b" /><Person x={78} y={70} c="a" d={0.4} anim="down" /><Txt x={34} y={74} t="tôi" c="a" s={13} d={0.6} /><Arrow x1={112} y1={26} x2={112} y2={66} c="ok" d={0.8} /><Line p="M150 68H214" d={0} wide /></>),
  polite: () => (<><Person x={70} y={60} anim="down" /><Person x={190} y={60} c="b" anim="down" d={0.2} /><Txt x={130} y={34} t="です・ます" c="a" s={14} d={0.6} /><Txt x={130} y={58} t="ございます" c="a" s={14} d={0.9} /></>),
  swing: () => (<><Box x={52} /><Box x={208} t="B" c="b" /><Line p="M66 28Q130 0 194 28" c="b" d={0.4} /><Line p="M194 72Q130 100 66 72" c="a" d={0.9} /><path d="M186 18L196 29L182 32M74 82L64 71L78 68" className="gs-line dim gs-fade" style={at(1.2)} /></>)
};

function SceneView({ scene }: { scene: Scene }) {
  const [run, setRun] = useState(0);
  return (
    <button type="button" className="gscene" onClick={(e) => (e.stopPropagation(), setRun((r) => r + 1))} aria-label={`Sơ đồ: ${SCENES[scene]}. Chạm để xem lại`}>
      <svg key={run} viewBox="0 0 260 100" aria-hidden="true">
        {DRAW[scene]()}
      </svg>
      <span className="gscene-cap">{SCENES[scene]}</span>
    </button>
  );
}

export function GrammarScenes({ id }: { id: string }) {
  const { settings } = useApp();
  const list = scenesOf(id);
  if (!settings.pictures || !list.length) return null;
  return (
    <div className="gscenes">
      {list.map((s) => (
        <SceneView key={s} scene={s} />
      ))}
    </div>
  );
}
