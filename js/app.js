// 把规则、台词、声音和画面接在一起，并负责存档和计时。
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const demo = new URLSearchParams(location.search).has('demo');
  const KEY = demo ? 'focus-garden-demo' : 'focus-garden';
  const focusMs = demo ? 20 * 1000 : Rules.RULES.focusMs; // 试玩版把 25 分钟压缩成 20 秒
  const NAME = demo ? '专注花园（试玩）' : '专注花园';

  // ---------- 存档 ----------
  let canStore = true;
  const store = {
    read() { try { return localStorage.getItem(KEY); } catch { canStore = false; return null; } },
    write(save) { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { canStore = false; } },
    forget() { try { localStorage.removeItem(KEY); } catch { canStore = false; } },
  };

  let save = null;       // null 表示她还不认识你
  let screen = 'meet';   // 现在是哪一幕：meet idle focus ask waiting party done leaving
  let lastTick = 0;      // 上次计时的时刻
  let lastSaved = 0;
  let bloomAt = 0;       // 花是什么时候开始开的
  let chordAt = -1e9;    // 和弦上次响起的时刻
  let wither = null;     // 正在枯回荒土：{ from: 开始时刻, grow, bloom, then: 枯完做什么 }
  let shown = 0;         // 画面上长到了哪。它平滑地追着真正的进度，所以不会一格一格地跳
  const WITHER_MS = 2600;

  const garden = Garden.create($('garden'));
  const keep = next => { save = next; store.write(save); };
  const pick = (lines, turn) => lines[turn % lines.length];

  // ---------- 屏幕上的字和按钮 ----------
  let readyAt = 0;
  function show(name, say, buttons = []) {
    screen = name;
    if ($('say').textContent !== say) { $('say').className = ''; void $('say').offsetWidth; $('say').className = 'fresh'; }
    $('say').textContent = say;
    // 换了一幕之后的半秒里不接受点击，免得双击“开始”时误点到“放弃”
    readyAt = performance.now() + 500;
    $('buttons').replaceChildren(...buttons.map(([text, action, quiet]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      if (quiet) b.className = 'quiet';
      b.addEventListener('click', () => { if (performance.now() >= readyAt) action(); });
      return b;
    }));
    document.body.className = { party: 'blooming', leaving: 'leaving' }[name] || '';
    update();
  }

  const ICON = {
    sprout: '<path d="M16 29V15" stroke="#3f8a4a" stroke-width="3" stroke-linecap="round"/><path d="M16 17C6 18 4 11 4 7c8 0 12 3 12 10ZM16 14c0-7 5-10 12-10 0 7-4 11-12 10Z" fill="#5fae5a"/>',
    flower: [0, 72, 144, 216, 288].map(a => `<ellipse cx="16" cy="8" rx="6" ry="8" fill="#ff7f9c" transform="rotate(${a} 16 16)"/>`).join('') + '<circle cx="16" cy="16" r="4.5" fill="#ffd257"/>',
  };
  let icon = '';
  function setTab(title, name) {
    if (document.title !== title) document.title = title;
    if (icon !== name) $('icon').href = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${ICON[icon = name]}</svg>`);
  }

  function update() {
    const left = Math.max(0, 1 - (save?.run ? save.run.elapsedMs / focusMs : 0)) * 25 * 60; // 还剩多少秒
    const n = Math.ceil(left - 1e-6), today = save ? Rules.today(save, Date.now()) : 0;
    const clock = `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
    const big = screen === 'done' || screen === 'party' ? `今天第 ${Math.max(1, today)} 次` : screen === 'waiting' ? '00:00' : screen === 'other' ? '' : clock;
    if ($('big').textContent !== big) $('big').textContent = big;
    $('big').className = screen === 'done' || screen === 'party' ? 'words' : '';
    const total = save?.completed.length || 0;
    const record = !canStore ? WORDS.noMemory : total ? `今天开花 ${today} 次，一共 ${total} 次` : demo ? '试玩：25 分钟压缩成 20 秒' : '';
    if ($('record').textContent !== record) $('record').textContent = record;

    // 你在别的标签页时，靠这里提醒你
    if (screen === 'waiting' || screen === 'party') setTab(`🌸 花开了，回来看看 · ${NAME}`, 'flower');
    else if (screen === 'done') setTab(`花开了 · ${NAME}`, 'flower');
    else if (screen === 'focus') setTab(`还有 ${Math.ceil(n / 60)} 分钟 · ${NAME}`, 'sprout');
    else setTab(NAME, 'sprout');
  }

  // ---------- 她 ----------
  const startButton = text => [[text, begin]];
  const meet = () => show('meet', WORDS.meet, startButton('开始专注'));
  const idle = say => show('idle', say, startButton('开始专注'));

  function begin() {
    Sound.wake();
    const go = () => {
      keep(Rules.start(save || Rules.newSave()));
      resume(pick(WORDS.focus[Rules.mood(save)], save.completed.length));
    };
    if (screen === 'done') { fadeToSand(go); show('leaving', ''); } else go(); // 每次都从荒土重来
  }

  function resume(say) {
    lastTick = Date.now();
    show('focus', say, [['放弃这次', giveUp, true]]);
  }

  function giveUp() {
    const next = Rules.quit(save);
    if (!next) return leave();
    fadeToSand();
    keep(next);
    idle(pick(WORDS.quit[Rules.mood(save)], save.quits - 1));
  }

  function ask() {
    show('ask', WORDS.ask, [['是意外', () => {
      Sound.wake();
      const next = Rules.accident(save);
      if (!next) return leave();
      keep(next);
      resume(pick(WORDS.accident[Rules.trust(save)], save.accidents - 1));
    }], ['是我走了', giveUp, true]]);
  }

  // 毫无预兆。先删干净，再枯萎；就算这时关掉网页，也什么都不剩。
  function leave() {
    store.forget();
    fadeToSand(meet);
    save = null;
    show('leaving', '');
  }

  function finish() {
    keep(Rules.finish(save, Date.now()));
    ring();
    if (document.hidden) show('waiting', WORDS.waiting); // 你不在，她等你回来再开
    else bloom();
  }

  function ring() { chordAt = performance.now(); Sound.chord(); }

  function bloom() {
    if (performance.now() - chordAt > 4000) ring(); // 你回来晚了，和弦为你再响一次
    keep({ ...save, bloomWaiting: false });
    bloomAt = performance.now();
    show('party', '');
  }

  function partyOver() {
    // 台词按完成前的心情说：她刚刚才原谅你一次
    const before = Rules.mood({ quits: save.quits + (save.quits ? Rules.RULES.forgive : 0) });
    show('done', pick(WORDS.done[before], save.completed.length - 1), startButton('再来一次'));
  }

  // ---------- 计时 ----------
  function tick() {
    if (screen === 'party' && performance.now() - bloomAt >= Garden.PARTY_END * 1000) partyOver();
    if (screen !== 'focus') return;
    const now = Date.now();
    save = Rules.advance(save, now - lastTick);
    lastTick = now;
    if (save.run.elapsedMs >= focusMs) return finish();
    if (Math.abs(now - lastSaved) >= 1000) { lastSaved = now; store.write(save); }
    update();
  }

  // 网页在后台时，浏览器会把普通计时器拖慢到一分钟一次。
  // 所以请一个“后台工人”（Worker）敲钟，它不会被拖慢。
  function startClock() {
    try {
      const code = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 200)'], { type: 'text/javascript' }));
      const worker = new Worker(code);
      worker.onmessage = tick;
      worker.onerror = () => setInterval(tick, 200);
    } catch { setInterval(tick, 200); }
  }

  // ---------- 画面 ----------
  // 计时每秒只记 5 次账，画面却每秒要画 60 次。两次记账之间，按时钟补上中间那一小段。
  function growth() {
    if (!save?.run) return ['waiting', 'party', 'done'].includes(screen) ? 1 : 0;
    const since = screen === 'focus' ? Math.min(1000, Math.max(0, Date.now() - lastTick)) : 0;
    return Math.min(1, (save.run.elapsedMs + since) / focusMs);
  }
  const bloomSeconds = () => (screen === 'party' || screen === 'done' ? (performance.now() - bloomAt) / 1000 : null);
  function fadeToSand(then) { wither = { from: performance.now(), grow: shown, bloom: bloomSeconds(), then }; }

  let lastFrame = 0;
  function frame(time) {
    requestAnimationFrame(frame);
    const passed = Math.min(100, time - lastFrame);
    lastFrame = time;
    if (wither) {
      const k = Math.min(1, (performance.now() - wither.from) / WITHER_MS);
      garden.draw({ grow: wither.grow, bloom: wither.bloom, wither: k }, time);
      if (k === 1) { const { then } = wither; wither = null; shown = 0; then?.(); }
      return;
    }
    shown += (growth() - shown) * (1 - Math.exp(-passed / 220));
    garden.draw({ grow: shown, bloom: bloomSeconds() }, time);
  }

  // ---------- 开场 ----------
  function open() {
    const text = store.read();
    save = Rules.parse(text);
    if (text && !save) store.forget(); // 坏掉的存档读不出来，只能重新认识
    if (!save) meet();
    else if (save.run) ask();
    else if (save.bloomWaiting) document.hidden ? show('waiting', WORDS.waiting) : bloom();
    else idle(pick(WORDS.idle[Rules.mood(save)], save.completed.length));
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden && screen === 'waiting') bloom(); });
  addEventListener('pagehide', () => { if (screen === 'focus') store.write(save); });

  // 同时开了两个标签页时，只让一个工作，否则第二个会以为你“突然不见了”。
  // 锁由浏览器保管：先开的拿着，关掉后自动交给下一个。
  function whenAlone(run) {
    let started = false;
    const once = () => { if (!started) { started = true; run(); } };
    if (!navigator.locks) return once();
    const waiting = setTimeout(() => { if (!started) show('other', WORDS.otherTab); }, 600);
    navigator.locks.request(KEY, () => { clearTimeout(waiting); once(); return new Promise(() => {}); })
      .catch(() => { clearTimeout(waiting); once(); });
  }

  requestAnimationFrame(frame);
  whenAlone(() => { startClock(); open(); });
})();
