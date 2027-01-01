// Turns a web page into lines of text the way a reader sees them: one line per paragraph, list item or table row.
const ENT = { amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", nbsp:' ', ndash:'–', mdash:'—', rsquo:'’', lsquo:'‘', rdquo:'”', ldquo:'“', hellip:'…', bull:'•', middot:'·', zwnj:'', shy:'', reg:'®', trade:'™', copy:'©', eacute:'é' };
export const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
  if (e[0] === '#') { const c = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ''; }
  return ENT[e.toLowerCase()] ?? m;
});
const BLOCK = /^(p|div|li|ul|ol|tr|table|section|article|header|footer|main|aside|nav|h[1-6]|br|hr|dd|dt|dl|form|figure|figcaption|summary|details|blockquote|address|button|label|option|pre|tbody|thead|caption|title)$/;

export function htmlToLines(html) {
  html = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|template|svg|iframe)\b[\s\S]*?<\/\1\s*>/gi, ' ');
  const lines = [];
  let buf = '', kind = '', row = 0, title = '', inTitle = false;
  const flush = () => {
    const text = decode(buf).replace(/[\u200b-\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim();
    if (text && !inTitle) lines.push({ text, kind });
    if (inTitle) title = text;
    buf = '';
  };
  const re = /<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
  let last = 0, m;
  while ((m = re.exec(html))) {
    buf += html.slice(last, m.index);
    last = re.lastIndex;
    const close = m[1] === '/', tag = m[2].toLowerCase();
    if (tag === 'td' || tag === 'th') { if (row) buf += ' '; else flush(); continue; }
    if (tag === 'tr') { flush(); row = close ? 0 : 1; kind = close ? '' : 'row'; continue; }
    if (row && tag !== 'table') { if (BLOCK.test(tag)) buf += ' '; if (tag === 'a') buf += ''; continue; }
    if (tag === 'table') row = 0;
    if (BLOCK.test(tag)) {
      flush();
      if (tag === 'title') inTitle = !close;
      if (/^h[1-6]$/.test(tag)) kind = close ? '' : 'h';
      else if (tag === 'summary' || tag === 'dt') kind = close ? '' : 'h';
      else if (tag === 'p') kind = close ? '' : 'p';
      else if (tag === 'li' || tag === 'dd') kind = close ? '' : 'li';
    }
    if (tag === 'a' && !close) {
      // A link can dial a different number from the one it shows. Read both.
      const href = /href\s*=\s*["']?\s*(tel|sms):([^"'>\s][^"'>]*)/i.exec(m[3]);
      if (href) {
        const end = html.slice(last, last + 400).search(/<\/a/i);
        const shown = decode(html.slice(last, last + (end < 0 ? 0 : end)).replace(/<[^>]+>/g, ''));
        const a = decodeURIComponentSafe(href[2]).replace(/[;?,].*$/, '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '').replace(/^44/, '0').replace(/^00/, '0');
        const b = shown.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
        if (b.length >= 7 && a.length >= 7 && !b.includes(a) && !a.includes(b) && !/[A-Z]{3}/.test(shown)) buf += ` (this link dials ${decodeURIComponentSafe(href[2])}) `;
      }
    }
  }
  buf += html.slice(last); flush();
  return { title, lines };
}
const decodeURIComponentSafe = s => { try { return decodeURIComponent(decode(s)); } catch { return s; } };

export const textToLines = text => text.split(/\r?\n|\f/).map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean).map(t => ({ text: t, kind: /^[A-Z][^.0-9]{2,50}$/.test(t) ? 'h?' : '' }));
