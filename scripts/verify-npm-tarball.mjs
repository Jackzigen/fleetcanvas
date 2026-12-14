import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync, symlinkSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bridgeDir = path.join(repoRoot, 'bridge');

function fail(msg) {
  console.error(`[verify-npm-tarball] FAIL: ${msg}`);
  process.exit(1);
}

const workDir = mkdtempSync(path.join(tmpdir(), 'fc-npm-smoke-'));

try {
  // 1. Pack fleetcanvas tarball into isolated temp directory
  const packDir = path.join(workDir, 'pack');
  mkdirSync(packDir, { recursive: true });
  execFileSync('pnpm', ['pack', '--pack-destination', packDir], {
    cwd: bridgeDir,
    stdio: 'pipe'
  });

  const tgzFiles = readdirSync(packDir).filter((f) => f.endsWith('.tgz'));
  if (tgzFiles.length !== 1) {
    fail(`Expected 1 tarball in ${packDir}, found ${tgzFiles.length}`);
  }
  const tgzPath = path.join(packDir, tgzFiles[0]);

  // 2. Inspect tarball file list
  const tarEntries = execFileSync('tar', ['-tzf', tgzPath], { encoding: 'utf8' })
    .split(/\r?\n/)
    .filter(Boolean);

  const requiredFiles = [
    'package/package.json',
    'package/dist/bin.js',
    'package/dist/index.js',
    'package/dist/web/index.html',
    'package/README.md',
    'package/LICENSE'
  ];
  for (const req of requiredFiles) {
    if (!tarEntries.includes(req)) {
      fail(`Tarball missing required file: ${req}`);
    }
  }
  const hasJsAsset = tarEntries.some((e) => /^package\/dist\/web\/assets\/.+\.js$/.test(e));
  const hasCssAsset = tarEntries.some((e) => /^package\/dist\/web\/assets\/.+\.css$/.test(e));
  if (!hasJsAsset || !hasCssAsset) {
    fail('Tarball missing compiled web JS/CSS assets under package/dist/web/assets/');
  }

  console.log(`[verify-npm-tarball] Tarball contents verified (${tarEntries.length} files).`);

  // 3. Unpack completely outside the monorepo and install runtime dependencies (or symlink node_modules from workspace)
  const installDir = path.join(workDir, 'installed-outside-repo');
  mkdirSync(installDir, { recursive: true });
  execFileSync('tar', ['-xzf', tgzPath, '-C', installDir], { stdio: 'pipe' });

  const pkgDir = path.join(installDir, 'package');
  // Link runtime dependencies (ws, zod) so smoke test runs fully offline without hitting registry
  const bridgeNodeModules = path.join(bridgeDir, 'node_modules');
  const targetNodeModules = path.join(pkgDir, 'node_modules');
  mkdirSync(targetNodeModules, { recursive: true });
  for (const dep of ['ws', 'zod']) {
    const depSrc = path.join(bridgeNodeModules, dep);
    if (!existsSync(depSrc)) {
      fail(`Missing runtime dependency ${dep} in ${bridgeNodeModules}`);
    }
    symlinkSync(depSrc, path.join(targetNodeModules, dep));
  }

  // Simulate npm Unix bin symlink: .bin/fleetcanvas -> ../package/dist/bin.js
  const binDir = path.join(installDir, '.bin');
  mkdirSync(binDir, { recursive: true });
  const binLink = path.join(binDir, 'fleetcanvas');
  symlinkSync(path.join(pkgDir, 'dist', 'bin.js'), binLink);

  // 4. Verify symlink execution prints version cleanly (Blocker 1 regression)
  const versionOut = execFileSync(binLink, ['--version'], {
    cwd: installDir,
    encoding: 'utf8'
  }).trim();
  if (versionOut !== 'fleetcanvas 0.1.0') {
    fail(`Unexpected symlink --version output: ${JSON.stringify(versionOut)}`);
  }

  // 5. Launch symlink binary in --demo mode on ephemeral port & verify full HTML + JS + CSS assets (Blocker 2 regression)
  const child = spawn(binLink, ['--demo', '--no-open', '--port', '0'], {
    cwd: installDir,
    stdio: ['ignore', 'pipe', 'pipe']
  });

  try {
    const boundUrl = await new Promise((resolve, reject) => {
      let stdout = '';
      let stderr = '';
      const timer = setTimeout(() => {
        reject(new Error(`Timed out waiting for bridge startup.\nstdout:\n${stdout}\nstderr:\n${stderr}`));
      }, 10_000);

      child.stdout.on('data', (chunk) => {
        stdout += chunk.toString('utf8');
        const match = stdout.match(/http:\/\/127\.0\.0\.1:\d+/);
        if (match) {
          clearTimeout(timer);
          resolve(match[0]);
        }
      });
      child.stderr.on('data', (chunk) => {
        stderr += chunk.toString('utf8');
      });
      child.once('exit', (code) => {
        clearTimeout(timer);
        reject(new Error(`Bridge exited early with code ${code}.\nstdout:\n${stdout}\nstderr:\n${stderr}`));
      });
    });

    const homeRes = await fetch(`${boundUrl}/`);
    if (homeRes.status !== 200) {
      fail(`GET / returned HTTP ${homeRes.status}`);
    }
    const homeHtml = await homeRes.text();
    if (!homeHtml.includes('id="root"') || homeHtml.includes('请先构建前端')) {
      fail('GET / served fallback diagnostic page instead of bundled React canvas!');
    }
    if (!homeHtml.includes('meta name="fleetcanvas-token"')) {
      fail('GET / missing injected fleetcanvas-token meta tag');
    }

    const refs = [...homeHtml.matchAll(/(?:src|href)="(\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
    if (refs.length === 0) {
      fail('GET / HTML contains no JS/CSS asset links');
    }
    for (const ref of refs) {
      const assetRes = await fetch(`${boundUrl}${ref}`);
      if (assetRes.status !== 200) {
        fail(`GET ${ref} returned HTTP ${assetRes.status}`);
      }
      const text = await assetRes.text();
      if (text.length === 0) {
        fail(`GET ${ref} returned empty body`);
      }
    }

    console.log(
      `[verify-npm-tarball] Out-of-repo tarball smoke test PASSED (${boundUrl}, ${refs.length} JS/CSS assets verified).`
    );
  } finally {
    child.kill('SIGTERM');
    await new Promise((resolve) => {
      child.once('exit', () => resolve());
      setTimeout(() => {
        child.kill('SIGKILL');
        resolve();
      }, 2000);
    });
  }
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
