import { build } from 'esbuild'
import { cp, rm } from 'node:fs/promises'

await rm('build', { recursive: true, force: true })

await build({
  entryPoints: ['src/index.ts'],
  outfile: 'build/index.js',
  bundle: true,
  packages: 'external',
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: true,
})

await cp('src/db/sql', 'build', {
  recursive: true,
  filter: (src) => !src.endsWith('.ts'),
})
