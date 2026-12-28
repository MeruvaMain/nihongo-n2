import { describe, expect, it } from 'vitest';
import { CHOOSE, HOME, langOf, TEAM } from './lang';

describe('địa chỉ thuộc tiếng nào', () => {
  it('mỗi trang chỉ thuộc một tiếng, màn hình chọn thì chưa thuộc tiếng nào', () => {
    expect([HOME.ja, TEAM.ja, '#/team/3', '#/settings', '#/ja'].map(langOf)).toEqual(['ja', 'ja', 'ja', 'ja', 'ja']);
    expect([HOME.zh, TEAM.zh, '#/zh/team/3', '#/zh/settings'].map(langOf)).toEqual(['zh', 'zh', 'zh', 'zh']);
    expect(langOf(CHOOSE)).toBeNull();
  });
});
