// Box and Deepgram, against a small stand-in that answers the way their own docs say they do. No account or network is used.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.WPU_DATA = mkdtempSync(join(tmpdir(), 'wpu-t-'));
const calls = [];
const box = { folders: {}, files: {}, n: 100 };
let heard = '', hearStatus = 200, srv, url;
const sha = s => 'sha' + [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
const put = (name, text, id = String(++box.n)) => { box.files[id] = { id, name, type: 'file', text, sha1: sha(text), size: text.length }; return id; };
const noteOf = name => Object.values(box.files).find(f => f.name === name + ' - number check.txt')?.text;

before(async () => {
  srv = http.createServer(async (req, res) => {
    const c = []; for await (const d of req) c.push(d);
    const b = Buffer.concat(c), u = new URL(req.url, 'http://x'), p = u.pathname; calls.push(`${req.method} ${p}`);
    const json = (code, o) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (p === '/list') return json(200, { restricted: [{ provider: 'github', url: `${url}/gateway/github/no` }, { provider: 'box', url: `${url}/gateway/box/no` }], connections: [{ provider: 'box', url: `${url}/gateway/box/c1` }, { provider: 'deepgram', url: `${url}/gateway/deepgram/c2` }] });
    if (p === '/gateway/deepgram/c2/v1/listen') return json(hearStatus, hearStatus === 200 ? { results: { channels: [{ alternatives: [{ transcript: heard, confidence: 0.99 }] }] } } : { err_code: 'Bad Request' });
    const q = p.replace('/gateway/box/c1', '');
    let m;
    if (q === '/2.0/folders/0/items') return json(200, { total_count: 1 + Object.keys(box.folders).length, entries: [{ id: '9', name: 'Private', type: 'folder' }, ...Object.values(box.folders)] });
    if (q === '/2.0/folders' && req.method === 'POST') { const f = { id: '55', name: JSON.parse(b).name, type: 'folder' }; box.folders[55] = f; return json(201, f); }
    if (q === '/2.0/folders/55/items') { const e = Object.values(box.files).map(({ text, ...f }) => f); return json(200, { total_count: e.length, entries: e }); }
    if ((m = /^\/2\.0\/files\/(\d+)\/content$/.exec(q)) && req.method === 'GET') { res.writeHead(200, { 'content-type': 'application/octet-stream' }); return res.end(box.files[m[1]].text); }
    if ((m = /^\/upload\/files(?:\/(\d+))?\/content$/.exec(q)) && req.method === 'POST') {
      const s = b.toString(), a = s.indexOf('name="attributes"'), f = s.indexOf('name="file"');
      if (a < 0 || f < a) return json(400, { code: 'metadata_after_file_contents' });
      const name = JSON.parse(/name="attributes"\r\n\r\n([^\r]+)/.exec(s)[1]).name, text = s.slice(s.indexOf('\r\n\r\n', f) + 4, s.lastIndexOf('\r\n--'));
      const clash = !m[1] && Object.values(box.files).find(x => x.name === name);
      if (clash) return json(409, { code: 'item_name_in_use', context_info: { conflicts: { type: 'file', id: clash.id } } });
      return json(201, { entries: [{ id: put(name, text, m[1]) }] });
    }
    json(403, { code: 'not allowed by the connector' });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${srv.address().port}`;
  process.env.GATEWAY_LIST = url + '/list';
});
after(() => srv.close());

const load = async () => ({ ...(await import('../src/box.js')), ...(await import('../src/voice.js')), ...(await import('../src/read.js')), ...(await import('../src/examine.js')) });
const wav = Buffer.concat([Buffer.from('RIFF\0\0\0\0WAVEfmt '), Buffer.alloc(64)]);

test('a card with wrong numbers gets a note, and the corrected card gets the same note rewritten', async () => {
  const { checkBox, boxCounts } = await load();
  const id = put('id-card.txt', 'Riverbend High School (made up)\nSuicide & Crisis Lifeline: call or text 989\nCrisis Text Line: text HOME to 741714');
  let r = await checkBox();
  assert.equal(r.read, 1);
  assert.match(noteOf('id-card.txt'), /^DON’T PRINT THIS YET\. 2 numbers need fixing\./);
  assert.match(noteOf('id-card.txt'), /988/); assert.match(noteOf('id-card.txt'), /741741/);
  assert.deepEqual({ ...boxCounts(), at: 0 }, { at: 0, files: 1, stopped: 1, corrected: 0 });
  assert.equal((await checkBox()).read, 0, 'an unchanged file is not read twice, and our own note is never read');
  put('id-card.txt', 'Riverbend High School (made up)\nSuicide & Crisis Lifeline: call or text 988\nCrisis Text Line: text HOME to 741741', id);
  assert.equal((await checkBox()).read, 1);
  assert.match(noteOf('id-card.txt'), /^READY TO PRINT/);
  assert.equal(Object.values(box.files).filter(f => f.name.endsWith('number check.txt')).length, 1);
  assert.deepEqual({ ...boxCounts(), at: 0 }, { at: 0, files: 1, stopped: 0, corrected: 1 });
  // putting a file in from the command line: a new version, not a second copy
  const { put: send } = await load();
  await send('public/samples/voicemail.mp3', 'greeting.txt'); await send('public/samples/voicemail.mp3', 'greeting.txt');
  assert.equal(Object.values(box.files).filter(f => f.name === 'greeting.txt').length, 1);
  for (const k of Object.keys(box.files)) if (box.files[k].name === 'greeting.txt') delete box.files[k];
});
test('it opens nothing outside its own folder, and never deletes, moves or shares', () => {
  const b = calls.filter(c => c.includes('/gateway/box/'));
  assert.ok(!b.some(c => /folders\/9|DELETE|PUT|shared|PATCH/.test(c)), b.join('\n'));
});
test('a voicemail with a fake Delta number is caught, and the real one passes', async () => {
  const { read, examine } = await load();
  heard = 'Hello, this is Delta Air Lines calling about your canceled flight. To get your refund, call us back at 1-800-221-1213.';
  let d = await read(wav); assert.equal(d.kind, 'Voicemail');
  let r = examine(d.lines); assert.equal(r.length, 1); assert.equal(r[0].verdict, 'wrong', JSON.stringify(r)); assert.match(r[0].fix, /221-1212/);
  heard = 'Hello, this is Delta Air Lines. Call us back at one eight hundred, two two one, one two one two. Thank you.';
  d = await read(wav); r = examine(d.lines); assert.equal(r.length, 1, d.lines[0].text); assert.equal(r[0].verdict, 'right', JSON.stringify(r));
});
test('a voicemail dropped in the print folder is heard too', async () => {
  const { checkBox } = await load();
  heard = 'This is Delta Air Lines. Call us back at 1-800-221-1213.';
  put('message.wav', wav.toString('latin1'));
  await checkBox();
  assert.match(noteOf('message.wav'), /DON’T PRINT|needs fixing/);
});
test('spoken digits become a phone number, and ordinary words stay as they were', async () => {
  const { spoken } = await load();
  for (const s of ['one eight hundred two two one one two one two', '1 800 221 1212', 'one eight hundred double two one twelve twelve', 'one, eight hundred, two two one, twelve, twelve', 'one eight zero zero two two one one two one two'])
    assert.match(spoken(`call ${s}. Bye`), /^call 1-800-221-1212\. Bye$/, s + ' -> ' + spoken(`call ${s}. Bye`));
  for (const s of ['Press one to speak to an agent.', 'You have two days, or one hundred dollars is charged.', 'Flight 221 leaves at 12 on gate 4.', 'Call 1-800-221-1212.'])
    assert.equal(spoken(s), s);
});
test('a recording nobody can hear gets a plain answer', async () => {
  const { read } = await load();
  heard = ''; await assert.rejects(read(wav), /couldn’t hear any words/);
  hearStatus = 400; await assert.rejects(read(wav), /couldn’t play/); hearStatus = 200;
});
test('with nothing connected, both parts switch off and the rest carries on', async () => {
  const { checkBox, read } = await load();
  process.env.BOX_GATEWAY = ''; process.env.DEEPGRAM_GATEWAY = '';
  assert.equal(await checkBox(), null);
  await assert.rejects(read(wav), /Type the number you heard/);
  assert.equal((await read(Buffer.from('Call 988'))).kind, 'Text');
  delete process.env.BOX_GATEWAY; delete process.env.DEEPGRAM_GATEWAY;
});
