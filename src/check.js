// Compares every number on a page with the number its company or helpline publishes itself.
import { findNumbers, normal, distance, tidy } from './phone.js';

const EMERGENCY = new Set(['911', '999', '112', '000', '111', '101', '211', '311', '511', '411', '611', '711', '811', '511', '105']);
const TOLLFREE = /^(8(00|33|44|55|66|77|88)\d{7}|08\d{6,9}|1[38]00\d{6})$/;
// A capitalised word that starts a new label, and isn't just how to reach the same place.
const LABEL = /(?<![A-Za-z])(?!(?:Call|Text|Phone|Tel|Telephone|Toll|Free|Tty|Dial|Or|And|For|From|At|On|In|To|Available|Open|Hours|Chat|Visit|Whatsapp|WhatsApp|Sms|Email|Web|Website|Online|Spanish|English|French|Press|Option|Then|Monday|Daily|If|You|Your|Us|Canada|International|Outside|Local|Main|Alternative|Alternate|Espa\u00f1ol|En|Para)\b)[A-Z][a-z]+/;
// Airlines whose everyday name is also an ordinary word. It counts only right before words like these.
const EVERYDAY = new Set(['Delta', 'United', 'Southwest', 'Frontier', 'Breeze', 'Copa', 'Cathay']);
const SERVICE = '(?=(?:[’\']s)?\\s+(?:customer|reservations?|airlines?|flights?|bookings?)\\b)';
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]").replace(/\s+/g, '\\s+');

export function prepare(book) {
  const numbers = [];
  const names = [];
  const companies = (book.companies || []).map(c => ({ ...c, company: true, keys: new Set(c.numbers.map(normal)) }));
  for (const c of companies) for (const a of c.aliases) {
    const strict = /^(chase|iberia|microsoft|volaris|priceline|expedia)$/.test(a);
    names.push({ h: c, a, re: new RegExp(`(?<![A-Za-z0-9])${strict ? `(?:${a.toUpperCase()}|${a[0].toUpperCase()}${esc(a.slice(1))})` : esc(a)}(?![A-Za-z0-9])`, strict ? 'g' : 'gi') });
  }
  for (const c of companies) {
    const w = c.name.split(' ')[0];
    if (EVERYDAY.has(w)) names.push({ h: c, a: w, re: new RegExp(`(?<![A-Za-z0-9])${w}${SERVICE}`, 'g') });
  }
  for (const h of book.helplines) {
    for (const n of h.numbers) numbers.push({ ...n, key: normal(n.value), h });
    for (const a of h.aliases) {
      // Short or everyday words must be capitalised to count as a name.
      const strict = /^(refuge|shout|anad|neda|nami|rainn|1737|lifeline|papyrus|hopeline|poison control)$/.test(a);
      const src = strict && /^[a-z]/.test(a) ? `(?:${a.toUpperCase()}|${a[0].toUpperCase()}${esc(a.slice(1))})` : esc(a);
      names.push({ h, a, re: new RegExp(`(?<![A-Za-z0-9])${src}(?![A-Za-z0-9])`, strict ? 'g' : 'gi') });
    }
  }
  names.sort((x, y) => y.a.length - x.a.length);
  return { helplines: book.helplines, companies, numbers, names, byId: new Map([...book.helplines, ...companies].map(h => [h.id, h])), posing: new Map((book.posing || []).map(p => [p.key, p])) };
}

function namesIn(text, index) {
  const hits = [];
  for (const { h, re } of index.names) for (const m of text.matchAll(re)) {
    const [a, b] = [m.index, m.index + m[0].length];
    if (hits.some(x => a < x.end && b > x.start)) continue;
    hits.push({ h, start: a, end: b });
  }
  return hits.sort((x, y) => x.start - y.start);
}

