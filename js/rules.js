// 她的规则。这里只有“算账”，不碰画面、声音和存储，所以可以单独测试。
// 每个动作都收下一份存档，交回一份新存档；交回 null 表示她离开了，什么都不留。
(function (root) {
  'use strict';

  const RULES = {
    focusMs: 25 * 60 * 1000, // 一次专注 25 分钟
    quitLimit: 5,            // 放弃到第 5 次，她离开
    accidentLimit: 9,        // 说到第 9 次“是意外”，她也离开
    forgive: 1,              // 完成一次，抵消 1 次放弃
    sleepMs: 2 * 60 * 1000,  // 两次计时隔了这么久，说明电脑睡着了，这段不算专注
  };

  const VERSION = 1;
  const newSave = () => ({
    version: VERSION,
    completed: [],       // 每次完成的时间（毫秒）
    quits: 0,            // 放弃次数，完成会抵消
    accidents: 0,        // 说过几次“是意外”，不会抵消
    run: null,           // 正在进行的专注：{ elapsedMs: 已经专注多久 }
    bloomWaiting: false, // 时间到了，但你还没回来看花开
  });

  const isCount = n => Number.isInteger(n) && n >= 0;
  // 读存档。没有、读不懂、版本不认识，都返回 null。
  // 以后存档升级到 v2，就在这里把 v1 的样子转换成 v2。
  function parse(text) {
    let s;
    try { s = JSON.parse(text); } catch { return null; }
    if (!s || s.version !== VERSION) return null;
    const ok = Array.isArray(s.completed) && s.completed.every(Number.isFinite)
      && isCount(s.quits) && isCount(s.accidents) && typeof s.bloomWaiting === 'boolean'
      && (s.run === null || (Number.isFinite(s.run?.elapsedMs) && s.run.elapsedMs >= 0));
    return ok ? s : null;
  }

  const start = save => ({ ...save, run: { elapsedMs: 0 }, bloomWaiting: false });

  // 过去了 passedMs 毫秒。电脑睡着的时间和时钟倒退都不算。
  function advance(save, passedMs) {
    if (!save.run || passedMs <= 0 || passedMs > RULES.sleepMs) return save;
    return { ...save, run: { elapsedMs: save.run.elapsedMs + passedMs } };
  }

  const finish = (save, now) => ({
    ...save,
    run: null,
    completed: [...save.completed, now],
    quits: Math.max(0, save.quits - RULES.forgive),
    bloomWaiting: true,
  });

  function quit(save) {
    const quits = save.quits + 1;
    return quits >= RULES.quitLimit ? null : { ...save, quits, run: null };
  }

  // “是意外”：记一次，然后从中断的地方接着长。
  function accident(save) {
    const accidents = save.accidents + 1;
    return accidents >= RULES.accidentLimit ? null : { ...save, accidents };
  }

  // 0 温柔，1 严厉，2 心冷
  const mood = save => (save.quits >= 4 ? 2 : save.quits >= 3 ? 1 : 0);
  const trust = save => (save.accidents >= 7 ? 2 : save.accidents >= 4 ? 1 : 0);

  const today = (save, now) =>
    save.completed.filter(t => new Date(t).toDateString() === new Date(now).toDateString()).length;

  const api = { RULES, VERSION, newSave, parse, start, advance, finish, quit, accident, mood, trust, today };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Rules = api;
})(globalThis);
