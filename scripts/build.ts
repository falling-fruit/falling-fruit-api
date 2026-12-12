import { build } from 'esbuild'
import { cp, rm, rename } from 'node:fs/promises'

await rm('_build', { recursive: true, force: true })

await build({
  entryPoints: ['src/index.ts'],
  outfile: '_build/index.js',
  bundle: true,
  packages: 'external',
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: true,
})

await cp('src/db/sql', '_build', {
  recursive: true,
  filter: (src) => !src.endsWith('.ts'),
})

await rm('build', { recursive: true, force: true })
await rename('_build', 'build')
