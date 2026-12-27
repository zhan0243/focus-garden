// 简单版花园：给没有显卡加速的电脑用。
// 告诉它“长到哪了、花开了几秒”，它就画出那一瞬间，自己不记任何事。
//   grow   0 是戈壁，1 是长满了、含苞待放
//   bloom  花开了几秒；null 表示还没开
//   wither 0 是正常，1 是全部枯回荒土
const SimpleGarden = (() => {
  'use strict';
  const BURST = 0.45;    // 先暗下来、屏住呼吸，到这一刻光才炸开
  const OPEN_END = 2.2;  // 花全部开完
  const PARTY_END = 3;   // 庆祝结束

  const TAU = Math.PI * 2;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = t => t * t * (3 - 2 * t);
  const easeOut = t => 1 - (1 - t) ** 3;
  const pop = t => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2); // 稍微弹过头再回来
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const blend = (a, b, t) => { a = rgb(a); b = rgb(b); return '#' + a.map((v, i) => Math.round(mix(v, b[i], t)).toString(16).padStart(2, '0')).join(''); };
  // 固定的随机数：每次打开，花都长在同样的位置
  const random = seed => { let a = seed * 7919 + 13; return () => (a = (a * 16807) % 2147483647) / 2147483647; };
  const list = (n, f) => Array.from({ length: n }, (_, i) => f(i));

  // 每样东西三种颜色：荒凉的黄昏、长满后的暮色、花开时的霞光
  const COLOR = {
    sky: [
      ['#5b3f4a', '#2c1838', '#7d3270'],
      ['#8a5f5e', '#55284e', '#c64a78'],
      ['#c08a70', '#99455f', '#ff8f78'],
      ['#e2b88f', '#d07a66', '#ffe0a0'],
    ],
    far: ['#a67564', '#54344f', '#b9607f'],
    mid: ['#a87052', '#3d3a47', '#7a7a5e'],
    near: ['#b57a52', '#35493f', '#6f9a52'],
    ground: ['#b9805a', '#3d5641', '#82aa55'],
    deep: ['#80503f', '#1d3029', '#39693f'],
    leaf: ['#7a7a4a', '#3f7048', '#3f8a4a'],
    wood: ['#5a3a34', '#3a2230', '#5a2c3c'],
    rock: ['#8a6252', '#4d4a50', '#8a7d70'],
  };
  const PETALS = ['#e8476a', '#ff8a5c', '#fff3e4', '#c23a78', '#ffc24d'];
  const BLOSSOM = [['#a83a68', '#cf5a84'], ['#d9638a', '#f08aa4'], ['#f08fa6', '#ffb9c4'], ['#ffbcc6', '#ffe6e2']];

  // ---------- 事先画好的小图，之后只要盖章 ----------
  const stamp = (size, paint) => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    g.translate(size / 2, size / 2);
    g.scale(size / 2, size / 2);
    paint(g);
    return c;
  };
  const petal = (g, a, len, wide, fill) => {
    g.save(); g.rotate(a); g.fillStyle = fill; g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(-wide, -len * 0.35, -wide, -len, 0, -len * 0.95);
    g.bezierCurveTo(wide, -len, wide, -len * 0.35, 0, 0);
    g.fill(); g.restore();
  };
  const radial = (g, r, ...stops) => {
    const k = g.createRadialGradient(0, 0, 0, 0, 0, r);
    stops.forEach(([at, c]) => k.addColorStop(at, c));
    return k;
  };
  const dot = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };

  const blossomStamp = ([dark, light]) => stamp(96, g => {
    const f = radial(g, 1, [0, dark], [0.35, light], [1, light]);
    for (let i = 0; i < 5; i++) petal(g, i * TAU / 5, 0.96, 0.52, f);
    for (let i = 0; i < 5; i++) petal(g, i * TAU / 5, 0.6, 0.1, dark + '66');
    dot(g, 0, 0, 0.1, blend(dark, '#a52c56', 0.6));
    for (let i = 0; i < 5; i++) dot(g, Math.cos(i * TAU / 5) * 0.2, Math.sin(i * TAU / 5) * 0.2, 0.04, '#ffd98a');
  });
  const FLOWER = [
    c => g => { // 雏菊
      const f = radial(g, 1, [0.1, blend(c, '#7a1840', 0.3)], [0.5, c], [1, blend(c, '#ffffff', 0.35)]);
      for (let i = 0; i < 12; i++) petal(g, i * TAU / 12 + 0.13, 0.86, 0.2, blend(c, '#6a1840', 0.22));
      for (let i = 0; i < 12; i++) petal(g, i * TAU / 12, 0.95, 0.2, f);
      dot(g, 0, 0, 0.27, c === '#ffc24d' ? '#9a3d2a' : '#f0a32e');
      dot(g, -0.06, -0.07, 0.15, '#ffffff55');
    },
    c => g => { // 虞美人
      const f = radial(g, 1, [0, '#4a1030'], [0.3, blend(c, '#5a1030', 0.25)], [0.65, c], [1, blend(c, '#ffffff', 0.3)]);
      for (let i = 0; i < 4; i++) petal(g, i * TAU / 4 + 0.6, 0.98, 0.92, f);
      for (let i = 0; i < 4; i++) petal(g, i * TAU / 4 + 1.4, 0.74, 0.7, f);
      dot(g, 0, 0, 0.15, '#3a1022');
      for (let i = 0; i < 9; i++) dot(g, Math.cos(i * 0.7) * 0.25, Math.sin(i * 0.7) * 0.25, 0.035, '#ffdf9a');
    },
    c => g => { // 芍药，一层包一层
      for (let r = 5; r > 0; r--) {
        const n = 4 + r, len = 0.19 * r, f = radial(g, len, [0, blend(c, '#5a1030', 0.45)], [0.6, blend(c, '#7a1848', 0.12)], [1, blend(c, '#ffffff', 0.42)]);
        for (let i = 0; i < n; i++) petal(g, i * TAU / n + r * 1.3, len, len * 0.55, f);
      }
      dot(g, 0, 0, 0.1, blend(c, '#5a1030', 0.4));
    },
    c => g => { // 五瓣小花
      const f = radial(g, 1, [0, '#fff3d0'], [0.32, blend(c, '#ffffff', 0.4)], [0.7, c], [1, c]);
      for (let i = 0; i < 5; i++) petal(g, i * TAU / 5, 0.96, 0.56, f);
      dot(g, 0, 0, 0.13, '#ffd257');
    },
  ];

  let art = null;
  const makeArt = () => ({
    blossom: BLOSSOM.map(blossomStamp),
    flower: FLOWER.map(f => PETALS.map(c => stamp(192, f(c)))),
    petal: ['#ffd3d6', '#f695a8', '#e8476a', '#fff3e4', '#ffc7a0'].map(c => stamp(48, g => {
      g.translate(0, 0.9); petal(g, 0, 1.8, 0.9, c); petal(g, 0, 1.4, 0.15, '#c2456f44');
    })),
    soft: ['#f695a8', '#ffd3d6'].map(c => stamp(128, g => { g.scale(1, 0.6); dot(g, 0, 0, 1, radial(g, 1, [0, c], [0.45, c + 'bb'], [1, c + '00'])); })),
    glow: stamp(256, g => dot(g, 0, 0, 1, radial(g, 1, [0, '#fff6d8'], [0.18, '#ffe3a0cc'], [0.5, '#ffab7a44'], [1, '#ff8a6a00']))),
    mote: stamp(32, g => dot(g, 0, 0, 1, radial(g, 1, [0, '#fff8d0'], [0.25, '#ffe58acc'], [1, '#ffd05a00']))),
  });

  // ---------- 花园里的东西各长在哪 ----------
  // 那棵树：树根在 (0,0)，树高为 1
  const tree = (() => {
    const r = random(41), limbs = [], spots = [];
    const branch = (x, y, a, len, w, level, from, clump) => {
      const bend = (r() - 0.5) * 0.5, x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      const cx = x + Math.cos(a + bend) * len * 0.55, cy = y + Math.sin(a + bend) * len * 0.55;
      limbs.push({ x, y, cx, cy, x2, y2, w, level, from, to: from + len });
      if (level === 3) clump = { x: x2, y: y2, k: r() }; // 一根大枝撑起一团花
      if (level >= 3) for (let i = 0; i < (level === 6 ? 7 : 3); i++) {
        const t = r(), q = r() * TAU, d = Math.sqrt(r()) * 0.085;
        spots.push({ x: mix(x, x2, t) + Math.cos(q) * d, y: mix(y, y2, t) + Math.sin(q) * d, born: from + len, s: 0.6 + r() * 0.7, turn: r() * TAU, k: r(), clump });
      }
      if (level === 6) return;
      const n = level === 0 ? 3 : r() < 0.25 ? 3 : 2, spread = level === 0 ? 0.62 : 0.5;
      for (let i = 0; i < n; i++) {
        let b = a + (i - (n - 1) / 2) * spread * 2 / (n - 1) * (0.75 + r() * 0.5);
        b = mix(b, Math.PI / 2, b < 0.1 || b > 3.04 ? 0.35 : 0.04); // 枝条别往地里长
        branch(x2, y2, b, len * (0.7 + r() * 0.16), w * 0.64, level + 1, from + len, clump);
      }
    };
    branch(0, 0, Math.PI / 2 + 0.08, 0.27, 0.062, 0, 0);
    const top = Math.max(...spots.map(s => s.y)), long = Math.max(...limbs.map(l => l.to));
    for (const l of limbs) { for (const k of ['x', 'y', 'cx', 'cy', 'x2', 'y2']) l[k] /= top; l.from /= long; l.to /= long; }
    for (const s of spots) {
      s.x /= top; s.y /= top; s.born /= long;
      const c = s.clump, up = (s.y - c.y / top) * 9 + (s.x - c.x / top) * 3; // 每团花上面亮、下面暗，才有一团团的体积
      s.shade = clamp(Math.round(0.2 + up + (s.y - 0.6) * 1.6 + s.k * 1.5), 0, 3);
    }
    spots.sort((a, b) => a.clump.k - b.clump.k || a.shade - b.shade);
    return { limbs, spots };
  })();
  const meadow = (() => {
    const r = random(9);
    return list(230, i => ({ x: ((i * 0.618034) % 1) * 1.06 - 0.03, d: r() ** 0.75, born: 0.06 + r() * 0.64, h: 0.7 + r() * 0.7, kind: Math.floor(r() * 4), color: Math.floor(r() * 5), w: r() * TAU, order: i }));
  })();
  const front = [[-0.01, 1, 0, 0], [0.075, 0.62, 2, 1], [0.155, 0.36, 3, 4], [0.24, 0.16, 0, 2], [0.8, 0.2, 3, 2], [0.875, 0.5, 1, 0], [0.95, 0.72, 2, 3], [1.02, 1.05, 0, 1]];
  const grass = (() => { const r = random(77); return list(620, () => ({ x: r(), d: r(), born: r() * 0.8, lean: r() - 0.5, h: 0.6 + r() * 0.8 })); })();
  const fields = (() => { const r = random(23); return list(720, () => ({ x: r(), k: r(), hill: r() < 0.4 ? 0 : 1, color: Math.floor(r() * 5) })); })();
  const cracks = (() => {
    const r = random(31);
    return list(34, () => {
      const d = r(), pts = [[0, 0]]; let a = r() * TAU;
      for (let i = 0; i < 5; i++) { a += (r() - 0.5) * 1.8; const p = pts[i]; pts.push([p[0] + Math.cos(a) * 26, p[1] + Math.sin(a) * 9]); }
      return { x: r(), d, pts };
    });
  })();
  const rocks = [[0.08, 0.35, 16], [0.29, 0.8, 27], [0.45, 0.2, 11], [0.9, 0.5, 24], [0.55, 0.62, 14]];
  const drops = (() => {
    const r = random(5);
    return list(260, i => ({ burst: i % 2, a: r() * TAU, v: 0.35 + r() * 0.9, x: r(), y: r(), s: 5 + r() * 9, spin: 1.5 + r() * 4, c: Math.floor(r() * 5), late: r() * 0.5 }));
  })();
  const birds = (() => { const r = random(12); return list(13, () => ({ x: r() - 0.5, y: r() - 0.5, vx: -0.12 - r() * 0.3, vy: -0.14 - r() * 0.16, f: 9 + r() * 5, s: 5 + r() * 6 })); })();
  const motes = (() => { const r = random(66); return list(30, () => ({ x: r(), y: r(), w: r() * TAU, s: 5 + r() * 7 })); })();

  // ---------- 画 ----------
  function create(canvas) {
    art = art || makeArt();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches; // 系统里关了动画的人，看柔和的渐变
    const screen = canvas.getContext('2d');
    const base = document.createElement('canvas'), baseCtx = base.getContext('2d'); // 远景单独存一张，不用每次重画
    let W = 0, H = 0, D = 1, baseKey = '';

    function resize() {
      W = canvas.clientWidth; H = canvas.clientHeight;
      D = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.7e6 / Math.max(1, W * H))); // 超大屏幕时省一点力气
      for (const c of [canvas, base]) { c.width = Math.round(W * D); c.height = Math.round(H * D); }
      baseKey = '';
    }
    new ResizeObserver(resize).observe(canvas);
    resize();

    const treeAt = () => ({ x: W * (W > 720 ? 0.7 : 0.56), y: H * 0.81, s: Math.min(H * 0.68, W * (W > 720 ? 0.62 : 0.92), H * (W > 720 ? 1 : 0.46)) });
    const hillY = (i, x) => {
      const u = x / Math.max(W, 700);
      return i === 0 ? H * 0.575 + Math.sin(u * 5 + 1) * H * 0.026 + Math.sin(u * 12 + 2) * H * 0.009
        : i === 1 ? H * 0.635 + Math.sin(u * 6 + 3.4) * H * 0.018 + Math.sin(u * 15) * H * 0.005
          : H * 0.68 + Math.sin(u * 5) * H * 0.008;
    };

    function drawBase(g, S) {
      const { G, B, T, bloom } = S, tone = c => blend(blend(c[0], c[1], G), c[2], B);
      const sky = g.createLinearGradient(0, 0, 0, H * 0.68);
      COLOR.sky.forEach((c, i) => sky.addColorStop([0, 0.42, 0.78, 1][i], tone(c)));
      g.fillStyle = sky; g.fillRect(0, 0, W, H);

      // 太阳：专注时慢慢落下去，花开时重新升起来，停在树的背后
      const sx = T.x - T.s * 0.06, sy = mix(mix(H * 0.4, H * 0.72, G), T.y - T.s * 0.55, B), sr = Math.min(W, H) * mix(0.055, 0.1, B);
      const halo = sr * mix(5, 11, B);
      g.globalAlpha = mix(0.5, 1, B);
      g.drawImage(art.glow, sx - halo, sy - halo, halo * 2, halo * 2);
      g.globalAlpha = 1;
      if (B > 0) {
        g.save(); g.translate(sx, sy); g.rotate(still ? 0 : bloom * 0.035);
        const L = Math.hypot(W, H), ray = radial(g, L * 0.75, [0, '#fff0c0'], [1, '#ffd9a000']);
        g.fillStyle = ray; g.globalAlpha = 0.2 * B;
        for (let i = 0; i < 16; i++) {
          const a = i * TAU / 16, w = 0.05 + (i * 7 % 5) * 0.018;
          g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - w) * L, Math.sin(a - w) * L); g.lineTo(Math.cos(a + w) * L, Math.sin(a + w) * L); g.fill();
        }
        g.restore();
      }
      dot(g, sx, sy, sr, blend('#ffe2b0', '#fff8dc', B));

      const hill = (i, fill) => { g.fillStyle = fill; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, hillY(i, x)); g.lineTo(W, H); g.fill(); };
      g.fillStyle = tone(COLOR.far);
      for (const [x, w, h] of [[0.05, 0.15, 0.1], [0.23, 0.07, 0.055], [0.86, 0.17, 0.085]]) { // 戈壁上的平顶山
        const y = H * 0.65, t = H * (0.575 - h);
        g.beginPath(); g.moveTo(x * W, y); g.quadraticCurveTo((x + 0.02) * W, mix(y, t, 0.5), (x + 0.03) * W, t); g.lineTo((x + w - 0.03) * W, t + H * 0.008); g.quadraticCurveTo((x + w - 0.02) * W, mix(y, t, 0.4), (x + w + 0.01) * W, y); g.fill();
      }
      hill(0, tone(COLOR.far)); hill(1, tone(COLOR.mid));
      const speck = clamp(W / 420, 1.4, 3);
      for (const f of fields) { // 远处山坡上的花海
        const o = S.open(Math.hypot(f.x * W - T.x, H * 0.2) / S.reach);
        if (o <= 0) continue;
        const x = f.x * W, y = hillY(f.hill, x) + f.k * H * (f.hill ? 0.05 : 0.055);
        g.globalAlpha = 0.85; dot(g, x, y, speck * (f.hill ? 1 : 0.7) * o, PETALS[f.color]);
      }
      g.globalAlpha = 1;
      hill(2, tone(COLOR.near));
      const land = g.createLinearGradient(0, H * 0.67, 0, H);
      land.addColorStop(0, tone(COLOR.ground) + '00'); land.addColorStop(0.2, tone(COLOR.ground)); land.addColorStop(1, tone(COLOR.deep));
      g.fillStyle = land; g.fillRect(0, H * 0.67, W, H * 0.33);

      const depth = d => mix(H * 0.715, H * 0.98, d);
      const bare = clamp(1 - G * 1.7) * (1 - B);
      if (bare > 0) { // 干裂的土
        g.strokeStyle = '#4a2720'; g.lineJoin = 'round';
        for (const c of cracks) {
          const z = mix(0.5, 1.7, c.d);
          g.globalAlpha = bare * 0.55; g.lineWidth = 1.5 * z; g.beginPath();
          c.pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](c.x * W + x * z, depth(c.d) + y * z)); g.stroke();
        }
        g.globalAlpha = 1;
      }
      for (const [x, d, r0] of rocks) {
        const X = x * W, Y = depth(d), r = r0 * clamp(H / 800, 0.7, 1.4);
        g.fillStyle = '#1d0c1c33'; g.beginPath(); g.ellipse(X - r * 0.5, Y + 2, r * 1.6, r * 0.28, 0, 0, TAU); g.fill();
        g.fillStyle = tone(COLOR.rock); g.beginPath(); g.moveTo(X - r, Y); g.quadraticCurveTo(X - r * 0.95, Y - r * 0.95, X - r * 0.1, Y - r); g.quadraticCurveTo(X + r * 0.9, Y - r * 0.8, X + r * 1.15, Y); g.fill();
        g.fillStyle = '#ffdcb03a'; g.beginPath(); g.moveTo(X - r * 0.1, Y - r); g.quadraticCurveTo(X + r * 0.9, Y - r * 0.8, X + r * 1.15, Y); g.lineTo(X + r * 0.35, Y - r * 0.5); g.fill();
      }
      g.lineCap = 'round';
      for (let shade = 0; shade < 3; shade++) { // 草
        g.strokeStyle = blend(tone(COLOR.leaf), shade === 2 ? '#ffd9a0' : '#1d3029', shade === 1 ? 0 : 0.22); g.lineWidth = 1.4 + shade * 0.3; g.beginPath();
        for (let i = shade; i < grass.length; i += 3) {
          const q = grass[i], e = clamp((S.p - q.born) * 5); if (!e) continue;
          const x = q.x * W, y = mix(H * 0.695, H, q.d), h = mix(6, 26, q.d) * q.h * e;
          g.moveTo(x, y); g.quadraticCurveTo(x + q.lean * h * 0.2, y - h * 0.6, x + q.lean * h, y - h);
        }
        g.stroke();
      }
    }

    function drawTree(g, S, time) {
      const { p, T } = S; if (p <= 0) return;
      const size = T.s * mix(0.14, 1, easeOut(p)), grown = p * 1.25;
      const sway = still ? 0 : Math.sin(time / 1700) * 0.006;
      g.save(); g.translate(T.x, T.y); g.globalAlpha = 0.28; g.fillStyle = '#1d0c1c';
      g.beginPath(); g.ellipse(-size * 0.05, 3, size * 0.42 * p, size * 0.035, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
      g.transform(size, 0, sway * size, -size, 0, 0);
      g.strokeStyle = S.wood; g.lineCap = 'round';
      for (const l of tree.limbs) {
        const k = clamp((grown - l.from) / (l.to - l.from)); if (k <= 0) continue;
        const thick = clamp((grown - l.from) * 1.6, 0.25, 1);
        g.lineWidth = l.w * thick; g.beginPath(); g.moveTo(l.x, l.y);
        g.quadraticCurveTo(mix(l.x, l.cx, k), mix(l.y, l.cy, k), mix(l.x, l.x2, k), mix(l.y, l.y2, k)); g.stroke();
      }
      g.fillStyle = S.leaf;
      for (const l of tree.limbs) { // 新枝上的嫩叶，等更细的枝长出来就换掉
        const k = clamp((grown - l.from) / (l.to - l.from)), e = clamp((k - 0.25) * 2) * clamp((l.to + 0.34 - grown) * 6);
        if (l.level > 5 || e <= 0) continue;
        const r = Math.min(0.2, 34 * clamp(H / 800, 0.7, 1.3) / size) * (l.level ? 0.62 : 1) * e;
        for (const [at, side] of [[1, -1], [1, 1], [0.6, -1], [0.7, 1]]) {
          const x = mix(l.x, l.x2, k * at), y = mix(l.y, l.y2, k * at);
          g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + side * r * 0.2, y + r * 0.75, x + side * r, y + r * 0.6); g.quadraticCurveTo(x + side * r * 0.75, y - r * 0.05, x, y); g.fill();
        }
      }
      // 枝头：先长叶子和花苞，花开时换成花
      g.fillStyle = S.leaf;
      g.beginPath();
      for (const s of tree.spots) {
        const e = clamp((grown - s.born) * 5) * (1 - 0.6 * S.B); if (e <= 0) continue;
        const r = 0.021 * s.s * e, a = s.turn, c = Math.cos(a) * r, n = Math.sin(a) * r;
        g.moveTo(s.x - c, s.y - n); g.quadraticCurveTo(s.x - n * 0.9, s.y + c * 0.9, s.x + c, s.y + n); g.quadraticCurveTo(s.x + n * 0.9, s.y - c * 0.9, s.x - c, s.y - n);
      }
      g.fill();
      for (const s of tree.spots) {
        const bud = clamp((grown - s.born - 0.06) * 5), o = S.open(Math.hypot(s.x + 0.05, s.y - 0.6) * 0.75);
        if (o > 0) {
          const r = 0.034 * s.s * o * (1 - S.w);
          g.save(); g.translate(s.x, s.y); g.rotate(s.turn + (1 - Math.min(1, o)) * 1.5); g.drawImage(art.blossom[s.shade], -r, -r, r * 2, r * 2); g.restore();
        } else if (bud > 0 && s.k > 0.35) dot(g, s.x, s.y, 0.0075 * s.s * bud, s.shade > 1 ? '#e2708f' : '#b8456f');
      }
      g.restore();
    }

    // 一株花。z 是远近大小，o 是开了多少
    function plant(g, S, x, y, z, height, q, e, o, time) {
      if (e <= 0) return;
      const h = height * z * easeOut(e), sway = still ? 0 : (Math.sin(time / 1100 + q.w) * 3 + S.gust * Math.sin(time / 130 + q.w) * 5) * z, tx = x + sway, ty = y - h;
      g.strokeStyle = g.fillStyle = S.leaf; g.lineWidth = 2.6 * z; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, y - h * 0.6, tx, ty); g.stroke();
      g.beginPath();
      for (let i = 0; i < 2; i++) {
        const f = 0.08 + i * 0.3, l = (34 - i * 11) * Math.min(z, 1.5) * e, X = mix(x, tx, f * f), Y = y - h * f;
        for (const s of [-1, 1]) { g.moveTo(X, Y); g.quadraticCurveTo(X + s * l * 0.35, Y - l * 0.75, X + s * l, Y - l * 0.62); g.quadraticCurveTo(X + s * l * 0.55, Y - l * 0.1, X, Y); }
      }
      g.fill();
      const b = clamp(e * 1.6 - 0.6) * z;
      if (o < 0.6 && b > 0) { // 花苞
        g.fillStyle = PETALS[q.color]; g.beginPath(); g.ellipse(tx, ty - 5 * b, 4.6 * b, 8.5 * b, 0, 0, TAU); g.fill();
        g.fillStyle = S.leaf; g.beginPath(); g.ellipse(tx, ty, 5 * b, 5.5 * b, 0, 0, Math.PI); g.fill();
      }
      if (o > 0) {
        const r = 23 * z * o * (1 - S.w);
        g.save(); g.translate(tx, ty); g.rotate(sway * 0.02 + q.w + (1 - Math.min(1, o)) * 1.2); g.drawImage(art.flower[q.kind][q.color], -r, -r, r * 2, r * 2); g.restore();
      }
    }

    function draw({ grow, bloom = null, wither = 0 }, time) {
      if (!W || !H) return;
      const p = clamp(grow) * (1 - wither), t = bloom, T = treeAt(), live = t !== null;
      const S = {
        p, T, w: wither, bloom: live ? t : 0,
        G: smooth(p),
        B: (live ? (still ? smooth(clamp(t / 2)) : easeOut(clamp((t - BURST) / 1.1))) : 0) * (1 - wither),
        reach: Math.hypot(Math.max(T.x, W - T.x), H * 0.5),
        gust: live && !still ? clamp((t - BURST) * 5) * clamp((2 - t) / 1.2) : 0,
        // 离树多远（0 到 1），决定光什么时候照到你、你什么时候开
        open: far => !live ? 0 : still ? smooth(clamp(t / OPEN_END)) : pop((t - BURST - clamp(far) * (OPEN_END - BURST - 0.6)) / 0.6),
      };
      S.leaf = blend(blend(...COLOR.leaf.slice(0, 2), S.G), COLOR.leaf[2], S.B);
      S.wood = blend(blend(...COLOR.wood.slice(0, 2), S.G), COLOR.wood[2], S.B);

      const g = screen, party = live && t < PARTY_END && !still;
      const key = live && t < PARTY_END + 0.1 || wither ? '' : `${Math.round(p * 1500)},${S.B.toFixed(2)}`;
      if (!key || key !== baseKey) {
        baseCtx.setTransform(D, 0, 0, D, 0, 0); drawBase(baseCtx, S); baseKey = key;
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      // 镜头：先凑近，光炸开时猛地拉远，让整片花园一下子铺开
      let zoom = 1;
      if (party) zoom = t < BURST ? 1 + 0.16 * smooth(t / BURST) : 1 + 0.16 * (1 - easeOut(clamp((t - BURST) / 1.5)));
      const fx = T.x * D, fy = (T.y - T.s * 0.45) * D;
      g.setTransform(zoom, 0, 0, zoom, fx - fx * zoom, fy - fy * zoom);
      g.drawImage(base, 0, 0);
      g.transform(D, 0, 0, D, 0, 0);

      const many = clamp(W / 6, 95, 230), scale = clamp(H / 800, 0.7, 1.35);
      let treeDone = false;
      const near = meadow.filter(q => q.order < many).sort((a, b) => a.d - b.d);
      for (const q of near) {
        const x = q.x * W, y = mix(H * 0.71, H * 1.03, q.d);
        if (!treeDone && y > T.y) { drawTree(g, S, time); treeDone = true; }
        plant(g, S, x, y, mix(0.42, 1.35, q.d) * scale, 52 * q.h, q, clamp((p - q.born) / 0.28), S.open(Math.hypot(x - T.x, y - T.y) / S.reach), time);
      }
      if (!treeDone) drawTree(g, S, time);
      if (live) front.forEach(([x, up, kind, color], i) => { // 最近的几朵，从画面下沿涌上来
        const e = still ? smooth(clamp(t / 2)) : pop((t - 0.9 - (i % 4) * 0.12) / 0.8);
        plant(g, S, x * W, H * 1.06, (W > 720 ? 3 : 1.9) * scale, 18 + up * 38, { kind, color, w: i }, e * (1 - wither), e, time);
      });

      // 暮色里的微光
      const dusk = clamp((p - 0.55) * 2.5) * (live ? 0.6 : 1);
      if (dusk > 0 && !still) for (const m of motes) {
        g.globalAlpha = dusk * (0.35 + 0.35 * Math.sin(time / 700 + m.w)); 
        g.drawImage(art.mote, m.x * W + Math.sin(time / 2600 + m.w) * 30, H * (0.5 + m.y * 0.42) + Math.cos(time / 2100 + m.w) * 16, m.s, m.s);
      }
      g.globalAlpha = 1;
      if (party) celebrate(g, S, t, T);
      else if (live && !still && !wither) for (let i = 0; i < 9; i++) { // 庆祝过后，只剩零星几片
        const q = drops[i], k = ((time / 9000 + q.y) % 1), x = T.x + (q.x - 0.55) * T.s * 1.3 - k * 60;
        g.save(); g.globalAlpha = Math.min(1, k * 8, (1 - k) * 8, (t - PARTY_END) * 0.8); g.translate(x + Math.sin(k * 12 + q.a) * 22, mix(T.y - T.s * 0.8, H * 0.97, k)); g.rotate(q.a + k * 5); g.scale(q.s, q.s * Math.cos(k * 14 + q.a)); g.drawImage(art.petal[q.c], -1, -1, 2, 2); g.restore();
      }
    }

    function celebrate(g, S, t, T) {
      const hx = T.x, hy = T.y - T.s * 0.55, L = Math.hypot(W, H), u = t - BURST, out = clamp((PARTY_END - t) / 0.45);
      if (u < 0) { // 屏住呼吸：四周暗下来，树心里亮起一点光
        const k = smooth(t / BURST), r = T.s * mix(0.03, 0.3, k);
        g.fillStyle = `rgba(24,8,30,${0.62 * k})`; g.fillRect(-W, -H, W * 3, H * 3);
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = k; g.drawImage(art.glow, hx - r, hy - r, r * 2, r * 2);
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
        return;
      }
      const shade = clamp(1 - u / 0.3);
      if (shade) { g.fillStyle = `rgba(24,8,30,${0.62 * shade})`; g.fillRect(-W, -H, W * 3, H * 3); }
      g.globalCompositeOperation = 'lighter';
      const flash = clamp(u / 0.12) * clamp(1 - (u - 0.12) / 0.85) ** 1.8; // 光炸开
      if (flash > 0) { const r = L * mix(0.35, 1.15, easeOut(clamp(u / 0.7))); g.globalAlpha = 0.85 * flash; g.drawImage(art.glow, hx - r, hy - r, r * 2, r * 2); }
      const go = clamp(u / 1.15); // 一圈光贴着地面推出去，推到哪，花开到哪
      if (go < 1) {
        const r = L * go, w = L * 0.13, ring = g.createRadialGradient(hx, T.y, Math.max(0, r - w), hx, T.y, r + w * 0.35);
        ring.addColorStop(0, '#ff8a7a00'); ring.addColorStop(0.75, '#ffc4a0'); ring.addColorStop(1, '#ffc4a000');
        g.globalAlpha = 0.42 * (1 - go); g.fillStyle = ring; g.fillRect(-W, -H, W * 3, H * 3);
      }
      g.globalCompositeOperation = 'source-over';

      g.strokeStyle = '#4a1838'; g.lineCap = 'round'; g.lineJoin = 'round'; // 受惊又欢喜的鸟，从树里飞起来
      for (const b of birds) {
        const k = u - 0.12; if (k < 0) break;
        const x = hx + b.x * T.s * 0.6 + b.vx * W * k, y = hy + b.y * T.s * 0.3 + b.vy * H * k * 1.3, f = Math.sin(k * b.f) * b.s * 0.9;
        g.globalAlpha = clamp(k * 6) * out; g.lineWidth = b.s * 0.24; g.beginPath(); g.moveTo(x - b.s * 1.5, y - f); g.quadraticCurveTo(x - b.s * 0.5, y - f * 0.4 - b.s * 0.3, x, y); g.quadraticCurveTo(x + b.s * 0.5, y - f * 0.4 - b.s * 0.3, x + b.s * 1.5, y - f); g.stroke();
      }
      for (const q of drops) { // 花雨：一半从树上炸开再落下，一半从天上飘下来
        let x, y;
        if (q.burst) {
          const k = Math.max(0, u - q.late * 0.25), far = (1 - Math.exp(-2.4 * k)) * q.v * T.s * 1.15;
          x = hx + Math.cos(q.a) * (T.s * 0.2 + far * 1.35); y = hy + Math.sin(q.a) * (T.s * 0.12 + far) - far * 0.25 + 62 * k * k;
        } else {
          const k = Math.max(0, u - q.late); x = q.x * W * 1.15 - k * 50 + Math.sin(k * 3 + q.a) * 26; y = -30 + (q.y * 0.6 + k * (0.28 + q.v * 0.32)) * H - H * 0.35;
        }
        g.save(); g.globalAlpha = clamp(u * 6) * out; g.translate(x, y); g.rotate(q.a + u * q.spin * 0.6); g.scale(q.s, q.s * Math.cos(u * q.spin + q.a)); g.drawImage(art.petal[q.c], -1, -1, 2, 2); g.restore();
      }
      for (let i = 0; i < 9; i++) { // 几乎贴到镜头上的花瓣，虚的，带出纵深
        const q = drops[i * 7], s = Math.min(W, H) * (0.05 + q.x * 0.06), k = u * (0.55 + q.y * 0.4);
        g.save(); g.globalAlpha = 0.5 * clamp(u * 3) * out; g.translate(((q.a / TAU) * 1.2 - 0.1 - k * 0.12) * W, (k * 0.9 - 0.25 + q.late) * H); g.rotate(q.a + u * 0.9); g.drawImage(art.soft[i % 2], -s, -s, s * 2, s * 2); g.restore();
      }
      g.globalAlpha = 1;
    }

    return { draw };
  }

  return { create, PARTY_END };
})();
