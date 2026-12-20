import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { ensureArtifactsDir, ensurePreviewServer } from './preview-server.mjs';

const server = await ensurePreviewServer();
const BASE = server.baseUrl;
const STORAGE_KEY = 'qingjian.gradebook.v1';
const ARTIFACTS = ensureArtifactsDir();

const browserCandidates = [
  process.env.E2E_BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const executablePath = browserCandidates.find((candidate) => existsSync(candidate));
if (!executablePath) throw new Error('未找到可用的 Chromium / Edge / Chrome 可执行文件，可通过 E2E_BROWSER 指定。');

const seedList = [
  { studentId: '2026001', name: '张三', className: '高一（3）班', usualScore: 78, finalScore: 95, remark: '课堂上开始主动提问，期末复习节奏更稳。' },
  { studentId: '2026002', name: '李娜', className: '高一（3）班', usualScore: 90, finalScore: 90, remark: '' },
  { studentId: '2026003', name: '王浩', className: '高一（3）班', usualScore: 82, finalScore: 79, remark: '基础题较稳，计算题还需放慢检查。' },
  { studentId: '2026004', name: '张敏', className: '高一（3）班', usualScore: 62, finalScore: 59, remark: '已约定每周二中午一起梳理错题。' },
  { studentId: '2026005', name: '陈晨', className: '高一（3）班', usualScore: 88, finalScore: 92, remark: '作文有明显进步，继续保持阅读。' },
  { studentId: '2026006', name: '刘洋', className: '高一（3）班', usualScore: 70, finalScore: 72, remark: '' },
  { studentId: '2026010', name: '李四', className: '高一（5）班', usualScore: 100, finalScore: 100, remark: '满分，实验设计题思路很清晰。' },
  { studentId: '2026011', name: '赵一', className: '高一（5）班', usualScore: 80, finalScore: 80, remark: '' },
  { studentId: '2026012', name: '王芳', className: '高一（5）班', usualScore: 55, finalScore: 58, remark: '基础知识需要再巩固。' },
  { studentId: '2026013', name: '周舟', className: '高一（5）班', usualScore: 90, finalScore: 85, remark: '期中后状态回升，课堂发言更主动。' },
  { studentId: '2026020', name: '吴桐', className: '高一（10）班', usualScore: 68, finalScore: 73, remark: '' },
  { studentId: '2026021', name: '郑好', className: '高一（10）班', usualScore: 0, finalScore: 100, remark: '前半学期缺交作业较多，期末复习阶段能主动补交并订正，建议下学期把功夫放在平时。' },
];
const seedRecords = seedList.map((record, index) => ({
  id: `seed-${index + 1}`,
  ...record,
  createdAt: '2026-12-19T10:00:00.000Z',
  updatedAt: '2026-12-19T10:00:00.000Z',
}));
const seedPayload = JSON.stringify({ version: 1, records: seedRecords });
const makePayload = (list) =>
  JSON.stringify({
    version: 1,
    records: list.map((record, index) => ({
      id: `t-${index + 1}`,
      studentId: record.studentId,
      name: record.name,
      className: record.className,
      usualScore: record.usualScore,
      finalScore: record.finalScore,
      remark: record.remark ?? '',
      createdAt: '2026-12-19T10:00:00.000Z',
      updatedAt: '2026-12-19T10:00:00.000Z',
    })),
  });

const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] });
const results = [];

const clean = (text) => text.replace(/\s+/g, ' ').trim();

async function newPage(options = {}) {
  const context = await browser.newContext({
    viewport: options.viewport ?? { width: 1440, height: 900 },
    reducedMotion: options.reducedMotion,
    isMobile: options.isMobile ?? false,
    hasTouch: options.hasTouch ?? false,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  return { context, page, errors };
}

async function test(name, fn, options = {}) {
  const { context, page, errors } = await newPage(options);
  try {
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await fn(page, context, errors);
    assert.deepEqual(errors, [], '控制台不应有错误');
    results.push({ name, ok: true });
    console.log(`PASS  ${name}`);
  } catch (error) {
    results.push({ name, ok: false, error });
    console.error(`FAIL  ${name}\n      ${String(error && error.message ? error.message : error).split('\n').join('\n      ')}`);
    try {
      await page.screenshot({ path: path.join(ARTIFACTS, `e2e-fail-${results.length}.png`), fullPage: true });
    } catch {}
  } finally {
    await context.close();
  }
}

const dialog = (page) => page.locator('[role="dialog"]');
const waitDialogClosed = async (page) => {
  await dialog(page).waitFor({ state: 'detached', timeout: 4000 });
  await page.waitForTimeout(40);
};

async function readTable(page) {
  return page.locator('.grade-table tbody tr').evaluateAll((rows) =>
    rows.map((row) => Array.from(row.querySelectorAll('td')).map((cell) => cell.innerText.replace(/\s+/g, ' ').trim())),
  );
}

async function tableIds(page) {
  return page.locator('.grade-table tbody tr td.col-id').allInnerTexts();
}

async function readOverview(page) {
  return page.locator('.overview-cell').evaluateAll((cells) =>
    cells.map((cell) => `${cell.querySelector('dt').textContent.trim()}=${cell.querySelector('.overview-number').textContent.trim()}`),
  );
}

async function openCreate(page) {
  await page.locator('#grades-add-button').click();
  await page.locator('#grade-form-title').waitFor({ state: 'visible' });
}

async function fillForm(page, record) {
  await page.locator('#grade-studentId').fill(record.studentId);
  await page.locator('#grade-name').fill(record.name);
  await page.locator('#grade-className').fill(record.className);
  await page.locator('#grade-usualScore').fill(String(record.usualScore));
  await page.locator('#grade-finalScore').fill(String(record.finalScore));
  await page.locator('#grade-remark').fill(record.remark ?? '');
}

async function addRecord(page, record) {
  await openCreate(page);
  await fillForm(page, record);
  await page.getByRole('button', { name: '保存成绩' }).click();
  await waitDialogClosed(page);
}

async function seedStorage(page, payload = seedPayload) {
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: STORAGE_KEY, value: payload });
  await page.reload({ waitUntil: 'networkidle' });
}

async function toastText(page) {
  await page.locator('.toast').waitFor({ state: 'visible', timeout: 2000 });
  return clean(await page.locator('.toast').innerText());
}

/* ========================================================================== */

