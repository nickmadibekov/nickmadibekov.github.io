(() => {
  const { newPose, face, paint, inked, fill, line, hatch, clamp } = Drawings;
  const canvas = document.getElementById('culprit'), ctx = canvas.getContext('2d');
  const WIDE = 230, TALL = 236, VIEW = [131, 20, 360, 370];
  const dpr = Math.min(3, Math.max(2, devicePixelRatio || 1));
  canvas.width = WIDE * dpr;
  canvas.height = TALL * dpr;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const PAPER = '#fffdf6', LINES = '#c9d3b4';
  const PAGE = 'M 186 284 L 262 282 C 262 294 272 300 281 297 C 283 311 299 316 309 308 C 318 319 337 315 340 301 C 351 303 360 295 358 281 L 434 284 L 440 385 L 182 385 Z';
  const ink = (d, o) => line('still', d, { width: 7.4, ...o });
  const page = inked([
    fill('still', PAPER, PAGE),
    ink('M 204 306 L 250 305 M 374 305 L 418 306', { color: LINES, width: 6 }),
    ink('M 250 326 L 232 352 L 262 352 M 256 338 L 256 366 M 312 327 C 296 327 295 366 311 366 C 327 366 328 327 312 327 M 360 326 L 343 352 L 373 352 M 367 338 L 367 366', { color: '#3f7d5e', width: 9 }),
    ink(PAGE),
  ]);
  const paw = (x, y) => {
    const d = `M ${x - 22} ${y} C ${x - 24} ${y - 20} ${x - 12} ${y - 26} ${x} ${y - 26} C ${x + 13} ${y - 26} ${x + 24} ${y - 20} ${x + 22} ${y} C ${x + 21} ${y + 17} ${x + 12} ${y + 21} ${x} ${y + 21} C ${x - 12} ${y + 21} ${x - 21} ${y + 17} ${x - 22} ${y} Z`;
    return [fill('still', '#7b766d', d), ink(d), ink(`M ${x - 7} ${y + 6} L ${x - 7} ${y + 19} M ${x + 8} ${y + 6} L ${x + 8} ${y + 19}`, { width: 5 })];
  };
  const paws = inked([...paw(206, 300), ...paw(416, 300)]);
  const bit = (x, y, s, a) => {
    const at = (r, t) => `${(x + Math.cos(t + a) * r * s).toFixed(1)} ${(y + Math.sin(t + a) * r * s).toFixed(1)}`;
    const d = `M ${at(7, 0)} L ${at(6, 1.5)} L ${at(8, 2.9)} L ${at(6, 4.6)} Z`;
    return [fill('still', PAPER, d), ink(d, { width: 3 })];
  };
  const bits = inked([...bit(304, 240, 1, 0.3), ...bit(371, 238, 1.15, 1), ...bit(386, 222, 0.75, 2), ...bit(322, 254, 0.8, 0.9), ...bit(282, 232, 0.7, 2.2), ...bit(352, 255, 0.85, 1.7)]);

  const pose = newPose();
  let look = 0, want = 0, next = 1.2, blink = 2, chew = 0;
  let last = performance.now();
  const began = last;

  function draw(t) {
    const nib = Math.max(0, Math.sin(t * 13)) * chew;
    pose.lx = look * 13;
    pose.ly = 2;
    pose.hx = look * 3;
    pose.hy = -4 + nib * 2.4 + Math.sin(t * 2) * 1.4;
    pose.head = look * 0.03;
    pose.mouth = nib * 0.34;
    const b = clamp(Math.abs(blink) / 0.1, 0, 1);
    pose.open = b;
    const k = canvas.width / VIEW[2];
    ctx.setTransform(k, 0, 0, k, -VIEW[0] * k, -VIEW[1] * k);
    ctx.clearRect(...VIEW);
    face(ctx, pose, true);
    ctx.save();
    ctx.translate(pose.hx, pose.hy + nib * 2);
    paint(ctx, bits, true);
    ctx.restore();
    paint(ctx, page, true);
    paint(ctx, paws, true);
  }

  // chews, gets caught, looks away
  function tick(now) {
    requestAnimationFrame(tick);
    if (now - last < 1000 / 60 - 2) return;
    const dt = Math.min(0.05, (now - last) / 1000), t = (now - began) / 1000;
    last = now;
    next -= dt;
    blink -= dt;
    if (blink < -0.1) blink = 1.6 + Math.random() * 3;
    if (next <= 0) {
      want = want ? 0 : Math.random() < 0.5 ? -1 : 1;
      next = want ? 1.1 + Math.random() : 2 + Math.random() * 2;
    }
    look += (want - look) * (1 - Math.exp(-dt * 9));
    chew += ((want || t < 0.6 ? 0 : 1) - chew) * (1 - Math.exp(-dt * 8));
    draw(t);
  }
  draw(0);
  if (!calm) requestAnimationFrame(tick);
})();
