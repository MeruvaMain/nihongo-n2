// Ngày dùng khóa 'YYYY-MM-DD' theo giờ máy (người học ở VN).
export const pad = (n: number) => String(n).padStart(2, '0');
export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayKey = () => toKey(new Date());
export const keyToUtc = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
export const daysBetween = (a: string, b: string) => Math.round((keyToUtc(b) - keyToUtc(a)) / 86400000);
export const addDays = (k: string, n: number) => {
  const d = new Date(keyToUtc(k) + n * 86400000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};
/** 0 = Chủ nhật … 6 = Thứ 7 */
export const weekdayOf = (k: string) => new Date(keyToUtc(k)).getUTCDay();
export const WEEKDAY_VI = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
export const fmtVi = (k: string) => {
  const [y, m, d] = k.split('-');
  return `${d}/${m}/${y}`;
};
export const fmtShort = (k: string) => {
  const [, m, d] = k.split('-');
  return `${d}/${m}`;
};
