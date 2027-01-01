const Drawings = (() => {
  const INK = '#2f353c', FUR = '#b3a696', FUR2 = '#9f9181', DARK = '#7b766d', DARK2 = '#66625b', CREAM = '#f8f0e3', TICK = '#c69b58', EYE = '#1e1d1f';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const step = (a, b, v) => smooth(clamp((v - a) / (b - a), 0, 1));
  const rand = (a, b) => a + Math.random() * (b - a);

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function wave(seed) {
    const r = rng(seed), v = Array.from({ length: 256 }, () => r() * 2 - 1);
    return (x) => {
      const i = Math.floor(x);
      return v[i & 255] + (v[(i + 1) & 255] - v[i & 255]) * smooth(x - i);
    };
  }

  // paper grain and crayon wax

  const TILE = 256;
  const tooth = (() => {
    const r = rng(77), t = new Float32Array(TILE * TILE);
    for (const [cells, amp] of [[96, 0.5], [44, 0.32], [12, 0.18]]) {
      const grid = Float32Array.from({ length: cells * cells }, r);
      for (let y = 0; y < TILE; y++) {
        const gy = (y / TILE) * cells, y0 = Math.floor(gy), fy = smooth(gy - y0), y1 = (y0 + 1) % cells;
        for (let x = 0; x < TILE; x++) {
          const gx = (x / TILE) * cells, x0 = Math.floor(gx), fx = smooth(gx - x0), x1 = (x0 + 1) % cells;
          const a = grid[y0 * cells + x0], b = grid[y0 * cells + x1], c = grid[y1 * cells + x0], d = grid[y1 * cells + x1];
          t[y * TILE + x] += amp * (a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy);
        }
      }
    }
    return t;
  })();
  const tiles = new Map();
  function tile(color, cover, shade) {
    const key = color + cover;
    let c = tiles.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = c.height = TILE;
      const g = c.getContext('2d'), img = g.createImageData(TILE, TILE), n = parseInt(color.slice(1), 16);
      for (let i = 0; i < tooth.length; i++) {
        const s = (tooth[i] - 0.5) * shade;
        img.data[i * 4] = clamp((n >> 16) + s, 0, 255);
        img.data[i * 4 + 1] = clamp(((n >> 8) & 255) + s, 0, 255);
        img.data[i * 4 + 2] = clamp((n & 255) + s, 0, 255);
        img.data[i * 4 + 3] = cover ? 245 * smooth(clamp((tooth[i] - cover) / 0.16, 0, 1)) : 255;
      }
      g.putImageData(img, 0, 0);
      tiles.set(key, c);
    }
    return c;
  }
  const brushes = new WeakMap();
  function brush(ctx, color, cover, shade) {
    let m = brushes.get(ctx);
    if (!m) brushes.set(ctx, (m = new Map()));
    const key = color + cover;
    if (!m.has(key)) m.set(key, ctx.createPattern(tile(color, cover, shade), 'repeat'));
    return m.get(key);
  }

  // shapes

  function trace(d) {
    const lines = [];
    let line = null, x = 0, y = 0;
    for (const [, cmd, args] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
      const v = (args.match(/-?[\d.]+/g) || []).map(Number);
      if (cmd === 'Z') line.push([x, y] = line[0]);
      else if (cmd === 'M') lines.push((line = [([x, y] = v)]));
      else if (cmd === 'L') for (let i = 0; i < v.length; i += 2) line.push([(x = v[i]), (y = v[i + 1])]);
      else for (let i = 0; i < v.length; i += 6) {
        for (let k = 1; k <= 20; k++) {
          const t = k / 20, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t;
          line.push([a * x + b * v[i] + c * v[i + 2] + e * v[i + 4], a * y + b * v[i + 1] + c * v[i + 3] + e * v[i + 5]]);
        }
        x = v[i + 4]; y = v[i + 5];
      }
    }
    return lines;
  }
  function respace(line, gap) {
    const out = [line[0]];
    let need = gap;
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1], [bx, by] = line[i], d = Math.hypot(bx - ax, by - ay);
      let at = need;
      for (; at <= d; at += gap) out.push([ax + ((bx - ax) * at) / d, ay + ((by - ay) * at) / d]);
      need = at - d;
    }
    out.push(line[line.length - 1]);
    return out;
  }
  function scribble(poly, deg, gap, r) {
    const an = (deg * Math.PI) / 180, c = Math.cos(-an), s = Math.sin(-an);
    const pts = poly.map(([x, y]) => [x * c - y * s, x * s + y * c]);
    const ys = pts.map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), lines = [];
    let live = null, dir = 1;
    for (let y = y0 + gap * 0.6; y < y1 - gap * 0.3; y += gap * (0.8 + r() * 0.4)) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if (a[1] <= y !== b[1] <= y) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      if (xs.length < 2) continue;
      xs.sort((a, b) => a - b);
      let from = xs[0] + 1 + r() * 3, to = xs[xs.length - 1] - 1 - r() * 3;
      if (to - from < 3) continue;
      if (dir < 0) [from, to] = [to, from];
      if (!live) lines.push((live = []));
      const n = Math.max(1, Math.ceil(Math.abs(to - from) / 9)), lean = (r() - 0.5) * gap * 0.6;
      for (let i = 0; i <= n; i++) {
        const x = from + ((to - from) * i) / n, yy = y + (lean * i) / n;
        live.push([x * c + yy * s, -x * s + yy * c]);
      }
      dir = -dir;
    }
    return lines.filter((l) => l.length > 1);
  }

  let seed = 5;
  const wobble = (line, amp) => {
    const a = wave(++seed), b = wave(++seed);
    return line.map(([x, y], i) => [x + a(i / 5) * amp, y + b(i / 5) * amp]);
  };
  const fill = (bone, color, d, o = {}) => ({ kind: 'fill', bone, color, lines: trace(d).map((l) => wobble(respace(l, 5), o.rough || 0.5)), ...o });
  const line = (bone, d, o = {}) => ({ kind: 'line', bone, color: INK, width: 6.8, lines: trace(d).map((l) => wobble(respace(l, 5), 0.8)), ...o });
  const hatch = (bone, color, d, deg, gap, width, o = {}) => ({ kind: 'line', bone, color, width, soft: true, lines: trace(d).flatMap((l) => scribble(respace(l, 4), deg, gap, rng(++seed))), ...o });
  const dark = (bone, d, deg = -50, o = {}) => [fill(bone, DARK, d, { rough: 1.6, ...o }), hatch(bone, DARK2, d, deg, 7.5, 4.4, o)];

  const TAIL_TIP = 'M 36 158 C 45 138 62 130 84 131 C 104 132 118 148 122 163 C 105 166 90 166 78 167 C 62 174 45 182 29 191 C 30 178 32 166 36 158 Z';
  const TAIL_MID = 'M 129 191 C 115 188 100 190 88 196 C 68 202 42 210 27 228 C 27 245 30 262 36 274 C 42 262 52 256 54 248 C 65 240 80 230 98 227 C 110 226 118 228 122 232 C 126 215 129 205 129 191 Z';
  const TAIL_LOW = 'M 118 247 C 100 250 88 258 82 268 C 66 275 56 285 52 306 C 58 316 66 324 76 330 C 78 318 86 306 104 298 C 104 282 110 264 118 247 Z';
  const MASK_L = 'M 318 172 C 311 166 308 162 305 160 C 295 152 275 153 258 161 C 240 170 220 190 218 208 C 218 225 232 237 252 238 C 276 237 292 220 302 204 C 308 198 314 197 320 197 Z';
  const MASK_R = 'M 351 170 C 356 158 366 150 380 151 C 405 152 430 178 431 203 C 430 218 415 224 400 223 C 385 221 374 208 366 197 C 360 193 354 194 350 196 Z';
  const MASK_M = 'M 317 172 C 318 160 322 149 333 148 C 344 149 348 160 351 170 L 350 196 L 320 197 Z';

  const PARTS = {
    tail: [
      fill('tail', FUR, 'M 36 158 C 40 140 60 128 84 130 C 112 132 132 160 130 192 C 128 215 120 235 120 252 L 126 330 L 104 343 C 70 338 40 305 30 270 C 18 230 20 185 36 158 Z'),
      ...dark('tail', TAIL_TIP, -24), ...dark('tail', TAIL_MID, -24), ...dark('tail', TAIL_LOW, -40),
      line('tail', 'M 34 160 C 18 190 18 235 30 270 C 40 308 70 338 104 344 M 84 130 C 112 132 132 160 130 192 C 128 215 118 230 120 252 L 124 290 M 34 153 L 43 149 M 43 140 L 54 142 M 55 130 L 66 135 M 68 124 L 77 131'),
    ],
    BF: [
      ...dark('BF', 'M 198 350 C 200 400 202 412 214 414 C 228 418 246 417 255 411 C 263 400 256 392 248 380 L 250 350 Z'),
      line('BF', 'M 200 372 C 200 402 205 411 214 413 C 230 418 248 417 255 411 C 262 400 256 392 248 386 L 247 372'),
    ],
    body: [
      fill('torso', FUR, 'M 172 227 C 130 230 98 265 96 310 C 97 328 102 338 114 346 C 140 370 160 376 188 377 C 210 383 250 386 300 379 C 325 373 350 362 372 340 C 390 322 400 312 404 300 C 407 285 404 272 400 258 C 340 226 230 224 172 227 Z'),
      hatch('torso', FUR2, 'M 150 246 C 118 262 106 290 106 316 L 128 336 C 140 300 160 270 196 254 Z', -58, 13, 3.6),
      fill('torso', CREAM, 'M 212 250 C 240 262 262 276 276 300 C 286 320 286 345 281 381 C 300 379 320 374 336 364 C 356 350 380 320 390 288 C 392 274 396 266 402 258 C 360 236 260 232 212 250 Z', { rough: 1.2 }),
      line('torso', 'M 150 370 C 170 378 194 380 216 383 C 250 386 296 381 322 371 L 346 358'),
      line('torso', 'M 262 272 L 268 279 M 274 281 L 281 290 M 370 306 L 374 297 M 378 292 L 382 281', { color: '#d9c9b2', width: 4.5 }),
    ],
    BN: [
      fill('BN', FUR, 'M 97 316 C 98 340 108 355 104 380 C 97 400 99 420 115 426 C 130 431 155 430 161 420 C 166 408 160 400 151 398 C 170 391 186 380 186 358 L 190 320 Z'),
      ...dark('BN', 'M 102 392 C 112 390 130 396 150 397 C 162 400 165 410 160 420 C 152 430 128 431 114 425 C 101 418 99 405 102 392 Z'),
      line('BN', 'M 172 227 C 130 230 98 265 96 310 C 96 340 108 355 104 380 C 97 400 99 420 115 426 C 130 431 155 430 161 420 C 166 408 160 400 151 398 C 170 391 186 380 186 358'),
      line('BN', 'M 133 412 C 138 416 138 420 138 427 M 146 410 C 152 414 152 418 152 424', { width: 5, press: true }),
      line('BN', 'M 184 336 L 187 354', { color: TICK, width: 5 }),
    ],
    FF: [
      fill('FF', FUR, 'M 326 366 C 350 350 378 320 386 288 C 390 274 396 266 402 258 C 407 272 407 285 404 300 C 396 330 376 360 377 397 C 388 400 394 408 388 421 C 380 430 350 431 337 421 C 328 412 324 390 321 370 Z'),
      ...dark('FF', 'M 326 400 C 340 396 360 392 377 395 C 389 400 393 410 387 421 C 378 430 350 430 338 421 C 330 412 328 408 326 400 Z'),
      line('FF', 'M 321 372 C 324 390 328 412 337 421 C 350 431 380 430 388 421 C 394 408 388 400 377 397 C 376 360 396 330 404 300 C 406 290 404 280 402 273 M 402 267 L 410 271 M 404 258 L 414 261'),
      line('FF', 'M 362 411 C 368 416 368 420 368 427 M 375 409 C 382 413 382 417 382 423', { width: 5, press: true }),
    ],
    FN: [
      fill('FN', FUR, 'M 206 312 L 212 340 C 220 378 226 400 236 414 C 246 428 278 430 288 421 C 297 410 292 400 278 393 C 276 378 281 358 283 336 L 278 306 Z'),
      ...dark('FN', 'M 230 397 C 245 393 262 390 278 393 C 292 398 297 412 288 421 C 278 430 250 430 240 418 C 234 410 232 404 230 397 Z'),
      line('FN', 'M 215 354 C 220 375 226 396 234 408 C 242 428 262 429 275 427 C 292 424 297 410 290 402 C 287 396 281 394 278 392 C 276 378 281 360 283 342'),
      line('FN', 'M 263 412 C 268 416 268 420 268 427 M 276 410 C 282 414 282 418 282 424', { width: 5, press: true }),
      line('FN', 'M 213 336 L 209 348', { color: TICK, width: 5 }),
    ],
    arm: [
      fill('arm', FUR, 'M 222 316 C 226 346 250 370 280 370 C 306 368 324 356 328 336 C 328 322 314 312 300 316 C 288 322 280 324 272 322 C 262 318 256 310 250 300 Z'),
      ...dark('arm', 'M 282 326 C 292 316 304 311 317 318 C 328 326 329 341 320 351 C 312 359 303 362 297 356 C 291 348 284 340 282 326 Z'),
      line('arm', 'M 226 332 C 234 358 256 371 280 370 C 306 368 326 354 329 337 C 328 323 314 312 299 317 C 289 323 280 325 273 323 C 267 320 263 314 263 307'),
      line('arm', 'M 309 328 C 313 325 314 320 311 316 M 320 335 C 325 331 325 326 322 321', { width: 5, press: true }),
    ],
    head: [
      fill('head', FUR, 'M 194 134 C 180 110 183 74 198 61 C 218 45 246 57 267 87 C 285 81 300 79 312 77 C 325 76 340 77 352 80 C 370 60 392 46 407 47 C 431 52 431 95 420 122 C 425 135 428 142 430 144 C 436 160 445 170 454 174 C 456 182 455 188 451 194 C 452 215 436 238 411 252 C 380 270 345 282 318 283 C 285 281 250 265 212 250 C 190 244 174 228 172 208 C 168 200 166 194 166 190 C 178 182 185 170 188 158 C 188 148 192 140 194 134 Z'),
      hatch('head', FUR2, 'M 270 94 L 350 88 C 372 100 392 112 404 124 L 376 126 C 352 118 344 126 338 138 L 322 138 C 312 122 290 118 262 128 L 214 150 C 222 128 244 106 270 94 Z', -52, 12, 3.6, { depth: 0.15 }),
      ...dark('head', 'M 215 77 C 235 78 246 90 247 100 C 236 108 222 118 213 124 C 204 116 203 92 208 82 Z', -55),
      ...dark('head', 'M 376 92 C 380 80 392 70 402 69 C 414 76 414 96 409 112 C 398 106 386 98 376 92 Z', -55),
      line('head', 'M 222 97 L 233 110 M 218 108 L 225 115 M 398 85 L 388 98 M 402 97 L 395 104', { color: TICK, width: 4.6 }),
      fill('head', CREAM, 'M 170 190 C 195 187 210 178 222 166 C 238 148 255 138 272 137 C 282 138 286 139 288 133 C 292 128 301 129 306 134 C 313 143 318 152 318 168 C 328 174 340 174 350 168 C 346 155 348 138 356 130 C 362 126 368 128 370 134 C 374 135 380 131 388 132 C 412 136 428 158 446 175 C 451 182 451 190 449 195 C 450 214 434 236 410 250 C 380 268 345 280 318 281 C 285 279 250 263 213 248 C 192 242 176 227 174 208 C 170 200 168 196 170 190 Z', { rough: 1.1, face: true }),
      ...dark('head', MASK_M, -50, { depth: 0.75 }),
      ...dark('head', MASK_L, -50, { depth: 0.6 }),
      ...dark('head', MASK_R, -50, { depth: 0.6 }),
      { kind: 'eyes' },
      { kind: 'mouth' },
      line('head', 'M 341 219 L 341 230 C 336 238 328 238 321 234 M 341 230 C 346 237 353 237 359 233', { color: EYE, width: 5.2, press: true, depth: 1, lip: true }),
      fill('head', EYE, 'M 325 206 C 324 198 333 197 340 200 C 347 196 356 198 356 205 C 355 214 346 218 341 220 C 335 217 326 213 325 206 Z', { depth: 1.05, nose: true }),
      { kind: 'shine' },
      line('head', 'M 195 134 C 181 108 184 72 200 61 C 220 47 246 58 266 88 M 271 86 C 282 82 292 80 300 79 M 308 77 L 312 66 M 319 77 L 328 66 M 331 77 C 338 77 345 78 352 80 C 368 62 390 46 406 47 C 430 52 430 95 420 120 M 423 127 L 432 123 M 426 136 L 434 137 M 430 145 C 436 160 445 170 455 174 M 448 181 L 456 188 M 451 195 C 452 215 436 238 411 252 M 183 141 L 194 141 M 184 153 L 192 149 M 188 159 C 184 172 177 183 165 190 M 166 203 L 174 196 M 173 209 C 176 230 192 244 212 250'),
    ],
  };
  PARTS.chin = [line('head', 'M 414 250 C 380 270 345 282 318 283 C 285 281 250 265 209 249')];
  const HAT_AT = [310, 106];
  const TEAL = '#1f7560', TEAL2 = '#175a4a', WOOL = '#fbf0d9', GOLD = '#dba640';
  const HAT = 'M -76 -4 C -79 -26 -76 -42 -64 -54 C -46 -78 46 -78 64 -54 C 76 -42 79 -26 76 -4 C 44 7 -44 7 -76 -4 Z';
  const horn = (x, m, k, y) => {
    const at = (px, py) => `${(x + m * px * k).toFixed(1)} ${(y + py * k).toFixed(1)}`;
    return `M ${at(0, -3)} C ${at(2, -17)} ${at(11, -31)} ${at(23, -28)} C ${at(34, -24)} ${at(32, -10)} ${at(23, -11)} C ${at(17, -12)} ${at(17, -19)} ${at(22, -20)}`;
  };
  PARTS.hat = [
    fill('hat', TEAL, HAT),
    hatch('hat', TEAL2, 'M -64 -54 C -46 -78 46 -78 64 -54 C 68 -50 71 -46 72 -43 C 40 -33 -40 -33 -72 -43 C -71 -46 -68 -50 -64 -54 Z', -38, 7, 4),
    line('hat', 'M -73 -42 C -40 -32 40 -32 73 -42', { color: GOLD, width: 6, press: true }),
    line('hat', [horn(0, 1, 0.94, 0), horn(0, -1, 0.94, 0)].join(' '), { color: WOOL, width: 6.8, press: true }),
    line('hat', [horn(53, 1, 0.58, -7), horn(53, -1, 0.58, -7), horn(-53, 1, 0.58, -7), horn(-53, -1, 0.58, -7)].join(' '), { color: WOOL, width: 5, press: true }),
    line('hat', HAT.replace(' Z', ''), { width: 6.4 }),
  ];

  const inked = (parts) => {
    for (const part of parts) if (part.kind === 'line') part.sway = part.lines.map(() => [wave(++seed), wave(++seed)]);
    return parts;
  };
  inked(Object.values(PARTS).flat());

  // bones

  const LEGS = { BN: [322, 402, 131, 398], BF: [345, 400, 228, 392], FN: [318, 398, 256, 396], FF: [318, 400, 354, 398] };
  const newPose = () => ({
    f: 1, hat: 0, hatUp: 0,
    y: 0, bx: 0, by: 0, pitch: 0, sx: 1, sy: 1,
    head: 0, hx: 0, hy: 0, lx: 0, ly: 0, earL: 0, earR: 0,
    tail: 0, tip: 0, open: 1, happy: 0, mouth: 0, sniff: 0,
    arm: 0, ax: 0, ay: 0, eaten: 0,
    BN: [0, 0, 0], BF: [0, 0, 0], FN: [0, 0, 0], FF: [0, 0, 0],
  });

  const HATPART = { depth: 0, stiff: true };
  let P = null, X = 0, Y = 0;
  function spin(x, y, cx, cy, a) {
    const c = Math.cos(a), s = Math.sin(a), dx = x - cx, dy = y - cy;
    X = cx + dx * c - dy * s;
    Y = cy + dx * s + dy * c;
  }
  function torso(x, y) {
    spin(250 + (x - 250) * P.sx * lerp(0.62, 1, P.f), 392 + (y - 392) * P.sy, 250, 330, P.pitch);
    X += P.bx;
    Y += P.by;
  }
  const move = {
    torso,
    still(x, y, part) {
      [X, Y] = part && part.to ? part.to(x, y) : [x, y];
    },
    tail(x, y) {
      const t = clamp((338 - y) / 208, 0, 1);
      spin(x, y, 108, 338, P.tail * step(0, 0.35, t) + P.tip * t * t);
      torso(250 + (X - 250) * lerp(0.15, 1, P.f), Y);
    },
    head(x, y, part) {
      if (y < 130 && !part.stiff) {
        if (x < 268) spin(x, y, 232, 118, P.earL * step(122, 74, y)), (x = X), (y = Y);
        else if (x > 350) spin(x, y, 388, 108, P.earR * step(112, 66, y)), (x = X), (y = Y);
      }
      let d = part.depth || 0;
      if (part.face) d = 0.4 * step(290, 240, y) * step(168, 240, x) * step(452, 390, x);
      x += (P.lx * P.f - 32 * (1 - P.f)) * d;
      y += P.ly * d;
      if (part.nose) y += P.sniff;
      if (part.lip) y += P.mouth * 5 * step(222, 232, y);
      spin(x, y, 300, 262, P.head);
      const hx = X;
      torso(X + P.hx, Y + P.hy);
      if (P.f < 1) X = lerp(250 + (hx - 312) * 0.94, X, P.f);
    },
    hat(x, y) {
      const s = P.hat;
      spin(HAT_AT[0] + x * s * 0.94, HAT_AT[1] + y * s * 0.94, HAT_AT[0], HAT_AT[1], -0.06);
      move.head(X + P.lx * 0.1 * P.f, Y - (1 - s) * 30 - P.hatUp, HATPART);
    },
    arm(x, y) {
      const w = step(235, 290, x);
      torso(x + P.ax * w, y + P.ay * w);
    },
  };
  for (const [name, [top, low, cx, cy]] of Object.entries(LEGS)) {
    move[name] = (x, y) => {
      const w = step(top, low, y), f = P[name];
      torso(x, y);
      if (!w) return;
      x = 250 + (x - 250) * lerp(0.62, 1, P.f);
      const tx = X, ty = Y;
      spin(x, y, 250 + (cx - 250) * lerp(0.62, 1, P.f), cy, f[2]);
      X = lerp(tx, X + f[0], w);
      Y = lerp(ty, Y + f[1], w);
    };
  }

  function path(ctx, pts, go, part) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      go(pts[i][0], pts[i][1], part);
      if (i) ctx.lineTo(X, Y);
      else ctx.moveTo(X, Y);
    }
  }

  const bufX = new Float32Array(4096), bufY = new Float32Array(4096);
  function crayon(ctx, part, fine, bold = 1) {
    const go = move[part.bone];
    ctx.lineJoin = ctx.lineCap = 'round';
    part.lines.forEach((pts, li) => {
      const n = pts.length;
      for (let i = 0; i < n; i++) {
        go(pts[i][0], pts[i][1], part);
        bufX[i] = X;
        bufY[i] = Y;
      }
      const hairs = part.soft ? [[0, 1, 0.34, 0]] : fine
        ? [[0, 0.74, part.press ? 0.02 : 0.12, 0], [-0.3, 0.3, 0.36, 0.14], [0.32, 0.26, 0.4, 0.14]]
        : [[0, 0.86, 0.06, 0.05]];
      hairs.forEach(([off, w, cover, wob], hi) => {
        ctx.strokeStyle = brush(ctx, part.color, cover, 30);
        ctx.lineWidth = part.width * w * bold;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          let x = bufX[i], y = bufY[i];
          if (off || wob) {
            const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
            const dx = bufX[b] - bufX[a], dy = bufY[b] - bufY[a], d = Math.hypot(dx, dy) || 1;
            const o = part.width * (off + part.sway[li][hi % 2](i / 3 + hi * 40) * wob);
            x -= (dy / d) * o;
            y += (dx / d) * o;
          }
          if (i) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.stroke();
      });
    });
  }

  const EYES = [[286, 193, 12.5, 15], [380, 186, 12, 14.5]];
  const spot = { depth: 0.85 };
  function oval(ctx, cx, cy, rx, ry, color, part) {
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      move.head(cx + rx * Math.cos(a), cy + ry * Math.sin(a), part);
      if (i) ctx.lineTo(X, Y);
      else ctx.moveTo(X, Y);
    }
    ctx.fillStyle = color;
    ctx.fill();
  }
  function lid(ctx, cx, cy, rx, bend) {
    ctx.beginPath();
    for (let i = -8; i <= 8; i++) {
      const t = i / 8;
      move.head(cx + t * (rx + 2), cy + bend * (1 - t * t) - bend * 0.4, spot);
      if (i > -8) ctx.lineTo(X, Y);
      else ctx.moveTo(X, Y);
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = EYE;
    ctx.lineWidth = 6;
    ctx.stroke();
  }
  const special = {
    eyes(ctx) {
      for (const [cx, cy, rx, ry] of EYES) {
        const open = P.open * (1 - P.happy);
        if (open < 0.22) {
          lid(ctx, cx, cy + 2, rx, P.happy > 0.5 ? -13 : 8);
          continue;
        }
        const x = cx + P.lx * 0.12, y = cy + P.ly * 0.12 + (1 - open) * 4;
        oval(ctx, x, y, rx * (1 + (1 - open) * 0.12), ry * open, EYE, spot);
        if (open > 0.5) oval(ctx, x - 3.6, y - 6.5 * open, 3.9, 4.8 * open, '#fffdf7', spot);
      }
    },
    mouth(ctx) {
      if (P.mouth > 0.08) oval(ctx, 341, 233 + P.mouth * 4, 7 + P.mouth * 5, 2 + P.mouth * 9, '#7a3f3a', { depth: 1 });
    },
    shine(ctx) {
      oval(ctx, 331.5, 204 + P.sniff, 2.8, 2, '#fffdf7', { depth: 1.05 });
    },
  };

  const CHIPS = [[-16, 14, 6.5], [13, 20, 6], [-2, 1, 6.5], [22, -4, 6], [-26, -8, 5.5], [2, 32, 5]];
  const BITES = [[4, -44, 21], [-24, -28, 20], [26, -22, 21], [2, -12, 22], [-24, 6, 22], [22, 10, 24]];
  function cookie(ctx, cx, cy, R, eaten) {
    if (eaten >= 1 || R < 1) return;
    const s = R / 45, n = eaten * 7, whole = Math.floor(n);
    const bites = BITES.slice(0, whole).concat(BITES[whole] && n > whole ? [[BITES[whole][0], BITES[whole][1], BITES[whole][2] * (n - whole)]] : []);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    const edge = new Path2D();
    const base = [0, 22];
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2, r0 = 45 + Math.sin(a * 5 + 1) * 0.8 + Math.sin(a * 8) * 0.7 + Math.sin(a * 13 + 2) * 0.4;
      const px = Math.cos(a) * r0, py = Math.sin(a) * r0;
      const dx = px - base[0], dy = py - base[1], len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      let far = len;
      for (const [bx, by, br] of bites) {
        const ox = bx - base[0], oy = by - base[1], along = ox * ux + oy * uy, off = ox * ox + oy * oy - along * along;
        if (along > 0 && off < br * br) far = Math.min(far, Math.max(0, along - Math.sqrt(br * br - off)));
      }
      const x = base[0] + ux * far, y = base[1] + uy * far;
      if (i) edge.lineTo(x, y);
      else edge.moveTo(x, y);
    }
    edge.closePath();
    ctx.fillStyle = brush(ctx, '#d9a45c', 0, 34);
    ctx.fill(edge);
    ctx.save();
    ctx.clip(edge);
    ctx.lineCap = 'round';
    ctx.strokeStyle = brush(ctx, '#b9803a', 0.32, 30);
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      ctx.moveTo(-26 + i * 9, 50 - i * 2);
      ctx.lineTo(4 + i * 7, 24 - i * 7);
    }
    ctx.stroke();
    for (const [x, y, r] of CHIPS) {
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.86, 0.5, 0, 7);
      ctx.fillStyle = '#54341f';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - r * 0.45, y - r * 0.2);
      ctx.lineTo(x + r * 0.05, y - r * 0.45);
      ctx.strokeStyle = '#9a7150';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = brush(ctx, INK, 0.06, 30);
    ctx.lineWidth = Math.max(4.6, 1.5 / s);
    ctx.stroke(edge);
    ctx.restore();
  }

  function paint(ctx, parts, fine, bold) {
    for (const part of parts) {
      if (special[part.kind]) special[part.kind](ctx);
      else if (part.kind === 'fill') {
        for (const pts of part.lines) path(ctx, pts, move[part.bone], part);
        ctx.closePath();
        ctx.fillStyle = brush(ctx, part.color, 0, 20);
        ctx.fill();
      } else crayon(ctx, part, fine, bold);
    }
  }

  function face(ctx, pose, fine, bold) {
    P = pose;
    paint(ctx, PARTS.head, fine, bold);
    paint(ctx, PARTS.chin, fine, bold);
  }

  function render(ctx, pose, fine) {
    P = pose;
    const layer = (name) => paint(ctx, PARTS[name], fine);
    layer('tail');
    layer('BF');
    layer('body');
    layer('BN');
    layer('FF');
    const up = pose.arm > 0.55;
    if (!up) layer('FN');
    layer('head');
    if (pose.hat > 0.02) layer('hat');
    if (up) {
      move.arm(322, 290);
      cookie(ctx, X, Y, 45 * step(0.55, 0.85, pose.arm) * (1 - step(0.73, 0.85, pose.eaten)), pose.eaten);
      layer('arm');
    }
  }

  // plants, a little different every time

  const STEM = '#4c5a3c', GREENS = [['#96ae5a', '#7f9a4b'], ['#7e964e', '#677f41'], ['#a0a75c', '#868d49']], BLADES = [['#97b05b', '#7f994a'], ['#82a04d', '#6b8740'], ['#5f7a45', '#4f683a']];
  const PETAL = 'M 0 -7 C 22 -30 62 -40 88 -25 C 105 -14 105 14 88 25 C 62 40 22 30 0 7 Z';
  const ROUND = 'M 0 -5 C 16 -30 44 -44 70 -40 C 104 -34 112 -12 104 0 C 112 12 104 34 70 40 C 44 44 16 30 0 5 Z';
  const POINT = 'M 0 -6 C 22 -34 58 -42 80 -20 C 88 -12 94 -10 108 0 C 94 10 88 12 80 20 C 58 42 22 34 0 6 Z';
  const LEAF = 'M 0 0 C 16 -26 58 -36 100 -6 C 66 22 24 22 0 0 Z';

  function sprout(seed, look) {
    const r = rng(seed), layers = [];
    const vary = (a, b) => a + r() * (b - a);
    const pick = (list) => list[Math.floor(r() * list.length)];
    const hue = (list) => (look === undefined ? pick(list) : list[look % list.length]);
    let ink = [];
    const at = (d, x, y, deg, sx, sy) => {
      const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
      return trace(d).map((l) => l.map(([px, py]) => [x + px * sx * c - py * sy * s, y + px * sx * s + py * sy * c]));
    };
    const shake = (l, amp) => {
      const a = wave(Math.floor(r() * 1e6)), b = wave(Math.floor(r() * 1e6));
      return l.map(([x, y], i) => [x + a(i / 5) * amp, y + b(i / 5) * amp]);
    };
    const pen = {
      fill(lines, color) { for (const l of lines) ink.push({ fill: color, pts: shake(respace(l, 4), 0.7) }); },
      line(lines, color = STEM, width = 4, press) { for (const l of lines) ink.push({ color, width, press, pts: shake(respace(l, 4), 0.8), sway: [wave(Math.floor(r() * 1e6)), wave(Math.floor(r() * 1e6))] }); },
      hatch(lines, color, deg, gap = 6, width = 3.4) { for (const l of lines) for (const h of scribble(respace(l, 4), deg, gap, r)) ink.push({ color, width, soft: true, pts: h }); },
      layer(o) { layers.push({ ink, ...o }); ink = []; },
    };
    const stem = (x0, x1, y1, bow, width = 9) => {
      const l = trace(`M ${x0} 2 C ${x0 + bow} ${y1 * 0.3} ${x1 + bow} ${y1 * 0.65} ${x1} ${y1}`);
      pen.line(l, STEM, width, true);
      pen.line(l, '#8ba455', width * 0.5, true);
    };
    const leaf = (x, y, deg, len, wide, green = pick(GREENS)) => {
      const l = at(LEAF, x, y, deg, len / 100, wide / 56);
      pen.fill(l, green[0]);
      pen.hatch(at('M 0 0 C 24 22 66 22 100 -6 C 70 0 30 2 0 0 Z', x, y, deg, len / 100, wide / 56), green[1], deg + 62, 5.5, 3);
      pen.line(l);
      pen.line(at('M 6 -1 C 30 -6 54 -8 76 -7', x, y, deg, len / 100, wide / 56), STEM, 2.8);
    };
    const tuft = (list) => {
      for (const [x0, x1, tx, ty, tone] of list) {
        const x = tx * vary(0.92, 1.08), y = ty * vary(0.94, 1.05), [a, b] = tx < (x0 + x1) / 2 ? [x0, x1] : [x1, x0], c = BLADES[tone];
        const edge = trace(`M ${a} 0 C ${a + (x - a) * 0.12} ${y * 0.36} ${a + (x - a) * 0.4} ${y * 0.76} ${x} ${y} C ${x + (b - x) * 0.52} ${y * 0.92} ${b + (x - b) * 0.04} ${y * 0.5} ${b} 0`);
        pen.fill(edge, c[0]);
        if (Math.abs(b - a) > 15) pen.line([[[(a + b) / 2, -6], [(a + b) / 2 + (x - (a + b) / 2) * 0.16, y * 0.36]]], c[1], 3.6);
        pen.line(edge, STEM, 3.6);
      }
    };
    const disc = (cx, cy, rx, ry) => [Array.from({ length: 33 }, (_, i) => [cx + rx * Math.cos((i * Math.PI) / 16), cy + ry * Math.sin((i * Math.PI) / 16)])];
    const heart = (cx, cy, R, dots = 9) => {
      const d = disc(cx, cy, R, R * 0.92);
      pen.fill(d, '#d6a75c');
      pen.hatch(disc(cx + R * 0.2, cy + R * 0.25, R * 0.72, R * 0.6), '#c08f45', -48, 4.6, 3.2);
      pen.line(d, STEM, 3.4);
      for (let i = 0; i < dots; i++) {
        const a = i * 2.4, q = R * 0.7 * Math.sqrt((i + 0.5) / dots);
        pen.line([[[cx + Math.cos(a) * q, cy + Math.sin(a) * q], [cx + Math.cos(a) * q + 1.6, cy + Math.sin(a) * q - 1]]], '#8f6a38', 3, true);
      }
    };
    const petals = (shape, cx, cy, n, len, wide, colors, turn, tilt = 0.92) => {
      const list = Array.from({ length: n }, (_, i) => [turn + (i * 360) / n + vary(-4, 4), len * vary(0.92, 1.07), i % 2]);
      list.sort((a, b) => a[2] - b[2]);
      for (const [deg, long, front] of list) {
        const squash = (l) => l.map((p) => p.map(([x, y]) => [x, cy + (y - cy) * tilt]));
        const one = squash(at(shape, cx, cy, deg, long / 100, wide / 70));
        pen.fill(one, colors[front ? 0 : 1]);
        pen.line(squash(at('M 22 -7 C 34 -12 46 -14 58 -15 M 22 0 L 66 0 M 22 7 C 34 12 46 14 56 14', cx, cy, deg, long / 100, wide / 70)), colors[2], 2.8);
        pen.line(one, STEM, 3.6);
      }
    };
    return { r, vary, pick, hue, look, pen, at, stem, leaf, tuft, disc, heart, petals, layers };
  }

  const PLANTS = {
    daisy: { kind: 'flower', tall: [41, 48], units: 126, draw(q) {
      const lean = q.vary(-6, 6), top = -78;
      q.stem(0, lean, top, q.vary(-5, 5), 9);
      q.leaf(0, -8, q.vary(-152, -140), q.vary(36, 42), 26, GREENS[2]);
      q.leaf(1, -10, q.vary(-40, -28), q.vary(34, 40), 25, GREENS[2]);
      q.pen.layer({ sway: 1 });
      q.petals(PETAL, lean, top, 10, 46, 30, ['#fbf1e0', '#f6e9d2', '#dcc49a'], q.vary(0, 36), 1);
      q.heart(lean, top, 17);
      q.pen.layer({ sway: 1, head: [lean, top] });
    } },
    coral: { kind: 'flower', tall: [41, 48], units: 126, draw(q) {
      const lean = q.vary(-7, 5), top = -82;
      q.stem(2, lean, top, q.vary(3, 8), 9);
      q.leaf(3, -14, q.vary(-46, -34), q.vary(42, 48), 28, GREENS[0]);
      q.pen.layer({ sway: 1 });
      q.petals(ROUND, lean, top, 5, 44, 45, ['#f58c74', '#f0836b', '#e27258'], q.vary(-94, -86), 1);
      q.heart(lean, top, 13.5, 0);
      q.pen.layer({ sway: 1, head: [lean, top] });
    } },
    star: { kind: 'flower', tall: [39, 46], units: 122, draw(q) {
      const lean = q.vary(-6, 6), top = -80;
      q.stem(2, lean, top, q.vary(-7, 2), 8);
      q.leaf(1, -5, q.vary(-150, -138), q.vary(42, 48), 28, GREENS[1]);
      q.leaf(3, -6, q.vary(-44, -32), q.vary(40, 46), 26, GREENS[0]);
      q.pen.layer({ sway: 1 });
      q.petals(POINT, lean, top, 6, 45, 36, ['#f5a89b', '#ef9d91', '#df8478'], q.vary(-94, -86), 1);
      q.heart(lean, top, 12, 5);
      q.pen.layer({ sway: 1, head: [lean, top] });
    } },
    tulip: { kind: 'flower', tall: [39, 46], units: 122, draw(q) {
      const [front, back, deep] = q.hue([['#f58a68', '#ea7054', '#dd6147'], ['#f6d167', '#ebbd4f', '#d9a43a'], ['#f5a89b', '#e98f83', '#d97c70']]);
      q.stem(5, 0, -42, 4);
      q.leaf(4, -3, q.vary(-136, -126), q.vary(50, 58), 30, GREENS[1]);
      q.leaf(5, -3, q.vary(-50, -40), q.vary(38, 44), 24, GREENS[0]);
      q.pen.layer({ sway: 1 });
      const p = (d) => trace(d).map((l) => l.map(([x, y]) => [x * 0.92, y * 0.86 + 26])), pen = q.pen;
      const A = p('M -16 -146 C -4 -172 34 -168 34 -140 L 24 -96 L -20 -96 Z');
      const B = p('M -14 -84 C -44 -92 -52 -138 -36 -156 C -24 -162 -8 -150 -4 -138 Z'), C = p('M 18 -82 C 46 -88 56 -124 49 -143 C 36 -147 20 -132 14 -118 Z');
      const D = p('M 1 -75 C -30 -77 -33 -118 -13 -136 C -4 -143 9 -143 16 -135 C 35 -112 29 -77 1 -75 Z');
      pen.fill(A, back); pen.line(A, STEM, 3.8);
      for (const s of [B, C]) { pen.fill(s, front); pen.hatch(s, back, -62, 7, 3); pen.line(s, STEM, 3.8); }
      pen.fill(D, front);
      pen.hatch(p('M 1 -75 C -26 -78 -30 -106 -22 -122 C -18 -100 -4 -88 18 -82 Z'), back, -52, 5, 3);
      pen.line(p('M -6 -90 C -7 -104 -5 -118 -1 -126 M 6 -90 C 9 -102 9 -112 7 -120'), deep, 2.6);
      pen.line(D, STEM, 3.8);
      pen.layer({ sway: 1, head: [0, -42] });
    } },
    butter: { kind: 'flower', tall: [39, 46], units: 118, draw(q) {
      const lean = q.vary(-3, 7), top = -78;
      q.stem(0, lean, top, q.vary(-6, 0), 8);
      q.pen.layer({ sway: 1 });
      q.petals(ROUND, lean, top, 5, 40, 42, ['#f7d368', '#f2ca5a', '#dda93c'], q.vary(-94, -86), 1);
      q.heart(lean, top, 8, 4);
      q.pen.layer({ sway: 1, head: [lean, top] });
      q.tuft([[-30, -8, -44, -52, 0], [10, 30, 46, -50, 1], [-38, -20, -58, -28, 0], [22, 38, 58, -26, 0], [-20, -2, -26, -30, 0], [-6, 16, 4, -36, 0], [8, 24, 26, -28, 0]]);
      q.pen.layer({ sway: 0.5 });
    } },
    trio: { kind: 'flower', tall: [36, 42], units: 104, draw(q) {
      const m = q.pick([-1, 1]);
      const spots = [[-36 * m, -48, ['#f69672', '#f08a66', '#dd6f4c']], [34 * m, -36, ['#eba59b', '#e59a90', '#cf7d74']], [2 * m, -80, ['#f6c65e', '#f0bc50', '#d99c34']]];
      for (const [x, y] of spots) q.stem(x * 0.35, x, y, x * 0.1, 6);
      q.leaf(-8, -2, -164, 40, 22, GREENS[0]); q.leaf(9, -2, -16, 40, 22, GREENS[0]);
      q.leaf(-3, -14, -122, 34, 20, GREENS[1]); q.leaf(4, -16, -54, 36, 20, GREENS[1]);
      q.pen.layer({ sway: 0.8 });
      for (const [x, y, c] of spots) {
        q.petals(ROUND, x, y, 4, 24, 28, c, q.vary(20, 70), 1);
        q.pen.fill(q.disc(x, y, 5.5, 5.5), c[0] === '#f6c65e' ? '#d2a25a' : '#f6cf66');
        q.pen.layer({ sway: 0.8, head: [x, y] });
      }
    } },
    grass: { kind: 'grass', tall: [28, 37], units: 92, draw(q) {
      q.tuft([
        [[-14, 22, 20, -90, 2], [-30, 2, -50, -68, 0], [0, 26, 50, -56, 0]],
        [[8, 24, 28, -70, 2], [-40, -12, -56, -50, 1], [-20, 12, -28, -86, 0], [6, 30, 54, -42, 0]],
        [[-18, 4, -24, -76, 2], [-28, 0, -42, -58, 0], [-4, 22, 22, -88, 0], [6, 32, 46, -57, 0], [-36, -2, -56, -36, 0], [8, 38, 56, -33, 0]],
      ][q.look === undefined ? Math.floor(q.r() * 3) : q.look % 3]);
      q.pen.layer({ sway: 0.8 });
    } },
    spray: { kind: 'grass', tall: [38, 48], units: 104, draw(q) {
      q.tuft([[-9, 5, -5, -56, 2], [-14, -1, -20, -84, 0], [-5, 9, 36, -104, 0], [2, 14, 40, -64, 0], [-16, -3, -48, -64, 0], [6, 17, 40, -40, 1]]);
      q.pen.layer({ sway: 1 });
    } },
    fan: { kind: 'grass', tall: [21, 27], units: 56, draw(q) {
      q.tuft([[-26, -8, -28, -49, 2], [12, 28, 32, -42, 1], [-30, -10, -42, -37, 0], [10, 30, 44, -34, 0], [-12, 11, 5, -56, 0], [-38, -16, -60, -27, 0], [20, 40, 60, -26, 0]]);
      q.pen.layer({ sway: 0.7 });
    } },
    sprig: { kind: 'grass', tall: [19, 25], units: 62, draw(q) {
      q.tuft([[0, 17, 29, -40, 1], [-13, 7, -35, -63, 0]]);
      q.pen.layer({ sway: 0.8 });
    } },
    bush: { kind: 'bush', tall: [58, 70], units: 118, draw(q) {
      const pen = q.pen, k = q.hue([0, 1, 2]);
      const [H, top, low] = [[112, '#9aac5e', '#74884a'], [118, '#96a55a', '#74834a'], [98, '#99b05c', '#728d4a']][k];
      const puffs = (pts, fat) => {
        let d = `M ${pts[0].join(' ')}`;
        for (let i = 1; i < pts.length; i++) {
          const [ax, ay] = pts[i - 1], [bx, by] = pts[i], ux = (by - ay) * fat, uy = (ax - bx) * fat;
          d += ` C ${ax + ux} ${ay + uy} ${bx + ux} ${by + uy} ${bx} ${by}`;
        }
        return d.replace(/-?\d*\.?\d+(e-?\d+)?/g, (v) => Number(v).toFixed(2));
      };
      const n = 11 + k % 2, dome = Array.from({ length: n + 1 }, (_, i) => {
        const a = Math.PI * (1 - i / n), s = Math.sin(a), rise = 0.84 + 0.16 * Math.cos(a) ** 8;
        return [98 * Math.cos(a), -10 - (H - 22) * Math.pow(s, 0.82) * rise * q.vary(0.96, 1.02)];
      });
      const foot = [[98, -10], [60, 0], [22, 1], [-20, 1], [-60, 0], [-98, -10]];
      const all = trace(puffs(dome, 0.5) + puffs(foot, 0.16).replace('M', ' L'));
      pen.fill(all, top);
      const m = q.pick([-1, 1]);
      const ridge = [[-98, -10], [-92, -26], [-72, -32], [-52, -28], [-38, -46], [-14, -52], [6, -34], [26, -32], [44, -44], [68, -36], [90, -26], [98, -10]].map(([x, y]) => [x * m, y * q.vary(0.94, 1.06)]);
      if (m < 0) ridge.reverse();
      const shade = trace(puffs(ridge, 0.42) + puffs(foot, 0.16).replace('M', ' L'));
      pen.fill(shade, low);
      const nib = (x, y, c) => { for (const [dx, deg, s] of [[-5, -118, 0.1], [0, -92, 0.13], [5, -64, 0.1]]) pen.fill(q.at(LEAF, x + dx, y, deg, s, 0.12), c); };
      for (const [x, y] of [[-66, -48], [-36, -70], [2, -84], [2, -64], [38, -68], [66, -50]]) nib(x * m + q.vary(-4, 4), y * H / 112 + q.vary(-3, 3), '#66793f');
      for (const [x, y] of [[-70, -12], [-22, -24], [16, -10], [56, -18]]) nib(x * m + q.vary(-4, 4), y, '#55693a');
      pen.line(all, STEM, 4);
      pen.layer({ sway: 0 });
    } },
  };

  function plant(name, seed, px) {
    const [kind, look] = name.split(':');
    const q = sprout(seed, look && Number(look)), spec = PLANTS[kind];
    spec.draw(q);
    const k = px / spec.units;
    let x0 = 0, y0 = 0, x1 = 0, y1 = 0;
    const layers = q.layers.map((layer) => {
      let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
      for (const i of layer.ink) for (const [x, y] of i.pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
      a = a * k - 4; b = b * k - 4; c = c * k + 4; d = d * k + 4;
      x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d);
      return { ink: layer.ink, sway: layer.sway, head: layer.head && [layer.head[0] * k, layer.head[1] * k], x: a, y: b, w: c - a, h: d - b };
    });
    return { name, seed, px, k, layers, w: 2 * Math.max(-x0, x1), h: -y0 };
  }
  function bake(p, dpr) {
    for (const layer of p.layers) {
      const c = (layer.sprite = document.createElement('canvas'));
      c.width = Math.ceil(layer.w * dpr);
      c.height = Math.ceil(layer.h * dpr);
      const g = c.getContext('2d');
      g.setTransform(p.k * dpr, 0, 0, p.k * dpr, -layer.x * dpr, -layer.y * dpr);
      for (const i of layer.ink) {
        if (i.fill) {
          g.beginPath();
          i.pts.forEach(([x, y], n) => (n ? g.lineTo(x, y) : g.moveTo(x, y)));
          g.closePath();
          g.fillStyle = brush(g, i.fill, 0, 22);
          g.fill();
        } else crayon(g, { ...i, width: Math.max(i.width, (i.color === STEM ? 1.45 : 1) / p.k), bone: 'still', lines: [i.pts], sway: [i.sway] }, true);
      }
      layer.ink = null;
    }
    return p;
  }
  function drawPlant(ctx, p, x, y, bend, flip) {
    ctx.save();
    ctx.translate(x, y);
    if (flip) { ctx.scale(-1, 1); bend = -bend; }
    for (const layer of p.layers) {
      const b = bend * layer.sway;
      ctx.save();
      if (layer.head) {
        const [hx, hy] = layer.head;
        ctx.translate(hx - b * hy, hy);
        ctx.rotate(b * 1.3);
        ctx.translate(-hx, -hy);
      } else ctx.transform(1, 0, -b, 1, 0, 0);
      ctx.drawImage(layer.sprite, layer.x, layer.y, layer.w, layer.h);
      ctx.restore();
    }
    ctx.restore();
  }

  return { newPose, render, face, paint, inked, fill, line, hatch, cookie, plant, bake, drawPlant, PLANTS, clamp, lerp, smooth, step, rand };
})();
