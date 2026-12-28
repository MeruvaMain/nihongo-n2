// Nhắc học bằng lịch của máy: app không gửi thông báo, chỉ tạo một sự kiện lặp hằng ngày để người học tự thêm.
import { DIRECT, type Lang } from './lang';
export const REMINDER_TITLE: Record<Lang, string> = { ja: 'Học tiếng Nhật một chút', zh: 'Học tiếng Trung một chút' };
const NOTE = '5 phút cũng được. Bận thì bỏ qua.';
const p2 = (n: number) => String(n).padStart(2, '0');

/** Lần nhắc đầu tiên: hôm nay nếu giờ đó chưa qua, không thì ngày mai. Trả về giờ địa phương dạng 20261224T203000. */
export function firstReminder(time: string, now = new Date()) {
  const [h, m] = time.split(':').map(Number);
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m);
  if (at <= now) at.setDate(at.getDate() + 1);
  const fmt = (d: Date) => `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}T${p2(d.getHours())}${p2(d.getMinutes())}00`;
  return { start: fmt(at), end: fmt(new Date(at.getTime() + 15 * 60000)) };
}

/** Dòng dài quá 75 byte phải gập lại theo chuẩn iCalendar. */
function fold(line: string) {
  const enc = new TextEncoder();
  let out = '';
  let size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > 74) {
      out += '\r\n ';
      size = 1;
    }
    out += ch;
    size += n;
  }
  return out;
}
const esc = (s: string) => s.replace(/([\\;,])/g, '\\$1');

export function reminderIcs(time: string, home: string, lang: Lang, now = new Date()) {
  const url = home + DIRECT[lang];
  const { start, end } = firstReminder(time, now);
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  return (
    [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//nihongo-n2//VI', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
      `UID:nhac-hoc${lang === 'zh' ? '-zh' : ''}@nihongo-n2`, `DTSTAMP:${stamp}`, `SEQUENCE:${Math.floor(now.getTime() / 60000) % 1e9}`, `DTSTART:${start}`, `DTEND:${end}`, 'RRULE:FREQ=DAILY',
      `SUMMARY:${esc(REMINDER_TITLE[lang])}`, `DESCRIPTION:${esc(NOTE)}`, `URL:${url}`, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(REMINDER_TITLE[lang])}`, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'
    ].map(fold).join('\r\n') + '\r\n'
  );
}

export function googleCalendarUrl(time: string, home: string, lang: Lang, now = new Date()) {
  const { start, end } = firstReminder(time, now);
  const q = new URLSearchParams({ action: 'TEMPLATE', text: REMINDER_TITLE[lang], details: `${NOTE}\n${home}${DIRECT[lang]}`, dates: `${start}/${end}`, recur: 'RRULE:FREQ=DAILY' });
  return `https://calendar.google.com/calendar/render?${q}`;
}
