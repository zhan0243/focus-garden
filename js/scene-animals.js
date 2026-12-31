// 小动物和空中的小东西：兔子、小鸟、蝴蝶、风滚草、微光。
// 兔子和小鸟的毛是一根一根画的；身体各部分分开画好，动的时候再像皮影一样拼起来。
const SceneAnimals = (() => {
  'use strict';
  const TAU = Math.PI * 2;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const random = seed => { let a = seed * 7919 + 13; return () => (a = (a * 16807) % 2147483647) / 2147483647; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const color = (c, k = 1, a = 1) => `rgba(${c.map(v => Math.round(clamp(v * k, 0, 255))).join()},${a})`;

  // 画一块毛茸茸的身体。shape 是轮廓，dir 是毛的方向，tint 决定每处的颜色
  function fur(w, h, shape, { dir, len = 9, n = 1500, tint, seed = 1 }) {
    const c = canvas(w, h), g = c.getContext('2d'), r = random(seed);
    g.fillStyle = color(tint(0.5, 0.6)); g.fill(shape);
    g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = r() * w, y = r() * h; if (!g.isPointInPath(shape, x, y)) continue;
      const a = dir(x / w, y / h) + (r() - 0.5) * 0.7, l = len * (0.6 + r() * 0.8);
      g.strokeStyle = color(tint(x / w, y / h), 0.82 + r() * 0.36, 0.75); g.lineWidth = 0.8 + r() * 1.3;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.6, x + Math.cos(a + 0.25) * l, y + Math.sin(a + 0.25) * l); g.stroke();
    }
    return c;
  }
  const blob = (cx, cy, rx, ry, rot = 0) => { const p = new Path2D(); p.ellipse(cx, cy, rx, ry, rot, 0, TAU); return p; };
  const mixc = (a, b, t) => a.map((v, i) => mix(v, b[i], clamp(t)));

  // ---------- 兔子 ----------
  function rabbitParts([back, side, belly], seed) {
    const tint = (x, y) => mixc(mixc(back, side, y * 1.7), belly, (y - 0.62) * 2.4), left = () => Math.PI * 0.93;
    const ear = new Path2D('M14 96 C-4 58 4 14 17 3 C32 16 38 60 26 96 Z');
    const E = fur(40, 100, ear, { dir: () => -Math.PI / 2, len: 8, n: 500, tint: (x, y) => mixc(back, side, 1 - y), seed });
    const eg = E.getContext('2d'); eg.fillStyle = 'rgba(232,150,146,.75)'; eg.fill(new Path2D('M17 86 C8 58 11 26 18 15 C27 28 30 60 23 86 Z'));
    const head = new Path2D('M8 44 C8 18 32 6 56 10 C80 14 98 32 104 48 C108 60 98 70 84 73 C60 80 8 80 8 44 Z');
    return {
      body: fur(190, 130, new Path2D('M10 78 C8 34 60 10 104 16 C150 20 180 44 180 74 C180 104 150 118 96 118 C44 118 12 110 10 78 Z'), { dir: left, n: 5200, tint, seed: seed + 1 }),
      haunch: fur(120, 112, blob(60, 56, 50, 46, -0.3), { dir: (x, y) => Math.PI * 0.8 + y, n: 2600, tint: (x, y) => mixc(tint(x, y * 0.75), back, 0.25 * (1 - y)), seed: seed + 2 }),
      head: fur(112, 88, head, { dir: left, len: 6, n: 2400, tint: (x, y) => mixc(tint(x, y), belly, (x - 0.72) * 1.6), seed: seed + 3 }),
      ear: E,
      foot: fur(86, 30, new Path2D('M6 18 C8 6 40 4 70 8 C84 10 84 24 72 25 L16 26 C8 26 5 24 6 18 Z'), { dir: () => 0.1, len: 6, n: 500, tint: (x, y) => mixc(side, belly, y + 0.1), seed: seed + 4 }),
      leg: fur(30, 74, new Path2D('M6 6 C14 0 25 4 24 14 L22 56 C26 62 27 70 20 71 L10 71 C6 68 8 40 6 6 Z'), { dir: () => Math.PI / 2, len: 7, n: 500, tint: (x, y) => mixc(side, belly, y * 0.8), seed: seed + 5 }),
      tail: fur(52, 50, blob(26, 25, 18, 17), { dir: (x, y) => Math.atan2(y - 0.5, x - 0.5), len: 9, n: 900, tint: (x, y) => mixc([255, 248, 240], side, y - 0.55), seed: seed + 6 }),
    };
  }
  // 在 320×320 的格子里画一只朝右的兔子，地面在 y=296。air 是腾空程度，push 是蹬腿(正)或收腿(负)
  function drawRabbit(g, k, s) {
    const part = (img, x, y, px, py, a, sx = 1, sy = 1) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(sx, sy); g.drawImage(img, -px, -py); g.restore(); };
    const e = s.air, pitch = s.pitch, sit = s.sit * (1 - e), br = Math.sin(s.t * 5) * 1.2 * (1 - e);
    g.save(); g.translate(150, 296); g.rotate(pitch); g.translate(-150, -296);
    const by = 214 - 4 * e + br * 0.4, hx = 226 - 26 * sit + 12 * e, hy = 176 - 42 * sit + 6 * e + s.nod * 34;
    const hind = -0.2 - 1.5 * s.push * e, fore = 0.1 + s.reach * 1.25 * e;
    part(k.leg, 206 - 12 * sit, 232 - 14 * sit, 15, 8, -fore - 0.14, 0.95, 0.9 - 0.12 * sit);                   // 远侧前腿
    part(k.foot, 118 + 12 * e, 268, 24, 14, Math.max(0, -hind * 0.7) * e, 0.95, 0.95);
    part(k.tail, 58, 210 - 8 * e, 26, 25, 0);
    part(k.body, 143, by, 95, 66, -0.10 - 0.42 * sit + 0.04 * e, 1 + 0.10 * e, 1 - 0.09 * e + br * 0.006);
    part(k.ear, hx - 14, hy - 22, 20, 94, -0.42 - 0.75 * e - s.ear * 0.5, 0.86, 0.9);                              // 远侧耳朵
    part(k.head, hx, hy, 46, 46, -0.02 + s.nod * 0.5 - 0.1 * sit + s.tilt);
    part(k.ear, hx - 24, hy - 20, 20, 94, -0.62 - 0.85 * e + s.ear * 0.35, 0.95, 0.98);
    g.save(); g.translate(hx, hy); g.rotate(-0.02 + s.nod * 0.5 - 0.1 * sit + s.tilt);
    if (s.blink) { g.strokeStyle = '#2a1712'; g.lineWidth = 2.6; g.beginPath(); g.arc(20, -6, 7, 0.2, Math.PI - 0.2); g.stroke(); }
    else {
      g.fillStyle = 'rgba(255,240,225,.7)'; g.beginPath(); g.ellipse(20, -5, 11.5, 10.5, 0, 0, TAU); g.fill();
      g.fillStyle = '#1d0f0e'; g.beginPath(); g.arc(20, -5, 8.4, 0, TAU); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(23, -8, 2.7, 0, TAU); g.arc(17, -2, 1.2, 0, TAU); g.fill();
    }
    g.fillStyle = '#c96a70'; g.beginPath(); g.ellipse(56, 4 + Math.sin(s.t * 19) * 1.1, 5, 3.8, 0.3, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(90,50,45,.7)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(54, 9); g.quadraticCurveTo(50, 16, 43, 14); g.stroke();
    g.strokeStyle = 'rgba(255,250,240,.65)'; g.lineWidth = 0.9; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(46, 7 + i * 2); g.quadraticCurveTo(66, 4 + i * 6, 82, 0 + i * 10); g.stroke(); }
    g.restore();
    part(k.haunch, 104, 238 - 3 * e, 60, 56, -0.1 + 0.5 * s.push * e, 1 + 0.08 * e, 1 - 0.08 * e);
    part(k.foot, 100 - 30 * Math.max(0, s.push) * e, 280 - 8 * e, 22, 14, 0.95 * Math.max(0, s.push) * e - 0.5 * Math.max(0, -s.push) * e);
    part(k.leg, 196 - 12 * sit, 236 - 16 * sit, 15, 8, -fore, 1, 0.92 - 0.12 * sit);
    g.restore();
  }

  // ---------- 小鸟 ----------
  function birdParts([back, breast, belly], seed) {
    const feather = (w, h, path, dark, n) => { // 翅膀：一层一层的羽毛
      const c = canvas(w, h), g = c.getContext('2d'); g.save(); g.clip(path); g.fillStyle = color(dark); g.fillRect(0, 0, w, h);
      for (let row = 3; row >= 0; row--) for (let i = 0; i < n; i++) {
        const x = w * (0.02 + (i + row * 0.5) / n), y = h * (0.12 + row * 0.2); g.fillStyle = color(mixc(back, dark, row / 3.4), 0.9 + (i % 3) * 0.07); g.strokeStyle = 'rgba(30,20,30,.35)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - w * 0.12, y + h * 0.16, x - w * (0.06 + row * 0.05), y + h * 0.36); g.quadraticCurveTo(x + w * 0.05, y + h * 0.2, x + w * 0.05, y); g.fill(); g.stroke();
      }
      g.restore(); return c;
    };
    const dark = mixc(back, [30, 25, 45], 0.55);
    return {
      body: fur(150, 110, new Path2D('M10 58 C24 28 62 14 96 20 C130 26 142 48 138 68 C132 96 96 104 66 96 C38 90 14 78 10 58 Z'), { dir: () => Math.PI * 0.95, len: 8, n: 2800, seed, tint: (x, y) => mixc(back, mixc(belly, breast, (x - 0.42) * 2.6), (y - 0.36) * 4) }),
      head: fur(74, 70, blob(36, 35, 27, 26), { dir: () => Math.PI * 0.95, len: 6, n: 1300, seed: seed + 1, tint: (x, y) => mixc(back, breast, (y - 0.42 + (x - 0.5) * 0.5) * 5) }),
      tail: feather(70, 34, new Path2D('M68 6 L6 14 L2 26 L66 28 Z'), dark, 7),
      fold: feather(96, 50, new Path2D('M94 14 C70 0 36 8 2 40 C34 52 78 48 94 26 Z'), dark, 8),
      wing: feather(96, 120, new Path2D('M20 118 C-4 84 6 30 34 2 C62 22 92 70 78 118 Z'), dark, 6),
    };
  }
  function drawBird(g, k, s) { // 256×256 的格子，朝右，脚在 y=190
    const part = (img, x, y, px, py, a, sx = 1, sy = 1) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(sx, sy); g.drawImage(img, -px, -py); g.restore(); };
    const f = s.fly, flap = Math.sin(s.flap), hop = s.hop;
    g.save(); g.translate(128, 150 - hop * 10); g.rotate(-0.35 * (1 - f) + s.pitch * f + s.lean);
    if (f > 0.5) part(k.wing, 6, -20, 48, 114, 0.35, 0.8, 0.86 * flap);
    else { g.strokeStyle = '#6b4634'; g.lineWidth = 4; g.lineCap = 'round'; for (const x of [-4, 10]) { g.beginPath(); g.moveTo(x, 34); g.lineTo(x + 14, 56 + hop * 10); g.stroke(); } }
    part(k.tail, -52, 6, 66, 14, 0.12 + s.tail * 0.25);
    part(k.body, 0, 0, 75, 58, 0, 1 + 0.12 * f, 1 - 0.1 * f);
    const hx = 54 + 8 * f, hy = -30 + 14 * f;
    g.fillStyle = '#e09a3c'; g.save(); g.translate(hx, hy); g.rotate(s.look + 0.3 * (1 - f));
    g.beginPath(); g.moveTo(20, -7); g.lineTo(43, 1); g.lineTo(20, 7); g.fill(); if (s.sing) { g.beginPath(); g.moveTo(20, 3); g.lineTo(38, 12); g.lineTo(18, 11); g.fill(); }
    g.drawImage(k.head, -36, -35); g.fillStyle = '#1a1014'; g.beginPath(); g.arc(9, -6, 5.2, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(11, -8, 1.8, 0, TAU); g.fill(); g.restore();
    if (f > 0.5) part(k.wing, -2, -14, 48, 114, 0.12, 1, flap); else part(k.fold, 14, -4, 88, 18, 0.1);
    g.restore();
  }

  // ---------- 不变的小图：蝴蝶翅膀、远处的鸟、风滚草、光点 ----------
  const SIZE = 1024;
  function stillArt() {
    const c = canvas(SIZE, SIZE), g = c.getContext('2d');
    for (let i = 0; i < 8; i++) { // 远处的鸟，一轮扇翅分八格
      const f = Math.sin(i / 8 * TAU), X = i * 128 + 64, Y = 64; g.fillStyle = '#3a1830';
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X, Y - 5); g.quadraticCurveTo(X + s * 22, Y - 18 - f * 16, X + s * 56, Y - 6 - f * 40); g.quadraticCurveTo(X + s * 30, Y - 2 - f * 14, X, Y + 8); g.fill(); }
      g.beginPath(); g.ellipse(X, Y + 1, 6, 11, 0, 0, TAU); g.fill();
    }
    [['#f7a35c', '#b8336a', '#ffe9c0'], ['#8fb8f5', '#4b3f9e', '#f4f8ff'], ['#ffd76a', '#e0557a', '#fff6da'], ['#f4c4e0', '#a63d8a', '#ffffff']].forEach(([a, b, d], i) => { // 右半边翅膀，左边缘贴着身体
      g.save(); g.translate(i * 128, 128);
      const up = new Path2D('M2 66 C14 20 60 2 112 8 C126 14 118 48 92 62 C64 76 24 74 2 66 Z'), low = new Path2D('M2 64 C34 66 78 70 88 86 C92 108 66 126 44 120 C24 112 8 88 2 64 Z');
      for (const [p, x, y] of [[low, 30, 84], [up, 40, 44]]) {
        const k = g.createRadialGradient(4, 64, 4, x, y, 88); k.addColorStop(0, b); k.addColorStop(0.35, a); k.addColorStop(0.8, a); k.addColorStop(1, b);
        g.fillStyle = k; g.fill(p); g.save(); g.clip(p); g.strokeStyle = 'rgba(50,16,46,.6)'; g.lineWidth = 1.8;
        for (let j = 0; j < 9; j++) { const q = -1.05 + j * 0.27; g.beginPath(); g.moveTo(2, 65); g.quadraticCurveTo(40 + Math.cos(q) * 20, 65 + Math.sin(q) * 40, 2 + Math.cos(q) * 130, 65 + Math.sin(q) * 130); g.stroke(); }
        g.strokeStyle = 'rgba(50,16,46,.85)'; g.lineWidth = 10; g.stroke(p); g.restore();
      }
      g.fillStyle = d; for (const [x, y, r] of [[104, 18, 3.4], [109, 28, 2.8], [106, 38, 2.4], [80, 94, 3], [74, 106, 2.6], [62, 114, 2.4]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
      g.restore();
    });
    g.fillStyle = '#2c1626'; g.beginPath(); g.ellipse(576, 192, 7, 40, 0, 0, TAU); g.fill(); g.strokeStyle = '#2c1626'; g.lineWidth = 2; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(576, 156); g.quadraticCurveTo(576 + s * 6, 140, 576 + s * 18, 134); g.stroke(); } // 蝴蝶的身体
    const glow = (x, y, r, ...st) => { const k = g.createRadialGradient(x, y, 0, x, y, r); st.forEach(([a, q]) => k.addColorStop(a, q)); g.fillStyle = k; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
    glow(704, 192, 62, [0, 'rgba(255,255,255,1)'], [0.12, 'rgba(255,250,225,.8)'], [0.4, 'rgba(255,235,180,.16)'], [1, 'rgba(255,230,170,0)']);
    glow(832, 192, 62, [0, 'rgba(0,0,0,.75)'], [0.5, 'rgba(0,0,0,.4)'], [1, 'rgba(0,0,0,0)']);
    const r = random(4); g.lineCap = 'round'; // 风滚草：一团缠在一起的干枝
    for (let i = 0; i < 620; i++) { const a = r() * TAU, R = 112 * Math.sqrt(r()), b = r() * TAU, Q = 112 * Math.sqrt(r()); g.strokeStyle = color(mixc([92, 60, 42], [214, 170, 118], r()), 1, 0.9); g.lineWidth = 1.5 + r() * 2.5; g.beginPath(); g.moveTo(128 + Math.cos(a) * R, 400 + Math.sin(a) * R); g.quadraticCurveTo(128 + Math.cos(a + 1.2) * 104, 400 + Math.sin(a + 1.2) * 104, 128 + Math.cos(b) * Q, 400 + Math.sin(b) * Q); g.stroke(); }
    return c;
  }
  const uv = (x, y, w, h) => [x / SIZE, y / SIZE, (x + w) / SIZE, (y + h) / SIZE];

  // ---------- 它们的生活 ----------
  function create() {
    const still = stillArt(), live = canvas(1024, 640), lg = live.getContext('2d');
    const coats = [[[134, 92, 62], [184, 138, 98], [250, 236, 218]], [[226, 206, 188], [246, 232, 218], [255, 252, 246]], [[116, 106, 112], [160, 146, 146], [240, 230, 226]]].map((c, i) => rabbitParts(c, 11 + i * 10));
    const plumes = [[[92, 110, 160], [240, 142, 92], [255, 236, 214]], [[150, 98, 74], [238, 112, 108], [255, 232, 212]]].map((c, i) => birdParts(c, 51 + i * 7));
    const r = random(7);
    const rabbits = [0, 1, 2].map(i => ({ on: false, v: [0.845, 0.80, 0.905][i], from: [-1, 1, -1][i], at: [0.42, 0.56, 0.7][i], home: [0.20, 0.87, 0.50][i], x: 0, dir: 1, hop: -1, wait: 0, mood: 0, t: r() * 9, joy: 0, size: [0.105, 0.098, 0.101][i] }));
    const birds = [0, 1].map(i => ({ on: false, state: 'away', at: [0.5, 0.66][i], k: 0, t: r() * 9, dir: 1, hop: 0, look: 0, next: 1 }));
    const flies = Array.from({ length: 15 }, (_, i) => ({ a: r() * TAU, b: r() * TAU, x: r(), v: 0.70 + r() * 0.24, kind: i % 4, at: i < 7 ? 0.3 + i * 0.07 : 2, sp: 0.7 + r() * 0.5, s: 0.8 + r() * 0.5, show: 0 }));
    const motes = Array.from({ length: 46 }, () => ({ x: r(), y: r(), w: r() * TAU, s: 0.004 + r() * 0.007 }));
    const flock = Array.from({ length: 15 }, () => ({ x: r() - 0.5, y: r() - 0.5, vx: -0.16 - r() * 0.32, vy: -0.13 - r() * 0.17, f: 1.7 + r(), s: 0.010 + r() * 0.012, o: r() * 8 }));

    function stepRabbit(b, dt, S) {
      const here = S.p > b.at && S.wither <= 0;
      b.t += dt;
      if (!b.on) { if (!here || S.p >= 0.999 && S.bloom === null && b.t < 0) return; b.on = true; b.hop = -1; b.wait = 0; b.x = b.from < 0 ? -0.08 : S.A + 0.08; }
      const s = (b.v - 0.575) / 0.425, party = S.bloom !== null && S.bloom > 0.5 && S.bloom < 6;
      if (b.hop < 0) { // 停着：闻一闻、吃口草、立起来看看
        b.wait -= dt;
        if (b.wait <= 0 || S.wither > 0) {
          const flee = S.wither > 0, target = flee ? S.A + 1 : (b.home + 0.10 * Math.sin(b.t * 0.13 + b.at * 20)) * S.A, far = target - b.x;
          if (flee && b.x > S.A + 0.12) { b.on = false; return; }
          b.joy = party && Math.abs(far) < 0.35 ? 1 : 0;
          if (Math.abs(far) < 0.035 && !b.joy) { b.wait = 1.4 + r() * 2.6; b.mood = Math.floor(r() * 3); if (r() < 0.35) b.dir *= -1; }
          else { b.dir = b.joy ? (r() < 0.5 ? -1 : 1) : Math.sign(far); b.hop = 0; b.from2 = b.x; b.len = b.joy ? 0.03 : Math.min(Math.abs(far), (flee ? 0.17 : 0.095) * s); b.time = b.joy ? 0.62 : flee ? 0.34 : 0.46; b.spin = b.joy ? (r() - 0.5) * 0.7 : 0; b.mood = 0; }
        }
      } else {
        b.hop += dt / b.time;
        b.x = b.from2 + b.dir * b.len * smooth(clamp((b.hop - 0.12) / 0.76));
        if (b.hop >= 1) { b.hop = -1; b.wait = S.wither > 0 ? 0 : b.joy ? 0.08 : r() < 0.3 ? 0.5 : 0.09; }
      }
    }
    function stepBird(b, i, dt, S) {
      b.t += dt;
      const tip = S.perch[i], here = S.p > b.at && S.wither <= 0;
      if (b.state === 'away') { if (here && (S.bloom === null || S.bloom > 3.4)) { b.state = 'in'; b.k = 0; b.p0 = [i ? S.A + 0.1 : S.tree.x - 0.75, 0.12 + 0.1 * i]; } else return; }
      if (b.state === 'in' || b.state === 'out') {
        b.k += dt / (b.state === 'in' ? 2.4 : 1.7);
        if (b.k >= 1) { b.state = b.state === 'in' ? 'sit' : 'away'; b.k = 0; b.next = 0.8; if (b.state === 'away') return; }
      }
      if (b.state === 'sit') {
        b.next -= dt; b.hop = Math.max(0, b.hop - dt * 4);
        if (b.next <= 0) { b.next = 0.7 + r() * 1.9; const q = r(); if (q < 0.3) { b.hop = 1; b.dir *= -1; } else b.look = (r() - 0.5) * 0.7; b.sing = q > 0.62 ? 0.5 : 0; }
        b.sing = Math.max(0, (b.sing || 0) - dt);
        if (S.wither > 0 || (S.bloom !== null && S.bloom > 0.42 && S.bloom < 1)) { b.state = 'out'; b.k = 0; }
      }
      const q = smooth(b.k), end = b.state === 'out' ? [i ? S.A + 0.15 : tip[0] - 1.0, -0.15] : tip, a = b.state === 'out' ? tip : b.p0 || tip;
      if (b.state === 'sit') { b.pos = tip; return; }
      const lift = Math.sin(q * Math.PI) * (b.state === 'in' ? 0.09 : -0.05), e = b.state === 'in' ? 1 - (1 - b.k) ** 2 : b.k ** 1.6;
      const old = b.pos || a; b.pos = [mix(a[0], end[0], e), mix(a[1], end[1], e) + lift + Math.sin(b.t * 9) * 0.004];
      if (Math.abs(b.pos[0] - old[0]) > 1e-5) b.dir = Math.sign(b.pos[0] - old[0]);
    }

    // 走一步，返回这一帧要贴的小图。每张 16 个数：中心、两条半轴、深浅位置、透明度、取图范围、颜色、发光
    function step(dt, S) {
      const A = S.A, T = S.tree, t = S.time, out = [], liveOut = [], light = S.light;
      const put = (list, x, y, ax, ay, bx, by, gd, al, u, c = light, glow = 0) => { if (al > 0.004) list.push(x, y, ax, ay, bx, by, gd, al, ...u, ...c, glow); };
      const LU = (x, y, w, h) => [x / 1024, y / 640, (x + w) / 1024, (y + h) / 640];

      lg.clearRect(0, 0, 1024, 640);
      rabbits.forEach((b, i) => {
        if (!S.still) stepRabbit(b, dt, S); if (!b.on) return;
        const h = b.hop < 0 ? 0 : b.hop, air = b.hop < 0 ? 0 : Math.sin(Math.PI * clamp((h - 0.1) / 0.8)), s = (b.v - 0.575) / 0.425 * b.size / 0.72;
        const pose = { t: b.t, air: smooth(air), push: Math.cos(Math.PI * clamp(h * 1.1)), reach: 0.4 + 0.9 * Math.sin(Math.PI * clamp(h * 1.05 - 0.15)), pitch: b.hop < 0 ? 0 : -0.30 * Math.cos(Math.PI * h) * air + (b.spin || 0) * air, sit: b.hop < 0 && b.mood === 2 ? smooth(Math.min(1, b.wait * 3)) : 0, nod: b.hop < 0 && b.mood === 1 ? smooth(Math.min(1, b.wait * 3)) * (0.8 + 0.2 * Math.sin(b.t * 7)) : 0, ear: Math.sin(b.t * 0.9) * 0.3 + (Math.sin(b.t * 2.3) > 0.93 ? Math.sin(b.t * 40) * 0.3 : 0), tilt: Math.sin(b.t * 0.6) * 0.06, blink: Math.sin(b.t * 1.7) > 0.985 };
        lg.save(); lg.translate(i * 336, 0); drawRabbit(lg, coats[i], pose); lg.restore();
        const up = air * (b.joy ? 0.075 : 0.03) * s * 8, d = b.dir;
        put(out, b.x, b.v, s * 0.8 * (1 - air * 0.3), 0, 0, s * 0.13, b.v - 0.004, 0.55 * (1 - air * 0.5), uv(768, 128, 128, 128), [0.12, 0.06, 0.08]);
        put(liveOut, b.x, b.v - up - s * 0.86, d * s, 0, 0, s, b.v + 0.035, 1, LU(i * 336, 0, 320, 320));
      });
      birds.forEach((b, i) => {
        if (!S.still) stepBird(b, i, dt, S); if (b.state === 'away' || !b.pos) return;
        const fly = b.state === 'sit' ? 0 : 1, s = 0.026 * (0.85 + 0.15 * i);
        lg.save(); lg.translate(i * 256, 336); drawBird(lg, plumes[i], { fly, flap: b.t * 34, hop: Math.sin(b.hop * Math.PI), pitch: b.state === 'in' ? 0.15 : -0.35, tail: Math.sin(b.t * 5), look: fly ? 0 : b.look, sing: b.sing > 0 && Math.sin(b.t * 30) > 0, lean: fly ? 0 : Math.sin(b.t * 1.3) * 0.05 }); lg.restore();
        put(liveOut, b.pos[0], b.pos[1] - (fly ? 0 : s * 0.55), b.dir * s, 0, 0, s, T.y + 0.02, 1, LU(i * 256, 336, 256, 256));
      });
      for (const f of flies) { // 蝴蝶：忽高忽低地绕着花飞，翅膀一张一合
        const want = (S.p > f.at && S.wither <= 0 && S.bloom === null) || (S.bloom !== null && S.wither <= 0 && (f.at < 1 || S.bloom > 1.2)) ? 1 : 0;
        f.show += clamp(want - f.show, -dt * 1.6, dt * 0.9); if (f.show <= 0 || S.still) continue;
        const q = t * 0.33 * f.sp, x = (f.x + 0.10 * Math.sin(q + f.a) + 0.05 * Math.sin(q * 2.7 + f.b)) * A, y = f.v - 0.085 - 0.05 * Math.sin(q * 1.9 + f.b) - 0.018 * Math.sin(q * 6.1 + f.a) - (1 - f.show) * 0.08;
        const vx = Math.cos(q + f.a) + 1.35 * Math.cos(q * 2.7 + f.b), tilt = clamp(vx * 0.4, -0.7, 0.7), beat = Math.sin(t * 15 * f.sp + f.a) * 0.62 + 0.55, cf = Math.max(0.08, Math.cos(beat)), sf = Math.sin(beat);
        const w = 0.017 * f.s * (0.5 + (f.v - 0.575) / 0.425) * smooth(f.show), co = Math.cos(tilt), si = Math.sin(tilt), c = light.map(v => Math.min(1.25, v * 1.12));
        for (const d of [-1, 1]) { const ax = d * co * w * 0.5 * cf + si * sf * 0.0, ay = d * si * w * 0.5 * cf - sf * w * 0.42; put(out, x + ax, y + ay, ax, ay, -si * w * 0.55, co * w * 0.55, f.v, 1, uv(f.kind * 128, 128, 128, 128), c); }
        put(out, x, y, co * w * 0.4, si * w * 0.4, -si * w * 0.42, co * w * 0.42, f.v + 0.001, 1, uv(512, 128, 128, 128), c);
      }
      if (S.p < 0.3 && S.bloom === null && !S.still) for (let i = 0; i < 2; i++) { // 荒地上偶尔滚过一团风滚草
        const c = t / (13 + i * 6) + i * 0.45, k = (c % 1) * 1.9 - 0.2, x = k * (A + 0.3) - 0.12, v = 0.70 + 0.17 * ((Math.floor(c) * 0.37 + i * 0.5) % 1), s = (v - 0.575) / 0.425 * 0.05, a = x / s, hop = Math.abs(Math.sin(x * 7)) * s * 0.9;
        const al = 1 - smooth((S.p - 0.12) * 6); if (x > A + 0.15) continue;
        put(out, x, v, s * 1.1, 0, 0, s * 0.22, v - 0.003, 0.5 * al, uv(768, 128, 128, 128), [0.12, 0.06, 0.08]);
        put(out, x, v - s * 0.9 - hop, Math.cos(a) * s, Math.sin(a) * s, -Math.sin(a) * s, Math.cos(a) * s, v, al, uv(0, 272, 256, 256));
      }
      const dusk = smooth((S.p - 0.45) * 2.2) * (1 - S.wither);
      if (dusk > 0 && !S.still) for (const m of motes) { // 草丛里浮起来的微光
        const k = 0.45 + 0.55 * Math.sin(t * 1.3 + m.w * 3); if (k <= 0) continue;
        const x = m.x * A + 0.05 * Math.sin(t * 0.31 + m.w) + 0.02 * Math.sin(t * 0.9 + m.w * 2), y = 0.55 + m.y * 0.42 + 0.03 * Math.cos(t * 0.43 + m.w), s = m.s * 2.4;
        put(out, x, y, s, 0, 0, s, Math.max(0.62, y + 0.05), dusk * k * (S.bloom === null ? 0.9 : 0.55), uv(640, 128, 128, 128), [1, 0.86, 0.55], 1);
      }
      if (S.bloom !== null && S.bloom > 0.5 && S.bloom < 3.6 && !S.still) for (const f of flock) { // 花开时从树里惊起的鸟群
        const k = S.bloom - 0.5, x = T.x + f.x * T.s * 0.7 + f.vx * A * 0.75 * k, y = T.y - T.s * 0.6 + f.y * T.s * 0.35 + f.vy * k * 1.15 + 0.012 * Math.sin(k * 5 + f.o), fr = Math.floor(k * f.f * 8 + f.o) % 8, s = f.s * (1 + 0.25 * k);
        put(out, x, y, s, 0, 0, s, T.y + 0.03, smooth(k * 5) * smooth((3.6 - S.bloom) * 1.6), uv(fr * 128, 0, 128, 128), [1, 1, 1]);
      }
      return { still: out, live: liveOut, any: liveOut.length > 0 };
    }
    const reset = () => { rabbits.forEach(b => { b.on = false; }); birds.forEach(b => { b.state = 'away'; b.pos = null; }); };
    return { stillArt: still, liveArt: live, step, reset };
  }
  return { create };
})();
