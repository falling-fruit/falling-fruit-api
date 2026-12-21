import test from 'node:test'
import assert from 'node:assert/strict'

import { mercator_to_wgs84, wgs84_to_mercator } from '../src/projection'

test('mercator_to_wgs84 inverts wgs84_to_mercator', () => {
  const { x, y } = mercator_to_wgs84(wgs84_to_mercator({ x: -105, y: 39.7 }))
  assert.ok(Math.abs(x + 105) < 1e-9)
  assert.ok(Math.abs(y - 39.7) < 1e-9)
})
