// 花开的和弦：从很轻慢慢变大，像光照进来，不像闹钟。全部由浏览器现场合成，没有音频文件。
const Sound = (() => {
  'use strict';
  const VOLUME = 0.5; // 50%
  let ac = null, room = null;

  // 浏览器规定：用户点过页面以后才能出声，所以在点“开始专注”时先把声音叫醒。
  function wake() {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      ac.resume();
      room = room || makeRoom();
    } catch { ac = null; } // 没有声音也能照常使用
  }

  // 一小段回声，让和弦像在开阔的地方响起
  function makeRoom() {
    const n = ac.sampleRate * 2.6, buf = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
    }
    const conv = ac.createConvolver();
    conv.buffer = buf;
    return conv;
  }

  function chord() {
    if (!ac) return;
    ac.resume();
    const t0 = ac.currentTime + 0.03;
    const master = ac.createGain(), wet = ac.createGain();
    master.gain.setValueAtTime(0.001, t0);
    master.gain.linearRampToValueAtTime(VOLUME * 0.55, t0 + 1.1);
    wet.gain.value = 0.5;
    master.connect(ac.destination);
    master.connect(room).connect(wet).connect(ac.destination);

    const note = (freq, at, length, loud, type = 'sine') => {
      const o = ac.createOscillator(), e = ac.createGain(), t = t0 + at;
      o.type = type;
      o.frequency.value = freq;
      e.gain.setValueAtTime(0.0001, t);
      e.gain.exponentialRampToValueAtTime(loud, t + Math.min(0.3, length * 0.2));
      e.gain.exponentialRampToValueAtTime(0.0001, t + length);
      o.connect(e).connect(master);
      o.start(t);
      o.stop(t + length + 0.05);
    };
    // 主和弦，一个音一个音叠上去
    [[262, 0], [330, 0.25], [392, 0.5], [523, 0.9], [659, 1.3]].forEach(([f, at]) => note(f, at, 3.4, 0.24));
    // 光亮起来的那一刻：低音托住，高处有细碎的光
    note(131, 0.4, 3.6, 0.3);
    note(196, 0.45, 3.4, 0.1, 'triangle');
    [1047, 1319, 1568, 2093, 2637].forEach((f, i) => note(f, 0.55 + i * 0.16, 1.6, 0.05));
  }

  return { wake, chord };
})();