/** Which helpline is this number printed for? Same line first, then the lines just above it. */
function ownerOf(lines, i, num, index) {
  const own = lines[i].names;
  const before = own.filter(n => n.start < num.start).at(-1);
  if (before) {
    // Another number between the name and this one is fine: "call X or Y". A new label isn't: "X 123. Front office 456".
    const prev = lines[i].nums.filter(x => x.end <= num.start && x.start >= before.end).at(-1);
    if (prev && LABEL.test(lines[i].text.slice(prev.end, num.start))) return null;
    return before.h;
  }
  const after = own.find(n => n.start >= num.end);
  if (after && !lines[i].nums.some(x => x.start >= num.end && x.start < after.start)) return after.h;
  for (let j = i - 1, steps = 0; j >= 0 && steps < 5; j--, steps++) {
    const l = lines[j];
    if (l.names.length) return l.names.at(-1).h;
    if (l.kind === 'h') return null;          // a heading for something we don't know
    if (l.nums.length) { if (l.text.length > 60) return null; continue; }
    if (l.text.length < 60 && /^[A-Z]/.test(l.text) && !/[.:]$/.test(l.text) && l.kind !== 'p' && !/^(call|phone|text|tel|hours|website|email|available|open)/i.test(l.text)) return null;
  }
  return null;
}

/** Companies this number has been seen claiming to be, from files and pages already read. */
export const posesAs = (key, index) => index.posing.get(key) || null;
const its = n => n + (/s$/.test(n) ? '’' : '’s');
const friendly = k => k.length === 10 && !/^0|^1[38]00/.test(k) ? `1-${k.slice(0, 3)}-${k.slice(3, 6)}-${k.slice(6)}` : k;
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);

/** Never hand out a live scam number: keep the start and the last two digits, hide the rest. */
export const mask = s => { let i = 0; const n = (s.match(/\d/g) || []).length, skip = n === 11 ? 4 : 3; return s.replace(/\d/g, d => { i++; return i <= skip || i > n - 2 ? d : '•'; }); };
const hide = (text, key) => findNumbers(text).filter(n => n.value === key).reverse().reduce((t, n) => t.slice(0, n.start) + mask(t.slice(n.start, n.end)) + t.slice(n.end), text);

/** One number, one company it is supposed to belong to (or none). */
export function checkCompany(key, company, index, { live } = {}) {
  const owner = index.companies.find(c => c.keys.has(key));
  const pose = posesAs(key, index);
  const names = pose ? pose.companies.map(id => index.byId.get(id)?.name || id) : [];
  const use = company && (live?.numbers?.length ? live.numbers.slice(0, 3) : company.numbers.slice(0, 2));
  const fix = company ? (use?.length ? `${company.name}: call ${use[0]}` : `${company.name}: start from ${company.domain}, or from its app`) : null;
  const base = { company: true, name: company?.name || null, id: company?.id || null, source: live?.source || company?.source || null, fix, poses: names, files: pose?.files || 0, official: null };
  if (owner && (!company || owner.id === company.id)) return { ...base, name: owner.name, id: owner.id, source: owner.source, fix: null, poses: [], verdict: 'right', why: `${owner.name} prints this number on its own page.` };
  if (live?.numbers?.map(normal).includes(key)) return { ...base, fix: null, poses: [], verdict: 'right', why: `We just found this number on ${its(company.name)} own site.` };
  if (names.length > 1) return { ...base, verdict: 'poses', why: `One number can’t be ${names.length} companies. We’ve read files where this one says it is ${list(names)}.` };
  if (owner) return { ...base, verdict: 'wrong', why: `This number belongs to ${owner.name}, not ${company.name}.` };
  if (!company) return { ...base, verdict: 'unknown', why: 'We haven’t seen who this number belongs to. Tell us which company it’s meant to be, and we’ll look on that company’s own site.' };
  const near = [...company.keys].map(k => ({ k, d: distance(key, k) })).filter(x => x.d === 1 && x.k.length >= 9)[0];
  if (near) return { ...base, official: near.k, verdict: 'wrong', why: `${key.length === near.k.length && [...key].filter((c, i) => c !== near.k[i]).length === 2 ? `This is ${its(company.name)} real number with two digits swapped` : `This is one digit away from ${its(company.name)} real number`}. It’s an easy slip, and a stranger’s phone rings.` };
  if (company.keys.size || live?.numbers?.length) return { ...base, verdict: 'notown', why: `${company.name} doesn’t print this number on ${live ? 'its own site, as far as we could read it' : 'its own contact page'}. Don’t call it until you’ve checked there yourself.` };
  return { ...base, verdict: 'notown0', why: company.none || `We couldn’t read a phone number on ${its(company.name)} own site, so nothing there backs this one up.` };
}

