// What this Sprite remembers: every number it has read on someone else's page, and which companies that page said it was.
// This is how one number gets caught being twelve companies, and it only works because the disk survives every sleep.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as store from './store.js';

const seed = JSON.parse(readFileSync(new URL('../data/posing.json', import.meta.url), 'utf8'));
const hash = key => createHash('sha256').update('who-picks-up' + key).digest('hex');

export function remember(url, title, results) {
  const claims = store.load('claims.json', {});
  let changed = false;
  for (const r of results) {
    if (!r.company || !r.id || r.verdict === 'right') continue;
    const c = (claims[r.value] ||= {});
    const pages = (c[r.id] ||= []);
    if (!pages.some(p => p.url === url)) { pages.push({ url, title: title.slice(0, 120), at: new Date().toISOString() }); changed = true; }
    c[r.id] = pages.slice(-12);
  }
  if (changed) store.save('claims.json', claims);
}

/** Everything known about these numbers: our own earlier reading plus what was read on this machine. */
export function posing(keys) {
  const claims = store.load('claims.json', {});
  return keys.map(key => {
    const s = seed.find(x => x.hash === hash(key));
    const mine = claims[key] || {};
    const companies = [...new Set([...(s?.companies || []), ...Object.keys(mine)])];
    const pages = Object.entries(mine).flatMap(([id, list]) => list.map(p => ({ id, ...p })));
    return { key, companies, files: (s?.files || 0) + new Set(pages.map(p => p.url)).size, pages };
  }).filter(p => p.companies.length);
}
export const seeded = seed;
