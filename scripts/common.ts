import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'js-yaml';
import { parse } from 'csv-parse/sync';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const p = (...parts: string[]) => join(ROOT, ...parts);
export const DATA_LICENSE = 'CC BY-SA 4.0';

export function readText(file: string) {
  return readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
}
export function readYaml<T = unknown>(file: string): T {
  return load(readText(file)) as T;
}
export function readJson<T = unknown>(file: string): T {
  return JSON.parse(readText(file)) as T;
}
export function writeJson(file: string, data: unknown) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(data, null, 1) + '\n', 'utf8');
}
export function readCsv(file: string): Record<string, string>[] {
  return parse(readText(file), { columns: true, skip_empty_lines: true, trim: true });
}
export function listFiles(dir: string, ext: string) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(ext)).sort().map((f) => join(dir, f));
}
export const splitList = (s: string | undefined) => (s ? s.split(';').map((x) => x.trim()).filter(Boolean) : []);
export const KANJI_RE = /[\u4e00-\u9fff\u3400-\u4dbf々]/g;
/** Bỏ furigana dạng 漢字[かんじ] để đếm ký tự hoặc đọc TTS. */
export const stripFurigana = (s: string) => s.replace(/\[[^\]]*\]/g, '');
export const levelFromId = (id: string) => (id.match(/-(n\d)-/)?.[1] ?? 'n3').toUpperCase() as 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
