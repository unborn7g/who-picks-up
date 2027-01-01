// Turns whatever arrives (web page, PDF, photo, plain text) into lines of text.
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { htmlToLines, textToLines, decode } from './html.js';
import { FriendlyError } from './fetch.js';
import { isSound, listen } from './voice.js';

function run(cmd, args, ms = 40000) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'ignore'], env: { PATH: process.env.PATH, OMP_THREAD_LIMIT: '2' } });
    const out = []; let size = 0;
    const t = setTimeout(() => p.kill('SIGKILL'), ms);
    p.stdout.on('data', c => { size += c.length; if (size > 4e6) p.kill('SIGKILL'); else out.push(c); });
    p.on('error', e => { clearTimeout(t); reject(e); });
    p.on('close', code => { clearTimeout(t); code === 0 ? resolve(Buffer.concat(out).toString('utf8')) : reject(new Error(`${cmd} ${code}`)); });
  });
}
async function withFile(buf, name, fn) {
  const dir = await mkdtemp(join(tmpdir(), 'wpu-'));
  try { const f = join(dir, name); await writeFile(f, buf); return await fn(f, dir); } finally { await rm(dir, { recursive: true, force: true }); }
}
const sniff = b => isSound(b) ? 'sound' : b.subarray(0, 1024).includes('%PDF-') ? 'pdf'
  : b[0] === 0x89 && b[1] === 0x50 ? 'png' : b[0] === 0xff && b[1] === 0xd8 ? 'jpg'
  : b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' ? 'webp'
  : b.subarray(4, 8).toString() === 'ftyp' ? 'heic' : 'text';

async function ocr(file) {
  // Two passes: cards and posters scatter their text, leaflets run in columns.
  const a = await run('tesseract', [file, '-', '--psm', '11', '-l', 'eng']);
  const b = await run('tesseract', [file, '-', '--psm', '4', '-l', 'eng']).catch(() => '');
  const score = s => (s.match(/\d[\d\s().-]{6,}\d/g) || []).length * 50 + s.replace(/[^a-z]/gi, '').length / 20;
  return score(b) >= score(a) ? b : a;
}

export async function read(buf, type = '') {
  const kind = sniff(buf);
  if (kind === 'heic') throw new FriendlyError('That photo is in Apple’s HEIC format. Send it as a JPG, or take a screenshot of it.');
  if (kind === 'sound') return { kind: 'Voicemail', title: '', lines: textToLines(await listen(buf)) };
  if (kind === 'pdf') return withFile(buf, 'in.pdf', async (f, dir) => {
    const text = await run('pdftotext', ['-layout', '-l', '60', f, '-']).catch(() => { throw new FriendlyError('We couldn’t read that PDF.'); });
    if (text.replace(/\s/g, '').length > 40) return { kind: 'PDF', title: '', lines: pdfLines(text) };
    await run('pdftoppm', ['-r', '200', '-l', '6', '-png', f, join(dir, 'p')]).catch(() => {});
    let all = '';
    for (let i = 1; i <= 6; i++) for (const n of [`p-${i}.png`, `p-0${i}.png`]) all += await ocr(join(dir, n)).catch(() => '') + '\n';
    return { kind: 'Scanned PDF', title: '', lines: textToLines(all) };
  });
  if (kind !== 'text') return withFile(buf, 'in.' + kind, async f => ({ kind: 'Photo', title: '', lines: textToLines(await ocr(f).catch(() => { throw new FriendlyError('We couldn’t read that picture.'); })) }));
  if (buf.includes(0)) throw new FriendlyError('We can read web pages, PDFs, photos, voicemails and plain text.');
  const s = buf.toString('utf8');
  if (/html|xml/i.test(type) || /<(html|body|div|p|table|ul)\b/i.test(s.slice(0, 5000))) return { kind: 'Web page', ...htmlToLines(s) };
  return { kind: 'Text', title: '', lines: textToLines(decode(s)) };
}

// Keep columns of a PDF apart: a wide gap means a new piece of text.
function pdfLines(text) {
  const rows = text.split(/\r?\n|\f/);
  const wide = rows.filter(r => /\S {6,}\S/.test(r)).length > rows.filter(r => r.trim()).length * 0.35;
  return textToLines(wide ? rows.join('\n').replace(/ {6,}/g, '   ') : text);
}
