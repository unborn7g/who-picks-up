// Finds phone numbers and text codes in a line of text.
// Plain rules only. No AI decides whether a number is right.

const KEYS = { A:2,B:2,C:2,D:3,E:3,F:3,G:4,H:4,I:4,J:5,K:5,L:5,M:6,N:6,O:6,P:7,Q:7,R:7,S:7,T:8,U:8,V:8,W:9,X:9,Y:9,Z:9 };
export const lettersToDigits = s => s.toUpperCase().replace(/[A-Z]/g, c => KEYS[c]);

const SEP = '[\\s.\\-\\u2010-\\u2015\\u00a0]';
const TOLLFREE = '8(?:00|33|44|55|66|77|88)';

const PATTERNS = [
  // 1-800-273-TALK, 1-800-4-A-CHILD, 1-844-7NATIVE, 1-800-RUNAWAY
  { kind: 'vanity', re: new RegExp(`(?<![\\dA-Za-z])(?:\\+?1${SEP}*)?\\(?(${TOLLFREE})\\)?${SEP}+((?=[0-9A-Z\\-. ]*[A-Z]{1})[0-9A-Z](?:[-. ]?[0-9A-Z]){6,11})(?![A-Za-z0-9])`, 'g') },
  // +44 800 068 4141, 0800 068 4141, 0800 1111, 0477 13 11 14
  { kind: 'zero', re: new RegExp(`(?<![\\d+])(?:\\+(?:44|61)${SEP}*(?:\\(0\\))?${SEP}*|0)(\\d(?:(?!${SEP}0[38]\\d)${SEP}?\\d){6,9})(?!\\d)`, 'g') },
  // 1-800-273-8255, (800) 273-8255, +1 800 273 8255
  { kind: 'us', re: new RegExp(`(?<![\\d])(?:\\+?1${SEP}*)?\\(?([2-9]\\d{2})\\)?${SEP}*[/]?${SEP}*(\\d{3})${SEP}*(\\d{4})(?!\\d|${SEP}\\d)`, 'g') },
  // 1800 737 732, 1300 22 4636
  { kind: 'au', re: new RegExp(`(?<![\\d])(1[38]00(?:${SEP}?\\d){6})(?!\\d|${SEP}?\\d)`, 'g') },
  // 13 11 14
  { kind: 'au6', re: /(?<![\d])(13[ \-]?\d{2}[ \-]?\d{2})(?!\d|[ \-]?\d)/g },
  // 116 123
  { kind: 'eu116', re: /(?<![\d])(116[ \-]?\d{3})(?!\d|[ \-]\d)/g },
];

const WORDS = '(?:text|texting|txt|sms|message)';
const TEXT_TO = new RegExp(`\\b${WORDS}\\b([^.;|]{0,48}?)(?<!\\d)(\\d{3}[- ]\\d{3}|\\d{5,6})(?![\\d]|[- ]\\d)`, 'gi');
const SHORT = /\b(?:call|dial|text|phone|ring|tel|telephone)(?:ing)?(?:\s*(?:,|\/|or|and|&)\s*(?:text|call|chat|dial)(?:ing)?)*(?:\s+(?:us|them|line|at|to|on|the number))*\s*:?\s*(\d{3}|\d-\d-\d|1737)(?![\d]|[- ]\d)/gi;
const LIFELINE = /(?<![\d\-])(\d{3}|\d-\d-\d)(?=\s+(?:suicide|lifeline|crisis))/gi;

/** Scam files write digits in odd styles and sprinkle ® and ℗ through names so that filters miss them. Undo that. */
export const tidy = s => s.replace(/[®™©℗Ⓝ✅☎️📞➤★\u200b-\u200d\ufeff]/gu, ' ').normalize('NFKC').replace(/[{}[\]|~_*]+/g, ' ').replace(/\s+/g, ' ').trim();

export const digits = s => String(s).replace(/\D/g, '');

/** One spelling per number, so "1-800-273-TALK" and "(800) 273-8255" compare equal. */
export function normal(value) {
  let s = String(value).trim();
  if (/[A-Za-z]/.test(s)) s = lettersToDigits(s);
  let d = digits(s);
  if (/^\+?44/.test(s.replace(/\s/g, '')) && d.length > 10) d = '0' + d.slice(2).replace(/^0/, '');
  else if (/^\+61/.test(s.replace(/\s/g, ''))) d = (/^611[38]/.test(d) ? '' : '0') + d.slice(2).replace(/^0/, '');
  if (d.length === 11 && d[0] === '1') d = d.slice(1);
  return d;
}

export function findNumbers(text) {
  const taken = [];
  const out = [];
  const free = (a, b) => !taken.some(([x, y]) => a < y && b > x);
  const add = (start, raw, value, use) => {
    const end = start + raw.length;
    if (!free(start, end)) return;
    taken.push([start, end]);
    out.push({ raw: raw.trim(), value, use, start, end });
  };
  for (const m of text.matchAll(TEXT_TO)) {
    if (/\b(call|phone|dial)\b/i.test(m[1])) continue;
    const at = m.index + m[0].length - m[2].length;
    add(at, m[2], digits(m[2]), 'text');
  }
  for (const { kind, re } of PATTERNS) {
    for (const m of text.matchAll(re)) {
      let raw = m[0];
      let value;
      if (kind === 'vanity') {
        // Keep only as many characters as a phone number has; "HOTLINE" style words may run on.
        const rest = m[2];
        if (!/[A-Z]/.test(rest)) continue;
        let kept = '', used = 0;
        for (const c of rest) { used++; if (/[0-9A-Z]/.test(c)) kept += c; if (kept.length === 7) break; }
        const tail = rest.slice(used);
        if (/^[0-9A-Z]/.test(tail) && !/[A-Z]{2,}/.test(rest)) continue;
        if (/^[0-9]/.test(tail)) continue;
        if (/^[A-Z]/.test(tail) && /^ /.test(rest.slice(used - 1))) continue;
        raw = raw.slice(0, raw.length - tail.length);
        value = m[1] + lettersToDigits(kept);
      } else if (kind === 'us') value = m[1] + m[2] + m[3];
      else value = normal(raw);
      const before = text.slice(Math.max(0, m.index - 24), m.index);
      const use = /\bfax\b[^a-z]*$/i.test(before) ? 'fax' : /\b(tty|tdd)\b[^a-z]*$/i.test(before) ? 'tty' : /\b(text|txt|sms)\b[^.]{0,20}$/i.test(before) ? 'text' : 'call';
      add(m.index, raw, value, use);
    }
  }
  for (const re of [SHORT, LIFELINE]) for (const m of text.matchAll(re)) {
    const at = m.index + m[0].length - (re === SHORT ? m[1].length : 0);
    const start = re === SHORT ? at : m.index;
    add(start, m[1], digits(m[1]), /\btext/i.test(m[0]) && !/\b(call|dial|phone)/i.test(m[0]) ? 'text' : 'call');
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Edits between two numbers: a changed, missing, extra or swapped digit each count as one. */
export function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
