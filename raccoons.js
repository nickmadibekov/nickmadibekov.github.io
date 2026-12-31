(() => {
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

  function inCard(x, y, margin) {
    const m = margin || 0;
    return x > cardRect.left - m && x < cardRect.right + m && y > cardRect.top - m && y < cardRect.bottom + m;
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

  const ASSET_FILES = {
    idle: 'assets/raccoon-jump-1.png',
    crouch: 'assets/raccoon-jump-3.png',
    air: 'assets/raccoon-jump-2.png',
    land: 'assets/raccoon-jump-4.png',
    eat1: 'assets/raccoon-eat-1.png',
    eat2: 'assets/raccoon-eat-2.png',
    eat3: 'assets/raccoon-eat-3.png',
    eat4: 'assets/raccoon-eat-4.png',
    crumb1: 'assets/crumb-1.png',
    crumb2: 'assets/crumb-2.png',
    hearts: 'assets/hearts.png',
    hat: 'assets/takiya.png',
  };

  const MOUTH_ANCHOR = { x: 347, y: 271 };

  // content bounds of each image (getImageData fails on file://)
  const BBOX_DATA = {
    idle: { minX: 19, minY: 45, maxX: 468, maxY: 447 },
    crouch: { minX: 15, minY: 110, maxX: 473, maxY: 406 },
    air: { minX: 24, minY: 33, maxX: 465, maxY: 446 },
    land: { minX: 24, minY: 107, maxX: 469, maxY: 405 },
    eat1: { minX: 18, minY: 43, maxX: 457, maxY: 430 },
    eat2: { minX: 18, minY: 43, maxX: 458, maxY: 431 },
    eat3: { minX: 17, minY: 43, maxX: 458, maxY: 432 },
    eat4: { minX: 18, minY: 43, maxX: 458, maxY: 431 },
    crumb1: { minX: 242, minY: 239, maxX: 258, maxY: 253 },
    crumb2: { minX: 243, minY: 242, maxX: 257, maxY: 254 },
    hat: { minX: 0, minY: 0, maxX: 300, maxY: 171 },
    hearts: { minX: 0, minY: 0, maxX: 780, maxY: 260 },
  };

  // hearts drawn by my niece and nephew: [left, top, right, bottom]
  const HEARTS = [
    [15, 21, 114, 109], [145, 21, 245, 109], [275, 18, 374, 112], [413, 16, 497, 114],
    [542, 16, 628, 114], [676, 15, 754, 114], [25, 145, 105, 244], [147, 146, 242, 244],
    [290, 145, 360, 244], [413, 146, 497, 244], [541, 145, 629, 244], [665, 159, 764, 231],
  ];

  // hat position and tilt in each frame
  const HAT_WIDTH = 150;
  const HAT_ANCHOR = {
    idle: { x: 326, y: 104, rot: -0.05 },
    crouch: { x: 326, y: 170, rot: -0.02 },
    air: { x: 320, y: 95, rot: -0.05 },
    land: { x: 334, y: 170, rot: -0.02 },
    eat1: { x: 317, y: 102, rot: -0.05 },
    eat2: { x: 317, y: 102, rot: -0.05 },
    eat3: { x: 317, y: 102, rot: -0.05 },
    eat4: { x: 317, y: 102, rot: -0.05 },
  };

  function bboxFromData(d) {
    return {
      minX: d.minX, minY: d.minY, maxX: d.maxX, maxY: d.maxY,
      width: d.maxX - d.minX,
      height: d.maxY - d.minY,
      centerX: (d.minX + d.maxX) / 2,
      centerY: (d.minY + d.maxY) / 2,
      bottom: d.maxY,
    };
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  let ASSETS = null;
  let BBOXES = null;

  async function loadAssets() {
    const keys = Object.keys(ASSET_FILES);
    const imgs = await Promise.all(keys.map((k) => loadImage(ASSET_FILES[k])));
    const assets = {};
    keys.forEach((k, i) => { assets[k] = imgs[i]; });
    const bboxes = {};
    keys.forEach((k) => { bboxes[k] = bboxFromData(BBOX_DATA[k]); });
    return { assets, bboxes };
  }

  // plants
  const SCENERY = {
    'bush-1': { kind: 'bush', w: 120 },
    'bush-2': { kind: 'bush', w: 100 },
    'bush-3': { kind: 'bush', w: 118 },
    'grass-1': { kind: 'grass', h: 26 },
    'grass-2': { kind: 'grass', h: 26 },
    'grass-3': { kind: 'grass', h: 30 },
    'grass-4': { kind: 'grass', h: 46 },
    'grass-5': { kind: 'grass', h: 24 },
    'grass-6': { kind: 'grass', h: 18 },
    'flower-daisy': { kind: 'flower', h: 38 },
    'flower-coral': { kind: 'flower', h: 34 },
    'flower-yellow': { kind: 'flower', h: 30 },
    'flower-pink': { kind: 'flower', h: 36 },
    'flower-tulip': { kind: 'flower', h: 34 },
    'flower-tiny': { kind: 'flower', h: 33 },
  };

  const SCENERY_IMAGES = {};
  let sceneryBack = null;
  let sceneryFront = [];

  function loadScenery() {
    return Promise.all(
      Object.keys(SCENERY).map((name) =>
        loadImage(`assets/bg/${name}.png`)
          .then((img) => { SCENERY_IMAGES[name] = img; })
          .catch(() => {})
      )
    );
  }

  function makeSprite(img, tw, th) {
    let src = img;
    let cw = img.naturalWidth;
    let ch = img.naturalHeight;
    while (cw / 2 > tw) {
      cw = Math.round(cw / 2);
      ch = Math.round(ch / 2);
      const c = document.createElement('canvas');
      c.width = cw;
      c.height = ch;
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(src, 0, 0, cw, ch);
      src = c;
    }
    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(tw));
    out.height = Math.max(1, Math.round(th));
    const g = out.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, out.width, out.height);
    return out;
  }

  function drawScenery(c, it) {
    c.save();
    c.translate(it.x, it.by);
    if (it.flip) c.scale(-1, 1);
    c.drawImage(it.sprite, -it.w / 2, -it.h, it.w, it.h);
    c.restore();
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  let sceneryItems = [];

  function pieceHitsCard(x, by, w, h) {
    const m = 28;
    return x + w / 2 > cardBox.left - m && x - w / 2 < cardBox.right + m && by > cardBox.top - m && by - h < cardBox.bottom + m;
  }

  function makeItem(name, x, by, w, h, flip) {
    return { name, kind: SCENERY[name].kind, x, by, w, h, flip, sprite: makeSprite(SCENERY_IMAGES[name], w * DPR, h * DPR) };
  }

  function sizeFor(name) {
    const spec = SCENERY[name];
    const img = SCENERY_IMAGES[name];
    const jitter = rand(0.85, 1.15);
    if (spec.w) {
      const w = spec.w * jitter;
      return { w, h: (w * img.naturalHeight) / img.naturalWidth };
    }
    const h = spec.h * jitter;
    return { w: (h * img.naturalWidth) / img.naturalHeight, h };
  }

  function pickSpot(w, h, items, sideOnly) {
    let best = null;
    let bestScore = -1;
    for (let t = 0; t < 18; t++) {
      let x = rand(w / 2 + 4, Math.max(w / 2 + 5, W - w / 2 - 4));
      if (sideOnly) {
        const m = 28 + w / 2;
        const leftMax = cardBox.left - m;
        const rightMin = cardBox.right + m;
        const canL = leftMax > w / 2 + 4;
        const canR = rightMin < W - w / 2 - 4;
        if (!canL && !canR) return null;
        x = (canL && !canR) || (canL && Math.random() < 0.5) ? rand(w / 2 + 4, leftMax) : rand(rightMin, W - w / 2 - 4);
      }
      const by = rand(Math.min(h + 6, H - 4), H - 4);
      let nearest = Infinity;
      for (const p of items) nearest = Math.min(nearest, Math.hypot(p.x - x, p.by - p.h / 2 - (by - h / 2)));
      if (nearest > bestScore) {
        bestScore = nearest;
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
    sceneryBack = document.createElement('canvas');
    sceneryBack.width = W * DPR;
    sceneryBack.height = H * DPR;
    const g = sceneryBack.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (const b of bushes) drawScenery(g, b);
    if (raccoonsHidden) drawMeadow([]);
  }

  function layoutScenery() {
    sceneryItems = [];
    const names = Object.keys(SCENERY_IMAGES);
    if (names.length) {
      const area = W * H;
      const plan = [
        ['bush', clamp(Math.round(area / 150000), 4, 9)],
        ['flower', clamp(Math.round(area / 48000), 8, 32)],
        ['grass', clamp(Math.round(area / 25000), 14, 58)],
      ];
      for (const [kind, count] of plan) {
        const pool = names.filter((n) => SCENERY[n].kind === kind);
        if (!pool.length) continue;
        for (let i = 0; i < count; i++) {
          const name = pool[Math.floor(Math.random() * pool.length)];
          const { w, h } = sizeFor(name);
          const spot = pickSpot(w, h, sceneryItems);
          if (spot) sceneryItems.push(makeItem(name, spot.x, spot.by, w, h, Math.random() < 0.5));
        }
      }
    }
    if (names.length) {
      const sideW = Math.max(0, cardBox.left - 28) + Math.max(0, W - cardBox.right - 28);
      const extra = Math.round((sideW * H) / 38000);
      const mix = [['grass', 0.55], ['flower', 0.35], ['bush', 0.1]];
      for (let i = 0; i < extra; i++) {
        let roll = Math.random();
        let kind = 'grass';
        for (const [k, p] of mix) {
          if (roll < p) { kind = k; break; }
          roll -= p;
        }
        const pool = names.filter((n) => SCENERY[n].kind === kind);
        if (!pool.length) continue;
        const name = pool[Math.floor(Math.random() * pool.length)];
        const { w, h } = sizeFor(name);
        const spot = pickSpot(w, h, sceneryItems, true);
        if (spot) sceneryItems.push(makeItem(name, spot.x, spot.by, w, h, Math.random() < 0.5));
      }
    }
    rebuildSceneryLayers();
  }

  // raccoons

  const BASE_HEIGHT_PX = 110;
  const CROUCH_DURATION = 0.12;
  const AIR_DURATION = 0.32;
  const LAND_DURATION = 0.12;

  const EAT_CYCLE_MS = 300;
  const EAT_BITES = 4;
  const EAT_DURATION = EAT_CYCLE_MS * EAT_BITES;

  // the first raccoon you feed becomes your friend (localStorage only)
  const FRIEND_KEY = 'nick-raccoon-friend';
  const FRIEND_NAMES = [
    'Biscuit', 'Waffle', 'Mochi', 'Pickle', 'Noodle', 'Peanut', 'Dumpling', 'Pretzel', 'Maple', 'Crumpet',
    'Toast', 'Bean', 'Nugget', 'Olive', 'Pudding', 'Radish', 'Tater', 'Churro', 'Clementine', 'Alma',
  ];
  const NEW_VISIT_MS = 30 * 60 * 1000;
  let friend = loadFriend();
  let greetingDue = !!friend && Date.now() - friend.seen > NEW_VISIT_MS;

  function loadFriend() {
    try {
      const f = JSON.parse(localStorage.getItem(FRIEND_KEY));
      if (!f || !FRIEND_NAMES.includes(f.name)) return null;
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

  class Raccoon {
    constructor(saved, scale) {
      this.scale = saved ? clamp(saved.scale, 0.55, 1.05) : scale || rand(0.55, 1.05);
      this.isFriend = false;
      this.hatPop = 1;
      this.bubble = null;
      this.approaching = false;
      this.pixelScale = (BASE_HEIGHT_PX * this.scale) / BBOXES.idle.height;
      const spawnSpacing = 85;
      this.x = rand(40, W - 40);
      this.y = rand(90, H - 40);
      let placed = false;
      for (let i = 0; i < 30 && !placed; i++) {
        const nx = rand(40, W - 40);
        const ny = rand(90, H - 40);
        if (overlapsCard(nx, ny, this.scale)) continue;
        if (i < 18 && tooCloseToOthers(nx, ny, spawnSpacing, this)) continue;
        this.x = nx;
        this.y = ny;
        placed = true;
      }
      this.tx = this.x;
      this.ty = this.y;
      this.facing = 1;
      this.hopDistance = rand(45, 85) * this.scale;
      this.bobPhase = Math.random() * Math.PI * 2;

      this.state = 'wander';
      this.hopPhase = 'resting';
      this.restTimer = rand(0, 1.5);
      this.phaseTimer = 0;
      this.hopStart = { x: this.x, y: this.y };
      this.hopEnd = { x: this.x, y: this.y };

      this.eatTimer = 0;
      this.eatDuration = 0;
      this.eatFrameIndex = 0;
      this.crumbs = [];
      this.crumbSpawnTimer = 0;
      this.willDropCrumbs = false;
      this.crumbsSpawned = 0;
      this.maxCrumbs = 0;
      this.hearts = [];
      this.heartSpawnQueue = [];

      this.pickTarget();

      if (saved) {
        this.x = clamp(saved.x, 30 * this.scale, W - 30 * this.scale);
        this.y = clamp(saved.y, 80, H - 4);
        this.facing = saved.facing;
        this.hopDistance = saved.hopDistance;
        this.hopStart = { x: this.x, y: this.y };
        this.hopEnd = { x: this.x, y: this.y };
        this.restTimer = rand(0, 0.5);
        if (
          saved.tx >= 30 * this.scale &&
          saved.tx <= W - 30 * this.scale &&
          saved.ty >= 80 &&
          saved.ty <= H - 8 &&
          !overlapsCard(saved.tx, saved.ty, this.scale) &&
          !pathHitsCard(this.x, this.y, saved.tx, saved.ty, this.scale)
        ) {
          this.tx = saved.tx;
          this.ty = saved.ty;
        } else {
          this.pickTarget();
        }
      }
    }

    pickTarget() {
      const minSpacing = 85;
      for (let i = 0; i < 30; i++) {
        const nx = rand(30 * this.scale, W - 30 * this.scale);
        const ny = rand(80, H - 8);
        if (overlapsCard(nx, ny, this.scale)) continue;
        if (pathHitsCard(this.x, this.y, nx, ny, this.scale)) continue;
        if (i < 18 && tooCloseToOthers(nx, ny, minSpacing, this)) continue;
        this.tx = nx;
        this.ty = ny;
        return;
      }
      for (let i = 0; i < 30; i++) {
        const a = rand(0, Math.PI * 2);
        const d = rand(60, 200);
        const nx = clamp(this.x + Math.cos(a) * d, 30 * this.scale, W - 30 * this.scale);
        const ny = clamp(this.y + Math.sin(a) * d, 80, H - 8);
        if (overlapsCard(nx, ny, this.scale)) continue;
        if (pathHitsCard(this.x, this.y, nx, ny, this.scale)) continue;
        this.tx = nx;
        this.ty = ny;
        return;
      }
      this.tx = this.x;
      this.ty = this.y;
    }

    comeCloser() {
      const gap = 62 * this.scale + 8;
      const nx = this.x < cardBox.left ? cardBox.left - gap : this.x > cardBox.right ? cardBox.right + gap : this.x;
      if (nx < 30 * this.scale || nx > W - 30 * this.scale || pathHitsCard(this.x, this.y, nx, this.y, this.scale)) return;
      this.tx = nx;
      this.ty = this.y;
      this.restTimer = Math.min(this.restTimer, 0.2);
      this.approaching = Math.abs(nx - this.x) > 20;
    }

    say(text, duration) {
      this.bubble = { text, age: 0, duration };
    }

    evict() {
      if (!overlapsCard(this.x, this.y, this.scale)) return;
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
      if (this.state !== 'eating') {
        this.hopPhase = 'resting';
        this.restTimer = rand(0.2, 0.8);
      }
      this.pickTarget();
    }

    startEating() {
      if (this.isFriend) {
        friend.cookies++;
        saveFriend();
        if (!this.bubble) this.say(friend.name, 2);
      }
      this.state = 'eating';
      this.eatTimer = 0;
      this.eatDuration = EAT_DURATION;
      this.eatFrameIndex = 0;
      this.crumbs = [];
      this.crumbSpawnTimer = rand(0.1, 0.25);
      this.willDropCrumbs = Math.random() < 0.55;
      this.crumbsSpawned = 0;
      this.maxCrumbs = Math.random() < 0.5 ? 2 : 3;
      this.hearts = [];
      this.burst(Math.random() < 0.7 ? 3 : 4, 0);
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
      const headHeight = BBOXES.idle.height * this.pixelScale;
      const headCenterX = this.x;
      const headCenterY = this.y - headHeight * 0.88;
      const angle = this.heartAngles.pop();
      const size = Math.max(17, 21 * this.scale) * rand(0.9, 1.15);
      const startRadius = size * 1.35;
      const dirX = Math.cos(angle);
      const dirY = Math.sin(angle);
      const speed = rand(32, 38);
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

    startHop() {
      const dx = this.tx - this.x;
      const dy = this.ty - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 8) {
        this.hopPhase = 'resting';
        this.restTimer = rand(0.5, 1.4);
        this.pickTarget();
        return;
      }
      const step = Math.min(this.hopDistance, dist);
      const dirX = dist > 0.01 ? dx / dist : 0;
      const dirY = dist > 0.01 ? dy / dist : 0;
      this.hopStart = { x: this.x, y: this.y };
      this.hopEnd = { x: this.x + dirX * step, y: this.y + dirY * step };
      if (Math.abs(dx) > 2) this.facing = dx > 0 ? 1 : -1;
      this.hopPhase = 'crouch';
      this.phaseTimer = 0;
    }

    update(dt) {
      this.bobPhase += dt * 3.2;
      this.hatPop = Math.min(1, this.hatPop + dt * 2.8);
      if (this.bubble) {
        this.bubble.age += dt;
        if (this.bubble.age >= this.bubble.duration) this.bubble = null;
      }

      for (const c of this.crumbs) {
        c.vy += 70 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.rotSpeed * dt;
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

      if (this.state === 'eating') {
        this.eatTimer += dt * 1000;
        const progress = Math.min(this.eatTimer / this.eatDuration, 1);
        this.eatFrameIndex = Math.min(EAT_BITES - 1, Math.floor(this.eatTimer / EAT_CYCLE_MS));

        if (this.willDropCrumbs && this.crumbsSpawned < this.maxCrumbs) {
          this.crumbSpawnTimer -= dt;
          if (this.crumbSpawnTimer <= 0 && progress < 0.85) {
            this.crumbSpawnTimer = rand(0.25, 0.4);
            this.crumbsSpawned++;
            const bbox = BBOXES.eat1;
            const anchorX = this.x + (MOUTH_ANCHOR.x - bbox.centerX) * this.pixelScale * this.facing;
            const anchorY = this.y + (MOUTH_ANCHOR.y - bbox.bottom) * this.pixelScale;
            this.crumbs.push({
              x: anchorX + rand(-4, 4),
              y: anchorY + rand(-3, 3),
              vx: rand(-16, 16),
              vy: rand(-20, -6),
              life: 1,
              variant: Math.random() < 0.5 ? 0 : 1,
              rot: rand(0, Math.PI * 2),
              rotSpeed: rand(-3, 3),
            });
          }
        }

        if (progress >= 1) {
          if (!friend) befriend(this);
          this.state = 'wander';
          this.hopPhase = 'resting';
          this.restTimer = rand(0.2, 1.2);
          this.pickTarget();
        }
        return;
      }

      switch (this.hopPhase) {
        case 'resting':
          if (this.bubble && !this.approaching) break;
          this.restTimer -= dt;
          if (this.restTimer <= 0) this.startHop();
          break;

        case 'crouch':
          this.phaseTimer += dt;
          if (this.phaseTimer >= CROUCH_DURATION) {
            this.hopPhase = 'air';
            this.phaseTimer = 0;
          }
          break;

        case 'air': {
          this.phaseTimer += dt;
          const t = Math.min(1, this.phaseTimer / AIR_DURATION);
          this.x = this.hopStart.x + (this.hopEnd.x - this.hopStart.x) * t;
          this.y = this.hopStart.y + (this.hopEnd.y - this.hopStart.y) * t;
          if (this.phaseTimer >= AIR_DURATION) {
            this.x = this.hopEnd.x;
            this.y = this.hopEnd.y;
            this.hopPhase = 'land';
            this.phaseTimer = 0;
          }
          break;
        }

        case 'land':
          this.phaseTimer += dt;
          if (this.phaseTimer >= LAND_DURATION) {
            const dist = Math.hypot(this.tx - this.x, this.ty - this.y);
            if (dist < 6) {
              this.hopPhase = 'resting';
              this.restTimer = rand(0.6, 2.5);
              this.approaching = false;
              this.pickTarget();
            } else {
              this.hopPhase = 'resting';
              this.restTimer = rand(0.15, 0.45);
            }
          }
          break;
      }
    }

    hitTest(px, py) {
      const cy = this.y - 45 * this.scale;
      const r = 45 * this.scale;
      return Math.hypot(px - this.x, py - cy) < r;
    }

    draw(ctx) {
      const s = this.pixelScale;
      const facing = this.facing;
      let frameKey;
      let visualYOffset = 0;
      let airT = 0;

      if (this.state === 'eating') {
        frameKey = ['eat1', 'eat2', 'eat3', 'eat4'][this.eatFrameIndex];
      } else {
        switch (this.hopPhase) {
          case 'crouch':
            frameKey = 'crouch';
            visualYOffset = 1.5 * this.scale;
            break;
          case 'air': {
            frameKey = 'air';
            const t = Math.min(1, this.phaseTimer / AIR_DURATION);
            airT = Math.sin(t * Math.PI);
            visualYOffset = -airT * 6 * this.scale;
            break;
          }
          case 'land':
            frameKey = 'land';
            visualYOffset = 1.5 * this.scale;
            break;
          default:
            frameKey = 'idle';
            visualYOffset = Math.sin(this.bobPhase * 2) * 1.2 * this.scale;
        }
      }

      const img = ASSETS[frameKey];
      const bbox = BBOXES[frameKey];

      const shrink = 1 - airT * 0.22;
      const shadowW = Math.max(8, BBOXES.idle.width * s * 0.5 * shrink);
      const shadowAlpha = 0.16 * (1 - airT * 0.25);
      ctx.save();
      ctx.filter = 'blur(1.5px)';
      ctx.beginPath();
      ctx.ellipse(this.x, this.y + 2, shadowW, shadowW * 0.28, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(50, 35, 15, ${shadowAlpha.toFixed(3)})`;
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(this.x, this.y + visualYOffset);
      ctx.scale(s * facing, s);
      ctx.drawImage(img, -bbox.centerX, -bbox.bottom, img.naturalWidth, img.naturalHeight);
      if (this.isFriend) {
        const at = HAT_ANCHOR[frameKey];
        const p = this.hatPop - 1;
        const pop = 1 + p * p * (2.7 * p + 1.7);
        const w = HAT_WIDTH * pop;
        const h = (w * ASSETS.hat.naturalHeight) / ASSETS.hat.naturalWidth;
        ctx.translate(at.x - bbox.centerX, at.y - bbox.bottom);
        ctx.rotate(at.rot);
        ctx.drawImage(ASSETS.hat, -w / 2, -h, w, h);
      }
      ctx.restore();

      for (const c of this.crumbs) {
        const crumbImg = c.variant === 0 ? ASSETS.crumb1 : ASSETS.crumb2;
        const crumbBBox = c.variant === 0 ? BBOXES.crumb1 : BBOXES.crumb2;
        const diameter = Math.max(6, 16 * this.scale);
        const crumbScale = diameter / Math.max(crumbBBox.width, 1);
        ctx.save();
        ctx.globalAlpha = Math.max(0, c.life);
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.drawImage(
          crumbImg,
          -crumbBBox.centerX * crumbScale,
          -crumbBBox.centerY * crumbScale,
          crumbImg.naturalWidth * crumbScale,
          crumbImg.naturalHeight * crumbScale
        );
        ctx.restore();
      }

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
          ASSETS.hearts,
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

      const headY = this.y - 429 * this.pixelScale;
      let cx = clamp(this.x + (326 - BBOXES.idle.centerX) * this.pixelScale * this.facing, left + (w * fit) / 2, right - (w * fit) / 2);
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
  let hasMouse = false;
  let mouseInWindow = false;

  function updateCursorVisibility(overCard) {
    cursorEl.classList.toggle('hidden', !mouseInWindow || overCard);
  }

  const touchOnly = !!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches);
  let lastTouch = -1e9;
  if (touchOnly) cursorEl.style.display = 'none';

  function onPointerMove(e) {
    // ignore the fake mousemove after a tap
    if (touchOnly || performance.now() - lastTouch < 800) return;
    if (e.target.closest && e.target.closest('.playground')) {
      hasMouse = false;
      return;
    }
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

  function pulseCursor() {
    cursorEl.classList.add('pulse');
    setTimeout(() => cursorEl.classList.remove('pulse'), 220);
  }

  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || raccoonsHidden) return;
    lastTouch = performance.now();
    if (e.target.closest && e.target.closest('.card, .toast, .playground, a, button')) return;
    const hit = raccoons.find((r) => r.state !== 'eating' && (r.hitTest(e.clientX, e.clientY) || r.hitTest(e.clientX, e.clientY - 18 * r.scale)));
    if (hit) {
      hit.startEating();
      dismissHint();
    }
  });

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
      applyRaccoonsHidden();
      if (raccoonsHidden) dismissHint();
      else {
        showHint();
        setTimeout(greet, 700);
      }
    });
    applyRaccoonsHidden();
  }

  function applyRaccoonsHidden() {
    document.documentElement.classList.toggle('raccoons-hidden', raccoonsHidden);
    const btn = cardEl && cardEl.querySelector('.raccoon-toggle');
    if (btn) btn.textContent = raccoonsHidden ? 'bring back raccoons' : 'hide raccoons';
    if (ASSETS) runScene();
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
    if (raccoonsHidden || friend || covered) return;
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
      '<p>' + (touchOnly ? 'psst, tap a raccoon to feed it a cookie.' : 'psst, that cookie is for the raccoons: move it over one to feed it.') + '</p>' +
      '<p class="toast-fine">just on this website, please! real raccoons shouldn\'t eat human food: urban raccoons that did were heavier and had higher blood sugar.</p>';
    hintEl.querySelector('.toast-x').addEventListener('click', dismissHint);
    document.body.appendChild(hintEl);
    requestAnimationFrame(() => requestAnimationFrame(() => hintEl && hintEl.classList.add('in')));
    hintTimer = setTimeout(dismissHint, 14000);
  }

  // main loop

  let lastTime = performance.now();
  let frameId = 0;

  function runScene() {
    cancelAnimationFrame(frameId);
    if (covered) return;
    if (raccoonsHidden) drawMeadow([]);
    else frameId = requestAnimationFrame(frame);
  }

  function drawMeadow(list) {
    ctx.clearRect(0, 0, W, H);
    if (sceneryBack && sceneryBack.width && sceneryBack.height) ctx.drawImage(sceneryBack, 0, 0, W, H);
    let si = 0;
    for (const r of list.slice().sort((a, b) => a.y - b.y)) {
      while (si < sceneryFront.length && sceneryFront[si].by <= r.y) drawScenery(ctx, sceneryFront[si++]);
      r.draw(ctx);
    }
    while (si < sceneryFront.length) drawScenery(ctx, sceneryFront[si++]);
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
      if (hasMouse && r.state !== 'eating' && r.hitTest(mouseX, mouseY)) {
        r.startEating();
        fedSomeone = true;
      }
    }
    if (fedSomeone) {
      pulseCursor();
      dismissHint();
    }

    drawMeadow(raccoons);
    frameId = requestAnimationFrame(frame);
  }

  let relayoutTimer = null;
  window.addEventListener('resize', () => {
    if (!window.innerWidth || !window.innerHeight) return;
    resize();
    for (const r of raccoons) r.evict();
    clearTimeout(relayoutTimer);
    relayoutTimer = setTimeout(layoutScenery, 150);
  });

  function balanceSides() {
    if (cardBox.top > -1e3) return;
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
        r.hopStart = { x: r.x, y: r.y };
        r.hopEnd = { x: r.x, y: r.y };
        r.hopPhase = 'resting';
        r.restTimer = rand(0.2, 0.8);
        r.pickTarget();
      }
    }
  }

  function refreshForCard() {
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
    if (!ASSETS) return;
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

  const STATE_KEY = 'nick-meadow-state-v1';

  function saveState() {
    saveFriend();
    if (!ASSETS) return;
    try {
      sessionStorage.setItem(
        STATE_KEY,
        JSON.stringify({
          W,
          H,
          raccoons: raccoons.map((r) => ({ x: r.x, y: r.y, scale: r.scale, facing: r.facing, tx: r.tx, ty: r.ty, hopDistance: r.hopDistance, friend: r.isFriend })),
          scenery: sceneryItems.map((i) => ({ name: i.name, x: i.x, by: i.by, w: i.w, h: i.h, flip: i.flip })),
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
      return;
    }
    addRaccoonToggle();
    Promise.all([loadAssets(), loadScenery()])
      .then(([{ assets, bboxes }]) => {
        ASSETS = assets;
        BBOXES = bboxes;
        const saved = loadState();
        const sameSize = saved && Math.abs(saved.W - W) < 2 && Math.abs(saved.H - H) < 2;
        if (sameSize && saved.scenery && saved.scenery.length) {
          sceneryItems = saved.scenery
            .filter((sv) => SCENERY_IMAGES[sv.name])
            .map((sv) => makeItem(sv.name, sv.x, sv.by, sv.w, sv.h, sv.flip));
          rebuildSceneryLayers();
        } else {
          layoutScenery();
        }
        initRaccoons(saved && saved.raccoons);
        balanceSides();
        runScene();
        setTimeout(showHint, 1800);
        setTimeout(greet, 1500);
      })
      .catch((err) => {
        console.error('raccoons.js: failed to load sprite assets — check that the assets/ folder is next to this page.', err);
      });
  }

  if (covered && canSwapPages) {
    const from = history.state && history.state.playground && history.state.playground.from;
    swapPage(from || pageOf({ pathname: '/' }), false).catch(() => {}).then(start);
  } else start();
})();
