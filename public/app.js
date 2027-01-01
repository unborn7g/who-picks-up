import { prepare, checkLines, tally } from '/lib/check.js';
import { textToLines } from '/lib/html.js';
import { flight } from '/plane.js';
import { dial, answer, hangUp, relay, pick, calm } from '/phone.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Text for the page, with phone numbers that never break across two lines. */
const txt = s => esc(s).replace(/(?<![\w-])[\d(][\d() -]{6,}\d(?![\w-])/g, '<span class="nb">$&</span>');
const day = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const wait = ms => new Promise(r => setTimeout(r, ms));
const STATIC = globalThis.WPU_STATIC;   // the always-on copy carries its book with it and has no computer behind it
const api = async (path, opts) => {
  let r, j;
  if (STATIC) return STATIC.answer(path, opts);
  try { r = await fetch(path, opts); j = await r.json(); } catch { throw new Error('We lost the connection. Try again.'); }
  if (!r.ok) throw new Error(j.error || 'Something broke on our side. Try again.');
  return j;
};
const post = (path, body, headers = { 'content-type': 'application/json' }) => api(path, { method: 'POST', headers, body: typeof body === 'string' || body instanceof Blob ? body : JSON.stringify(body) });
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const its = n => n + (/s$/.test(n) ? '’' : '’s');
const brief = n => n === 'British Airways' ? n : n.replace(/ (Air Lines|Airlines|Airways)$/, '').replace(/ and Geek Squad$/, '').replace(/ Support$/, '');
const IC = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-5px;margin-right:7px"><path d="${d}"/></svg>`;
const TICK = IC('M4.5 12.5l5 5 10-11'), CROSS = IC('M6 6l12 12M18 6L6 18');
const TAG = { poses: 'One number, many companies', notown: 'Not on its own page', notown0: 'Nothing backs this up', wrong: 'Wrong number', closed: 'This helpline has closed', look: 'Look at this one', old: 'Old number, still worth changing', unknown: 'Not in our book', right: 'Right' };
const BAD = ['poses', 'wrong', 'closed', 'notown'];

/* ---------- two numbers, with the digits that differ marked ---------- */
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
const cuts = s => s.length === 10 ? [3, 6] : s.length === 11 ? [4, 7] : s.length === 8 ? [4] : s.length === 6 ? [3] : [];
const lead = s => s.length === 10 && !/^(0|1[38]00)/.test(s) ? '1-' : '';
const sep = s => /^[01]/.test(s) || s.length === 6 ? ' ' : '-';
function print(s, flags = []) { const c = cuts(s); return lead(s) + [...s].map((x, i) => (c.includes(i) ? sep(s) : '') + (flags[i] ? `<b>${x}</b>` : x)).join(''); }
function pair(a, b) {
  const fa = [], fb = [];
  for (const [x, y] of align(a, b)) { if (x) fa.push(x !== y); if (y) fb.push(x !== y); }
  return [print(a, fa), print(b, fb)];
}

/* ---------- what to check ---------- */
let book, index, status = { voice: false };
const MODES = {
  number: { label: 'Number', draw: () => `<div class="row1 glass"><label><span>The number</span><input id="num" type="tel" autocomplete="off" placeholder="1-800-555-0123"></label><label><span>Who is it meant to be?</span><input id="who" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" list="known" placeholder="Delta, or delta.com"></label><button class="go" type="submit">Check it</button></div><datalist id="known">${(book?.companies || []).filter(c => !c.madeup).map(c => `<option>${esc(c.name)}</option>`).join('')}</datalist>` },
  page: { label: 'Web page', draw: () => `<div class="row1 glass"><label><span>Link to the page or file</span><input id="url" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="school.edu/help"></label><button class="go" type="submit">Read it</button></div>` },
  voice: { label: 'Voicemail', draw: () => `<div class="row1 glass"><label class="drop" id="drop"><b>Drop the voicemail that gave you a number</b><span class="pickb">Choose a recording</span><input type="file" id="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.opus,.aac,.amr"></label></div>`, hint: 'voicemail' },
  file: { label: 'Photo or file', draw: () => `<div class="row1 glass"><label class="drop" id="drop"><b>Drop a PDF, a screenshot or a photo of an ID card</b><span class="pickb">Choose a file</span><input type="file" id="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.html,application/pdf,image/*"></label></div>`, hint: 'card' },
  text: { label: 'Text', draw: () => `<div class="row1 glass"><label><span>Paste the part with the number, and keep the company’s name in</span><textarea id="text"></textarea></label><button class="go" type="submit">Check it</button></div>` },
};
const SAMPLE = { voice: ['/samples/voicemail.mp3', 'Skylark voicemail (made up).mp3', 'audio/mpeg', 'Try a made-up voicemail'], file: ['/samples/id-card.png', 'Brightwater ID card (made up).png', 'image/png', 'Try a made-up ID card'] };
let mode = 'number';
function drawModes() {
  const live = Object.entries(MODES).filter(([k]) => k !== 'voice' || status.voice);
  $('#modes').innerHTML = live.map(([k, m]) => `<button type="button" role="radio" aria-checked="${k === mode}" data-m="${k}">${m.label}</button>`).join('');
  $('#field').innerHTML = MODES[mode].draw();
  const f = $('#file'); relay(); if (!f) return;
  if (!STATIC) { $('#msg').innerHTML = `<button type="button" id="sample">${SAMPLE[mode][3]}</button>`; $('#sample').onclick = async () => { const [u, n, t] = SAMPLE[mode]; sendFile(new File([await (await fetch(u)).blob()], n, { type: t })); }; }
  f.addEventListener('change', () => f.files[0] && sendFile(f.files[0]));
  const d = $('#drop');
  for (const t of ['dragover', 'dragenter']) d.addEventListener(t, e => { e.preventDefault(); d.classList.add('over'); });
  for (const t of ['dragleave', 'drop']) d.addEventListener(t, e => { e.preventDefault(); d.classList.remove('over'); });
  d.addEventListener('drop', e => e.dataTransfer.files[0] && sendFile(e.dataTransfer.files[0]));
}
$('#modes').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b && !working) { mode = b.dataset.m; say(''); drawModes(); $(`[data-m="${mode}"]`).focus(); } });
const say = (t, bad) => { $('#msg').textContent = t; $('#msg').className = 'msg' + (bad ? ' bad' : ''); };
let working = false;
/** Ring while we look, and never answer before the phone has had time to ring. */
async function work(text, fn) {
  if (working) return; working = true;
  scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  const b = $('#form .go'), was = b?.textContent; if (b) { b.disabled = true; b.textContent = 'Ringing'; } say(text); dial();
  try { const [r] = await Promise.all([fn(), wait(calm ? 200 : 1900)]); say(''); drawResult(r); if (r.id) history.pushState({}, '', `/r/${r.id}`); }
  catch (e) { hangUp(); say(e.message, true); }
  working = false; if (b) { b.disabled = false; b.textContent = was; }
}
const sendFile = f => f.size > 8 * 1024 * 1024 ? say('That file is bigger than 8 MB.', true) : work(mode === 'voice' ? 'Listening to it.' : 'Reading it.', () => post('/api/file', f, { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name) }));
const sendUrl = url => work('Opening the page and reading every number on it.', () => post('/api/check', { url }));
const sendNumber = (number, company) => work(company ? `Looking for it on ${its(company)} own page.` : 'Looking it up.', () => post('/api/number', { number, company }));
$('#form').addEventListener('submit', e => {
  e.preventDefault();
  if (mode === 'number') { const n = $('#num').value.trim(); return n ? sendNumber(n, $('#who').value.trim()) : (say('Type the number first.', true), $('#num').focus()); }
  if (mode === 'page') { const v = $('#url').value.trim(); return v ? sendUrl(v) : say('Paste a link first.', true); }
  if (mode === 'text') { const v = $('#text').value; return v.trim() ? work('Checking.', () => post('/api/text', { text: v })) : say('Paste some text first.', true); }
});

