// the cookie you didn't pick
window.playgroundEssay = ({ el, sheet, calm, art }) => {
  const $ = (q, from = el) => from.querySelector(q);
  const $$ = (q, from = el) => [...from.querySelectorAll(q)];
  const make = (tag, cls, text = '') => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    e.textContent = text;
    return e;
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const linear = (t) => t;
  const out = (t) => 1 - Math.pow(1 - t, 3);
  const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const spring = (t) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);
  const ratio = () => Math.min(window.devicePixelRatio || 1, 2);
  const small = window.matchMedia('(max-width: 760px)');

  let on = false;
  let reading = false;
  let picked = 'star';

  let tweens = [];
  let frame = 0, last = 0;
  const scenes = [];

  function tween(ms, step, ease = inOut, hurry = null) {
    if (calm.matches || ms <= 0) {
      step(1);
      stir();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      tweens.push({ t: 0, ms, step, ease, resolve, hurry });
      wake();
    });
  }
  const wait = (ms) => tween(ms, () => {});

  function tick(now) {
    frame = 0;
    if (!on) return;
    const dt = Math.min(50, now - last || 16);
    last = now;
    const running = tweens;
    tweens = [];
    const going = [];
    for (const w of running) {
      w.t = Math.min(1, w.t + (dt * (w.hurry && w.hurry() ? 4 : 1)) / w.ms);
      w.step(w.ease(w.t));
      if (w.t < 1) going.push(w);
      else w.resolve();
    }
    tweens = going.concat(tweens);
    for (const s of scenes) s.tick(now, dt, running.length > 0);
    if (tweens.length || (!calm.matches && scenes.some((s) => s.seen))) wake();
  }
  function wake() {
    if (!frame && on) frame = requestAnimationFrame(tick);
  }
  function stir(scene) {
    for (const s of scene ? [scene] : scenes) s.dirty = true;
    wake();
  }

  const say = make('p', 'ck-sr');
  say.setAttribute('aria-live', 'polite');
  el.append(say);

  function unlock(name, { focus = true, show = true } = {}) {
    let first = null;
    for (const e of $$(`[data-after="${name}"]`)) {
      if (!e.classList.contains('waiting')) continue;
      e.classList.remove('waiting');
      e.classList.add('arrived');
      first = first || e;
    }
    if (!first) return;
    rest();
    const to = focus && (first.matches('[tabindex]') ? first : $('[tabindex]', first));
    if (to) to.focus({ preventScroll: true });
    if (show) follow(first);
    scrolled();
  }

  // data-task wakes a picture up, data-gate hides what comes after it

  const TASKS = $$('[data-task]').map((e) => e.dataset.task);
  const GATES = $$('[data-gate]');
  const moments = GATES.filter((e) => !e.dataset.task);
  const after = $$('.ck-line, h2, .ck-wide, .ck-words figure, .ck-words p, .ck-switches, .ck-aside, .pg-letter, .ck-date, .ck-leave');
  const task = (name) => $(`[data-task="${name}"]`);
  const written = new Map($$('[data-task]').map((e) => [e, e.innerHTML]));
  const more = $('.ck-more');
  let awake = new Set();
  let done = new Set();
  const asking = (name) => awake.has(name) && !done.has(name);
  const shiver = (ms) => {
    if (calm.matches || ms < 0) return 0;
    const p = (ms % 4200) / 850;
    return p < 1 ? 0.6 * Math.sin(p * Math.PI * 6) * Math.sin(p * Math.PI) : 0;
  };
  const STUCK = 7000;
  let busy = performance.now();
  const rest = () => { busy = performance.now(); };
  const rattle = (t, late = 0) => shiver(t - busy - STUCK - late);
  let pressing = false;
  for (const kind of ['pointerdown', 'pointerup', 'pointercancel', 'keydown']) {
    el.addEventListener(kind, () => {
      if (kind !== 'keydown') pressing = kind === 'pointerdown';
      rest();
      if (on) pointLater();
    }, { passive: true });
  }

  const halves = $$('.ck-soon');
  const tell = (name) => { for (const e of halves) if (e.closest(`[data-after="${name}"]`)) e.classList.add('here'); };

  function lock() {
    const gate = GATES.find((e) => !done.has(e.dataset.gate));
    for (const e of after) e.classList.toggle('locked', !!gate && !!(gate.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING));
    el.classList.toggle('gated', !!gate);
    for (const name of TASKS) task(name).tabIndex = awake.has(name) ? -1 : 0;
    for (const e of moments) e.tabIndex = done.has(e.dataset.gate) ? -1 : 0;
    stop();
  }

  // the page ends where the last open line is read, so its picture stays in view
  function stop() {
    el.style.height = '';
    const gate = on && GATES.find((e) => !done.has(e.dataset.gate));
    const line = gate && (gate.matches('.ck-line') ? gate : task(gate.dataset.gate));
    if (!line || !line.offsetParent) return;
    const past = sheet.scrollHeight - sheet.clientHeight - sheet.scrollTop - (middle(line) - readAt(line));
    el.style.height = el.offsetHeight - past + (moments.includes(gate) ? 0 : 40) + 'px';
  }

  function open(name) {
    const hidden = after.filter((e) => e.classList.contains('locked'));
    done.add(name);
    lock();
    const shown = hidden.filter((e) => !e.classList.contains('locked'));
    for (const e of shown) e.classList.add('arrived');
    return shown.find((e) => e.offsetParent);
  }

  function reach(name) {
    if (awake.has(name)) return;
    awake.add(name);
    rest();
    const e = task(name), scene = scenes.find((s) => e.closest('section').contains(s.view) && s !== alley && s !== bakery);
    if (scene) scene.view.inert = false;
    if (name === 'yours') $('.ck-mine').inert = false;
    e.tabIndex = -1;
    stir();
  }

  function finish(name, { text, focus = false, show = true } = {}) {
    if (done.has(name)) return;
    rest();
    const line = task(name);
    line.classList.add('done');
    if (text) line.textContent = text;
    const next = open(name);
    if (!next) return;
    if (focus) next.focus({ preventScroll: true });
    if (show) follow(next);
    pause = 4500;
    layout();
  }

  // the arrow shows up when nobody has scrolled for a while
  let seenAt = 0, waiting = 0, pause = 0;
  const middle = (e) => {
    const c = getComputedStyle(e), r = e.getBoundingClientRect();
    return (r.top + parseFloat(c.paddingTop) + r.bottom - parseFloat(c.paddingBottom)) / 2 - sheet.getBoundingClientRect().top;
  };
  const nextLine = () => lines.find((e) => e !== reads && e.offsetParent && e.textContent && !e.closest('.waiting, .ck-first') && !e.classList.contains('done') && middle(e) > readAt(e) + 30);
  function pointDown() {
    clearTimeout(waiting);
    if (!on || now.phase !== 'fed' || !nextLine()) return;
    if (pressing) { pointLater(); return; }
    seenAt = sheet.scrollTop;
    more.classList.toggle('first', !done.has('sides'));
    more.classList.add('shown');
  }
  function pointLater() {
    clearTimeout(waiting);
    if (more.classList.contains('shown')) return;
    const e = nextLine(), seen = e && lineTop(e) < sheet.clientHeight - 30;
    waiting = setTimeout(pointDown, pause || (seen ? 7000 : 4500));
  }
  for (const kind of ['wheel', 'touchmove']) sheet.addEventListener(kind, () => { pause = 0; }, { passive: true });
  more.addEventListener('click', () => {
    const e = nextLine();
    if (!e) return;
    pause = 4000;
    more.classList.remove('shown');
    sheet.scrollBy({ top: middle(e) - readAt(e), behavior: calm.matches ? 'auto' : 'smooth' });
    pointLater();
  });

  for (const name of TASKS) {
    task(name).addEventListener('focus', () => {
      if (!on || awake.has(name)) return;
      place(task(name));
      reach(name);
      const scene = scenes.find((s) => task(name).closest('section').contains(s.view) && s !== alley && s !== bakery);
      const first = name === 'yours' ? $('.ck-mine') : name === 'bag' ? $('.ck-find') : name === 'miss' ? switches[0] : $('input, button:not([tabindex="-1"])', scene.view);
      if (first) first.focus({ preventScroll: true });
    });
  }

  for (const e of moments) e.addEventListener('focus', () => {
    setTimeout(() => { if (on && document.activeElement === e && e.matches(':focus-visible')) place(e); });
  });

  // where the current line sits on the screen
  function readAt(e) {
    const tall = sheet.clientHeight, picture = $('.ck-art', e.closest('section'));
    const under = picture ? Math.min(picture.offsetHeight, tall * 0.8) : 0;
    return picture ? under + Math.min(180, (tall - under) * 0.38) : tall * 0.46;
  }
  const lineTop = (e) => e.getBoundingClientRect().top + parseFloat(getComputedStyle(e).paddingTop) - sheet.getBoundingClientRect().top;

  function follow(e) {
    if (e.closest('.ck-first')) return;
    const line = e.matches('.ck-line') ? e : $('.ck-line', e) || e, over = lineTop(line) + 16 - readAt(line);
    if (over > 0) sheet.scrollBy({ top: over, behavior: calm.matches ? 'auto' : 'smooth' });
  }

  function place(e) {
    setTimeout(() => {
      if (on && !e.closest('.ck-first')) sheet.scrollBy({ top: lineTop(e) + 16 - readAt(e), behavior: calm.matches ? 'auto' : 'smooth' });
    }, 30);
  }
  el.addEventListener('focusin', (e) => {
    const line = e.target.closest('.ck-line');
    if (on && line && line !== e.target && e.target.matches(':focus-visible')) place(line);
    if (on && e.target.dataset.way && e.target.matches(':focus-visible')) place(task('miss'));
  });

  const PAD = 0.05;
  const use = (...ids) => ids.map((i) => `<use href="#ck-${i}"/>`).join('');
  let ctx = null, cur = null;

  class Scene {
    // [width, height, left edge] for desktop and phone
    constructor(name, { wide, slim = wide, pieces, first = 0, paint, step, fresh, built }) {
      Object.assign(this, { name, wide, slim, list: pieces, first, paint, step, fresh, built });
      this.view = $(`[data-scene="${name}"]`);
      this.canvas = document.createElement('canvas');
      this.canvas.setAttribute('aria-hidden', 'true');
      this.ctx = this.canvas.getContext('2d');
      this.tags = make('div', 'ck-tags');
      this.hot = make('div', 'ck-hot');
      this.view.append(this.canvas, this.tags, this.hot);
      this.size();
      this.clear();
      scenes.push(this);
    }

    clear() {
      this.pieces = {};
      this.takes = {};
      this.w = 0;
      this.run = (this.run || 0) + 1;
      this.drawn = 0;
      this.dirty = true;
      this.whole = new Promise((r) => { this.done = r; });
      this.view.classList.remove('ready');
    }

    get s() { return this.state; }

    size() {
      [this.W, this.H, this.X = 0] = small.matches ? this.slim : this.wide;
      this.view.style.aspectRatio = `${this.W} / ${this.H}`;
    }

    async build() {
      this.size();
      const w = this.view.clientWidth;
      if (!w || (w === this.w && this.W === this.builtW)) return;
      const run = ++this.run, pieces = {}, dpr = ratio();
      this.w = w;
      this.builtW = this.W;
      const k = this.k = (w / this.W) * dpr;
      this.dpr = dpr;
      const list = this.list();
      const ready = () => {
        this.pieces = pieces;
        this.takes = {};
        this.canvas.width = Math.ceil(this.W * (1 + 2 * PAD) * k);
        this.canvas.height = Math.ceil(this.H * (1 + 2 * PAD) * k);
        if (this.built) this.built();
        this.view.classList.add('ready');
        this.draw(performance.now());
      };
      for (let i = 0; i < list.length; i++) {
        const [name, src, scale = 1] = list[i];
        pieces[name] = art.cut(src, k * scale, { dpr });
        if (i + 1 === this.first) ready();
        if (i % 2) await new Promise((r) => setTimeout(r, 0));
        if (run !== this.run) return;
      }
      if (!this.first) ready();
      this.done();
      stir(this);
    }

    tick(t, dt, moving) {
      if (!this.seen || !this.view.classList.contains('ready')) return;
      if (this.step && this.step(t, dt)) moving = true;
      if (moving || this.dirty || (!calm.matches && t - this.drawn > 41)) this.draw(t);
    }

    draw(t) {
      this.drawn = t;
      this.dirty = false;
      cur = this;
      ctx = this.ctx;
      const k = this.k;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.setTransform(k, 0, 0, k, (this.W * PAD - this.X) * k, this.H * PAD * k);
      this.paint(this.s, t);
    }

    shaky(name, src, k, t) {
      if (!this.takes[name]) this.takes[name] = [0, 1, 2].map((take) => art.cut(src, this.k * k, { dpr: this.dpr, take }));
      return this.takes[name][calm.matches ? 0 : Math.floor(t / 170) % 3];
    }

    point(e) {
      const r = this.view.getBoundingClientRect();
      return { x: this.X + ((e.clientX - r.left) / r.width) * this.W, y: ((e.clientY - r.top) / r.height) * this.H };
    }
    left(x) { return ((x - this.X) / this.W) * 100 + '%'; }
    top(y) { return (y / this.H) * 100 + '%'; }

    spot(cls, x, y, w, h, label, act) {
      const b = make('button', 'ck-spot ' + cls);
      b.type = 'button';
      b.setAttribute('aria-label', label);
      Object.assign(b.style, { left: this.left(x), top: this.top(y), width: (w / this.W) * 100 + '%', height: (h / this.H) * 100 + '%' });
      if (act) b.addEventListener('click', act);
      this.hot.append(b);
      return b;
    }

    tag(word, x, y, cls = '') {
      const t = make('span', 'ck-tag ' + cls, word), edge = this.W * (small.matches ? 0.02 + word.length * 0.013 : 0.1);
      t.style.left = this.left(clamp(x, this.X + edge, this.X + this.W - edge));
      t.style.top = this.top(y);
      this.tags.append(t);
      return t;
    }
  }

  const blit = (p) => p && ctx.drawImage(p.canvas, p.x, p.y, p.w, p.h);
  const piece = (name) => blit(cur.pieces[name]);
  function at(x, y, { r = 0, sx = 1, sy = sx, a = 1 }, paint) {
    ctx.save();
    ctx.translate(x, y);
    if (r) ctx.rotate(r);
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
    if (a < 1) ctx.globalAlpha *= Math.max(0, a);
    paint();
    ctx.restore();
  }
  const about = (x, y, how, paint) => at(x, y, how, () => { ctx.translate(-x, -y); paint(); });

  // raccoon
  const COOKIE = 0.92;
  const raccoon = () => ({ pose: 'rest', eyes: 'open', mouth: 'smile', hx: 0, hy: 0, hr: 0, ex: 0, ey: 0, blink: 1, sq: 0, please: 0, lift: 0, crumb: 0, wrap: 0, hat: false, next: 1200 });
  const POSES = {
    rest: ['rest'], please: ['pleaseL', 'pleaseR'], hold: ['holdarms', 'holdpaws'],
  };
  function puppet(k, { poses = [], faces = [], body = ['tail', 'body', 'feet'], extra = [], cookie = false } = {}) {
    const names = [...body, 'head', 'eyes', 'smile', ...poses.flatMap((p) => POSES[p]), ...faces, ...extra];
    const list = names.map((n) => [n, use(n === 'open' ? 'open-mouth' : n), k]);
    if (cookie) for (const kind of ['moon', 'star']) list.push(['bitten-' + kind, use('bitten', 'baked-' + kind), k * COOKIE]);
    return list;
  }

  function paintRaccoon(c, t, { x, y, k, holding = null, tilt = 0, legs = true }) {
    const still = calm.matches;
    const breath = still ? 0 : Math.sin(t / 820) * 0.008;
    const sway = still ? 0 : Math.sin(t / 1250) * 0.05 + (c.pose === 'please' ? Math.sin(t / 170) * 0.05 : 0);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    if (tilt) { ctx.translate(308, 430); ctx.rotate(tilt); ctx.translate(-308, -430); }
    about(308, 430, { sx: 1 + c.sq * 0.5, sy: 1 - c.sq }, () => {
      if (legs) {
        about(396, 384, { r: sway + c.wrap * 0.9, a: 1 - clamp(c.wrap * 1.6 - 0.4, 0, 1) }, () => piece('tail'));
        about(308, 428, { sx: 1, sy: 1 + breath }, () => piece('body'));
        piece('feet');
      }
      if (c.pose === 'rest') at(0, -breath * 120, {}, () => piece('rest'));
      at(c.hx, c.hy - breath * 200, {}, () => about(311, 283, { r: c.hr }, () => {
        piece('head');
        if (c.eyes === 'open') at(c.ex, c.ey, {}, () => about(333, 190, { sx: 1, sy: c.blink }, () => piece('eyes')));
        else piece('shut');
        piece(c.mouth);
        if (c.hat) piece('helmet');
        if (c.crumb) about(402, 246, { sx: c.crumb }, () => piece('crumb'));
      }));
      if (c.pose === 'please') {
        const beg = still ? 0 : Math.sin(t / 150) * 5;
        at(0, (1 - c.please) * 34 + beg, { a: Math.min(1, c.please * 3) }, () => piece('pleaseL'));
        at(0, (1 - c.please) * 34 - beg, { a: Math.min(1, c.please * 3) }, () => piece('pleaseR'));
      }
      if (c.pose === 'hold') {
        at(0, -breath * 160, {}, () => piece('holdarms'));
        if (holding) at(308, 326 + c.lift * 0.74 - breath * 130, { sx: COOKIE }, () => piece(holding));
        at(0, c.lift - breath * 130, {}, () => piece('holdpaws'));
      }
      if (c.wrap) about(404, 392, { r: (1 - c.wrap) * -1.1 + (still ? 0 : Math.sin(t / 1250) * 0.012), a: clamp(c.wrap * 2 - 0.5, 0, 1) }, () => piece('wrap'));
    });
    ctx.restore();
  }

  function alive(c, t, look, from) {
    if (calm.matches || c.eyes !== 'open') return;
    if (t > c.next) {
      c.next = t + 2200 + Math.random() * 2600;
      tween(150, (q) => { c.blink = Math.max(0.08, Math.abs(1 - 2 * q)); }, linear);
    }
    let ex = 0, ey = 0;
    if (look) {
      const dx = look.x - from.x, dy = look.y - from.y, d = Math.hypot(dx, dy) || 1, far = Math.min(1, d / 140);
      ex = (dx / d) * 7 * far;
      ey = (dy / d) * 5.5 * far;
    }
    c.ex += (ex - c.ex) * 0.16;
    c.ey += (ey - c.ey) * 0.16;
  }
  function nod(c) {
    if (calm.matches) return;
    c.hx += (c.ex * 0.9 - c.hx) * 0.08;
    c.hr += (c.ex * 0.006 - c.hr) * 0.08;
  }

  // alley

  const LANE = { bin: 130, shop: 524, big: 1.3, door: 596, home: 290, near: 400, floor: 418, feet: 452, k: 0.46 };
  const TRASH = [['sock', 54, 464], ['fish', 214, 486], ['moth', 300, 96]];
  let lane;
  const alley = new Scene('alley', {
    wide: [680, 520],
    pieces: () => [
      ['alley', use('alley')], ['hills', use('hills')], ['pavement', use('pavement')], ['star-1', use('star-1')],
      ...['shop', 'shop-lit', 'shop-sill'].map((n) => [n, use(n), LANE.big]), ['baker-head', use('baker-head'), LANE.big * 0.36],
      ['bin-body', use('bin-body'), 1.2], ['bin-lid', use('bin-lid'), 1.2],
      ...puppet(LANE.k, { poses: ['rest'], faces: ['uneasy', 'happy', 'open'] }),
      ...['sock', 'fish', 'moth'].map((n) => [n, use(n)]),
    ],
    fresh: () => (lane = {
      phase: 'bin',
      looked: 0, lid: 0, shake: 0, things: [], lamp: 0,
      x: LANE.home, hop: 0, tilt: 0, held: false, rumble: 0, look: null,
      coon: Object.assign(raccoon(), { mouth: 'uneasy' }),
    }),
    step(t) {
      const c = lane.coon;
      alive(c, t, lane.look || { x: LANE.bin, y: 400 }, { x: lane.x, y: 310 });
      nod(c);
      if (lane.rumble) c.hx = Math.sin(t / 26) * 2.4 * lane.rumble;
      if (lane.phase === 'bin') {
        lane.shake = rattle(t) * 0.05;
        lane.lid = Math.abs(rattle(t)) * 0.3;
      }
      if (lane.phase === 'shop' && !lane.held) lane.tilt = rattle(t) * 0.09;
      if (lane.held) lane.tilt *= 0.9;
    },
    paint: paintAlley,
  });

  function paintAlley(s, t) {
    const dim = (a) => { ctx.fillStyle = `rgba(35, 48, 122, ${a})`; ctx.fillRect(-60, -60, 800, 640); };
    piece('alley');
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    dim(0.2);
    for (const [x, y] of [[70, 70], [180, 40], [250, 110], [330, 54], [610, 48]]) at(x, y, { sx: 1.1, a: 0.6 + (calm.matches ? 0 : 0.2 * Math.sin(t / 500 + x)) }, () => piece('star-1'));
    at(-120, 262, {}, () => piece('hills'));
    at(LANE.shop, LANE.floor, { sx: LANE.big }, () => piece('shop'));
    at(-60, LANE.floor, {}, () => piece('pavement'));
    dim(0.2);
    if (s.lamp) {
      glow(LANE.shop - 40, 330, 210, 0.5 * s.lamp);
      at(LANE.shop, LANE.floor, { sx: LANE.big, a: s.lamp }, () => {
        piece('shop-lit');
        ctx.save();
        ctx.beginPath();
        ctx.rect(-77, -101, 88, 65);
        ctx.clip();
        at(-33, 2 + (1 - s.lamp) * 60, { r: calm.matches ? 0 : Math.sin(t / 600) * 0.03, sx: 0.36 }, () => piece('baker-head'));
        ctx.restore();
        piece('shop-sill');
      });
      at(LANE.shop, 470, { sy: 0.24, sx: 1 }, () => glow(0, 0, 210, 0.6 * s.lamp));
    }
    ctx.restore();
    const thing = (b) => at(b.x, b.y, { r: b.r, sx: b.k, a: b.a }, () => piece(b.what));
    for (const b of s.things) if (b.inside) thing(b);
    at(LANE.bin, 440, { sx: 1.2, r: s.shake }, () => {
      piece('bin-body');
      at(s.lid * 10, -s.lid * 16, {}, () => about(50, -98, { r: s.lid * 0.75 }, () => piece('bin-lid')));
    });
    for (const b of s.things) if (!b.inside) thing(b);
    shadow(s.x, LANE.feet, 52, s.hop);
    paintRaccoon(s.coon, t, { x: s.x - 308 * LANE.k, y: LANE.feet - 434 * LANE.k - s.hop, k: LANE.k, tilt: s.tilt });
  }

  async function rumbles() {
    const mine = lane;
    if (calm.matches) return;
    await wait(900);
    while (!calm.matches && mine === lane && mine.phase !== 'gone') {
      if (mine.phase === 'bin') await tween(1500, (q) => { mine.rumble = mine.phase === 'bin' ? Math.sin(q * Math.PI) : 0; }, linear);
      mine.rumble = 0;
      await wait(3600);
    }
  }

  async function rummage() {
    if (lane.phase !== 'bin') return;
    const mine = lane, [what, x1, y1] = TRASH[mine.looked], c = mine.coon;
    const had = alley.hot.contains(document.activeElement), line = 'bin-' + (mine.looked + 1);
    mine.phase = 'busy';
    await alley.whole;
    mine.look = { x: LANE.bin, y: 330 };
    c.mouth = 'open';
    await tween(380, (q) => { mine.shake = Math.sin(q * Math.PI * 5) * 0.05 * (1 - q * 0.5); }, linear);
    mine.shake = 0;
    const b = { what, x: LANE.bin, y: 350, r: 0, k: 0.5, a: 1, inside: true }, x0 = b.x, y0 = b.y, moth = what === 'moth';
    mine.things.push(b);
    tween(200, (q) => { mine.lid = q; }, out);
    await tween(moth ? 1700 : 720, (q) => {
      b.inside = q < 0.2;
      if (!b.inside) unlock(line, { focus: false });
      b.k = mix(0.5, 1, Math.min(1, q * 2));
      b.x = mix(x0, x1, q) + (moth ? Math.sin(q * 17) * 22 : 0);
      b.y = moth ? mix(y0, y1, q) + Math.sin(q * 23) * 9 : mix(y0, y1, q * q) - Math.sin(q * Math.PI) * 130;
      b.r = moth ? Math.sin(q * 40) * 0.2 : (1 - q) * -5;
      if (moth) b.a = 1 - Math.max(0, q - 0.75) * 4;
      mine.look = { x: b.x, y: b.y };
    }, linear);
    c.mouth = 'uneasy';
    await tween(260, (q) => { mine.lid = 1 - q; }, (q) => q * q);
    mine.lid = 0;
    mine.looked++;
    if (mine.looked < TRASH.length) mine.phase = 'bin';
    else {
      await wait(350);
      c.mouth = 'open';
      mine.look = { x: LANE.shop, y: 330 };
      tween(260, (q) => { mine.lamp = q; }, out);
      tell(line);
      await tween(420, (q) => { mine.hop = Math.sin(q * Math.PI) * 26; }, linear);
      c.mouth = 'happy';
      mine.phase = 'shop';
    }
    alleyHot();
    if (had) $('button', alley.hot).focus({ preventScroll: true });
    say.textContent = $(`[data-after="${line}"]`).textContent;
  }

  function dragHim(b) {
    let start = null, moved = false;
    b.addEventListener('pointerdown', (e) => {
      if (e.button || lane.phase !== 'shop') return;
      const p = alley.point(e);
      start = { x: p.x - lane.x, y: p.y + lane.hop, x0: p.x, y0: p.y };
      moved = false;
      b.setPointerCapture(e.pointerId);
    });
    b.addEventListener('pointermove', (e) => {
      if (!start || lane.phase !== 'shop') return;
      const p = alley.point(e);
      if (!moved && Math.hypot(p.x - start.x0, p.y - start.y0) < 8) return;
      moved = lane.held = true;
      const was = lane.x;
      lane.x = clamp(p.x - start.x, 50, 640);
      lane.hop = clamp(start.y - p.y, 0, 210);
      lane.tilt = clamp(lane.tilt + (lane.x - was) * 0.006, -0.3, 0.3);
      lane.coon.mouth = lane.x > LANE.near ? 'happy' : 'open';
      stir(alley);
    });
    const drop = () => {
      if (!start) return;
      start = null;
      if (!moved || lane.phase !== 'shop') return;
      const mine = lane, { x, hop, tilt } = mine;
      mine.held = false;
      mine.coon.mouth = 'happy';
      if (x > LANE.near) { goIn(); return; }
      tween(360, (q) => { if (mine.held || mine.phase !== 'shop') return; mine.x = mix(x, LANE.home, q); mine.hop = hop * (1 - q); mine.tilt = tilt * (1 - q); }, out);
    };
    b.addEventListener('pointerup', drop);
    b.addEventListener('pointercancel', drop);
    b.addEventListener('click', () => { if (!moved) goIn(); });
  }

  async function goIn() {
    if (lane.phase !== 'shop') return;
    const mine = lane, c = mine.coon, { x: from, hop, tilt } = mine, hops = Math.max(1, Math.round((LANE.door - from) / 76));
    mine.phase = 'gone';
    await tween(140, (q) => { mine.hop = hop * (1 - q); mine.tilt = tilt * (1 - q); }, (q) => q * q);
    await tween(300 * hops, (q) => {
      mine.x = mix(from, LANE.door, q);
      mine.hop = Math.abs(Math.sin(q * Math.PI * hops)) * 34;
      c.sq = (1 - Math.abs(Math.sin(q * Math.PI * hops))) * 0.07;
    }, linear);
    c.sq = 0;
    alley.view.classList.add('away');
    bakery.view.classList.remove('away');
    now.entered = true;
    if (bakery.pieces.rest) arrive();
    bakeryHot();
    const had = alley.hot.contains(document.activeElement);
    alley.hot.textContent = '';
    unlock('inside', { focus: false });
    say.textContent = $('[data-after="inside"]').textContent;
    if (had) $('.ck-pickme').focus({ preventScroll: true });
  }

  function alleyHot() {
    rest();
    alley.hot.textContent = '';
    if (lane.phase === 'shop') dragHim(alley.spot('ck-grab', LANE.home - 76, 268, 152, 196, 'Take him to the bakery'));
    else alley.spot('ck-pickme', LANE.bin - 84, 286, 168, 180, 'Look in the trash can', rummage);
    stir(alley);
  }

  // bakery

  const COON = { x: 110, y: 116, k: 0.74 };
  const PAWS = { x: COON.x + 308 * COON.k, y: COON.y + 326 * COON.k };
  const BAG = { moon: 104, star: 576 }, BASE = 438;
  const CLOUD = { moon: 122, star: 558, y: 122, k: 1.14 };
  const NAMES = { moon: 'Moon bag', star: 'Star bag' };
  const LOOSE = COON.k * COOKIE;
  const SPOKEN = {
    two: 'It stays shut. You imagine two cookies in it.', crumbs: 'It stays shut. You imagine crumbs in it.', hat: 'It stays shut. You imagine a very small hat in it.',
  };
  const THOUGHTS = ['two', 'crumbs', 'none'];
  const TRAIL = '<path class="c" data-dash="5 8" stroke-width="4" d="M 4 -154 C 20 -178 -14 -204 3 -236"/>';
  const inside = (what) => use(what) + (what === 'two' ? use('ghost-' + (now.other || 'star')) : '');

  let now;
  const bakery = new Scene('bakery', {
    wide: [680, 520],
    first: 11,
    pieces: () => [
      ['room', use('room')], ['counter', use('counter')],
      ['bag-moon', use('bag', 'moon')], ['bag-star', use('bag', 'star')],
      ...['tail', 'body', 'feet', 'head', 'eyes', 'smile', 'rest'].map((n) => [n, use(n), COON.k]),
      ['open-moon', use('open', 'moon')], ['open-star', use('open', 'star')],
      ['cookie-moon', use('cookie', 'baked-moon'), LOOSE], ['cookie-star', use('cookie', 'baked-star'), LOOSE],
      ...['pleaseL', 'pleaseR', 'shut', 'happy', 'chew', 'holdarms', 'holdpaws', 'crumb'].map((n) => [n, use(n), COON.k]),
      ['open', use('open-mouth'), COON.k],
      ['bitten-moon', use('bitten', 'baked-moon'), LOOSE], ['bitten-star', use('bitten', 'baked-star'), LOOSE],
    ],
    fresh: () => (now = {
      phase: 'choose',
      entered: false,
      pick: null, other: null,
      drop: {},
      bags: { moon: { open: false, sx: 1, sy: 1, r: 0, up: 0, dx: 0 }, star: { open: false, sx: 1, sy: 1, r: 0, up: 0, dx: 0 } },
      cookie: { show: false, x: 0, y: 0, r: 0, k: 1, held: false, bitten: false },
      coon: raccoon(),
      bits: [],
      look: null, lookAt: 0, glance: 0, turn: 0,
      thought: 'none', wanted: 'none', open: 0, trail: 0, fold: 0, live: null, rub: null, smudge: null,
      shakes: 0, swings: 0,
    }),
    built() {
      now.live = null;
      if (now.entered && !now.drop.room) arrive();
    },
    step(t) {
      let look = now.look;
      if (t - now.lookAt > 2600 && now.phase === 'choose') {
        if (t > now.glance) { now.glance = t + 1300; now.turn = (now.turn + 1) % 4; }
        look = [{ x: BAG.moon, y: 380 }, { x: 340, y: 230 }, { x: BAG.star, y: 380 }, { x: 340, y: 230 }][now.turn];
      }
      for (const kind of ['moon', 'star']) {
        const mine = now.phase === 'choose' ? (now.drop.coon || 0) === 1 : now.phase === 'fed' && kind === now.other && asking('bag') && !now.shaking;
        now.bags[kind].j = mine ? rattle(t, kind === 'star' && now.phase === 'choose' ? 750 : 0) * 0.07 : 0;
      }
      alive(now.coon, t, look, { x: 350, y: 255 });
      if (now.phase === 'choose' || now.phase === 'offer') nod(now.coon);
    },
    paint: paintBakery,
  });
  const imagine = make('span', 'ck-imagine', 'imagine');
  imagine.setAttribute('aria-hidden', 'true');
  bakery.view.append(imagine);

  function landing(name, paint, cx = 340, cy = 260) {
    const t = now.drop[name] || 0;
    if (!t) return;
    if (t === 1) { paint(); return; }
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 2);
    ctx.translate(cx, cy - (1 - t) * 60);
    ctx.scale(1 + (1 - t) * 0.12, 1 + (1 - t) * 0.12);
    ctx.rotate((1 - t) * 0.08);
    ctx.translate(-cx, -cy);
    paint();
    ctx.restore();
  }

  function paintBakery(s, t) {
    const { cookie } = s;
    const loose = () => cookie.show && at(cookie.x, cookie.y, { r: cookie.r, sx: LOOSE * cookie.k }, () => piece('cookie-' + s.pick));
    landing('room', () => piece('room'));
    landing('counter', () => piece('counter'), 340, 470);
    for (const kind of ['moon', 'star']) {
      const b = s.bags[kind];
      landing('bag-' + kind, () => at(BAG[kind] + b.dx, BASE - b.up, { ...b, r: b.r + (b.j || 0) }, () => piece((b.open ? 'open-' : 'bag-') + kind)), BAG[kind], BASE - 60);
    }
    landing('coon', () => paintRaccoon(s.coon, t, { ...COON, holding: cookie.held && (cookie.bitten ? 'bitten-' : 'cookie-') + s.pick }), 340, 300);
    if (!cookie.held) loose();
    for (const b of s.bits) at(b.x, b.y, { r: b.r, sx: b.k, a: b.a }, () => { ctx.translate(-402, -246); piece('crumb'); });
    paintThought(s, t);
  }

  function paintThought(s, t) {
    if (!s.other || (!s.open && !s.trail)) return;
    const x = CLOUD[s.other], f = s.fold;
    if (s.trail) at(BAG[s.other], BASE, { a: 1 - f }, () => blit(s.trail < 1 ? s.trailLive : bakery.shaky('trail', TRAIL, 1, t)));
    if (!s.open) return;
    at(mix(x, BAG[s.other], f), mix(CLOUD.y, BASE - 140, f), { sx: CLOUD.k * (1 - f), a: 1 - f * f }, () => {
      blit(s.open < 1 ? s.cloudLive : bakery.shaky('cloud', use('cloud'), CLOUD.k, t));
      if (s.smudge) at(5, 3, { a: 0.09, sx: 1.03 }, () => blit(s.smudge));
      if (s.rub) blit(s.rub);
      else if (s.live) blit(s.live);
      else if (s.thought !== 'none') blit(bakery.shaky(s.thought, inside(s.thought), CLOUD.k, t));
    });
  }

  function lookAt(x, y) {
    now.look = { x, y };
    now.lookAt = performance.now();
  }
  el.addEventListener('pointermove', (e) => {
    if (!on || e.pointerType !== 'mouse' || (now.phase !== 'choose' && now.phase !== 'offer')) return;
    const p = bakery.point(e);
    lookAt(p.x, p.y);
  });

  function arrive() {
    const mine = now;
    ['room', 'counter', 'bag-moon', 'bag-star', 'coon'].forEach((name, i) => {
      mine.drop[name] = 0.001;
      if (calm.matches) { mine.drop[name] = 1; return; }
      wait(i < 2 ? i * 90 : i < 4 ? 260 : 420).then(() => tween(420, (q) => { mine.drop[name] = Math.max(0.001, q); }, out)).then(() => {
        if (name === 'coon') tween(380, (q) => { mine.coon.sq = 0.1 * Math.sin(q * Math.PI * 2) * (1 - q); }, linear);
      });
    });
  }

  async function pick(kind) {
    if (now.phase !== 'choose') return;
    now.phase = 'opening';
    now.pick = picked = kind;
    now.other = kind === 'moon' ? 'star' : 'moon';
    imagine.style.left = bakery.left(now.other === 'star' ? 640 : 40);
    imagine.style.top = bakery.top(212);
    bakeryHot();
    lookAt(BAG[kind], 330);
    const b = now.bags[kind], { cookie, coon } = now;
    await bakery.whole;
    await tween(170, (q) => { b.sy = 1 - 0.12 * q; b.sx = 1 + 0.06 * q; }, out);
    await tween(140, (q) => { b.sy = 0.88 + 0.22 * q; b.sx = 1.06 - 0.1 * q; }, out);
    b.open = true;
    tween(420, (q) => { b.sy = 1.1 - 0.1 * q; b.sx = 0.96 + 0.04 * q; }, spring);
    const from = { x: BAG[kind], y: BASE - 118 }, to = { x: kind === 'moon' ? 208 : 472, y: 420 };
    cookie.show = true;
    coon.mouth = 'open';
    unlock('opened', { focus: false });
    await tween(700, (q) => {
      cookie.x = mix(from.x, to.x, q);
      cookie.y = mix(from.y, to.y, q) - Math.sin(q * Math.PI) * 120;
      cookie.r = (kind === 'moon' ? 1 : -1) * (q - 1) * 3;
      cookie.k = mix(0.7, 1, Math.min(1, q * 2));
      lookAt(cookie.x, cookie.y);
    }, linear);
    tween(260, (q) => { cookie.k = 1 - 0.1 * Math.sin(q * Math.PI); }, linear);
    now.phase = 'offer';
    coon.mouth = 'smile';
    coon.pose = 'please';
    tween(260, (q) => { coon.please = q; }, out);
    bakeryHot();
    tell('opened');
    say.textContent = 'One cookie rolls out.';
    $('.ck-grab').focus({ preventScroll: true });
    beckon();
  }

  async function beckon() {
    const mine = now;
    if (calm.matches) return;
    await wait(1600);
    while (!calm.matches && mine === now && mine.phase === 'offer') {
      if (!mine.dragging) await tween(620, (q) => { mine.cookie.r = Math.sin(q * Math.PI * 4) * 0.22 * (1 - q); }, linear);
      await wait(1700);
    }
  }

  async function feed() {
    if (now.phase !== 'offer') return;
    now.phase = 'eating';
    bakeryHot();
    const { cookie, coon } = now, from = { x: cookie.x, y: cookie.y };
    coon.mouth = 'open';
    const d = Math.hypot(PAWS.x - from.x, PAWS.y - from.y);
    await tween(clamp(d * 3.4, 160, 560), (q) => {
      cookie.x = mix(from.x, PAWS.x, q);
      cookie.y = mix(from.y, PAWS.y, q) - Math.sin(q * Math.PI) * Math.min(50, d / 3);
      lookAt(cookie.x, cookie.y + 60);
    }, inOut);
    cookie.held = true;
    coon.pose = 'hold';
    coon.lift = 0;
    await wait(340);
    await tween(260, (q) => { coon.hy = 15 * q; coon.lift = -10 * q; }, out);
    cookie.bitten = true;
    coon.mouth = 'chew';
    coon.eyes = 'shut';
    unlock('bite', { focus: false });
    if (!calm.matches) crumbsFly();
    await tween(240, (q) => { coon.hy = 15 * (1 - q); coon.lift = -10 * (1 - q); }, out);
    tween(300, (q) => { coon.crumb = q; }, spring);
    if (!calm.matches) {
      for (let i = 0; i < 5; i++) {
        coon.mouth = i % 2 ? 'chew' : 'smile';
        await tween(210, (q) => { coon.hy = 3.5 * Math.sin(q * Math.PI); coon.sq = 0.012 * Math.sin(q * Math.PI); }, linear);
      }
    }
    coon.mouth = 'happy';
    coon.hx = coon.hr = coon.ex = coon.ey = 0;
    tween(700, (q) => { coon.hr = -0.035 * out(q); coon.sq = 0.03 * Math.sin(q * Math.PI * 2) * (1 - q); }, linear);
    now.phase = 'fed';
    bakeryHot();
    unlock('fed', { focus: false, show: false });
    reach('bag');
    $('.ck-find').focus({ preventScroll: true });
    layout();
    const hint = task('bag'), style = getComputedStyle(hint);
    const tail = hint.offsetHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const below = lineTop(hint) + tail + Math.min(90, sheet.clientHeight * 0.1) - sheet.clientHeight;
    if (below > 0) sheet.scrollBy({ top: below, behavior: calm.matches ? 'auto' : 'smooth' });
  }

  function crumbsFly() {
    const mine = now;
    for (let i = 0; i < 7; i++) {
      const b = { x: PAWS.x + 14, y: PAWS.y - 26, r: 0, k: 0.3 + Math.random() * 0.4, a: 1 };
      const vx = (Math.random() - 0.3) * 120, vy = -40 - Math.random() * 70, spin = (Math.random() - 0.5) * 7;
      mine.bits.push(b);
      tween(620 + Math.random() * 260, (q) => {
        b.x = PAWS.x + 14 + vx * q;
        b.y = PAWS.y - 26 + vy * q + 190 * q * q;
        b.r = spin * q;
        b.a = 1 - Math.max(0, q - 0.75) * 4;
      }, linear).then(() => { mine.bits = mine.bits.filter((x) => x !== b); });
    }
  }

  function shake() {
    if (now.phase !== 'fed') return;
    now.swings = 0;
    now.deaf = performance.now() + (calm.matches ? 0 : 1300);
    let next;
    do next = ['two', 'crumbs', 'hat'][now.shakes++ % 3]; while (next === now.wanted);
    const seen = think(next);
    say.textContent = SPOKEN[next];
    const mine = now, turn = now.shakes;
    if (turn < 3) seen.then(() => { if (mine.shakes === turn) task('bag').textContent = turn === 1 ? 'It’s still shut. What else could be in there? Shake it again.' : 'One more time.'; });
    if (turn === 3) seen.then(() => finish('bag', { text: 'That’s three guesses.', show: false }));
  }
  const SWINGS = 6;
  function swing(n = 1) {
    if (performance.now() < (now.deaf || 0)) return;
    now.swings += n;
    if (now.swings >= SWINGS) shake();
  }
  function jiggle(ms = 460) {
    const b = now.bags[now.other];
    return tween(ms, (q) => { b.dx = Math.sin(q * Math.PI * 6) * 13 * (1 - q); b.r = Math.sin(q * Math.PI * 6) * 0.09 * (1 - q); b.up = Math.sin(q * Math.PI) * 9; }, linear);
  }

  let thinking = false, thought = null;
  function think(what) {
    now.wanted = what;
    if (now.phase !== 'fed') return null;
    if (!thinking) thought = picture();
    return thought;
  }
  async function picture() {
    thinking = true;
    const mine = now;
    const cut = (src, k) => art.cut(src, bakery.k * k, { dpr: bakery.dpr, live: true });
    while (mine.thought !== mine.wanted) {
      const to = mine.wanted;
      const late = () => mine.wanted !== to;
      if (to === 'none') {
        await tween(420, (q) => { mine.fold = q; imagine.style.opacity = 1 - q; }, inOut, late);
        Object.assign(mine, { thought: 'none', open: 0, trail: 0, fold: 0, smudge: null, live: null });
        continue;
      }
      if (!mine.open) {
        mine.trailLive = cut(TRAIL, 1);
        mine.cloudLive = cut(use('cloud'), CLOUD.k);
        await tween(340, (q) => { mine.trail = Math.max(0.01, q); mine.trailLive.draw(q); }, linear, late);
        await tween(520, (q) => { mine.open = Math.max(0.01, q); mine.cloudLive.draw(q); imagine.style.opacity = q; }, linear, late);
        mine.trail = mine.open = 1;
      } else if (mine.thought !== 'none') {
        await rubOut(mine, late);
        mine.thought = 'none';
      }
      const live = cut(inside(to), CLOUD.k);
      mine.live = live;
      await tween(620, (q) => live.draw(q), linear, late);
      mine.thought = to;
      mine.live = null;
    }
    thinking = false;
    stir(bakery);
  }

  async function rubOut(mine, late) {
    const from = bakery.shaky(mine.thought, inside(mine.thought), CLOUD.k, 0), z = zigzag(from, 9, true);
    mine.rub = z;
    await tween(400, z.to, linear, late);
    mine.smudge = from;
    mine.rub = null;
  }

  function zigzag(from, turns, rub = false) {
    const { width: w, height: h } = from.canvas;
    const sheetOf = () => Object.assign(document.createElement('canvas'), { width: w, height: h });
    const c = sheetOf(), g = c.getContext('2d'), p = rub ? null : sheetOf(), pen = rub ? g : p.getContext('2d');
    if (rub) { g.drawImage(from.canvas, 0, 0); g.globalCompositeOperation = 'destination-out'; }
    pen.lineCap = pen.lineJoin = 'round';
    pen.lineWidth = Math.max(h * 0.36, (w / turns) * 2.1);
    const N = 90, spot = (q) => [(q * 1.15 - 0.07) * w, h * (0.5 - 0.42 * Math.cos(q * Math.PI * turns))];
    let done = 0;
    return {
      canvas: c, x: from.x, y: from.y, w: from.w, h: from.h,
      to(q) {
        const to = Math.floor(q * N);
        pen.beginPath();
        pen.moveTo(...spot(done / N));
        for (let i = done; i <= to; i++) pen.lineTo(...spot(i / N));
        pen.stroke();
        done = to;
        if (rub) return;
        g.globalCompositeOperation = 'copy';
        g.drawImage(p, 0, 0);
        g.globalCompositeOperation = 'source-in';
        g.drawImage(from.canvas, 0, 0);
      },
      tip(q) { const [x, y] = spot(q); return [from.x + (x / w) * from.w, from.y + (y / h) * from.h]; },
    };
  }

  function bakeryHot() {
    rest();
    const { phase } = now, s = bakery;
    s.hot.textContent = '';
    if (!now.entered) return;
    if (phase === 'choose') {
      for (const kind of ['moon', 'star']) {
        const b = s.spot('ck-pickme', BAG[kind] - 66, 284, 132, 204, NAMES[kind], () => pick(kind));
        b.append(make('span', 'ck-label', NAMES[kind]));
        const look = () => lookAt(BAG[kind], 380);
        b.addEventListener('focus', look);
        b.addEventListener('pointerdown', look);
      }
    } else if (phase === 'offer') {
      dragCookie(s.spot('ck-grab', now.cookie.x - 46, now.cookie.y - 46, 92, 92, 'Give him the cookie'));
    } else if (phase === 'fed') {
      dragBag(s.spot('ck-find', BAG[now.other] - 58, 292, 116, 146, 'Shake the other bag'));
    }
    stir(s);
  }

  function dragCookie(b) {
    let start = null, moved = false;
    const near = () => Math.hypot(now.cookie.x - PAWS.x, now.cookie.y - PAWS.y + 40) < 130;
    b.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      start = bakery.point(e);
      moved = false;
      b.setPointerCapture(e.pointerId);
    });
    b.addEventListener('pointermove', (e) => {
      if (!start || now.phase !== 'offer') return;
      const p = bakery.point(e);
      if (!moved && Math.hypot(p.x - start.x, p.y - start.y) < 8) return;
      moved = now.dragging = true;
      now.cookie.r = 0;
      now.cookie.x = clamp(p.x, 20, 660);
      now.cookie.y = clamp(p.y, 20, 500);
      now.coon.mouth = near() ? 'open' : 'smile';
      lookAt(p.x, p.y);
      stir(bakery);
    });
    const drop = () => {
      if (!start) return;
      start = null;
      now.dragging = false;
      if (!moved) return;
      if (near()) { feed(); return; }
      const { cookie } = now, from = { x: cookie.x, y: cookie.y }, home = { x: now.pick === 'moon' ? 208 : 472, y: 420 };
      tween(320, (q) => { cookie.x = mix(from.x, home.x, q); cookie.y = mix(from.y, home.y, q); }, out);
    };
    b.addEventListener('pointerup', drop);
    b.addEventListener('pointercancel', drop);
    b.addEventListener('click', () => { if (!moved) feed(); });
  }

  function dragBag(b) {
    let from = null, turn, way, moved, last;
    b.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      from = turn = last = bakery.point(e);
      way = null;
      moved = false;
      b.setPointerCapture(e.pointerId);
    });
    b.addEventListener('pointermove', (e) => {
      if (!from) return;
      const p = bakery.point(e), bag = now.bags[now.other];
      if (!moved && Math.hypot(p.x - from.x, p.y - from.y) < 6) return;
      moved = now.shaking = true;
      rest();
      bag.dx = clamp(p.x - from.x, -80, 80);
      bag.up = clamp(from.y - p.y + 8, 0, 90);
      bag.r = clamp(bag.r * 0.75 + (p.x - last.x) * 0.008, -0.24, 0.24);
      last = p;
      const x = p.x - turn.x, y = p.y - turn.y, far = Math.hypot(x, y), on = way ? x * way.x + y * way.y : -far;
      if (on > 0) turn = p;
      else if (far > 20 && on < -far / 2) { way = { x: x / far, y: y / far }; turn = p; swing(); }
      stir(bakery);
    });
    const drop = () => {
      if (!from) return;
      from = null;
      if (!moved) return;
      const mine = now, bag = mine.bags[mine.other], { dx, r, up } = bag;
      tween(300, (q) => { bag.dx = dx * (1 - q); bag.r = r * (1 - q); bag.up = up * (1 - q); }, out).then(() => { mine.shaking = false; });
    };
    b.addEventListener('pointerup', drop);
    b.addEventListener('pointercancel', drop);
    b.addEventListener('click', (e) => {
      if (moved) { moved = false; return; }
      jiggle();
      swing(e.detail ? SWINGS / 2 : SWINGS);
    });
  }

  // compare
  const compare = new Scene('compare', {
    wide: [1000, 520], slim: [620, 520],
    pieces: () => [
      ['sheet', use(small.matches ? 'sheet-small' : 'sheet')],
      ['track', use('track'), small.matches ? 1 : 1.45],
      ...puppet(0.6, { poses: ['please'], faces: ['uneasy', 'happy', 'open'] }),
      ['bitten-moon', use('bitten', 'baked-moon'), 0.74], ['bitten-star', use('bitten', 'baked-star'), 0.74],
      ['who', `<g transform="scale(-1 1)">${use('crayon-blue')}</g>`, 0.8],
      ['arrow', '<path class="c" stroke="#e0962a" data-press="1" stroke-width="7" d="M -18 0 L 18 0 M 5 -12 L 18 0 L 5 13"/>'],
    ],
    fresh: () => ({
      who: { seen: 0, x: 0, y: 0, hat: 0, more: 0, hatLive: null, moreLive: null },
      u: 0.5, shown: 0.5, x: 0.5, coon: Object.assign(raccoon(), { pose: 'please', please: 1 }), been: {},
    }),
    step(t, dt) {
      const s = this.state, c = s.coon;
      const was = s.shown;
      s.shown += (s.u - s.shown) * (calm.matches ? 1 : Math.min(1, dt / 60));
      s.x += (s.shown - s.x) * (calm.matches ? 1 : Math.min(1, dt / 210));
      c.mouth = s.shown < 0.3 ? 'uneasy' : s.shown > 0.7 ? 'happy' : 'open';
      const at0 = sides(), x = mix(at0.from, at0.to, s.shown);
      const drawing = s.who.seen === 1 || s.who.seen === 2;
      if (drawing) c.mouth = 'open';
      const look = drawing ? s.who : s.shown < 0.3 ? { x: x - 90, y: 80 } : { x, y: 190 };
      alive(c, t, look, { x: mix(at0.from, at0.to, mix(0.5, s.x, 0.75)), y: 400 });
      nod(c);
      return Math.abs(was - s.shown) > 0.0005 || Math.abs(s.x - s.shown) > 0.002;
    },
    paint: paintCompare,
    built() { slide.style.setProperty('--thumb', (100 / this.W) * this.view.clientWidth + 'px'); placeSlide(); },
  });
  const says = make('span', 'ck-says', 'one cookie');
  says.setAttribute('aria-hidden', 'true');
  const slide = document.createElement('input');
  Object.assign(slide, { type: 'range', min: 0, max: 100, value: 50, className: 'ck-slide' });
  slide.setAttribute('aria-label', 'His cookie, between something better and something worse');
  compare.view.append(says, slide);

  function sides() {
    return small.matches ? { from: 140, to: 492, y: 186, big: 0.78, ring: 86 } : { from: 236, to: 778, y: 196, big: 1.1, ring: 116 };
  }
  function placeSlide() {
    const g = sides();
    slide.style.left = compare.left(g.from - 50);
    slide.style.width = ((g.to - g.from + 100) / compare.W) * 100 + '%';
    slide.style.top = compare.top(g.y - 0.13 * compare.H);
    said();
  }
  const word = (u) => (u < 0.3 ? 'only one' : u > 0.7 ? 'a whole one' : 'one cookie');
  function said() {
    const s = compare.state, g = sides();
    const w = word(s.u);
    says.textContent = w;
    says.style.left = compare.left(s.u < 0.3 ? g.from + g.ring + 60 * g.big + 62 : mix(g.from, g.to, s.u));
    says.style.top = compare.top(g.y + (s.u < 0.3 ? -14 : s.u > 0.7 ? 92 : 62));
    slide.setAttribute('aria-valuetext', { 'only one': 'next to huge imagined cookies: only one', 'a whole one': 'next to imagined crumbs: a whole one', 'one cookie': 'one cookie' }[w]);
  }
  function visit() {
    const { been, u } = compare.state;
    if (u < 0.2) been.better = true;
    if (u > 0.8) been.worse = true;
    if (!asking('sides') || !(been.better || been.worse)) return;
    if (been.better && been.worse) wait(250).then(() => finish('sides', { text: 'That’s both sides.', show: false }));
    else task('sides').textContent = 'Now slide it all the way to the other side.';
  }
  slide.addEventListener('input', () => {
    sliding++;
    says.style.opacity = 1;
    compare.state.u = slide.value / 100;
    visit();
    said();
    stir(compare);
  });
  slide.addEventListener('focus', () => compare.view.classList.toggle('ck-ringed', slide.matches(':focus-visible')));
  slide.addEventListener('blur', () => compare.view.classList.remove('ck-ringed'));

  function paintCompare(s, t) {
    const g = sides(), x = mix(g.from, g.to, s.shown);
    piece('sheet');
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const k = 0.6, rx = mix(g.from, g.to, mix(0.5, s.x, 0.75));
    paintRaccoon(s.coon, t, { x: rx - 308 * k, y: 316, k });
    ctx.restore();
    at(g.from - 40, g.y + 40, { sx: (g.to - g.from + 80) / 410, sy: 1 }, () => piece('track'));
    const near = (v) => clamp(1 - v / 0.42, 0, 1);
    const better = near(s.shown), worse = near(1 - s.shown);
    ctx.save();
    [[-1, -0.08], [-0.42, -0.98], [0.62, -0.86], [1.02, 0.12], [0.36, 0.98], [-0.66, 0.84]].forEach(([dx, dy], i) => {
      const grow = 0.86 + 0.14 * out(better);
      at(g.from + dx * g.ring, g.y + dy * g.ring, { sx: g.big * 0.9 * grow, r: i, a: 0.42 + 0.58 * better }, () => blit(compare.shaky('huge', use('huge'), g.big * 0.9, t + i * 97)));
    });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.4, d = 58 + (i % 3) * 7;
      at(g.to + Math.cos(a) * d, g.y + Math.sin(a) * d, { r: i * 1.3, sx: 1 + (i % 3) * 0.3, a: 0.55 + 0.5 * worse }, () => blit(compare.shaky('speck', use('speck'), 1, t + i * 131)));
    }
    ctx.restore();
    const yes = asking('sides'), nudge = yes && !slide.matches(':active') ? rattle(t) : 0;
    at(x + nudge * 7, g.y, { r: (x - g.from) / 37 + nudge * 0.12, sx: 0.74 }, () => {
      const off = Math.max(better, worse); // the bite makes it look off centre
      ctx.translate(9.9 * off, -5.5 * off);
      piece('bitten-' + picked);
    });
    if (yes) {
      const stuck = t - busy - STUCK, push = calm.matches || stuck < 0 ? 0 : 4 * Math.sin(stuck / 420);
      if (!s.been.better && s.shown > 0.2) at(x - 68 - push, g.y, { sx: -1, sy: 1 }, () => piece('arrow'));
      if (!s.been.worse && s.shown < 0.8) at(x + 68 + push, g.y, {}, () => piece('arrow'));
    }
    const { who } = s, m = doodle();
    if (who.hat) at(x, g.y - 50, { r: 0.08, sx: 1.25 }, () => blit(who.hat < 1 ? who.hatLive : compare.shaky('hat', use('hat'), 1.25, t)));
    if (who.more) at(m.x, m.y, { sx: 0.62 }, () => blit(who.more < 1 ? who.moreLive : compare.shaky('more', use('huge'), 0.62, t)));
    if (who.seen === 1 || who.seen === 2) at(who.x, who.y, { r: -0.95, sx: 0.8 }, () => { ctx.translate(80, 0); piece('who'); });
  }

  const doodle = () => { const g = sides(); return { x: mix(g.from, g.to, 0.5) + (small.matches ? 66 : 96), y: g.y - (small.matches ? 74 : 66) }; };
  async function drawn() {
    const { who } = compare.state;
    if (who.seen || !compare.k) return;
    who.seen = 1;
    slideTo(0.5);
    const g = sides(), m = doodle(), hx = mix(g.from, g.to, 0.5), hy = g.y - 50, caught = () => who.seen !== 1;
    who.hatLive = zigzag(compare.shaky('hat', use('hat'), 1.25, 0), 5);
    who.moreLive = zigzag(compare.shaky('more', use('huge'), 0.62, 0), 9);
    const follow = (z, k, q, x, y) => { const [a, b] = z.tip(q); who.x = x + a * k; who.y = y + b * k; };
    if (calm.matches) { who.hat = who.more = 1; who.x = m.x; who.y = m.y; stir(compare); return; }
    const go = async (z, k, x, y) => {
      const x0 = who.x, y0 = who.y, [a, b] = z.tip(0);
      await tween(300, (q) => { if (caught()) return; who.x = mix(x0, x + a * k, q); who.y = mix(y0, y + b * k, q); });
    };
    await tween(800, (q) => { if (caught()) return; who.x = mix(compare.W + 90, hx + 30, q); who.y = mix(40, hy - 20, q); });
    await go(who.hatLive, 1.25, hx, hy);
    await tween(700, (q) => { if (caught()) return; who.hat = Math.max(0.01, q); who.hatLive.to(q); follow(who.hatLive, 1.25, q, hx, hy); }, linear);
    await go(who.moreLive, 0.62, m.x, m.y);
    await tween(2000, (q) => { if (caught()) return; who.more = Math.max(0.01, q); who.moreLive.to(q); follow(who.moreLive, 0.62, q, m.x, m.y); }, linear);
  }
  async function caught() {
    const { who } = compare.state;
    if (who.seen > 1 || !compare.k) return;
    if (!who.seen) { const m = doodle(); who.x = m.x; who.y = m.y; }
    who.seen = 2;
    const { x, y } = who, end = compare.W + 130;
    if (!calm.matches) {
      await tween(180, (q) => { who.y = y - Math.sin(q * Math.PI) * 26; }, linear);
      await wait(650);
      await tween(620, (q) => { who.x = mix(x, end, q * q); who.y = y - Math.abs(Math.sin(q * Math.PI * 4)) * 20; }, linear);
    }
    who.seen = 3;
    stir(compare);
  }

  // flashlight

  const NAP = { x: 158, y: 166, k: 0.58 };
  const THINGS = [
    ['cookie', 337, 355, 44, 'cookie', 400, 340, 'the cookie'],
    ['nose', 350, 270, 46, 'fast asleep', 352, 176, 'a raccoon'],
    ['mine', 160, 350, 52, 'empty', 160, 278, 'an empty bag'],
    ['other', 536, 350, 52, 'still shut', 536, 270, 'a shut bag'],
    ['moon', 210, 104, 44, 'the moon', 178, 36, 'the moon'],
    ['jars', 506, 116, 60, 'flour, probably', 512, 46, 'some flour'],
    ['mouse', 98, 488, 44, 'not involved', 186, 484, 'a mouse'],
    ['crumb', 446, 402, 34, 'crumb', 452, 452, 'a crumb'],
  ];
  const CRAYON = { x: 634, y: 396 };
  const ALONG = Array.from({ length: 9 }, (_, i) => [CRAYON.x - 34 + i * 11, CRAYON.y + 4 - i * 1.1]);
  const BEAM = () => (small.matches ? 104 : 112);
  const mostly = (x, y) => ALONG.filter(([a, b]) => Math.hypot(x - a, y - b) < BEAM() * 0.76).length >= 7;
  const dark = new Scene('dark', {
    wide: [904, 530, -112], slim: [680, 530, 0],
    pieces: () => [
      ['wall', use('dark-wall')], ['night-moon', use('night-moon')], ['shelf', use('dark-shelf')],
      ...(small.matches ? [] : [['apron', use('apron')], ['broom', use('broom')]]),
      ['table', use('dark-table')], ['mouse', use('mouse')], ['zzz', use('zzz')],
      ...['moon', 'star'].flatMap((n) => [['bag-' + n, use('bag', n), 0.84], ['open-' + n, use('open', n), 0.84]]),
      ['crayon', use('crayon-blue') + `<g transform="translate(0 1)">${use('nick')}</g>`, 0.72], ['runner', use('crayon-blue'), 0.72],
      ...puppet(NAP.k, { poses: ['hold'], faces: ['shut'], extra: ['wrap', 'crumb'], body: ['body', 'feet'], cookie: true }),
    ],
    fresh: () => ({
      dark: 0, out: false, runs: null, looking: 0,
      x: 340, y: 250, tx: 340, ty: 250, held: false, dwell: {}, found: [], done: false,
      coon: Object.assign(raccoon(), { pose: 'hold', eyes: 'shut', wrap: 1 }),
    }),
    step(t, dt) {
      const s = this.state;
      if (!s.dark) return false;
      if (!s.held && !calm.matches) {
        s.tx = 340 + Math.sin(t / 1900) * 210;
        s.ty = 300 + Math.sin(t / 1300) * 90;
      }
      if (asking('crayon')) s.looking += dt;
      const e = calm.matches ? 1 : Math.min(1, dt / 45), x = s.x, y = s.y;
      s.x += (s.tx - s.x) * e;
      s.y += (s.ty - s.y) * e;
      if (s.held && !s.done && s.dark === 1) {
        for (const [key, tx, ty, r] of [...THINGS, ['crayon']]) {
          const lit = key === 'crayon' ? mostly(s.x, s.y) : Math.hypot(s.x - tx, s.y - ty) < r;
          s.dwell[key] = lit ? (s.dwell[key] || 0) + dt : 0;
          if (lit && (calm.matches || s.dwell[key] > (key === 'crayon' ? 320 : 240))) find(key);
        }
      }
      return Math.hypot(s.x - x, s.y - y) > 0.05;
    },
    paint: paintDark,
    built: () => { if (dark.hotFor !== dark.W) darkHot(); },
  });
  const shade = document.createElement('canvas');
  const LOST = 40000;

  function paintDark(s, t) {
    const other = picked === 'moon' ? 'star' : 'moon';
    piece('wall');
    piece('night-moon');
    piece('shelf');
    piece('apron');
    piece('broom');
    piece('table');
    piece('mouse');
    at(160, 412, { sx: 0.84 }, () => piece('open-' + picked));
    if (s.runs) at(s.runs.x, s.runs.y, { r: s.runs.r, sx: 0.72 }, () => piece(s.dark === 1 || s.done ? 'crayon' : 'runner'));
    at(536, 412, { sx: 0.84 }, () => piece('bag-' + other));
    at(446 - 402, 402 - 246, {}, () => piece('crumb'));
    paintRaccoon(s.coon, t, { ...NAP, holding: 'bitten-' + picked });
    at(430, 214 - (calm.matches ? 0 : Math.sin(t / 700) * 5), {}, () => piece('zzz'));
    if (!s.dark) return;
    const c = dark.canvas, g = shade.getContext('2d'), k = dark.k / 2;
    const w = Math.ceil(c.width / 2), h = Math.ceil(c.height / 2);
    if (shade.width !== w || shade.height !== h) { shade.width = w; shade.height = h; }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'copy';
    g.fillStyle = `rgba(17, 26, 70, ${0.94 * s.dark})`;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    const lx = (s.x - dark.X + dark.W * PAD) * k, ly = (s.y + dark.H * PAD) * k, r = BEAM() * k;
    const beam = g.createRadialGradient(lx, ly, r * 0.2, lx, ly, r);
    beam.addColorStop(0, 'rgba(0,0,0,1)');
    beam.addColorStop(0.72, 'rgba(0,0,0,.97)');
    beam.addColorStop(0.86, 'rgba(0,0,0,.5)');
    beam.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = beam;
    g.fillRect(0, 0, w, h);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.drawImage(shade, 0, 0, c.width, c.height);
    const X = lx * 2, Y = ly * 2, warm = ctx.createRadialGradient(X, Y, 0, X, Y, r * 2);
    warm.addColorStop(0, `rgba(255, 224, 140, ${0.3 * s.dark})`);
    warm.addColorStop(0.8, `rgba(255, 224, 140, ${0.16 * s.dark})`);
    warm.addColorStop(1, 'rgba(255, 224, 140, 0)');
    ctx.fillStyle = warm;
    ctx.fillRect(X - r * 2, Y - r * 2, r * 4, r * 4);
    ctx.restore();
    at(0, 0, { a: 0.75 * s.dark }, () => piece('night-moon'));
    const lost = s.looking - LOST;
    if (lost > 0 && !s.done) at(CRAYON.x, CRAYON.y - Math.abs(shiver(lost)) * 6, { r: -0.1 + shiver(lost) * 0.14, sx: 0.72, a: 0.32 * clamp(lost / 2500, 0, 1) }, () => piece('runner'));
  }

  const HIDDEN = { x: CRAYON.x, y: CRAYON.y, r: -0.1 };
  async function lightsOut() {
    const s = dark.state;
    if (s.out) return;
    s.out = true;
    await dark.whole;
    if (s !== dark.state) return;
    const from = dark.X - 70, r = s.runs = { ...HIDDEN, x: from };
    if (!calm.matches && dark.k) {
      await tween(1050, (q) => {
        r.x = mix(from, 338, q);
        r.y = HIDDEN.y - Math.abs(Math.sin(q * Math.PI * 5)) * 24;
        r.r = -0.1 + Math.sin(q * Math.PI * 12) * 0.12;
      }, linear);
      await wait(300);
    }
    if (!s.done) {
      dark.view.classList.remove('lit');
      await tween(110, (q) => { if (!s.done) s.dark = q; }, linear);
    }
    Object.assign(r, HIDDEN);
  }

  function shine(x, y) {
    const s = dark.state;
    lightsOut();
    s.held = true;
    s.tx = x;
    s.ty = y;
    stir(dark);
  }
  for (const type of ['pointermove', 'pointerdown']) {
    dark.view.addEventListener(type, (e) => {
      if (!on || dark.state.done || (type === 'pointermove' && !dark.state.dark)) return;
      const p = dark.point(e);
      shine(p.x, p.y);
    });
  }

  function darkHot() {
    dark.hotFor = dark.W;
    dark.hot.textContent = '';
    if (dark.state.done) return;
    for (const [key, x, y, r, , , , full] of [...THINGS, ['crayon', CRAYON.x + 14, CRAYON.y - 4, 40, '', 0, 0, 'something behind the shut bag']]) {
      const b = dark.spot('ck-look', x - r, y - r, r * 2, r * 2, 'Point the flashlight at ' + full, () => { shine(x, y); find(key); });
      b.addEventListener('focus', () => { if (b.matches(':focus-visible')) shine(x, y); });
    }
  }

  function find(key) {
    const s = dark.state;
    if (s.done || s.found.includes(key)) return;
    s.found.push(key);
    if (key === 'crayon') { lightsOn(); return; }
    const [, , , , label, lx, ly] = THINGS.find((x) => x[0] === key);
    dark.tag(label, small.matches ? { mouse: 226, crumb: 372, cookie: 412 }[key] || lx : lx, ly);
    const list = s.found.map((k) => THINGS.find((x) => x[0] === k)[7]);
    const out = $('.ck-found');
    out.textContent = `So far: ${list.join(', ')}. No crayon.`;
  }

  async function lightsOn() {
    const s = dark.state;
    if (s.done) return;
    s.done = true;
    if (!s.out) { s.out = true; s.runs = { ...HIDDEN }; }
    dark.tag('Nick’s crayon', CRAYON.x + 6, CRAYON.y + (small.matches ? 54 : -54), 'mine');
    const had = dark.hot.contains(document.activeElement);
    $('.ck-found').textContent = '';
    task('crayon').textContent = 'Found it!';
    await wait(900);
    dark.view.classList.add('lit');
    dark.hot.textContent = '';
    const was = s.dark;
    await tween(900, (q) => { s.dark = was * (1 - q); }, inOut);
    const r = s.runs;
    await tween(420, (q) => { r.x = mix(HIDDEN.x, 650, q); r.y = mix(HIDDEN.y, 401, q) - Math.sin(q * Math.PI) * 26; r.r = mix(HIDDEN.r, -0.03, q); }, linear);
    await wait(500);
    finish('crayon', { focus: had, show: false });
  }

  // bubbles
  const SEATS = {
    wide: {
      coon: [175, 500, 0.46, [150, 172, 1]], mouse: [345, 512, 0.95, [330, 298, 0.86]], baker: [745, 500, 0.82, [674, 130, 1]], moon: [905, 92, 1, [890, 242, 0.95]],
      table: [490, 500, 1], cookie: [490, 338, 0.76], you: [420, 112, 1.12],
    },
    slim: {
      coon: [104, 712, 0.42, [104, 432, 0.88]], mouse: [236, 724, 0.86, [310, 420, 0.88]], baker: [530, 712, 0.72, [516, 412, 0.88]], moon: [76, 112, 1, [212, 146, 0.9]],
      table: [352, 716, 0.86], cookie: [352, 572, 0.68], you: [452, 172, 1.3],
    },
  };
  const FOLKS = {
    coon: { name: 'the raccoon', feels: 'so happy', sees: 'a cookie with hearts around it' },
    mouse: { name: 'the mouse', feels: 'left out', sees: 'a cookie much bigger than a mouse' },
    baker: { name: 'the baker', feels: 'proud', sees: 'a first prize ribbon' },
    moon: { name: 'the moon', feels: 'less lonely', sees: 'a second moon' },
  };
  const seat = () => SEATS[small.matches ? 'slim' : 'wide'];
  const HEART = '<path class="c" stroke-width="6" d="M 0 34 C -56 -4 -40 -44 -10 -34 C -2 -31 1 -22 1 -16 C 5 -28 20 -42 38 -30 C 54 -14 32 14 0 34"/>';

  const party = new Scene('party', {
    wide: [1000, 540], slim: [620, 740],
    pieces: () => {
      const p = seat();
      return [
        ['room', use(small.matches ? 'party-small' : 'party')], ['string', use('string')], ['big-moon', use('big-moon')],
        ['table', use('table'), p.table[2]], ['bitten-moon', use('bitten', 'baked-moon'), p.cookie[2]], ['bitten-star', use('bitten', 'baked-star'), p.cookie[2]],
        ...['tail', 'body', 'arms', 'head'].map((n) => ['baker-' + n, use('baker-' + n), p.baker[2]]), ['mouse-2', use('mouse-2'), p.mouse[2]],
        ...puppet(p.coon[2], { poses: ['rest'], faces: ['happy', 'open'] }),
        ['crayon', `<g transform="scale(-1 1)">${use('crayon-blue')}</g><g transform="translate(21.5 1)">${use('nick')}</g>`, 0.8],
      ];
    },
    fresh: () => ({
      folks: Object.fromEntries(Object.keys(FOLKS).map((n) => [n, { open: 0, see: 0, hop: 0, j: 0, cloud: null, live: null }])),
      you: { open: 0, cloud: null, ink: [], line: null, tool: null },
      coon: raccoon(), look: null,
    }),
    step(t) {
      const s = this.state, p = seat();
      alive(s.coon, t, s.look || { x: p.cookie[0], y: p.cookie[1] }, { x: p.coon[0], y: p.coon[1] - 130 });
      nod(s.coon);
      Object.values(s.folks).forEach((f, i) => { f.j = asking('folks') && !f.open ? rattle(t, i * 260) : 0; });
    },
    paint: paintParty,
    built() {
      const s = this.state, moved = party.hotFor !== party.W;
      for (const f of Object.values(s.folks)) if (f.open) f.open = f.see = 1;
      if (s.you.open) s.you.open = 1;
      for (const i of s.you.ink) i.cut = art.cut(i.src, party.k, { dpr: party.dpr });
      if (moved) partyHot();
    },
  });

  const hop = (f, high) => tween(380, (q) => { f.hop = Math.sin(q * Math.PI) * high; }, linear);

  function paintParty(s, t) {
    const p = seat(), { folks } = s, still = calm.matches, sway = still ? 0 : Math.sin(t / 900);
    piece('room');
    at(p.moon[0], p.moon[1], { r: sway * 0.03 + folks.moon.j * 0.16 }, () => {
      ctx.translate(0, folks.moon.hop);
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      piece('string');
      ctx.restore();
      piece('big-moon');
    });
    shadow(p.coon[0], p.coon[1], 50, folks.coon.hop);
    paintRaccoon(s.coon, t, { x: p.coon[0] - 308 * p.coon[2], y: p.coon[1] - 434 * p.coon[2] - folks.coon.hop, k: p.coon[2], tilt: folks.coon.j * 0.09 });
    const [bx, by, bk] = p.baker, breath = still ? 0 : Math.sin(t / 900) * 0.01;
    shadow(bx, by + 6, 62, folks.baker.hop);
    at(bx, by - folks.baker.hop, { sx: bk, sy: bk * (1 + breath), r: folks.baker.j * 0.07 }, () => {
      about(66, -20, { r: sway * 0.06 }, () => piece('baker-tail'));
      piece('baker-body');
      at(0, breath * 100, {}, () => piece('baker-arms'));
      about(0, -116, { r: sway * 0.018 }, () => piece('baker-head'));
    });
    at(p.table[0], p.table[1], { sx: p.table[2] }, () => piece('table'));
    at(p.cookie[0], p.cookie[1], { sx: p.cookie[2] }, () => piece('bitten-' + picked));
    at(p.mouse[0], p.mouse[1] - folks.mouse.hop, { sx: p.mouse[2], sy: p.mouse[2] * (1 - breath), r: folks.mouse.j * 0.14 }, () => piece('mouse-2'));
    for (const n of Object.keys(FOLKS)) {
      const f = folks[n];
      if (!f.open) continue;
      const [x, y, k] = p[n][3];
      dots(n, t, f.open);
      at(x, y, { sx: k }, () => {
        blit(f.open < 1 ? f.cloud : party.shaky('cloud' + k, use('cloud'), k, t));
        if (f.see) at(3, 4, {}, () => blit(f.see < 1 ? f.live : party.shaky(n, use('see-' + n), k, t)));
      });
    }
    const { you } = s;
    if (!you.open) return;
    const [x, y, k] = p.you;
    at(x, y, { sx: k }, () => blit(you.open < 1 ? you.cloud : party.shaky('yours', use('cloud'), k, t)));
    for (const i of you.ink) at(x, y, {}, () => blit(i.cut));
    if (you.line) at(x, y, {}, () => {
      ctx.strokeStyle = '#1f45b5';
      ctx.lineWidth = 6;
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.beginPath();
      you.line.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)));
      ctx.stroke();
    });
    if (you.rub) at(x, y, {}, () => blit(you.rub));
    const show = asking('yours') && !you.ink.length && !you.line && !calm.matches ? clamp((t - busy - STUCK) / 400, 0, 1) : 0;
    const q = ((t - busy - STUCK) % 4200) / 1500, go = show && q < 1 ? q : 0;
    const tip = you.tool || { x: x + (go ? -34 + 68 * go : small.matches ? 76 : 56) * k, y: y + (go ? Math.sin(go * Math.PI * 6) * 17 : small.matches ? 20 : 34) * k };
    at(tip.x, tip.y, { sx: 0.8, r: small.matches ? 2.2 : 0.7, a: you.open }, () => { ctx.translate(82, 0); piece('crayon'); });
  }

  function dots(n, t, a) {
    const p = seat(), [x0, y0, k] = p[n], [x1, y1, k1] = p[n][3];
    const up = { coon: 372 * k, mouse: 118 * k, baker: 286 * k, moon: -42 }[n], side = small.matches && n === 'moon';
    const from = side ? [x0 + 40, y0 + 12] : [x0, y0 - up], to = side ? [x1 - 88 * k1, y1] : [x1, y1 + (n === 'moon' ? -50 : 70) * k1];
    for (const [q, r] of [[0.3, 0.7], [0.72, 1.1]]) at(mix(from[0], to[0], q), mix(from[1], to[1], q), { sx: r, a }, () => blit(party.shaky('dot', use('speck'), 1, t + q * 300)));
  }

  async function ask(n, quiet) {
    const s = party.state, f = s.folks[n];
    if (!party.k) await party.whole;
    if (s !== party.state) return;
    hop(f, 22);
    s.look = { x: seat()[n][3][0], y: seat()[n][3][1] };
    if (!quiet) say.textContent = `${FOLKS[n].name[0].toUpperCase() + FOLKS[n].name.slice(1)} sees ${FOLKS[n].sees} and feels ${FOLKS[n].feels}.`;
    if (f.open) return;
    if (n === 'coon') s.coon.mouth = 'happy';
    const b = $(`.ck-ask[data-who="${n}"]`);
    b.classList.remove('call');
    const left = Object.values(s.folks).filter((x) => !x.open).length - 1;
    if (left) task('folks').textContent = ['', 'One more.', 'Two more.', 'Three more.'][left];
    const k = seat()[n][3][2], cut = (src) => art.cut(src, party.k * k, { dpr: party.dpr, live: true });
    f.cloud = cut(use('cloud'));
    f.live = cut(use('see-' + n));
    f.open = 0.01;
    await tween(420, (q) => { if (f.open < 1) { f.open = Math.max(0.01, q); f.cloud.draw(q); } }, linear);
    await tween(780, (q) => { if (f.see < 1) { f.see = Math.max(0.01, q); f.live.draw(q); } }, linear);
    feel(n);
    if (Object.values(s.folks).every((x) => x.see === 1)) finish('folks', { text: 'That’s everybody!', show: false });
  }
  function feel(n) {
    const [x, y, k] = seat()[n][3], f = party.state.folks[n];
    if (f.tag) f.tag.remove();
    f.tag = party.tag(FOLKS[n].feels, x, y + 80 * k);
  }
  async function yours() {
    const s = party.state, { you } = s;
    if (you.open || !party.k) return;
    you.cloud = art.cut(use('cloud'), party.k * seat().you[2], { dpr: party.dpr, live: true });
    you.open = 0.01;
    youTag();
    await tween(600, (q) => { if (you.open < 1) { you.open = Math.max(0.01, q); you.cloud.draw(q); } }, linear);
  }
  function youTag() {
    const { you } = party.state, [x, y, k] = seat().you;
    if (you.tag) you.tag.remove();
    you.tag = party.tag(you.ink.length ? 'yours' : 'you?', x - (you.ink.length ? (small.matches ? 58 : 52) * k : 0), y + 80 * k, 'mine');
    you.eraser.hidden = !you.ink.length;
  }
  async function erase() {
    const { you } = party.state, { ink } = you;
    if (!ink.length || you.rub) return;
    const [, , k] = seat().you, w = 230 * k, h = 160 * k, all = document.createElement('canvas');
    all.width = w * party.k;
    all.height = h * party.k;
    const g = all.getContext('2d');
    g.setTransform(party.k, 0, 0, party.k, (w / 2) * party.k, (h / 2) * party.k);
    for (const { cut } of ink) g.drawImage(cut.canvas, cut.x, cut.y, cut.w, cut.h);
    you.ink = [];
    you.rub = zigzag({ canvas: all, x: -w / 2, y: -h / 2, w, h }, 7, true);
    const had = document.activeElement === you.eraser;
    youTag();
    say.textContent = 'Your bubble is empty again.';
    if (had) $('.ck-mine').focus({ preventScroll: true });
    await tween(420, you.rub.to, linear);
    you.rub = null;
    stir(party);
  }
  function ink(src) {
    party.state.you.ink.push({ src, cut: art.cut(src, party.k, { dpr: party.dpr, seed: party.state.you.ink.length }) });
    youTag();
    stir(party);
    if (asking('yours')) wait(900).then(() => finish('yours', { text: 'I like it! (You can add more, or erase it and start over.)', show: false }));
  }

  function partyHot() {
    const s = party.state, p = seat();
    party.hotFor = party.W;
    party.hot.textContent = '';
    party.tags.textContent = '';
    for (const [n, [w, h]] of Object.entries({ coon: [210 * p.coon[2] / 0.46, 200], mouse: [92, 124], baker: [150, 240], moon: [104, 104] })) {
      const [x, y] = p[n];
      const b = party.spot('ck-ask', x - w / 2, n === 'moon' ? y - h / 2 : y - h + 8, w, h, 'Ask ' + FOLKS[n].name + ' about the cookie', () => ask(n));
      b.dataset.who = n;
      b.classList.toggle('call', !s.folks[n].open);
      if (s.folks[n].see) feel(n);
    }
    const [x, y, k] = p.you, b = party.spot('ck-mine', x - 100 * k, y - 66 * k, 200 * k, 132 * k, 'Your own bubble. Draw what you saw, or press Enter for a heart');
    const rub = s.you.eraser = party.spot('ck-erase', x + (small.matches ? 2 : -8) * k, y + 80 * k, 0, 0, 'Erase what you drew', erase);
    rub.style.width = rub.style.height = '';
    rub.textContent = 'erase';
    rub.hidden = true;
    if (s.you.open) youTag();
    b.inert = !awake.has('yours');
    const inside = (e) => {
      const q = party.point(e), dx = q.x - x, dy = q.y - y, far = Math.hypot(dx / (84 * k), dy / (50 * k));
      return far > 1 ? [dx / far, dy / far] : [dx, dy];
    };
    const { you } = s;
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) yours(); });
    b.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      yours();
      b.setPointerCapture(e.pointerId);
      const [a, c] = inside(e);
      you.line = [[a, c], [a + 1.5, c + 1]];
      you.tool = { x: x + a, y: y + c };
      stir(party);
    });
    b.addEventListener('pointermove', (e) => {
      if (!you.open) return;
      const [a, c] = inside(e);
      if (you.line && Math.hypot(a - you.line.at(-1)[0], c - you.line.at(-1)[1]) > 2.5) you.line.push([a, c]);
      you.tool = { x: x + a, y: y + c };
      stir(party);
    });
    const up = (e) => {
      if (!you.line) return;
      const pts = you.line.map((q) => q.map((v) => v.toFixed(1)).join(' '));
      you.line = null;
      if (e.pointerType === 'touch') you.tool = null;
      ink(`<path class="c" data-press="1" stroke-width="6" d="M ${pts.join(' L ')}"/>`);
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('pointerleave', () => { if (!you.line) { you.tool = null; stir(party); } });
    b.addEventListener('click', (e) => {
      if (e.detail) return;
      yours();
      if (party.k && !you.ink.length) ink(HEART);
    });
  }

  // digging
  const CELL = 90, GX = 30, GY = 118, BLOCKS = 36;
  const across = () => (small.matches ? 6 : 9);
  const cell = (n) => ({ x: GX + ((n % across()) + 0.5) * CELL, y: GY + (Math.floor(n / across()) + 0.5) * CELL });
  const kindOf = (n) => {
    const row = Math.floor(n / across());
    return row < 1 ? 'g' : row < (small.matches ? 3 : 2) ? 'c' : (n * 7 + (n >> 2)) % 3 ? 'a' : 'b';
  };
  const ringOf = (n) => {
    const pts = Array.from({ length: 28 }, (_, i) => {
      const a = -1.9 + (n % 5) * 0.12 + (i / 25) * Math.PI * 2, r = 1 + (i - 12) * 0.005;
      return `${(41 * r * Math.cos(a)).toFixed(1)} ${(40 * r * Math.sin(a)).toFixed(1)}`;
    });
    return `<path class="c" stroke="#e0962a" data-press="1" stroke-width="7" d="M ${pts.join(' L ')}"/>`;
  };
  const hint = task('dig');
  const HEAD = { get x() { return small.matches ? 300 : 500; }, y: -9, k: 0.485 };

  let game;
  const dig = new Scene('dig', {
    wide: [870, 520], slim: [600, 680],
    pieces: () => [
      ['ground', use(small.matches ? 'ground' : 'ground-wide')],
      ...['g', 'c', 'a', 'b'].map((n) => ['block-' + n, use('block-' + n)]),
      ['hole', use('hole')], ['gem', use('gem')], ['sparks', use('sparks')], ['worm', use('worm')],
      ['pick', use('pick')],
      ['crayon', `<g transform="scale(-1 1)">${use('crayon-gold')}</g><g transform="translate(21.5 1)">${use('nick')}</g>`, 0.8],
      ...puppet(HEAD.k, { body: [], faces: ['uneasy', 'happy', 'open'], extra: ['helmet'] }),
    ],
    fresh: () => (game = {
      need: 2, phase: 'circle',
      dug: null, gem: null, spots: {},
      many: false, near: false, want: null, path: 0,
      marks: new Map(), blocks: {}, dust: [], look: null,
      tool: { x: small.matches ? 470 : 760, y: small.matches ? 610 : 440, r: 0, hold: false, rest: true },
      coon: Object.assign(raccoon(), { hat: true }), duck: 0,
    }),
    step(t) {
      alive(game.coon, t, game.look || game.tool, { x: HEAD.x + 330 * HEAD.k, y: 105 });
      nod(game.coon);
    },
    paint: paintDig,
    built() {
      if (dig.hotFor !== dig.W) digHot();
      for (const [n, m] of game.marks) m.cut = art.cut(ringOf(n), dig.k, { dpr: dig.dpr });
    },
  });

  function paintDig(s, t) {
    paintRaccoon(s.coon, t, { ...HEAD, y: HEAD.y + s.duck, legs: false });
    piece('ground');
    const over = [];
    for (let n = 0; n < BLOCKS; n++) {
      const { x, y } = cell(n), b = s.blocks[n];
      if (b && b.open) {
        at(x, y, { sx: 1.02 }, () => piece('hole'));
        if (b.what) at(x, y - b.rise, { sx: b.size }, () => { if (b.what === 'gem') at(0, 0, { a: b.shine }, () => piece('sparks')); piece(b.what); });
      }
      const j = !asking('dig') ? 0 : s.phase === 'circle' && !s.marks.size ? rattle(t, (n % across()) * 110 + Math.floor(n / across()) * 60) * 0.09 : s.phase === 'dig' && s.marks.has(n) ? rattle(t, (n % 5) * 60) * 0.1 : 0;
      if (!b || b.a > 0) at(x + (b ? b.dx : 0), y + (b ? b.dy : 0), { sx: 1.02 * (b ? b.k : 1), r: (b ? b.r : 0) + j, a: b ? b.a : 1 }, () => piece('block-' + kindOf(n)));
      const m = s.marks.get(n);
      if (m) over.push(() => at(x, y, { a: m.a }, () => blit(m.cut)));
    }
    for (const paint of over) paint();
    if (s.path) {
      const a = cell(s.dug), b = cell(s.gem), dx = b.x - a.x, dy = b.y - a.y, up = 46 + Math.hypot(dx, dy) * 0.14;
      const steep = Math.abs(dy) > Math.abs(dx), v = Math.sign(dy), side = dx ? Math.sign(dx) : a.x > dig.W - 120 ? -1 : 1, out = side * (30 + up);
      const curve = !steep ? `M 0 -24 C ${dx * 0.25} ${-24 - up} ${dx * 0.75} ${dy - 24 - up} ${dx} ${dy - 26}`
        : dx ? `M ${side * 27} 0 C ${dx * 0.8} 0 ${dx} ${dy * 0.25} ${dx} ${dy - v * 30}`
        : `M ${side * 26} ${v * 6} C ${out} ${dy * 0.15} ${out} ${dy * 0.85} ${side * 26} ${dy - v * 6}`;
      const src = `<path class="c" stroke="#14245e" data-press="1" data-dash="9 11" stroke-width="7" d="${curve}"/>`;
      at(a.x, a.y, { a: s.path }, () => blit(dig.shaky(`${s.dug}-${s.gem}`, src, 1, t)));
    }
    for (const d of s.dust) at(d.x, d.y, { sx: d.k, r: d.r, a: d.a }, () => { ctx.fillStyle = d.c; ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(5, -6); ctx.lineTo(7, 4); ctx.lineTo(-3, 6); ctx.fill(); });
    const { tool } = s;
    if (s.phase === 'circle') at(tool.x, tool.y, { sx: 0.8, r: -0.95 }, () => { ctx.translate(82, 0); piece('crayon'); });
    else if (s.phase !== 'lost') at(tool.x, tool.y, { r: tool.r }, () => { ctx.translate(34, -18); ctx.rotate(0.5); piece('pick'); });
  }

  function digHot() {
    const N = across();
    dig.hotFor = dig.W;
    dig.hot.textContent = '';
    dig.buttons = Array.from({ length: BLOCKS }, (_, n) => {
      const b = dig.spot('ck-block', GX + (n % N) * CELL, GY + Math.floor(n / N) * CELL, CELL, CELL, '', () => press(n));
      b.tabIndex = n === 14 ? 0 : -1;
      b.addEventListener('focus', () => { if (b.matches(':focus-visible')) tool(n); });
      b.addEventListener('keydown', (e) => {
        const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -N, ArrowDown: N }[e.key];
        if (!step) return;
        e.preventDefault();
        const to = n + step;
        if (to < 0 || to >= BLOCKS || (Math.abs(step) === 1 && Math.floor(to / N) !== Math.floor(n / N))) return;
        b.tabIndex = -1;
        dig.buttons[to].tabIndex = 0;
        dig.buttons[to].focus();
      });
      return b;
    });
    labels();
  }
  function labels() {
    if (!dig.buttons) return;
    dig.buttons.forEach((b, n) => {
      const x = game.blocks[n];
      b.setAttribute('aria-label', `Row ${Math.floor(n / across()) + 1}, block ${(n % across()) + 1}${game.marks.has(n) ? ', circled' : ''}${x && x.open ? `, dug up: ${{ gem: 'the emerald', worm: 'a worm' }[x.what] || 'nothing'}` : ''}`);
    });
    dig.view.classList.toggle('holding', game.phase === 'circle' || game.phase === 'dig');
  }
  function tool(n, ms = 160) {
    const to = cell(n), from = { ...game.tool };
    game.look = null;
    return tween(ms, (q) => { game.tool.x = mix(from.x, to.x + 8, q); game.tool.y = mix(from.y, to.y - 4, q); }, inOut);
  }
  dig.view.addEventListener('pointermove', (e) => {
    if (!on || e.pointerType !== 'mouse') return;
    const p = dig.point(e);
    if (game.phase === 'circle' || game.phase === 'dig') { game.tool.x = clamp(p.x, 20, dig.W - 40); game.tool.y = clamp(p.y, 110, dig.H - 25); game.look = null; } else game.look = p;
    stir(dig);
  });

  function mark(n, ms = 260) {
    const m = { a: 1, cut: art.cut(ringOf(n), dig.k, { dpr: dig.dpr, live: true, seed: n }) };
    game.marks.set(n, m);
    labels();
    return tween(ms, (q) => m.cut.draw(q), linear);
  }
  function setHint(text) {
    if (hint.textContent === text) return;
    hint.textContent = text;
    rest();
  }

  async function press(n) {
    const mine = game;
    if (!dig.k) await dig.whole;
    if (mine.phase === 'circle') {
      if (mine.marks.has(n)) {
        const m = mine.marks.get(n);
        await tween(160, (q) => { m.a = 1 - q; });
        mine.marks.delete(n);
        labels();
        return;
      }
      mine.coon.mouth = 'open';
      if (mine.marks.size + 1 === mine.need) mine.phase = 'busy-circling';
      await mark(n);
      mine.coon.mouth = 'smile';
      if (mine.marks.size === mine.need) {
        mine.phase = 'dig';
        setHint('Now pick one of the two and dig it up.');
        say.textContent = '';
      } else setHint('One more.');
      labels();
      stir(dig);
    } else if (mine.phase === 'dig') {
      if (mine.marks.has(n)) digUp(n);
      else {
        setHint('Only a circled one.');
        tween(300, (q) => { mine.coon.hr = Math.sin(q * Math.PI * 4) * 0.05 * (1 - q); }, linear);
      }
    }
  }

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  const DUST = { g: ['#9fc58b', '#e3c497', '#a4733f'], c: ['#e3c497', '#a4733f'], a: ['#b7c8ee', '#7f9be0'], b: ['#dbe5f8', '#a9bde9'] };
  function chips(n, count) {
    if (calm.matches) return;
    const mine = game, { x, y } = cell(n), colours = DUST[kindOf(n)];
    for (let i = 0; i < count; i++) {
      const d = { x, y, r: 0, k: 0.6 + Math.random() * 0.9, a: 1, c: colours[i % colours.length] };
      const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 60;
      mine.dust.push(d);
      tween(480 + Math.random() * 240, (q) => {
        d.x = x + Math.cos(a) * v * q;
        d.y = y + Math.sin(a) * v * q - 40 * q + 130 * q * q;
        d.r = a * q * 3;
        d.a = 1 - Math.max(0, q - 0.6) * 2.5;
      }, linear).then(() => { mine.dust = mine.dust.filter((z) => z !== d); });
    }
  }
  function openUp(n, what) {
    const b = game.blocks[n] = Object.assign(game.blocks[n] || { dx: 0, dy: 0, r: 0, k: 1, a: 1 }, { open: true, what, rise: -10, size: 0.4, shine: 0 });
    chips(n, 12);
    tween(240, (q) => { b.k = 1 + 0.16 * q; b.a = 1 - q; }, out);
    return tween(420, (q) => { b.size = mix(0.4, what === 'gem' ? 1 : 1.02, q); b.rise = mix(-10, 0, q); b.shine = clamp(q, 0, 1); }, spring);
  }

  async function digUp(n) {
    const mine = game;
    mine.phase = 'busy';
    labels();
    await tool(n, 140);
    const b = mine.blocks[n] = { dx: 0, dy: 0, r: 0, k: 1, a: 1 };
    mine.coon.mouth = 'open';
    for (let i = 0; i < 3; i++) {
      await tween(190, (q) => { mine.tool.r = 0.9 * q; }, out);
      await tween(90, (q) => { mine.tool.r = 0.9 - 1.25 * q; }, linear);
      chips(n, 4 + i * 2);
      tween(140, (q) => { b.r = Math.sin(q * Math.PI * 2) * 0.07; b.dy = Math.sin(q * Math.PI) * 4; b.k = 1 - (i + 1) * 0.03; }, linear);
      await tween(90, (q) => { mine.tool.r = -0.35 * (1 - q); }, linear);
    }
    const up = openUp(n, 'worm');
    setHint('');
    unlock('lost-1');
    await up;
    mine.phase = 'lost';
    mine.coon.mouth = 'smile';
    mine.look = cell(n);
    labels();
    await wait(650);
    const gem = [...mine.marks.keys()].find((i) => i !== n);
    Object.assign(mine, { dug: n, gem, near: apart(n, gem) < 1.5 });
    spots(mine);
    mine.look = cell(gem);
    mine.coon.mouth = 'open';
    const found = openUp(gem, 'gem');
    tell('lost-1');
    await found;
    await wait(350);
    mine.coon.mouth = 'uneasy';
    tween(500, (q) => { mine.duck = 6 * q; mine.coon.hr = 0.05 * q; }, out);
    labels();
    await tween(300, (q) => { mine.path = q; }, linear);
    ways();
    finish('dig', { show: false });
  }

  const col = (n) => n % across(), row = (n) => Math.floor(n / across());
  const apart = (a, b) => Math.hypot(col(a) - col(b), row(a) - row(b));
  function spots(mine) {
    const all = Array.from({ length: BLOCKS }, (_, i) => i).filter((i) => i !== mine.dug);
    const best = (score) => all.reduce((a, b) => (score(b) > score(a) ? b : a));
    mine.spots = {
      near: mine.near ? mine.gem : best((i) => (apart(i, mine.dug) === 1 ? (row(i) === row(mine.dug) ? 2 : 1) : 0)),
      far: !mine.near && apart(mine.gem, mine.dug) > 3 ? mine.gem : best((i) => apart(i, mine.dug)),
    };
    const { near, far } = mine.spots;
    mine.crowd = [near, far, ...shuffle(all.filter((i) => i !== near && i !== far)).slice(0, 13)];
  }
  const switches = $$('.ck-switches button');
  function ways() {
    const on = game.want || game;
    for (const b of switches) b.setAttribute('aria-pressed', String(game.dug !== null && { few: !on.many, many: on.many, near: on.near, far: !on.near }[b.dataset.way]));
  }
  async function miss(way) {
    const mine = game;
    if (mine.phase !== 'lost' || mine.dug === null) return;
    const had = !!mine.want, now = mine.want || mine;
    mine.want = { many: way === 'many' || (way !== 'few' && now.many), near: way === 'near' || (way !== 'far' && now.near) };
    ways();
    finish('miss', { show: false });
    if (had) return;
    while (mine.want && (!mine.path || mine.want.many !== mine.many || mine.want.near !== mine.near)) {
      const { many, near } = mine.want, gem = mine.spots[near ? 'near' : 'far'], old = mine.gem;
      const ring = new Set([mine.dug, ...(many ? mine.crowd : [gem])]);
      const drop = [...mine.marks].filter(([n]) => !ring.has(n)), add = [...ring].filter((n) => !mine.marks.has(n));
      const path = mine.path, b = mine.blocks[old];
      await tween(240, (q) => {
        for (const [, m] of drop) m.a = 1 - q;
        mine.path = path * (1 - q);
        if (gem !== old) { b.k = 1.16 - 0.16 * q; b.a = q; }
      });
      for (const [n] of drop) mine.marks.delete(n);
      if (gem !== old) delete mine.blocks[old];
      Object.assign(mine, { many, near, gem });
      await Promise.all(add.map(async (n, i) => { await wait(i * 45); await mark(n, 200); }));
      mine.look = cell(gem);
      if (gem !== old) await openUp(gem, 'gem');
      await tween(300, (q) => { mine.path = q; }, linear);
    }
    mine.want = null;
    labels();
    say.textContent = `${mine.many ? 'Sixteen' : 'Two'} circled. The emerald is ${mine.near ? 'right next to the one you dug up' : 'further away from the one you dug up'}.`;
    stir(dig);
  }

  // walk home

  const ROAD = 352, FAR = 2330, STEP = 74;
  const TOWN = [
    ['shop', 150], ['lamp', 300], ['house-a', 430], ['house-b', 600], ['lamp', 700], ['house-c', 830], ['house-b', 1010], ['lamp', 1110],
    ['shop-2', 1260], ['lamp', 1420], ['house-a', 1540], ['house-c', 1740], ['lamp', 1860], ['house-a', 2010],
  ];
  const HOME = 2140, SMALL = 0.4;
  const STARS = [[60, 60], [150, 116], [250, 48], [350, 96], [440, 44], [560, 110], [610, 50], [700, 92], [930, 40], [960, 130], [780, 48]];
  const street = new Scene('street', {
    wide: [1000, 470], slim: [620, 470],
    pieces: () => [
      ['sky', use(small.matches ? 'sky-small' : 'sky')], ['hills', use('hills')], ['big-moon', use('big-moon')], ['star-1', use('star-1')],
      ...['shop', 'shop-2', 'house-a', 'house-b', 'house-c', 'lamp', 'lit', 'bin'].map((n) => [n, use(n)]),
      ['pavement', use('pavement')],
      ...puppet(SMALL, { poses: ['hold'], faces: ['shut', 'happy'], extra: ['wrap'], cookie: true }),
    ],
    fresh: () => ({ x: 210, to: 210, going: 0, dusk: 0, home: false, hop: 0, lit: {}, coon: Object.assign(raccoon(), { pose: 'hold', mouth: 'smile' }) }),
    step(t, dt) {
      const s = this.state, c = s.coon, was = s.x;
      const gap = s.to - s.x;
      s.x = calm.matches ? s.to : s.x + clamp(gap * dt * 0.0045, -0.62 * dt, 0.62 * dt);
      if (Math.abs(gap) < 0.6) s.x = s.to;
      const moving = Math.abs(s.x - was) > 0.12;
      s.going += ((moving ? 1 : 0) - s.going) * Math.min(1, dt / 90);
      s.dusk = clamp(0.25 + (s.x - 210) / 1500, 0, 1);
      for (const [name, x] of TOWN) if (name === 'lamp') {
        const near = s.x > x - 90;
        s.lit[x] = calm.matches ? +near : clamp((s.lit[x] || 0) + (near ? dt : -dt) / 260, 0, 1);
      }
      const there = s.x > HOME - 130;
      if (there !== s.home) {
        s.home = there;
        const from = c.wrap;
        c.eyes = there ? 'shut' : 'open';
        c.mouth = there ? 'happy' : 'smile';
        tween(there ? 900 : 200, (q) => { if (s.home === there) c.wrap = mix(from, there ? 1 : 0, q); }, inOut);
      }
      alive(c, t, { x: 600, y: 200 }, { x: 340, y: 200 });
      return moving || s.going > 0.02;
    },
    paint: paintStreet,
  });
  street.view.addEventListener('click', () => {
    const s = street.state;
    tween(420, (q) => { s.hop = Math.sin(q * Math.PI) * 46; }, linear);
  });

  function paintStreet(s, t) {
    const { W } = street, cam = clamp(s.x - W * 0.4, 0, FAR - W);
    piece('sky');
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const moon = { x: W - 130, y: mix(150, 84, s.dusk) };
    veil(0.5 * s.dusk);
    for (const [x, y] of STARS) if (x < W) at(x, y, { sx: 1.15, a: s.dusk * (0.75 + 0.25 * Math.sin(t / 500 + x)) }, () => piece('star-1'));
    at(moon.x, moon.y, {}, () => piece('big-moon'));
    for (let i = 0; i < 4; i++) at(i * 1000 - cam * 0.35, 200, {}, () => piece('hills'));
    const shown = (x, r) => x - cam > -r && x - cam < W + r;
    for (const [name, x] of TOWN) if (name !== 'lamp' && shown(x, 140)) at(x - cam, ROAD, {}, () => piece(name));
    for (let i = 0; i < 4; i++) at(i * 1000 - cam, ROAD, {}, () => piece('pavement'));
    if (shown(HOME, 100)) at(HOME - cam, ROAD + 52, { sx: 1.1 }, () => piece('bin'));
    veil(0.4 * s.dusk, moon);
    for (const [name, x] of TOWN) {
      if (name !== 'lamp' || !shown(x, 260)) continue;
      const lit = s.lit[x] || 0;
      if (lit) {
        glow(x - cam, ROAD - 214, 190, lit * mix(0.3, 0.62, s.dusk));
        at(x - cam, ROAD + 52, { sx: 1, sy: 0.24 }, () => glow(0, 0, 190, lit * mix(0.3, 0.6, s.dusk)));
      }
      at(x - cam, ROAD + 4, {}, () => { piece('lamp'); at(0, 0, { a: lit }, () => piece('lit')); });
    }
    if (shown(1260, 200)) note('also closed', 1320 - cam, ROAD - 232, clamp((s.x - 1080) / 90, 0, 1) * clamp((1262 - cam) / 60, 0, 1));
    ctx.restore();
    const phase = s.x / STEP, air = Math.abs(Math.sin(phase * Math.PI)) * 15 * s.going + s.hop;
    s.coon.sq = (1 - Math.abs(Math.sin(phase * Math.PI))) * 0.07 * s.going;
    shadow(s.x - cam, ROAD + 66, 48, air);
    paintRaccoon(s.coon, t, { x: s.x - cam - 308 * SMALL, y: ROAD + 66 - 434 * SMALL - air, k: SMALL, holding: 'bitten-' + picked, tilt: Math.sin(phase * Math.PI) * 0.06 * s.going });
  }
  function shadow(x, y, r, air) {
    ctx.save();
    ctx.globalAlpha = Math.max(0.05, 0.16 - air * 0.0015);
    ctx.fillStyle = '#14245e';
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(10, r - air * 0.3), 7, 0, 0, 7);
    ctx.fill();
    ctx.restore();
  }
  function veil(a, moon) {
    if (!a) return;
    ctx.fillStyle = `rgba(35, 48, 122, ${a})`;
    ctx.beginPath();
    ctx.rect(-100, -100, street.W + 200, street.H + 200);
    if (moon) ctx.arc(moon.x, moon.y, 39, 0, Math.PI * 2);
    ctx.fill('evenodd');
  }
  function glow(x, y, r, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255, 222, 130, ${a})`);
    g.addColorStop(0.4, `rgba(255, 214, 120, ${a * 0.42})`);
    g.addColorStop(1, 'rgba(255, 214, 120, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function note(text, x, y, a) {
    if (!a) return;
    at(x, y, { r: -0.06, a }, () => {
      ctx.font = '600 19px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      const w = ctx.measureText(text).width + 22;
      ctx.fillStyle = '#fffdf7';
      ctx.fillRect(-w / 2, -16, w, 30);
      ctx.strokeStyle = '#7f9be0';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(-w / 2, -16, w, 30);
      ctx.fillStyle = '#3d4f93';
      ctx.fillText(text, 0, 5.5);
    });
  }

  const lines = $$('.ck-line');
  const walk = $('.ck-walk');
  let reads = null;

  // counts how many people get to the last line, and nothing about them
  const ending = lines[lines.length - 1];
  let counted = false;
  function finished(how) {
    if (counted) return;
    counted = true;
    try {
      window.goatcounter.count({ path: 'cookie-finished-' + how, title: `Finished the cookie essay (${how})`, event: true });
    } catch (err) { }
  }
  new IntersectionObserver(([e]) => { if (e.isIntersecting && reading) finished('reading'); }, { root: sheet, rootMargin: '0px 0px -15% 0px' }).observe(ending);

  const CUES = { drawn, caught, lights: lightsOut, yours };

  let sliding = 0;
  function slideTo(u) {
    const s = compare.state, from = s.u, mine = ++sliding;
    if (slide.matches(':active')) return null;
    says.style.opacity = 0;
    return tween(900, (q) => {
      if (mine !== sliding || s !== compare.state) return;
      s.u = mix(from, u, q);
      slide.value = Math.round(s.u * 100);
      said();
    });
  }

  // a line can start something, and what comes after it waits until that is over
  function play(line) {
    const { cue, gate } = line.dataset, mine = now, moves = [];
    if (THOUGHTS.includes(cue)) moves.push(think(cue));
    const u = { better: 0, worse: 1, between: 0.5 }[cue];
    if (u !== undefined && compare.w) moves.push(slideTo(u));
    if (CUES[cue]) moves.push(CUES[cue]());
    if (!moments.includes(line) || done.has(gate)) return;
    let late = 0;
    const over = () => {
      clearTimeout(late);
      if (!on || mine !== now || done.has(gate)) return;
      open(gate);
      layout();
    };
    late = setTimeout(over, 12000);
    Promise.all(moves).then(() => wait(300)).then(over);
  }

  function scrolled() {
    if (!on) return;
    const box = sheet.getBoundingClientRect(), tall = sheet.clientHeight;

    if (more.classList.contains('shown') && Math.abs(sheet.scrollTop - seenAt) > 40) more.classList.remove('shown');
    pointLater();
    if (now.phase === 'fed') for (const name of TASKS) {
      const e = task(name);
      if (awake.has(name) || !e.offsetParent) continue;
      if (e.getBoundingClientRect().bottom - parseFloat(getComputedStyle(e).paddingBottom) < box.top + tall - 24) reach(name);
    }

    let best = null, least = Infinity;
    for (const e of lines) {
      if (!e.offsetParent || !e.textContent || e.closest('.waiting') || (now.phase === 'fed' && e.closest('.ck-first'))) continue;
      const r = e.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - box.top - readAt(e));
      if (d < least) { best = e; least = d; }
    }
    if (best && best !== reads) {
      if (reads) reads.classList.remove('now');
      reads = best;
      best.classList.add('now');
      if (now.phase === 'fed') play(best);
      if (best === ending) finished('playing');
    }
    if (now.phase !== 'fed' || !walk.offsetParent) return;

    const y = (e) => { const r = e.getBoundingClientRect(); return (r.top + r.bottom) / 2 - box.top; };
    const [off, home] = [$('.ck-line', walk), $('.ck-home')], start = readAt(off);
    const p = clamp((start - 10 - y(off)) / Math.max(1, (y(home) - y(off)) * 0.94), 0, 1);
    const to = mix(210, HOME - 105, p);
    if (Math.abs(to - street.state.to) > 0.5) { street.state.to = to; stir(street); }
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.matches('.ck-mode')) { setReading(!reading); return; }
    if (!on) return;
    if (b.dataset.way) miss(b.dataset.way);
    if (b.dataset.do === 'restart') {
      reset();
      begin();
      sheet.scrollTop = 0;
      $('h1').tabIndex = -1;
      $('h1').focus({ preventScroll: true });
    }
  });

  // reset

  function reset() {
    tweens = [];
    thinking = false;
    awake = new Set();
    done = new Set();
    for (const [e, html] of written) { e.innerHTML = html; e.classList.remove('done'); }
    for (const s of [compare, dark, party, dig]) s.view.inert = true;
    for (const e of after) e.classList.remove('arrived');
    for (const e of halves) e.classList.remove('here');
    more.classList.remove('shown');
    clearTimeout(waiting);
    pause = 0;
    pressing = false;
    lock();
    for (const s of scenes) {
      s.state = s.fresh();
      s.tags.textContent = '';
      s.dirty = true;
    }
    for (const e of $$('[data-after]')) { e.classList.add('waiting'); e.classList.remove('arrived'); }
    for (const e of $$('details')) e.open = false;
    $('.ck-found').textContent = '';
    say.textContent = '';
    imagine.style.opacity = 0;
    dark.view.classList.add('lit');
    alley.view.classList.remove('away');
    bakery.view.classList.add('away');
    slide.value = 50;
    says.style.opacity = 1;
    if (reads) reads.classList.remove('now');
    reads = null;
    if (compare.w) said();
    alleyHot();
    bakeryHot();
    darkHot();
    partyHot();
    if (dig.buttons) labels();
    else digHot();
    ways();
  }

  function begin() {
    on = true;
    last = performance.now();
    layout();
    wake();
    rumbles();
  }

  function layout() {
    if (!on) return;
    for (const s of scenes) {
      s.size();
      if (s.near || s === alley) s.build();
    }
    stop();
    scrolled();
  }

  function setReading(yes) {
    reading = yes;
    on = false;
    el.classList.toggle('playing', !yes);
    $('.ck-mode').textContent = yes ? 'Play it instead' : 'Read without playing';
    if (yes) {
      stop();
      cancelAnimationFrame(frame);
      frame = 0;
      for (const d of $$('details')) d.open = false;
      art.watch();
    } else {
      reset();
      begin();
      sheet.scrollTop = 0;
    }
  }

  const watch = (margin, then) => {
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) then(scenes.find((s) => s.view === e.target), e.isIntersecting);
    }, { root: sheet, rootMargin: margin });
    for (const s of scenes) seen.observe(s.view);
  };
  watch('60px', (s, yes) => { s.seen = yes; stir(s); });
  watch('900px', (s, yes) => { s.near = yes; if (yes && on) s.build(); });

  let soon = 0, leaving = 0;
  const sizes = new ResizeObserver(() => { clearTimeout(soon); soon = setTimeout(layout, 120); });
  for (const s of scenes) sizes.observe(s.view);
  small.addEventListener('change', layout);

  // the back button sits under the tabs, then follows in the corner
  const back = $('.ck-back'), inner = el.parentElement;
  const edge = new ResizeObserver(() => {
    const from = inner.getBoundingClientRect().left + parseFloat(getComputedStyle(inner).paddingLeft);
    back.style.setProperty('--edge', from - el.getBoundingClientRect().left + 'px');
  });
  edge.observe(el);
  edge.observe(inner);

  let queued = false;
  sheet.addEventListener('scroll', () => {
    back.classList.toggle('away', sheet.scrollTop > 140);
    rest();
    if (queued || !on) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; scrolled(); });
  }, { passive: true });

  el.classList.add('ready');
  reset();

  return {
    enter() {
      clearTimeout(leaving);
      if (reading) setReading(false);
      else {
        el.classList.add('playing');
        reset();
        begin();
      }
    },
    leave() {
      on = false;
      reading = false;
      cancelAnimationFrame(frame);
      frame = 0;
      clearTimeout(leaving);
      leaving = setTimeout(reset, 1100);
    },
  };
};
