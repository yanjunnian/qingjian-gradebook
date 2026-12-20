import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_PORT = 4173;

async function isReachable(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1200) });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * 为浏览器测试准备一个可访问的站点：
 * - 若设置了 E2E_BASE_URL（例如指向已启动的 dev server），直接复用；
 * - 否则在 4173 端口复用已运行的 preview，或自动启动 `vite preview` 并在退出时关闭。
 */
export async function ensurePreviewServer() {
  const explicit = process.env.E2E_BASE_URL;
  if (explicit) {
    const baseUrl = explicit.replace(/\/$/, '');
    if (!(await isReachable(baseUrl))) {
      throw new Error(`E2E_BASE_URL 指向的服务无法访问：${baseUrl}`);
    }
    return { baseUrl, started: false, stop: async () => {} };
  }

  const port = Number(process.env.E2E_PORT ?? DEFAULT_PORT);
  const baseUrl = `http://127.0.0.1:${port}`;
  if (await isReachable(baseUrl)) {
    return { baseUrl, started: false, stop: async () => {} };
  }

  const indexFile = path.join(projectRoot, 'dist', 'index.html');
  if (!existsSync(indexFile)) {
    throw new Error('未找到 dist/index.html，请先运行 npm run build 再执行浏览器测试。');
  }

  const viteBin = path.join(projectRoot, 'node_modules', 'vite', 'bin', 'vite.js');
  const child = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd: projectRoot, stdio: 'ignore', windowsHide: true },
  );

  let exited = false;
  let stopped = false;
  child.on('exit', () => {
    exited = true;
  });

  const stop = async () => {
    if (stopped) return;
    stopped = true;
    if (!exited) {
      try {
        child.kill();
      } catch {
        // 进程已结束，忽略。
      }
    }
  };
  process.once('exit', () => {
    try {
      if (!exited) child.kill();
    } catch {
      // 进程已结束，忽略。
    }
  });

  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (await isReachable(baseUrl)) return { baseUrl, started: true, stop };
    if (exited) break;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }

  await stop();
  throw new Error(`无法启动 vite preview（端口 ${port}）。请确认端口未被占用，或设置 E2E_BASE_URL 指向已启动的服务。`);
}

export function ensureArtifactsDir() {
  const dir = path.join(projectRoot, '.artifacts');
  mkdirSync(dir, { recursive: true });
  return dir;
}

export { projectRoot };
