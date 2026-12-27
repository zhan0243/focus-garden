// 画花园。告诉它“长到哪了、花开了几秒”，它就画出那一瞬间。
//   grow   0 是戈壁，1 是长满了、含苞待放
//   bloom  花开了几秒；null 表示还没开
//   wither 0 是正常，1 是全部枯回荒土
// 用显卡来画（WebGL）。没有显卡加速的电脑，自动换成 garden-simple.js 里的简单版。
const Garden = (() => {
  'use strict';
  const BURST = 0.45;    // 先暗下来、屏住呼吸，到这一刻光才炸开
  const PARTY_END = 3;   // 庆祝结束
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };

  // ---------- 后期：光晕、从树缝里射出来的光、花开那一刻的光浪、风沙 ----------
  const { COMMON, VERT, TERRAIN, LIGHT, tone } = SceneLand;
  const BRIGHT = COMMON + `in vec2 uv; out vec4 o; uniform sampler2D uS; void main(){vec2 p=vec2(uv.x/uA,1.-uv.y),e=1.5/vec2(textureSize(uS,0));vec3 c=(texture(uS,p+e).rgb+texture(uS,p-e).rgb+texture(uS,p+vec2(e.x,-e.y)).rgb+texture(uS,p+vec2(-e.x,e.y)).rgb)*.25;
    float l=max(c.r,max(c.g,c.b));o=vec4(c*smoothstep(1.02,1.7,l)*min(1.,1.6/l),1);}`;
  const BLUR = COMMON + `in vec2 uv; out vec4 o; uniform sampler2D uS; uniform vec2 uD; void main(){vec2 p=vec2(uv.x/uA,1.-uv.y);vec3 c=texture(uS,p).rgb*.196;for(int i=1;i<5;i++){float f=float(i),w=i==1?.175:i==2?.121:i==3?.066:.040;c+=(texture(uS,p+uD*f*1.6).rgb+texture(uS,p-uD*f*1.6).rgb)*w;}o=vec4(c,1);}`;
  const RAYS = COMMON + `in vec2 uv; out vec4 o; uniform sampler2D uS; void main(){vec2 f=uTree.xy-vec2(0,uTree.z*.45),s=f+(uSun-f)*uZoom;vec2 p=vec2(uv.x/uA,1.-uv.y),q=vec2(s.x/uA,1.-s.y),d=(q-p)/44.*.92;p+=d*h21(gl_FragCoord.xy);vec3 c=vec3(0);float w=1.;for(int i=0;i<44;i++){c+=texture(uS,p).rgb*w;w*=.968;p+=d;}o=vec4(c/24.,1);}`;
  const FINAL = COMMON + `
in vec2 uv; out vec4 o; uniform sampler2D uS,uGlow,uWide,uRay;
void main(){
  vec2 p=vec2(uv.x/uA,1.-uv.y);vec3 c=texture(uS,p).rgb;
  float t=uBloom,u=t-.45,party=step(0.,t)*step(t,3.2)*(1.-uStill);
  c+=texture(uGlow,p).rgb*.22+texture(uWide,p).rgb*.30;
  c+=texture(uRay,p).rgb*vec3(1.,.84,.62)*mix(mix(.50,.35,uG),.62+party*.9*exp(-max(u,0.)*1.7),uB);
  vec2 heart=uTree.xy-vec2(0,uTree.z*.52);
  if(party>.5){
    float hush=u<0.?ease(t/.45):sat(1.-u/.30);c*=mix(vec3(1),vec3(.30,.25,.40),hush);              // 屏住呼吸
    float r=length(uv-heart);
    if(u<0.){float k=ease(t/.45);c+=vec3(1.,.80,.50)*k*(.9*exp(-r*r*mix(900.,130.,k))+.35*exp(-r*11.));}  // 树心里亮起一点光
    else{
      float a=sat(u/.10)*pow(sat(1.-(u-.10)/.95),2.2);c+=vec3(1.,.75,.58)*a*(1.75*exp(-r*mix(4.6,1.5,sat(u/.5)))+.10);   // 光炸开
      float g=length((uv-uTree.xy)*vec2(1.,uv.y>uTree.y-.18?1.5:1.5))/uReach,f=u/1.12;              // 光贴着地面推出去，推到哪花开到哪
      float ring=exp(-pow((g-f)/.085,2.))+.35*smoothstep(f-.5,f,g)*step(g,f);c+=c*vec3(1.25,.72,.62)*ring*sat(1.-f)*.95+vec3(1.,.62,.46)*ring*sat(1.-f)*.14;}
  }
  if(uW>0.&&uW<1.&&uStill<.5){ // 一阵风沙卷过，草木随风而去
    float f=uW*1.9-uv.x/uA*.9,k=sin(PI*sat(f*.9+.05))*step(-.05,f);vec2 q=uv*vec2(2.2,5.)-vec2(uW*7.,0);float n=fbm(q+.6*fbm(q*1.7,3),6),n2=fbm(uv*vec2(9.,26.)-vec2(uW*30.,0.),4);
    float d=k*smoothstep(.30,.72,n+.28*(uv.y-.45)+.10*n2);c=mix(c,vec3(.80,.60,.44)*(.72+.55*n),sat(d*1.05)*.90);
    float grain=step(.985,h21(floor(vec2(uv.x*170.-uW*420.,uv.y*420.))));c+=grain*k*.07;}
  if(uP<.4&&uW<=0.&&uStill<.5){float n=fbm(uv*vec2(1.7,6.)-vec2(uT*.10,0),5);c=mix(c,vec3(.93,.72,.54),smoothstep(.52,.8,n)*.20*smoothstep(.55,.66,uv.y)*(1.-smoothstep(.72,.98,uv.y))*(1.-uP*2.5));} // 荒地上浮着的薄沙
  c=mix(c,1.-exp(-(c-.72)*2.3)*.28-0.*c,step(.72,c));                                                // 太亮的地方柔和地收住
  vec2 v=(p-.5)*vec2(1.,.9);c*=1.-mix(.42,.22,uB)*dot(v,v);
  c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.06);
  c+=(h21(gl_FragCoord.xy+fract(uT)*91.)-.5)*.012;
  o=vec4(c,1);
}`;
  const SPRITE = [ScenePlants.HEAD + `
layout(location=0) in vec2 aM; layout(location=1) in vec4 a0; layout(location=2) in vec4 a1; layout(location=3) in vec4 a2; layout(location=4) in vec4 a3; out vec2 vU; out vec4 vC; out float vA;
void main(){float y=aM.y*2.-1.;vU=mix(a2.xy,a2.zw,vec2(aM.x,y)*.5+.5);vC=a3;vA=a1.w;gl_Position=place(a0.xy+aM.x*a0.zw+y*a1.xy,a1.z,.0045);}`,
  COMMON + `in vec2 vU; in vec4 vC; in float vA; out vec4 o; uniform sampler2D uS; void main(){vec4 t=texture(uS,vU);if(t.a<.01)discard;o=vec4(t.rgb*vC.rgb*vA,t.a*vA*(1.-vC.a));}`];

  // 这台机器能不能用显卡画？
  function capable() {
    const g = document.createElement('canvas').getContext('webgl2');
    if (!g || !g.getExtension('EXT_color_buffer_float')) return false;
    const info = g.getExtension('WEBGL_debug_renderer_info'), name = info ? g.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
    g.getExtension('WEBGL_lose_context')?.loseContext();
    return new URLSearchParams(location.search).has('hd') || !/swiftshader|llvmpipe|software|basic render/i.test(name);
  }

  function createRich(canvas) {
    const g = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    g.getExtension('EXT_color_buffer_float');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches; // 系统里关了动画的人，看柔和的渐变

    // ---------- 准备 ----------
    const program = (vs, fs) => {
      const p = g.createProgram();
      for (const [type, src] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) {
        const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); g.attachShader(p, s);
      }
      g.linkProgram(p);
      if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getAttachedShaders(p).map(s => g.getShaderInfoLog(s)).join('\n') + g.getProgramInfoLog(p));
      const at = {}, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const u = g.getActiveUniform(p, i); at[u.name] = g.getUniformLocation(p, u.name); }
      return { p, at };
    };
    const P = { terrain: program(VERT, TERRAIN), light: program(VERT, LIGHT), bright: program(VERT, BRIGHT), blur: program(VERT, BLUR), rays: program(VERT, RAYS), final: program(VERT, FINAL), sprite: program(...SPRITE) };
    for (const k of ['LIMB', 'LEAF', 'GRASS', 'STEM', 'PETAL']) P[k] = program(...ScenePlants[k]);

    const buffer = (data, target = g.ARRAY_BUFFER, use = g.STATIC_DRAW) => { const b = g.createBuffer(); g.bindBuffer(target, b); g.bufferData(target, data, use); return b; };
    // 一小块网格，nu 列 nw 行，u 从 -1 到 1，w 从 0 到 1
    const mesh = (nu, nw) => {
      const v = [], ix = [];
      for (let j = 0; j <= nw; j++) for (let i = 0; i <= nu; i++) v.push(i / nu * 2 - 1, j / nw);
      for (let j = 0; j < nw; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
      return { v: new Float32Array(v), size: 2, ix: new Uint16Array(ix) };
    };
    const limbMesh = (() => { // 树枝：两头是圆的
      const rows = [[0, -1, 0.02], [0, -0.7, 0.72]], v = [], ix = [];
      for (let i = 0; i <= 14; i++) rows.push([i / 14, 0, 1]);
      rows.push([1, 0.7, 0.72], [1, 1, 0.02]);
      rows.forEach(([t, cap, w]) => { for (let i = 0; i <= 6; i++) v.push(t, cap, Math.sin((i / 6 - 0.5) * Math.PI) * w); });
      for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < 6; i++) { const a = j * 7 + i, b = a + 7; ix.push(a, a + 1, b, a + 1, b + 1, b); }
      return { v: new Float32Array(v), size: 3, ix: new Uint16Array(ix) };
    })();
    // 一批长得差不多的东西：网格 + 每一个的数据
    const batch = (m, data, floats, use) => {
      const vao = g.createVertexArray(); g.bindVertexArray(vao);
      buffer(m.v); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, m.size, g.FLOAT, false, 0, 0);
      const inst = buffer(new Float32Array(data), g.ARRAY_BUFFER, use);
      for (let i = 0; i < floats / 4; i++) { g.enableVertexAttribArray(i + 1); g.vertexAttribPointer(i + 1, 4, g.FLOAT, false, floats * 4, i * 16); g.vertexAttribDivisor(i + 1, 1); }
      buffer(m.ix, g.ELEMENT_ARRAY_BUFFER); g.bindVertexArray(null);
      return { vao, inst, n: data.length / floats, len: m.ix.length };
    };
    const W0 = ScenePlants.build();
    const B = {
      limbs: batch(limbMesh, W0.tree.limbs, 12), treeLeaves: batch(mesh(2, 6), W0.tree.leaves, 12),
      grass: batch(mesh(1, 5), W0.grass, 8), stems: batch(mesh(1, 9), W0.meadow.stems, 8), leaves: batch(mesh(4, 8), W0.meadow.leaves, 12),
      petals: batch(mesh(4, 6), W0.meadow.petals, 24), front: batch(mesh(8, 12), W0.meadow.front, 24),
      blossoms: batch(mesh(3, 5), W0.blossoms, 24), drift: batch(mesh(6, 8), W0.drift, 24),
      sprites: batch(mesh(1, 1), new Array(16).fill(0), 16, g.DYNAMIC_DRAW),
    };
    // 鸟要落在朝左上和朝右上的两根枝头
    const tips = W0.tree.tips.slice().sort((a, b) => a.x - b.x), perch = [tips[Math.floor(tips.length * 0.12)], tips[Math.floor(tips.length * 0.9)]];
    const animals = SceneAnimals.create();
    const texture = (w, h, inner = g.RGBA8, type = g.UNSIGNED_BYTE, filter = g.LINEAR) => {
      const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, inner, w, h, 0, g.RGBA, type, null);
      for (const [k, v] of [[g.TEXTURE_MIN_FILTER, filter], [g.TEXTURE_MAG_FILTER, filter], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
      return t;
    };
    const fromCanvas = (t, c, mips) => { g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, c); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); };
    const stillTex = texture(1, 1), liveTex = texture(1, 1);
    fromCanvas(stillTex, animals.stillArt);
    const frameTo = (...tex) => { const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); tex.forEach((t, i) => g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0 + i, g.TEXTURE_2D, t, 0)); g.drawBuffers(tex.map((_, i) => g.COLOR_ATTACHMENT0 + i)); return f; };

    // ---------- 画面大小 ----------
    let W = 0, H = 0, w = 0, h = 0, A = 1, R = null, land = null, quality = 1, resized = 0;
    const free = o => { if (o) for (const [k, v] of Object.entries(o)) if (v) g[k[0] === 't' ? 'deleteTexture' : k[0] === 'f' ? 'deleteFramebuffer' : 'deleteRenderbuffer'](v); };
    function targets() {
      const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.7e6 / Math.max(1, W * H))) * quality;
      w = canvas.width = Math.max(2, Math.round(W * d)); h = canvas.height = Math.max(2, Math.round(H * d));
      free(R);
      const n = Math.min(4, g.getParameter(g.MAX_SAMPLES)), rb = fmt => { const r = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, r); g.renderbufferStorageMultisample(g.RENDERBUFFER, n, fmt, w, h); return r; };
      R = { rColor: rb(g.RGBA16F), rDepth: rb(g.DEPTH_COMPONENT24) };
      R.fScene = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, R.fScene);
      g.framebufferRenderbuffer(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.RENDERBUFFER, R.rColor); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, R.rDepth);
      R.tScene = texture(w, h, g.RGBA16F, g.HALF_FLOAT); R.fResolve = frameTo(R.tScene);
      const q = (k, s) => { R['t' + k] = texture(Math.max(1, w / s | 0), Math.max(1, h / s | 0), g.RGBA16F, g.HALF_FLOAT); R['f' + k] = frameTo(R['t' + k]); };
      q('A', 4); q('B', 4); q('C', 12); q('D', 12); q('Ray', 4); q('Ray2', 4);
    }
    // 算一次地形：分成一条一条地算，免得显卡一口气算太久
    function bake() {
      free(land); land = { t0: texture(w, h, g.RGBA16F, g.HALF_FLOAT), t1: texture(w, h, g.RGBA16F, g.HALF_FLOAT) }; land.f = frameTo(land.t0, land.t1);
      g.viewport(0, 0, w, h); g.disable(g.DEPTH_TEST); g.disable(g.BLEND); g.enable(g.SCISSOR_TEST); use(P.terrain, base(0, null, 0, 0));
      for (let y = 0; y < h; y += 48) { g.scissor(0, y, w, 48); g.drawArrays(g.TRIANGLES, 0, 3); g.flush(); }
      g.disable(g.SCISSOR_TEST);
    }
    function resize() { W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return; A = W / H; targets(); if (!land) bake(); else resized = performance.now(); }

    // ---------- 每一帧 ----------
    const tree = () => { const wide = W > 720; return { x: A * (wide ? 0.7 : 0.56), y: 0.81, s: Math.min(0.68, A * (wide ? 0.62 : 0.92), wide ? 1 : 0.46) }; };
    function base(p, t, wither, time) {
      const T = tree(), live = t !== null, G = smooth(p) * (1 - smooth(wither * 1.15 - 0.1)), k = clamp(((t || 0) - BURST) / 1.25);
      const bright = (live ? (still ? smooth((t || 0) / 2) : 1 - (1 - k) ** 2.6) : 0) * (1 - smooth(wither * 1.15 - 0.1));
      let zoom = 1; // 镜头：先凑近，光炸开时拉远，让整片花园一下子铺开
      if (live && !still && t < PARTY_END) zoom = 1 + 0.17 * (t < BURST ? smooth(t / BURST) : 1 - smooth((t - BURST) / 1.75));
      return {
        uA: A, uT: still ? 3 : time, uP: p, uG: G, uB: bright, uW: wither, uBloom: live ? t : -1, uReach: Math.hypot(Math.max(T.x, A - T.x), 0.35), uZoom: zoom,
        uGust: live && !still ? clamp((t - BURST) * 6) * Math.exp(-Math.max(0, t - BURST) * 2.1) : 0, uStill: still ? 1 : 0, uPx: 1 / h,
        uTree: [T.x, T.y, T.s], uSun: [T.x - T.s * 0.05, mix(mix(0.37, 0.67, G), T.y - T.s * (W > 720 ? 0.66 : 0.85), bright)],
      };
    }
    let now = null;
    function use(prog, u, tex = {}) {
      g.useProgram(prog.p); now = prog;
      for (const [k, v] of Object.entries(u)) { const l = prog.at[k]; if (l) Array.isArray(v) ? g['uniform' + v.length + 'fv'](l, v) : g.uniform1f(l, v); }
      Object.entries(tex).forEach(([k, t], i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); g.uniform1i(prog.at[k], i); });
      g.activeTexture(g.TEXTURE0);
    }
    const many = (b, n = b.n, mode) => { if (n < 1) return; if (mode !== undefined) g.uniform1i(now.at.uMode, mode); g.bindVertexArray(b.vao); g.drawElementsInstanced(g.TRIANGLES, b.len, g.UNSIGNED_SHORT, 0, n); };
    const full = (f, ww, hh) => { g.bindFramebuffer(g.FRAMEBUFFER, f); g.viewport(0, 0, ww, hh); g.bindVertexArray(null); g.drawArrays(g.TRIANGLES, 0, 3); };

    // 和着色器里的风是同一个公式，好让落在枝头的鸟跟着枝条一起晃
    function onTree(q, u) {
      const t = u.uT, T = u.uTree, size = T[2] * mix(0.12, 1, 1 - (1 - u.uP) ** 2.4), x = T[0] + q.x * T[2];
      let f = 0.5 + 0.5 * Math.sin(x * 2.3 - t * 0.95 + 1.4 * Math.sin(t * 0.21 + x * 0.8)); f *= 0.55 + 0.45 * Math.sin(t * 0.33 - x * 0.7);
      const sway = (0.03 * (0.2 * f + (0.028 + 0.03 * f) * Math.sin(t * 1.9)) + 0.006 * Math.sin(t * 1.1 + q.x * 3)) * q.y ** 1.5;
      return [T[0] + (q.x + sway) * size, T[1] - (q.y + 0.004 * Math.sin(t * 1.7 + q.x * 7) * q.y) * size - 0.012];
    }

    let last = 0, slow = 16, frames = 0, stars = 0;
    // 电脑吃力时，悄悄降低一点清晰度，保住流畅
    function adapt(ms, busy) {
      if (ms > 250 || busy) return; slow += (ms - slow) * 0.05; frames++;
      if (frames > 70 && slow > 23 && quality > 0.5) { quality *= 0.84; frames = 0; slow = 16; targets(); }
    }

    function draw({ grow, bloom = null, wither = 0 }, ms) {
      if (canvas.clientWidth !== W || canvas.clientHeight !== H) resize();
      if (!W || !H) return;
      if (resized && performance.now() - resized > 180) { resized = 0; bake(); }
      const dt = clamp((ms - last) / 1000, 0, 0.1), live = bloom !== null; if (last) adapt(ms - last, live && bloom < PARTY_END || wither > 0); last = ms;
      const p = clamp(grow), u = base(p, bloom, wither, ms / 1000), T = tree();
      if (p < 0.02 && !live && wither === 0) animals.reset();

      // 1. 天空、山和土地
      g.disable(g.BLEND); g.disable(g.DEPTH_TEST); g.depthMask(true);
      g.bindFramebuffer(g.FRAMEBUFFER, R.fScene); g.clear(g.DEPTH_BUFFER_BIT);
      use(P.light, u, { uG0: land.t0, uG1: land.t1 }); full(R.fScene, w, h);

      // 2. 植物
      g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL);
      const share = clamp(A / 1.7, 0.42, 1.25), kept = W0.meadow.count[Math.min(299, Math.round(270 * share))];
      if (p > 0.001) {
        use(P.LIMB, u); many(B.limbs);
        use(P.GRASS, u); many(B.grass, Math.round(B.grass.n * clamp(share, 0, 1) * mix(0.55, 1, clamp((quality - 0.5) * 2))));
        use(P.STEM, u); many(B.stems, kept[0]);
        use(P.LEAF, u); many(B.leaves, kept[1], 0); many(B.treeLeaves, B.treeLeaves.n, 1);
        use(P.PETAL, u); many(B.petals, kept[2], 0); if (p > 0.6) many(B.blossoms, B.blossoms.n, 1);
        if (live) {
          many(B.front, B.front.n, 0); if (!still) many(B.drift, bloom > PARTY_END + 0.1 ? 60 : B.drift.n, 2);
          // 最近几朵的茎和叶排在数据末尾，换一个起点来画
          use(P.STEM, u); offset(B.stems, 8, W0.meadow.frontStems); use(P.LEAF, u); offset(B.leaves, 12, W0.meadow.frontLeaves, 0);
        }
      }

      // 3. 小动物
      const L = [mix(mix(1.02, 0.80, u.uG), 1.16, u.uB), mix(mix(0.86, 0.62, u.uG), 1.02, u.uB), mix(mix(0.78, 0.74, u.uG), 0.94, u.uB)];
      const list = animals.step(dt, { A, tree: T, p: p * (1 - wither * 0.5), bloom, wither, still, time: ms / 1000, light: L, perch: perch.map(q => onTree(q, u)) });
      g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false);
      const sprites = (data, tex) => { if (!data.length) return; g.bindBuffer(g.ARRAY_BUFFER, B.sprites.inst); g.bufferData(g.ARRAY_BUFFER, new Float32Array(data), g.DYNAMIC_DRAW); use(P.sprite, u, { uS: tex }); many(B.sprites, data.length / 16); };
      if (list.any) fromCanvas(liveTex, animals.liveArt);
      g.activeTexture(g.TEXTURE0); sprites(list.still, stillTex); sprites(list.live, liveTex);
      g.disable(g.BLEND); g.disable(g.DEPTH_TEST);

      // 4. 光晕和光束
      g.bindFramebuffer(g.READ_FRAMEBUFFER, R.fScene); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, R.fResolve); g.blitFramebuffer(0, 0, w, h, 0, 0, w, h, g.COLOR_BUFFER_BIT, g.NEAREST);
      const s4 = [w / 4 | 0, h / 4 | 0], s12 = [w / 12 | 0, h / 12 | 0];
      use(P.bright, u, { uS: R.tScene }); full(R.fA, ...s4);
      use(P.rays, u, { uS: R.tA }); full(R.fRay, ...s4);
      const blur = (src, dst, size, d) => { use(P.blur, { ...u, uD: d }, { uS: src }); full(dst, ...size); };
      blur(R.tRay, R.fRay2, s4, [1 / s4[0], 0]); blur(R.tRay2, R.fRay, s4, [0, 1 / s4[1]]);
      blur(R.tA, R.fB, s4, [1 / s4[0], 0]); blur(R.tB, R.fA, s4, [0, 1 / s4[1]]);
      blur(R.tA, R.fC, s12, [1 / s12[0], 0]); blur(R.tC, R.fD, s12, [0, 1 / s12[1]]); blur(R.tD, R.fC, s12, [2 / s12[0], 0]); blur(R.tC, R.fD, s12, [0, 2 / s12[1]]);
      use(P.final, u, { uS: R.tScene, uGlow: R.tA, uWide: R.tD, uRay: R.tRay }); full(null, w, h);
    }
    // 从第 from 个开始画到最后
    function offset(b, floats, from, mode) {
      if (mode !== undefined) g.uniform1i(now.at.uMode, mode);
      g.bindVertexArray(b.vao); g.bindBuffer(g.ARRAY_BUFFER, b.inst);
      const point = start => { for (let i = 0; i < floats / 4; i++) g.vertexAttribPointer(i + 1, 4, g.FLOAT, false, floats * 4, start * floats * 4 + i * 16); };
      point(from); g.drawElementsInstanced(g.TRIANGLES, b.len, g.UNSIGNED_SHORT, 0, b.n - from); point(0);
    }
    resize();
    return { draw };
  }

  function create(canvas) {
    const simple = () => { const fresh = canvas.cloneNode(); canvas.replaceWith(fresh); return SimpleGarden.create(fresh); };
    let garden;
    try {
      if (!capable()) return SimpleGarden.create(canvas);
      garden = createRich(canvas);
    } catch (e) { console.warn('改用简单版花园：', e); return simple(); }
    canvas.addEventListener('webglcontextlost', () => { garden = simple(); }); // 显卡中途罢工，也换简单版接着画
    return { draw: (...a) => garden.draw(...a) };
  }

  return { create, PARTY_END };
})();
