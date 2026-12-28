import { describe, expect, it } from 'vitest';
import { firstReminder, googleCalendarUrl, reminderIcs } from './reminder';

const now = new Date(2026, 11, 31, 20, 0);
describe('nhắc học', () => {
  it('chưa tới giờ thì bắt đầu hôm nay, qua giờ thì sang ngày mai (qua cả năm mới)', () => {
    expect(firstReminder('20:30', now)).toEqual({ start: '20261231T203000', end: '20261231T204500' });
    expect(firstReminder('07:05', now)).toEqual({ start: '20270101T070500', end: '20270101T072000' });
    expect(firstReminder('23:50', now).end).toBe('20270101T000500');
  });
  it('file lịch đúng chuẩn: CRLF, dòng ≤ 75 byte, lặp hằng ngày, có báo', () => {
    const s = reminderIcs('20:30', 'https://example.com/' + 'a'.repeat(90) + '/', 'ja', now);
    const lines = s.split('\r\n');
    expect(s).not.toMatch(/[^\r]\n/);
    for (const l of lines) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(lines).toContain('RRULE:FREQ=DAILY');
    expect(lines).toContain('BEGIN:VALARM');
    expect(s.replace(/\r\n /g, '')).toContain('a'.repeat(90));
  });
  it('link Google Calendar mang đủ giờ và lặp', () => {
    const u = new URL(googleCalendarUrl('20:30', 'https://example.com/', 'zh', now));
    expect(u.searchParams.get('dates')).toBe('20261231T203000/20261231T204500');
    expect(u.searchParams.get('text')).toContain('tiếng Trung');
    expect(u.searchParams.get('details')).toContain('https://example.com/#/zh');
    expect(u.searchParams.get('recur')).toBe('RRULE:FREQ=DAILY');
  });
});
