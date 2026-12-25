// Địa chỉ và mã công khai của dự án Supabase, điền trong .env ở thư mục gốc (xem .env.example và docs/nhom.md).
// Để trống thì 11 khung chỉ nằm trên máy này, app không gọi ra ngoài.
export const CLOUD = {
  url: (import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, ''),
  key: (import.meta.env.VITE_SUPABASE_KEY ?? '').trim()
};
export const cloudReady = !!CLOUD.url && !!CLOUD.key;
