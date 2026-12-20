import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { ensurePreviewServer } from './preview-server.mjs';

const require = createRequire(import.meta.url);
const axePath = require.resolve('axe-core/axe.min.js');
const server = await ensurePreviewServer();
const base = server.baseUrl;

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
if (!executablePath) {
  throw new Error('未找到可用的 Chromium / Edge / Chrome 可执行文件，可通过 E2E_BROWSER 指定。');
}

const records = [
  { studentId: '2026001', name: '张三', className: '高一（3）班', usualScore: 78, finalScore: 95, remark: '课堂上开始主动提问，期末复习节奏更稳。' },
  { studentId: '2026002', name: '李娜', className: '高一（3）班', usualScore: 90, finalScore: 90, remark: '' },
  { studentId: '2026003', name: '王浩', className: '高一（3）班', usualScore: 82, finalScore: 79, remark: '基础题较稳，计算题还需放慢检查。' },
  { studentId: '2026004', name: '张敏', className: '高一（3）班', usualScore: 62, finalScore: 59, remark: '已约定每周二中午一起梳理错题。' },
  { studentId: '2026010', name: '李四', className: '高一（5）班', usualScore: 100, finalScore: 100, remark: '满分。' },
  { studentId: '2026012', name: '王芳', className: '高一（5）班', usualScore: 55, finalScore: 58, remark: '' },
  { studentId: '2026021', name: '郑好', className: '高一（10）班', usualScore: 0, finalScore: 100, remark: '平时需坚持。' },
].map((record, index) => ({
  id: `a11y-${index + 1}`,
  ...record,
  createdAt: '2026-12-19T10:00:00.000Z',
  updatedAt: '2026-12-19T10:00:00.000Z',
}));
const payload = JSON.stringify({ version: 1, records });

const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] });
const failures = [];

async function audit(name, viewport, options, run) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    isMobile: options.mobile ?? false,
    hasTouch: options.mobile ?? false,
  });
  const page = await context.newPage();
  if (options.seed) {
    await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
      key: 'qingjian.gradebook.v1',
      value: payload,
    });
  }
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  if (run) await run(page);
  await page.addScriptTag({ path: axePath });
  const result = await page.evaluate(async () =>
    window.axe.run(document, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'],
      },
    }),
  );
  await context.close();

  if (result.violations.length === 0) {
    console.log(`PASS  ${name}（0 项违规）`);
    return;
  }
  failures.push(name);
  console.error(`FAIL  ${name}（${result.violations.length} 项违规）`);
  for (const violation of result.violations) {
    console.error(`  - [${violation.impact}] ${violation.id}: ${violation.help}（${violation.nodes.length} 个节点）`);
    for (const node of violation.nodes.slice(0, 5)) {
      console.error(`      ${node.target.join(' ')} :: ${violation.helpUrl}`);
    }
  }
}

const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };

try {
  await audit('空成绩簿 · 桌面', desktop, { seed: false }, null);
  await audit('成绩管理 · 桌面', desktop, { seed: true }, null);
  await audit('统计分析 · 桌面', desktop, { seed: true }, async (page) => {
    await page.locator('.site-nav a[href="#/analytics"]').click();
    await page.waitForTimeout(300);
  });
  await audit('录入弹窗（含校验错误）· 桌面', desktop, { seed: true }, async (page) => {
    await page.locator('#grades-add-button').click();
    await page.getByRole('button', { name: '保存成绩' }).click();
    await page.waitForTimeout(200);
  });
  await audit('删除确认弹窗 · 桌面', desktop, { seed: true }, async (page) => {
    await page.getByRole('button', { name: '删除 张三 的成绩' }).click();
    await page.waitForTimeout(250);
  });
  await audit('成绩管理卡片 · 移动端', mobile, { seed: true, mobile: true }, null);
  await audit('统计分析 · 移动端', mobile, { seed: true, mobile: true }, async (page) => {
    await page.locator('.site-nav a[href="#/analytics"]').click();
    await page.waitForTimeout(300);
  });
  await audit('录入弹窗 · 移动端', mobile, { seed: true, mobile: true }, async (page) => {
    await page.locator('#grades-add-button').click();
    await page.waitForTimeout(250);
  });
} finally {
  await browser.close();
  await server.stop();
}

if (failures.length > 0) {
  console.error(`\n无障碍审计未通过：${failures.length} 个场景存在违规。`);
  process.exit(1);
}
console.log('\n无障碍审计通过：所有场景 0 项 axe 违规（色值对比度另见 README 的人工核算说明）。');
