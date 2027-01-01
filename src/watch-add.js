// node src/watch-add.js <page link> [owner/repo]   Adds a page to the night shift. With a repo, problems become a GitHub issue there.
import * as store from './store.js';
import { cleanUrl } from './fetch.js';
const [, , link, repo] = process.argv;
const url = cleanUrl(link).href;
const have = store.list('watch').map(f => store.load('watch/' + f)).find(w => w?.url === url);
if (have) { console.log(`Already watched: /w/${have.id}`); process.exit(); }
if (repo && !/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('The repo should look like owner/name.');
const w = { id: store.newId() + store.newId().slice(0, 4), url, repo, since: new Date().toISOString(), last: { at: new Date().toISOString(), results: [], tally: {} }, log: [] };
store.save(`watch/${w.id}.json`, w);
console.log(`Watching ${url} at /w/${w.id}`);
