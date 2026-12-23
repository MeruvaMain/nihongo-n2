import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { missingWords } from './search.fixture';

// Tách theo cấp để các file test chạy song song.
// data/raw không nằm trong git: máy chưa chạy npm run fetch thì bỏ qua.
it.skipIf(!existsSync('data/raw/tanos/n5.csv'))('mọi từ N5 đều tra được, có nghĩa tiếng Việt', () => expect(missingWords('n5')).toEqual([]), 60000);
