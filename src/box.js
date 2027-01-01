// The print folder. A school drops its ID card or poster in one Box folder; before it goes to the printer, the agent reads every
// number on it and leaves a note beside it. When the file is corrected, the same note is rewritten. Nothing is moved, deleted or shared.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { gateway } from './gateway.js';
import { read } from './read.js';
import { tally } from './check.js';
import { examine } from './examine.js';
import * as store from './store.js';

export const FOLDER = process.env.BOX_FOLDER || 'Who Picks Up';
const NOTE = ' - number check.txt', MAX = 20 * 1024 * 1024, EACH = 20;
const READS = /\.(pdf|png|jpe?g|webp|txt|html?|mp3|m4a|wav|ogg)$/i;
const BAD = ['wrong', 'closed', 'poses', 'notown'];
let base = '', folder = null;

async function call(path, init = {}) {
  const r = await fetch(base + path, { ...init, signal: AbortSignal.timeout(40000) });
  if (!r.ok) { const e = new Error(`Box answered ${r.status}`); e.status = r.status; e.body = await r.json().catch(() => null); throw e; }
  return r;
}
async function items(id) {
  const all = [];
  for (let offset = 0; offset < 5000; offset += 500) {
    const j = await (await call(`/2.0/folders/${id}/items?fields=id,name,type,sha1,size&limit=500&offset=${offset}`)).json();
    all.push(...j.entries);
    if (all.length >= j.total_count || !j.entries.length) break;
  }
  return all;
}
/** The one folder this agent works in. It is found by name, or made once; nothing outside it is opened. */
async function findFolder() {
  if (folder) return folder;
  const hit = (await items('0')).find(i => i.type === 'folder' && i.name === FOLDER);
  if (hit) return (folder = hit.id);
  const made = await call('/2.0/folders', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: FOLDER, parent: { id: '0' } }) });
  return (folder = (await made.json()).id);
}
async function leave(name, text, existing) {
  const form = new FormData();   // Box wants the details before the file.
  form.append('attributes', JSON.stringify(existing ? { name } : { name, parent: { id: folder } }));
  form.append('file', new Blob([text], { type: 'text/plain' }), name);
  const send = id => call(id ? `/upload/files/${id}/content` : '/upload/files/content', { method: 'POST', body: form });
  const r = await send(existing).catch(e => e.status === 409 && e.body?.context_info?.conflicts?.id ? send(e.body.context_info.conflicts.id) : Promise.reject(e));
  return (await r.json()).entries[0].id;
}

const LABEL = { wrong: 'WRONG', closed: 'CLOSED LINE', poses: 'DON’T TRUST THIS', notown: 'NOT ON ITS OWN PAGE', right: 'Right', unknown: 'Not in our book' };
export function note(name, results, when = new Date()) {
  const bad = results.filter(r => BAD.includes(r.verdict)), rest = results.filter(r => !BAD.includes(r.verdict));
  const head = !results.length ? 'We found no phone numbers on this.' : bad.length ? `DON’T PRINT THIS YET. ${bad.length} number${bad.length > 1 ? 's need' : ' needs'} fixing.`
    : rest.some(r => r.verdict === 'unknown') ? 'Nothing wrong found, but call the numbers we don’t know yourself before you print.' : 'READY TO PRINT. Every number matches its official page.';
  const row = r => [`${LABEL[r.verdict] || 'Look at this'}: ${r.shown}${r.name ? ` (${r.name})` : ''}`, `  ${r.why}`, r.fix && BAD.includes(r.verdict) && `  Use instead: ${r.fix}`, r.source && `  Official page: ${r.source}`].filter(Boolean).join('\n');
  return `${head}\n\nFile: ${name}\nChecked: ${when.toISOString().slice(0, 16).replace('T', ' ')} UTC by Who Picks Up\n\n${[...bad, ...rest].map(row).join('\n\n')}\n\nChange the file in this folder and this note is rewritten on the next check.\n`;
}

/** One pass over the folder. Returns what happened, or null when Box isn't connected. */
export async function checkBox(log = () => {}) {
  base = await gateway('box');
  if (!base) return null;
  const id = await findFolder(), all = await items(id), seen = store.load('box.json', { files: {} });
  const files = all.filter(i => i.type === 'file' && !i.name.endsWith(NOTE));
  const todo = files.filter(f => READS.test(f.name) && f.size <= MAX && seen.files[f.id]?.sha1 !== f.sha1).slice(0, EACH);
  for (const f of todo) {
    const was = seen.files[f.id];
    try {
      const r = await call(`/2.0/files/${f.id}/content`);
      const doc = await read(Buffer.from(await r.arrayBuffer()), r.headers.get('content-type') || '');
      const results = examine(doc.lines, { title: doc.title || f.name });
      const old = all.find(i => i.name === f.name + NOTE)?.id;
      await leave(f.name + NOTE, note(f.name, results), old);
      const t = tally(results), bad = results.filter(x => BAD.includes(x.verdict)).length;
      seen.files[f.id] = { sha1: f.sha1, at: new Date().toISOString(), bad, numbers: results.length, tally: t, fixed: !!was?.bad && !bad };
      log(`box     ${doc.kind} – ${bad ? `${bad} number${bad > 1 ? 's' : ''} to fix before printing` : seen.files[f.id].fixed ? 'corrected, ready to print' : 'nothing wrong found'}`);
    } catch (e) {
      // Try again next time, but give up on a file that can't be read, so one bad scan doesn't block the rest.
      const tries = (was?.tries || 0) + 1;
      seen.files[f.id] = { ...was, tries, sha1: tries >= 3 ? f.sha1 : was?.sha1, error: e.message };
      log(`box     couldn’t read one file – ${e.message}`);
    }
    store.save('box.json', seen);
  }
  for (const k of Object.keys(seen.files)) if (!files.some(f => f.id === k)) delete seen.files[k];
  Object.assign(seen, { at: new Date().toISOString(), read: todo.length });
  store.save('box.json', seen);
  return seen;
}

/** For the public page: counts only. File names and contents stay in Box. */
export function boxCounts() {
  const s = store.load('box.json', null);
  if (!s) return null;
  const f = Object.values(s.files).filter(x => x.at);
  return { at: s.at, files: f.length, stopped: f.filter(x => x.bad).length, corrected: f.filter(x => x.fixed).length };
}

/** Put one file in the print folder, or a new version of it. Used to try the folder without opening Box. */
export async function put(path, as) {
  base = await gateway('box');
  if (!base) return null;
  const name = as || basename(path), all = await items(await findFolder());
  return leave(name, readFileSync(path), all.find(i => i.type === 'file' && i.name === name)?.id);
}

if (process.argv[1]?.endsWith('box.js') && process.argv[2] === 'put') console.log(await put(process.argv[3], process.argv[4]) ? 'In the folder.' : 'Box isn’t connected to this Sprite.');
else if (process.argv[1]?.endsWith('box.js')) { const r = await checkBox(console.log); console.log(r ? `Box: ${r.read} new or changed files read in "${FOLDER}".` : 'Box isn’t connected to this Sprite.'); }
