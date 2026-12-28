// Hai mục học nằm trong một app nhưng tách hẳn: chọn lúc mở, vào rồi chỉ thấy tiếng đó.
export type Lang = 'ja' | 'zh';
/** Địa chỉ mở thẳng một tiếng từ ngoài app (lịch nhắc, biểu tượng nhấn giữ). '#/' thì hỏi chọn tiếng. */
export const DIRECT: Record<Lang, string> = { ja: '#/ja', zh: '#/zh' };
export const HOME: Record<Lang, string> = { ja: '#/', zh: '#/zh' };
export const TEAM: Record<Lang, string> = { ja: '#/team', zh: '#/zh/team' };
export const CHOOSE = '#/lang';

const OPEN = 'lang-open'; // đã chọn trong lần mở này
const LAST = 'lang'; // học gần nhất
const AUTO = 'lang-auto'; // lần sau vào thẳng
const TO_TEAM = 'lang-to-team'; // vừa mở link nhóm: chọn tiếng xong thì tới bảng nhóm
const as = (v: string | null): Lang | null => (v === 'ja' || v === 'zh' ? v : null);

export const langOf = (hash: string): Lang | null => (hash === CHOOSE ? null : /^#\/zh(\/|$)/.test(hash) ? 'zh' : 'ja');
export const hereLang = (): Lang => langOf(location.hash) ?? lastLang() ?? 'ja';
export const lastLang = () => as(localStorage.getItem(LAST));
export const autoLang = () => as(localStorage.getItem(AUTO));
const openLang = () => as(sessionStorage.getItem(OPEN)) ?? autoLang();

/** Nhớ đang ở tiếng nào, để tải lại trang không phải chọn lại. */
export function enterLang(l: Lang) {
  sessionStorage.setItem(OPEN, l);
  localStorage.setItem(LAST, l);
}
/** Trang cần tới khi vừa mở app; null: giữ nguyên địa chỉ. */
export const startHash = (): string | null => {
  if (location.hash === DIRECT.ja) enterLang('ja');
  else if (!/^#?\/?$/.test(location.hash)) return null;
  const l = location.hash === DIRECT.ja ? 'ja' : openLang();
  return l ? HOME[l] : CHOOSE;
};
/** Vừa nhận link nhóm: đã chọn tiếng thì tới bảng của tiếng đó, chưa thì chọn trước. */
export function teamHash(): string {
  const l = openLang();
  if (l) return TEAM[l];
  sessionStorage.setItem(TO_TEAM, '1');
  return CHOOSE;
}
/** Người dùng bấm chọn một tiếng. Trả về trang cần tới. */
export function choose(l: Lang, always: boolean): string {
  if (always) localStorage.setItem(AUTO, l);
  else localStorage.removeItem(AUTO);
  enterLang(l);
  const team = sessionStorage.getItem(TO_TEAM);
  sessionStorage.removeItem(TO_TEAM);
  return team ? TEAM[l] : HOME[l];
}
