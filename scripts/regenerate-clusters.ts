import 'dotenv/config'
import makeDb from '../src/db'

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  throw new Error('DATABASE_URL must be set to regenerate clusters')
}

const db = makeDb(databaseUrl, false)

try {
  await db.clusters.regenerate()
  console.log('Regenerated clusters')
} finally {
  await db.$pool.end()
}
