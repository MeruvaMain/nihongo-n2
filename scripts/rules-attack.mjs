// Đóng vai kẻ xấu gọi thẳng vào database (không qua giao diện) để thử luật trong firestore.rules.
// Chạy bằng `npm run test:rules` (bộ giả lập Firebase). Không đụng dữ liệu thật.
const P = 'demo-nihongo';
const AUTH = 'http://127.0.0.1:9099';
const DB = `http://127.0.0.1:8085/v1/projects/${P}/databases/(default)/documents`;
const ROOT = `projects/${P}/databases/(default)/documents`;
const post = async (url, body, headers = {}) => {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
let bad = 0;
let n = 0;
const check = (name, got, want) => {
  n++;
  const ok = want === 'ok' ? got === 200 : got === 403;
  if (!ok) bad++;
  console.log(`${ok ? '✓' : '✗ SAI'} ${want === 'ok' ? 'cho phép' : 'chặn   '} · ${name}${ok ? '' : ` (HTTP ${got})`}`);
};

async function user(email, verified) {
  const api = `${AUTH}/identitytoolkit.googleapis.com/v1`;
  const u = (await post(`${api}/accounts:signUp?key=x`, { email, password: 'mat-khau-thu-1', returnSecureToken: true })).body;
  if (verified) {
    await post(`${api}/accounts:sendOobCode?key=x`, { requestType: 'VERIFY_EMAIL', idToken: u.idToken });
    const codes = await (await fetch(`${AUTH}/emulator/v1/projects/${P}/oobCodes`)).json();
    await post(`${api}/accounts:update?key=x`, { oobCode: codes.oobCodes.findLast((c) => c.email === email).oobCode });
  }
  const s = (await post(`${api}/accounts:signInWithPassword?key=x`, { email, password: 'mat-khau-thu-1', returnSecureToken: true })).body;
  return { uid: s.localId, h: { authorization: `Bearer ${s.idToken}` } };
}
const str = (s) => ({ stringValue: s });
const int = (i) => ({ integerValue: String(i) });
const bytes = (len) => ({ bytesValue: Buffer.alloc(len, 7).toString('base64') });
const write = async (u, path, fields, time) =>
  (await post(`${DB}:commit`, { writes: [{ update: { name: `${ROOT}/${path}`, fields }, ...(time ? { updateTransforms: [{ fieldPath: time, setToServerValue: 'REQUEST_TIME' }] } : {}) }] }, u?.h)).status;
const get = async (u, path) => (await fetch(`${DB}/${path}`, { headers: u?.h })).status;
const del = async (u, path) => (await fetch(`${DB}/${path}`, { method: 'DELETE', headers: u?.h })).status;
const query = async (u, parent, collectionId, all = false) => {
  const r = await post(`${DB}${parent}:runQuery`, { structuredQuery: { from: [{ collectionId, allDescendants: all }] } }, u?.h);
  return r.status;
};
const profile = { name: str('Lan'), policy: str('2026-12') };

const tag = Date.now();
const [an, binh, chua] = await Promise.all([user(`an${tag}@example.com`, true), user(`binh${tag}@example.com`, true), user(`chua${tag}@example.com`, false)]);
const A = `users/${an.uid}`;

console.log('\n— Chủ tài khoản (đã xác nhận mail)');
check('tạo hồ sơ của mình', await write(an, A, profile, 'createdAt'), 'ok');
check('lưu tiến độ phần 0', await write(an, `${A}/sync/p0`, { rev: int(1), data: bytes(1000) }), 'ok');
check('lưu số hiệu bản 1', await write(an, `${A}/sync/head`, { rev: int(1), parts: int(1) }, 'updatedAt'), 'ok');
check('lưu tiếp bản 2', await write(an, `${A}/sync/head`, { rev: int(2), parts: int(1) }, 'updatedAt'), 'ok');
check('phần đầy 900 KB', await write(an, `${A}/sync/p1`, { rev: int(2), data: bytes(900000) }), 'ok');
check('đọc hồ sơ', await get(an, A), 'ok');
check('đọc tiến độ', await get(an, `${A}/sync/p0`), 'ok');

for (const [who, u] of [['Khách không đăng nhập', null], ['Người khác (đã xác nhận mail)', binh], ['Tài khoản chưa xác nhận mail', chua]]) {
  console.log(`\n— ${who}`);
  check('đọc hồ sơ của An', await get(u, A), 'no');
  check('đọc tiến độ của An', await get(u, `${A}/sync/p0`), 'no');
  check('đọc số hiệu của An', await get(u, `${A}/sync/head`), 'no');
  check('sửa hồ sơ của An', await write(u, A, profile, 'createdAt'), 'no');
  check('ghi đè tiến độ của An', await write(u, `${A}/sync/p0`, { rev: int(3), data: bytes(10) }), 'no');
  check('xóa hồ sơ của An', await del(u, A), 'no');
  check('xóa tiến độ của An', await del(u, `${A}/sync/p0`), 'no');
  check('liệt kê mọi khách hàng', await get(u, 'users'), 'no');
  check('truy vấn mọi khách hàng', await query(u, '', 'users'), 'no');
  check('truy vấn tiến độ của mọi người', await query(u, '', 'sync', true), 'no');
  check('ghi vào ngăn lạ', await write(u, 'khac/x', { a: str('x') }), 'no');
}

console.log('\n— Chưa xác nhận mail, với ngăn của chính mình');
check('tạo hồ sơ', await write(chua, `users/${chua.uid}`, profile, 'createdAt'), 'no');
check('đọc hồ sơ', await get(chua, `users/${chua.uid}`), 'no');

console.log('\n— Chủ tài khoản nhưng gửi dữ liệu sai');
check('liệt kê mọi khách hàng', await get(an, 'users'), 'no');
check('hồ sơ có trường lạ', await write(an, A, { ...profile, admin: { booleanValue: true } }), 'no');
check('tên dài quá 60 chữ', await write(binh, `users/${binh.uid}`, { ...profile, name: str('x'.repeat(61)) }, 'createdAt'), 'no');
check('tự đặt ngày tạo', await write(binh, `users/${binh.uid}`, { ...profile, createdAt: { timestampValue: '2020-01-01T00:00:00Z' } }), 'no');
check('phần tiến độ quá 900 KB', await write(an, `${A}/sync/p2`, { rev: int(2), data: bytes(900001) }), 'no');
check('phần tiến độ tên lạ', await write(an, `${A}/sync/p10`, { rev: int(2), data: bytes(10) }), 'no');
check('máy cũ ghi đè bản mới', await write(an, `${A}/sync/head`, { rev: int(2), parts: int(1) }, 'updatedAt'), 'no');
check('ngăn con lạ', await write(an, `${A}/khac/x`, { a: str('x') }), 'no');

console.log('\n— Chủ tài khoản xóa sạch dữ liệu của mình');
for (const p of ['p0', 'p1', 'head']) check(`xóa ${p}`, await del(an, `${A}/sync/${p}`), 'ok');
check('xóa hồ sơ', await del(an, A), 'ok');

console.log(`\n${n - bad}/${n} đúng`);
process.exit(bad ? 1 : 0);