/* ---------- the answer, on the first screen ---------- */
function verdict(r) {
  const t = { ...r.tally }, all = r.results.length, bad = BAD.reduce((a, k) => a + (t[k] || 0), 0), one = all === 1 && r.results[0], n = one?.name && brief(one.name);
  if (!all) return ['no', 'No phone', 'numbers here.'];
  if (one) {
    if (one.verdict === 'poses') return ['bad', 'One number.', `${one.poses.length} companies.`];
    if (one.verdict === 'wrong') return ['bad', 'This isn’t', one.company ? `${its(n)} number.` : 'the right line.'];
    if (one.verdict === 'closed') return ['bad', 'This line', 'has closed.'];
    if (one.verdict === 'notown') return ['bad', 'Not on', `${its(n)} page.`];
    if (one.verdict === 'notown0') return ['no', 'Not on', `${its(n)} site.`];
    if (one.verdict === 'right') return ['ok', 'Yes, this is', one.company ? `${its(n)} number.` : 'the right line.'];
    if (one.verdict === 'old') return ['no', 'This is an', 'old number.'];
    if (one.verdict === 'look') return ['no', 'Look again', 'at this one.'];
    return ['no', 'We don’t know', 'who picks up.'];
  }
  if (bad) return ['bad', count(bad, 'number', 'numbers'), bad === 1 ? 'is wrong.' : 'are wrong.'];
  if ((t.right || 0) + (t.old || 0) === 0) return ['no', 'We can’t match', 'any of these.'];
  if (t.look || t.notown0) return ['no', 'Look again at', `${(t.look || 0) + (t.notown0 || 0)} of these.`];
  return ['ok', 'Every number', 'checks out.'];
}
const real = r => r.id && book?.companies.find(c => c.id === r.id);
const firstOf = c => c?.show?.value || (c?.numbers?.length && (c.numbers[0].value || c.numbers[0]));
const link = r => r.source && `<a href="${esc(STATIC ? r.source.replace(/^\/madeup\/(\w+)$/, 'https://github.com/unborn7g/who-picks-up/blob/main/demo/$1.html') : r.source)}" rel="noreferrer">See its official page</a>`;
function drawResult(r) {
  const [kind, a, b] = verdict(r), one = r.results.length === 1 && r.results[0], panel = $('#panel'), L = $('#l1'); let more = '', copyThis = '';
  panel.hidden = true; panel.innerHTML = '';
  if (one) {
    const gave = r.kind === 'Number' ? 'You gave us' : r.kind === 'Voicemail' ? 'The voicemail said' : 'On this page', diff = one.official && one.official !== one.value && one.verdict !== 'closed';
    if (one.verdict === 'poses') { panel.hidden = false; panel.innerHTML = `<div><p>${CROSS}${esc(one.shown)} has said it is</p><p class="names">${esc(one.poses.map(brief).join(', '))}</p></div>`; }
    else if (diff) { const [x, y] = pair(one.value, one.official); panel.hidden = false; panel.innerHTML = `<div><p>${CROSS}${gave}</p><div class="n">${x}</div></div><div><p>${TICK}Its official page</p><div class="n">${y}</div></div>`; copyThis = one.officialShown || one.official; }
    else if (one.verdict === 'right') { panel.hidden = false; panel.innerHTML = `<div><p>${TICK}${one.company ? 'On its official page' : 'The number it publishes'}</p><div class="n">${print(one.value)}</div></div>`; copyThis = one.shown; }
    else { const c = real(one), f = one.verdict === 'notown' && firstOf(c); panel.hidden = false; panel.innerHTML = `<div><p>${one.verdict === 'notown' ? CROSS : ''}${gave}</p><div class="n">${print(one.value)}</div></div>${f ? `<div><p>${TICK}Its official page</p><div class="n">${print(f.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''))}</div></div>` : ''}`; copyThis = f || ''; }
    more = `${txt(one.why)}${one.source ? ` ${link(one)}${one.seen ? ', last confirmed ' + day(one.seen) : ''}.` : ''}`;
    if (one.verdict === 'closed' && one.fix) more += `<small>Use instead: ${esc(one.fix).replace(/\n/g, ', ')}</small>`;
  } else {
    const bad = r.results.filter(x => BAD.includes(x.verdict)).length;
    more = `${r.results.length ? `We read ${count(r.results.length, 'number', 'numbers')} on ` : 'We read '}${r.url ? `<a href="${esc(r.url)}" rel="noreferrer">${esc((r.title || r.url).slice(0, 90))}</a>` : esc((r.title || 'your file').slice(0, 90)).replace(/^The text/, 'the text')}.${bad ? ` ${bad === 1 ? 'One' : bad} would send people to the wrong place.` : ''}`;
  }
  const notes = [r.note, r.looked?.length && `We read ${count(r.looked.length, 'page', 'pages')} on the company’s own site.`, r.searched && `We searched the web and opened ${count(r.claimed, 'page', 'pages')} that carry it.`].filter(Boolean);
  $('#why').innerHTML = more + (notes.length ? `<small>${esc(notes.join(' '))}</small>` : '');
  const list = r.results.length > 1 || (one && r.kind !== 'Number');
  $('#acts').innerHTML = (list && !one ? '<a href="#result">See every number</a>' : copyThis ? `<button type="button" data-copy="${esc(copyThis)}">${kind === 'ok' ? 'Copy the number' : 'Copy the right number'}</button>` : list ? '<a href="#result">See the details</a>' : '') + '<button type="button" id="again">Check another</button>';
  $('#again').onclick = () => { if (!STATIC) history.pushState({}, '', '/'); $('#result').hidden = true; hangUp(); relay(); ($('#num') || $('#url') || $('#text'))?.focus({ preventScroll: true }); };
  drawList(r, list);
  answer(kind, a, b); relay(); scrollTo({ top: 0, behavior: 'auto' }); $('#res').focus({ preventScroll: true });
}

