import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepare, checkLines } from '../src/check.js';
import { htmlToLines, textToLines } from '../src/html.js';
import { findNumbers, distance, normal } from '../src/phone.js';

const index = prepare(JSON.parse(readFileSync(new URL('../data/book.json', import.meta.url))));
const html = s => checkLines(htmlToLines(s).lines, index);
const text = s => checkLines(textToLines(s), index);
const one = r => { assert.equal(r.length, 1, JSON.stringify(r, null, 1)); return r[0]; };
const nums = s => findNumbers(s).map(x => x.value);

test('reads the ways a US number is written', () => {
  for (const s of ['1-800-273-8255', '(800) 273-8255', '800.273.8255', '+1 800 273 8255', '1-800-273-TALK', '1-800-273-TALK (8255)', '800-273-TALK(8255)', '18002738255', '1 (800) 273-8255'])
    assert.deepEqual(nums(`Call ${s} today`), ['8002738255'], s);
});
test('reads word numbers', () => {
  assert.deepEqual(nums('1-800-4-A-CHILD (1-800-422-4453)'), ['8004224453', '8004224453']);
  assert.deepEqual(nums('1-800-RUNAWAY'), ['8007862929']);
  assert.deepEqual(nums('1-844-7NATIVE (762-8483)'), ['8447628483']);
  assert.deepEqual(nums('1-800-662-HELP (4357)'), ['8006624357']);
  assert.deepEqual(nums('866-4-U-TREVOR'), ['8664887386']);
  assert.deepEqual(nums('1-800-MY-RESET'), ['8006973738']);
});
test('reads UK, Australian and short numbers', () => {
  assert.deepEqual(nums('Childline 0800 1111'), ['08001111']);
  assert.deepEqual(nums('0800 068 41 41'), ['08000684141']);
  assert.deepEqual(nums('+44 (0)800 068 4141'), ['08000684141']);
  assert.deepEqual(nums('Childline 0800 1111 NSPCC 0808 800 5000'), ['08001111', '08088005000']);
  assert.deepEqual(nums('Samaritans on 116 123'), ['116123']);
  assert.deepEqual(nums('Lifeline 13 11 14 or 1800 55 1800'), ['1800551800', '131114'].sort((a, b) => nums('Lifeline 13 11 14 or 1800 55 1800').indexOf(a) - nums('Lifeline 13 11 14 or 1800 55 1800').indexOf(b)));
  assert.deepEqual(nums('Call or text 988'), ['988']);
  assert.deepEqual(nums('Text HOME to 741741'), ['741741']);
  assert.deepEqual(nums('Text START to 678-678'), ['678678']);
});
test('leaves ordinary numbers alone', () => {
  for (const s of ['Room 1201, 45 students', 'Open 9:00 - 17:00', 'Published 2024-2025', '20 December 2026', 'Registered charity 1070896', 'ZIP 91330-8217', 'Since 1998, 3,500 people']) assert.deepEqual(nums(s), [], s);
});
test('a swapped pair counts as one change', () => { assert.equal(distance('8002732855', '8002738255'), 1); assert.equal(normal('1-800-273-TALK'), '8002738255'); });

