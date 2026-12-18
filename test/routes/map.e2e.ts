import test from 'node:test'
import assert from 'node:assert/strict'

import setupE2E from '../e2eSetup'

const setup = setupE2E({
  tables: ['locations_routes', 'routes', 'clusters', 'locations', 'users', 'refresh_tokens'],
})

type Body = {
  locations: {
    id: number
    lat: number
    lng: number
    type_ids: number[]
    in_list?: boolean
  }[]
  clusters: { lat: number; lng: number; count: number }[]
}

async function addLocation(point: {
  lat: number
  lng: number
  type_ids: number[]
}) {
  const location = await setup.db.locations.add(point)
  await setup.db.clusters.increment(location)
  return location
}

async function getMap(query: string, headers: Record<string, string> = {}) {
  const result = await setup.request(`/map?${query}`, { headers })
  assert.equal(result.status, 200)
  return result.body as Body
}

test('GET /map returns Locations in sparse cells', async () => {
  await addLocation({ lat: 20, lng: 10, type_ids: [1] })
  await addLocation({ lat: -30, lng: 100, type_ids: [2] })

  const body = await getMap('bounds=-80,-170|80,170&zoom=2')

  assert.equal(body.locations.length, 2)
  assert.deepEqual(body.clusters, [])
})

test('GET /map filters by type', async () => {
  await addLocation({ lat: 20, lng: 10, type_ids: [1] })
  await addLocation({ lat: -30, lng: 100, type_ids: [2] })

  const body = await getMap('bounds=-80,-170|80,170&zoom=2&types=2')

  assert.equal(body.locations.length, 1)
  assert.deepEqual(body.locations[0].type_ids, [2])
})

test('GET /map clusters dense cells and keeps sparse ones as Locations', async () => {
  for (let i = 0; i < 40; i++) {
    await addLocation({ lat: 20 + i * 1e-5, lng: 10, type_ids: [1] })
  }
  await addLocation({ lat: -40, lng: 100, type_ids: [1] })

  const body = await getMap('bounds=-80,-170|80,170&zoom=2')

  assert.equal(body.clusters.length, 1)
  assert.equal(body.clusters[0].count, 40)
  assert.equal(body.locations.length, 1)
})

test('GET /map clusters dense cells at zoom levels finer than the stored ones', async () => {
  for (let i = 0; i < 40; i++) {
    await addLocation({ lat: 20 + i * 1e-6, lng: 10, type_ids: [1] })
  }
  await addLocation({ lat: 20.0009, lng: 10.0009, type_ids: [1] })

  const body = await getMap('bounds=19.999,9.999|20.001,10.001&zoom=17')

  assert.equal(body.clusters.length, 1)
  assert.equal(body.clusters[0].count, 40)
  assert.equal(body.locations.length, 1)
})

test('GET /map returns only Locations at zoom levels 19 and finer', async () => {
  for (let i = 0; i < 40; i++) {
    await addLocation({ lat: 20 + i * 1e-6, lng: 10, type_ids: [1] })
  }

  const body = await getMap('bounds=19.999,9.999|20.001,10.001&zoom=19')

  assert.equal(body.clusters.length, 0)
  assert.equal(body.locations.length, 40)
})

test('GET /map requires zoom', async () => {
  const result = await setup.request('/map?bounds=-80,-170|80,170')

  assert.equal(result.status, 400)
})

test('GET /map includes in_list for authenticated users', async () => {
  const user = await setup.createUser({ email: 'user@example.com' })
  const list = await setup.db.locationLists.addList(
    { name: 'Favorites' },
    { id: user.id },
  )
  const saved = await addLocation({ lat: 20, lng: 10, type_ids: [1] })
  await addLocation({ lat: -30, lng: 100, type_ids: [1] })
  await setup.db.locationLists.addLocationToList(saved.id, list.id)

  const anonymous = await getMap('bounds=-80,-170|80,170&zoom=2')
  assert.ok(anonymous.locations.every((location) => location.in_list === undefined))

  const body = await getMap('bounds=-80,-170|80,170&zoom=2', user.authHeaders)
  const byId = new Map(body.locations.map((location) => [location.id, location.in_list]))
  assert.equal(byId.size, 2)
  assert.equal(byId.get(saved.id), true)
})
