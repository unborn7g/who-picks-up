import { prepare, checkLines, tally } from '/lib/check.js';
import { textToLines } from '/lib/html.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const STATIC = globalThis.WPU_STATIC;   // the always-on copy carries its book with it and has no computer behind it
const api = async (path, opts) => {
  let r, j;
  if (STATIC) return STATIC.answer(path, opts);
  try { r = await fetch(path, opts); j = await r.json(); } catch { throw new Error('We lost the connection. Try again.'); }
  if (!r.ok) throw new Error(j.error || 'Something broke on our side. Try again.');
  return j;
};
const TAG = { poses: 'One number, many companies', notown: 'Not on its own page', notown0: 'Nothing backs this up', wrong: 'Wrong number', closed: 'This helpline has closed', look: 'Look at this one', old: 'Old number, still worth changing', unknown: 'Not in our book', right: 'Right' };

/* ---------- digits side by side ---------- */
function align(a, b) {
  const n = a.length, m = b.length, d = Array.from({ length: n + 1 }, (_, i) => [i]);
  for (let j = 1; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
  const out = []; let i = n, j = m;
  while (i || j) {
    if (i && j && d[i][j] === d[i - 1][j - 1] + (a[i - 1] !== b[j - 1])) out.unshift([a[--i], b[--j]]);
    else if (j && d[i][j] === d[i][j - 1] + 1) out.unshift(['', b[--j]]);
    else out.unshift([a[--i], '']);
  }
  return out;
}
const groups = len => len === 10 ? [3, 6] : len === 11 ? [4, 7] : len === 8 ? [4] : len === 6 ? [3] : [];
function pair(a, b) {
  const cells = align(a, b); let seen = 0; const cut = groups(b.length); let top = '', low = '';
  for (const [x, y] of cells) {
    const same = x === y;
    top += `<span class="d ${same ? '' : x ? 'bad' : 'miss'}">${x || '&nbsp;'}</span>`;
    low += `<span class="d ${same ? '' : y ? 'good' : ''}">${y || '&nbsp;'}</span>`;
    if (y) seen++;
    if (y && cut.includes(seen)) { top += '<span class="gap"></span>'; low += '<span class="gap"></span>'; }
  }
  return [top, low];
}
const plain = a => { const cut = groups(a.length); return [...a].map((c, i) => `<span class="d">${c}</span>${cut.includes(i + 1) ? '<span class="gap"></span>' : ''}`).join(''); };

/* ---------- the ID card ---------- */
let index, book;
const CARD = [
  { name: '988 Suicide & Crisis Lifeline', lead: 'Call or text', digits: '988', make: d => `988 Suicide & Crisis Lifeline: call or text ${d}` },
  { name: 'The Trevor Project', lead: '1', digits: '8664887368', make: d => `The Trevor Project: 1-${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` },
  { name: 'Crisis Text Line', lead: 'Text HOME to', digits: '741741', make: d => `Crisis Text Line: text HOME to ${d}` },
];
const RIGHT = ['988', '8664887386', '741741'];
let shown = false;
function drawCard(focus) {
  $('#card').innerHTML = `<div class="strip"><b>Larkfield High School</b><span>a made-up school</span></div>` + CARD.map((r, i) => {
    const bad = r.digits !== RIGHT[i], cut = groups(r.digits.length);
    const cells = [...r.digits].map((c, k) => `<button type="button" class="d ${shown && c !== RIGHT[i][k] ? 'bad' : ''}" data-r="${i}" data-k="${k}" aria-label="Digit ${k + 1} of the number for ${esc(r.name)}, ${c}. Press to change it.">${c}</button>${cut.includes(k + 1) ? '<span class="gap"></span>' : ''}`).join('');
    let say = '';
    if (shown && index) {
      const res = checkLines(textToLines(r.make(r.digits)), index)[0];
      say = bad ? `<p class="say bad">${esc(res?.why || `${r.name} doesn’t publish this number.`)}</p>` : `<p class="say ok">Matches its official page.</p>`;
    }
    return `<div class="row"><p class="nm">${esc(r.name)}</p><div class="nums"><span class="w">${r.lead}</span>${cells}</div>${say}</div>`;
  }).join('');
  const wrong = CARD.filter((r, i) => r.digits !== RIGHT[i]).length;
  $('#under').innerHTML = shown
    ? `<span>${wrong ? 'Tap any digit to change it. Try to slip one past it.' : 'All three are right. Now tap a digit and break one.'}</span>`
    : `<button class="btn" type="button" id="show">Show me</button><span>One number on this card is wrong. Can you see it?</span>`;
  $('#show')?.addEventListener('click', () => { shown = true; drawCard(); });
  if (focus) $(`[data-r="${focus[0]}"][data-k="${focus[1]}"]`)?.focus();
}
function setDigit(r, k, c) { const a = [...CARD[r].digits]; a[k] = c; CARD[r].digits = a.join(''); shown = true; drawCard([r, k]); }
$('#card').addEventListener('click', e => { const b = e.target.closest('button.d'); if (b) setDigit(+b.dataset.r, +b.dataset.k, String((+b.textContent + 1) % 10)); });
$('#card').addEventListener('keydown', e => {
  const b = e.target.closest('button.d'); if (!b) return;
  if (/^\d$/.test(e.key)) { e.preventDefault(); setDigit(+b.dataset.r, +b.dataset.k, e.key); $(`[data-r="${b.dataset.r}"][data-k="${+b.dataset.k + 1}"]`)?.focus(); }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const all = [...document.querySelectorAll('#card button.d')]; all[all.indexOf(b) + (e.key === 'ArrowRight' ? 1 : -1)]?.focus(); }
});

