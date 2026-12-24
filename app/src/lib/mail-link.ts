// Link trong mail xác nhận / đặt lại mật khẩu: ?token_hash=…&type=email|recovery
// Mã được lấy khỏi thanh địa chỉ ngay khi mở, chỉ giữ trong bộ nhớ, để không nằm lại trong lịch sử trình duyệt.
export type MailLink = { kind: 'email' | 'recovery'; token: string } | { kind: 'opened' | 'expired' };

export function readMailLink(search: string, hash: string): MailLink | null {
  const q = new URLSearchParams(search);
  const h = new URLSearchParams(hash.replace(/^#\/?/, ''));
  const type = q.get('type');
  const token = q.get('token_hash');
  if (token) return { kind: type === 'recovery' ? 'recovery' : 'email', token };
  if (q.get('error_code') || h.get('error_code')) return { kind: 'expired' };
  // mẫu mail mặc định của Supabase: đã xác nhận xong ở máy chủ rồi mới quay về đây
  if (q.get('code') || h.get('access_token')) return { kind: 'opened' };
  return null;
}

let link: MailLink | null = null;
/** Gọi một lần lúc mở app. true: đang mở từ link trong mail. */
export function takeMailLink(): boolean {
  link = readMailLink(location.search, location.hash);
  if (!link) return false;
  history.replaceState(null, '', location.pathname + '#/account/mail');
  return true;
}
export const mailLink = () => link;
export const doneMailLink = () => (link = null);
