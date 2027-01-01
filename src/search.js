// Optional: looks for other pages that carry a number, through the Sprite's Tavily connector.
// The Sprite's gateway adds the key, so it never touches this code. Everything else works without it.
let gateway = process.env.TAVILY_GATEWAY || '', looked = false;
export async function findSearch() {
  if (gateway || looked) return gateway;
  for (const list of ['https://api.sprites.dev/v1/gateway/list', 'http://sprite.internal/v1/gateway/list']) {
    try {
      const m = /https?:\/\/[^"\s\\]+\/gateway\/tavily\/[A-Za-z0-9_-]+/.exec(await (await fetch(list, { signal: AbortSignal.timeout(5000) })).text());
      if (m) return (gateway = m[0]);
    } catch { /* not on a Sprite, or no connector yet */ }
  }
  looked = true; setTimeout(() => { looked = false; }, 10 * 60e3).unref();
  return '';
}
export const canSearch = () => !!gateway;
export async function searchPages(query, max = 8) {
  if (!(await findSearch())) return [];
  const r = await fetch(gateway + '/search', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query, max_results: max, search_depth: 'basic' }), signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`Search answered ${r.status}`);
  return ((await r.json()).results || []).map(x => ({ url: x.url, title: String(x.title || '').slice(0, 160), text: String(x.content || '') }));
}
