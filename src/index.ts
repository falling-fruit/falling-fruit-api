import { Config } from './config'
import createDependencies from './dependencies'
import createApp from './app'

try {
  const config = Config()
  const { middleware, routes } = createDependencies(config)
  const app = createApp({
    middleware,
    routes,
    apiBase: config.apiBase,
    serveFolderPhotos: config.s3 == null,
  })

  // Start server
  app.listen(config.port, () => {
    console.log(`Ready for requests on http://localhost:${config.port}`)
  })
} catch (error) {
  console.error(error)
  process.exit(1)
}
