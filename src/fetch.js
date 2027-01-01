// Opens pages that strangers ask for. It never reaches this machine's own network,
// follows redirects one at a time, and stops at a size and time limit.
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import zlib from 'node:zlib';

const MAX = 8 * 1024 * 1024, TIMEOUT = 20000;
const UA = 'Mozilla/5.0 (compatible; WhoPicksUp/1.0; checks helpline numbers on public pages)';
export class FriendlyError extends Error {}

const blocked = new net.BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]]) blocked.addSubnet(a, n, 'ipv4');
export function isPublic(ip) {
  if (net.isIPv4(ip)) return !blocked.check(ip, 'ipv4');
  if (!net.isIPv6(ip)) return false;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return isPublic(mapped[1]);
  return /^[23]/i.test(ip) && !/^(2001:db8|2001:0?:|2002:)/i.test(ip);   // global unicast only
}
const lookup = (host, opts, cb) => dns.lookup(host, { all: true }, (err, list) => {
  if (err) return cb(err);
  if (!list.length || !list.every(a => isPublic(a.address))) return cb(Object.assign(new Error('blocked'), { code: 'EBLOCKED' }));
  if (opts.all) return cb(null, list);
  cb(null, list[0].address, list[0].family);
});

export function cleanUrl(input) {
  let s = String(input || '').trim();
  if (!s) throw new FriendlyError('Paste a link first.');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'https://' + s;
  let u;
  try { u = new URL(s); } catch { throw new FriendlyError('That doesn’t look like a web address.'); }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) throw new FriendlyError('Only ordinary web pages work here.');
  if (u.port && !['80', '443', ''].includes(u.port)) throw new FriendlyError('Only ordinary web pages work here.');
  const h = u.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(h) ? !isPublic(h) : !h.includes('.') || /\.(internal|local|localhost|lan|home|arpa)$/i.test(h)) throw new FriendlyError('That address isn’t on the public web.');
  u.hash = '';
  return u;
}

function once(u) {
  return new Promise((resolve, reject) => {
    const mod = u.protocol === 'https:' ? https : http;
    const req = mod.get(u, { lookup, headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,application/pdf,image/*;q=0.8,*/*;q=0.5', 'accept-language': 'en', 'accept-encoding': 'gzip, br, deflate' } }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) { res.resume(); clearTimeout(timer); return resolve({ redirect: res.headers.location }); }
      const enc = res.headers['content-encoding'];
      const body = enc === 'gzip' ? res.pipe(zlib.createGunzip()) : enc === 'br' ? res.pipe(zlib.createBrotliDecompress()) : enc === 'deflate' ? res.pipe(zlib.createInflate()) : res;
      const chunks = []; let size = 0;
      body.on('data', c => { size += c.length; if (size > MAX) { req.destroy(); reject(new FriendlyError('That file is bigger than 8 MB.')); } else chunks.push(c); });
      body.on('end', () => { clearTimeout(timer); resolve({ status: res.statusCode, type: res.headers['content-type'] || '', body: Buffer.concat(chunks) }); });
      body.on('error', reject);
      res.on('error', reject);
    });
    const timer = setTimeout(() => { req.destroy(); reject(new FriendlyError('That page took too long to answer.')); }, TIMEOUT);
    req.on('error', e => { clearTimeout(timer); reject(e); });
  });
}

export async function open(input) {
  let u = cleanUrl(input);
  for (let hop = 0; hop < 6; hop++) {
    let r;
    try { r = await once(u); } catch (e) {
      if (e instanceof FriendlyError) throw e;
      if (e.code === 'EBLOCKED') throw new FriendlyError('That address isn’t on the public web.');
      if (e.code === 'ENOTFOUND' || e.code === 'EAI_AGAIN') throw new FriendlyError('We can’t find that website. Check the spelling.');
      throw new FriendlyError('That website didn’t let us in.');
    }
    if (r.redirect) { u = cleanUrl(new URL(r.redirect, u).href); continue; }
    if (r.status === 404 || r.status === 410) throw new FriendlyError('That page doesn’t exist any more.');
    if (r.status >= 400) throw new FriendlyError('That website turned our checker away. Save the page as a PDF and drop it here instead.');
    return { url: u.href, ...r };
  }
  throw new FriendlyError('That link keeps sending us in circles.');
}
