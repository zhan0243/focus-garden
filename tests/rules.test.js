// 只测规则，不开浏览器，一秒内跑完。运行：npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../js/rules.js');

const times = (n, f, s) => { for (let i = 0; i < n; i++) s = f(s); return s; };

test('放弃 4 次她还在，第 5 次她离开，什么都不留', () => {
  const four = times(4, R.quit, R.newSave());
  assert.equal(four.quits, 4);
  assert.equal(R.quit(four), null);
});

test('说 8 次“是意外”她还在，第 9 次她离开', () => {
  const eight = times(8, R.accident, R.newSave());
  assert.equal(eight.accidents, 8);
  assert.equal(R.accident(eight), null);
});

test('完成一次抵消 1 次放弃，不会变成负数，也不抵消意外', () => {
  const s = R.finish({ ...R.newSave(), quits: 3, accidents: 2 }, 1000);
  assert.equal(s.quits, 2);
  assert.equal(s.accidents, 2);
  assert.deepEqual(s.completed, [1000]);
  assert.equal(R.finish(R.newSave(), 1000).quits, 0);
});

test('说是意外，会从中断的地方接着长', () => {
  const s = R.advance(R.start(R.newSave()), 60000);
  assert.equal(R.accident(s).run.elapsedMs, 60000);
});

test('电脑睡着的时间和时钟倒退，不算专注', () => {
  const s = R.start(R.newSave());
  assert.equal(R.advance(s, 1000).run.elapsedMs, 1000);
  assert.equal(R.advance(s, 60 * 60 * 1000).run.elapsedMs, 0);
  assert.equal(R.advance(s, -5000).run.elapsedMs, 0);
});

test('脾气：温柔、严厉、心冷', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(quits => R.mood({ quits })), [0, 0, 0, 1, 2]);
  assert.deepEqual([1, 3, 4, 6, 7, 8].map(accidents => R.trust({ accidents })), [0, 0, 1, 1, 2, 2]);
});

test('存档是 v1，存进去再读出来一样；读不懂的存档返回 null', () => {
  const s = R.finish(R.start(R.newSave()), 1000);
  assert.equal(s.version, 1);
  assert.deepEqual(R.parse(JSON.stringify(s)), s);
  for (const bad of [null, '', '乱码', '{}', 'null', '{"version":99}', '{"version":1}', JSON.stringify({ ...s, quits: -1 }), JSON.stringify({ ...s, run: {} })]) {
    assert.equal(R.parse(bad), null);
  }
});
