// Makes one self-contained page that works with no computer behind it: the card, pasted text and the made-up school.
import { readFileSync as r, writeFileSync, mkdirSync } from 'node:fs';
import { book } from './src/store.js';
const strip = s => s.replace(/^import .*$/gm, '').replace(/^export /gm, '');
const live = process.env.LIVE_URL || '';
const wrap = (f, names) => `const { ${names} } = (() => {\n${strip(r(f, 'utf8'))}\nreturn { ${names} };\n})();`;
const js = [wrap('src/phone.js', 'findNumbers, normal, distance, tidy'), wrap('src/check.js', 'prepare, checkLines, checkCompany, mask, tally'), wrap('src/html.js', 'htmlToLines, textToLines')].join('\n');
const stat = `
const DEMO = ${JSON.stringify(r('demo/help.html', 'utf8'))}, PLANTED = ${JSON.stringify(r('demo/planted.html', 'utf8'))}, SEEN = ${r('data/posing.json', 'utf8')};
const sha = async k => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('who-picks-up' + k)))].map(b => b.toString(16).padStart(2, '0')).join('');
const seenAs = async keys => (await Promise.all(keys.map(async key => { const h = await sha(key), s = SEEN.find(x => x.hash === h); return s && { key, companies: s.companies, files: s.files }; }))).filter(Boolean);
const nice = k => k.length === 10 && !/^0|^1[38]00/.test(k) ? '1-' + k.slice(0, 3) + '-' + k.slice(3, 6) + '-' + k.slice(6) : k;
globalThis.WPU_STATIC = { cases: ${r('public/cases.json', 'utf8')}, book: ${JSON.stringify(book())},
  noNight: ${JSON.stringify(live ? 'The night shift runs on the live one: ' + live.replace('https://', '') : 'The night shift runs on the live checker.')},
  async answer(path, opts) {
    if (path === '/api/book') return this.book;
    const { url } = typeof opts?.body === 'string' ? JSON.parse(opts.body) : {};
    const body = typeof opts?.body === 'string' ? JSON.parse(opts.body) : {};
    const look = async (lines, title) => { const keys = [...new Set(lines.flatMap(l => findNumbers(tidy(l.text)).map(n => n.value)))]; return checkLines(lines, prepare({ ...this.book, posing: await seenAs(keys) }), { title }); };
    const wrap = (results, more) => ({ at: new Date().toISOString(), results, tally: tally(results), ...more });
    if (path === '/api/check') { const src = /larkfield-high/.test(url) ? DEMO : /westbrook-library/.test(url) ? PLANTED : null; if (src) { const d = htmlToLines(src); return wrap(await look(d.lines, d.title), { title: d.title }); } }
    if (path === '/api/text') return wrap(await look(textToLines(body.text), ''), { title: 'The text you pasted', kind: 'Text' });
    if (path === '/api/number') {
      const key = findNumbers(tidy('call ' + body.number))[0]?.value || normal(body.number);
      if (!/^\\d{8,11}$/.test(key)) throw new Error('Type the whole phone number, with its area code.');
      const t = ' ' + (body.company || '').toLowerCase().replace(/[^a-z0-9. ]/g, ' ').trim() + ' ';
      const c = t.trim() && this.book.companies.find(c => t.trim() === c.name.toLowerCase() || c.aliases.some(a => t.includes(' ' + a + ' ') || (t.trim().length > 3 && a.startsWith(t.trim() + ' '))) || t.trim() === c.domain);
      const index = prepare({ ...this.book, posing: await seenAs([key]) }), v = checkCompany(key, c ? index.byId.get(c.id) : null, index), shown = nice(key);
      return wrap([{ ...v, value: key, shown: v.verdict === 'poses' ? mask(shown) : shown, times: 1, line: null }], { kind: 'Number', title: v.verdict === 'poses' ? mask(shown) : shown, note: t.trim() && !c ? 'This copy only knows the companies in its book.' : null });
    }
    throw new Error(${JSON.stringify(live ? 'This copy stays up all the time, but it can’t open links or files. Use the live one for that: ' + live.replace('https://', '') : 'This preview can’t open links or files yet. Try a number, some text, or the made-up school page below.')});
  } };`;
// PAGES=1 keeps the pictures beside the page (GitHub Pages); otherwise everything goes into one file.
import { readdirSync, cpSync } from 'node:fs';
const one = !process.env.PAGES, safe = s => s.replace(/<\/script/gi, '<\\/script');
const b64 = (f, t) => `data:${t};base64,${r(f).toString('base64')}`, webp = f => one ? b64('public/phone/' + f, 'image/webp') : 'phone/' + f;
const css = r('public/style.css', 'utf8').replace('/fonts/bricolage.woff2', () => one ? b64('public/fonts/bricolage.woff2', 'font/woff2') : 'fonts/bricolage.woff2').replace('/phone/jack.webp', () => webp('jack.webp'));
const files = readdirSync('public/phone').sort(), set = k => files.filter(f => new RegExp(`^${k}\\d\\d\\.webp$`).test(f)).map(webp);
const pics = `globalThis.WPU_PHONE = k => (${JSON.stringify(Object.fromEntries(['r', 'g', 'm', 'c'].map(k => [k, set(k)])))})[k]; globalThis.WPU_PLANE = ${JSON.stringify(set('a'))}; globalThis.WPU_JACK = ${JSON.stringify(webp('jack.webp'))};`;
const phone = wrap('public/phone.js', 'dial, answer, hangUp, relay, pick, calm');
const plane = wrap('public/plane.js', 'flight');
const html = r('public/index.html', 'utf8')
  .replace(/<link rel="preload".*\n/, '').replace('<link rel="stylesheet" href="/style.css">', () => `<style>${css}</style>`)
  .replace('/phone/shadow.webp', () => webp('shadow.webp'))
  .replace('href="/icon.svg"', () => `href="data:image/svg+xml,${encodeURIComponent(r('public/icon.svg', 'utf8'))}"`).replace('href="/"', 'href="#main"')
  .replace('<script type="module" src="/app.js"></script>', () => `<script>(async () => {${safe(pics + '\n' + js + stat + '\n' + phone + '\n' + plane + '\n' + strip(r('public/app.js', 'utf8')))}\n})();</script>`);
const out = process.env.OUT || 'docs/index.html';
mkdirSync('docs', { recursive: true }); writeFileSync(out, html); console.log(out, html.length);
if (!one) { cpSync('public/phone', 'docs/phone', { recursive: true }); cpSync('public/fonts', 'docs/fonts', { recursive: true }); }
