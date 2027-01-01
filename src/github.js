// Opens one GitHub issue per watched page through the Sprite's GitHub connector.
// The Sprite's gateway adds the sign-in, so no token is ever stored in this code or on this disk.
import { readFileSync } from 'node:fs';
// The only repository this code may ever touch, whatever else the connector can reach. In a fork, change it in package.json.
export const REPO = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).repository;
export const allowed = path => new RegExp(`^/repos/${REPO.replace(/[.]/g, '\\.')}/issues(/\\d+)?$`).test(path);
let gateway = process.env.GITHUB_GATEWAY || '';   // e.g. https://api.sprites.dev/v1/gateway/github/<connection>

/** Ask the Sprite which connections it has been given, so nothing has to be typed in. */
export async function findGateway() {
  if (gateway) return gateway;
  for (const list of ['https://api.sprites.dev/v1/gateway/list', 'http://sprite.internal/v1/gateway/list']) {
    try {
      const text = await (await fetch(list, { signal: AbortSignal.timeout(5000) })).text();
      const m = /https?:\/\/[^"\s\\]+\/gateway\/github\/[A-Za-z0-9_-]+/.exec(text);
      if (m) return (gateway = m[0]);
    } catch { /* not on a Sprite, or no connector yet */ }
  }
  return '';
}
const TITLE = 'Wrong phone numbers on ';

async function call(method, path, body) {
  if (!allowed(path)) throw new Error('This Sprite may only open issues in ' + REPO);
  const r = await fetch(gateway + path, { method, headers: { accept: 'application/vnd.github+json', 'content-type': 'application/json', 'user-agent': 'who-picks-up' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
  return r.json();
}
export const connected = () => !!gateway;
const safe = s => String(s || '').replace(/[`<>@]/g, ' ').replace(/\s+/g, ' ');

export function issueBody(w, bad) {
  const rows = bad.map(r => `### ${safe(r.name)}\n\n- **On the page:** \`${safe(r.shown)}\`\n- **What’s wrong:** ${safe(r.why)}\n- **Official page:** ${r.source}\n\nReplace it with:\n\n\`\`\`\n${r.fix}\n\`\`\``).join('\n\n');
  return `Who Picks Up read ${w.url} and found ${bad.length} phone number${bad.length > 1 ? 's' : ''} that would send people to the wrong place.\n\n${rows}\n\n---\nPlease check each one yourself before you change it. This issue closes by itself once the page is right.`;
}

export async function syncIssue(w, results) {
  if (!(await findGateway())) return w.issue || null;
  const bad = results.filter(r => ['wrong', 'closed', 'poses', 'notown'].includes(r.verdict));
  const open = w.issue?.open ? w.issue : null;
  if (bad.length) {
    const body = issueBody(w, bad), title = TITLE + new URL(w.url).pathname;
    if (open) { await call('PATCH', `/repos/${w.repo}/issues/${open.number}`, { title, body }); return open; }
    const i = await call('POST', `/repos/${w.repo}/issues`, { title, body });
    return { number: i.number, url: i.html_url, open: true };
  }
  if (open) { await call('PATCH', `/repos/${w.repo}/issues/${open.number}`, { state: 'closed', state_reason: 'completed' }); return { ...open, open: false }; }
  return w.issue || null;
}