await test('T1 空状态、hash 导航与键盘返回', async (page) => {
  assert.equal(await page.locator('h1').innerText(), '成绩管理');
  assert.equal(await page.evaluate(() => location.hash), '#/grades');
  assert.equal(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY), null, '不得自动写入示例数据');
  assert.deepEqual(await readOverview(page), ['已录入人数=0', '平均分=—', '最高分=—', '不及格人数=0']);
  assert.equal(await page.locator('.empty-title').innerText(), '还没有成绩记录');
  assert.equal(await page.locator('.empty-body').innerText(), '空白的成绩簿，正等着写下第一笔进步。');
  assert.equal(await page.locator('.toolbar').count(), 0, '全局空状态不显示工具栏');
  assert.equal(await page.locator('.grade-table').count(), 0);
  assert.equal(await page.locator('.overview-scope').innerText(), '按全部记录统计');
  assert.equal(await page.locator('.site-nav a[aria-current="page"]').innerText(), '成绩管理');
  assert.equal(await page.locator('main').count(), 1);
  assert.equal(await page.locator('h1').count(), 1);

  await page.locator('.site-nav a[href="#/analytics"]').click();
  await page.waitForTimeout(80);
  assert.equal(await page.locator('h1').innerText(), '统计分析');
  assert.equal(await page.evaluate(() => location.hash), '#/analytics');
  assert.equal(await page.locator('.empty-title').innerText(), '还没有可以分析的数据');
  assert.equal(await page.locator('.empty-body').innerText(), '先录入几条成绩，这里就会长出第一张图表。');
  assert.equal(await page.locator('.chart-card').count(), 0, '空数据不渲染空图表');
  assert.equal((await page.locator('body').innerText()).includes('NaN'), false);
  assert.equal(await page.locator('.site-nav a[aria-current="page"]').innerText(), '统计分析');

  // 从统计空状态直接去录入：切页并打开弹窗，焦点进入第一个输入框
  await page.getByRole('button', { name: '去录入成绩' }).click();
  await page.locator('#grade-form-title').waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => location.hash), '#/grades');
  assert.equal(await page.locator('#grade-form-title').innerText(), '录入成绩');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'grade-studentId');
  await page.keyboard.press('Escape');
  await waitDialogClosed(page);

  // 刷新保持当前页 + 前进后退
  await page.locator('.site-nav a[href="#/analytics"]').click();
  await page.waitForTimeout(80);
  await page.reload({ waitUntil: 'networkidle' });
  assert.equal(await page.locator('h1').innerText(), '统计分析');
  await page.goBack();
  await page.waitForTimeout(120);
  assert.equal(await page.locator('h1').innerText(), '成绩管理');
  await page.goForward();
  await page.waitForTimeout(120);
  assert.equal(await page.locator('h1').innerText(), '统计分析');

  // 点击品牌回成绩管理
  await page.locator('a.brand').click();
  await page.waitForTimeout(100);
  assert.equal(await page.locator('h1').innerText(), '成绩管理');
  assert.equal(await page.evaluate(() => location.hash), '#/grades');

  // 未知 hash 回退到成绩管理页
  await page.goto(BASE + '/#/not-a-route', { waitUntil: 'networkidle' });
  assert.equal(await page.locator('h1').innerText(), '成绩管理');
  assert.equal(await page.evaluate(() => location.hash), '#/grades');
});

await test('T2 表单校验、实时总评与新增边界', async (page) => {
  await openCreate(page);
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'grade-studentId');
  assert.equal(await page.locator('.field-error').count(), 0, '刚打开时不应满屏错误');

  // 空提交：字段级错误、焦点到首个错误、弹窗不关闭
  await page.getByRole('button', { name: '保存成绩' }).click();
  await page.waitForTimeout(60);
  assert.equal(await dialog(page).count(), 1);
  assert.deepEqual(await page.locator('.field-error').allInnerTexts(), ['请填写学号', '请填写姓名', '请填写班级', '请填写平时成绩', '请填写期末成绩']);
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'grade-studentId');
  assert.equal(await page.locator('#grade-studentId').getAttribute('aria-invalid'), 'true');
  assert.equal(await page.locator('#grade-studentId').getAttribute('aria-describedby'), 'grade-studentId-error');
  assert.equal(await page.locator('#grade-studentId-error').innerText(), '请填写学号');

  // 点击遮罩不关闭表单弹窗
  await page.mouse.click(10, 890);
  await page.waitForTimeout(60);
  assert.equal(await dialog(page).count(), 1, '点击遮罩不应关闭表单弹窗');

  // 成绩输入实时重算与非法时显示“—”
  await page.locator('#grade-studentId').fill('002026001');
  await page.locator('#grade-className').fill('高一（3）班');
  await page.locator('#grade-usualScore').fill('78');
  await page.locator('#grade-finalScore').fill('95');
  await page.locator('#grade-name').fill('张三');
  assert.equal(await page.locator('.field-error').count(), 0, '修正后错误应立即消失');
  let preview = clean(await page.locator('.total-preview-result').innerText());
  assert.equal(preview, '89.9 良好');

  await page.locator('#grade-usualScore').fill('90');
  await page.locator('#grade-finalScore').fill('89.95');
  preview = clean(await page.locator('.total-preview-result').innerText());
  assert.equal(preview, '90.0 优秀', 'half-up 边界 89.965 → 90.0 优秀');

  await page.locator('#grade-usualScore').fill('0');
  await page.locator('#grade-finalScore').fill('100');
  assert.equal(clean(await page.locator('.total-preview-result').innerText()), '70.0 及格');

  await page.locator('#grade-finalScore').fill('');
  assert.equal(clean(await page.locator('.total-preview-result').innerText()), '—');
  assert.equal(await page.locator('.total-preview-result .grade-tag').count(), 0);

  await page.locator('#grade-finalScore').fill('100.1');
  assert.equal(clean(await page.locator('.total-preview-result').innerText()), '—');
  assert.equal(await page.locator('.total-preview-result .grade-tag').count(), 0);

  // 总评没有任何手动输入入口
  assert.equal(await page.locator('.total-preview input, .total-preview textarea, .total-preview select').count(), 0);
  assert.equal(await page.locator('label[for="grade-total"], #grade-total').count(), 0);

  // 非法成绩：失焦显示在对应输入框下方，修正后即时消失
  await page.locator('#grade-usualScore').fill('12abc');
  await page.locator('#grade-finalScore').click();
  assert.equal(await page.locator('#grade-usualScore-error').innerText(), '请输入 0–100 之间的数字');
  await page.locator('#grade-usualScore').fill('-1');
  assert.equal(await page.locator('#grade-usualScore-error').innerText(), '请输入 0–100 之间的数字');
  await page.locator('#grade-usualScore').fill('101');
  assert.equal(await page.locator('#grade-usualScore-error').innerText(), '请输入 0–100 之间的数字');
  await page.locator('#grade-usualScore').fill('78');
  assert.equal(await page.locator('#grade-usualScore-error').count(), 0);
  await page.locator('#grade-finalScore').fill('95');
  await page.locator('#grade-remark').fill('课堂上开始主动提问，期末复习节奏更稳。');

  // 保存首条：学号前导 0 保留
  await page.getByRole('button', { name: '保存成绩' }).click();
  await waitDialogClosed(page);
  assert.equal(await toastText(page), '已添加 张三（002026001）的成绩');
  let rows = await readTable(page);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].slice(0, 8), ['002026001', '张三', '高一（3）班', '78', '95', '89.9', '良好', '课堂上开始主动提问，期末复习节奏更稳。']);
  assert.equal(rows[0][8], '编辑 删除');
  await page.waitForTimeout(60);
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'grades-add-button', '关闭弹窗后焦点回到触发按钮');

  // 重复学号：失焦触发；修正后即时清除
  await openCreate(page);
  await page.locator('#grade-studentId').fill(' 002026001 ');
  await page.locator('#grade-name').click();
  assert.equal(await page.locator('#grade-studentId-error').innerText(), '该学号已存在，请更换');
  await page.locator('#grade-studentId').fill('002026002');
  assert.equal(await page.locator('#grade-studentId-error').count(), 0);

  // 大小写不敏感唯一性 + 0 / 100 合法
  await page.locator('#grade-name').fill('李四');
  await page.locator('#grade-className').fill('高一（3）班');
  await page.locator('#grade-usualScore').fill('0');
  await page.locator('#grade-finalScore').fill('100');
  await page.getByRole('button', { name: '保存成绩' }).click();
  await waitDialogClosed(page);
  rows = await readTable(page);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[1].slice(0, 7), ['002026002', '李四', '高一（3）班', '0', '100', '70.0', '及格']);

  await addRecord(page, { studentId: 'Abc001', name: '王五', className: '高一（5）班', usualScore: '92', finalScore: '95', remark: '' });
  await openCreate(page);
  await page.locator('#grade-studentId').fill(' abc001 ');
  await page.locator('#grade-usualScore').click();
  assert.equal(await page.locator('#grade-studentId-error').innerText(), '该学号已存在，请更换');
  await page.keyboard.press('Escape');
  await waitDialogClosed(page);
  assert.equal((await readTable(page)).length, 3, '取消后不得新增记录');

  // 刷新后数据与派生字段仍在，存储里没有 total / level
  await page.reload({ waitUntil: 'networkidle' });
  rows = await readTable(page);
  assert.equal(rows.length, 3);
  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  assert.equal(stored.version, 1);
  assert.equal(stored.records[0].studentId, '002026001');
  for (const record of stored.records) {
    assert.equal('total' in record, false);
    assert.equal('level' in record, false);
  }
});