/* ---------- what to check ---------- */
const MODES = {
  number: { label: 'Number', draw: () => `<div class="numrow"><label><span>The number</span><input id="num" type="tel" autocomplete="off" placeholder="1-800-555-0123"></label><label><span>Who is it meant to be?</span><input id="who" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" list="known" placeholder="Delta, or delta.com"></label><button class="btn" type="submit">Check this number</button></div><datalist id="known">${(book?.companies || []).filter(c => !c.madeup).map(c => `<option>${esc(c.name)}</option>`).join('')}</datalist>` },
  page: { label: 'Link', draw: () => `<div class="linkrow"><input id="url" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Link to the page or file" placeholder="school.edu/files/airline-support.pdf"><button class="btn" type="submit">Read this page</button></div>` },
  file: { label: 'File or photo', draw: () => `<label class="drop" id="drop"><span>Drop a PDF, a screenshot or a photo of an ID card</span><span class="btn">Choose a file</span><input type="file" id="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.html,application/pdf,image/*"></label>` },
  text: { label: 'Text', draw: () => `<div class="paste"><textarea id="text" aria-label="Text to check" placeholder="Paste the part with the number. Keep the company’s name in."></textarea><button class="btn" type="submit">Check this text</button></div>` },
};
let mode = 'number';
function drawModes() {
  $('#modes').innerHTML = Object.entries(MODES).map(([k, m]) => `<button type="button" role="radio" aria-checked="${k === mode}" data-m="${k}">${m.label}</button>`).join('');
  $('#field').innerHTML = MODES[mode].draw();
  const f = $('#file'); if (!f) return;
  f.addEventListener('change', () => f.files[0] && sendFile(f.files[0]));
  const d = $('#drop');
  for (const t of ['dragover', 'dragenter']) d.addEventListener(t, e => { e.preventDefault(); d.classList.add('over'); });
  for (const t of ['dragleave', 'drop']) d.addEventListener(t, e => { e.preventDefault(); d.classList.remove('over'); });
  d.addEventListener('drop', e => e.dataTransfer.files[0] && sendFile(e.dataTransfer.files[0]));
}
$('#modes').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { mode = b.dataset.m; say(''); drawModes(); $(`[data-m="${mode}"]`).focus(); } });
const say = (t, bad) => { $('#msg').textContent = t; $('#msg').className = 'msg' + (bad ? ' bad' : ''); };
let working = false;
async function work(text, fn) {
  if (working) return; working = true;
  document.querySelectorAll('#form .btn').forEach(b => { b.disabled = true; }); say(text);
  try { const r = await fn(); say(''); drawResult(r); if (r.id) history.pushState({}, '', `/r/${r.id}`); } catch (e) { say(e.message, true); }
  working = false; document.querySelectorAll('#form .btn').forEach(b => { b.disabled = false; });
}
const post = (path, body, headers = { 'content-type': 'application/json' }) => api(path, { method: 'POST', headers, body });
const sendFile = f => f.size > 8 * 1024 * 1024 ? say('That file is bigger than 8 MB.', true) : work('Reading it now.', () => post('/api/file', f, { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name) }));
const sendUrl = url => work('Opening the page and reading every number on it.', () => post('/api/check', JSON.stringify({ url })));
const sendNumber = (number, company) => work(company ? `Looking for it on ${its(company)} own page.` : 'Looking it up.', () => post('/api/number', JSON.stringify({ number, company })));
$('#form').addEventListener('submit', e => {
  e.preventDefault();
  if (mode === 'number') { const n = $('#num').value.trim(); return n ? sendNumber(n, $('#who').value.trim()) : (say('Type the number first.', true), $('#num').focus()); }
  if (mode === 'page') { const v = $('#url').value.trim(); return v ? sendUrl(v) : say('Paste a link first.', true); }
  if (mode === 'text') { const v = $('#text').value; return v.trim() ? work('Checking.', () => post('/api/text', JSON.stringify({ text: v }))) : say('Paste some text first.', true); }
});
const readMadeUp = (path, label) => { scrollTo({ top: 0 }); mode = 'page'; drawModes(); $('#url').value = STATIC ? label : location.host + path; sendUrl(STATIC ? label : location.origin + path); };
$('#demo').addEventListener('click', () => readMadeUp('/demo', 'larkfield-high.example/help'));
$('#planted').addEventListener('click', () => readMadeUp('/planted', 'westbrook-library.example/airline-support.pdf'));
$('#realone').addEventListener('click', () => { scrollTo({ top: 0 }); mode = 'number'; drawModes(); $('#num').value = '1-800-221-1212'; $('#who').value = 'Delta Air Lines'; sendNumber('1-800-221-1212', 'Delta Air Lines'); });

