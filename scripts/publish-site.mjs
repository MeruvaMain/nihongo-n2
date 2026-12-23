// Chép dist → site. Giữ lại JS/CSS của bản đang chạy trên web: GitHub Pages lưu đệm index.html tới 10 phút,
// xóa ngay thì người mở lần đầu trong lúc đó nhận trang cũ trỏ tới file không còn (trang trống).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const ref = process.argv[2] ?? 'origin/main';
const git = (path) => execFileSync('git', ['show', `${ref}:${path}`], { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });

let keep = [];
try {
  const names = new Set(git('site/index.html').toString().match(/assets\/[\w.-]+\.(?:js|css)/g) ?? []);
  keep = [...names].map((name) => [name, git('site/' + name)]);
} catch {
  console.warn(`Không đọc được site/ ở ${ref}, bỏ qua bước giữ file cũ.`);
}

fs.rmSync('site', { recursive: true, force: true });
fs.cpSync('dist', 'site', { recursive: true });
for (const [name, data] of keep) if (!fs.existsSync('site/' + name)) fs.writeFileSync('site/' + name, data);
