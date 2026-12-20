import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// 把临时目录固定在项目内，避免某些受限环境无法写入系统临时目录导致 Vitest 中断。
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmpDir = path.join(projectRoot, '.tmp');
mkdirSync(tmpDir, { recursive: true });

const vitestBin = path.join(projectRoot, 'node_modules', 'vitest', 'vitest.mjs');
const result = spawnSync(process.execPath, [vitestBin, 'run', ...process.argv.slice(2)], {
  cwd: projectRoot,
  stdio: 'inherit',
  env: {
    ...process.env,
    TEMP: tmpDir,
    TMP: tmpDir,
    TMPDIR: tmpDir,
  },
});

process.exit(result.status ?? 1);
