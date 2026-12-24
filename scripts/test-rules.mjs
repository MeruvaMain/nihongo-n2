// Chạy rules-attack.mjs trên bộ giả lập Firebase (cần Java 21+; lần đầu tự tải bộ giả lập).
// Chép luật sang thư mục tạm vì Java trên Windows không đọc được đường dẫn có dấu tiếng Việt.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nihongo-rules-'));
for (const f of ['firestore.rules', 'firebase.json']) fs.copyFileSync(f, path.join(dir, f));
fs.copyFileSync('scripts/rules-attack.mjs', path.join(dir, 'attack.mjs'));
const args = ['emulators:exec', '--only', 'auth,firestore', '--project', 'demo-nihongo', '"node attack.mjs"'];
const cli = process.env.FIREBASE_CLI ? `node "${process.env.FIREBASE_CLI}"` : 'npx -y firebase-tools@15';
const r = spawnSync(`${cli} ${args.join(' ')}`, { cwd: dir, stdio: 'inherit', shell: true });
fs.rmSync(dir, { recursive: true, force: true });
process.exit(r.status ?? 1);