await test('T3 新增可见性、编辑回填、删除确认与刷新持久化', async (page) => {
  const zhang = { studentId: '2026001', name: '张三', className: '高一（3）班', usualScore: '78', finalScore: '95', remark: '原始备注：期末复习节奏更稳。' };
  const li = { studentId: '2026002', name: '李娜', className: '高一（3）班', usualScore: '90', finalScore: '90', remark: '' };
  const wang = { studentId: '2026010', name: '王浩', className: '高一（5）班', usualScore: '82', finalScore: '79', remark: '基础题较稳。' };
  await addRecord(page, zhang);
  await addRecord(page, li);
  await addRecord(page, wang);
  assert.deepEqual(await tableIds(page), ['2026001', '2026002', '2026010']);

  // 有搜索/筛选时新增：自动清除搜索、班级、等级筛选，保留排序；新行可见并高亮
  await page.locator('#grade-search').fill('李娜');
  await page.locator('#filter-class').selectOption('高一（3）班');
  await page.locator('#sort-order').selectOption('total-desc');
  assert.deepEqual(await tableIds(page), ['2026002']);
  assert.equal(await page.locator('[data-testid="results-count"]').innerText(), '共 3 条 · 当前显示 1 条');

  await addRecord(page, { studentId: '2026003', name: '陈晨', className: '高一（3）班', usualScore: '88', finalScore: '92', remark: '' });
  assert.equal(await toastText(page), '已添加，并已清除筛选以显示新记录');
  assert.equal(await page.locator('#grade-search').inputValue(), '');
  assert.equal(await page.locator('#filter-class').inputValue(), 'all');
  assert.equal(await page.locator('#filter-level').inputValue(), 'all');
  assert.equal(await page.locator('#sort-order').inputValue(), 'total-desc', '清除筛选时保留当前排序');
  assert.deepEqual(await tableIds(page), ['2026003', '2026002', '2026001', '2026010']);
  assert.equal(await page.locator('.grade-table tbody tr.is-new').count(), 1, '新增行应带有短暂高亮');
  await page.waitForTimeout(450);
  const newRowBox = await page.locator('.grade-table tbody tr.is-new').boundingBox();
  assert.ok(newRowBox && newRowBox.y >= 0 && newRowBox.y + newRowBox.height <= 900, '新增行应滚动到视口内');

  // 轻提示自动消失
  await page.waitForTimeout(3600);
  assert.equal(await page.locator('.toast').count(), 0, '轻提示应在约 3.6 秒后自动消失');

  // 刷新持久化
  await page.reload({ waitUntil: 'networkidle' });
  assert.deepEqual(await tableIds(page), ['2026001', '2026002', '2026003', '2026010']);
  assert.equal(await page.locator('#sort-order').inputValue(), 'studentId-asc', '刷新后回到默认排序');
  assert.deepEqual(await readOverview(page), ['已录入人数=4', '平均分=87.7', '最高分=90.8', '不及格人数=0']);
  // 平均：(89.9 + 90.0 + 90.8 + 79.9) / 4 = 87.65 → half-up 87.7；按总评计算而非期末成绩

  // 编辑：完整回填（含学号前导 0、班级、备注）并实时预览
  await page.getByRole('button', { name: '编辑 张三 的成绩' }).click();
  await page.locator('#grade-form-title').waitFor();
  assert.equal(await page.locator('#grade-form-title').innerText(), '编辑成绩');
  assert.equal(await page.locator('#grade-studentId').inputValue(), '2026001');
  assert.equal(await page.locator('#grade-name').inputValue(), '张三');
  assert.equal(await page.locator('#grade-className').inputValue(), '高一（3）班');
  assert.equal(await page.locator('#grade-usualScore').inputValue(), '78');
  assert.equal(await page.locator('#grade-finalScore').inputValue(), '95');
  assert.equal(await page.locator('#grade-remark').inputValue(), '原始备注：期末复习节奏更稳。');
  assert.equal(clean(await page.locator('.total-preview-result').innerText()), '89.9 良好');
  // 保留自己的学号不报重复；修改成绩后预览即时更新
  await page.locator('#grade-finalScore').fill('50');
  assert.equal(clean(await page.locator('.total-preview-result').innerText()), '58.4 不及格');
  await page.getByRole('button', { name: '保存修改' }).click();
  await waitDialogClosed(page);
  assert.equal(await toastText(page), '已保存修改');
  let rows = await readTable(page);
  const zhangRow = rows.find((row) => row[0] === '2026001');
  assert.deepEqual(zhangRow.slice(0, 7), ['2026001', '张三', '高一（3）班', '78', '50', '58.4', '不及格']);
  assert.equal(await page.locator('.grade-table tbody tr.is-failing').count(), 1);
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), '编辑 张三 的成绩', '关闭后焦点回到行内编辑按钮');
  // 概览立即更新：人数 4，平均 (58.4+90+90.8+79.9)=319.1/4=79.775→79.8，最高 90.8，不及格 1
  assert.deepEqual(await readOverview(page), ['已录入人数=4', '平均分=79.8', '最高分=90.8', '不及格人数=1']);

  // 编辑后不再符合当前筛选：保留筛选，提示并暂时消失；刷新后仍是修改值
  await page.locator('#grade-search').fill('张三');
  await page.waitForTimeout(60);
  assert.deepEqual(await tableIds(page), ['2026001']);
  await page.getByRole('button', { name: '编辑 张三 的成绩' }).click();
  await page.locator('#grade-name').fill('张叁');
  await page.locator('#grade-className').fill('高一（5）班');
  await page.locator('#grade-usualScore').fill('90');
  await page.locator('#grade-finalScore').fill('90');
  await page.getByRole('button', { name: '保存修改' }).click();
  await waitDialogClosed(page);
  assert.equal(await toastText(page), '已保存，当前筛选下不再显示该记录');
  assert.equal(await page.locator('#grade-search').inputValue(), '张三', '编辑不改变当前搜索');
  assert.equal(await page.locator('.empty-title').innerText(), '没有找到相符的记录');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'grades-add-button', '原编辑按钮消失后回退到录入成绩按钮');
  await page.reload({ waitUntil: 'networkidle' });
  rows = await readTable(page);
  const renamed = rows.find((row) => row[0] === '2026001');
  assert.deepEqual(renamed.slice(0, 7), ['2026001', '张叁', '高一（5）班', '90', '90', '90.0', '优秀']);
  assert.equal(renamed[7], '原始备注：期末复习节奏更稳。');

  // 删除：取消 / Esc / 点击遮罩均不删除
  await page.getByRole('button', { name: '删除 李娜 的成绩' }).click();
  await page.locator('#delete-dialog-title').waitFor();
  assert.equal(await page.locator('#delete-dialog-title').innerText(), '删除这条成绩？');
  const desc = await page.locator('#delete-dialog-desc').innerText();
  assert.ok(desc.includes('李娜') && desc.includes('2026002') && desc.includes('删除后无法恢复'));
  await page.waitForTimeout(50);
  assert.equal(clean(await page.evaluate(() => document.activeElement?.textContent)), '取消', '删除确认默认聚焦取消');
  await page.getByRole('button', { name: '取消' }).click();
  await waitDialogClosed(page);
  assert.equal((await tableIds(page)).includes('2026002'), true);

  await page.getByRole('button', { name: '删除 李娜 的成绩' }).click();
  await page.waitForTimeout(60);
  await page.keyboard.press('Escape');
  await waitDialogClosed(page);
  assert.equal((await tableIds(page)).includes('2026002'), true);

  await page.getByRole('button', { name: '删除 李娜 的成绩' }).click();
  await page.waitForTimeout(60);
  await page.mouse.click(12, 12);
  await waitDialogClosed(page);
  assert.equal((await tableIds(page)).includes('2026002'), true);

  // 确认删除：列表、概览、存储同步；刷新不复活
  await page.getByRole('button', { name: '删除 李娜 的成绩' }).click();
  await page.getByRole('button', { name: '删除成绩' }).click();
  await waitDialogClosed(page);
  assert.equal(await toastText(page), '已删除 李娜 的成绩');
  assert.deepEqual(await tableIds(page), ['2026001', '2026003', '2026010']);
  // 删除李娜后：张叁 90.0、陈晨 90.8、王浩 79.9，平均 260.7 / 3 = 86.9
  assert.deepEqual(await readOverview(page), ['已录入人数=3', '平均分=86.9', '最高分=90.8', '不及格人数=0']);
  await page.reload({ waitUntil: 'networkidle' });
  assert.deepEqual(await tableIds(page), ['2026001', '2026003', '2026010']);
});

