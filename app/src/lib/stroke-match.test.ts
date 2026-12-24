import { describe, expect, it } from 'vitest';
import { matchNext, matchStroke, resample, type Pt } from './stroke-match';

const line = (x1: number, y1: number, x2: number, y2: number, n = 12, wobble = 0): Pt[] =>
  Array.from({ length: n }, (_, i) => [x1 + ((x2 - x1) * i) / (n - 1), y1 + ((y2 - y1) * i) / (n - 1) + (i % 2 ? wobble : -wobble)]);

describe('chấm nét chữ', () => {
  const across = line(15, 50, 95, 48);
  it('nhận nét hơi lệch, hơi run', () => {
    expect(matchStroke(line(20, 58, 90, 54, 30, 0.6), across)).toBe('ok');
  });
  it('báo ngược chiều', () => {
    expect(matchStroke(line(95, 50, 15, 50), across)).toBe('reversed');
  });
  it('không nhận nét sai chỗ, sai hướng, quá ngắn hoặc chạm nhầm', () => {
    expect(matchStroke(line(15, 90, 95, 90), across)).toBe('off');
    expect(matchStroke(line(55, 10, 55, 95), across)).toBe('off');
    expect(matchStroke(line(40, 50, 60, 50), across)).toBe('off');
    expect(matchStroke([[50, 50]], across)).toBe('off');
    expect(matchStroke([[50, 50], [50.5, 50]], across)).toBe('off');
  });
  it('nét gập phải có chỗ gập', () => {
    const corner: Pt[] = [...line(20, 20, 85, 20), ...line(85, 20, 85, 90)];
    expect(matchStroke([...line(24, 24, 82, 22), ...line(82, 22, 80, 86)], corner)).toBe('ok');
    expect(matchStroke(line(20, 20, 85, 90), corner)).toBe('off');
  });
  it('viết trước một nét thì báo sai thứ tự', () => {
    const two = [line(20, 30, 90, 30), line(20, 42, 90, 42)];
    expect(matchNext(line(20, 42, 90, 42), two, 0)).toBe('later');
    expect(matchNext(line(22, 34, 88, 34), two, 0)).toBe('ok');
    expect(matchNext(line(20, 42, 90, 42), two, 1)).toBe('ok');
    expect(matchNext(line(90, 30, 20, 30), two, 0)).toBe('reversed');
  });
  it('nét chấm ngắn được nới', () => {
    expect(matchStroke(line(50, 12, 58, 26), line(52, 12, 56, 24))).toBe('ok');
  });
  it('chia đều giữ hai đầu', () => {
    const r = resample(line(0, 0, 10, 0), 5);
    expect(r.map((p) => Math.round(p[0] * 10) / 10)).toEqual([0, 2.5, 5, 7.5, 10]);
  });
});