/* ---------- every number, underneath ---------- */
function item(r) {
  const diff = r.official && r.official !== r.value && r.verdict !== 'closed', [top, low] = diff ? pair(r.value, r.official) : [r.verdict === 'poses' ? esc(r.shown) : print(r.value), ''];
  return `<article class="item"><div><p class="tag ${r.verdict}">${TAG[r.verdict]}</p><h3>${esc(r.name || (r.verdict === 'poses' ? `It can’t be all ${r.poses.length} of these` : 'We don’t know whose number this is'))}</h3><p>${txt(r.why)}</p>${r.source ? `<p class="small">${link(r)}${r.seen ? `, last confirmed ${day(r.seen)}` : ''}</p>` : ''}</div>
    <div class="cmp"><div><p>On this page</p><div class="n">${top}</div></div>${low ? `<div><p>On its official page</p><div class="n good">${low}</div></div>` : ''}${r.poses?.length > 1 ? `<div><p>It has said it is</p><p>${esc(r.poses.map(brief).join(', '))}</p></div>` : ''}${r.line ? `<blockquote>${esc(r.line)}</blockquote>` : ''}</div>
    ${r.fix ? `<div class="fix"><pre>${r.verdict === 'closed' ? 'Use one of these: ' : 'Use '}${esc(r.fix)}</pre><button type="button" data-copy="${esc(r.fix)}">Copy</button></div>` : ''}</article>`;
}
function note(r) {
  const bad = r.results.filter(x => x.fix && x.verdict !== 'look');
  return `Hello,\n\nI checked the phone numbers on ${r.url || r.title || 'your page'} and ${bad.length === 1 ? 'one needs' : bad.length + ' need'} changing:\n\n` + bad.map(x => `- ${x.name}: the page says ${x.shown}. ${x.why}\n  Use: ${x.fix.replace(/\n/g, '\n       ')}\n  Official page: ${x.source}`).join('\n\n') + `\n\nPlease check each one on its official page before you change it.\n\nThank you.`;
}
function drawList(r, on) {
  const el = $('#result'); el.hidden = !on; if (!on) { el.innerHTML = ''; return; }
  const main = r.results.filter(x => !['right', 'unknown'].includes(x.verdict)), rest = r.results.filter(x => ['right', 'unknown'].includes(x.verdict));
  el.innerHTML = `<div class="wrap"><h2>${main.length ? 'What needs fixing.' : 'What we read.'}</h2><p class="small">Checked ${day(r.at)}</p>
    <div class="acts">${main.some(x => x.fix && x.verdict !== 'look') ? '<button class="btn" type="button" id="note">Copy a note for whoever runs it</button>' : ''}${r.url && r.id ? '<button class="btn ghost" type="button" id="watch">Put it on the night shift</button>' : ''}${r.id ? `<button class="btn ghost" type="button" data-copy="${esc(location.origin + '/r/' + r.id)}">Copy link to this result</button>` : ''}</div>
    <p id="watchmsg" class="small" role="status"></p>${main.map(item).join('')}
    ${rest.length ? `<div class="rest"><ul>${rest.map(x => `<li><span>${x.verdict === 'right' ? esc(x.name) : esc(x.line)}</span><span>${esc(x.shown)}</span><span>${x.verdict === 'right' ? 'Right' : 'Not in our book, so check it by hand'}</span></li>`).join('')}</ul></div>` : ''}</div>`;
  $('#note')?.addEventListener('click', e => copy(note(r), e.currentTarget));
  $('#watch')?.addEventListener('click', async e => {
    const b = e.currentTarget; b.disabled = true;
    try { const w = await post('/api/watch', { url: r.url }); $('#watchmsg').innerHTML = `Every shift will read it again. <a href="/w/${w.id}">Keep this private link</a> to see what changes, or to stop it.`; b.remove(); }
    catch (x) { $('#watchmsg').textContent = x.message; b.disabled = false; }
  });
}
async function copy(text, b) {
  const was = b.textContent;
  try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch { b.textContent = 'Press Ctrl+C'; }
  setTimeout(() => { b.textContent = was; }, 1600);
}
document.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) copy(b.dataset.copy, b); });
function drawWatch(w) {
  drawResult({ ...w.last, url: w.url, title: w.title }); drawList({ ...w.last, at: w.last.at, url: w.url, title: w.title }, true);
  $('#result .acts').insertAdjacentHTML('beforeend', '<button class="btn ghost" type="button" id="stop">Stop checking this page</button>');
  $('#watchmsg').innerHTML = `Watched since ${day(w.since)}. ${count(w.log.length, 'check', 'checks')} so far.${w.issue?.url ? ` <a href="${esc(w.issue.url)}">GitHub issue ${w.issue.number}</a> is ${w.issue.open ? 'open' : 'closed, because the page is right now'}.` : ''}`;
  $('#stop').addEventListener('click', async () => { await api(`/api/watch/${w.id}`, { method: 'DELETE' }); location.href = '/'; });
}