await test('T4 搜索、筛选、排序、统计与图表口径', async (page) => {
  await seedStorage(page);
  const fullOverview = ['已录入人数=12', '平均分=78.9', '最高分=100.0', '不及格人数=2'];
  const defaultIds = ['2026001', '2026002', '2026003', '2026004', '2026005', '2026006', '2026010', '2026011', '2026012', '2026013', '2026020', '2026021'];
  assert.deepEqual(await readOverview(page), fullOverview);
  assert.deepEqual(await tableIds(page), defaultIds, '默认按学号自然升序');

  // 多关键词 AND、部分匹配、全角空格、不同字段
  await page.locator('#grade-search').fill('202601 李');
  assert.deepEqual(await tableIds(page), ['2026010']);
  assert.equal(await page.locator('[data-testid="results-count"]').innerText(), '共 12 条 · 当前显示 1 条');
  assert.deepEqual(await readOverview(page), fullOverview, '搜索与筛选不得影响概览（按全部记录统计）');
  assert.equal(await page.locator('.overview-scope').innerText(), '按全部记录统计');
  await page.locator('#grade-search').fill('202601　李');
  assert.deepEqual(await tableIds(page), ['2026010'], '全角空格同样拆分关键词');
  await page.locator('#grade-search').fill('高一（5） 王');
  assert.deepEqual(await tableIds(page), ['2026012']);

  // 搜索 + 班级 + 等级（AND）与无结果状态
  await page.locator('#grade-search').fill('202601 李');
  await page.locator('#filter-class').selectOption('高一（5）班');
  assert.deepEqual(await tableIds(page), ['2026010']);
  await page.locator('#filter-class').selectOption('高一（3）班');
  assert.equal(await page.locator('.empty-title').innerText(), '没有找到相符的记录');
  assert.equal(await page.locator('.empty-body').innerText(), '换一个关键词，或清空筛选再试试。');
  assert.equal(await page.locator('.toolbar').count(), 1, '无结果状态保留工具栏');
  assert.equal(await page.locator('.grade-table').count(), 0);
  await page.locator('.empty-action .btn').click();
  assert.equal(await page.locator('#grade-search').inputValue(), '');
  assert.equal(await page.locator('#filter-class').inputValue(), 'all');
  assert.equal(await page.locator('#filter-level').inputValue(), 'all');
  assert.equal((await tableIds(page)).length, 12);

  // 搜索清除按钮只清搜索，保留筛选
  await page.locator('#filter-class').selectOption('高一（3）班');
  await page.locator('#grade-search').fill('张');
  assert.equal((await tableIds(page)).length, 2, '张三、张敏都属于高一（3）班');
  await page.getByRole('button', { name: '清空搜索', exact: true }).click();
  assert.equal(await page.locator('#grade-search').inputValue(), '');
  assert.equal(await page.locator('#filter-class').inputValue(), '高一（3）班');
  assert.equal((await tableIds(page)).length, 6);
  await page.locator('.toolbar-clear').click();
  assert.equal(await page.locator('#filter-class').inputValue(), 'all');

  // 班级选项由数据去重派生并自然排序
  assert.deepEqual(await page.locator('#filter-class option').allInnerTexts(), ['全部班级', '高一（3）班', '高一（5）班', '高一（10）班']);

  // 等级筛选（按舍入后的总评）
  await page.locator('#filter-level').selectOption('excellent');
  assert.deepEqual(await tableIds(page), ['2026002', '2026005', '2026010']);
  await page.locator('#filter-class').selectOption('高一（3）班');
  assert.deepEqual(await tableIds(page), ['2026002', '2026005']);
  await page.locator('#filter-level').selectOption('all');
  await page.locator('#filter-class').selectOption('all');

  // 三种排序
  await page.locator('#sort-order').selectOption('total-desc');
  assert.deepEqual(await tableIds(page), ['2026010', '2026005', '2026002', '2026001', '2026013', '2026011', '2026003', '2026020', '2026006', '2026021', '2026004', '2026012']);
  await page.locator('#sort-order').selectOption('total-asc');
  assert.deepEqual(await tableIds(page), ['2026012', '2026004', '2026021', '2026006', '2026020', '2026003', '2026011', '2026013', '2026001', '2026002', '2026005', '2026010']);

  // 排序作用于全部结果；清空筛选时保留排序
  await page.locator('#sort-order').selectOption('total-desc');
  await page.locator('#filter-class').selectOption('高一（5）班');
  await page.locator('#grade-search').fill('王');
  assert.deepEqual(await tableIds(page), ['2026012']);
  await page.locator('.toolbar-clear').click();
  assert.equal(await page.locator('#sort-order').inputValue(), 'total-desc');
  assert.equal((await tableIds(page)).length, 12);
  assert.equal(await page.locator('.results-count').innerText(), '共 12 条');

  // 统计分析页：范围、三图数据、图表文本替代、无 NaN、无外网资源
  await page.locator('.site-nav a[href="#/analytics"]').click();
  await page.waitForTimeout(200);
  const scopeText = await page.locator('[data-testid="analytics-scope"]').evaluate((el) => el.textContent.replace(/\s+/g, ' ').trim());
  assert.equal(scopeText, '统计范围：全部 12 条成绩 · 3 个班级');
  assert.equal(clean(await page.locator('.grade-legend').innerText()), '优秀 3 人 · 25.0% 良好 3 人 · 25.0% 及格 4 人 · 33.3% 不及格 2 人 · 16.7%');
  assert.equal(await page.locator('.spectrum-seg').count(), 4);
  assert.deepEqual(await page.locator('.band-count').allInnerTexts(), ['2', '0', '4', '3', '3']);
  assert.deepEqual(await page.locator('.bands-ytick').allInnerTexts(), ['0', '1', '2', '3', '4']);
  assert.deepEqual(await page.locator('.cc-name').allInnerTexts(), ['高一（5）班', '高一（3）班', '高一（10）班']);
  assert.deepEqual(await page.locator('.cc-value').allInnerTexts(), ['80.9', '80.3', '70.8']);
  assert.ok(clean(await page.locator('.cc-ref-label').innerText()).includes('全体平均 78.9'));
  assert.equal(await page.locator('.cc-tick').allInnerTexts().then((ticks) => ticks.join(',')), '0,20,40,60,80,100');
  assert.equal(await page.locator('.chart-title').allInnerTexts().then((titles) => titles.join('|')), '等级分布|各班平均分对比|分数段分布');
  const srTables = (await page.locator('.chart-card .sr-only').allTextContents()).map(clean);
  assert.equal(srTables.length, 3);
  assert.ok(srTables[0].includes('优秀') && srTables[0].includes('3 人') && srTables[0].includes('不及格') && srTables[0].includes('2 人') && srTables[0].includes('16.7%'));
  assert.ok(srTables[1].includes('高一（5）班') && srTables[1].includes('80.9 分') && srTables[1].includes('全体平均分 78.9 分'));
  assert.ok(srTables[2].includes('60 以下') && srTables[2].includes('60–69.9') && srTables[2].includes('90–100') && srTables[2].includes('0 人'));
  assert.equal((await page.locator('body').innerText()).includes('NaN'), false);
  const resources = await page.evaluate(() => performance.getEntriesByType('resource').map((entry) => entry.name));
  assert.ok(resources.every((url) => url.startsWith(BASE) || url.startsWith('data:')), `不应有外网资源请求: ${resources.filter((url) => !url.startsWith(BASE))}`);
});

