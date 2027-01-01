// Everything lives in plain files on this Sprite's own disk, so it is still there after every sleep.
import { mkdirSync, readFileSync, writeFileSync, renameSync, readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const seed = fileURLToPath(new URL('../data/book.json', import.meta.url));
const companies = fileURLToPath(new URL('../data/companies.json', import.meta.url));
export const ROOT = process.env.WPU_DATA || join(process.env.HOME || '/tmp', 'wpu-data');
for (const d of ['', 'reports', 'watch']) mkdirSync(join(ROOT, d), { recursive: true });
const p = (...a) => join(ROOT, ...a);

export const load = (name, fallback) => { try { return JSON.parse(readFileSync(p(name), 'utf8')); } catch { return fallback; } };
export const save = (name, value) => { const f = p(name); writeFileSync(f + '.tmp', JSON.stringify(value)); renameSync(f + '.tmp', f); };
export const newId = () => randomBytes(6).toString('base64url').replace(/[-_]/g, 'x');
export const okId = id => /^[A-Za-z0-9]{6,12}$/.test(id || '');
export const list = dir => readdirSync(p(dir)).filter(f => f.endsWith('.json'));
export const remove = name => { try { unlinkSync(p(name)); } catch {} };

/** The book that ships with the code holds the numbers. What the nightly run saw lives beside it. */
export function book() {
  const b = JSON.parse(readFileSync(seed, 'utf8'));
  b.companies = JSON.parse(readFileSync(companies, 'utf8')).companies;
  const night = load('night.json', { pages: {} });
  for (const h of [...b.helplines, ...b.companies]) { const s = night.pages[h.id]; if (s) { h.proof = s; if (s.ok) h.seen = s.at.slice(0, 10); } }
  b.night = night.at ? { at: night.at, ok: night.ok, total: night.total, runs: night.runs } : null;
  b.shift = load('shift.json', null);
  return b;
}
export const keepReports = max => { const r = list('reports'); if (r.length > max) for (const f of r.slice(0, r.length - max)) remove('reports/' + f); };
