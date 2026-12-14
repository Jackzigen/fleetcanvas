import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const bridgeRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(bridgeRoot, '..');
const webDistDir = path.join(repoRoot, 'web', 'dist');
const bridgeDistDir = path.join(bridgeRoot, 'dist');
const targetWebDir = path.join(bridgeDistDir, 'web');
const binFile = path.join(bridgeDistDir, 'bin.js');

const requireWeb = process.argv.includes('--require-web');

if (existsSync(binFile)) {
  chmodSync(binFile, 0o755);
}

const rootReadme = path.join(repoRoot, 'README.md');
const rootLicense = path.join(repoRoot, 'LICENSE');

if (existsSync(rootReadme)) {
  copyFileSync(rootReadme, path.join(bridgeRoot, 'README.md'));
}
if (existsSync(rootLicense)) {
  const targetLicense = path.join(bridgeRoot, 'LICENSE');
  copyFileSync(rootLicense, targetLicense);
  chmodSync(targetLicense, 0o644);
}

if (existsSync(path.join(webDistDir, 'index.html'))) {
  rmSync(targetWebDir, { recursive: true, force: true });
  mkdirSync(targetWebDir, { recursive: true });
  cpSync(webDistDir, targetWebDir, { recursive: true });
  console.log('Synced web/dist -> bridge/dist/web');
} else if (requireWeb) {
  console.error(
    `Missing built web assets at ${webDistDir}. Run "pnpm --filter @fleetcanvas/web build" first.`
  );
  process.exit(1);
} else {
  console.log('Skipped web asset sync (web/dist not built yet)');
}