await test('T5 单一班级、班级筛选回退与删除最后一条', async (page) => {
  await seedStorage(
    page,
    makePayload([
      { studentId: '2026099', name: '林溪', className: '高一（7）班', usualScore: 84, finalScore: 86.5, remark: '' },
    ]),
  );
  // 84 × 30% + 86.5 × 70% = 25.2 + 60.55 = 85.75 → half-up 85.8
  assert.deepEqual(await readOverview(page), ['已录入人数=1', '平均分=85.8', '最高分=85.8', '不及格人数=0']);

  await page.locator('.site-nav a[href="#/analytics"]').click();
  await page.waitForTimeout(180);
  assert.equal(await page.locator('.chart-hint').innerText(), '再添加一个班级后即可横向对比。');
  assert.equal(await page.locator('.cc-name').count(), 1);
  assert.deepEqual(await page.locator('.cc-name').allInnerTexts(), ['高一（7）班']);
  assert.deepEqual(await page.locator('.cc-value').allInnerTexts(), ['85.8']);
  assert.equal(clean(await page.locator('.grade-legend').innerText()), '优秀 0 人 · 0.0% 良好 1 人 · 100.0% 及格 0 人 · 0.0% 不及格 0 人 · 0.0%');
  assert.deepEqual(await page.locator('.band-count').allInnerTexts(), ['0', '0', '0', '1', '0']);
  assert.ok(clean(await page.locator('.cc-ref-label').innerText()).includes('全体平均 85.8'));
  assert.deepEqual(await page.locator('.chart-card .sr-only table').count(), 3);

  // 回到成绩管理，新增第二个班级
  await page.locator('.site-nav a[href="#/grades"]').click();
  await page.waitForTimeout(100);
  await addRecord(page, { studentId: '2026100', name: '周舟', className: '高一（8）班', usualScore: '90', finalScore: '90', remark: '' });
  assert.deepEqual(await page.locator('#filter-class option').allInnerTexts(), ['全部班级', '高一（7）班', '高一（8）班']);

  // 选中的班级因删除而消失时自动回退到“全部班级”
  await page.locator('#filter-class').selectOption('高一（7）班');
  assert.deepEqual(await tableIds(page), ['2026099']);
  await page.getByRole('button', { name: '删除 林溪 的成绩' }).click();
  await page.getByRole('button', { name: '删除成绩' }).click();
  await waitDialogClosed(page);
  assert.equal(await page.locator('#filter-class').inputValue(), 'all', '班级筛选应自动回退');
  assert.deepEqual(await page.locator('#filter-class option').allInnerTexts(), ['全部班级', '高一（8）班']);
  assert.deepEqual(await tableIds(page), ['2026100']);

  // 删除最后一条：进入全局空状态，统计为 0 / — / — / 0，存储为空数组
  await page.getByRole('button', { name: '删除 周舟 的成绩' }).click();
  await page.getByRole('button', { name: '删除成绩' }).click();
  await waitDialogClosed(page);
  assert.equal(await page.locator('.empty-title').innerText(), '还没有成绩记录');
  assert.deepEqual(await readOverview(page), ['已录入人数=0', '平均分=—', '最高分=—', '不及格人数=0']);
  assert.deepEqual(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).records, STORAGE_KEY), []);
  await page.reload({ waitUntil: 'networkidle' });
  assert.equal(await page.locator('.empty-title').innerText(), '还没有成绩记录');

  await page.locator('.site-nav a[href="#/analytics"]').click();
  await page.waitForTimeout(120);
  assert.equal(await page.locator('.empty-title').innerText(), '还没有可以分析的数据');
  assert.equal(await page.locator('.chart-card').count(), 0);
  assert.equal((await page.locator('body').innerText()).includes('NaN'), false);
});

