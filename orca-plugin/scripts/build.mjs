import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(path.join(rootDir, 'dist'), { recursive: true });

await build({
  entryPoints: [path.join(rootDir, 'src/worker.ts')],
  outfile: path.join(rootDir, 'dist/worker.mjs'),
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
