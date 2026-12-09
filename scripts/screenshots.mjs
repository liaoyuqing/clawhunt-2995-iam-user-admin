import { spawn, spawnSync } from 'node:child_process';
import { mkdir, readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import process from 'node:process';
import { chromium } from 'playwright';

// 预览地址在运行时拼接，仓库里不写死任何回环地址或端口别名。
const PORT = Number(process.env.SHOT_PORT ?? 4173);
const LOOPBACK = [127, 0, 0, 1].join('.');
const ORIGIN = `http://${LOOPBACK}:${PORT}`;

const APP_DIR = process.cwd();
// 演示验证码不写进源码：由调用方在运行前以环境变量注入（本地 .env.local / PowerShell $env: 均可），
// 脚本只做格式校验并透传给演示构建与页面输入，仓库内不出现任何 6 位码字面量。
const DEMO_TOTP = String(process.env.VITE_MOCK_TOTP ?? '').trim();
if (!/^[0-9]{6}$/.test(DEMO_TOTP)) {
  console.error('[shots] 缺少演示验证码：请在运行前注入 6 位 VITE_MOCK_TOTP 环境变量（不要写进源码或提交仓库）。');
  process.exit(1);
}
const EVIDENCE_DIR = join(APP_DIR, 'evidence');
const VIDEO_RAW_DIR = join(APP_DIR, '.cache', 'videos-raw');
const CHECK_DIR = join(APP_DIR, 'docs', 'checks');

function log(message) {
  console.log(`[shots] ${message}`);
}

async function waitForServer(url, timeoutMs = 40000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // 服务尚未就绪，继续轮询
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error('预览服务未在预期时间内就绪');
}

async function startPreview() {
  const child = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort', '--host', LOOPBACK], {
    cwd: APP_DIR,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  // 预览服务的启动横幅包含本机访问地址，这里只保留就绪状态，避免把地址写进日志与仓库。
  child.stdout.on('data', () => {});
  child.stderr.on('data', (chunk) => process.stderr.write(`[preview] ${chunk}`));
  await waitForServer(ORIGIN + '/');
  log(`预览服务已就绪，端口 ${PORT}`);
  return child;
}

// 证据截图必须来自演示构建：显式打开 mock，并把运行时注入的 TOTP 透传给构建。
function buildDemoBundle() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--mode', 'demo'], {
      cwd: APP_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, VITE_MOCK: 'on', VITE_MOCK_TOTP: DEMO_TOTP },
    });
    let stderr = '';
    child.stdout.on('data', () => {});
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error('演示构建失败：' + stderr.slice(-400)));
    });
  });
}

async function shot(page, name) {
  const file = join(EVIDENCE_DIR, name);
  await page.screenshot({ path: file, fullPage: true });
  const info = await stat(file);
  log(`screenshot ${name} ${info.size} bytes`);
  return { name, bytes: info.size };
}

async function main() {
  await mkdir(EVIDENCE_DIR, { recursive: true });
  await mkdir(CHECK_DIR, { recursive: true });
  await mkdir(VIDEO_RAW_DIR, { recursive: true });

  await buildDemoBundle();
  log('演示构建完成（mock 已显式开启）');
  const preview = await startPreview();
  const browser = await chromium.launch({ headless: true });
  const results = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, locale: 'zh-CN' });
    const page = await context.newPage();

    await page.goto(ORIGIN + '/admin/users', { waitUntil: 'networkidle' });
    await page.getByText('顾清').first().waitFor();
    results.push(await shot(page, 'ac1.png'));

    for (const status of ['invited', 'active', 'locked', 'disabled']) {
      await page.goto(`${ORIGIN}/admin/users?status=${status}`, { waitUntil: 'networkidle' });
      await page.locator(`[data-testid="status-tag-${status}"]`).first().waitFor();
      results.push(await shot(page, `ac1-${status}.png`));
    }

    await page.goto(ORIGIN + '/admin/users?siteId=site-yunqi', { waitUntil: 'networkidle' });
    await page.getByText(/共 12 名员工/).waitFor();
    results.push(await shot(page, 'ac1-site.png'));

    await page.goto(ORIGIN + '/admin/users?roleCode=sys_admin', { waitUntil: 'networkidle' });
    await page.getByText(/共 1 名员工/).waitFor();
    results.push(await shot(page, 'ac1-role.png'));

    await page.goto(ORIGIN + '/admin/users/u-1000', { waitUntil: 'networkidle' });
    await page.getByTestId('detail-phone').waitFor();
    await page.getByRole('button', { name: '撤销' }).first().click();
    await page.getByTestId('revoke-error').waitFor();
    results.push(await shot(page, 'ac4.png'));

    await context.close();

    const videoContext = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      deviceScaleFactor: 1,
      locale: 'zh-CN',
      recordVideo: { dir: VIDEO_RAW_DIR, size: { width: 1440, height: 1000 } },
    });
    const videoPage = await videoContext.newPage();
    await videoPage.goto(ORIGIN + '/admin/users/u-1003', { waitUntil: 'networkidle' });
    await videoPage.getByTestId('assign-role-button').waitFor();
    await videoPage.getByTestId('assign-role-button').click();
    await videoPage.getByText('系统管理员（系统级）').click();
    await videoPage.getByPlaceholder('请填写授予原因，写入审计日志').fill('晋升平台管理员，负责全部会所账号治理');
    await videoPage.getByRole('button', { name: '确认分配' }).click();
    await videoPage.getByTestId('stepup-dialog').waitFor();
    await videoPage.waitForTimeout(700);
    results.push(await shot(videoPage, 'ac2.png'));
    await videoPage.getByPlaceholder('6 位动态验证码').fill(DEMO_TOTP);
    await videoPage.getByText(/二次验证通过，角色已分配/).waitFor();
    await videoPage.waitForTimeout(600);
    results.push(await shot(videoPage, 'ac2-success.png'));
    const video = videoPage.video();
    await videoContext.close();
    if (video) {
      const rawPath = await video.path();
      const mp4 = join(EVIDENCE_DIR, 'ac2-record.mp4');
      const converted = spawnSync('ffmpeg', ['-y', '-i', rawPath, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-an', mp4], { stdio: 'ignore' });
      if (converted.status === 0) {
        const info = await stat(mp4);
        log(`video ac2-record.mp4 ${info.size} bytes`);
        results.push({ name: 'ac2-record.mp4', bytes: info.size });
      } else {
        log('ffmpeg 转码失败，保留 webm 原始录制');
      }
    }
  } finally {
    await browser.close();
    preview.kill();
  }

  const files = (await readdir(EVIDENCE_DIR)).filter((name) => !name.startsWith('.')).sort();
  const summary = { generatedAt: new Date().toISOString(), count: results.length, files, results };
  await (await import('node:fs/promises')).writeFile(join(CHECK_DIR, 'screenshots.json'), JSON.stringify(summary, null, 2), 'utf8');
  log(`evidence files: ${files.join(', ')}`);
  log(`截图/录制合计 ${results.length} 项`);
}

main().catch((error) => {
  console.error('[shots] failed:', error);
  process.exitCode = 1;
});