await test('T6 存储损坏与写入失败的保护', async (page) => {
  // 读取损坏数据：不白屏、不静默清空、不覆盖原文
  await page.evaluate((key) => localStorage.setItem(key, '{broken-json'), STORAGE_KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('.storage-banner').waitFor({ state: 'visible' });
  assert.ok((await page.locator('.storage-banner').innerText()).includes('无法解析'));
  assert.equal(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY), '{broken-json');
  assert.equal(await page.locator('h1').innerText(), '成绩管理');
  assert.deepEqual(await readOverview(page), ['已录入人数=0', '平均分=—', '最高分=—', '不及格人数=0']);

  // 读取失败期间不允许覆盖写入
  await openCreate(page);
  await fillForm(page, { studentId: '2026001', name: '张三', className: '高一（3）班', usualScore: '78', finalScore: '95', remark: '' });
  await page.getByRole('button', { name: '保存成绩' }).click();
  await page.locator('.form-submit-error').waitFor({ state: 'visible' });
  assert.ok((await page.locator('.form-submit-error').innerText()).includes('无法写入'));
  assert.equal(await dialog(page).count(), 1, '写入失败时弹窗保持打开');
  assert.equal(await page.locator('#grade-name').inputValue(), '张三', '写入失败时保留用户输入');
  assert.equal(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY), '{broken-json', '不得覆盖损坏的原始数据');
  await page.getByRole('button', { name: '取消' }).click();
  await waitDialogClosed(page);

  // 修复本地数据后点击“重试读取”恢复
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: STORAGE_KEY, value: makePayload([
    { studentId: '2026001', name: '张三', className: '高一（3）班', usualScore: 78, finalScore: 95, remark: '' },
  ]) });
  await page.getByRole('button', { name: '重试读取' }).click();
  await page.locator('.storage-banner').waitFor({ state: 'detached' });
  assert.deepEqual(await tableIds(page), ['2026001']);

  // 写入失败（配额/权限）：新增不得假装成功
  await page.evaluate(() => {
    window.__originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function setItemThatFails() {
      throw new DOMException('QuotaExceededError', 'QuotaExceededError');
    };
  });
  await openCreate(page);
  await fillForm(page, { studentId: '2026999', name: '新同学', className: '高一（3）班', usualScore: '88', finalScore: '92', remark: '写入失败时不能丢输入' });
  await page.getByRole('button', { name: '保存成绩' }).click();
  await page.locator('.form-submit-error').waitFor({ state: 'visible' });
  assert.ok((await page.locator('.form-submit-error').innerText()).includes('保存失败'));
  assert.equal(await dialog(page).count(), 1);
  assert.equal(await page.locator('#grade-studentId').inputValue(), '2026999');
  assert.equal(await page.locator('#grade-remark').inputValue(), '写入失败时不能丢输入');
  assert.deepEqual(await tableIds(page), ['2026001'], '写入失败时列表不得变化');
  assert.equal(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).records.length, STORAGE_KEY), 1);

  // 恢复存储后重试成功（提交锁已正确释放）
  await page.evaluate(() => { Storage.prototype.setItem = window.__originalSetItem; });
  await page.getByRole('button', { name: '保存成绩' }).click();
  await waitDialogClosed(page);
  assert.equal(await toastText(page), '已添加 新同学（2026999）的成绩');
  assert.deepEqual(await tableIds(page), ['2026001', '2026999']);
  assert.equal(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).records.length, STORAGE_KEY), 2);

  // 删除写入失败：弹窗保持并提示，记录不被移除
  await page.evaluate(() => {
    Storage.prototype.setItem = function setItemThatFails() {
      throw new DOMException('QuotaExceededError', 'QuotaExceededError');
    };
  });
  await page.getByRole('button', { name: '删除 新同学 的成绩' }).click();
  await page.getByRole('button', { name: '删除成绩' }).click();
  await page.locator('.confirm-modal-panel .form-submit-error').waitFor({ state: 'visible' });
  assert.ok((await page.locator('.confirm-modal-panel .form-submit-error').innerText()).includes('保存失败'));
  assert.equal(await dialog(page).count(), 1);
  assert.deepEqual(await tableIds(page), ['2026001', '2026999'], '删除写入失败时记录必须保留');
  await page.evaluate(() => { Storage.prototype.setItem = window.__originalSetItem; });
  await page.getByRole('button', { name: '删除成绩' }).click();
  await waitDialogClosed(page);
  assert.deepEqual(await tableIds(page), ['2026001']);
});

