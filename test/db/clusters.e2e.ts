import test from 'node:test'
import assert from 'node:assert/strict'

import setupE2E from '../../test/e2eSetup'

const setup = setupE2E({ tables: ['clusters', 'locations'] })

type ClusterSnapshot = {
  geohash: string
  type_id: number
  muni: boolean
  zoom: number
  x: number
  y: number
  count: number
}

function snapshotClusters(): Promise<ClusterSnapshot[]> {
  return setup.db.any<ClusterSnapshot>(
    'SELECT geohash, type_id, muni, zoom, x, y, count FROM clusters ORDER BY geohash, type_id, muni',
  )
}

test('regenerate reproduces the incrementally built clusters', async () => {
  const points = [
    { lat: 40.1, lng: -88.2, type_ids: [1] },
    { lat: 40.1001, lng: -88.2001, type_ids: [1, 2] },
    { lat: 40.5, lng: -88.6, type_ids: [2] },
    { lat: -33.9, lng: 151.2, type_ids: [1] },
  ]
  for (const point of points) {
    const location = await setup.db.locations.add(point)
    await setup.db.clusters.increment(location)
  }
  const before = await snapshotClusters()
  assert.ok(before.length > 0)

  await setup.db.clusters.regenerate()

  const after = await snapshotClusters()
  assert.equal(after.length, before.length)
  after.forEach((cluster, i) => {
    const expected = before[i]
    assert.equal(cluster.geohash, expected.geohash)
    assert.equal(cluster.type_id, expected.type_id)
    assert.equal(cluster.muni, expected.muni)
    assert.equal(cluster.zoom, expected.zoom)
    assert.equal(cluster.count, expected.count)
    assert.ok(Math.abs(cluster.x - expected.x) <= 2)
    assert.ok(Math.abs(cluster.y - expected.y) <= 2)
  })
})
