import 'dotenv/config'
import makeDb from '../src/db'
import {
  GoogleReverseGeocoder,
  OverQueryLimitError,
} from '../src/geocoding/GoogleReverseGeocoder'

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  throw new Error('DATABASE_URL must be set')
}

const apiKey = process.env.GOOGLE_GEOCODING_API_KEY
if (!apiKey) {
  throw new Error('GOOGLE_GEOCODING_API_KEY must be set')
}

const limit = Number(process.env.GEOCODE_LIMIT ?? '20')
if (!Number.isInteger(limit) || limit < 1) {
  throw new Error('GEOCODE_LIMIT must be a positive integer')
}

const db = makeDb(databaseUrl, false)
const geocoder = new GoogleReverseGeocoder(apiKey)

const timestamp = () => new Date().toISOString()

try {
  console.log(`${timestamp()} Started (limit ${limit})`)
  const pending = await db.locations.pendingReverseGeocoding(limit)
  const summary = { geocoded: 0, empty: 0, failed: 0, quotaExceeded: false }
  for (const { id, lat, lng } of pending) {
    let result
    try {
      result = await geocoder.reverseGeocode(lat, lng)
    } catch (error) {
      if (error instanceof OverQueryLimitError) {
        summary.quotaExceeded = true
        console.error(`Quota exceeded at location ${id}: ${error.message}`)
        break
      }
      summary.failed += 1
      console.error(`Failed location ${id}: ${(error as Error).message}`)
      continue
    }
    await db.locations.setReverseGeocode(id, result)
    if (result) {
      summary.geocoded += 1
      console.log(
        `${timestamp()} Geocoded location ${id} (${lat}, ${lng}): ${result.address}`,
      )
    } else {
      summary.empty += 1
      console.log(
        `${timestamp()} No result for location ${id} (${lat}, ${lng})`,
      )
    }
  }
  console.log(
    `${timestamp()} Finished ${JSON.stringify({ limit, ...summary })}`,
  )
  if (summary.quotaExceeded) {
    process.exitCode = 1
  }
} finally {
  await db.$pool.end()
}