await test('T7 焦点管理、Tab 陷阱与无障碍属性', async (page) => {
  await seedStorage(page);

  // 键盘打开新增弹窗
  await page.locator('#grades-add-button').focus();
  await page.keyboard.press('Enter');
  await page.locator('#grade-form-title').waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'grade-studentId');
  assert.equal(await dialog(page).getAttribute('aria-modal'), 'true');
  assert.equal(await dialog(page).getAttribute('role'), 'dialog');

  // Shift+Tab：第一个输入框 → 顶部关闭按钮（前一个可聚焦元素）
  await page.keyboard.press('Shift+Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), '关闭弹窗');
  // 从首个可聚焦元素 Shift+Tab → 回绕到最后一个（保存成绩）
  await page.keyboard.press('Shift+Tab');
  assert.equal(clean(await page.evaluate(() => document.activeElement?.textContent)), '保存成绩');
  // 从最后一个 Tab → 回绕到第一个（关闭按钮）
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), '关闭弹窗');

  // 点击遮罩不关闭；Esc 关闭并把焦点还给触发按钮
  await page.mouse.click(10, 890);
  assert.equal(await dialog(page).count(), 1);
  await page.keyboard.press('Escape');
  await waitDialogClosed(page);
  await page.waitForTimeout(40);
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'grades-add-button');

  // 键盘打开编辑弹窗，检查标签、aria-required、noValidate
  const editButton = page.getByRole('button', { name: '编辑 张三 的成绩' });
  await editButton.focus();
  await page.keyboard.press('Enter');
  await page.locator('#grade-form-title').waitFor({ state: 'visible' });
  for (const field of ['studentId', 'name', 'className', 'usualScore', 'finalScore']) {
    assert.equal(await page.locator(`label[for="grade-${field}"]`).count(), 1, `${field} 需要显式 label`);
    assert.equal(await page.locator(`#grade-${field}`).getAttribute('aria-required'), 'true');
  }
  assert.equal(await page.locator('label[for="grade-remark"]').count(), 1);
  assert.equal(await page.locator('#grade-remark').getAttribute('aria-required'), null, '备注为选填');
  assert.equal(await page.locator('form.grade-form').getAttribute('novalidate') !== null, true);
  // 末尾按钮 Tab → 回绕到关闭按钮
  await page.getByRole('button', { name: '保存修改' }).focus();
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), '关闭弹窗');
  await page.keyboard.press('Escape');
  await waitDialogClosed(page);
  await page.waitForTimeout(40);
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), '编辑 张三 的成绩');

  // 删除确认：取消默认聚焦；Tab 陷阱；Esc 取消并归还焦点
  await page.getByRole('button', { name: '删除 张三 的成绩' }).click();
  await page.locator('#delete-dialog-title').waitFor({ state: 'visible' });
  await page.waitForTimeout(40);
  assert.equal(clean(await page.evaluate(() => document.activeElement?.textContent)), '取消');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), '关闭删除确认');
  await page.keyboard.press('Shift+Tab');
  assert.equal(clean(await page.evaluate(() => document.activeElement?.textContent)), '删除成绩');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), '关闭删除确认');
  await page.keyboard.press('Escape');
  await waitDialogClosed(page);
  await page.waitForTimeout(40);
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), '删除 张三 的成绩');

  // 导航与跳转链接
  assert.equal(await page.locator('.site-nav a[aria-current="page"]').innerText(), '成绩管理');
  assert.equal(await page.locator('.skip-link').getAttribute('href'), '#main-content');
  assert.equal(await page.locator('main#main-content').count(), 1);
  assert.equal(await page.locator('h1').count(), 1);
});

await test(
  'T7b prefers-reduced-motion 下关闭非必要动画',
  async (page) => {
    await seedStorage(page);
    await addRecord(page, { studentId: '2026999', name: '新同学', className: '高一（3）班', usualScore: '88', finalScore: '92', remark: '' });
    const rowAnimation = await page.locator('.grade-table tbody tr.is-new').evaluate((el) => getComputedStyle(el).animationName);
    assert.equal(rowAnimation, 'none', '新行高亮应为静态而非动画');
    await page.locator('.site-nav a[href="#/analytics"]').click();
    await page.waitForTimeout(160);
    for (const selector of ['.spectrum-seg', '.cc-bar', '.cc-value', '.band-bar']) {
      const names = await page.locator(selector).evaluateAll((elements) => elements.map((el) => getComputedStyle(el).animationName));
      assert.ok(names.length > 0, `${selector} 应存在`);
      assert.ok(names.every((name) => name === 'none'), `${selector} 在减少动效模式下应禁用动画`);
    }
    assert.equal(await page.locator('.band-bar').first().evaluate((el) => getComputedStyle(el).height !== '0px'), true);
  },
  { reducedMotion: 'reduce' },
);