/* ---------- twelve companies: a press shows the real number ---------- */
const TWELVE = ['united', 'delta', 'southwest', 'ba', 'frontier', 'breeze', 'copa', 'cathay', 'iberia', 'expedia', 'priceline', 'justfly'];
pick.then = (i, buttons) => {
  const own = $('#own'); own.hidden = i < 0; if (i < 0 || !book) return;
  const c = book.companies.find(x => x.id === TWELVE[i]), n = brief(c.name), num = firstOf(c), why = c.none ? 'It prints no phone number on its contact page, and warns that fake ones are going around.' : 'We couldn’t confirm a number on its own page, so we won’t guess.';
  own.style.animation = 'none'; own.offsetWidth; own.style.animation = '';
  own.innerHTML = `<p>The planted file said ${esc(n)} is</p><div class="n">803 ••• ••10</div><p>${esc(its(n))} own page says</p>${num ? `<div class="n g">${esc(num)}</div><p class="s">${c.show?.say ? esc(c.show.say) + ' ' : ''}<a href="${esc(c.show?.source || c.source)}" rel="noreferrer">See the page</a></p>` : `<p class="s">${why} <a href="${esc(c.source)}" rel="noreferrer">See the page</a></p>`}`;
  const s = buttons[i].querySelector('small'); s.textContent = num || (c.none ? 'Prints no phone number' : 'We couldn’t confirm one'); s.className = num ? '' : 'q';
};

