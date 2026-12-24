// Mã nhận diện dự án Firebase, điền trong .env ở thư mục gốc (xem .env.example và docs/tai-khoan.md).
// Để trống thì toàn bộ phần tài khoản tắt: không hiện nút nào, không gọi ra ngoài.
export const CLOUD = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? ''
};
export const cloudReady = !!CLOUD.apiKey && !!CLOUD.projectId;
/** Phiên bản trang Quyền riêng tư mà người dùng đã đồng ý. Đổi nội dung trang đó thì đổi số này. */
export const POLICY = '2026-12-24';