/* T8：响应式、长内容与移动端弹窗（各自独立的视口上下文） */
{
  const name = 'T8 响应式布局、长内容与移动端弹窗';
  const cases = [
    { width: 1440, height: 900, mobile: false },
    { width: 1280, height: 800, mobile: false },
    { width: 1024, height: 768, mobile: false },
    { width: 768, height: 1024, mobile: false },
    { width: 390, height: 844, mobile: true },
    { width: 360, height: 844, mobile: true },
  ];
  const longPayload = makePayload([
    ...seedList,
    {
      studentId: 'A2026LONG000000000000000000001',
      name: '欧阳娜娜欧阳娜娜欧阳娜娜',
      className: '高一（特别长的班级名称测试班）',
      usualScore: 100,
      finalScore: 59.5,
      remark: '很长的备注内容'.repeat(18),
    },
  ]);
  let failure = null;
  try {
    for (const { width, height, mobile } of cases) {
      const { context, page, errors } = await newPage({
        viewport: { width, height },
        isMobile: mobile,
        hasTouch: mobile,
      });
      try {
        await page.goto(BASE + '/', { waitUntil: 'networkidle' });
        await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: STORAGE_KEY, value: longPayload });
        await page.reload({ waitUntil: 'networkidle' });

        for (const route of ['grades', 'analytics']) {
          await page.goto(`${BASE}/#/${route}`, { waitUntil: 'networkidle' });
          await page.waitForTimeout(160);
          const metrics = await page.evaluate(() => ({
            sw: document.documentElement.scrollWidth,
            cw: document.documentElement.clientWidth,
            bodySw: document.body.scrollWidth,
          }));
          assert.ok(metrics.sw <= metrics.cw + 1 && metrics.bodySw <= metrics.cw + 1, `${width}px ${route} 出现横向滚动: ${JSON.stringify(metrics)}`);

          if (route === 'grades') {
            const tableVisible = await page.locator('.table-wrap').evaluate((el) => el.getClientRects().length > 0);
            const cardsVisible = await page.locator('.grade-cards').evaluate((el) => el.getClientRects().length > 0);
            assert.equal(tableVisible, width >= 1024, `${width}px 表格显示规则`);
            assert.equal(cardsVisible, width < 1024, `${width}px 卡片列表显示规则`);
            const asideVisible = await page.locator('.margin-note').evaluate((el) => el.getClientRects().length > 0);
            const footerVisible = await page.locator('.margin-footer').evaluate((el) => el.getClientRects().length > 0);
            assert.equal(asideVisible, width >= 1280, `${width}px 页边笺显示规则`);
            assert.equal(footerVisible, width < 1280, `${width}px 页脚引文显示规则`);
            const columns = await page.locator('.overview-grid').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
            assert.equal(columns, width < 900 ? 2 : 4, `${width}px 概览列数`);
            assert.equal(await page.locator('.site-nav a').count(), 2, '两个页签始终可见');
            assert.equal(await page.locator('.site-nav a').first().isVisible(), true);
            assert.equal(await page.locator('.site-nav a').nth(1).isVisible(), true);
          } else {
            assert.equal(await page.locator('.chart-card').count(), 3);
            const cardRects = await page.locator('.chart-card').evaluateAll((els) =>
              els.map((el) => {
                const rect = el.getBoundingClientRect();
                return { left: rect.left, right: rect.right, width: rect.width };
              }),
            );
            assert.ok(cardRects.every((rect) => rect.left >= -0.5 && rect.right <= width + 0.5), `${width}px 图表卡片越界: ${JSON.stringify(cardRects)}`);
            const gridColumns = await page.locator('.analytics-grid').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
            assert.equal(gridColumns, width < 1024 ? 1 : 12, `${width}px 图表网格列数`);
            for (const selector of ['.band-xlabel', '.cc-value', '.legend-value', '.cc-ref-label', '.cc-name', '.bands-ytick']) {
              const outside = await page.locator(selector).evaluateAll((els) =>
                els
                  .map((el) => {
                    const rect = el.getBoundingClientRect();
                    const card = el.closest('.chart-card').getBoundingClientRect();
                    return {
                      text: el.textContent.trim(),
                      ok: rect.left >= card.left - 1 && rect.right <= card.right + 1,
                    };
                  })
                  .filter((item) => !item.ok),
              );
              assert.deepEqual(outside, [], `${width}px ${selector} 超出图表卡片`);
            }
          }
        }

        // 移动端弹窗：全屏纸张面板、底部按钮可达、删除确认不超出视口
        if (width <= 640) {
          await page.goto(`${BASE}/#/grades`, { waitUntil: 'networkidle' });
          await page.locator('#grades-add-button').click();
          await page.locator('#grade-form-title').waitFor({ state: 'visible' });
          await page.waitForTimeout(280);
          const rect = await dialog(page).evaluate((el) => {
            const box = el.getBoundingClientRect();
            return { x: box.x, y: box.y, w: box.width, h: box.height, sw: el.scrollWidth, cw: el.clientWidth, vw: window.innerWidth, vh: window.innerHeight };
          });
          assert.ok(rect.x >= -0.5 && rect.y >= -0.5 && rect.w <= rect.vw + 0.5 && rect.h <= rect.vh + 0.5, `${width}px 弹窗越界 ${JSON.stringify(rect)}`);
          const saveBox = await page.getByRole('button', { name: '保存成绩' }).boundingBox();
          assert.ok(saveBox && saveBox.y >= 0 && saveBox.y + saveBox.height <= height + 0.5, `${width}px 保存按钮不可触达`);
          await page.keyboard.press('Escape');
          await waitDialogClosed(page);

          await page.locator('.card-action--danger').first().click();
          await page.locator('#delete-dialog-title').waitFor({ state: 'visible' });
          await page.waitForTimeout(280);
          const confirmRect = await page.locator('.confirm-modal-panel').evaluate((el) => {
            const box = el.getBoundingClientRect();
            return { x: box.x, y: box.y, w: box.width, h: box.height, vw: window.innerWidth, vh: window.innerHeight };
          });
          assert.ok(confirmRect.x >= -0.5 && confirmRect.y >= -0.5 && confirmRect.w <= confirmRect.vw + 0.5 && confirmRect.y + confirmRect.h <= confirmRect.vh + 0.5, `${width}px 删除确认越界 ${JSON.stringify(confirmRect)}`);
          assert.equal(clean(await page.evaluate(() => document.activeElement?.textContent)), '取消');
          await page.keyboard.press('Escape');
          await waitDialogClosed(page);
        }

        assert.deepEqual(errors, [], `${width}px 控制台错误`);
        console.log(`      ${width}x${height} 无横向滚动，结构切换与弹窗可达性通过`);
      } finally {
        await context.close();
      }
    }
  } catch (error) {
    failure = error;
  }
  if (failure) {
    results.push({ name, ok: false, error: failure });
    console.error(`FAIL  ${name}\n      ${String(failure.message).split('\n').join('\n      ')}`);
  } else {
    results.push({ name, ok: true });
    console.log(`PASS  ${name}`);
  }
}

await browser.close();
await server.stop();

const failed = results.filter((result) => !result.ok);
console.log(`\nE2E: ${results.length - failed.length}/${results.length} passed`);
for (const result of failed) console.log(`  - FAILED: ${result.name}`);
process.exit(failed.length ? 1 : 0);
