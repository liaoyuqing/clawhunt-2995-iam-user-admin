import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

// 生产产物卫生检查：确认默认构建的 dist 不含演示验证码，也未打包 MSW worker 与 mock 授权逻辑。
// 用法：先 npm run build，再 node scripts/hygiene.mjs（结果可直接重定向到 docs/checks/hygiene.log）。
const DIST = 'dist';

async function collect(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await collect(full)));
    else if (entry.name.endsWith('.js')) files.push(full);
  }
  return files;
}

const fixture = await readFile('tests/fixtures/demo-totp.ts', 'utf8');
const match = /FIXTURE_TOTP\s*=\s*'([0-9]{6})'/.exec(fixture);
if (!match) throw new Error('未能从测试夹具解析演示验证码');
const code = match[1];

const files = await collect(DIST);
let bytes = 0;
const hits = { code: 0, worker: 0, setup: 0, stepUp: 0 };
for (const file of files) {
  const text = await readFile(file);
  bytes += text.byteLength;
  const body = text.toString('utf8');
  if (body.includes(code)) hits.code += 1;
  if (body.includes('mockServiceWorker')) hits.worker += 1;
  if (body.includes('setupWorker')) hits.setup += 1;
  if (body.includes('step_up_unavailable')) hits.stepUp += 1;
}

const lines = [
  '[hygiene] 默认 npm run build 的生产产物扫描（dist）',
  'dist JS 文件数: ' + files.length + '，合计字节: ' + bytes,
  '夹具 6 位验证码命中: ' + hits.code,
  'mockServiceWorker 命中: ' + hits.worker,
  'setupWorker 命中: ' + hits.setup,
  'step_up_unavailable 命中: ' + hits.stepUp,
  '结论: ' + (hits.code === 0 && hits.worker === 0 && hits.setup === 0 && hits.stepUp === 0
    ? '生产产物无演示验证码、无 MSW worker、无 mock 授权逻辑'
    : '存在残留，请检查构建配置'),
];
console.log(lines.join('\n'));
if (hits.code !== 0 || hits.worker !== 0 || hits.setup !== 0 || hits.stepUp !== 0) process.exitCode = 1;
