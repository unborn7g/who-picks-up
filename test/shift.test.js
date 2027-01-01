import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
process.env.WPU_DATA = mkdtempSync(join(tmpdir(), 'wpu-'));
const store = await import('../src/store.js'), { checkWatched } = await import('../src/nightly.js');

test('a private page on the night shift never shows its address in the log', async () => {
  store.save('watch/abcdefghij12.json', { url: 'https://secret-school.example.invalid/help', log: [] });
  const said = []; await checkWatched(l => said.push(l));
  assert.equal(said.length, 1);
  assert.match(said[0], /A page someone asked it to watch/);
  assert.doesNotMatch(said[0], /secret-school/);
});