test('one wrong digit in the veterans line (seen on a real university page)', () => {
  const r = one(html('<h3>Veterans Crisis Line</h3><p>Call 1-800-273-8225 and press 1</p>'));
  assert.equal(r.verdict, 'wrong'); assert.equal(r.id, 'veterans'); assert.match(r.why, /One digit/); assert.equal(r.official, '8002738255'); assert.match(r.fix, /988 then press 1/);
});
test('a number the helpline does not publish (seen on a real university page)', () => {
  const r = one(html('<li><strong>The Trevor Project</strong>: (800) 788-7386, for LGBTQ youth</li>'));
  assert.equal(r.verdict, 'wrong'); assert.equal(r.id, 'trevor'); assert.match(r.fix, /1-866-488-7386/);
});
test('two swapped digits on an ID card', () => {
  const r = one(text('NATIONAL SUICIDE PREVENTION LIFELINE\n1-800-273-2855'));
  assert.equal(r.verdict, 'wrong'); assert.match(r.why, /swapped/);
});
test('closed helplines', () => {
  let r = one(html('<p>Calls to HOPELINEUK are free on 0800 068 4141. The service is open between 9.00am and midnight everyday.</p>'));
  assert.equal(r.verdict, 'closed'); assert.match(r.fix, /116 123/);
  r = one(html('<p>National Eating Disorders Association: 1-800-931-2237</p>'));
  assert.equal(r.verdict, 'closed'); assert.match(r.why, /2023/);
});
test('table rows keep the name with its number', () => {
  const r = html('<table><tr><th>Organisation</th><td>Papyrus</td></tr><tr><th>Telephone</th><td><a href="tel:08000684141">0800 068 4141</a></td></tr><tr><th>Text</th><td>88247</td></tr></table>');
  assert.ok(r.length >= 1 && r.every(x => x.verdict === 'closed'), JSON.stringify(r));
});
test('the old ten-digit Lifeline is old, not wrong', () => assert.equal(one(text('National Suicide Prevention Lifeline: 1-800-273-TALK (8255)')).verdict, 'old'));
test('right numbers pass', () => {
  const r = html('<ul><li>988 Suicide & Crisis Lifeline: call or text 988</li><li>Crisis Text Line: text HOME to 741741</li><li>The Trevor Project: 1-866-488-7386 or text START to 678-678</li><li>RAINN 800-656-HOPE</li><li>Veterans Crisis Line: dial 988 then press 1, or text 838255</li></ul>');
  assert.deepEqual([...new Set(r.map(x => x.verdict))], ['right'], JSON.stringify(r, null, 1));
});
test('UK page, all right', () => {
  const r = html('<ul><li>Samaritans: 116 123</li><li>Childline: 0800 1111</li><li>Shout: text SHOUT to 85258</li><li>NSPCC: 0808 800 5000</li></ul>');
  assert.deepEqual(r.map(x => x.verdict), ['right', 'right', 'right', 'right'], JSON.stringify(r, null, 1));
});
test('a wrong text code', () => {
  const r = one(html('<p>Crisis Text Line: text HOME to 741714</p>'));
  assert.equal(r.verdict, 'wrong');
  const t = one(html('<p>The Trevor Project: text TREVOR to 1-202-304-1200</p>'));
  assert.ok(['wrong', 'unknown'].includes(t.verdict));
});
test('998 instead of 988', () => { const r = one(html('<p>Suicide and Crisis Lifeline: call or text 998</p>')); assert.equal(r.verdict, 'wrong'); });
test('a local service is not accused', () => {
  const r = html('<h3>Veterans Crisis Line</h3><p>Dial 988 then press 1</p><h3>Campus counseling center</h3><p>(202) 806-6870</p><p>After hours: 1-800-555-0199</p>');
  assert.deepEqual(r.map(x => x.verdict).sort(), ['right', 'unknown', 'unknown'], JSON.stringify(r, null, 1));
});
test('a near miss with no name is a question, not an accusation', () => assert.equal(one(html('<p>Need help now? 1-800-273-8256</p>')).verdict, 'look'));
test('one helpline printed under another helpline’s name', () => {
  const r = one(html('<p>Childline: 116 123</p>'));
  assert.equal(r.verdict, 'wrong'); assert.match(r.why, /Samaritans/);
});
test('a link that dials something else', () => {
  const r = html('<p>Crisis line: The Trevor Project <a href="tel:18664887368">1-866-488-7386</a></p>');
  assert.ok(r.some(x => x.verdict === 'wrong') && r.some(x => x.verdict === 'right'), JSON.stringify(r, null, 1));
});
test('the two made-up schools give exactly their planted mistakes', () => {
  const t = f => html(readFileSync(new URL(f, import.meta.url), 'utf8')).filter(r => r.verdict !== 'right' && r.verdict !== 'unknown').map(r => `${r.verdict} ${r.id}`).sort();
  assert.deepEqual(t('../demo/help.html'), ['closed neda', 'wrong trevor', 'wrong veterans']);
  assert.deepEqual(t('../school/help.html'), ['wrong 988', 'wrong childhelp']);
});
test('private addresses are refused', async () => {
  const { cleanUrl, isPublic } = await import('../src/fetch.js');
  for (const u of ['http://127.0.0.1', 'localhost', 'https://sprite.internal/v1/gateway/list', 'http://169.254.169.254', 'http://[::1]/', 'http://[fdf0::1]/', 'http://2130706433/', 'https://a.com:22/', 'file:///etc/passwd']) assert.throws(() => cleanUrl(u), undefined, u);
  for (const ip of ['10.1.2.3', '172.16.0.1', '::ffff:127.0.0.1', 'fe80::1', 'fdaa::3', '100.64.0.1']) assert.equal(isPublic(ip), false, ip);
  assert.equal(isPublic('8.8.8.8'), true);
});

