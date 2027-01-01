import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, cleanUrl, FriendlyError } from './src/fetch.js';
import { read } from './src/read.js';
import { tally } from './src/check.js';
import { examine, checkNumber } from './src/examine.js';
import { textToLines } from './src/html.js';
import { canSearch, findSearch } from './src/search.js';
import { checkBook, checkWatched } from './src/nightly.js';
import { connected, findGateway } from './src/github.js';
import { checkBox, boxCounts } from './src/box.js';
import { gateway } from './src/gateway.js';
import { canHear } from './src/voice.js';
import * as store from './src/store.js';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const PORT = process.env.PORT || 8080;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.pdf': 'application/pdf', '.txt': 'text/plain; charset=utf-8', '.mp4': 'video/mp4', '.webp': 'image/webp', '.mp3': 'audio/mpeg' };
const CSP = "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";

// --- limits, so one visitor can't use up the machine for everyone ---
const hits = new Map();
function limited(ip, max = 20, windowMs = 10 * 60e3) {
  const now = Date.now(), h = (hits.get(ip) || []).filter(t => now - t < windowMs);
  h.push(now); hits.set(ip, h);
  if (hits.size > 5000) hits.clear();
  return h.length > max;
}
let busy = 0; const waiting = [];
async function turn(fn) {
  if (busy >= 3) { if (waiting.length > 20) throw new FriendlyError('A lot of people are checking pages right now. Try again in a minute.'); await new Promise(r => waiting.push(r)); }
  busy++;
  try { return await fn(); } finally { busy--; waiting.shift()?.(); }
}

const send = (res, code, body, type = 'application/json; charset=utf-8', extra = {}) => {
  const b = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  res.writeHead(code, { 'content-type': type, 'content-length': b.length, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'content-security-policy': CSP, 'cache-control': 'no-cache', ...extra });
  res.end(b);
};
const body = (req, max) => new Promise((resolve, reject) => {
  const c = []; let n = 0;
  req.on('data', d => { n += d.length; if (n > max) { reject(new FriendlyError('That file is bigger than 8 MB.')); req.destroy(); } else c.push(d); });
  req.on('end', () => resolve(Buffer.concat(c))); req.on('error', reject);
});
const json = async req => { try { return JSON.parse((await body(req, 200000)).toString()); } catch (e) { if (e instanceof FriendlyError) throw e; throw new FriendlyError('That didn’t arrive in one piece. Try again.'); } };

function report(from, results, extra = {}) {
  const r = { id: store.newId(), at: new Date().toISOString(), ...from, ...extra, title: (from.title || from.name || '').slice(0, 160), results, tally: tally(results) };
  store.save(`reports/${Date.now()}-${r.id}.json`, r);
  store.keepReports(3000);
  return r;
}
const MADEUP = { '/demo': 'demo/help.html', '/planted': 'demo/planted.html', '/madeup/skylark': 'demo/skylark.html', '/madeup/harbour': 'demo/harbour.html', '/madeup/tripnest': 'demo/tripnest.html' };

async function page(url, host) {
  // Our own made-up pages live on this machine, so read them straight from disk.
  const u = URL.parse(/^https?:/i.test(url) ? url : 'https://' + url);
  if (u && u.host === host && MADEUP[u.pathname]) return { url: u.href, type: 'text/html', body: await readFile(join(HERE, MADEUP[u.pathname])), madeup: true };
  return open(url);
}

const night = { running: null, log: [], listeners: new Set() };
function nightShift() {
  if (night.running) return;
  night.log = [];
  const log = line => { night.log.push(line); for (const l of night.listeners) l(line); };
  night.running = checkBook(log).then(async n => { await checkWatched(log); await checkBox(log).catch(e => log('box     ' + e.message)); log(`done ${n.ok} ${n.total}`); }).catch(e => log('done 0 0 ' + e.message)).finally(() => { night.running = null; });
}

