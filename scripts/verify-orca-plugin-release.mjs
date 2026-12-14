import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const checkCommitted = process.argv.includes('--check-committed');
const releaseRelPath = 'release/orca-plugin';
const releaseDir = path.join(repoRoot, releaseRelPath);

const MAX_PLUGIN_FILES = 2000;
const MAX_PLUGIN_TOTAL_BYTES = 50 * 1024 * 1024;

function fail(msg) {
  console.error(`[verify-orca-plugin-release] FAIL: ${msg}`);
  process.exit(1);
}

function hashPluginTreeV1(root) {
  const files = [];
  let totalBytes = 0;

  function walk(dir) {
    const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0
    );
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      const st = lstatSync(full);
      if (st.isSymbolicLink()) {
        fail(`Symlink not allowed in Orca plugin tree: ${path.relative(root, full)}`);
      }
      if (st.isDirectory()) {
        walk(full);
      } else if (st.isFile()) {
        totalBytes += st.size;
        files.push({ full, rel: path.relative(root, full).replaceAll('\\', '/'), size: st.size });
      }
    }
  }

  walk(root);
  if (files.length > MAX_PLUGIN_FILES) {
    fail(`File count ${files.length} exceeds Orca limit ${MAX_PLUGIN_FILES}`);
  }
  if (totalBytes > MAX_PLUGIN_TOTAL_BYTES) {
    fail(`Total bytes ${totalBytes} exceeds Orca limit ${MAX_PLUGIN_TOTAL_BYTES}`);
  }

  const hash = createHash('sha256');
  hash.update('orca-plugin-tree-v1\0');
  for (const file of files) {
    const nameLen = Buffer.allocUnsafe(8);
    nameLen.writeBigUInt64BE(BigInt(Buffer.byteLength(file.rel, 'utf8')));
    hash.update(nameLen);
    hash.update(file.rel, 'utf8');
    const sizeBuf = Buffer.allocUnsafe(8);
    sizeBuf.writeBigUInt64BE(BigInt(file.size));
    hash.update(sizeBuf);
    hash.update(readFileSync(file.full));
  }
  return { hash: hash.digest('hex'), fileCount: files.length, totalBytes };
}

function verifyPluginDirectory(dir, label) {
  if (!existsSync(dir)) {
    fail(`${label}: directory does not exist (${dir})`);
  }

  const manifestPath = path.join(dir, 'orca-plugin.json');
  if (!existsSync(manifestPath)) fail(`${label}: missing orca-plugin.json`);

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (manifest.manifestVersion !== 2) fail(`${label}: manifestVersion must be 2`);
  if (manifest.execution !== 'trusted-worker') fail(`${label}: execution must be trusted-worker`);
  if (manifest.id !== 'fleetcanvas' || String(manifest.id).startsWith('orca-')) {
    fail(`${label}: invalid id ${manifest.id}`);
  }
  if (manifest.publisher !== undefined) {
    fail(`${label}: deprecated publisher field must be omitted`);
  }
  if (manifest.license !== 'MIT') fail(`${label}: license must be MIT`);
  if (manifest.pluginApi !== 1) fail(`${label}: pluginApi must be 1`);

  const workerPath = path.join(dir, ...String(manifest.main).split('/'));
  if (!existsSync(workerPath) || !statSync(workerPath).isFile()) {
    fail(`${label}: declared main worker missing (${manifest.main})`);
  }
  const workerSource = readFileSync(workerPath, 'utf8');
  if (workerSource.length < 1000) {
    fail(`${label}: worker bundle unexpectedly tiny`);
  }
  if (/\/Users\/[a-zA-Z0-9_-]+\//.test(workerSource)) {
    fail(`${label}: personal absolute path leaked into worker bundle`);
  }

  for (const panel of manifest.contributes?.panels ?? []) {
    const panelPath = path.join(dir, ...String(panel.entry).split('/'));
    if (!existsSync(panelPath)) fail(`${label}: missing panel entry ${panel.entry}`);
    const html = readFileSync(panelPath, 'utf8');
    if (/https?:\/\/(?!127\.0\.0\.1)/i.test(html)) {
      fail(`${label}: panel.html references disallowed external URL`);
    }
  }

  const webIndex = path.join(dir, 'web', 'index.html');
  if (!existsSync(webIndex)) {
    fail(`${label}: missing self-contained web/index.html`);
  }
  const webHtml = readFileSync(webIndex, 'utf8');
  const assetRefs = [
    ...webHtml.matchAll(/(?:src|href)="(\/[^"]+\.(?:js|css))"/g)
  ].map((m) => m[1]);
  if (assetRefs.length === 0) {
    fail(`${label}: web/index.html has no built JS/CSS asset references`);
  }
  for (const ref of assetRefs) {
    const assetPath = path.join(dir, 'web', ref.replace(/^\/+/, ''));
    if (!existsSync(assetPath) || statSync(assetPath).size === 0) {
      fail(`${label}: referenced web asset missing or empty: ${ref}`);
    }
  }

  for (const reqFile of ['LICENSE', 'THIRD_PARTY_LICENSES.txt']) {
    const p = path.join(dir, reqFile);
    if (!existsSync(p) || statSync(p).size === 0) {
      fail(`${label}: missing or empty ${reqFile}`);
    }
  }

  const treeHash = hashPluginTreeV1(dir);
  console.log(
    `[verify-orca-plugin-release] OK (${label}): ${treeHash.fileCount} files, ${(treeHash.totalBytes / 1024).toFixed(1)} KiB, contentHash=${treeHash.hash}`
  );
  return { manifest, treeHash };
}

verifyPluginDirectory(releaseDir, 'working-tree release/orca-plugin');

if (checkCommitted) {
  const tempRoot = mkdtempSync(path.join(tmpdir(), 'fc-plugin-head-'));
  try {
    const tarPath = path.join(tempRoot, 'plugin.tar');
    execFileSync('git', ['archive', '--format=tar', '-o', tarPath, 'HEAD', releaseRelPath], {
      cwd: repoRoot,
      stdio: 'pipe'
    });
    execFileSync('tar', ['-xf', tarPath, '-C', tempRoot], { stdio: 'pipe' });
    const committedDir = path.join(tempRoot, releaseRelPath);
    const { treeHash } = verifyPluginDirectory(committedDir, 'git HEAD release/orca-plugin');
    const workingHash = hashPluginTreeV1(releaseDir).hash;
    if (treeHash.hash !== workingHash) {
      fail(
        `Working tree release/orca-plugin (${workingHash}) differs from committed HEAD (${treeHash.hash}). Rebuild and commit release/orca-plugin.`
      );
    }
    const headSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repoRoot, encoding: 'utf8' }).trim();
    console.log(
      `[verify-orca-plugin-release] Committed release-entry verified: commit=${headSha}, source.path="${releaseRelPath}", contentHash=${treeHash.hash}`
    );
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
}
