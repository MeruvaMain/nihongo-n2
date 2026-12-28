import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let state = 'suspended';
let speaking = false;
let hide = () => {};
let slow = 0; // loa mở chậm bao nhiêu mili giây
class Fake {
  destination = {};
  currentTime = 0;
  get state() { return state; }
  resume = async () => {
    await new Promise((r) => setTimeout(r, slow));
    state = 'running';
  };
  close = async () => {};
  suspend = async () => void (state = 'suspended');
  createOscillator = () => ({ frequency: {}, connect: (x: unknown) => x, start: () => {} });
  createGain = () => ({ gain: {}, connect: (x: unknown) => x });
}
const load = () => import('./audio-out');
beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  state = 'suspended';
  speaking = false;
  slow = 0;
  vi.stubGlobal('AudioContext', Fake);
  vi.stubGlobal('speechSynthesis', { get speaking() { return speaking; }, pending: false });
  vi.stubGlobal('navigator', { userActivation: { hasBeenActive: true } });
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: (_: string, f: () => void) => (hide = f) });
});
afterEach(() => (vi.useRealTimers(), vi.unstubAllGlobals()));

/** Bấm nghe, trả về số mili giây tới lúc được đọc. */
async function tap(whenAwake: (f: () => void) => void) {
  const t0 = performance.now();
  let at = -1;
  whenAwake(() => (at = performance.now() - t0));
  if (at < 0) await vi.advanceTimersByTimeAsync(3000);
  return at;
}

it('lần đầu chờ loa thức, các lần sau đọc ngay', async () => {
  const { whenAwake, WARM } = await load();
  const first = await tap(whenAwake);
  expect(first).toBeGreaterThanOrEqual(WARM);
  expect(first).toBeLessThan(WARM + 60);
  expect(await tap(whenAwake)).toBe(0);
});
it('loa mở chậm thì chờ thêm cho đủ, nhưng không quá giới hạn', async () => {
  const { whenAwake, WARM, LIMIT } = await load();
  slow = 400;
  expect(await tap(whenAwake)).toBeGreaterThanOrEqual(400 + WARM);
  vi.resetModules();
  state = 'suspended';
  slow = 2500;
  const again = await load();
  expect(await tap(again.whenAwake)).toBeLessThan(LIMIT + 60);
});
it('loa kẹt không chạy: vẫn đọc, lần sau dựng lại là được', async () => {
  const { whenAwake, WARM } = await load();
  slow = 1e6;
  expect(await tap(whenAwake)).toBeGreaterThan(0);
  slow = 0;
  await tap(whenAwake);
  expect(await tap(whenAwake)).toBe(0);
  expect(WARM).toBeLessThan(600);
});
it('hủy trong lúc chờ thì không đọc', async () => {
  const { whenAwake } = await load();
  const run = vi.fn();
  whenAwake(run)();
  await vi.advanceTimersByTimeAsync(3000);
  expect(run).not.toHaveBeenCalled();
});
it('để yên một phút thì ngủ, nhưng không ngủ giữa lúc đang đọc', async () => {
  const { whenAwake, WARM, IDLE } = await load();
  await tap(whenAwake);
  speaking = true;
  await vi.advanceTimersByTimeAsync(IDLE + 10);
  expect(state).toBe('running');
  speaking = false;
  await vi.advanceTimersByTimeAsync(IDLE + 10);
  expect(state).toBe('suspended');
  expect(await tap(whenAwake)).toBeGreaterThanOrEqual(WARM);
});
it('ẩn app thì ngủ; bị cuộc gọi ngắt thì đánh thức lại', async () => {
  const { whenAwake, WARM } = await load();
  await tap(whenAwake);
  state = 'interrupted';
  expect(await tap(whenAwake)).toBeGreaterThanOrEqual(WARM);
  vi.stubGlobal('document', { visibilityState: 'hidden' });
  hide();
  expect(state).toBe('suspended');
});
it('chưa chạm vào trang hoặc máy không hỗ trợ thì đọc ngay', async () => {
  const { whenAwake } = await load();
  vi.stubGlobal('navigator', { userActivation: { hasBeenActive: false } });
  expect(await tap(whenAwake)).toBe(0);
  vi.stubGlobal('AudioContext', undefined);
  expect(await tap(whenAwake)).toBe(0);
});
