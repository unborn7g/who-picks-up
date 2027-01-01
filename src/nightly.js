// The night shift. Three jobs:
//  1. Re-read every official helpline page and confirm the number in our book is still printed there.
//  2. Re-check every watched page, and open, update or close its GitHub issue.
//  3. Read whatever is new in the Box print folder, and leave a note beside it. Skipped when Box isn't connected.
import { open } from './fetch.js';
import { read } from './read.js';
import { tally } from './check.js';
import { examine } from './examine.js';
import { findNumbers, normal } from './phone.js';
import * as store from './store.js';
import { syncIssue } from './github.js';
import { checkBox } from './box.js';

const CLOSED = /no longer (operating|available|running|in operation)|has (now )?closed|been discontinued/i;

export async function confirm(h) {
  const at = new Date().toISOString();
  if (typeof h.numbers[0] === 'string') h = { ...h, numbers: h.numbers.map(value => ({ value, use: 'call' })) };
  try {
    const page = await open(h.source);
    const { lines } = await read(page.body, page.type);
    const wanted = h.numbers.filter(n => !n.old && !n.quiet && !n.closed);
    if (h.closed) {
      const open = h.numbers.filter(n => n.closed && !n.quiet && n.use === 'call').map(n => normal(n.value));
      const still = lines.some(l => findNumbers(l.text).some(x => open.includes(x.value)));
      const line = lines.find(l => CLOSED.test(l.text))?.text;
      return { at, ok: !!line || !still, line: line ? line.slice(0, 220) : 'The number is no longer listed here.', found: [], missing: [] };
    }
    const found = [], missing = []; let line = null;
    for (const n of wanted) {
      const key = normal(n.value);
      const hit = lines.find(l => findNumbers(l.text).some(x => x.value === key)) || (key.length <= 6 && lines.find(l => new RegExp(`(?<!\\d)${[...key].join('[ -]?')}(?!\\d)`).test(l.text)));
      if (hit) { found.push(n.value); line ||= hit.text.slice(0, 220); } else missing.push(n.value);
    }
    return { at, ok: found.length > 0, line, found, missing };
  } catch (e) { return { at, ok: false, error: e.message, found: [], missing: [] }; }
}

export async function checkBook(log = console.log) {
  const b = store.book();
  const old = store.load('night.json', { pages: {}, runs: 0 });
  const pages = { ...old.pages };
  let ok = 0;
  const all = [...b.helplines, ...b.companies.filter(c => c.numbers.length && !c.madeup)];
  const queue = [...all];
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let h; (h = queue.shift());) {
      const r = await confirm(h);
      if (r.ok) { ok++; pages[h.id] = { ...r, lastOk: r.at }; }
      else pages[h.id] = { ...r, lastOk: old.pages[h.id]?.lastOk || null, line: old.pages[h.id]?.line || null };
      log(`${r.ok ? 'seen   ' : 'NOT SEEN'} ${h.name}${r.error ? ' – ' + r.error : ''}${r.missing.length ? ' – not on page: ' + r.missing.join(', ') : ''}`);
    }
  }));
  const night = { at: new Date().toISOString(), ok, total: all.length, runs: (old.runs || 0) + 1, pages };
  store.save('night.json', night);
  return night;
}

export async function checkWatched(log = console.log) {
  for (const f of store.list('watch')) {
    const w = store.load('watch/' + f);
    if (!w) continue;
    const at = new Date().toISOString();
    try {
      const page = await open(w.url);
      const { lines, title } = await read(page.body, page.type);
      const results = examine(lines, { title, url: w.url });
      const before = w.last?.results || [];
      const bad = r => ['wrong', 'closed', 'poses', 'notown'].includes(r.verdict);
      const key = r => r.verdict + r.value;
      const news = results.filter(bad).filter(r => !before.some(x => key(x) === key(r)));
      const fixed = before.filter(bad).filter(r => !results.some(x => key(x) === key(r)));
      w.last = { at, tally: tally(results), results };
      w.log = [...(w.log || []), { at, tally: w.last.tally, news: news.length, fixed: fixed.length }].slice(-60);
      if (w.repo) w.issue = await syncIssue(w, results).catch(e => ({ ...w.issue, error: e.message }));
      log(`checked ${w.url} – ${JSON.stringify(w.last.tally)}`);
    } catch (e) { w.log = [...(w.log || []), { at, error: e.message }].slice(-60); log(`failed  ${w.url} – ${e.message}`); }
    store.save('watch/' + f, w);
  }
}

if (process.argv[1]?.endsWith('nightly.js')) {
  const n = await checkBook();
  console.log(`Book: ${n.ok} of ${n.total} official pages still show their number.`);
  await checkWatched();
  await checkBox(console.log).catch(e => console.log('box     ' + e.message));
}