/* ---------- the school card ---------- */
const CARD = [
  { name: '988 Suicide & Crisis Lifeline', lead: 'Call or text', digits: '988', make: d => `988 Suicide & Crisis Lifeline: call or text ${d}` },
  { name: 'The Trevor Project', lead: '1', digits: '8664887368', make: d => `The Trevor Project: 1-${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` },
  { name: 'Crisis Text Line', lead: 'Text HOME to', digits: '741741', make: d => `Crisis Text Line: text HOME to ${d}` },
];
const RIGHT = ['988', '8664887386', '741741'];
let shown = false;
function drawCard(focus) {
  $('#card').innerHTML = `<div class="strip"><b>Larkfield High School</b><span>a made-up school</span></div>` + CARD.map((r, i) => {
    const bad = r.digits !== RIGHT[i], cut = cuts(r.digits);
    const cells = [...r.digits].map((c, k) => `${cut.includes(k) ? '<span class="gap"></span>' : ''}<button type="button" class="d ${shown && c !== RIGHT[i][k] ? 'bad' : ''}" data-r="${i}" data-k="${k}" aria-label="Digit ${k + 1} of the number for ${esc(r.name)}, ${c}. Press to change it.">${c}</button>`).join('');
    const res = shown && index && checkLines(textToLines(r.make(r.digits)), index)[0];
    return `<div class="row"><p class="nm">${esc(r.name)}</p><div class="nums"><span class="w">${r.lead}</span>${cells}</div>${!res && !shown ? '' : bad ? `<p class="say bad">${txt(res?.why || `${r.name} doesn’t publish this number.`)}</p>` : '<p class="say ok">Matches its official page.</p>'}</div>`;
  }).join('');
  const wrong = CARD.filter((r, i) => r.digits !== RIGHT[i]).length;
  $('#under').innerHTML = shown ? `<span>${wrong ? 'Tap any digit to change it. Try to slip one past it.' : 'All three are right. Now tap a digit and break one.'}</span>` : '<button class="btn" type="button" id="show">Show me</button><span>One number on this card is wrong. Can you see it?</span>';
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

/* ---------- the night shift ---------- */
const mainNumber = h => { const n = h.numbers.find(x => !x.old && !x.quiet); return (n.use === 'text' ? 'text ' : '') + n.value; };
const pages = () => [...book.companies.filter(c => c.numbers.length && !c.madeup).map(c => ({ ...c, first: c.numbers[0] })), ...book.helplines];
function drawBook() {
  const all = pages();
  $('#bkn').textContent = `The ${all.length} official pages it rereads`;
  $('#rows').innerHTML = all.map(h => `<a href="${esc(h.source)}" rel="noreferrer" data-h="${esc(h.name)}"><span class="dot ${h.closed ? 'x' : h.proof?.ok ? 'ok' : ''}"></span><b>${esc(h.name)}</b><span class="n">${h.closed ? 'closed ' + esc(h.closed.when) : esc(h.first || mainNumber(h))}</span></a>`).join('');
  $('#nightmsg').textContent = book.night ? `Last shift, ${day(book.night.at)}: ${book.night.ok} of ${book.night.total} official pages confirmed.` : '';
  drawBill(); if (STATIC && book.shift) $('#run').textContent = 'Play back its last shift';
}
const lg = $('#shift'), steps = () => [...lg.children].filter(x => !x.hidden); [...lg.children].forEach(l => l.append(document.createElement('i')));
const light = k => { for (const l of steps()) { l.classList.add('on'); if (l.dataset.k === k) break; } };
const dark = () => { lg.classList.add('run'); steps().forEach(l => l.classList.remove('on')); };
function sampleShift() { if (calm) return; clearTimeout(sampleShift.h); dark(); let i = 0; (function n() { const s = steps(); s[i].classList.add('on'); if (++i < s.length) sampleShift.h = setTimeout(n, 620); })(); }
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); if (!$('#run').disabled) sampleShift(); } }, { threshold: .45 }).observe(lg);
// The shift, line by line, like an itemised phone bill. Every line is something the agent wrote down while it worked.
const clock = iso => new Date(iso).toISOString().slice(11, 19);
function parse(line) {
  let m;
  if ((m = /^(seen {3}|NOT SEEN) (.*?)(?: – (.*))?$/.exec(line))) {
    const h = [...book.helplines, ...book.companies].find(x => x.name === m[2]), ok = m[1][0] === 's';
    return { k: 'book', who: m[2], ok, h, what: ok ? (h?.closed ? 'Closed, as the book says' : 'Still on its page') : /^not on page/.test(m[3] || '') ? 'Not on its page today' : 'Couldn’t read its page' };
  }
  if ((m = /^checked (.*) – (.*)$/.exec(line))) return { k: 'watch', who: m[1].split(' | ').reverse()[0], what: m[2] === 'nothing wrong' ? 'Nothing wrong' : 'Found ' + m[2], ok: m[2] === 'nothing wrong', bad: m[2] !== 'nothing wrong' };
  if ((m = /^failed {2}(.*) – /.exec(line))) return { k: 'watch', who: m[1], what: 'Couldn’t read it' };
  if ((m = /^issue {3}(\d+) (\w+) (https:\/\/github\.com\/\S+)$/.exec(line))) return { k: 'git', who: `GitHub report #${m[1]}`, url: m[3], ok: true, what: { opened: 'Opened, with the fix', updated: 'Still open', closed: 'Closed. The page is right' }[m[2]] || m[2] };
  if ((m = /^box {5}(?:(.*) – )?(.*)$/.exec(line))) return { k: 'box', who: m[1] ? m[1][0].toUpperCase() + m[1].slice(1) : 'The print folder', what: m[2][0].toUpperCase() + m[2].slice(1), ok: /ready|nothing/.test(m[2]), bad: /to fix/.test(m[2]) };
  return null;
}
const row = (at, x) => `<li${x.bad ? ' class="bad"' : ''}><time>${clock(at)}</time><span class="dot ${x.h?.closed ? 'x' : x.bad ? 'no' : x.ok ? 'ok' : ''}"></span><b>${x.url ? `<a href="${esc(x.url)}">${esc(x.who)}</a>` : esc(x.who)}</b><span>${esc(x.what)}</span></li>`;
function billTop(start, done) {
  $('#bill').hidden = false; $('#billh').textContent = done ? 'What it did on its last shift.' : 'What it’s doing now.'; $('#billt').textContent = `${day(start)}, times in UTC`;
}
function drawBill() {
  const s = book.shift; if (!s) return;
  const all = s.events.map(([at, l]) => [at, parse(l)]).filter(x => x[1]), secs = Math.max(1, Math.round((Date.parse(s.end) - Date.parse(s.start)) / 1000)), miss = s.total - s.ok;
  billTop(s.start, true); $('#lines').innerHTML = all.map(x => row(...x)).join(''); $('#lines').scrollTop = 1e5;
  $('#billf').textContent = `${s.ok} of ${s.total} official pages confirmed in ${secs < 90 ? count(secs, 'second', 'seconds') : count(Math.round(secs / 60), 'minute', 'minutes')}.${miss ? ` It couldn’t confirm ${miss}: some sites turn computers away, and it says so instead of guessing.` : ''}`;
}
const dotOf = x => { const el = [...document.querySelectorAll('[data-h]')].find(r => r.dataset.h === x.who); if (el) el.querySelector('.dot').className = 'dot ' + (x.h?.closed ? 'x' : x.ok ? 'ok' : ''); };
const clearDots = () => document.querySelectorAll('#rows .dot').forEach(d => { d.className = 'dot'; });
function addLine(at, x) { const o = $('#lines'); o.insertAdjacentHTML('beforeend', row(at, x)); o.scrollTop = o.scrollHeight; light(x.k); if (x.k === 'book') dotOf(x); }
/** On the always-on copy there is no computer to wake, so the button plays back the last real shift, faster. */
async function replay() {
  const s = book.shift, b = $('#run'), all = s.events.map(([at, l]) => [at, parse(l)]).filter(x => x[1]), total = s.total; let n = 0;
  if (calm) return;
  clearTimeout(sampleShift.h); b.disabled = true; dark(); clearDots(); light('wake'); $('#lines').innerHTML = ''; $('#billf').textContent = ''; $('#nightmsg').textContent = `Playing back the shift of ${day(s.start)}.`;
  for (const [at, x] of all) { await wait(x.k === 'book' ? 90 : 900); addLine(at, x); if (x.k === 'book') $('#nightmsg').textContent = `Reading official pages: ${++n} of ${total}.`; }
  await wait(700); light('done'); b.disabled = false; drawBook();
}
$('#run').addEventListener('click', () => {
  if (STATIC) { if (book.shift) return replay(); $('#nightmsg').textContent = STATIC.noNight; return sampleShift(); }
  clearTimeout(sampleShift.h); dark(); const b = $('#run'); b.disabled = true; let n = 0; light('wake');
  clearDots(); $('#nightmsg').textContent = 'Waking up.'; billTop(new Date(), false); $('#lines').innerHTML = ''; $('#billf').textContent = '';
  const s = new EventSource('/api/night'), total = pages().length;
  s.onmessage = async e => {
    const [at, l] = JSON.parse(e.data);
    if (l.startsWith('done')) { s.close(); b.disabled = false; light('done'); book = await api('/api/book').catch(() => book); drawBook(); const [, ok, all] = l.split(' '); if (+all) $('#nightmsg').textContent = `${ok} of ${all} official pages confirmed.`; return; }
    const x = parse(l); if (!x) return;
    addLine(at, x);
    $('#nightmsg').textContent = { book: `Reading official pages: ${x.k === 'book' ? ++n : n} of ${total}.`, watch: 'Checking the pages it watches.', box: 'Reading the print folder.', git: 'Reporting on GitHub.' }[x.k];
  };
  s.onerror = () => { s.close(); b.disabled = false; $('#nightmsg').textContent = 'We lost the connection. Try again.'; };
});

