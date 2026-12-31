import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { placeAssigned, placeOf, PLACES } from './listen-places';

const all = ['n5', 'n4', 'n3', 'n2', 'n1'].flatMap((l) => JSON.parse(readFileSync(`data/build/questions-${l}.json`, 'utf8'))).filter((q: { script?: string }) => q.script) as { id: string; format: string }[];

describe('bối cảnh bài nghe', () => {
  it('mọi bài nghe đều đã gán nơi chốn hợp lệ', () => {
    expect(all.length).toBeGreaterThan(200);
    expect(all.filter((q) => !placeAssigned(q.id)).map((q) => q.id)).toEqual([]);
    expect(all.filter((q) => !PLACES.includes(placeOf(q.id))).map((q) => q.id)).toEqual([]);
  });
  it('câu lạ vẫn có nền chung', () => {
    expect(placeOf('gen-l-v-n3-0001-0', 'listen-sentence')).toBe('plain');
    expect(placeOf('q-l-n9-999', 'listen-gist')).toBe('talk');
  });
});
