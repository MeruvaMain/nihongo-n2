// Chép dist → site. Giữ lại JS/CSS của bản đang chạy trên web: GitHub Pages lưu đệm index.html tới 10 phút,
// xóa ngay thì người mở lần đầu trong lúc đó nhận trang cũ trỏ tới file không còn (trang trống).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const ref = process.argv[2] ?? 'origin/main';
const git = (path) => execFileSync('git', ['show', `${ref}:${path}`], { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });

let keep = [];
try {
  const names = new Set(git('site/index.html').toString().match(/assets\/[\w.-]+\.(?:js|css)/g) ?? []);
  // phần tải sau (đăng nhập) chỉ được nhắc tên bên trong file JS chính
  const listed = execFileSync('git', ['ls-tree', '--name-only', ref, 'site/assets/']).toString().trim().split('\n').map((f) => f.slice(5));
  for (const main of [...names]) if (main.endsWith('.js')) {
    const code = git('site/' + main).toString();
    for (const f of listed) if (code.includes(f.slice(7))) names.add(f);
  }
  keep = [...names].map((name) => [name, git('site/' + name)]);
} catch {
  console.warn(`Không đọc được site/ ở ${ref}, bỏ qua bước giữ file cũ.`);
}

fs.rmSync('site', { recursive: true, force: true });
fs.cpSync('dist', 'site', { recursive: true });
for (const [name, data] of keep) if (!fs.existsSync('site/' + name)) fs.writeFileSync('site/' + name, data);