const routes = {
  'POST /api/number': async (req, res) => {
    const q = await json(req);
    const { results, ...extra } = await turn(() => checkNumber(q));
    send(res, 200, report({ kind: 'Number', title: results[0].shown }, results, extra));
  },
  'POST /api/check': async (req, res) => {
    const { url } = await json(req);
    send(res, 200, await turn(async () => {
      const p = await page(String(url || '').trim() || 'x', req.headers.host), doc = await read(p.body, p.type);
      return report({ url: p.url, kind: doc.kind, title: doc.title }, examine(doc.lines, { title: doc.title, url: p.url, keep: !p.madeup }));
    }));
  },
  'POST /api/text': async (req, res) => {
    const { text } = await json(req);
    send(res, 200, report({ kind: 'Text', title: 'The text you pasted' }, examine(textToLines(String(text || '')))));
  },
  'POST /api/file': async (req, res) => {
    const name = decodeURIComponent(req.headers['x-name'] || 'file').replace(/[^\w .()-]/g, '').slice(0, 80);
    const b = await body(req, 8 * 1024 * 1024);
    send(res, 200, await turn(async () => { const doc = await read(b, req.headers['content-type'] || ''); return report({ name, kind: doc.kind, title: doc.title }, examine(doc.lines, { title: doc.title || name })); }));
  },
  'POST /api/watch': async (req, res) => {
    const { url } = await json(req);
    const u = cleanUrl(url);
    if (store.list('watch').length >= 300) throw new FriendlyError('The night shift is full for now.');
    const p = await turn(() => page(u.href, req.headers.host)), doc = await read(p.body, p.type);
    const at = new Date().toISOString(), results = examine(doc.lines, { title: doc.title, url: u.href, keep: !p.madeup });
    const w = { id: store.newId() + store.newId().slice(0, 4), url: u.href, title: doc.title?.slice(0, 160), since: at, last: { at, results, tally: tally(results) } };
    w.log = [{ at, tally: w.last.tally, news: 0, fixed: 0 }];
    store.save(`watch/${w.id}.json`, w);
    send(res, 200, w);
  },
  'GET /api/book': async (req, res) => send(res, 200, store.book()),
  'GET /api/status': async (req, res) => send(res, 200, { night: store.book().night, watching: store.list('watch').length, reports: store.list('reports').length, github: connected(), box: !!(await gateway('box')) && (boxCounts() || { files: 0 }), voice: await canHear(), search: canSearch(), live: true }),
  'GET /api/night': async (req, res) => {
    const last = store.load('night.json', {}).at;
    const fresh = last && Date.now() - Date.parse(last) < 10 * 60e3;
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
    const say = l => res.write(`data: ${JSON.stringify(l)}\n\n`);
    if (!night.running && !fresh) nightShift();
    else if (!night.running && !night.log.length) { const n = store.load('night.json', {}); const b = store.book(); night.log = [...b.helplines, ...b.companies.filter(c => c.numbers.length && !c.madeup)].map(h => `${h.proof?.ok ? 'seen   ' : 'NOT SEEN'} ${h.name}`).concat(`done ${n.ok} ${n.total}`); }
    night.log.forEach(say);
    if (!night.running) return res.end();
    const l = x => { say(x); if (x.startsWith('done')) { night.listeners.delete(l); res.end(); } };
    night.listeners.add(l); req.on('close', () => night.listeners.delete(l));
  },
};

const server = http.createServer(async (req, res) => {
  const ip = (req.headers['fly-client-ip'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  try {
    const route = routes[`${req.method} ${path}`];
    if (route) {
      if (req.method === 'POST' && limited(ip)) throw new FriendlyError('That’s a lot of checks. Give it ten minutes.');
      return await route(req, res, ip);
    }
    let m;
    if ((m = /^\/api\/(report|watch)\/([A-Za-z0-9]+)$/.exec(path)) && store.okId(m[2])) {
      const file = m[1] === 'watch' ? `watch/${m[2]}.json` : 'reports/' + store.list('reports').find(f => f.endsWith(`-${m[2]}.json`));
      if (req.method === 'DELETE' && m[1] === 'watch') { store.remove(file); return send(res, 200, { ok: true }); }
      const r = store.load(file, null);
      return r ? send(res, 200, r) : send(res, 404, { error: 'We can’t find that one.' });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Not allowed.' });
    const lib = /^\/lib\/(phone|check|html)\.js$/.exec(path);
    let file = lib ? join(HERE, 'src', lib[1] + '.js') : MADEUP[path] ? join(HERE, MADEUP[path]) : path.startsWith('/r/') || path.startsWith('/w/') || path === '/' ? join(HERE, 'public/index.html') : join(HERE, 'public', normalize(path));
    if (!file.startsWith(HERE)) return send(res, 404, 'Not found', 'text/plain');
    const s = await stat(file).catch(() => null);
    if (!s?.isFile()) return send(res, 404, 'Not found', 'text/plain');
    send(res, 200, await readFile(file), TYPES[extname(file)] || 'application/octet-stream', ['.woff2', '.webp'].includes(extname(file)) ? { 'cache-control': 'public, max-age=31536000' } : {});
  } catch (e) {
    if (res.headersSent) return res.end();
    if (!(e instanceof FriendlyError)) console.error(new Date().toISOString(), path, e);
    send(res, e instanceof FriendlyError ? 400 : 500, { error: e instanceof FriendlyError ? e.message : 'Something broke on our side. Try again.' });
  }
});
server.requestTimeout = 60000;
findGateway(); findSearch();
server.listen(PORT, () => console.log(`Who Picks Up is listening on ${PORT}`));