/* ---------- the answer ---------- */
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const its = n => n + (/s$/.test(n) ? '’' : '’s');
const BAD = ['poses', 'wrong', 'closed', 'notown'];
function headline(r) {
  const t = { poses: 0, notown: 0, notown0: 0, ...r.tally }, one = r.results.length === 1 && r.results[0];
  const bad = BAD.reduce((a, k) => a + t[k], 0), all = Object.values(t).reduce((a, b) => a + b, 0);
  if (!all) return 'We didn’t find any phone numbers here.';
  if (one && one.verdict === 'poses') return `This one number says it is ${one.poses.length} different companies.`;
  if (one && one.verdict === 'notown') return `This number isn’t on ${its(one.name)} own contact page. Don’t call it yet.`;
  if (one && one.verdict === 'wrong' && one.company) return `This isn’t ${its(one.name)} number.`;
  if (one && one.verdict === 'notown0') return `We can’t find this number on ${its(one.name)} own site.`;
  if (one && one.verdict === 'right') return one.company ? `Yes, this is ${its(one.name)} own number.` : `Yes, this is ${one.name}.`;
  if (one && one.verdict === 'unknown') return 'We don’t know who picks up this one.';
  if (bad) return `${count(bad, 'number', 'numbers')} here would send people to the wrong place.`;
  if (t.look || t.notown0) return `Nothing clearly wrong, but ${count(t.look + t.notown0, 'number needs', 'numbers need')} a second look.`;
  if (t.right + t.old === 0) return `We found ${count(all, 'number', 'numbers')}, but none we can match to a company or helpline.`;
  return 'Every number we know on this page is the right one.';
}
const masked = s => [...s.replace(/[^\d•]/g, '').replace(/^1(?=[\d•]{10}$)/, '')].map((c, i) => `<span class="d ${c === '•' ? 'hid' : ''}">${c === '•' ? '' : c}</span>${i === 2 || i === 5 ? '<span class="gap"></span>' : ''}`).join('');
function item(r) {
  const diff = r.official && r.official !== r.value && r.verdict !== 'closed';
  const [top, low] = diff ? pair(r.value, r.official) : [r.verdict === 'poses' ? masked(r.shown) : plain(r.value), ''];
  return `<article class="item"><div><span class="tag ${r.verdict}">${TAG[r.verdict]}</span><h3>${esc(r.name || (r.verdict === 'poses' ? `It can’t be all ${r.poses.length} of these` : 'We don’t know whose number this is'))}</h3><p class="whyline">${esc(r.why)}</p>
    ${r.source ? `<p class="meta"><a href="${esc(STATIC ? r.source.replace(/^\/madeup\/(\w+)$/, 'https://github.com/unborn7g/who-picks-up/blob/main/demo/$1.html') : r.source)}" rel="noreferrer">See its official page</a>${r.seen ? `, last confirmed ${day(r.seen)}` : ''}</p>` : ''}</div>
    <div class="cmp"><div><p>${r.line ? 'On this page' : 'The number you gave us'}</p><div class="nums">${top}</div></div>${low ? `<div><p>On its official page</p><div class="nums">${low}</div></div>` : ''}
    ${r.poses?.length > 1 ? `<div><p>It has said it is</p><ul class="who">${r.poses.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
    ${r.line ? `<blockquote>${esc(r.line)}</blockquote>` : ''}</div>
    ${r.fix ? `<div class="fix"><div><p>${r.verdict === 'closed' ? 'Use one of these instead' : 'Use this instead'}</p><pre>${esc(r.fix)}</pre></div><button class="small" type="button" data-copy="${esc(r.fix)}">Copy</button></div>` : ''}</article>`;
}
function note(r) {
  const bad = r.results.filter(x => x.fix && x.verdict !== 'look');
  return `Hello,\n\nI checked the phone numbers on ${r.url || r.title || 'your page'} and ${bad.length === 1 ? 'one needs' : bad.length + ' need'} changing:\n\n` + bad.map(x => `- ${x.name}: the page says ${x.shown}. ${x.why}\n  Use: ${x.fix.replace(/\n/g, '\n       ')}\n  Official page: ${x.source}`).join('\n\n') + `\n\nPlease check each one on its official page before you change it.\n\nThank you.`;
}
function drawResult(r) {
  const el = $('#result'), single = r.kind === 'Number', main = single ? r.results : r.results.filter(x => !['right', 'unknown'].includes(x.verdict)), rest = single ? [] : r.results.filter(x => ['right', 'unknown'].includes(x.verdict));
  el.hidden = false;
  el.innerHTML = `<p class="sum">${headline(r)}</p>
    <p class="meta">${r.url ? `<a href="${esc(r.url)}" rel="noreferrer">${esc(r.title || r.url)}</a>` : esc(r.title || 'Your file')}, checked ${day(r.at)}${r.looked?.length ? `. We read ${count(r.looked.length, 'page', 'pages')} on the company’s own site` : ''}${r.searched ? `. We searched the web and opened ${count(r.claimed, 'page', 'pages')} that carry it` : ''}</p>
    ${r.note ? `<p class="meta"><b>${esc(r.note)}</b></p>` : ''}
    <div class="acts">${!single && main.some(x => x.fix && x.verdict !== 'look') ? `<button class="btn" type="button" id="note">Copy a note for whoever runs it</button>` : ''}${r.url && r.id ? `<button class="btn ghost" type="button" id="watch">Check it again every night</button>` : ''}${r.id ? `<button class="btn ghost" type="button" data-copy="${esc(location.origin + '/r/' + r.id)}">Copy link to this result</button>` : ''}</div>
    <p id="watchmsg" class="meta" role="status"></p>
    ${main.map(item).join('')}
    ${rest.length ? `<div class="rest"><h3>${main.length ? 'The other numbers' : 'What we found'}</h3><ul>${rest.map(x => `<li><span>${x.verdict === 'right' ? esc(x.name) : esc(x.line)}</span><span>${esc(x.shown)}</span><span>${x.verdict === 'right' ? 'Right' : 'Not in our book, so check it by hand'}</span></li>`).join('')}</ul></div>` : ''}`;
  $('#note')?.addEventListener('click', e => copy(note(r), e.currentTarget));
  $('#watch')?.addEventListener('click', async e => {
    const b = e.currentTarget; b.disabled = true;
    try { const w = await post('/api/watch', JSON.stringify({ url: r.url })); $('#watchmsg').innerHTML = `The night shift will read it every night. <a href="/w/${w.id}">Keep this private link</a> to see what changes, or to stop it.`; b.remove(); }
    catch (x) { $('#watchmsg').textContent = x.message; b.disabled = false; }
  });
  el.scrollIntoView({ block: 'start' }); el.focus({ preventScroll: true });
}
async function copy(text, b) {
  const was = b.textContent;
  try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch { b.textContent = 'Press Ctrl+C'; }
  setTimeout(() => { b.textContent = was; }, 1600);
}
document.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) copy(b.dataset.copy, b); });

/* ---------- watched page ---------- */
function drawWatch(w) {
  drawResult({ ...w.last, url: w.url, title: w.title });
  $('#result .acts').insertAdjacentHTML('beforeend', `<button class="btn ghost" type="button" id="stop">Stop checking this page</button>`);
  $('#watchmsg').innerHTML = `Watched since ${day(w.since)}. ${count(w.log.length, 'check', 'checks')} so far.${w.issue?.url ? ` <a href="${esc(w.issue.url)}">GitHub issue ${w.issue.number}</a> is ${w.issue.open ? 'open' : 'closed, because the page is right now'}.` : ''}`;
  $('#stop').addEventListener('click', async () => { await api(`/api/watch/${w.id}`, { method: 'DELETE' }); location.href = '/'; });
}

/* ---------- the book and the night shift ---------- */
const mainNumber = h => { const n = h.numbers.find(x => !x.old && !x.quiet); return (n.use === 'text' ? 'text ' : '') + n.value; };
function drawBook() {
  const all = [...book.companies.filter(c => c.numbers.length && !c.madeup).map(c => ({ ...c, first: c.numbers[0] })), ...book.helplines];
  $('#rows').innerHTML = all.map(h => `<a href="${esc(h.source)}" rel="noreferrer" data-h="${esc(h.name)}"><span class="dot ${h.closed ? 'x' : h.proof?.ok ? 'ok' : h.proof ? 'off' : ''}" title="${h.closed ? 'Closed' : h.proof?.ok ? 'Seen on its official page' : 'Not confirmed by the last night shift'}"></span><b>${esc(h.name)}</b><span class="n">${h.closed ? 'closed ' + esc(h.closed.when) : esc(h.first || mainNumber(h))}</span></a>`).join('');
  if (book.night) $('#nightmsg').textContent = `Last run ${day(book.night.at)}: ${book.night.ok} of ${book.night.total} pages confirmed.`;
}
const rows = () => document.querySelectorAll('[data-h]');
$('#run').addEventListener('click', () => {
  if (STATIC) { $('#nightmsg').textContent = STATIC.noNight; return; }
  const b = $('#run'); b.disabled = true; let n = 0;
  document.querySelectorAll('.dot').forEach(d => { d.className = 'dot'; });
  $('#nightmsg').textContent = 'Waking up.';
  const s = new EventSource('/api/night');
  s.onmessage = async e => {
    const l = JSON.parse(e.data);
    if (l.startsWith('done')) { s.close(); b.disabled = false; book = await api('/api/book').catch(() => book); drawBook(); const [, ok, all] = l.split(' '); if (+all) $('#nightmsg').textContent = `${ok} of ${all} official pages confirmed just now.`; return; }
    const m = /^(seen {3}|NOT SEEN) (.*?)(?: – .*)?$/.exec(l); if (!m) return;
    $('#nightmsg').textContent = `${++n} of ${rows().length} pages read.`;
    const row = [...document.querySelectorAll('[data-h]')].find(x => x.dataset.h === m[2]), h = [...book.helplines, ...book.companies].find(x => x.name === m[2]);
    if (row) row.querySelector('.dot').className = 'dot ' + (h.closed ? 'x' : m[1][0] === 's' ? 'ok' : 'off');
  };
  s.onerror = () => { s.close(); b.disabled = false; $('#nightmsg').textContent = 'We lost the connection. Try again.'; };
});

/* ---------- start ---------- */
drawModes(); drawCard();
$('#realnum').innerHTML = masked('803•••••10');
const NAMES = ['United Airlines', 'Delta Air Lines', 'Southwest Airlines', 'British Airways', 'Frontier Airlines', 'Breeze Airways', 'Copa Airlines', 'Cathay Pacific', 'Iberia', 'Expedia', 'Priceline', 'JustFly'];
$('#names').innerHTML = NAMES.map(n => `<li>${n}</li>`).join('');
/* the name on the call changes, the number doesn't */
(() => {
  const now = $('#now'), says = $('#says'), li = [...document.querySelectorAll('#names li')];
  const show = (t, i) => { now.innerHTML = `<span>${t}</span>`; li.forEach((x, k) => x.classList.toggle('on', i === undefined ? true : k === i)); };
  const end = () => { says.textContent = 'says it’s'; show('12 companies'); };
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return end();
  says.textContent = 'You call one number'; show('Who is this?', -1); let t = 1300;
  NAMES.forEach((n, i) => { setTimeout(() => { says.textContent = 'says it’s'; show(n, i); }, t); t += i < 3 ? 950 : 300; });
  setTimeout(end, t + 250);
})();
/* the name on the call changes, the number doesn't */
(() => {
  const now = $('#now'), says = $('#says'), li = [...document.querySelectorAll('#names li')];
  const show = (t, i) => { now.innerHTML = `<span>${t}</span>`; li.forEach((x, k) => x.classList.toggle('on', i === undefined ? true : k === i)); };
  const end = () => { says.textContent = 'says it’s'; show('12 companies'); };
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return end();
  says.textContent = 'You call one number'; show('Who is this?', -1); let t = 1300;
  NAMES.forEach((n, i) => { setTimeout(() => { says.textContent = 'says it’s'; show(n, i); }, t); t += i < 3 ? 950 : 300; });
  setTimeout(end, t + 250);
})();
(STATIC ? Promise.resolve(STATIC.cases) : fetch('/cases.json').then(r => r.json())).then(c => { $('#cases').innerHTML = c.map(x => `<li><div><p class="yr">${x.year}</p><p class="wh">${esc(x.where)}</p></div><div><h3>${esc(x.head)}</h3><p>${esc(x.what)}</p><p class="srcs">${x.src.map(s => `<a href="${esc(s[1])}" rel="noreferrer">${esc(s[0])}</a>`).join('')}</p></div></li>`).join(''); });
book = await api('/api/book'); index = prepare(book); drawBook(); if (mode === 'number' && !$('#num').value) drawModes(); if (shown) drawCard();
const m = !STATIC && /^\/(r|w)\/([A-Za-z0-9]+)$/.exec(location.pathname);
if (m) api(`/api/${m[1] === 'r' ? 'report' : 'watch'}/${m[2]}`).then(m[1] === 'r' ? drawResult : drawWatch).catch(e => say(e.message, true));
addEventListener('popstate', () => location.reload());
