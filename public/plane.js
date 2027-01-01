// "Calls that went wrong": a plane sets off for the number you call. It lands at the right one and turns back from a wrong one.
const F0 = globalThis.WPU_PLANE || Array.from({ length: 31 }, (_, i) => `/phone/a${String(i).padStart(2, '0')}.webp`);
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function flight(root, still) {
  const cv = root.querySelector('canvas'), cx = cv.getContext('2d'), line = root.querySelector('path'), svg = root.querySelector('svg'), plate = root.querySelector('.plate'), say = root.querySelector('.fsay');
  const ims = []; let P = null, run = 0, shown = -1, loaded = false;
  const load = () => { if (!loaded) { loaded = true; F0.forEach((u, i) => { const m = new Image(); m.onload = () => { m.ok = 1; if (i === 0) put(rest.u, 0, rest.o); }; m.src = u; ims[i] = m; }); } };
  const at = u => { const v = 1 - u; return [v * v * P[0][0] + 2 * v * u * P[1][0] + u * u * P[2][0], v * v * P[0][1] + 2 * v * u * P[1][1] + u * u * P[2][1]]; };
  let rest = { u: .06, o: 1 };
  function lay() {
    const W = root.querySelector('.sky').offsetWidth, H = root.querySelector('.sky').offsetHeight, m = innerWidth <= 800;
    P = m ? [[W * .16, H * .62], [W * .5, H * -.06], [W * .76, H * .56]] : [[W * .05, H * .84], [W * .36, H * -.06], [W * .655, H * .74]];
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); line.setAttribute('d', `M${P[0]}Q${P[1]} ${P[2]}`); if (!run) put(rest.u, 0, rest.o);
  }
  // u: how far along. s: 0 flying out, 1 flying home.
  function put(u, s, o = 1) {
    const [x, y] = at(u), [x2, y2] = at(Math.min(1, u + .01)), [x1, y1] = at(Math.max(0, u - .01)), a = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI * .62 * (1 - smooth(.86, 1, u)), f = Math.round(s * 30), w = cv.offsetWidth;
    if (f !== shown && ims[f]?.ok) { cx.clearRect(0, 0, 640, 520); cx.drawImage(ims[f], 0, 0); shown = f; }
    cv.style.transform = `translate(${(x - w / 2).toFixed(1)}px,${(y - w * .44 + s * w * .05).toFixed(1)}px) rotate(${(a * (1 - 2 * s)).toFixed(2)}deg)`; cv.style.opacity = o;
    line.style.strokeDashoffset = 1 - u;
  }
  function call(right) {
    load(); const id = ++run, T = right ? 3400 : 5200, t0 = performance.now();
    plate.className = 'plate'; plate.querySelector('.n').textContent = right ? '(800) 555-0123' : '(803) 555-0142'; plate.querySelector('p').textContent = 'You call'; say.textContent = right ? 'The number on Skylark Airways’ own page.' : 'The number in a planted file.';
    const end = () => { plate.className = 'plate ' + (right ? 'ok' : 'bad'); plate.querySelector('p').textContent = right ? 'The airline picks up' : 'A stranger picks up'; say.textContent = right ? 'It’s on the airline’s own page, so the flight goes through.' : 'It isn’t on the airline’s own page, so the plane turns back.'; };
    if (still) { rest = right ? { u: 1, o: 1 } : { u: .06, o: 1 }; put(rest.u, 0); return end(); }
    let told = false;
    (function step(now) {
      if (id !== run) return; const k = Math.min(1, (now - t0) / T);
      if (right) put(.06 + .94 * smooth(0, 1, k), 0);
      else { put(.06 + .62 * Math.sin(Math.PI * k), smooth(.34, .66, k)); if (k > .5 && !told) { told = true; end(); } }
      if (k < 1) return requestAnimationFrame(step);
      rest = right ? { u: 1, o: 1 } : { u: .06, o: 1 }; if (right) end();
      if (!right) { cv.style.transition = 'opacity .5s'; cv.style.opacity = 0; setTimeout(() => { if (id === run) { put(.06, 0, 1); } setTimeout(() => { cv.style.transition = ''; }, 520); }, 520); }
    })(t0);
    return new Promise(r => setTimeout(() => r(id === run), T + 1500));
  }
  const [bad, good] = root.querySelectorAll('button'); bad.onclick = () => call(false); good.onclick = () => call(true);
  new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); load(); } }, { rootMargin: '900px' }).observe(root);
  new IntersectionObserver(async (e, o) => { if (!e[0].isIntersecting) return; o.disconnect(); if (run) return; if (await call(false) && !still) call(true); }, { threshold: .6 }).observe(root.querySelector('.sky'));
  addEventListener('resize', lay); lay();
}
