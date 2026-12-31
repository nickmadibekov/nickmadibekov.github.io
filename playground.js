// cognitive playground
(() => {
  const root = document.documentElement;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const served = location.protocol === 'http:' || location.protocol === 'https:';
  const local = served && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const online = location.hostname === 'nick.science';
  const LIST = online ? 'playground' : 'playground.html';
  const HOME = online ? './' : 'index.html';
  const ESSAYS = ['the-cookie-you-didnt-pick'];
  const NAME = 'Cognitive Playground';

  const nameOf = (u) => u.pathname.split('/').pop().replace(/\.html$/, '');
  const isPlayground = (u) => ['playground', ...ESSAYS].includes(nameOf(u));
  const isSitePage = (u) => /\/((index|research|classes)(\.html)?)?$/.test(u.pathname);

  let pg = document.querySelector('.playground');
  let sheet = null;
  let open = false;
  let view = null;
  let listScroll = 0;
  let picked = false;

  // torn paper and crayon drawings

  const art = (() => {
    const COBALT = '#1f45b5';
    const OVERSCAN = 0.06;
    const PAPER_DROP = 460, PAPER_GAP = 75;

    function rng(seed) {
      let a = seed >>> 0;
      return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    const smooth = (t) => t * t * (3 - 2 * t);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    function wave(seed) {
      const r = rng(seed);
      const v = Array.from({ length: 256 }, () => r() * 2 - 1);
      return (x) => {
        const i = Math.floor(x);
        return v[i & 255] + (v[(i + 1) & 255] - v[i & 255]) * smooth(x - i);
      };
    }

    function makeCanvas(w, h) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.ceil(w));
      c.height = Math.max(1, Math.ceil(h));
      return c;
    }

    const TILE = 256;
    let tooth = null, toothDpr = 0;
    function getTooth(dpr) {
      if (tooth && toothDpr === dpr) return tooth;
      const r = rng(77);
      tooth = new Float32Array(TILE * TILE);
      for (const [cells, amp] of [[Math.round(150 / dpr) * 1, 0.55], [Math.round(64 / dpr), 0.3], [14, 0.15]]) {
        const grid = Float32Array.from({ length: cells * cells }, r);
        for (let y = 0; y < TILE; y++) {
          const gy = (y / TILE) * cells, y0 = Math.floor(gy), fy = smooth(gy - y0), y1 = (y0 + 1) % cells;
          for (let x = 0; x < TILE; x++) {
            const gx = (x / TILE) * cells, x0 = Math.floor(gx), fx = smooth(gx - x0), x1 = (x0 + 1) % cells;
            const a = grid[y0 * cells + x0], b = grid[y0 * cells + x1];
            const c = grid[y1 * cells + x0], d = grid[y1 * cells + x1];
            tooth[y * TILE + x] += amp * (a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy);
          }
        }
      }
      toothDpr = dpr;
      waxCache.clear();
      return tooth;
    }

    const waxCache = new Map();
    function wax(ctx, color, cover, dpr) {
      const t = getTooth(dpr);
      const key = color + cover;
      let tile = waxCache.get(key);
      if (!tile) {
        tile = makeCanvas(TILE, TILE);
        const c = tile.getContext('2d');
        const img = c.createImageData(TILE, TILE);
        const n = parseInt(color.slice(1), 16);
        for (let i = 0; i < t.length; i++) {
          const shade = (t[i] - 0.5) * 46;
          img.data[i * 4] = clamp((n >> 16) + shade, 0, 255);
          img.data[i * 4 + 1] = clamp(((n >> 8) & 255) + shade, 0, 255);
          img.data[i * 4 + 2] = clamp((n & 255) + shade, 0, 255);
          img.data[i * 4 + 3] = 235 * smooth(clamp((t[i] - cover) / 0.13, 0, 1));
        }
        c.putImageData(img, 0, 0);
        waxCache.set(key, tile);
      }
      return ctx.createPattern(tile, 'repeat');
    }

    function matrixOf(el) {
      const list = el.transform && el.transform.baseVal;
      const t = list && list.numberOfItems ? list.consolidate() : null;
      return t ? new DOMMatrix([t.matrix.a, t.matrix.b, t.matrix.c, t.matrix.d, t.matrix.e, t.matrix.f]) : new DOMMatrix();
    }

    // only handles M, L, C, Z and l
    function trace(el) {
      const num = (name) => parseFloat(el.getAttribute(name));
      if (el.tagName !== 'path') {
        const rx = num('r') || num('rx'), ry = num('r') || num('ry');
        return [Array.from({ length: 49 }, (_, i) => [num('cx') + rx * Math.cos((i * Math.PI) / 24), num('cy') + ry * Math.sin((i * Math.PI) / 24)])];
      }
      const lines = [];
      let line = null, x = 0, y = 0;
      for (const [, cmd, args] of el.getAttribute('d').matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
        const v = (args.match(/-?[\d.]+/g) || []).map(Number);
        if (cmd === 'Z' || cmd === 'z') {
          [x, y] = line[0];
          line.push([x, y]);
        } else if (cmd === 'M') {
          [x, y] = v;
          lines.push((line = [[x, y]]));
        } else if (cmd === 'L' || cmd === 'l') {
          for (let i = 0; i < v.length; i += 2) {
            x = v[i] + (cmd === 'l' ? x : 0);
            y = v[i + 1] + (cmd === 'l' ? y : 0);
            line.push([x, y]);
          }
        } else if (cmd === 'C') {
          for (let i = 0; i < v.length; i += 6) {
            const [ax, ay, bx, by, ex, ey] = v.slice(i, i + 6);
            for (let k = 1; k <= 24; k++) {
              const t = k / 24, u = 1 - t;
              const p0 = u * u * u, p1 = 3 * u * u * t, p2 = 3 * u * t * t, p3 = t * t * t;
              line.push([p0 * x + p1 * ax + p2 * bx + p3 * ex, p0 * y + p1 * ay + p2 * by + p3 * ey]);
            }
            x = ex;
            y = ey;
          }
        }
      }
      return lines;
    }

    function respace(line, gap) {
      const out = [line[0]];
      let need = gap;
      for (let i = 1; i < line.length; i++) {
        const [ax, ay] = line[i - 1], [bx, by] = line[i];
        const d = Math.hypot(bx - ax, by - ay);
        let at = need;
        for (; at <= d; at += gap) out.push([ax + ((bx - ax) * at) / d, ay + ((by - ay) * at) / d]);
        need = at - d;
      }
      out.push(line[line.length - 1]);
      return out;
    }

    function dashes(line, [on, off]) {
      const out = [];
      for (let i = 0; i < line.length - 1; i += on + off) out.push(line.slice(i, i + on + 1));
      return out.filter((l) => l.length > 1);
    }

    function read(svg) {
      const out = [];
      const visit = (el, m) => {
        const tag = el.tagName.toLowerCase();
        if (tag === 'defs') return;
        const here = m.multiply(matrixOf(el));
        if (tag === 'use') {
          const target = pg.querySelector(el.getAttribute('href'));
          if (target) visit(target, here);
          return;
        }
        if (tag === 'g' || tag === 'svg') {
          for (const child of el.children) visit(child, here);
          return;
        }
        const kind = el.classList[0];
        const scale = Math.hypot(here.a, here.b);
        let lines = trace(el).map((l) => respace(l, 2.5 / scale).map(([x, y]) => [here.a * x + here.c * y + here.e, here.b * x + here.d * y + here.f]));
        if (el.dataset.dash) lines = lines.flatMap((l) => dashes(l, el.dataset.dash.split(' ').map((n) => Math.max(1, Math.round(n / 2.5)))));
        out.push({
          kind,
          lines,
          fill: el.getAttribute('fill'),
          color: el.getAttribute('stroke') || COBALT,
          width: parseFloat(el.getAttribute('stroke-width') || 4) * scale,
          angle: (parseFloat(el.dataset.a || 30) * Math.PI) / 180 + Math.atan2(here.b, here.a),
          gap: parseFloat(el.dataset.g || 6) * scale,
          paper: el.dataset.paper || '',
          flat: !!el.dataset.flat,
          press: !!el.dataset.press,
        });
      };
      visit(svg, new DOMMatrix());
      return out;
    }

    function scribble(poly, angle, gap, r) {
      const c = Math.cos(-angle), s = Math.sin(-angle);
      const pts = poly.map(([x, y]) => [x * c - y * s, x * s + y * c]);
      let y0 = Infinity, y1 = -Infinity;
      for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      const lines = [];
      let live = null, dir = 1;
      for (let y = y0 + gap * 0.4; y < y1; y += gap * (0.8 + r() * 0.4)) {
        const xs = [];
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          if (a[1] <= y !== b[1] <= y) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
        if (xs.length < 2) continue;
        xs.sort((a, b) => a - b);
        const slip = gap * 0.45;
        let from = xs[0] + (r() - 0.5) * slip, to = xs[xs.length - 1] + (r() - 0.5) * slip;
        if (dir < 0) [from, to] = [to, from];
        const lean = (r() - 0.5) * gap * 0.6;
        if (!live) lines.push((live = []));
        const steps = Math.max(2, Math.ceil(Math.abs(to - from) / 5));
        for (let i = 0; i <= steps; i++) {
          const x = from + ((to - from) * i) / steps, yy = y + (lean * i) / steps;
          live.push([x * c + yy * s, -x * s + yy * c]);
        }
        dir = -dir;
      }
      return lines.filter((l) => l.length > 1);
    }

    function crayonLines(item, seed, k, ox, oy, dpr) {
      const r = rng(seed);
      const raw = item.kind === 's' ? item.lines.flatMap((l) => scribble(l, item.angle, item.gap, r)) : item.lines;
      const sway = item.kind === 's' ? 0.7 : 1.3;
      return raw.map((line, li) => {
        const nx = wave(seed + li * 7 + 1), ny = wave(seed + li * 7 + 2);
        const pts = line.map(([x, y], i) => [(x + nx(i / 9) * sway) * k + ox, (y + ny(i / 9) * sway) * k + oy]);
        const width = Math.max(item.width * k, 1.5 * dpr);
        const count = clamp(Math.round(width / (1.7 * dpr)), 2, 6);
        const hairs = [{ off: 0, w: width * 0.72, cover: item.press ? 0.05 : item.kind === 's' ? 0.3 : 0.27, wob: 0 }];
        for (let i = 0; i < count; i++) {
          hairs.push({ off: (r() - 0.5) * width * 0.95, w: width * (0.16 + r() * 0.22), cover: r() < 0.4 ? 0.48 : 0.4, wob: 0.12 * width });
        }
        const hw = hairs.map((_, i) => wave(seed + li * 13 + i * 3 + 5));
        return { pts, hairs, hw, color: item.color, dpr, done: 0 };
      });
    }

    function drawLine(ctx, l, upTo) {
      const from = Math.max(0, l.done - 1), to = Math.min(l.pts.length - 1, upTo);
      if (to <= from) return;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      l.hairs.forEach((h, hi) => {
        ctx.strokeStyle = wax(ctx, l.color, h.cover, l.dpr);
        ctx.lineWidth = h.w;
        ctx.beginPath();
        for (let i = from; i <= to; i++) {
          const a = l.pts[Math.max(0, i - 1)], b = l.pts[Math.min(l.pts.length - 1, i + 1)];
          const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
          const off = h.off + l.hw[hi](i / 5) * h.wob;
          const x = l.pts[i][0] - (dy / d) * off, y = l.pts[i][1] + (dx / d) * off;
          if (i === from) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
      l.done = to + 1;
    }

    function makePaper(item, seed, k, ox, oy, dpr) {
      const base = item.lines[0].map(([x, y]) => [x * k + ox, y * k + oy]);
      let area = 0;
      base.forEach((p, i) => {
        const q = base[(i + 1) % base.length];
        area += p[0] * q[1] - q[0] * p[1];
      });
      const out = area > 0 ? 1 : -1;
      const size = Math.sqrt(Math.abs(area / 2));
      const rough = item.flat ? 0.25 : clamp(size / (90 * dpr), 0.45, 1);
      const big = wave(seed + 1), mid = wave(seed + 2), fibre = wave(seed + 3), r = rng(seed + 4);
      const inner = [], outer = [];
      base.forEach((p, i) => {
        const a = base[(i + base.length - 1) % base.length], b = base[(i + 1) % base.length];
        const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
        const nx = (dy / d) * out, ny = (-dx / d) * out;
        const s = (i * k * 2.5) / dpr;
        const tear = (big(s / 34) * 2.6 + mid(s / 9) * 1.5 + (r() - 0.5) * 1.3) * dpr * rough;
        const lip = (2.1 + fibre(s / 22) * 1.8 + r() * 1.1) * dpr * rough;
        inner.push([p[0] + nx * (tear - lip), p[1] + ny * (tear - lip)]);
        outer.push([p[0] + nx * (tear + lip * 0.4), p[1] + ny * (tear + lip * 0.4)]);
      });
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [x, y] of outer) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      const pad = 20 * dpr;
      x0 = Math.floor(x0 - pad); y0 = Math.floor(y0 - pad);
      const w = x1 - x0 + pad, h = y1 - y0 + pad;
      const c = makeCanvas(w, h), g = c.getContext('2d');
      g.translate(-x0, -y0);
      const trace = (pts) => {
        g.beginPath();
        pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.closePath();
      };
      trace(outer);
      g.save();
      if (!item.flat) {
        g.shadowColor = 'rgba(38, 44, 80, 0.3)';
        g.shadowBlur = 9 * dpr * rough;
        g.shadowOffsetX = 2 * dpr * rough;
        g.shadowOffsetY = 4 * dpr * rough;
      }
      g.fillStyle = item.flat ? item.fill : '#fffefb';
      g.fill();
      g.restore();
      trace(inner);
      g.save();
      g.clip();
      g.fillStyle = item.fill || '#fffdf7';
      g.fillRect(x0, y0, w, h);
      if (item.paper) printed(g, item.paper, x0, y0, w, h, dpr, r);
      if (!item.flat) {
        g.globalAlpha = 0.045;
        g.fillStyle = wax(g, '#4a4334', 0.5, dpr);
        g.fillRect(x0, y0, w, h);
        g.globalAlpha = 0.12;
        g.fillStyle = wax(g, '#ffffff', 0.6, dpr);
        g.fillRect(x0, y0, w, h);
      }
      g.restore();
      return { c, x: x0, y: y0, cx: x0 + w / 2, cy: y0 + h / 2, spin: (r() - 0.5) * 0.24, done: false };
    }

    function printed(g, kind, x0, y0, w, h, dpr, r) {
      g.lineWidth = dpr;
      if (kind === 'news') {
        const col = 74 * dpr, line = 5.4 * dpr;
        g.save();
        g.translate(x0 + w / 2, y0 + h / 2);
        g.rotate(-0.06);
        g.fillStyle = 'rgba(60, 56, 48, 0.42)';
        for (let x = -w; x < w; x += col) {
          for (let y = -h; y < h; y += line) {
            if (r() < 0.07) continue;
            let at = 0;
            const end = (col - 9 * dpr) * (r() < 0.14 ? 0.55 : 1);
            while (at < end) {
              const word = Math.min((3 + r() * 11) * dpr, end - at);
              g.fillRect(x + at, y, word, 1.7 * dpr);
              at += word + 2 * dpr;
            }
          }
        }
        g.restore();
        return;
      }
      const step = (kind === 'grid' ? 15 : 19) * dpr;
      g.strokeStyle = 'rgba(31, 69, 181, 0.24)';
      g.beginPath();
      for (let y = y0; y < y0 + h; y += step) { g.moveTo(x0, y + 0.04 * w); g.lineTo(x0 + w, y - 0.03 * w); }
      if (kind === 'grid') for (let x = x0; x < x0 + w; x += step) { g.moveTo(x - 0.03 * h, y0); g.lineTo(x + 0.04 * h, y0 + h); }
      g.stroke();
    }

    class Picture {
      constructor(fig) {
        this.fig = fig;
        this.svg = fig.querySelector('svg.art');
        const box = this.svg.viewBox.baseVal;
        this.vw = box.width;
        this.vh = box.height;
        this.canvas = document.createElement('canvas');
        this.canvas.setAttribute('aria-hidden', 'true');
        this.ctx = this.canvas.getContext('2d');
        fig.appendChild(this.canvas);
        this.state = 'blank';
        const hover = fig.closest('.pg-card') || fig;
        hover.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') this.wiggle(true); });
        hover.addEventListener('pointerleave', () => this.wiggle(false));
        hover.addEventListener('focus', () => { if (hover.matches(':focus-visible')) this.wiggle(true); });
        hover.addEventListener('blur', () => this.wiggle(false));
      }

      size() {
        const w = this.fig.clientWidth;
        if (!w) return false;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.w = w;
        this.dpr = dpr;
        this.k = (w / this.vw) * dpr;
        this.ox = this.vw * OVERSCAN * this.k;
        this.oy = this.vh * OVERSCAN * this.k;
        this.canvas.width = Math.ceil(this.vw * (1 + 2 * OVERSCAN) * this.k);
        this.canvas.height = Math.ceil(this.vh * (1 + 2 * OVERSCAN) * this.k);
        this.papers = new Map();
        this.takes = null;
        return true;
      }

      paper(item, i) {
        if (!this.papers.has(i)) this.papers.set(i, makePaper(item, 100 + i * 17, this.k, this.ox, this.oy, this.dpr));
        return this.papers.get(i);
      }

      lines(item, i, take) {
        return crayonLines(item, 900 + i * 31 + take * 5003, this.k, this.ox, this.oy, this.dpr);
      }

      paint(ctx, take) {
        this.items.forEach((item, i) => {
          if (item.kind === 'p') {
            const p = this.paper(item, i);
            ctx.drawImage(p.c, p.x, p.y);
          } else {
            for (const l of this.lines(item, i, take)) drawLine(ctx, l, l.pts.length);
          }
        });
      }

      begin() {
        if (this.state !== 'blank' || !this.size()) return;
        this.items = this.items || read(this.svg);
        if (calm.matches) {
          this.finish();
          return;
        }
        this.state = 'drawing';
        const groups = [];
        this.items.forEach((item, i) => {
          const type = item.kind === 'p' && !item.flat ? 'papers' : 'crayon';
          let g = groups[groups.length - 1];
          if (!g || g.type !== type) groups.push((g = { type, list: [], length: 0 }));
          if (item.kind === 'p') g.list.push(this.paper(item, i));
          else for (const l of this.lines(item, i, 0)) { g.list.push(l); g.length += l.pts.length; }
        });
        const ink = groups.reduce((n, g) => n + g.length, 0) || 1;
        const drawTime = clamp(ink * 0.45, 500, 2300);
        for (const g of groups) g.time = g.type === 'papers' ? PAPER_DROP * 0.62 + PAPER_GAP * (g.list.length - 1) : Math.max(60, (g.length / ink) * drawTime);
        this.pace = Math.max(1, groups.reduce((n, g) => n + g.time, 0) / (this.fig.matches('.if-read') ? 1500 : 3000));
        for (const g of groups) g.time /= this.pace;
        this.groups = groups;
        this.at = 0;
        this.start = performance.now();
        this.raf = requestAnimationFrame((t) => this.tick(t));
      }

      tick(now) {
        const { ctx } = this;
        for (;;) {
          const g = this.groups[this.at];
          if (!g) {
            this.state = 'done';
            this.groups = null;
            if (this.wantsWiggle) this.wiggle(true);
            return;
          }
          const t = Math.max(0, now - this.start);
          if (g.type === 'papers') {
            if (!g.under) {
              g.under = makeCanvas(this.canvas.width, this.canvas.height);
              g.under.getContext('2d').drawImage(this.canvas, 0, 0);
            }
            ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            ctx.drawImage(g.under, 0, 0);
            g.list.forEach((p, i) => {
              const q = clamp((t * this.pace - i * PAPER_GAP) / (PAPER_DROP * 0.62), 0, 1);
              if (!q) return;
              const e = 1 - Math.pow(1 - q, 3);
              ctx.save();
              ctx.globalAlpha = Math.min(1, q * 2.4);
              ctx.translate(p.cx, p.cy - (1 - e) * 46 * this.dpr);
              ctx.rotate((1 - e) * p.spin);
              ctx.scale(1 + (1 - e) * 0.16, 1 + (1 - e) * 0.16);
              ctx.drawImage(p.c, p.x - p.cx, p.y - p.cy);
              ctx.restore();
            });
          } else {
            let left = 1 + Math.ceil(g.length * Math.min(1, t / g.time));
            for (const l of g.list) {
              if (l.c) {
                if (left > 0 && !l.done) { ctx.drawImage(l.c, l.x, l.y); l.done = true; }
                continue;
              }
              if (left <= 0) break;
              if (l.done < l.pts.length) drawLine(ctx, l, left);
              left -= l.pts.length;
            }
          }
          if (t < g.time) break;
          g.under = null;
          this.start += g.time;
          this.at++;
        }
        this.raf = requestAnimationFrame((n) => this.tick(n));
      }

      finish() {
        cancelAnimationFrame(this.raf);
        this.groups = null;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.paint(this.ctx, 0);
        this.state = 'done';
      }

      resized() {
        if (this.state === 'blank' || !this.fig.clientWidth || this.fig.clientWidth === this.w) return;
        this.wiggle(false);
        this.size();
        this.finish();
      }

      wiggle(on) {
        this.wantsWiggle = on;
        clearInterval(this.flip);
        if (this.state !== 'done' || calm.matches) return;
        const show = (n) => {
          this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
          this.ctx.drawImage(this.takes[n], 0, 0);
        };
        if (!on) {
          if (this.takes) show(0);
          this.takes = null;
          return;
        }
        this.takes = [0, 1, 2].map((take) => {
          const c = makeCanvas(this.canvas.width, this.canvas.height);
          const g = c.getContext('2d');
          if (take) this.paint(g, take);
          else g.drawImage(this.canvas, 0, 0);
          return c;
        });
        let n = 0;
        this.flip = setInterval(() => show((n = (n + 1) % 3)), 170);
      }
    }

    class Cut {
      constructor(what, k, { dpr = 1, take = 0, live = false, seed = 0 } = {}) {
        let el = what;
        if (typeof what === 'string') {
          el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          el.innerHTML = what;
        }
        const items = read(el);
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const item of items) {
          const pad = item.kind === 'p' ? (item.flat ? 3 : (22 * dpr) / k) : item.width;
          for (const l of item.lines) for (const [x, y] of l) {
            x0 = Math.min(x0, x - pad); y0 = Math.min(y0, y - pad);
            x1 = Math.max(x1, x + pad); y1 = Math.max(y1, y + pad);
          }
        }
        this.x = x0; this.y = y0; this.w = x1 - x0; this.h = y1 - y0;
        this.canvas = makeCanvas(this.w * k, this.h * k);
        this.ctx = this.canvas.getContext('2d');
        this.steps = [];
        this.length = 0;
        items.forEach((item, i) => {
          if (item.kind === 'p') this.steps.push({ paper: makePaper(item, 100 + seed + i * 17, k, -x0 * k, -y0 * k, dpr), at: this.length });
          else for (const line of crayonLines(item, 900 + seed + i * 31 + take * 5003, k, -x0 * k, -y0 * k, dpr)) {
            this.steps.push({ line, at: this.length });
            this.length += line.pts.length;
          }
        });
        if (!live) this.draw(1);
      }

      draw(t) {
        const upTo = t >= 1 ? Infinity : Math.ceil(t * this.length);
        for (const s of this.steps) {
          if (s.at > upTo) break;
          if (s.paper) {
            if (!s.done) this.ctx.drawImage(s.paper.c, s.paper.x, s.paper.y);
            s.done = true;
          } else if (s.line.done < s.line.pts.length) {
            drawLine(this.ctx, s.line, upTo - s.at);
          }
        }
        if (t >= 1) this.steps = [];
      }
    }

    const pictures = new Map();
    let seen = null, sizes = null;

    function setup() {
      const watcher = (margin) => new IntersectionObserver((entries, me) => {
        for (const e of entries) {
          if (!e.isIntersecting || !open) continue;
          me.unobserve(e.target);
          pictures.get(e.target).begin();
        }
      }, { root: sheet, rootMargin: `0px 0px ${margin} 0px` });
      const usual = watcher('-12%'), early = watcher('12%');
      seen = (fig) => (fig.matches('.if-read') ? early : usual);
      sizes = new ResizeObserver((entries) => {
        for (const e of entries) pictures.get(e.target).resized();
      });
      pg.classList.add('drawn');
    }

    function add(part) {
      for (const fig of part.querySelectorAll('.pg-art')) {
        pictures.set(fig, new Picture(fig));
        sizes.observe(fig);
      }
    }

    function watch() {
      for (const [fig, pic] of pictures) {
        seen(fig).unobserve(fig);
        if (pic.state === 'blank') seen(fig).observe(fig);
      }
    }

    function rest() {
      for (const pic of pictures.values()) pic.wiggle(false);
    }

    return { setup, add, watch, rest, cut: (what, k, options) => new Cut(what, k, options) };
  })();

  // open and close animation

  const OPEN_MS = 950;
  let moving = [];

  function tabRect() {
    const tab = [...document.querySelectorAll('.card a.tab')].find((a) => isPlayground(a));
    const r = tab && tab.getBoundingClientRect();
    if (r && r.width) return { x: r.left, y: r.top, w: r.width, h: r.height };
    return { x: window.innerWidth / 2 - 90, y: 120, w: 180, h: 34 };
  }

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const mix = (a, b, t) => a + (b - a) * t;

  function outlines(from, { grow = 0, dx = 0, dy = 0, seed = 0 }) {
    const vw = window.innerWidth, vh = window.innerHeight, M = 80;
    const to = { x: -M, y: -M, w: vw + 2 * M, h: vh + 2 * M };
    const STEPS = 18, SIDE = [64, 44, 64, 44], CORNER = 6;
    const rand = (i, s) => {
      const v = Math.sin((i + 1) * 12.9898 + (s + seed) * 78.233) * 43758.5453;
      return (v - Math.floor(v)) * 2 - 1;
    };
    const frames = [];
    for (let f = 0; f <= STEPS; f++) {
      const p = f / STEPS;
      const a = ease(p ** 0.86), b = ease(Math.max(0, (p - 0.05) / 0.95) ** 0.86);
      const g = grow * Math.min(1, p * 5);
      const x = mix(from.x, to.x, a) - g, y = mix(from.y, to.y, b) - g;
      const w = mix(from.w, to.w, a) + 2 * g, h = mix(from.h, to.h, b) + 2 * g;
      const r = Math.min(h / 2, w / 2, mix(from.h / 2, 26, Math.min(1, p * 3)));
      const rough = 26 * Math.sin(Math.PI * Math.min(1, p * 0.9 + 0.02)) ** 0.8;
      const tilt = -0.045 * Math.sin(Math.PI * p);
      const cx = x + w / 2, cy = y + h / 2, cos = Math.cos(tilt), sin = Math.sin(tilt);
      const pts = [];
      let n = 0;
      const put = (px, py, nx, ny) => {
        const slow = rand(Math.floor(n / 9), 1) + (rand(Math.floor(n / 9) + 1, 1) - rand(Math.floor(n / 9), 1)) * ((n % 9) / 9);
        const j = rough * (slow * 0.55 + rand(n, 2) * 0.22) * Math.min(1, h / 160 + 0.06);
        const qx = px + nx * j - cx, qy = py + ny * j - cy;
        pts.push(`${(cx + qx * cos - qy * sin + dx * Math.min(1, p * 4)).toFixed(1)}px ${(cy + qx * sin + qy * cos + dy * Math.min(1, p * 4)).toFixed(1)}px`);
        n++;
      };
      const sides = [
        [x + r, y, w - 2 * r, 0, 0, -1], [x + w, y + r, 0, h - 2 * r, 1, 0],
        [x + w - r, y + h, 2 * r - w, 0, 0, 1], [x, y + h - r, 0, 2 * r - h, -1, 0],
      ];
      const corners = [[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]];
      sides.forEach(([sx, sy, ex, ey, nx, ny], s) => {
        for (let i = 0; i < SIDE[s]; i++) put(sx + (ex * i) / SIDE[s], sy + (ey * i) / SIDE[s], nx, ny);
        const [ccx, ccy, start] = corners[s];
        for (let i = 0; i < CORNER; i++) {
          const t = ((start + (90 * i) / CORNER) * Math.PI) / 180;
          put(ccx + r * Math.cos(t), ccy + r * Math.sin(t), Math.cos(t), Math.sin(t));
        }
      });
      frames.push({ clipPath: `polygon(${pts.join(',')})` });
    }
    return frames;
  }

  function move(dir) {
    if (moving.length) {
      for (const a of moving) { a.playbackRate = dir > 0 ? 1 : -1.25; a.play(); }
      return;
    }
    const layer = (cls) => pg.querySelector(cls);
    const timing = { duration: OPEN_MS, fill: 'both', easing: 'linear' };
    if (calm.matches) {
      moving = [pg.animate([{ opacity: 0 }, { opacity: 1 }], { ...timing, duration: 140 })];
    } else {
      const from = tabRect();
      moving = [
        layer('.pg-sheet').animate(outlines(from, {}), timing),
        layer('.pg-rim').animate(outlines(from, { grow: 5, seed: 3 }), timing),
        layer('.pg-shadow').animate(outlines(from, { grow: 4, dx: 9, dy: 13 }), timing),
        layer('.pg-inner').animate([{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.42 }, { opacity: 1, offset: 0.82 }, { opacity: 1, offset: 1 }], timing),
      ];
    }
    if (dir < 0) {
      for (const a of moving) {
        a.currentTime = a.effect.getTiming().duration;
        a.playbackRate = -1.25;
        a.play();
      }
    }
    moving[0].onfinish = settle;
  }

  function settle() {
    if (!open) pg.hidden = true;
    for (const a of moving) a.cancel();
    moving = [];
    if (open) {
      document.dispatchEvent(new CustomEvent('playground:covered'));
      art.watch();
    } else {
      root.classList.remove('playground-open');
    }
  }

  function show(animate) {
    if (open) return;
    open = true;
    root.style.setProperty('--pg-scrollbar', window.innerWidth - root.clientWidth + 'px');
    const under = document.querySelector('.wrap');
    pg.hidden = false;
    pg.inert = false;
    pg.classList.remove('leaving');
    root.classList.add('playground-open');
    if (under) under.inert = true;
    if (animate) move(1);
    else settle();
    play();
  }

  function hide() {
    if (!open) return;
    open = false;
    art.rest();
    play();
    const under = document.querySelector('.wrap');
    if (under) under.inert = false;
    pg.inert = true;
    pg.classList.add('leaving');
    document.dispatchEvent(new CustomEvent('playground:uncovered'));
    move(-1);
    const tabs = [...document.querySelectorAll('.card a.tab')];
    const tab = picked ? tabs.find((a) => a.matches('.active')) : tabs.find((a) => isPlayground(a));
    picked = false;
    if (tab) tab.focus({ preventScroll: true });
  }

  // which essay the address asks for

  const essay = (id) => [...pg.querySelectorAll('.pg-essay')].find((el) => el.dataset.essay === id);
  const viewEl = () => (view ? essay(view) : pg.querySelector('.pg-index'));

  function essayInAddress() {
    let id = nameOf(location);
    if (ESSAYS.includes(id)) return id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (err) { }
    return id && essay(id) ? id : '';
  }

  function setView(id) {
    document.title = (id && essay(id).dataset.title) || 'Nick Madibekov — ' + (id ? essay(id).querySelector('h1').textContent : NAME);
    if (view === id) return;
    if (view === '') listScroll = sheet.scrollTop;
    const turning = view !== null && open;
    view = id;
    for (const part of pg.querySelectorAll('.pg-index, .pg-essay')) {
      const on = part === viewEl();
      part.hidden = !on;
      part.classList.toggle('pg-turn', on && turning);
    }
    sheet.scrollTop = id ? 0 : listScroll;
    if (open && !moving.length) art.watch();
    play();
  }

  // interactive essays: data-script sets window.playgroundEssay
  const scripts = new Map();
  let playing = null;

  function play() {
    const el = open && view ? essay(view) : null;
    if (playing && playing.el !== el) {
      playing.part.leave();
      playing = null;
    }
    if (!el || !el.dataset.script || playing) return;
    if (!scripts.has(el)) {
      el.classList.add('coming');
      scripts.set(el, new Promise((resolve) => {
        const s = document.createElement('script');
        s.src = el.dataset.script;
        s.onload = () => resolve(window.playgroundEssay({ el, sheet, calm, art }));
        s.onerror = () => { el.classList.add('plain'); resolve(null); };
        document.head.appendChild(s);
      }));
    }
    scripts.get(el).then((part) => {
      if (!part || playing || !open || essay(view) !== el) return;
      playing = { el, part };
      part.enter();
    });
  }

  function focusHeading() {
    viewEl().querySelector('h1').focus({ preventScroll: true });
  }

  function prepare(el) {
    pg = el;
    sheet = pg.querySelector('.pg-sheet');
    art.setup();
    adopt(pg.querySelectorAll('.pg-index, .pg-essay'));
  }

  function adopt(parts) {
    for (const part of parts) {
      if (part.matches('.pg-essay')) {
        part.dataset.essay = part.id;
        part.removeAttribute('id');
      }
      for (const form of part.querySelectorAll('.pg-letter')) letter(form);
      art.add(part);
    }
  }

  function letter(form) {
    const id = form.dataset.form.trim(), sent = form.querySelector('.pg-sent');
    form.hidden = !id && !local;
    if (id) form.action = `https://app.kit.com/forms/${encodeURIComponent(id)}/subscriptions`;
    else sent.textContent = 'Not connected yet, so only you can see this.';
    const button = form.querySelector('button');
    let tab = false;
    form.addEventListener('submit', async (e) => {
      if (id && tab) { sent.textContent = 'Look at the tab that just opened to finish.'; return; }
      e.preventDefault();
      if (!id || button.disabled) return;
      button.disabled = true;
      sent.textContent = 'Sending…';
      const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
        .then((r) => r.ok && r.json()).catch(() => null);
      button.disabled = false;
      if (res && res.status === 'success') {
        form.classList.add('in');
        form.querySelector('h2').textContent = 'Thank you!';
        sent.textContent = 'You’re on the list. I’ll write to you when the next one is up.';
        sent.tabIndex = -1;
        sent.focus({ preventScroll: true });
        return;
      }
      tab = true;
      sent.textContent = 'That didn’t go through. Press “Tell me” once more and it will finish in a new tab.';
    });
  }

  // the list and every essay are separate pages, put together here
  const page = async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return new DOMParser().parseFromString(await res.text(), 'text/html');
  };

  async function gather() {
    const has = (id) => !!pg && !!essay(id);
    const [list, drafts, ...essays] = await Promise.all([
      pg && pg.querySelector('.pg-index') ? null : page(LIST),
      // unfinished essays, only on my computer
      local ? page('drafts.html').catch(() => null) : null,
      ...ESSAYS.filter((id) => !has(id)).map((id) => page(id + '.html')),
    ]);
    const el = pg || document.importNode(list.querySelector('.playground'), true);
    const inner = el.querySelector('.pg-inner'), added = [];
    const put = (part, how) => { part.hidden = true; how(part); added.push(part); };
    if (pg && list) put(document.importNode(list.querySelector('.pg-index'), true), (e) => inner.querySelector('.pg-top').after(e));
    for (const doc of [...essays, drafts]) {
      if (!doc) continue;
      for (const e of doc.querySelectorAll('.pg-essay')) {
        const part = document.importNode(e, true);
        if (doc.title) part.dataset.title = doc.title;
        put(part, (x) => inner.append(x));
      }
    }
    const cards = drafts ? [...drafts.querySelectorAll('.pg-card')].map((e) => document.importNode(e, true)) : [];
    el.querySelector('.pg-list').append(...cards);
    if (pg) {
      adopt(added);
      if (!list) for (const card of cards) art.add(card);
    } else {
      el.hidden = true;
      document.body.appendChild(el);
      prepare(el);
    }
  }

  let gathering = null;
  function load() {
    gathering = gathering || gather().catch((err) => { gathering = null; throw err; });
    return gathering;
  }

  async function sync(counted) {
    if (isPlayground(location)) {
      try {
        await load();
      } catch (err) {
        location.reload();
        return;
      }
      if (!isPlayground(location)) return;
      const was = view, wasOpen = open;
      if (!open) listScroll = view === null ? 0 : listScroll;
      setView(essayInAddress());
      show(true);
      if (!wasOpen || was !== view) {
        focusHeading();
        if (!counted) count();
      }
    } else if (open) {
      if (window.meadow) document.title = window.meadow.title;
      hide();
    }
  }

  function count() {
    try {
      window.goatcounter.count({ path: '/' + (ESSAYS.includes(view) ? view : 'playground' + (view ? '#' + view : '')), title: document.title, referrer: '' });
    } catch (err) {
    }
  }

  // history
  const mine = () => (history.state && history.state.playground) || { depth: 0, from: HOME, list: false };

  function go(url) {
    const inside = isPlayground(location);
    const now = mine();
    const next = inside
      ? { depth: now.depth ? now.depth + 1 : 0, from: now.from, list: view === '' }
      : { depth: 1, from: location.pathname, list: false };
    history.pushState({ playground: next }, '', url);
    sync();
  }

  function leave() {
    if (!served) { location.href = HOME; return; }
    const { depth } = mine();
    if (depth) { history.go(-depth); return; }
    const under = window.meadow && window.meadow.page;
    history.pushState({}, '', under && !isPlayground({ pathname: under }) ? under : HOME);
    sync();
  }

  function stepOut() {
    if (!view) leave();
    else if (mine().list) history.back();
    else if (served) go(LIST);
    else location.href = LIST;
  }

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (a && a.matches('[data-jump]')) {
      const to = document.querySelector(a.getAttribute('href'));
      if (!to || !sheet) return;
      e.preventDefault();
      const fold = to.closest('details');
      if (fold) fold.open = true;
      to.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
      if (!to.matches('[tabindex]')) to.tabIndex = -1;
      to.focus({ preventScroll: true });
      return;
    }
    if (!a || a.target === '_blank' || a.origin !== location.origin) return;
    const inside = !!pg && pg.contains(a);
    const take = () => { e.preventDefault(); e.stopPropagation(); };
    if (!served) {
      return;
    } else if (isPlayground(a)) {
      take();
      if (a.href !== location.href) go(a.href);
      else if (open) sheet.scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
    } else if (inside && isSitePage(a) && window.meadow) {
      take();
      window.meadow.swap(a.href, true).then(() => { picked = true; sync(); }).catch(() => { location.href = a.href; });
    }
  }, true);

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !open || e.defaultPrevented) return;
    e.preventDefault();
    stepOut();
  });

  window.addEventListener('popstate', () => sync());
  window.addEventListener('resize', () => {
    if (moving.length) for (const a of moving) a.finish();
  });

  if (served && !pg) {
    const warm = (e) => {
      const a = e.target.closest && e.target.closest('a.tab');
      if (a && isPlayground(a)) load().catch(() => {});
    };
    document.addEventListener('pointerover', warm);
    document.addEventListener('focusin', warm);
  }

  if (pg) {
    const part = pg.querySelector('.pg-essay');
    if (part) part.dataset.title = document.title;
    prepare(pg);
    const start = () => {
      setView(essayInAddress());
      show(false);
    };
    const missing = nameOf(location) === 'playground' && (local || location.hash.length > 1);
    if (served && missing) load().catch(() => {}).then(start);
    else {
      start();
      if (served) load().catch(() => {});
    }
  }
})();
