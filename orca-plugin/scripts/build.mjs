import { build } from 'esbuild';
import {
  chmodSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(pluginRoot, '..');
const webDistDir = path.join(repoRoot, 'web', 'dist');
const releaseDir = path.join(repoRoot, 'release', 'orca-plugin');

mkdirSync(path.join(pluginRoot, 'dist'), { recursive: true });

await build({
  entryPoints: [path.join(pluginRoot, 'src/worker.ts')],
  outfile: path.join(pluginRoot, 'dist/worker.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  // Keep bundle human-readable (non-minified) per Orca plugin listing policy
  minify: false,
  sourcemap: false,
  external: ['bufferutil', 'utf-8-validate'],
  banner: {
    js: [
      '// FleetCanvas Orca Plugin Worker (Manifest v2, unminified ESM bundle; source in orca-plugin/src/worker.ts)',
      "import { createRequire as __fcCreateRequire } from 'node:module';",
      'const require = __fcCreateRequire(import.meta.url);'
    ].join('\n')
  }
});

console.log('Built orca-plugin/dist/worker.mjs');

function collectThirdPartyNotices() {
  const sections = [
    'FleetCanvas — Third-Party Open Source Notices',
    '==============================================',
    '',
    'This self-contained Orca plugin distribution bundles or includes the following third-party open-source packages:',
    ''
  ];

  const targets = [
    { pkg: 'ws', from: path.join(repoRoot, 'bridge', 'package.json') },
    { pkg: 'zod', from: path.join(repoRoot, 'bridge', 'package.json') },
    { pkg: 'react', from: path.join(repoRoot, 'web', 'package.json') },
    { pkg: 'react-dom', from: path.join(repoRoot, 'web', 'package.json') },
    { pkg: '@xyflow/react', from: path.join(repoRoot, 'web', 'package.json') },
    { pkg: 'framer-motion', from: path.join(repoRoot, 'web', 'package.json') },
    { pkg: 'lucide-react', from: path.join(repoRoot, 'web', 'package.json') }
  ];

  for (const target of targets) {
    try {
      const req = createRequire(target.from);
      const pkgJsonPath = req.resolve(`${target.pkg}/package.json`);
      const pkgDir = path.dirname(pkgJsonPath);
      const pkgMeta = JSON.parse(readFileSync(pkgJsonPath, 'utf8'));
      const licenseFile = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'license', 'LICENCE']
        .map((f) => path.join(pkgDir, f))
        .find((p) => existsSync(p));
      const licenseText = licenseFile
        ? readFileSync(licenseFile, 'utf8').trim()
        : `License: ${pkgMeta.license ?? 'See upstream package'}`;

      const repoUrl =
        typeof pkgMeta.repository === 'string'
          ? pkgMeta.repository
          : (pkgMeta.repository?.url ?? pkgMeta.homepage ?? '');

      sections.push(`--------------------------------------------------------------------------------`);
      sections.push(`Package : ${pkgMeta.name ?? target.pkg}@${pkgMeta.version ?? 'unknown'}`);
      sections.push(`License : ${pkgMeta.license ?? 'MIT'}`);
      if (repoUrl) {
        sections.push(`Source  : ${repoUrl}`);
      }
      sections.push('');
      sections.push(licenseText);
      sections.push('');
    } catch {
      sections.push(`--------------------------------------------------------------------------------`);
      sections.push(`Package : ${target.pkg}`);
      sections.push(`License : MIT (see upstream repository)`);
      sections.push('');
    }
  }

  return `${sections.join('\n').trim()}\n`;
}

// Assemble self-contained release/orca-plugin/ directory for Orca catalog/store installation
if (!existsSync(path.join(webDistDir, 'index.html'))) {
  console.error(
    `Missing built web assets at ${webDistDir}. Build @fleetcanvas/web before @fleetcanvas/orca-plugin.`
  );
  process.exit(1);
}

rmSync(releaseDir, { recursive: true, force: true });
mkdirSync(path.join(releaseDir, 'dist'), { recursive: true });
mkdirSync(path.join(releaseDir, 'web'), { recursive: true });

copyFileSync(
  path.join(pluginRoot, 'orca-plugin.json'),
  path.join(releaseDir, 'orca-plugin.json')
);
copyFileSync(path.join(pluginRoot, 'panel.html'), path.join(releaseDir, 'panel.html'));
copyFileSync(
  path.join(pluginRoot, 'dist', 'worker.mjs'),
  path.join(releaseDir, 'dist', 'worker.mjs')
);
cpSync(webDistDir, path.join(releaseDir, 'web'), { recursive: true });
const releaseLicense = path.join(releaseDir, 'LICENSE');
copyFileSync(path.join(repoRoot, 'LICENSE'), releaseLicense);
chmodSync(releaseLicense, 0o644);
writeFileSync(
  path.join(releaseDir, 'THIRD_PARTY_LICENSES.txt'),
  collectThirdPartyNotices(),
  'utf8'
);

console.log('Assembled self-contained release/orca-plugin/');
