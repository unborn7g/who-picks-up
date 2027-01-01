// One way in for every check: page, file, text or a single number.
import { prepare, checkLines, checkCompany, mask } from './check.js';
import { findNumbers, normal, tidy } from './phone.js';
import { posing, remember } from './claims.js';
import { readOwnSite, looksLikeSite, sameSite } from './company.js';
import { open, FriendlyError } from './fetch.js';
import { read } from './read.js';
import { searchPages } from './search.js';
import * as store from './store.js';

const host = u => { try { return new URL(u).hostname; } catch { return ''; } };
const regionOf = u => { const h = host(u); return /\.(uk|scot|wales)$/.test(h) ? 'UK' : /\.au$/.test(h) ? 'AU' : /\.ca$/.test(h) ? 'CA' : undefined; };

export function examine(lines, { title = '', url, keep = !!url } = {}) {
  const book = store.book();
  const keys = [...new Set(lines.flatMap(l => findNumbers(tidy(l.text)).map(n => n.value)))];
  const own = url && book.companies.find(c => !c.madeup && sameSite(host(url), c.domain));
  const opts = { country: url && regionOf(url), title, own };
  let index = prepare({ ...book, posing: posing(keys) });
  let results = checkLines(lines, index, opts);
  if (keep && !own) {
    // Write down who this page says each number is, then look again: this page may be the one that gives a number away.
    remember(url, title, results);
    index = prepare({ ...book, posing: posing(keys) });
    results = checkLines(lines, index, opts);
  }
  return results;
}

export function findCompany(text, companies) {
  const t = ' ' + tidy(text).toLowerCase().replace(/[^a-z0-9. ]/g, ' ') + ' ';
  return companies.find(c => t.trim() === c.name.toLowerCase() || c.aliases.some(a => t.includes(' ' + a + ' ')) || t.trim() === c.domain || c.aliases.some(a => t.trim().length > 3 && a.startsWith(t.trim() + ' '))) || null;
}

/** "Someone gave me this number for this company." */
export async function checkNumber({ number, company }, say = () => {}) {
  const found = findNumbers(tidy('call ' + String(number || '').slice(0, 60)))[0];
  const key = found?.value || normal(String(number || ''));
  if (!/^\d{8,11}$/.test(key)) throw new FriendlyError('Type the whole phone number, with its area code.');
  const book = store.book();
  const text = String(company || '').trim().slice(0, 200);
  let c = text ? findCompany(text, book.companies) : null, live = null, note = null;
  if (text && !c && looksLikeSite(text)) {
    live = await readOwnSite(text);
    c = { id: null, name: live.domain, domain: live.domain, numbers: [], keys: new Set(), source: live.source };
  } else if (c && !c.numbers.length && !c.none && !c.madeup) {
    live = await readOwnSite(c.domain).catch(() => null);
  } else if (text && !c) note = `We don’t have ${text} in our book yet. Paste its web address instead, and we’ll read its own site now.`;

  const near = await searchPages(`"${pretty(key)}" ${c?.name || ''} phone number`).catch(() => []);
  let read_ = 0;
  await Promise.all(near.filter(p => !c || !sameSite(host(p.url), c.domain)).slice(0, 6).map(async p => {
    try {
      const got = await open(p.url), doc = await read(got.body, got.type);
      if (doc.lines.some(l => findNumbers(tidy(l.text)).some(n => n.value === key))) { read_++; examine(doc.lines, { title: doc.title || p.title, url: got.url }); }
    } catch { /* a page that won't open proves nothing */ }
  }));

  const index = prepare({ ...book, posing: posing([key]) });
  const known = c && index.byId.get(c.id);
  const r = checkCompany(key, known || (c && { ...c, company: true }), index, { live });
  const help = book.helplines.find(h => h.numbers.some(n => normal(n.value) === key));
  if (help && r.verdict === 'unknown') Object.assign(r, { name: help.name, source: help.source, verdict: help.closed ? 'closed' : 'right', why: help.closed ? help.closed.say : `This is ${help.name}.` });
  const shown = pretty(key);
  return { results: [{ ...r, value: key, shown: r.verdict === 'poses' ? mask(shown) : shown, use: 'call', times: 1, line: null, officialShown: r.official && pretty(r.official) }], note, searched: near.length, claimed: read_, looked: live?.pages || [] };
}
export const pretty = k => k.length === 10 && !/^0|^1[38]00/.test(k) ? `1-${k.slice(0, 3)}-${k.slice(3, 6)}-${k.slice(6)}` : k;