/* ---------- the 60-second test ---------- */
const any = a => a[Math.floor(Math.random() * a.length)], here = p => STATIC ? p : location.origin + p;
const us = v => /^1-\d{3}-\d{3}-\d{4}$/.test(v);
const TESTS = [
  { t: 'Break one digit of a real number', d: 'A real company, one digit changed at random.', run: async set => {
    const c = any(book.companies.filter(x => !x.madeup && x.numbers.some(us))), v = any(c.numbers.filter(us)), at = any([8, 10, 11, 12, 13]), put = d => v.slice(0, at) + d + v.slice(at + 1), bad = put(any([...'0123456789'].filter(d => !book.companies.some(x => x.numbers.includes(put(d))))));
    set(`${c.name}: we changed ${v} to ${bad}.`); const r = await post('/api/number', { number: bad, company: c.name }), x = r.results[0];
    return [BAD.includes(x.verdict), `${bad} isn’t ${its(brief(c.name))}. Caught.`, r]; } },
  { t: 'Leave a real one alone', d: 'The same check must not cry wolf.', run: async set => {
    const c = any(book.companies.filter(x => !x.madeup && x.numbers.some(us))), v = any(c.numbers.filter(us)); set(`${c.name}: ${v}.`);
    const r = await post('/api/number', { number: v, company: c.name }); return [r.results[0].verdict === 'right', `${v} is ${its(brief(c.name))}. Passed.`, r]; } },
  { t: 'Read a planted file', d: 'Our made-up copy of one, with digits in a fancy font so that filters miss them.', run: async () => {
    const r = await post('/api/check', { url: STATIC ? 'westbrook-library.example' : here('/planted') }), x = r.results.find(y => y.verdict === 'poses'); return [!!x, x ? `Its number has now said it is ${x.poses.length} companies. Caught.` : 'It missed this one.', r]; } },
  { t: 'Read a school’s help page', d: 'Made up, with three planted mistakes among good numbers.', run: async () => {
    const r = await post('/api/check', { url: STATIC ? 'larkfield-high.example' : here('/demo') }), bad = r.results.filter(x => BAD.includes(x.verdict)).length, ok = r.results.filter(x => x.verdict === 'right').length; return [bad === 3, `${bad} of 3 mistakes found, and ${count(ok, 'good number', 'good numbers')} left alone.`, r]; } },
];
const drawTests = () => { $('#tests').innerHTML = TESTS.map(x => `<li><span class="m"></span><div><b>${x.t}</b><p>${x.d}</p></div><span class="t"></span></li>`).join(''); };
$('#test').addEventListener('click', async () => {
  const b = $('#test'); b.disabled = true; drawTests(); const li = [...$('#tests').children], t0 = performance.now(); let pass = 0; $('#testmsg').textContent = 'Running.';
  for (const [i, x] of TESTS.entries()) {
    const el = li[i], p = el.querySelector('p'), t = performance.now(); el.className = 'on';
    const clock = setInterval(() => { el.querySelector('.t').textContent = `${((performance.now() - t) / 1000).toFixed(1)} s`; }, 100);
    try {
      const [[ok, text, r]] = await Promise.all([x.run(s => { p.innerHTML = txt(s); }), wait(2200)]);
      el.className = ok ? 'ok' : 'no'; pass += ok; p.innerHTML = `${txt(text)}${r.id ? ` <a href="/r/${r.id}">Open the answer</a>` : ''}`;
      el.querySelector('.m').innerHTML = IC(ok ? 'M4.5 12.5l5 5 10-11' : 'M6 6l12 12M18 6L6 18').replace(/ style="[^"]*"/, '');
    } catch (e) { el.className = 'no'; p.textContent = e.message; }
    clearInterval(clock);
  }
  $('#testmsg').textContent = `${pass} of ${TESTS.length} passed in ${Math.round((performance.now() - t0) / 1000)} seconds.`; b.disabled = false; b.textContent = 'Run it again';
});

