import makeRouter from './makeRouter'
import type { Services } from './services'
import { z } from '../schemas/registry'
import { MapPoints } from '../schemas/schemas'
import { intQuery } from '../schemas/query'
import { boundsParam, muniParam, typesParam } from '../schemas/parameters'
import { LOCATIONS_ONLY_ZOOM } from '../db/repos/mapPoints'

const MAX_LOCATIONS = 5000

export default function ({ db, auth }: Services) {
  const { router, get } = makeRouter()

  get(
    {
      path: '/map',
      summary: 'Fetch Locations and Clusters together.',
      description:
        'Returns individual Locations in grid cells that hold few of them and a Cluster for each denser cell, for the grid at the given `zoom`. A cell is shown as Locations if it holds at most 15 of them, otherwise as a Cluster, regardless of `bounds`, so panning never changes how a cell is shown. At zoom 19 and finer only Locations are returned, up to 5000. Cluster counts follow the rules of `/clusters` at coarse zoom levels (Locations with multiple Types are counted once per Type) and count Locations at fine zoom levels.',
      tags: ['Map'],
      security: [{ key: [] }, { key: [], token: [] }],
      request: {
        query: z.object({
          bounds: boundsParam,
          muni: muniParam,
          types: typesParam,
          zoom: intQuery(z.number().int().min(0).max(23)).openapi({
            param: { name: 'zoom', in: 'query', required: true },
            description:
              'Grid zoom level, where the world is divided into a 2<sup>zoom</sup> x 2<sup>zoom</sup> grid.',
          }),
        }),
      },
      responses: {
        '200': { description: 'Success', schema: MapPoints },
      },
    },
    auth.optional,
    async (req, user) => {
      if (req.query.zoom >= LOCATIONS_ONLY_ZOOM) {
        const { bounds, muni, types } = req.query
        const locations = await db.locations.list(
          { bounds, muni, types, limit: MAX_LOCATIONS },
          user,
        )
        return { locations, clusters: [] }
      }
      return db.mapPoints.list(req.query, user)
    },
  )

  return router
}
