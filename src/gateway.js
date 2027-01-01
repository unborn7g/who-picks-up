// The Sprite's own doorway to other apps. It adds each sign-in on the way out, so no key or token is ever in this code or on this disk.
const found = {};
const LISTS = [process.env.GATEWAY_LIST, 'http://sprite.internal/v1/gateway/list', 'https://api.sprites.dev/v1/gateway/list'].filter(Boolean);

/** Which connection has this Sprite been given for an app? '' when there is none, and that part of the product simply stays off. */
export async function gateway(app) {
  const set = process.env[app.toUpperCase() + '_GATEWAY'];
  if (set !== undefined) return set.replace(/\/$/, '');
  if (found[app]) return found[app];
  for (const list of LISTS) {
    try {
      let text = await (await fetch(list, { signal: AbortSignal.timeout(5000) })).text();
      // The list also names apps this Sprite can see but may not use. Only look at the ones it may.
      try { const j = JSON.parse(text); if (j.connections) text = JSON.stringify(j.connections); } catch { /* plain text */ }
      const m = new RegExp(`https?://[^"\\s\\\\]+/gateway/${app}/[A-Za-z0-9_-]+`).exec(text);
      if (m) return (found[app] = m[0]);
    } catch { /* not on a Sprite, or nothing connected yet */ }
  }
  return '';
}
