// Máy này đang mở khung của ai. Mỗi người một database riêng trong trình duyệt nên tiến độ không lẫn vào nhau.
// Bài học (content) dùng chung ở database gốc 'nihongo-n2'. Đổi người thì tải lại trang, nên mọi giá trị ở đây cố định suốt một lần mở.

export const BASE_DB = 'nihongo-n2';
const WHO = 'member';
const DBS = 'member-dbs'; // id → tên database
const store = typeof localStorage === 'undefined' ? null : localStorage; // chạy test thì không có

function read<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(store?.getItem(key) ?? 'null') as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}

export const memberId: string | null = store?.getItem(WHO) ?? null;
const dbs = () => read<Record<string, string>>(DBS, {});

/** Tiến độ chưa thuộc khung nào: có từ trước khi chia khung, hoặc học mà chưa chọn khung. */
export function guestDb(): string {
  const used = new Set(Object.values(dbs()));
  for (let i = 0; ; i++) {
    const name = i ? `${BASE_DB}-guest-${i}` : BASE_DB;
    if (!used.has(name)) return name;
  }
}
export const dbOf = (id: string) => dbs()[id] ?? `${BASE_DB}-${id}`;
export const currentDb = memberId ? dbOf(memberId) : guestDb();

/** Việc riêng của từng người nhưng nằm ngoài database (bài thi đang dở, từ vừa tra). */
const own = (key: string, id: string | null) => (id ? `${key}@${id}` : key);
export const ownKey = (key: string) => own(key, memberId);
const isOwn = (k: string) => k.startsWith('mock-progress:') || k.startsWith('recent-search');

/** Mở khung của `id`. `adopt`: nhận luôn tiến độ chưa thuộc ai trên máy này. */
export function openMember(id: string, adopt = false) {
  if (!dbs()[id]) {
    const name = adopt ? guestDb() : `${BASE_DB}-${id}`;
    if (adopt)
      for (const k of Object.keys(localStorage)) {
        if (!isOwn(k) || k.includes('@')) continue;
        localStorage.setItem(own(k, id), localStorage.getItem(k)!);
        localStorage.removeItem(k);
      }
    localStorage.setItem(DBS, JSON.stringify({ ...dbs(), [id]: name }));
  }
  localStorage.setItem(WHO, id);
  sessionStorage.clear();
}

/** Khung đã để trống: máy quên người này. Trả về tên database cần dọn. */
export function forgetMember(id: string): string {
  const { [id]: name, ...rest } = dbs();
  localStorage.setItem(DBS, JSON.stringify(rest));
  if (localStorage.getItem(WHO) === id) localStorage.removeItem(WHO);
  for (const k of Object.keys(localStorage)) if (isOwn(k) && k.endsWith(`@${id}`)) localStorage.removeItem(k);
  sessionStorage.clear();
  return name ?? `${BASE_DB}-${id}`;
}
/** Máy này đã từng mở khung của `id` chưa. */
export const knownHere = (id: string) => id in dbs();
