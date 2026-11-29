import test from 'node:test'
import assert from 'node:assert/strict'

import setupE2E from '../e2eSetup'

const setup = setupE2E({
  tables: ['types', 'locations', 'clusters', 'users', 'refresh_tokens'],
})

test('types lifecycle', async () => {
  const admin = await setup.createUser({
    email: 'admin@example.com',
    roles: ['user', 'admin'],
  })
  const user = await setup.createUser({ email: 'user@example.com' })
  const wikipedia = 'https://en.wikipedia.org/wiki/Apple'
  const fruitipedia = 'http://www.fruitipedia.com/apple'
  const usda = 'https://plants.sc.egov.usda.gov/plant-profile/MADO2'

  const created = await setup.request('/types', {
    method: 'POST',
    body: {
      common_names: { en: ['Apple'] },
      urls: { wikipedia },
      edibility: '2',
    },
  })
  assert.equal(created.status, 200)
  const createdBody = created.body as {
    id: number
    pending: boolean
    urls: object
    common_names: Record<string, string[]>
  }
  assert.equal(createdBody.pending, true)
  assert.deepEqual(createdBody.common_names.en, ['Apple'])
  assert.deepEqual(createdBody.urls, { wikipedia })
  const appleId = createdBody.id
  const submittedType = await setup.request(`/types/${appleId}`, {
    headers: admin.authHeaders,
  })
  assert.equal((submittedType.body as { edibility: string }).edibility, '2')

  const nonAdminApproval = await setup.request('/types', {
    method: 'POST',
    body: { common_names: { en: ['Fig'] }, pending: false },
  })
  assert.equal(nonAdminApproval.status, 403)
  assert.deepEqual(nonAdminApproval.body, {
    error: 'Only admins can approve a type (pending: false)',
  })

  for (const badUrl of ['not a url', 'javascript:alert(1)']) {
    const invalid = await setup.request('/types', {
      method: 'POST',
      body: { common_names: { en: ['Bad'] }, urls: { wikipedia: badUrl } },
    })
    assert.equal(invalid.status, 400)
  }
  const badUsda = await setup.request('/types', {
    method: 'POST',
    body: {
      common_names: { en: ['Bad'] },
      urls: { usda: 'https://example.com/plant-profile/MADO2' },
    },
  })
  assert.equal(badUsda.status, 400)

  const approved = await setup.request('/types', {
    method: 'POST',
    body: { common_names: { en: ['Pear'] }, pending: false },
    headers: admin.authHeaders,
  })
  assert.equal(approved.status, 200)
  assert.equal((approved.body as { pending: boolean }).pending, false)
  const pearId = (approved.body as { id: number }).id

  const list = await setup.request('/types')
  assert.equal(list.status, 200)
  const names = (list.body as { common_names: Record<string, string[]> }[])
    .map((type) => type.common_names.en[0])
    .sort()
  assert.deepEqual(names, ['Apple', 'Pear'])
  assert.equal('edibility' in (list.body as object[])[0], false)

  const putPayload = { common_names: { en: ['Apple'] }, notes: 'Updated.' }
  for (const headers of [undefined, user.authHeaders]) {
    const forbidden = await setup.request(`/types/${appleId}`, {
      method: 'PUT',
      body: putPayload,
      headers,
    })
    assert.equal(forbidden.status, 403)
  }

  const edited = await setup.request(`/types/${appleId}`, {
    method: 'PUT',
    body: {
      common_names: { en: ['Apple', 'Orchard apple'], de: ['Apfel'] },
      scientific_names: ['Malus domestica'],
      categories: ['forager'],
      taxonomic_rank: 8,
      notes: 'Edible once cooked.',
      urls: { fruitipedia, usda },
      pending: false,
      edibility: '1',
    },
    headers: admin.authHeaders,
  })
  assert.equal(edited.status, 200)
  assert.equal((edited.body as { id: number }).id, appleId)
  assert.equal((edited.body as { pending: boolean }).pending, false)
  assert.equal((edited.body as { notes: string }).notes, 'Edible once cooked.')
  assert.equal((edited.body as { edibility: string }).edibility, '1')
  assert.deepEqual((edited.body as { urls: object }).urls, {
    fruitipedia,
    usda,
  })

  const partial = await setup.request(`/types/${appleId}`, {
    method: 'PUT',
    body: { taxonomic_rank: 9 },
    headers: admin.authHeaders,
  })
  assert.equal(partial.status, 200)
  const partialBody = partial.body as Record<string, unknown>
  assert.equal(partialBody.taxonomic_rank, 9)
  assert.deepEqual(partialBody.common_names, {
    en: ['Apple', 'Orchard apple'],
    de: ['Apfel'],
  })
  assert.deepEqual(partialBody.scientific_names, ['Malus domestica'])
  assert.deepEqual(partialBody.categories, ['forager'])
  assert.equal(partialBody.notes, 'Edible once cooked.')
  assert.deepEqual(partialBody.urls, { fruitipedia, usda })
  assert.equal(partialBody.edibility, '1')

  const invalidEdibility = await setup.request(`/types/${appleId}`, {
    method: 'PUT',
    body: { edibility: '0' },
    headers: admin.authHeaders,
  })
  assert.equal(invalidEdibility.status, 400)
  for (const edibility of ['2', '-1']) {
    const updatedEdibility = await setup.request(`/types/${appleId}`, {
      method: 'PUT',
      body: { edibility },
      headers: admin.authHeaders,
    })
    assert.equal(updatedEdibility.status, 200)
    assert.equal(
      (updatedEdibility.body as { edibility: string }).edibility,
      edibility,
    )
  }
  const clearedEdibility = await setup.request(`/types/${appleId}`, {
    method: 'PUT',
    body: { edibility: null },
    headers: admin.authHeaders,
  })
  assert.equal(clearedEdibility.status, 200)
  assert.equal(
    (clearedEdibility.body as { edibility: null }).edibility,
    null,
  )
  await setup.request(`/types/${appleId}`, {
    method: 'PUT',
    body: { edibility: '1' },
    headers: admin.authHeaders,
  })

  const cleared = await setup.request(`/types/${appleId}`, {
    method: 'PUT',
    body: { urls: {} },
    headers: admin.authHeaders,
  })
  assert.deepEqual((cleared.body as { urls: object }).urls, {})

  const missingPut = await setup.request('/types/9999', {
    method: 'PUT',
    body: { pending: false },
    headers: admin.authHeaders,
  })
  assert.equal(missingPut.status, 404)

  const asAdmin = await setup.request(`/types/${appleId}`, {
    headers: admin.authHeaders,
  })
  const asUser = await setup.request(`/types/${appleId}`, {
    headers: user.authHeaders,
  })
  const anonymous = await setup.request(`/types/${appleId}`)
  assert.equal(asAdmin.status, 200)
  assert.equal((asAdmin.body as { id: number }).id, appleId)
  assert.equal((asAdmin.body as { notes: string }).notes, 'Edible once cooked.')
  assert.equal((asAdmin.body as { edibility: string }).edibility, '1')
  assert.equal('notes' in (asUser.body as object), false)
  assert.equal('edibility' in (asUser.body as object), false)
  assert.equal('notes' in (anonymous.body as object), false)
  assert.equal('edibility' in (anonymous.body as object), false)

  const plum = await setup.db.types.add({ common_names: { en: ['Plum'] } })
  const only = await setup.db.locations.add({
    lat: 40,
    lng: -88,
    type_ids: [appleId],
  })
  const both = await setup.db.locations.add({
    lat: 40,
    lng: -88,
    type_ids: [appleId, pearId],
  })
  const insertCluster = (type_id: number, x: number, count: number) =>
    setup.db.none(
      "INSERT INTO clusters (geohash, muni, x, y, count, zoom, type_id) VALUES ('abc', false, ${x}, ${x}, ${count}, 5, ${type_id})",
      { type_id, x, count },
    )
  await insertCluster(appleId, 10, 1)
  await insertCluster(pearId, 40, 3)
  await insertCluster(plum.id, 0, 1)

  const mergeBody = { into_id: pearId }
  const anonymousMerge = await setup.request(`/types/${appleId}/merge`, {
    method: 'POST',
    body: mergeBody,
  })
  assert.equal(anonymousMerge.status, 403)
  const selfMerge = await setup.request(`/types/${appleId}/merge`, {
    method: 'POST',
    body: { into_id: appleId },
    headers: admin.authHeaders,
  })
  assert.equal(selfMerge.status, 400)
  const missingTarget = await setup.request(`/types/${appleId}/merge`, {
    method: 'POST',
    body: { into_id: 9999 },
    headers: admin.authHeaders,
  })
  assert.equal(missingTarget.status, 404)

  const anonymousDelete = await setup.request(`/types/${plum.id}`, {
    method: 'DELETE',
  })
  assert.equal(anonymousDelete.status, 403)
  const missingDelete = await setup.request('/types/9999', {
    method: 'DELETE',
    headers: admin.authHeaders,
  })
  assert.equal(missingDelete.status, 404)
  const usedDelete = await setup.request(`/types/${appleId}`, {
    method: 'DELETE',
    headers: admin.authHeaders,
  })
  assert.equal(usedDelete.status, 409)

  const merged = await setup.request(`/types/${appleId}/merge`, {
    method: 'POST',
    body: mergeBody,
    headers: admin.authHeaders,
  })
  assert.equal(merged.status, 200)
  assert.equal((merged.body as { id: number }).id, pearId)
  const rows = await setup.db.any<{ id: number; type_ids: number[] }>(
    'SELECT id, type_ids FROM locations ORDER BY id',
  )
  assert.deepEqual(rows, [
    { id: only.id, type_ids: [pearId] },
    { id: both.id, type_ids: [pearId] },
  ])
  const clusters = await setup.db.any<{
    type_id: number
    count: number
    x: number
  }>('SELECT type_id, count, x FROM clusters ORDER BY type_id')
  assert.deepEqual(clusters, [
    { type_id: pearId, count: 4, x: 32.5 },
    { type_id: plum.id, count: 1, x: 0 },
  ])
  assert.equal((await setup.request(`/types/${appleId}`)).status, 404)

  const deleted = await setup.request(`/types/${plum.id}`, {
    method: 'DELETE',
    headers: admin.authHeaders,
  })
  assert.equal(deleted.status, 204)
  assert.equal((await setup.request(`/types/${plum.id}`)).status, 404)

  const counts = await setup.request('/types/counts?bounds=-5,-5|5,5')
  assert.equal(counts.status, 200)
  assert.ok(Array.isArray(counts.body))
})
