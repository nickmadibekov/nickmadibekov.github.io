(() => {
  const { plant, bake, drawPlant, cookie, PLANTS } = Drawings;
  const canvas = document.getElementById('raccoon-canvas');
  const ctx = canvas.getContext('2d');
  const cursorEl = document.getElementById('cursorCookie');
  const cardEl = document.querySelector('.card');

  // true while the playground covers the page
  let covered = document.documentElement.classList.contains('playground-open');

  let W = 0, H = 0, DPR = Math.min(window.devicePixelRatio || 1, 2);
  let cardRect = { left: -9999, top: -9999, right: -9999, bottom: -9999 };

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    updateCardRect();
  }

  // the card plus its border and shadow
  let cardBox = { left: -9999, top: -9999, right: -9999, bottom: -9999 };

  function updateCardRect() {
    if (!cardEl) return;
    const r = cardEl.getBoundingClientRect();
    const pad = 26;
    cardRect = {
      left: r.left - pad,
      top: r.top - pad,
      right: r.right + pad,
      bottom: r.bottom + pad,
    };
    cardBox = { left: r.left - 10, top: r.top - 6, right: r.right + 18, bottom: r.bottom + 18 };
    if (document.documentElement.scrollHeight > window.innerHeight + 1) {
      cardBox.top = -1e4;
      cardBox.bottom = 1e4;
    }
  }

  function roomForRaccoons() {
    if (!cardEl) return true;
    if (Math.max(cardBox.left, W - cardBox.right) >= 90) return true;
    if (cardBox.top < -1e3) return false;
    return Math.max(cardBox.top, H - cardBox.bottom) >= 110;
  }

  // raccoons are anchored at their feet
  function overlapsCard(x, y, scale, pad) {
    const p = pad || 0;
    const halfW = 62 * scale + p;
    const h = 112 * scale + p;
    return x + halfW > cardBox.left - p && x - halfW < cardBox.right + p && y + p > cardBox.top && y - h < cardBox.bottom + p;
  }

  function pathHitsCard(x0, y0, x1, y1, scale) {
    const pad = overlapsCard(x0, y0, scale, 6) ? 0 : 6;
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (overlapsCard(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, scale, pad)) return true;
    }
    return false;
  }

  function tooCloseToOthers(x, y, minDist, self) {
    for (const other of raccoons) {
      if (other === self) continue;
      if (Math.hypot(other.x - x, other.y - y) < minDist) return true;
    }
    return false;
  }

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  // hearts drawn by my niece and nephew: [left, top, right, bottom]
  const HEARTS = [
    [15, 21, 114, 109], [145, 21, 245, 109], [275, 18, 374, 112], [413, 16, 497, 114],
    [542, 16, 628, 114], [676, 15, 754, 114], [25, 145, 105, 244], [147, 146, 242, 244],
    [290, 145, 360, 244], [413, 146, 497, 244], [541, 145, 629, 244], [665, 159, 764, 231],
  ];

  let heartSheet = null;

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  // plants
  let sceneryBack = null;
  let sceneryFront = [];

  function drawScenery(c, it) {
    drawPlant(c, it.art, it.x, it.by, it.bend, it.flip);
  }

  function swayPlants(dt, now) {
    const t = now / 1000;
    for (const it of sceneryFront) {
      let push = 0;
      for (const r of raccoons) {
        const dx = it.x - r.x, near = 46 * r.scale + it.w * 0.2;
        if (r.moving && Math.abs(it.by - r.y) < 16 && Math.abs(dx) < near) push += (dx < 0 ? -1 : 1) * 0.3 * (1 - Math.abs(dx) / near);
      }
      if (hasMouse && Math.abs(mouseX - it.x) < it.w * 0.6 && mouseY < it.by + 6 && mouseY > it.by - it.h) push += clamp(mouseVX / 1400, -0.35, 0.35);
      const wind = 0.035 * Math.sin(t * 0.9 - it.x * 0.006 + it.phase) + 0.018 * Math.sin(t * 2.1 + it.phase * 3);
      it.vel += ((wind + push - it.bend) * 55 - it.vel * 7) * dt;
      it.bend += it.vel * dt;
    }
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  let sceneryItems = [];

  function pieceHitsCard(x, by, w, h) {
    const m = 28;
    return x + w / 2 > cardBox.left - m && x - w / 2 < cardBox.right + m && by > cardBox.top - m && by - h < cardBox.bottom + m;
  }

  function makeItem(name, seed, px, x, by, flip) {
    const art = plant(name, seed, px);
    return { name, seed, px, kind: PLANTS[name.split(':')[0]].kind, x, by, w: art.w, h: art.h, flip, art, bend: 0, vel: 0, phase: (seed % 628) / 100 };
  }

  // every visit gets one bush and four flowers: a pink, a yellow, a red and one more
  function pickGarden() {
    const one = (list) => list[Math.floor(Math.random() * list.length)];
    const tulip = Math.floor(Math.random() * 5);
    return {
      bush: ['bush:' + one([0, 1, 2])],
      grass: ['grass:0', 'grass:1', 'grass:2', 'spray', 'fan', 'grass:0', 'grass:2', 'fan', 'sprig'],
      flower: [tulip === 0 ? 'tulip:2' : 'star', tulip === 1 ? 'tulip:1' : 'butter', tulip > 2 ? 'tulip:0' : 'coral', one(['daisy', 'daisy', 'trio'])],
    };
  }

  function roomFor(it) {
    return it.kind === 'bush' ? it.w * 0.34 : 0;
  }

  // finds the roomiest free spot, either around the card or behind it
  function pickSpot(item, behind, gap, tries) {
    const { w, h } = item;
    let best = null;
    let bestScore = gap;
    for (let t = 0; t < tries; t++) {
      const x = rand(w / 2 + 4, Math.max(w / 2 + 5, W - w / 2 - 4));
      const by = rand(Math.min(h + 6, H - 4), H - 4);
      if (pieceHitsCard(x, by, w, h) !== behind) continue;
      let score = Infinity;
      for (const p of sceneryItems) {
        const d = Math.hypot(p.x - x, p.by - p.h / 2 - (by - h / 2)) - roomFor(p) - roomFor(item);
        score = Math.min(score, p.name === item.name && p.kind !== 'grass' ? d * 0.6 : d);
        if (score <= bestScore) break;
      }
      if (score > bestScore) {
        bestScore = score;
        best = { x, by };
      }
    }
    return best;
  }

  function rebuildSceneryLayers() {
    const shown = sceneryItems.filter((i) => !pieceHitsCard(i.x, i.by, i.w, i.h));
    sceneryFront = shown.filter((i) => i.kind !== 'bush').sort((a, b) => a.by - b.by);
    const bushes = shown.filter((i) => i.kind === 'bush').sort((a, b) => a.by - b.by);
    if (!W || !H) return;
    for (const i of shown) if (i.art.layers[0].ink) bake(i.art, DPR);
    sceneryBack = document.createElement('canvas');
    sceneryBack.width = W * DPR;
    sceneryBack.height = H * DPR;
    const g = sceneryBack.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (const b of bushes) drawScenery(g, b);
    if (raccoonsHidden && allGone()) drawMeadow([]);
  }

  function layoutScenery() {
    sceneryItems = [];
    const garden = pickGarden();
    const m = 28;
    const covered = Math.max(0, Math.min(W, cardBox.right + m) - Math.max(0, cardBox.left - m)) * Math.max(0, Math.min(H, cardBox.bottom + m) - Math.max(0, cardBox.top - m));
    const grow = (kind, i, behind, gap, tries) => {
      const name = garden[kind][i % garden[kind].length];
      const item = makeItem(name, Math.floor(rand(1, 1e9)), rand(...PLANTS[name.split(':')[0]].tall), 0, 0, Math.random() < 0.5);
      const spot = pickSpot(item, behind, gap, tries);
      if (spot) sceneryItems.push(Object.assign(item, spot));
      return spot;
    };
    for (const behind of [false, true]) {
      const area = behind ? covered : W * H - covered;
      const bushes = clamp(Math.round(area / 105000), 2, 14);
      const flowers = clamp(Math.round(area / 42000), 4, 36);
      for (let i = 0; i < bushes; i++) grow('bush', 0, behind, 40, 60);
      for (let i = 0; i < flowers; i++) grow('flower', i, behind, 50, 60);
      for (let i = 0, misses = 0; misses < 5 && i < 260; i++) if (!grow('grass', i, behind, 54, 70)) misses++;
    }
    rebuildSceneryLayers();
  }

  // raccoons

  const BASE_HEIGHT_PX = 110;
  const UNIT = BASE_HEIGHT_PX / 402;

  // the first raccoon you feed becomes your friend (localStorage only)
  const FRIEND_KEY = 'nick-raccoon-friend';
  const FRIEND_NAMES = ['Pookie', 'Mochi', 'Biscuit', 'Waffle', 'Churro', 'Dumpling', 'Noodle', 'Peanut', 'Maple', 'Alma', 'Pretzel', 'Toast', 'Bean', 'Nugget'];
  const NEW_VISIT_MS = 30 * 60 * 1000;
  let friend = loadFriend();
  let greetingDue = !!friend && Date.now() - friend.seen > NEW_VISIT_MS;

  function loadFriend() {
    try {
      const f = JSON.parse(localStorage.getItem(FRIEND_KEY));
      if (!f || typeof f.name !== 'string' || f.name.length > 20) return null;
      return { name: f.name, scale: clamp(Number(f.scale) || 0.8, 0.55, 1.05), cookies: Number(f.cookies) || 0, seen: Number(f.seen) || 0 };
    } catch (err) {
      return null;
    }
  }

  function saveFriend() {
    if (!friend) return;
    if (!greetingDue) friend.seen = Date.now();
    try {
      localStorage.setItem(FRIEND_KEY, JSON.stringify(friend));
    } catch (err) {
    }
  }

  function befriend(r) {
    friend = { name: FRIEND_NAMES[Math.floor(Math.random() * FRIEND_NAMES.length)], scale: r.scale, cookies: 1, seen: 0 };
    saveFriend();
    r.isFriend = true;
    r.hatPop = 0;
    r.hatWait = 0.3;
    r.say(`i'm ${friend.name}!`, 4);
  }

  function greet() {
    if (!greetingDue || raccoonsHidden || covered) return;
    const r = raccoons.find((it) => it.isFriend);
    if (!r) return;
    greetingDue = false;
    saveFriend();
    r.comeCloser();
    r.say("you're back!", 4);
    r.burst(3, 0.1);
  }

  const { lerp, smooth, step, newPose, render } = Drawings;
  const HOP = 200;

  class Raccoon {
    constructor(saved, scale) {
      this.scale = saved ? clamp(saved.scale, 0.55, 1.05) : scale || rand(0.55, 1.05);
      this.pixelScale = UNIT * this.scale;
      this.isFriend = false;
      this.hatPop = 1;
      this.hatWait = 0;
      this.bubble = null;
      this.x = rand(40, W - 40);
      this.y = rand(90, H - 40);
      if (!saved) this.place();
      this.dir = Math.random() < 0.5 ? 1 : -1;
      if (saved) {
        this.x = clamp(saved.x, 30 * this.scale, W - 30 * this.scale);
        this.y = clamp(saved.y, 80, H - 4);
        this.dir = saved.facing < 0 ? -1 : 1;
      }
      this.face = this.dir;
      this.turn = null;

      this.pose = newPose();
      this.t = rand(0, 20);
      this.act = 'idle';
      this.at = 0;
      this.rest = rand(0, 2.5);
      this.goal = null;
      this.job = null;
      this.full = false;
      this.trot = 0;
      this.hurry = 1;
      this.phase = rand(0, 1);
      this.gait = 0;
      this.height = 0;
      this.blink = rand(1, 4);
      this.blinkT = 9;
      this.peek = rand(0.5, 2);
      this.look = [0, 0];
      this.twitch = [9, 9, rand(2, 6)];
      this.crumbs = [];
      this.crumbBite = -1;
      this.hearts = [];
      this.heartSpawnQueue = [];
      this.s = {};
      for (const [name, k, d] of [
        ['by', 190, 17], ['pitch', 120, 15], ['stretch', 210, 15], ['head', 90, 13], ['hy', 150, 14], ['lx', 60, 13], ['ly', 60, 13],
        ['tail', 38, 6.5], ['tip', 26, 5], ['ears', 130, 12], ['arm', 70, 16], ['happy', 120, 21],
      ]) this.s[name] = { v: 0, vel: 0, to: 0, k, d };
    }

    place() {
      for (let i = 0; i < 30; i++) {
        const nx = rand(60 * this.scale, W - 60 * this.scale);
        const ny = rand(114 * this.scale, H - 12);
        if (overlapsCard(nx, ny, this.scale)) continue;
        if (i < 18 && tooCloseToOthers(nx, ny, 85, this)) continue;
        this.x = nx;
        this.y = ny;
        break;
      }
    }

    get facing() { return this.dir; }
    get moving() { return this.gait > 0.15 || this.act === 'hop'; }
    get away() { return this.act === 'flee' || this.act === 'dive' || this.act === 'gone' || this.act === 'climb'; }

    settle(rest) {
      this.act = 'idle';
      this.at = 0;
      this.rest = rest;
      this.goal = null;
      this.hurry = 1;
      this.behind = false;
      this.sink = 0;
    }

    // everyone runs to a bush, or off the page if there isn't one
    flee() {
      const from = this.behind ? this.act : '';
      this.job = null;
      this.goal = null;
      this.bubble = null;
      if (this.act === 'gone' || this.act === 'dive') return;
      if (from) {
        this.act = 'gone';
        return;
      }
      this.bush = pickBush(this);
      const b = this.bush, side = this.x < W / 2 ? -80 : W + 80;
      this.goal = { x: b ? b.x + rand(-0.2, 0.2) * b.w : side, y: b ? b.by - 1 : this.y };
      this.act = 'flee';
      this.at = -rand(0, 0.5);
      this.hurry = 1.5;
      const way = Math.sign(this.goal.x - this.x) || this.dir;
      if (way !== this.dir) {
        if (this.turn) this.turn = null, this.face = this.dir = way;
        else this.flip();
      }
    }

    comeBack() {
      if (this.act === 'flee') {
        this.settle(rand(0.2, 1));
        return;
      }
      this.bush = pickBush(this);
      const queue = raccoons.filter((o) => o !== this && o.act === 'climb' && o.bush === this.bush).length;
      this.at = -rand(0, 0.35) - queue * 0.7;
      this.act = 'climb';
      this.behind = true;
      this.sink = 1e3;
      if (this.bush) {
        this.x = this.bush.x + rand(-0.2, 0.2) * this.bush.w;
        this.y = this.bush.by - 1;
      } else {
        this.place();
        const spot = { x: this.x, y: this.y };
        this.x = this.x < W / 2 ? -60 : W + 60;
        this.settle(0);
        this.walkTo(spot.x, spot.y);
      }
    }

    // heads for the emptiest spot it can reach
    leaveBush() {
      const edge = 58 * this.scale, others = raccoons.filter((o) => o !== this && !(o.away && o.behind));
      let best = null, most = -Infinity;
      for (let i = 0; i < 70; i++) {
        const x = rand(edge, W - edge), y = rand(114 * this.scale, H - 8);
        if (overlapsCard(x, y, this.scale) || pathHitsCard(this.x, this.y, x, y, this.scale)) continue;
        const room = Math.min(260, ...others.map((o) => Math.hypot(x - (o.goal || o).x, (y - (o.goal || o).y) * 1.3)));
        const score = room - Math.hypot(x - this.x, y - this.y) * 0.12;
        if (score > most) most = score, best = { x, y };
      }
      if (!best) return;
      this.hurry = 1.5;
      this.walkTo(best.x, best.y);
    }

    walkTo(x, y) {
      this.act = 'walk';
      this.goal = { x, y };
    }

    wander() {
      if (this.stays) {
        this.rest = rand(3, 7);
        const to = rand(44, W - 116);
        if (Math.abs(to - this.x) > 40) this.walkTo(to, this.y);
        return;
      }
      const hopX = this.x + HOP * this.pixelScale * this.dir;
      if (Math.random() < 0.2 && hopX > 58 * this.scale && hopX < W - 58 * this.scale && !pathHitsCard(this.x, this.y, hopX, this.y, this.scale)) {
        this.act = 'hop';
        this.at = 0;
        this.landed = false;
        return;
      }
      for (let i = 0; i < 40; i++) {
        const way = Math.random() < 0.6 ? this.dir : -this.dir;
        const nx = this.x + way * rand(45, 230), ny = this.y + rand(-70, 70);
        if (nx < 58 * this.scale || nx > W - 58 * this.scale || ny < 114 * this.scale || ny > H - 8) continue;
        if (pathHitsCard(this.x, this.y, nx, ny, this.scale)) continue;
        if (i < 24 && tooCloseToOthers(nx, ny, 85, this)) continue;
        this.walkTo(nx, ny);
        return;
      }
      this.rest = rand(1, 3);
    }

    fetch(c, spot) {
      this.job = c;
      this.spot = spot;
      this.hurry = 1.55;
      if (this.act !== 'hop') this.walkTo(spot.x, spot.y);
    }

    arrive() {
      if (!this.job) {
        this.settle(rand(0.8, 3.4));
        return;
      }
      const way = this.job.x >= this.x ? 1 : -1;
      if (way !== this.dir) {
        if (!this.turn) this.flip(way);
        return;
      }
      if (this.turn || this.job.t < 0.6) return;
      this.goal = null;
      this.act = 'pick';
      this.at = 0;
    }

    flip() { this.turn = { t: 0, from: this.dir }; }

    comeCloser() {
      if (this.stays) return;
      const gap = 62 * this.scale + 8;
      const nx = this.x < cardBox.left ? cardBox.left - gap : this.x > cardBox.right ? cardBox.right + gap : this.x;
      if (nx < 30 * this.scale || nx > W - 30 * this.scale || pathHitsCard(this.x, this.y, nx, this.y, this.scale)) return;
      if (Math.abs(nx - this.x) > 20) this.walkTo(nx, this.y);
    }

    say(text, duration) {
      this.bubble = { text, age: 0, duration };
    }

    evict() {
      if (this.away || !overlapsCard(this.x, this.y, this.scale)) return;
      const halfW = 62 * this.scale;
      const h = 112 * this.scale;
      const cands = [
        { x: cardBox.left - halfW - 10, y: this.y },
        { x: cardBox.right + halfW + 10, y: this.y },
        { x: this.x, y: cardBox.top - 10 },
        { x: this.x, y: cardBox.bottom + h + 10 },
      ].filter(
        (c) => c.x >= halfW && c.x <= W - halfW && c.y >= 60 && c.y <= H - 4 && !overlapsCard(c.x, c.y, this.scale)
      );
      if (!cands.length) return;
      cands.sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y));
      this.x = cands[0].x;
      this.y = cands[0].y;
      if (this.act !== 'eat') this.settle(rand(0.2, 0.8));
    }

    startEating() {
      if (this.isFriend) {
        friend.cookies++;
        saveFriend();
        if (this.stays) setTimeout(() => { if (!this.bubble) this.say(friend.name, 2.4); }, 2700);
        else if (!this.bubble) this.say(friend.name, 2.6);
      }
      this.job = null;
      this.goal = null;
      this.hurry = 1;
      this.act = 'eat';
      this.at = 0;
      this.height = 0;
      this.crumbBite = -1;
      this.burst(Math.random() < 0.7 ? 3 : 4, 1.1);
    }

    dropCrumbs(bite, f) {
      if (f < 0.2 || bite === this.crumbBite) return;
      this.crumbBite = bite;
      for (let i = 0; i < 2; i++) {
        this.crumbs.push({
          x: this.x + (80 * this.dir * this.pixelScale) + rand(-4, 4), y: this.y - 150 * this.pixelScale,
          vx: rand(-18, 18), vy: rand(-26, -8), life: 1, r: rand(1.1, 2.1) * (0.6 + this.scale * 0.5), dark: Math.random() < 0.3,
        });
      }
    }

    burst(count, wait) {
      const wide = count > 3 ? 2.75 : 2.2, first = -Math.PI / 2 - wide / 2;
      this.heartAngles = Array.from({ length: count }, (_, i) => first + (wide * i) / (count - 1) + rand(-0.08, 0.08));
      this.heartAngles.sort(() => Math.random() - 0.5);
      this.heartSpawnQueue = Array.from({ length: count }, (_, i) => wait + i * 0.17);
    }

    nextHeart() {
      let v;
      do v = Math.floor(Math.random() * HEARTS.length); while (this.hearts.some((h) => h.variant === v));
      return v;
    }

    spawnHeart() {
      const headHeight = BASE_HEIGHT_PX * this.scale;
      const headCenterX = this.x;
      const headCenterY = this.y - headHeight * 0.88;
      const angle = this.heartAngles.pop();
      const size = Math.max(17, 21 * this.scale) * rand(0.9, 1.15);
      const startRadius = size * 1.35;
      const dirX = Math.cos(angle);
      const dirY = Math.sin(angle);
      const speed = rand(32, 38);
      if (this.stays) {
        // no room above the head, so they float off in front
        const n = this.heartAngles.length;
        this.hearts.push({
          x: this.x + this.dir * (48 + n * 21), y: this.y - 30 - (n % 2) * 13, vx: this.dir * rand(5, 9), vy: -11,
          life: 1, variant: this.nextHeart(), size, rot: rand(-0.25, 0.25), rotSpeed: rand(-0.2, 0.2), popScale: 0,
        });
        return;
      }
      this.hearts.push({
        x: headCenterX + dirX * startRadius,
        y: headCenterY + dirY * startRadius,
        vx: dirX * speed,
        vy: dirY * speed - 10,
        life: 1,
        variant: this.nextHeart(),
        size,
        rot: rand(-0.25, 0.25),
        rotSpeed: rand(-0.2, 0.2),
        popScale: 0,
      });
    }

    update(dt) {
      if (this.act === 'gone') return;
      if (this.bubble) {
        this.bubble.age += dt;
        if (this.bubble.age >= this.bubble.duration) this.bubble = null;
      }
      for (const c of this.crumbs) {
        c.vy += 70 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.life -= dt * 1.1;
      }
      this.crumbs = this.crumbs.filter((c) => c.life > 0);

      for (const h of this.hearts) {
        const drag = 1 - Math.min(1, 1.0 * dt);
        h.vx *= drag;
        h.vy *= drag;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.rot += h.rotSpeed * dt;
        h.life -= dt * 0.85;
        h.popScale = Math.min(1, h.popScale + dt * 6);
      }
      this.hearts = this.hearts.filter((h) => h.life > 0);
      if (this.heartSpawnQueue.length) {
        for (let i = this.heartSpawnQueue.length - 1; i >= 0; i--) {
          this.heartSpawnQueue[i] -= dt;
          if (this.heartSpawnQueue[i] <= 0) {
            this.spawnHeart();
            this.heartSpawnQueue.splice(i, 1);
          }
        }
      }


      if (this.job && this.act === 'idle') this.walkTo(this.spot.x, this.spot.y);
      const n = Math.max(1, Math.ceil(dt / 0.009));
      for (let i = 0; i < n; i++) this.tick(dt / n);
    }

    tick(dt) {
      const s = this.s, p = this.pose;
      this.t += dt;
      this.at += dt;
      const t = this.t;
      let by = 0, pitch = 0, stretch = 0, head = 0, hy = 0, tail = 0, tip = 0, ears = 0, arm = 0, happy = 0, want = 0, mouth = 0;
      const feet = { BN: [0, 0, 0], BF: [0, 0, 0], FN: [0, 0, 0], FF: [0, 0, 0] };

      if (this.act === 'idle') {
        if (!this.bubble) this.rest -= dt;
        if (this.rest <= 0) this.wander();
      }

      if (this.act === 'walk') {
        if (this.goal) {
          const dx = this.goal.x - this.x, far = Math.hypot(dx, this.goal.y - this.y);
          const way = Math.sign(dx) || this.dir;
          if (Math.abs(dx) > 6 && way !== this.dir && !this.turn) this.flip(way);
          want = clamp(far / (75 * this.scale) + 0.12, 0, 1);
          if (far < 3) this.arrive();
        } else want = 1;
        if (this.turn) want *= 0.25;
      }
      if (this.act === 'flee') {
        const far = Math.hypot(this.goal.x - this.x, this.goal.y - this.y);
        want = this.at < 0 ? 0 : this.turn ? 0.3 : clamp(far / (110 * this.scale) + 0.35, 0, 1);
        if (far < 3) {
          this.act = this.bush ? 'dive' : 'gone';
          this.at = 0;
          this.goal = null;
          want = 0;
        }
      }
      this.trot += ((this.act === 'flee' ? 1 : 0) - this.trot) * (1 - Math.exp(-dt * 4));
      this.gait += (want - this.gait) * (1 - Math.exp(-dt * (want > this.gait ? 4.5 : 7)));
      if (this.gait < 0.004) this.gait = 0;
      const g = this.gait;
      if (g) {
        const stride = lerp(62, 96, this.trot), duty = lerp(0.62, 0.52, this.trot), beat = 1.55 * this.hurry;
        this.phase = (this.phase + dt * beat) % 1;
        const go = (beat * stride * g) / duty;
        if (this.goal) {
          const dx = this.goal.x - this.x, dy = this.goal.y - this.y, d = Math.hypot(dx, dy) || 1;
          const far = Math.min(go * dt * this.pixelScale, d);
          this.x += (dx / d) * far;
          this.y += (dy / d) * far;
        }
        for (const [leg, off] of [['BN', 0], ['FN', 0.27], ['BF', 0.5], ['FF', 0.77]]) {
          const q = (this.phase + off) % 1;
          if (q < duty) feet[leg] = [stride * (0.5 - q / duty) * g, 0, 0];
          else {
            const u = (q - duty) / (1 - duty), lift = Math.sin(Math.PI * Math.pow(u, 0.85));
            feet[leg] = [stride * (smooth(u) - 0.5) * g, -19 * lift * g, lerp(0.42, -0.22, u) * Math.sin(Math.PI * u) * g];
          }
        }
        const a = this.phase * Math.PI * 2;
        by += (3 + 3.2 * Math.cos(a * 2 + 0.6)) * g * (1 + 0.9 * this.trot);
        ears += 0.16 * this.trot * g;
        pitch += 0.016 * Math.sin(a + 0.5) * g;
        head += 0.022 * Math.sin(a - 0.5) * g;
        hy += 2.6 * Math.cos(a * 2 - 0.9) * g;
        tail += (0.05 + 0.075 * Math.sin(a - 0.4)) * g;
        tip += 0.17 * Math.sin(a - 1.5) * g;
      }

      let height = 0;
      const leap = this.bush ? this.bush.h * 0.95 : 0;
      if (this.act === 'dive') {
        const a = this.at;
        pitch += a < 0.34 ? -0.12 * smooth(a / 0.16) : lerp(-0.12, 0.12, smooth((a - 0.34) / 0.2));
        if (a < 0.34) height = (leap * Math.sin((a / 0.34) * Math.PI * 0.5)) / this.pixelScale;
        else {
          const u = (a - 0.34) / 0.44;
          this.behind = true;
          this.sink = -leap + (leap + 122 * this.scale) * u * u;
          if (u >= 1) this.act = 'gone';
        }
      } else if (this.act === 'climb') {
        const a = this.at;
        if (a > 0 && a < 0.45) this.sink = -leap + (leap + 122 * this.scale) * (1 - a / 0.45) ** 2;
        else if (a >= 0.45) {
          const u = (a - 0.45) / 0.34;
          this.behind = false;
          this.sink = 0;
          height = (leap * (1 - u * u)) / this.pixelScale;
          if (u >= 1) {
            height = 0;
            s.by.vel += 430; s.stretch.vel -= 0.75; s.hy.vel += 190;
            this.settle(rand(1, 3));
            this.leaveBush();
          }
        }
      }
      if (this.act === 'gone') this.gait = 0;
      if (this.act === 'hop') {
        const ready = 0.3, air = 0.6, settle = 0.42, a = this.at;
        if (a < ready) {
          const u = smooth(a / ready);
          by += 38 * u; pitch += 0.05 * u; ears += 0.24 * u; tail -= 0.16 * u; head += 0.03 * u; stretch -= 0.05 * u;
        } else if (a < ready + air) {
          const u = (a - ready) / air, v = 1 - 2 * u;
          height = 86 * 4 * u * (1 - u);
          this.x += (HOP * this.pixelScale * this.dir * dt) / air;
          pitch += -0.15 * v; stretch += 0.05 * Math.abs(v); ears += 0.2 * v; tail += -0.3 * v; tip += -0.34 * v; head += 0.08 * v; by -= 5;
          const tuck = Math.sin(Math.PI * u), fold = step(0, 0.25, u) * (1 - step(0.75, 1, u));
          feet.FF = [26 * tuck, -20 * fold, -0.34 * fold];
          feet.FN = [22 * tuck, -24 * fold, -0.3 * fold];
          const trail = step(0, 0.2, u) * (1 - step(0.45, 0.95, u));
          feet.BN = [-30 * trail + 6 * fold, 2 - 12 * fold, 0.62 * trail];
          feet.BF = [-26 * trail + 6 * fold, 2 - 14 * fold, 0.55 * trail];
        } else {
          if (!this.landed) {
            this.landed = true;
            s.by.vel += 430; s.stretch.vel -= 0.75; s.hy.vel += 190; s.head.vel += 0.5; s.tip.vel += 1.8;
          }
          if (a > ready + air + settle) {
            this.settle(rand(0.8, 3));
          }
        }
      }
      this.height = height;

      if (this.act === 'eat') {
        const a = this.at, bites = 6, first = 0.7, every = 0.5, end = first + bites * every;
        if (a < end + 0.15) {
          arm = 1;
          ears += 0.05;
          const u = (a - first) / every, i = Math.floor(u), f = u - i;
          if (u >= 0 && i < bites) {
            const nib = Math.sin(Math.PI * clamp(f / 0.42, 0, 1));
            mouth = nib;
            p.eaten = (i + step(0.16, 0.3, f)) / 7;
            hy += 9 * nib + (f > 0.42 ? 2.6 * Math.sin((f - 0.42) * 32) : 0);
            mouth += f > 0.42 ? 0.16 * (1 + Math.sin((f - 0.42) * 32)) : 0;
            this.ay = -13 * nib;
            this.nib = nib;
            happy = i > 0 || f > 0.4 ? 1 : 0;
            this.dropCrumbs(i, f);
          } else {
            p.eaten = u < 0 ? 0 : 1;
            this.ay = 0;
            happy = u < 0 ? 0 : 1;
          }
          tail += 0.09 * Math.sin(t * 5.2);
          tip += 0.2 * Math.sin(t * 5.2 - 1);
        } else {
          happy = a < end + 1.3 ? 1 : 0;
          tail += 0.14 * Math.sin(t * 7);
          tip += 0.26 * Math.sin(t * 7 - 1);
          if (a > end + 1.2) {
            if (!friend) befriend(this);
            this.settle(rand(0.4, 1.6));
          }
        }
      } else p.eaten = 0;

      if (this.act === 'pick') {
        const u = Math.sin(Math.PI * clamp(this.at / 0.62, 0, 1));
        by += 34 * u; head += 0.24 * u; hy += 30 * u; pitch += 0.05 * u; tail -= 0.12 * u; ears += 0.1 * u;
        if (this.at > 0.34 && this.job) {
          this.job.gone = true;
          this.job = null;
        }
        if (this.at > 0.46) this.startEating();
      }

      const calm = 1 - Math.min(1, g * 1.5);
      const breath = Math.sin(t * 2.1);
      by += -1.6 * breath * calm;
      hy += -1.3 * Math.sin(t * 2.1 - 0.7) * calm;
      tail += (0.045 * Math.sin(t * 0.9) + 0.02 * Math.sin(t * 1.7 + 2)) * calm;
      tip += (0.13 * Math.sin(t * 0.9 - 1.1) + 0.05 * Math.sin(t * 2.3)) * calm;

      this.peek -= dt;
      const eye = this.job ? [this.job.x, this.job.by] : cookieInHand && hasMouse && this.act !== 'eat' && Math.hypot(mouseX - this.x, mouseY - this.y + 60 * this.scale) < 230 ? [mouseX, mouseY] : null;
      if (eye) {
        const reach = 90 * this.scale;
        this.look = [clamp(((eye[0] - this.x) * this.face) / reach, -1, 1) * 12, clamp((eye[1] - this.y + 62 * this.scale) / reach, -1, 1) * 8];
        this.peek = 0.6;
      } else if (this.peek <= 0) {
        this.peek = rand(1.1, 3.4);
        const far = this.act === 'walk' || this.act === 'eat' ? 0.3 : 1;
        this.look = Math.random() < 0.35 ? [0, 0] : [rand(-13, 11) * far, rand(-6, 6) * far];
      }
      head += this.look[1] * 0.004 + this.look[0] * 0.0022;

      if (this.turn) {
        const u = (this.turn.t += dt) / 0.44, w = smooth(clamp(u, 0, 1));
        this.face = this.turn.from * Math.cos(Math.PI * w);
        this.look = [0, 0];
        by += 9 * Math.sin(Math.PI * w);
        if (u >= 1) { this.face = this.dir = -this.turn.from; this.turn = null; }
      }

      Object.assign(s.by, { to: by }); s.pitch.to = pitch; s.stretch.to = stretch; s.head.to = head; s.hy.to = hy;
      s.lx.to = this.look[0]; s.ly.to = this.look[1]; s.tail.to = tail; s.tip.to = tip; s.ears.to = ears; s.arm.to = arm; s.happy.to = happy;
      for (const q of Object.values(s)) {
        q.vel += ((q.to - q.v) * q.k - q.vel * q.d) * dt;
        q.v += q.vel * dt;
      }

      this.blink -= dt;
      this.blinkT += dt;
      if (this.blink <= 0) { this.blinkT = 0; this.blink = Math.random() < 0.18 ? 0.3 : rand(1.8, 5); }
      const b = this.blinkT;
      p.open = b < 0.07 ? 1 - smooth(b / 0.07) : b < 0.11 ? 0 : b < 0.24 ? smooth((b - 0.11) / 0.13) : 1;

      const tw = this.twitch;
      tw[0] += dt; tw[1] += dt; tw[2] -= dt;
      if (tw[2] <= 0) { tw[Math.random() < 0.5 ? 0 : 1] = 0; tw[2] = rand(2.5, 7); }
      const flick = (q) => (q < 0.36 ? 0.24 * Math.sin((q / 0.36) * Math.PI * 3) * (1 - q / 0.36) : 0);

      this.hatWait = Math.max(0, this.hatWait - dt);
      if (!this.hatWait) this.hatPop = Math.min(1, this.hatPop + dt * 2.6);
      const hp = this.hatPop - 1;
      p.hat = this.isFriend ? 1 + hp * hp * (2.7 * hp + 1.7) : 0;
      p.hatUp = Math.max(0, this.height * 0.1 * (this.at > 0.6 ? 1 : 0));

      p.by = s.by.v;
      p.pitch = s.pitch.v;
      p.sy = 1 + s.stretch.v + 0.006 * breath * calm;
      p.sx = 1 - s.stretch.v * 0.6;
      p.head = s.head.v;
      p.hy = s.hy.v;
      p.hx = s.lx.v * 0.35;
      p.lx = s.lx.v;
      p.ly = s.ly.v;
      p.tail = s.tail.v;
      p.tip = s.tip.v;
      p.earL = -s.ears.v + flick(tw[0]);
      p.earR = s.ears.v - flick(tw[1]);
      p.arm = clamp(s.arm.v, 0, 1);
      p.happy = clamp(s.happy.v, 0, 1);
      p.mouth = clamp(mouth, 0, 1);
      p.sniff = calm * 1.3 * Math.max(0, Math.sin(t * 0.7)) * Math.sin(t * 15);
      p.ax = 0;
      p.ay = (this.act === 'eat' ? this.ay || 0 : 0) + (1 - p.arm) * 70;
      if (p.arm > 0.02 && p.arm <= 0.55) {
        const u = smooth(p.arm / 0.55);
        feet.FN = [43 * u, -42 * u, 0];
      }
      for (const leg of ['BN', 'BF', 'FN', 'FF']) {
        for (let i = 0; i < 3; i++) p[leg][i] += (feet[leg][i] - p[leg][i]) * (g > 0.2 ? 1 : 1 - Math.exp(-dt * 26));
      }
    }


    hitTest(px, py) {
      const cy = this.y - 45 * this.scale;
      const r = 45 * this.scale;
      return Math.hypot(px - this.x, py - cy) < r;
    }

    draw(ctx) {
      const k = this.pixelScale, wide = Math.abs(this.face), side = this.face < 0 ? -1 : 1;
      const lift = 1 - Math.min(0.45, this.height / 200);
      this.pose.f = wide;
      ctx.save();
      if (this.behind) {
        ctx.beginPath();
        ctx.rect(this.x - 200, this.y - 400, 400, 394);
        ctx.clip();
        ctx.translate(this.x, this.y + this.sink);
      } else {
        ctx.translate(this.x, this.y);
        ctx.fillStyle = `rgba(50, 42, 20, ${(0.17 * lift).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(-2 * k * this.face, -2 * k, 158 * k * lift * (0.62 + 0.38 * wide), 18 * k * lift, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.scale(k * side, k);
      ctx.translate(-250, -427 - this.height);
      render(ctx, this.pose, false);
      ctx.restore();
    }

    drawExtras(ctx) {
      for (const c of this.crumbs) {
        ctx.globalAlpha = clamp(c.life * 1.6, 0, 1);
        ctx.fillStyle = c.dark ? '#54341f' : '#c08a45';
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (const h of this.hearts) {
        const [left, top, right, bottom] = HEARTS[h.variant];
        const w = right - left, tall = bottom - top;
        const heartScale = (h.size * h.popScale) / Math.sqrt(w * tall);
        const fadeAlpha = Math.min(1, h.life / 0.35);
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, fadeAlpha));
        ctx.translate(h.x, h.y);
        ctx.rotate(h.rot);
        ctx.drawImage(
          heartSheet,
          left, top, w, tall,
          (-w / 2) * heartScale, (-tall / 2) * heartScale, w * heartScale, tall * heartScale
        );
        ctx.restore();
      }
    }

    drawBubble(ctx) {
      if (!this.bubble) return;
      const { text, age, duration } = this.bubble;
      const gap = 6;
      const left = this.x > cardBox.right ? cardBox.right + gap : gap;
      const right = this.x < cardBox.left ? cardBox.left - gap : W - gap;
      const padX = 11;
      const lineH = 18;
      ctx.save();
      ctx.font = "500 15px 'Fredoka', sans-serif";
      const measure = (lines) => Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2;
      let lines = [text];
      if (measure(lines) > right - left) lines = text.split(' ');
      const fit = Math.min(1, (right - left) / measure(lines));
      const w = measure(lines);
      const h = lines.length * lineH + 9;

      const headY = this.y - (this.isFriend ? 412 : 392) * this.pixelScale;
      let cx = clamp(this.x + 76 * this.pixelScale * this.facing, left + (w * fit) / 2, right - (w * fit) / 2);
      let bottom = headY - 10;
      const underCard = this.x >= cardBox.left && this.x <= cardBox.right && this.y > cardBox.bottom && bottom - h < cardBox.bottom;
      const beside = underCard || bottom - h < 4;
      if (beside) {
        const dir = this.x < (left + right) / 2 ? 1 : -1;
        cx = clamp(this.x + dir * (60 * this.scale + w / 2), left + (w * fit) / 2, right - (w * fit) / 2);
        bottom = Math.max(h + 4, headY + h + 12);
      }

      const show = Math.min(1, age / 0.18, (duration - age) / 0.3);
      ctx.globalAlpha = Math.max(0, show);
      ctx.translate(cx, bottom);
      ctx.scale(fit * (0.85 + 0.15 * show), fit * (0.85 + 0.15 * show));
      ctx.lineJoin = 'round';
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#3b4a2d';
      ctx.fillStyle = '#fffaf0';
      const rad = 12;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + rad, -h);
      ctx.arcTo(w / 2, -h, w / 2, 0, rad);
      ctx.arcTo(w / 2, 0, -w / 2, 0, rad);
      if (!beside) {
        ctx.lineTo(5, 0);
        ctx.lineTo(0, 6);
        ctx.lineTo(-5, 0);
      }
      ctx.arcTo(-w / 2, 0, -w / 2, -h, rad);
      ctx.arcTo(-w / 2, -h, w / 2, -h, rad);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3b4a2d';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((l, i) => ctx.fillText(l, 0, -h + 5 + lineH * (i + 0.5)));
      ctx.restore();
    }
  }

  let raccoons = [];

  function pickBush(r) {
    let best = null, least = Infinity;
    for (const b of sceneryItems) {
      if (b.kind !== 'bush' || pieceHitsCard(b.x, b.by, b.w, b.h) || pathHitsCard(r.x, r.y, b.x, b.by, r.scale)) continue;
      const taken = raccoons.filter((o) => o !== r && o.bush === b && o.away).length;
      const cost = Math.hypot(b.x - r.x, b.by - r.y) + taken * 130;
      if (cost < least) least = cost, best = b;
    }
    return best;
  }

  // cookies dropped in the grass
  let dropped = [];

  function dropCookie(x, y) {
    if (dropped.length >= 6) return false;
    const by = clamp(y + 14, 84, H - 5);
    const c = { x: clamp(x, 16, W - 16), by, from: by - y, t: 0, fall: true, eater: null, spin: rand(-0.5, 0.5), roll: null };
    const to = openGrass(c);
    if (to !== c.x) c.roll = { from: c.x, to, time: 0.35 + Math.abs(to - c.x) / 330 };
    dropped.push(c);
    return true;
  }

  // a cookie nobody could stand next to rolls out to the side
  function openGrass(c) {
    const free = (x) => [1, -1].some((side) => {
      const sx = x - side * 38;
      return x > 16 && x < W - 16 && sx > 30 && sx < W - 30 && !overlapsCard(sx, clamp(c.by + 2, 80, H - 4), 0.82, 4);
    });
    for (let d = 0; d < W; d += 6) {
      if (free(c.x + d)) return c.x + d;
      if (free(c.x - d)) return c.x - d;
    }
    return c.x;
  }

  function standBy(r, c) {
    const reach = 46 * r.scale, first = r.x <= c.x ? 1 : -1;
    for (const side of [first, -first]) {
      const x = c.x - side * reach, y = clamp(c.by + 2, 80, H - 4);
      if (x < 34 * r.scale || x > W - 34 * r.scale || overlapsCard(x, y, r.scale) || pathHitsCard(r.x, r.y, x, y, r.scale)) continue;
      return { x, y, side };
    }
    return null;
  }

  function tendCookies(dt) {
    for (const c of dropped) {
      c.t += dt;
      if (c.roll) {
        const u = clamp((c.t - 0.3) / c.roll.time, 0, 1), x = c.roll.from + (c.roll.to - c.roll.from) * (1 - (1 - u) ** 2);
        c.spin += (x - c.x) / 11.5;
        c.x = x;
        if (u < 1) continue;
        c.roll = null;
      }
      if (c.eater && (c.eater.job !== c || !raccoons.includes(c.eater))) c.eater = null;
      if (!c.eater && c.t > 0.3) {
        const near = raccoons.filter((r) => !r.job && r.act !== 'eat' && !r.away).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.by) - Math.hypot(b.x - c.x, b.y - c.by));
        for (const r of near) {
          const spot = standBy(r, c);
          if (!spot) continue;
          c.eater = r;
          r.fetch(c, spot);
          break;
        }
      }
    }
    dropped = dropped.filter((c) => !c.gone && (c.eater || c.t < 30));
  }

  function drawDropped(ctx, c) {
    const R = 11.5, t = c.t;
    let up = 0;
    if (t < 0.22) up = c.from * (1 - (t / 0.22) ** 2);
    else if (t < 0.44) up = 7 * Math.sin((Math.PI * (t - 0.22)) / 0.22);
    else if (t < 0.56) up = 2 * Math.sin((Math.PI * (t - 0.44)) / 0.12);
    ctx.save();
    if (!c.eater) ctx.globalAlpha = clamp(30 - t, 0, 1);
    ctx.fillStyle = 'rgba(50, 42, 20, 0.18)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.by, R * 0.95, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(c.x, c.by - R + 1 - up);
    ctx.rotate(c.spin);
    cookie(ctx, 0, 0, R, 0);
    ctx.restore();
  }

  function initRaccoons(savedList) {
    raccoons = [];
    if (savedList && savedList.length) {
      for (const sv of savedList) raccoons.push(new Raccoon(sv));
      if (friend) raccoons[Math.max(0, savedList.findIndex((sv) => sv.friend))].isFriend = true;
      for (const r of raccoons) r.evict();
      return;
    }
    const area = W * H;
    const count = Math.max(6, Math.min(13, Math.round(area / 105000)));
    const roomScale = Math.max(0.55, (Math.max(cardBox.left, W - cardBox.right) - 14) / 124);
    for (let i = 0; i < count; i++) raccoons.push(new Raccoon(null, friend && i === 0 ? Math.min(friend.scale, roomScale) : 0));
    if (friend) raccoons[0].isFriend = true;
    for (const r of raccoons) r.evict();
  }

  // cookie cursor

  let mouseX = W / 2, mouseY = H / 2;
  let mouseVX = 0;
  let hasMouse = false;
  let mouseInWindow = false;
  let cookieInHand = false;

  function updateCursorVisibility(overCard) {
    cookieInHand = mouseInWindow && !overCard;
    cursorEl.classList.toggle('hidden', !cookieInHand);
  }

  const touchOnly = !!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches);
  let lastTouch = -1e9;
  if (touchOnly) cursorEl.style.display = 'none';
  cursorEl.classList.add('hidden');

  function onPointerMove(e) {
    // ignore the fake mousemove after a tap
    if (touchOnly || performance.now() - lastTouch < 800) return;
    if (e.target.closest && e.target.closest('.playground')) {
      hasMouse = false;
      return;
    }
    if (hasMouse) mouseVX += (e.clientX - mouseX) * 12;
    mouseX = e.clientX;
    mouseY = e.clientY;
    hasMouse = true;
    mouseInWindow = true;
    cursorEl.style.transform = `translate(${mouseX}px, ${mouseY}px)`;
    updateCursorVisibility(!!((cardEl && cardEl.contains(e.target)) || (e.target.closest && e.target.closest('.toast'))));
  }

  document.addEventListener('mousemove', onPointerMove);
  document.addEventListener('mouseleave', () => {
    mouseInWindow = false;
    updateCursorVisibility(false);
  });
  document.addEventListener('mouseenter', () => {
    mouseInWindow = true;
    updateCursorVisibility(false);
  });

  const cursorArt = document.createElement('canvas');
  cursorArt.width = cursorArt.height = 38 * DPR;
  const cg = cursorArt.getContext('2d');
  cg.scale(DPR, DPR);
  cookie(cg, 19, 19, 16.5, 0);
  cursorEl.querySelector('.cookie-visual').appendChild(cursorArt);

  let pulseTimer = null;
  function pulseCursor(ms) {
    clearTimeout(pulseTimer);
    cursorEl.classList.add('pulse');
    pulseTimer = setTimeout(() => cursorEl.classList.remove('pulse'), ms);
  }

  const onGrass = (e) => !perch && !raccoonsHidden && !covered && heartSheet && !(e.target.closest && e.target.closest('.card, .toast, .playground, a, button'));

  document.addEventListener('click', (e) => {
    if (touchOnly || e.button !== 0 || performance.now() - lastTouch < 800 || !onGrass(e)) return;
    if (dropCookie(e.clientX, e.clientY)) {
      pulseCursor(420);
      dismissHint();
    }
  });

  let tap = null;
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    lastTouch = performance.now();
    tap = onGrass(e) ? { x: e.clientX, y: e.clientY, at: lastTouch } : null;
  });
  document.addEventListener('pointercancel', () => { tap = null; });
  document.addEventListener('pointerup', (e) => {
    if (!tap || e.pointerType === 'mouse') return;
    lastTouch = performance.now();
    const still = Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 12 && lastTouch - tap.at < 500;
    tap = null;
    if (!still) return;
    const hit = raccoons.find((r) => r.act !== 'eat' && !r.away && (r.hitTest(e.clientX, e.clientY) || r.hitTest(e.clientX, e.clientY - 18 * r.scale)));
    if (hit) hit.startEating();
    else dropCookie(e.clientX, e.clientY);
    dismissHint();
  });

  const calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const HIDDEN_KEY = 'nick-raccoons-hidden';
  let raccoonsHidden = false;
  try {
    raccoonsHidden = localStorage.getItem(HIDDEN_KEY) === '1';
  } catch (err) {
  }

  function addRaccoonToggle() {
    const links = cardEl && cardEl.querySelector('.links');
    if (!links) return;
    links.insertAdjacentHTML('afterend', '<button type="button" class="raccoon-toggle"></button>');
    cardEl.querySelector('.raccoon-toggle').addEventListener('click', () => {
      raccoonsHidden = !raccoonsHidden;
      try {
        localStorage.setItem(HIDDEN_KEY, raccoonsHidden ? '1' : '0');
      } catch (err) {
      }
      dropped = [];
      for (const r of raccoons) {
        if (!raccoonsHidden) r.comeBack();
        else if (calm) r.act = 'gone';
        else r.flee();
      }
      applyRaccoonsHidden();
      if (raccoonsHidden) dismissHint();
      else {
        showHint();
        setTimeout(greet, 2200);
      }
    });
    applyRaccoonsHidden();
  }

  function applyRaccoonsHidden() {
    document.documentElement.classList.toggle('raccoons-hidden', raccoonsHidden);
    const btn = cardEl && cardEl.querySelector('.raccoon-toggle');
    if (btn) btn.textContent = raccoonsHidden ? 'bring back raccoons' : 'hide raccoons';
    if (heartSheet) runScene();
  }

  const HINT_KEY = 'nick-feed-hint-seen';
  let hintEl = null;
  let hintTimer = null;

  function dismissHint() {
    if (!hintEl) return;
    clearTimeout(hintTimer);
    hintEl.classList.remove('in');
    const el = hintEl;
    hintEl = null;
    setTimeout(() => el.remove(), 400);
  }

  function showHint() {
    if (raccoonsHidden || friend || covered || perch) return;
    try {
      if (sessionStorage.getItem(HINT_KEY)) return;
      sessionStorage.setItem(HINT_KEY, '1');
    } catch (err) {
    }
    hintEl = document.createElement('div');
    hintEl.className = 'toast';
    hintEl.setAttribute('role', 'status');
    hintEl.innerHTML =
      '<button class="toast-x" type="button" aria-label="close">×</button>' +
      '<p>' + (touchOnly ? 'psst, tap a raccoon to feed it a cookie, or tap the grass to drop one.' : 'psst, that cookie is for the raccoons: move it over one to feed it, or click to drop it in the grass.') + '</p>' +
      '<p class="toast-fine">just on this website, please! real raccoons shouldn\'t eat human food: urban raccoons that did were heavier and had higher blood sugar.</p>';
    hintEl.querySelector('.toast-x').addEventListener('click', dismissHint);
    document.body.appendChild(hintEl);
    requestAnimationFrame(() => requestAnimationFrame(() => hintEl && hintEl.classList.add('in')));
    hintTimer = setTimeout(dismissHint, 14000);
  }

  // night
  const darken = (c, w, h) => {
    if (!night.level) return;
    c.save();
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = `rgba(28, 44, 74, ${0.37 * night.level})`;
    c.fillRect(0, 0, w, h);
    c.restore();
  };

  let fireflies = [];
  const glow = document.createElement('canvas');
  glow.width = glow.height = 64;
  {
    const g = glow.getContext('2d'), fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, 'rgba(255, 244, 170, 1)');
    fade.addColorStop(0.12, 'rgba(255, 232, 120, 0.85)');
    fade.addColorStop(0.3, 'rgba(240, 214, 90, 0.28)');
    fade.addColorStop(1, 'rgba(230, 210, 90, 0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, 64, 64);
  }

  function scatterFireflies(n = clamp(Math.round((W * H) / 17000), 26, 90)) {
    fireflies = Array.from({ length: n }, () => {
      let x, y, tries = 0;
      do x = Math.random(), y = Math.random();
      while (tries++ < 8 && x * W > cardBox.left && x * W < cardBox.right && y * H > cardBox.top && y * H < cardBox.bottom);
      return { x, y, size: rand(16, 36), a: rand(0, 9), b: rand(0, 9), wide: rand(18, 46), pace: rand(0.16, 0.34), beat: rand(0.7, 1.3) };
    });
  }

  function drawFireflies(c, list) {
    if (!night.level) return;
    const t = performance.now() / 1000;
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const f of list) {
      const shine = (0.5 + 0.5 * Math.sin(t * f.beat + f.b)) ** 2;
      if (shine < 0.02) continue;
      const x = f.x * W + Math.sin(t * f.pace + f.a) * f.wide + Math.sin(t * f.pace * 2.3 + f.b) * 9;
      const y = f.y * H + Math.cos(t * f.pace * 1.3 + f.b) * f.wide * 0.7;
      c.globalAlpha = shine * night.level;
      c.drawImage(glow, x - f.size / 2, y - f.size / 2, f.size, f.size);
    }
    c.restore();
  }

  document.addEventListener('nightfall', () => { if (heartSheet && !perch && allGone()) runScene(); });

  // on small screens one raccoon lives on top of the card
  let perch = null;
  let pctx = null;

  function fitPerch() {
    W = cardEl.clientWidth;
    H = 84;
    perch.width = W * DPR;
    perch.height = H * DPR;
    pctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cardBox = { left: W, right: W, top: H, bottom: H };
    for (const r of raccoons) r.x = clamp(r.x, 44, W - 116);
  }

  function openPerch() {
    perch = document.createElement('canvas');
    perch.className = 'perch';
    perch.setAttribute('role', 'button');
    perch.setAttribute('aria-label', 'Give the raccoon a cookie');
    pctx = perch.getContext('2d');
    cardEl.append(perch);
    fitPerch();
    const r = new Raccoon({ x: rand(60, W - 130), y: H - 5, scale: 0.62, facing: 1 });
    r.stays = true;
    r.isFriend = !!friend;
    r.rest = 5;
    raccoons = [r];
    scatterFireflies(9);
    for (const f of fireflies) f.x = 0.14 + 0.72 * f.x, f.y = 0.15 + 0.6 * f.y, f.wide *= 0.6;
    perch.addEventListener('click', () => {
      if (r.act !== 'eat') r.startEating();
    });
    new IntersectionObserver(([e]) => {
      perchSeen = e.isIntersecting;
      runScene();
    }).observe(perch);
    if (!friend) setTimeout(() => { if (!friend && r.act !== 'eat') r.say('cookie?', 5); }, 1600);
  }

  let perchSeen = true;
  function perchFrame(now) {
    if (!perchSeen || covered) return;
    frameId = requestAnimationFrame(perchFrame);
    if (now - lastTime < MIN_FRAME_MS) return;
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    pctx.clearRect(0, 0, W, H);
    for (const r of raccoons) {
      r.update(dt);
      r.draw(pctx);
      darken(pctx, W, H);
      drawFireflies(pctx, fireflies);
      r.drawExtras(pctx);
      r.drawBubble(pctx);
    }
  }

  // main loop

  let lastTime = performance.now();
  let frameId = 0;

  function runScene() {
    cancelAnimationFrame(frameId);
    if (covered) return;
    if (perch) frameId = requestAnimationFrame(perchFrame);
    else if (allGone()) drawMeadow([]);
    else frameId = requestAnimationFrame(frame);
  }

  const allGone = () => raccoonsHidden && raccoons.every((r) => r.act === 'gone');

  function drawMeadow(list) {
    ctx.clearRect(0, 0, W, H);
    for (const r of list) if (r.behind) r.draw(ctx);
    if (sceneryBack && sceneryBack.width && sceneryBack.height) ctx.drawImage(sceneryBack, 0, 0, W, H);
    const things = [...sceneryFront, ...(raccoonsHidden ? [] : dropped), ...list].sort((a, b) => (a.by || a.y) - (b.by || b.y));
    for (const it of things) {
      if (it.art) drawScenery(ctx, it);
      else if (it.fall) drawDropped(ctx, it);
      else if (!it.behind) it.draw(ctx);
    }
    darken(ctx, W, H);
    drawFireflies(ctx, list.length ? fireflies : []);
    for (const r of list) r.drawExtras(ctx);
    for (const r of list) r.drawBubble(ctx);
  }

  // cap at 60fps
  const MIN_FRAME_MS = 1000 / 60 - 2;

  function frame(now) {
    if (now - lastTime < MIN_FRAME_MS) {
      frameId = requestAnimationFrame(frame);
      return;
    }
    let dt = (now - lastTime) / 1000;
    lastTime = now;
    dt = Math.min(dt, 0.05);

    let fedSomeone = false;
    for (const r of raccoons) {
      r.update(dt);
      const touching = !raccoonsHidden && !r.away && cookieInHand && hasMouse && r.hitTest(mouseX, mouseY);
      if (!touching) r.full = false;
      else if (!r.full && r.act !== 'eat') {
        r.startEating();
        r.full = true;
        fedSomeone = true;
      }
    }
    if (fedSomeone) {
      pulseCursor(1300);
      dismissHint();
    }

    tendCookies(dt);
    swayPlants(dt, now);
    mouseVX *= Math.exp(-dt * 9);
    drawMeadow(raccoons.filter((r) => r.act !== 'gone'));
    if (allGone()) {
      drawMeadow([]);
      return;
    }
    frameId = requestAnimationFrame(frame);
  }

  let relayoutTimer = null;
  window.addEventListener('resize', () => {
    if (!window.innerWidth || !window.innerHeight) return;
    if (perch) {
      fitPerch();
      return;
    }
    resize();
    for (const r of raccoons) {
      if (raccoonsHidden) {
        r.act = 'gone';
        continue;
      }
      if (r.away) r.settle(0.3);
      const x = clamp(r.x, 60 * r.scale, W - 60 * r.scale), y = clamp(r.y, 84, H - 8);
      if (r.act !== 'eat' && (x !== r.x || y !== r.y)) r.settle(rand(0.2, 0.8));
      const was = r.x + r.y;
      r.x = x;
      r.y = y;
      r.evict();
      if (r.x + r.y !== was) r.bumped = true;
    }
    for (const c of dropped) c.gone = c.x > W || c.by > H;
    clearTimeout(relayoutTimer);
    relayoutTimer = setTimeout(() => {
      relayoutTimer = null;
      layoutScenery();
      for (const r of raccoons) {
        if (r.bumped && !r.away && r.act !== 'eat' && tooCloseToOthers(r.x, r.y, 85, r)) r.place();
        r.bumped = false;
      }
    }, 150);
  });

  function balanceSides() {
    if (cardBox.top > -1e3 || raccoonsHidden) return;
    const left = raccoons.filter((r) => r.x < cardBox.left);
    const right = raccoons.filter((r) => r.x > cardBox.right);
    const [full, empty, toLeft] = left.length > right.length ? [left, right, false] : [right, left, true];
    let surplus = Math.floor((full.length - empty.length) / 2);
    while (surplus-- > 0) {
      const r = full.pop();
      const lo = toLeft ? 30 * r.scale : cardBox.right + 62 * r.scale + 6;
      const hi = toLeft ? cardBox.left - 62 * r.scale - 6 : W - 30 * r.scale;
      if (hi <= lo) return;
      let placed = false;
      for (let i = 0; i < 20 && !placed; i++) {
        const nx = rand(lo, hi);
        const ny = rand(80, H - 8);
        if (i < 15 && tooCloseToOthers(nx, ny, 85, r)) continue;
        r.x = nx;
        r.y = ny;
        placed = true;
      }
      if (placed) {
        r.settle(rand(0.2, 0.8));
      }
    }
  }

  function refreshForCard() {
    if (perch) {
      fitPerch();
      return;
    }
    const before = JSON.stringify(cardBox);
    updateCardRect();
    if (JSON.stringify(cardBox) === before) return;
    for (const r of raccoons) r.evict();
    balanceSides();
    rebuildSceneryLayers();
  }
  window.addEventListener('load', refreshForCard);
  document.addEventListener('toggle', refreshForCard, true);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refreshForCard);

  // switch tabs without reloading
  const canSwapPages = location.protocol === 'http:' || location.protocol === 'https:';

  // no .html in addresses on the site, but the files need it anywhere else
  const online = location.hostname === 'nick.science';
  const pageOf = (u) => {
    const name = u.pathname.replace(/\.html$/, '').replace(/\/index$/, '/');
    return online ? name : name.replace(/\/$/, '/index') + '.html';
  };
  if (online && pageOf(location) !== location.pathname) history.replaceState(history.state, '', pageOf(location) + location.search + location.hash);
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]:not([href^="#"])');
    if (a && a.protocol === location.protocol && a.host === location.host && /\/[\w-]*(\.html)?$/.test(a.pathname)) a.pathname = pageOf(a);
  }, true);

  const inPlayground = () => /\/(playground|the-cookie-you-didnt-pick)(\.html)?$/.test(location.pathname);
  let cardPage = pageOf(location);
  let started = false;

  async function swapPage(url, push) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
    const nextCard = doc.querySelector('.card');
    if (!nextCard || !cardEl) throw new Error('no card in ' + url);
    cardEl.innerHTML = nextCard.innerHTML;
    if (perch) cardEl.append(perch);
    if (started && !document.documentElement.classList.contains('no-meadow')) addRaccoonToggle();
    cardPage = pageOf(new URL(url, location.href));
    Object.assign(window.meadow, { title: doc.title, page: cardPage });
    if (push) history.pushState({}, '', url);
    if (!inPlayground()) {
      document.title = doc.title;
      window.scrollTo(0, 0);
      countView(doc);
    }
    refreshForCard();
  }

  window.meadow = { swap: swapPage, title: document.title, page: cardPage };
  document.addEventListener('playground:covered', () => {
    covered = true;
    cancelAnimationFrame(frameId);
    dismissHint();
  });
  document.addEventListener('playground:uncovered', () => {
    if (!covered) return;
    covered = false;
    if (!heartSheet) return;
    runScene();
    setTimeout(showHint, 1800);
    setTimeout(greet, 1500);
  });

  // count tab switches too
  function countView(doc) {
    try {
      const canonical = doc.querySelector('link[rel="canonical"]');
      const path = canonical ? new URL(canonical.href).pathname : location.pathname;
      window.goatcounter.count({ path, title: doc.title, referrer: '' });
    } catch (err) {
    }
  }

  function placePeek(peek) {
    const photo = peek.querySelector('.peek-photo');
    if (!photo || !cardEl) return;
    peek.classList.remove('below');
    peek.style.setProperty('--dx', '0px');
    const card = cardEl.getBoundingClientRect();
    const w = peek.getBoundingClientRect();
    const half = photo.offsetWidth / 2;
    const center = w.left + w.width / 2;
    const min = card.left + 10 + half;
    const max = card.right - 10 - half;
    const dx = Math.max(min, Math.min(max, center)) - center;
    peek.style.setProperty('--dx', dx + 'px');
    if (w.top - photo.offsetHeight - 16 < 8) peek.classList.add('below');
  }
  document.addEventListener('mouseover', (e) => {
    const p = e.target.closest && e.target.closest('.peek');
    if (p) placePeek(p);
  });
  document.addEventListener('focusin', (e) => {
    const p = e.target.closest && e.target.closest('.peek');
    if (p) placePeek(p);
  });

  document.addEventListener('click', (e) => {
    const peek = e.target.closest && e.target.closest('.peek');
    for (const p of document.querySelectorAll('.peek.show')) if (p !== peek) p.classList.remove('show');
    if (peek) {
      placePeek(peek);
      peek.classList.toggle('show');
    }
  });

  document.addEventListener('click', (e) => {
    if (!canSwapPages || e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a.tab');
    if (!a || a.origin !== location.origin) return;
    e.preventDefault();
    if (a.href === location.href) return;
    swapPage(a.href, true).catch(() => { location.href = a.href; });
  });
  window.addEventListener('popstate', () => {
    if (!canSwapPages || inPlayground() || pageOf(location) === cardPage) return;
    swapPage(location.href, false).catch(() => location.reload());
  });

  const STATE_KEY = 'nick-meadow-state-v3';

  function saveState() {
    saveFriend();
    if (!heartSheet || perch) return;
    try {
      if (relayoutTimer) {
        sessionStorage.removeItem(STATE_KEY);
        return;
      }
      sessionStorage.setItem(
        STATE_KEY,
        JSON.stringify({
          W,
          H,
          raccoons: raccoons.map((r) => ({ x: r.x, y: r.y, scale: r.scale, facing: r.facing, friend: r.isFriend })),
          scenery: sceneryItems.map((i) => ({ name: i.name, seed: i.seed, px: i.px, x: i.x, by: i.by, flip: i.flip })),
        })
      );
    } catch (err) {
    }
  }

  function loadState() {
    try {
      const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
      if (nav && nav.type === 'reload') {
        sessionStorage.removeItem(STATE_KEY);
        return null;
      }
      const raw = sessionStorage.getItem(STATE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  window.addEventListener('pagehide', saveState);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveState();
  });

  function start() {
    started = true;
    resize();
    if (!roomForRaccoons()) {
      document.documentElement.classList.add('no-meadow');
      loadImage('assets/hearts.png').then((img) => {
        heartSheet = img;
        openPerch();
        runScene();
        setTimeout(greet, 1500);
      }, () => {});
      return;
    }
    addRaccoonToggle();
    loadImage('assets/hearts.png')
      .then((img) => {
        heartSheet = img;
        const saved = loadState();
        const sameSize = saved && Math.abs(saved.W - W) < 2 && Math.abs(saved.H - H) < 2;
        if (sameSize && saved.scenery && saved.scenery.length) {
          sceneryItems = saved.scenery
            .filter((sv) => PLANTS[sv.name.split(':')[0]])
            .map((sv) => makeItem(sv.name, sv.seed, sv.px, sv.x, sv.by, sv.flip));
          rebuildSceneryLayers();
        } else {
          layoutScenery();
        }
        initRaccoons(sameSize && saved.raccoons);
        balanceSides();
        if (raccoonsHidden) for (const r of raccoons) r.act = 'gone';
        scatterFireflies();
        runScene();
        setTimeout(showHint, 1800);
        setTimeout(greet, 1500);
      })
      .catch((err) => {
        console.error('raccoons.js: could not load assets/hearts.png', err);
      });
  }

  if (covered && canSwapPages) {
    const from = history.state && history.state.playground && history.state.playground.from;
    swapPage(from || pageOf({ pathname: '/' }), false).catch(() => {}).then(start);
  } else start();
})();
