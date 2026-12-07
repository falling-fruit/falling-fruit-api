import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import { build } from 'esbuild'
import pgPromise from 'pg-promise'

import sql from '../src/db/sql'

const sqlDirectory = fileURLToPath(new URL('../src/db/sql/', import.meta.url))

test('imported SQL matches the previous QueryFile registry', () => {
  const expected: Record<string, Record<string, string>> = {}

  for (const directory of readdirSync(sqlDirectory, { withFileTypes: true })) {
    if (!directory.isDirectory()) continue
    const set: Record<string, string> = {}
    for (const file of readdirSync(path.join(sqlDirectory, directory.name))) {
      if (!file.endsWith('.sql')) continue
      const key = pgPromise.utils.camelizeVar(path.basename(file, '.sql'))
      const query = new pgPromise.QueryFile(path.join(sqlDirectory, directory.name, file), { minify: true })
      set[key] = pgPromise.as.format(query)
    }
    if (Object.keys(set).length) {
      expected[pgPromise.utils.camelizeVar(directory.name)] = set
    }
  }

  assert.deepEqual(sql, expected)
})

test('esbuild embeds the SQL registry using the text loader', async () => {
  const result = await build({
    entryPoints: [path.join(sqlDirectory, 'index.ts')],
    bundle: true,
    format: 'cjs',
    platform: 'node',
    packages: 'external',
    loader: { '.sql': 'text' },
    write: false,
  })

  const module: { exports: { default?: typeof sql } } = { exports: {} }
  runInNewContext(result.outputFiles[0].text, {
    module,
    exports: module.exports,
    require: createRequire(import.meta.url),
  })

  assert.ok(module.exports.default)
  for (const [setName, queries] of Object.entries(sql)) {
    for (const [name, query] of Object.entries(queries)) {
      assert.equal(module.exports.default[setName][name], query, `${setName}.${name}`)
    }
  }
})