/* ---------- company numbers ---------- */
import { examine, checkNumber, findCompany } from '../src/examine.js';
import { mask } from '../src/check.js';
const page = f => { const d = htmlToLines(readFileSync(new URL(f, import.meta.url), 'utf8')); return examine(d.lines, { title: d.title }); };
test('a planted file: fancy digits, ® signs, one number posing as three companies', () => {
  const r = one(page('../demo/planted.html'));
  assert.equal(r.verdict, 'poses'); assert.equal(r.poses.length, 3); assert.equal(r.id, 'skylark');
  assert.ok(!/555-0142/.test(JSON.stringify([r.shown, r.line])), 'the live number must be hidden: ' + r.line);
});
test('the company’s real number passes', () => {
  const r = examine(textToLines('Delta Air Lines reservations: 1-800-221-1212\nWells Fargo: 1-800-869-3557'));
  assert.deepEqual(r.map(x => x.verdict), ['right', 'right'], JSON.stringify(r, null, 1));
});
test('a number the company doesn’t print', () => { const r = one(examine(textToLines('Call Delta Airlines customer service now: 1-844-555-0111'))); assert.equal(r.verdict, 'notown'); assert.match(r.fix, /1-800-221-1212/); });
test('one digit from the real one', () => { const r = one(examine(textToLines('Southwest Airlines: 1-800-435-9793'))); assert.equal(r.verdict, 'wrong'); });
test('another company’s number', () => { const r = one(examine(textToLines('British Airways 1-800-221-1212'))); assert.equal(r.verdict, 'wrong'); assert.match(r.why, /Delta/); });
test('a company that prints no number', () => { const r = one(examine(textToLines('Expedia customer service 1-844-555-0111'))); assert.equal(r.verdict, 'notown0'); assert.match(r.why, /warns/); });
test('an unknown local number stays unknown', () => assert.equal(one(examine(textToLines('Joe’s Pizza (212) 555-0100'))).verdict, 'unknown'));
test('helplines still win on a mixed page', () => {
  const r = examine(textToLines('Veterans Crisis Line 1-800-273-8225\nChase: 1-800-935-9935'));
  assert.deepEqual(r.map(x => x.verdict).sort(), ['right', 'wrong'], JSON.stringify(r, null, 1));
});
test('one typed number', async () => {
  const q = (number, company) => checkNumber({ number, company }).then(r => r.results[0]);
  assert.equal((await q('1 800 221 1212', 'Delta Airlines')).verdict, 'right');
  assert.equal((await q('803-555-0142', 'Skylark Airways')).verdict, 'poses');
  assert.equal((await q('803-555-0142', '')).verdict, 'poses');
  assert.equal((await q('844-555-0111', 'bank of america')).verdict, 'notown');
  assert.equal((await q('212-555-0100', '')).verdict, 'unknown');
  await assert.rejects(q('12', 'Delta'), /whole phone number/);
});
test('finding a company by the name people type', () => {
  const c = index.companies.length ? index.companies : JSON.parse(readFileSync(new URL('../data/companies.json', import.meta.url))).companies;
  assert.equal(findCompany('Delta', c)?.id, 'delta'); assert.equal(findCompany('southwest', c)?.id, 'southwest'); assert.equal(findCompany('Wells fargo bank', c)?.id, 'wells'); assert.equal(findCompany('xyz', c), null);
});
test('live scam numbers are masked', () => assert.equal(mask('1-803-555-0142'), '1-803-•••-••42'));

test('the GitHub connector can only open issues in our own repository', async () => {
  const { allowed, REPO } = await import('../src/github.js');
  assert.ok(allowed(`/repos/${REPO}/issues`)); assert.ok(allowed(`/repos/${REPO}/issues/7`));
  for (const p of ['/repos/unborn7g/other/issues', `/repos/${REPO}/contents/a`, `/repos/${REPO}/issues/7/../../../other/issues`, '/user/repos', `/repos/${REPO}x/issues`]) assert.ok(!allowed(p), p);
});