const sayNumber = n => `${n.use === 'text' ? (n.word ? `text ${n.word} to ` : 'text ') : n.use === 'tty' ? 'TTY ' : 'call '}${n.value}${n.ext ? ` ${n.ext}` : ''}`;
export const officialLine = h => h.numbers.filter(n => !n.old && !n.closed && !n.quiet && n.use !== 'tty' && n.use !== 'video' && !n.label).map(sayNumber).join(', or ');

function fixFor(h, index) {
  if (h.closed) return h.closed.instead.map(id => index.byId.get(id)).map(x => `${x.name}: ${officialLine(x)}`).join('\n');
  return `${h.name}: ${officialLine(h)}`;
}

export function checkLines(rawLines, index, { country, title = '', own } = {}) {
  rawLines = rawLines.map(l => ({ ...l, text: tidy(l.text) })).filter(l => l.text);
  // A planted file shouts one company's name. Use it when a number has no name of its own.
  const tally = new Map();
  for (const t of [tidy(title), ...rawLines.slice(0, 200).map(l => l.text)]) for (const n of namesIn(t, index)) if (n.h.company) tally.set(n.h, (tally.get(n.h) || 0) + 1);
  const top = [...tally].sort((a, b) => b[1] - a[1]);
  const main = top.length && top[0][1] >= 3 && top[0][1] >= 2 * (top[1]?.[1] || 0) ? top[0][0] : null;
  const lines = rawLines.map(l => ({ ...l, nums: findNumbers(l.text), names: namesIn(l.text, index) }));
  const results = [];
  lines.forEach((line, i) => {
    for (const num of line.nums) {
      if (num.use === 'fax') continue;
      const key = num.value;
      if (EMERGENCY.has(key)) continue;
      let named = ownerOf(lines, i, num, index);
      if (named && !named.company) {
        // "Call Delta on 1-800…, or Trevor Project on 1-866…": a company's own number with its name beside it is that company's.
        const o = index.companies.find(c => c.keys.has(key));
        if (o && new RegExp(`\\b${esc(o.name.split(' ')[0])}\\b`).test(line.text.slice(Math.max(0, num.start - 40), num.end + 20))) named = o;
      }
      const exact = index.numbers.filter(n => n.key === key);
      let verdict, h, official, why, off;
      const helpline = named && !named.company;
      if (!helpline && !exact.length && key.length >= 9) {
        const c = named || main;
        // On a company's own site every number is its own.
        if (own && (!c || c.id === own.id)) { results.push({ ...checkCompany(key, own, index), verdict: 'right', why: `Printed on ${its(own.name)} own site.`, fix: null, poses: [], shown: num.raw, value: key, use: num.use, line: quote(line.text, num) }); continue; }
        if (c || posesAs(key, index) || index.companies.some(x => x.keys.has(key))) {
          const r = checkCompany(key, c, index);
          const poses = r.verdict === 'poses';
          results.push({ ...r, shown: poses ? mask(num.raw) : num.raw, value: key, use: num.use, officialShown: r.official && friendly(r.official), line: poses ? hide(quote(line.text, num), key) : quote(line.text, num) });
          continue;
        }
      }

      if (exact.length) {
        const hit = exact.find(n => named && n.h.id === named.id) || exact.find(n => n.h.country === country) || exact[0];
        h = hit.h;
        if (hit.closed) { verdict = 'closed'; why = h.closed.say; }
        else if (hit.quiet) { verdict = 'unknown'; why = 'We have seen this number before but haven’t confirmed it on the service’s own page.'; }
        else if (hit.old) { verdict = 'old'; why = hit.note; }
        else if (named && named.id !== h.id && !exact.some(n => n.h.id === named.id) && helpline && line.names.some(x => x.h.id === named.id) && !line.names.some(x => x.h.id === h.id)
                 && !(named.country === h.country && /^(988|838255)$/.test(key))) {
          verdict = 'wrong'; h = named; why = `This is the number for ${hit.h.name}, not ${named.name}.`;
        } else { verdict = 'right'; why = `Matches the number ${h.name} publishes.`; }
        official = hit.key;
      } else {
        const pool = index.numbers.filter(n => !n.quiet && (num.use !== 'text' || n.use === 'text' || n.key.length > 6) && n.key.length >= 3);
        const near = (named?.company ? [] : pool).map(n => ({ n, d: Math.min(distance(key, n.key), n.key.length === 10 ? distance(key, '1' + n.key) : 99) }))
          .filter(({ n, d }) => d > 0 && (named && n.h.id === named.id ? d <= (n.key.length >= 8 ? 2 : 1) : d <= 1 && n.key.length >= 9))
          .sort((a, b) => (named ? (b.n.h.id === named.id) - (a.n.h.id === named.id) : 0) || a.d - b.d)[0];
        const sayClosed = near?.n.closed;
        if (near) {
          h = near.n.h; official = near.n.key; off = near.d;
          const how = key.length !== official.length ? 'A digit is missing or extra.' : near.d === 1 && [...key].filter((c, k) => c !== official[k]).length === 2 ? 'Two digits are swapped.' : near.d === 1 ? 'One digit is wrong.' : 'Two digits are wrong.';
          verdict = named && named.id === h.id ? 'wrong' : 'look';
          why = verdict === 'wrong' ? `${how} ${sayClosed ? h.closed.say : `${h.name} publishes ${near.n.value}.`}` : `This is one digit away from ${h.name} (${near.n.value}). It may be a typing mistake, or it may be someone else’s real number.`;
        } else if (helpline && (TOLLFREE.test(key) || (num.use === 'text' && key.length <= 6) || key.length === 3)) {
          h = named;
          if (named.closed) { verdict = 'closed'; why = named.closed.say; }
          else { const o = index.companies.find(x => x.keys.has(key)); verdict = 'wrong'; why = o ? `This number belongs to ${o.name}, not ${named.name}.` : `${named.name} doesn’t publish this number on its own page.`; }
        } else if (key.length === 3) continue;
        else { verdict = 'unknown'; why = 'We don’t have an official page for this one yet, so a person has to check it.'; }
      }
      results.push({
        verdict, shown: num.raw, value: key, use: num.use, official, off,
        officialShown: official && index.numbers.find(n => n.key === official)?.value,
        name: h?.name || null, id: h?.id || null, country: h?.country || null, who: h?.who || null,
        why, source: h?.source || null, seen: h?.seen || null,
        fix: h && verdict !== 'right' && verdict !== 'unknown' ? fixFor(h, index) : null,
        line: quote(line.text, num), above: line.text.length < 50 && i ? quote(lines[i - 1].text, { start: 0, end: 0 }) : null,
      });
    }
  });
  return merge(results);
}

function quote(text, { start, end }) {
  const a = Math.max(0, start - 110), b = Math.min(text.length, end + 80);
  return (a ? '…' : '') + text.slice(a, b).trim() + (b < text.length ? '…' : '');
}

// A page often prints the same number twice, once as text and once as a link.
function merge(list) {
  const seen = new Map();
  for (const r of list) {
    const k = `${r.verdict}|${r.value}|${r.id}`;
    if (seen.has(k)) seen.get(k).times++; else seen.set(k, { ...r, times: 1 });
  }
  const order = { poses: 0, wrong: 1, closed: 2, notown: 3, notown0: 4, look: 5, old: 6, unknown: 7, right: 8 };
  return [...seen.values()].sort((a, b) => order[a.verdict] - order[b.verdict]);
}

export function tally(results) {
  const t = { poses: 0, notown: 0, notown0: 0, wrong: 0, closed: 0, look: 0, old: 0, unknown: 0, right: 0 };
  for (const r of results) t[r.verdict]++;
  return t;
}