// The button on the first screen takes a judge straight into the test and starts it.
$('#jb').addEventListener('click', e => {
  e.preventDefault(); $('#judges').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  setTimeout(() => { const b = $('#test'); if (!b.disabled) b.click(); b.focus({ preventScroll: true }); }, calm ? 0 : 700);
});

/* ---------- start ---------- */
drawModes(); drawCard(); drawTests(); flight($('#fly'), calm);
(STATIC ? Promise.resolve(STATIC.cases) : fetch('/cases.json').then(r => r.json())).then(c => { $('#cases').innerHTML = c.map(x => `<li><div><p class="yr">${x.year}</p><p>${esc(x.where)}</p></div><div><h3>${esc(x.head)}</h3><p>${esc(x.what)}</p><p class="srcs">${x.src.map(s => `<a href="${esc(s[1])}" rel="noreferrer">${esc(s[0])}</a>`).join('')}</p></div></li>`).join(''); relay(); });
[book, status] = await Promise.all([api('/api/book'), STATIC ? { voice: false } : api('/api/status').catch(() => ({}))]);
index = prepare(book); drawBook(); if (status.box) lg.querySelector('[data-k=box]').hidden = false;
if (!working && !$('#num')?.value) drawModes(); if (shown) drawCard(); relay();
const m = !STATIC && /^\/(r|w)\/([A-Za-z0-9]+)$/.exec(location.pathname);
if (m) api(`/api/${m[1] === 'r' ? 'report' : 'watch'}/${m[2]}`).then(m[1] === 'r' ? drawResult : drawWatch).catch(e => say(e.message, true));
addEventListener('popstate', () => { if (!STATIC) location.reload(); });
