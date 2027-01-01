// "Is this really their number?" Opens the company's own site, follows its contact links, and reads the numbers printed there.
import { open, cleanUrl, FriendlyError } from './fetch.js';
import { read } from './read.js';
import { findNumbers, tidy } from './phone.js';
import { decode } from './html.js';

const LINK = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
const WORTH = /contact|customer.?(service|care|support)|help|support|call.?us|phone/i;
const root = h => h.replace(/^www\./, '').split('.').slice(/\.(co|com|org|gov|ac|net)\.[a-z]{2}$/.test(h) ? -3 : -2).join('.');

export const looksLikeSite = s => /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/|$)/i.test(String(s).trim());
export const sameSite = (a, b) => root(a) === root(b);

export async function readOwnSite(site, log = () => {}) {
  const start = cleanUrl(site), home = root(start.hostname);
  const queue = [start.href], seen = new Set(), numbers = new Map(), pages = [];
  let failed = null;
  while (queue.length && seen.size < 6) {
    const url = queue.shift();
    if (seen.has(url)) continue;
    seen.add(url);
    try {
      const p = await open(url);
      if (root(new URL(p.url).hostname) !== home) continue;
      const doc = await read(p.body, p.type);
      let n = 0;
      for (const l of doc.lines) for (const x of findNumbers(tidy(l.text))) if (x.value.length >= 8 && x.use !== 'fax' && !numbers.has(x.value)) { numbers.set(x.value, { shown: x.raw, url: p.url }); n++; }
      pages.push(p.url); log(`${p.url}: ${n} numbers`);
      const links = [];
      for (const m of p.body.toString('utf8').matchAll(LINK)) {
        let u; try { u = new URL(decode(m[1]), p.url); } catch { continue; }
        u.hash = '';
        if (!/^https?:$/.test(u.protocol) || root(u.hostname) !== home) continue;
        const words = u.pathname + ' ' + m[2].replace(/<[^>]+>/g, ' ');
        if (WORTH.test(words)) links.push([/contact/i.test(words) ? 0 : 1, u.href]);
      }
      queue.push(...links.sort((a, b) => a[0] - b[0]).map(l => l[1]).filter(l => !seen.has(l)).slice(0, 5));
    } catch (e) { failed = e; }
  }
  if (!pages.length) throw failed instanceof FriendlyError ? failed : new FriendlyError('That website didn’t let us in.');
  return { domain: home, pages, numbers: [...numbers.values()].map(n => n.shown), source: [...numbers.values()][0]?.url || pages[0] };
}
