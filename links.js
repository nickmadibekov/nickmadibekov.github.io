(() => {
  const { newPose, inked, fill, line, hatch, clamp, lerp, step } = Drawings;
  const CAN = '#a9bd9a', CAN2 = '#8aa07c', PAPER = '#fdf1d8', MAIL = '#f7dfa9', MAIL2 = '#e6c582', PAW = '#7b766d', FUR = '#b3a696';
  const face = (ctx, pose) => Drawings.face(ctx, pose, false, BOLD);
  const paint = (ctx, parts) => Drawings.paint(ctx, parts, false, BOLD);
  const ink = (d, o) => line('still', d, { width: 8.6, ...o });
  const VIEW = [128, -16, 416, 466];
  const TALL = 46, WIDE = 41, BOLD = 1.5;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const heart = new Image();
  heart.src = 'assets/hearts.png';

  const paw = (x, y) => {
    const d = `M ${x - 23} ${y} C ${x - 25} ${y - 20} ${x - 12} ${y - 27} ${x} ${y - 27} C ${x + 13} ${y - 27} ${x + 25} ${y - 20} ${x + 23} ${y} C ${x + 22} ${y + 17} ${x + 12} ${y + 21} ${x} ${y + 21} C ${x - 12} ${y + 21} ${x - 22} ${y + 17} ${x - 23} ${y} Z`;
    return [fill('still', PAW, d), ink(d), ink(`M ${x - 7} ${y + 6} L ${x - 7} ${y + 19} M ${x + 8} ${y + 6} L ${x + 8} ${y + 19}`, { width: 6 })];
  };

  // a letter with a heart for a stamp
  const TOP = 276;
  let flapAt = 1;
  const fold = { to: (x, y) => [x, TOP + (y - TOP) * flapAt] };
  const FLAP = `M 194 ${TOP} L 302 346 C 308 351 314 351 320 346 L 428 ${TOP} Z`;
  const flap = inked([fill('still', MAIL2, FLAP, fold), ink(FLAP, fold)]);
  const SHEET = `M 194 ${TOP} L 428 ${TOP} L 428 392 C 428 398 425 401 419 401 L 203 401 C 197 401 194 398 194 392 Z`;
  const inside = inked([fill('still', '#d9b56f', SHEET)]);
  const sheet = inked([
    fill('still', MAIL, `M 194 ${TOP} L 311 348 L 428 ${TOP} L 428 392 C 428 398 425 401 419 401 L 203 401 C 197 401 194 398 194 392 Z`),
    hatch('still', MAIL2, 'M 200 396 L 276 334 L 311 354 L 346 334 L 422 396 Z', -40, 11, 4),
    ink(`M 194 ${TOP} L 311 348 L 428 ${TOP}`, { width: 7 }),
    ink(`M 203 396 L 272 338 M 419 396 L 350 338`, { width: 6 }),
    ink(`M 194 ${TOP} L 194 392 C 194 398 197 401 203 401 L 419 401 C 425 401 428 398 428 392 L 428 ${TOP}`),
  ]);
  const paws = inked([...paw(218, 288), ...paw(404, 288)]);

  function letter(ctx, pose, s) {
    ctx.translate(0, 41);
    pose.hy = -14 * s.up;
    face(ctx, pose);
    flapAt = lerp(1, -0.42, s.open);
    paint(ctx, inside);
    if (flapAt < 0) paint(ctx, flap);
    const u = s.pop, x = lerp(311, 482, step(0.1, 1, u)), y = lerp(346, 92, u) - 50 * Math.sin(clamp(u, 0, 1) * 3.14) , size = lerp(52, 78, u);
    const stamp = () => {
      if (!heart.complete || !heart.naturalWidth) return;
      const [l, t, r, b] = HEART, k = size / (r - l);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(0.22 * u);
      ctx.drawImage(heart, l, t, r - l, b - t, -size / 2, (-(b - t) * k) / 2, size, (b - t) * k);
      ctx.restore();
    };
    paint(ctx, sheet);
    if (flapAt >= 0) paint(ctx, flap);
    paint(ctx, paws);
    stamp();
  }

  // digging through the trash for code
  const RIM = 300;
  const hole = inked([fill('still', '#59664f', `M 199 ${RIM} C 199 278 423 278 423 ${RIM} L 416 322 L 206 322 Z`), ink(`M 199 ${RIM} C 199 278 423 278 423 ${RIM}`)]);
  const can = inked([
    ink('M 208 338 C 186 336 186 372 212 371 M 414 338 C 436 336 436 372 410 371', { width: 10 }),
    fill('still', CAN, 'M 205 306 L 417 306 L 402 432 C 401 439 397 442 390 442 L 232 442 C 225 442 221 439 220 432 Z'),
    hatch('still', CAN2, 'M 362 314 L 415 314 L 400 438 L 352 438 Z', -55, 9, 4.5),
    ink('M 256 334 L 264 420 M 293 334 L 296 420 M 329 334 L 326 420 M 366 334 L 358 420', { width: 6.4 }),
    ink('M 205 306 L 220 432 C 221 439 225 442 232 442 L 390 442 C 397 442 401 439 402 432 L 417 306'),
    fill('still', CAN, `M 200 ${RIM - 9} L 422 ${RIM - 9} C 432 ${RIM - 9} 432 ${RIM + 11} 422 ${RIM + 11} L 200 ${RIM + 11} C 190 ${RIM + 11} 190 ${RIM - 9} 200 ${RIM - 9} Z`),
    ink(`M 200 ${RIM - 9} L 422 ${RIM - 9} C 432 ${RIM - 9} 432 ${RIM + 11} 422 ${RIM + 11} L 200 ${RIM + 11} C 190 ${RIM + 11} 190 ${RIM - 9} 200 ${RIM - 9} Z`),
  ]);
  const grip = inked([...paw(232, 300)]), grip2 = inked([...paw(390, 300)]);
  const LID = 'M -118 0 C -118 -12 -112 -15 -102 -16 C -80 -46 80 -46 102 -16 C 112 -15 118 -12 118 0 C 118 8 110 9 102 9 L -102 9 C -110 9 -118 8 -118 0 Z';
  const lid = inked([
    ink('M -24 -37 C -24 -60 24 -60 24 -37', { width: 10 }),
    fill('still', CAN, LID),
    hatch('still', CAN2, 'M 20 -34 C 50 -33 80 -25 98 -13 L 110 -3 L 30 -5 Z', -50, 9, 4.5),
    ink(LID.replace(' Z', '')),
    ink('M -100 -14 C -42 -9 42 -9 100 -14', { width: 6 }),
  ]);
  const NOTE = 'M -46 -40 L 42 -44 L 47 34 L -42 38 Z';
  const note = inked([
    fill('still', FUR, 'M -17 34 L 12 44 L -84 170 L -126 150 Z'), ink('M -16 36 L -122 150 M 14 48 L -82 168'),
    fill('still', PAPER, NOTE), ink(NOTE),
    ink('M -18 -17 L -33 -3 L -18 11 M 19 -19 L 34 -5 L 19 9 M 7 -24 L -6 16', { color: '#3f7d5e', width: 8 }),
    ...paw(0, 42),
  ]);

  function trash(ctx, pose, s) {
    pose.earL = -0.5 * (1 - s.open);
    pose.earR = 0.5 * (1 - s.open);
    paint(ctx, hole);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, -200, 700, RIM + 200);
    ctx.clip();
    ctx.save();
    ctx.translate(311, 283 + lerp(60, 4, s.up));
    ctx.scale(0.88, 0.88);
    ctx.translate(-311, -283);
    face(ctx, pose);
    ctx.restore();
    ctx.translate(lerp(390, 470, s.pop), lerp(400, 186, s.pop));
    ctx.rotate(lerp(-0.2, 0.12, s.pop));
    ctx.scale(1.15, 1.15);
    if (s.pop > 0.02) paint(ctx, note);
    ctx.restore();
    paint(ctx, can);
    paint(ctx, grip);
    if (s.pop < 0.3) paint(ctx, grip2);
    ctx.save();
    ctx.translate(lerp(311, 262, s.open), lerp(164, 72, s.open));
    ctx.rotate(lerp(0.03, -0.34, s.open));
    paint(ctx, lid);
    ctx.restore();
  }

  const HEART = [15, 21, 114, 109];
  const live = new Set();
  let frame = 0, before = 0;

  function springy(v, to, pull, drag, dt) {
    for (let left = dt; left > 0; left -= 0.008) {
      const h = Math.min(left, 0.008);
      v.speed += ((to - v.at) * pull - v.speed * drag) * h;
      v.at += v.speed * h;
    }
    return Math.abs(v.speed) > 0.002 || Math.abs(to - v.at) > 0.002;
  }

  function tick(now) {
    const dt = Math.min(0.1, (now - before) / 1000);
    before = now;
    frame = 0;
    for (const it of live) {
      if (!it.canvas.isConnected) {
        clearTimeout(it.nap);
        live.delete(it);
      } else if (it.busy) it.move(now, dt);
    }
    if ([...live].some((it) => it.busy)) wake();
  }
  function wake() {
    if (frame) return;
    if (performance.now() - before > 150) before = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function put(a, draw) {
    const canvas = document.createElement('canvas'), pose = newPose();
    const dpr = Math.min(3, Math.max(2, devicePixelRatio || 1));
    canvas.width = WIDE * dpr;
    canvas.height = TALL * dpr;
    canvas.setAttribute('aria-hidden', 'true');
    a.prepend(canvas);
    const ctx = canvas.getContext('2d'), k = canvas.height / VIEW[3];
    const v = { up: { at: 0, speed: 0 }, open: { at: 0, speed: 0 }, pop: { at: 0, speed: 0 }, glad: { at: 0, speed: 0 } };
    const it = { canvas, busy: true, on: false, since: 0, blink: 0 };
    it.move = (now, dt) => {
      const t = (now - it.since) / 1000, want = (wait) => (it.on && t > wait ? 1 : 0);
      let going = it.on && t < 0.6;
      for (const [name, wait, pull, drag] of [['up', 0, 190, 17], ['open', 0.05, 170, 19], ['pop', it.on ? 0.16 : 0, 130, 15], ['glad', 0.3, 200, 26]]) {
        if (calm) v[name].at = it.on ? 1 : 0;
        else going = springy(v[name], want(wait), pull, drag, dt) || going;
      }
      const b = (now - it.blink) / 1000;
      if (b < 0.2) going = true;
      pose.open = b < 0.2 ? Math.abs(b / 0.1 - 1) : 1;
      pose.happy = clamp(v.glad.at, 0, 1) * it.smile;
      pose.head = -0.05 * v.up.at;
      pose.lx = 7 * v.pop.at;
      pose.ly = -3 * v.pop.at;
      it.busy = going && !calm;
      ctx.setTransform(k, 0, 0, k, -VIEW[0] * k, -VIEW[1] * k);
      ctx.clearRect(VIEW[0], VIEW[1], VIEW[2], VIEW[3]);
      draw(ctx, pose, { up: v.up.at, open: v.open.at, pop: v.pop.at });
    };
    it.smile = draw === letter ? 1 : 0;
    const set = (on) => () => {
      if (on === it.on) return;
      it.on = on;
      it.since = performance.now();
      it.busy = true;
      wake();
    };
    a.addEventListener('pointerenter', set(true));
    a.addEventListener('pointerleave', set(false));
    a.addEventListener('focus', set(true));
    a.addEventListener('blur', set(false));
    const rest = () => {
      it.nap = setTimeout(() => {
        it.blink = performance.now();
        it.busy = true;
        wake();
        rest();
      }, 2600 + Math.random() * 4200);
    };
    if (!calm) rest();
    live.add(it);
    heart.addEventListener('load', () => { it.busy = true; wake(); });
    wake();
  }

  function copies(a) {
    const said = document.createElement('span');
    said.className = 'copied';
    said.setAttribute('role', 'status');
    a.querySelector('.word').after(said);
    let gone = 0;
    a.addEventListener('click', () => {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(a.href.replace('mailto:', '')).then(() => {
        said.textContent = 'copied';
        a.classList.add('said');
        clearTimeout(gone);
        gone = setTimeout(() => a.classList.remove('said'), 1700);
      }, () => {});
    });
  }

  function setup() {
    const row = document.querySelector('.card .links:not(.drawn)');
    if (!row) return;
    const mail = row.querySelector('a[href^="mailto:"]'), code = row.querySelector('a[href*="github.com"]');
    if (!mail || !code) return;
    row.classList.add('drawn');
    for (const [a, draw] of [[mail, letter], [code, trash]]) {
      a.innerHTML = `<span class="word">${a.textContent}</span>`;
      put(a, draw);
    }
    copies(mail);
  }

  setup();
  const card = document.querySelector('.card');
  if (card) new MutationObserver(setup).observe(card, { childList: true });
})();
