// 端到端测试：打开真的浏览器，像用户一样点，从初次见面走到分手。
// 运行：npm run test:e2e        想留下截图：SHOTS=文件夹 npm run test:e2e
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const url = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(() => browser.close());

// 每个测试用一个全新的浏览器身份，互不影响
async function visit(options) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 760 }, ...options });
  const errors = [];
  context.on('weberror', e => errors.push(e.error().message));
  return { context, errors, page: await newTab(context) };
}
async function newTab(context) { const p = await context.newPage(); await p.goto(url); return p; }
const says = (page, words) => page.waitForFunction(w => document.querySelector('#say').textContent.includes(w), words, { timeout: 8000 });
const click = async (page, name) => { await page.waitForTimeout(550); await page.getByRole('button', { name }).click(); };
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('focus-garden')));
const raw = page => page.evaluate(() => JSON.stringify({ ...localStorage }));
const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: path.join(process.env.SHOTS, name + '.png') });
// 把网页的时钟一分钟一分钟往前拨
async function minutes(page, n) { for (let i = 0; i < n; i++) { await page.clock.fastForward(60000); await page.waitForTimeout(450); } }

test('遵守约定：25 分钟后花开，记录留下，下次从荒土重来', async () => {
  const { context, errors, page } = await visit();
  await page.clock.install();
  await page.goto(url);
  await says(page, '第一次见面');
  assert.equal(await raw(page), '{}');
  await shot(page, '1-初次见面');
  await click(page, '开始专注');
  await minutes(page, 12);
  await shot(page, '2-专注到一半');
  await minutes(page, 12);
  assert.match(await page.title(), /还有 1 分钟/);
  assert.equal((await saved(page)).completed.length, 0, '没到 25 分钟不能开花');
  await shot(page, '3-含苞待放');
  await minutes(page, 1);
  assert.match(await page.title(), /花开了/);
  await says(page, '你真的做到了');
  await page.waitForTimeout(700);
  await shot(page, '4-花开了');
  const s = await saved(page);
  assert.deepEqual([s.version, s.completed.length, s.run, s.bloomWaiting], [1, 1, null, false]);
  await click(page, '再来一次');
  await says(page, '手机放远一点');
  assert.match(await page.locator('#big').textContent(), /^2[45]:/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('分手：第 5 次放弃，她毫无预兆地离开，再打开是初次见面', async () => {
  const { context, errors, page } = await visit();
  const replies = ['没关系', '今天累了吧', '又走了', '知道了'];
  for (const [i, reply] of replies.entries()) {
    await click(page, '开始专注');
    await click(page, '放弃这次');
    await says(page, reply);
    assert.equal((await saved(page)).quits, i + 1);
    await page.waitForTimeout(1700);
    if (i > 1) await shot(page, `${i + 3}-第${i + 1}次放弃`);
  }
  await click(page, '开始专注');
  assert.doesNotMatch(await page.locator('body').innerText(), /删除|警告|最后一次|再放弃/, '不预告');
  await click(page, '放弃这次');
  assert.equal(await raw(page), '{}', '一点击就已经删干净');
  await says(page, '第一次见面');
  await page.waitForTimeout(400);
  await shot(page, '7-分手以后');
  await page.reload();
  await says(page, '第一次见面');
  assert.equal(await raw(page), '{}');
  assert.deepEqual(errors, []);
  await context.close();
});

test('意外关掉网页：她会问，说意外就接着长；第 9 次她离开', async () => {
  const { context, errors, page: first } = await visit();
  let page = first;
  await click(page, '开始专注');
  await page.waitForTimeout(1500);
  for (let i = 1; i <= 9; i++) {
    const before = (await saved(page)).run.elapsedMs;
    await page.close({ runBeforeUnload: false });
    page = await newTab(context);
    await says(page, '是意外，还是你走了');
    if (i === 1) {
      await shot(page, '8-她问你');
      await page.reload(); // 不回答又关掉，她还是会问，也不会多记
      await says(page, '是意外，还是你走了');
      assert.equal((await saved(page)).accidents, 0);
    }
    assert.ok((await saved(page)).run.elapsedMs >= before - 1500, '进度还在');
    await click(page, '是意外');
    if (i < 9) assert.equal((await saved(page)).accidents, i);
  }
  assert.equal(await raw(page), '{}');
  await says(page, '第一次见面');
  assert.deepEqual(errors, []);
  await context.close();
});

test('回答“是我走了”，算一次放弃', async () => {
  const { context, page } = await visit();
  await click(page, '开始专注');
  await page.waitForTimeout(400);
  await page.reload();
  await says(page, '是意外，还是你走了');
  await click(page, '是我走了');
  await says(page, '没关系');
  const s = await saved(page);
  assert.deepEqual([s.quits, s.accidents, s.run], [1, 0, null]);
  await context.close();
});

test('双击“开始专注”，不会误点成放弃', async () => {
  const { context, page } = await visit();
  await page.waitForTimeout(550);
  await page.locator('#buttons button').dblclick();
  await page.waitForTimeout(300);
  const s = await saved(page);
  assert.equal(s.quits, 0);
  assert.ok(s.run);
  await context.close();
});

test('同时开两个标签页：第二个不会误会你走了，关掉第一个后它接手', async () => {
  const { context, page } = await visit();
  await click(page, '开始专注');
  const second = await newTab(context);
  await says(second, '另一个标签页');
  await page.close();
  await says(second, '是意外，还是你走了');
  await context.close();
});

test('手机屏幕上不用左右滑动，按钮都点得到', async () => {
  const { context, page } = await visit({ viewport: { width: 375, height: 667 } });
  await click(page, '开始专注');
  assert.ok(await page.getByRole('button', { name: '放弃这次' }).isVisible());
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await context.close();
});
