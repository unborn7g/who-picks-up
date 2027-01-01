// Voicemails. Deepgram turns the sound into words; after that it is a text like any other and plain rules check the number.
// The recording is sent once, is never written to this disk, and we ask Deepgram not to keep it for training.
import { gateway } from './gateway.js';
import { FriendlyError } from './fetch.js';
import * as store from './store.js';

const DAILY = Number(process.env.VOICE_DAILY || 150);
const ASK = 'model=nova-3&language=en&smart_format=true&numerals=true&mip_opt_out=true';

export const isSound = b => b.subarray(0, 3).toString() === 'ID3' || (b[0] === 0xff && (b[1] & 0xe6) === 0xe2) || (b[0] === 0xff && (b[1] & 0xf6) === 0xf0)
  || (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WAVE') || ['OggS', 'fLaC'].includes(b.subarray(0, 4).toString())
  || b.subarray(0, 5).toString() === '#!AMR' || b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))
  || (b.subarray(4, 8).toString() === 'ftyp' && !/^(hei|hev|mif|msf|avi)/.test(b.subarray(8, 12).toString()));

export const canHear = async () => !!(await gateway('deepgram'));

export async function listen(buf) {
  const base = await gateway('deepgram');
  if (!base) throw new FriendlyError('We can’t listen to recordings right now. Type the number you heard instead.');
  const day = new Date().toISOString().slice(0, 10), used = store.load('voice.json', {});
  const n = used.day === day ? used.n : 0;
  if (n >= DAILY) throw new FriendlyError('We’ve listened to all the voicemails we can today. Type the number you heard instead.');
  store.save('voice.json', { day, n: n + 1 });
  let r;
  try { r = await fetch(`${base}/v1/listen?${ASK}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream', accept: 'application/json' }, body: buf, signal: AbortSignal.timeout(50000) }); }
  catch { throw new FriendlyError('That took too long to hear. Try a shorter recording, or type the number.'); }
  if (!r.ok) { console.error('Deepgram answered', r.status); throw new FriendlyError(r.status === 400 ? 'We couldn’t play that recording. Try an MP3, M4A or WAV.' : 'We can’t listen to recordings right now. Type the number you heard instead.'); }
  const j = await r.json().catch(() => null);
  const said = (j?.results?.channels || []).map(c => c.alternatives?.[0]?.transcript || '').join(' ').trim();
  if (!said) throw new FriendlyError('We couldn’t hear any words in that recording.');
  return spoken(said);
}

// --- "one eight hundred, double two one" -> "1-800-221" ---
const D = { zero: '0', oh: '0', o: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9' };
const TEEN = { ten: '10', eleven: '11', twelve: '12', thirteen: '13', fourteen: '14', fifteen: '15', sixteen: '16', seventeen: '17', eighteen: '18', nineteen: '19' };
const TENS = { twenty: 2, thirty: 3, forty: 4, fifty: 5, sixty: 6, seventy: 7, eighty: 8, ninety: 9 };

/** Rewrites runs of seven or more spoken or spaced-out digits as one phone number, and leaves every other word alone. */
export function spoken(text) {
  const words = text.split(/(\s+)/), out = [];
  let run = [], raw = [];
  const flush = () => {
    let tail = '';
    while (raw.length && /^\s+$/.test(raw.at(-1))) tail = raw.pop() + tail;
    const d = run.join(''), plain = raw.join('');
    const end = /[.,;!?]+$/.exec(plain)?.[0] || '';
    const us = /^1?[2-9]\d{2}[2-9]\d{6}$/.test(d);
    out.push(us && raw.length > 1 ? d.replace(/^(1?)(\d{3})(\d{3})(\d{4})$/, (_, a, b, c, e) => `${a && '1-'}${b}-${c}-${e}`) + end : plain, tail);
    run = []; raw = [];
  };
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (/^\s*$/.test(w)) { (run.length ? raw : out).push(w); continue; }
    const k = w.toLowerCase().replace(/^[("]+|[).,;:!?"-]+$/g, '');
    const next = (words[i + 2] || '').toLowerCase().replace(/[.,;:!?-]+$/, '');
    let d = null, skip = 0;
    if (D[k] !== undefined && (k !== 'o' && k !== 'oh' || run.length)) d = D[k];
    else if (TEEN[k]) d = TEEN[k];
    else if (TENS[k]) { if (D[next] && next !== 'zero' && next !== 'oh' && next !== 'o') { d = `${TENS[k]}${D[next]}`; skip = 2; } else d = `${TENS[k]}0`; }
    else if (/^(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)-[a-z]+$/.test(k) && D[k.split('-')[1]]) d = `${TENS[k.split('-')[0]]}${D[k.split('-')[1]]}`;
    else if (k === 'hundred' && run.length) d = '00';
    else if (k === 'thousand' && run.length) d = '000';
    else if ((k === 'double' || k === 'triple') && D[next] !== undefined) { d = D[next].repeat(k === 'double' ? 2 : 3); skip = 2; }
    else if (/^\+?[\d-]+$/.test(k)) d = k.replace(/\D/g, '');
    if (d === null) { if (run.length) flush(); out.push(w); continue; }
    run.push(d); raw.push(w);
    if (skip) { raw.push(words[i + 1], words[i + 2]); i += skip; }
    if (/[.;!?]$/.test(raw.at(-1)) && run.join('').length >= 10) flush();
  }
  if (run.length) flush();
  return out.join('');
}
