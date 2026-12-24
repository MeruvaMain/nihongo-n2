// Địa chỉ và mã công khai của dự án Supabase, điền trong .env ở thư mục gốc (xem .env.example và docs/tai-khoan.md).
// Để trống thì toàn bộ phần tài khoản tắt: không hiện nút nào, không gọi ra ngoài.
export const CLOUD = {
  url: (import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, ''),
  key: (import.meta.env.VITE_SUPABASE_KEY ?? '').trim()
};
export const cloudReady = !!CLOUD.url && !!CLOUD.key;
/** Phiên bản trang Quyền riêng tư mà người dùng đã đồng ý. Đổi nội dung trang đó thì đổi số này. */
export const POLICY = '2026-12-24';
