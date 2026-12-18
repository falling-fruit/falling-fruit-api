import sqlModule from '../sql'
import { EARTH_CIRCUMFERENCE, MAX_GRID_ZOOM } from '../../projection'
import {
  gridcell_index_ranges,
  pad_mercator_box,
  snap_mercator_box,
} from '../../clustering'
import {
  bounds_to_mercator_box,
  gridcell_ranges_to_sql,
  mercator_box_to_envelopes_sql,
  mercator_box_to_sql,
  muni_to_sql,
  types_array_to_sql,
  types_to_sql,
  zoom_to_sql,
} from '../../sql_formatters'
import { parse_bounds } from '../../parsers/bounds'
import type { Protocol, Pgp } from '../types'
import type { Cluster, ListLocation } from '../../schemas/schemas'

const sql = sqlModule.mapPoints

export const LOCATIONS_PER_CELL = 15
export const LOCATIONS_ONLY_ZOOM = 19

type MapPointsParams = {
  bounds: string[]
  muni?: boolean
  types?: number[]
  zoom: number
}

type MapPointsResult = {
  locations: ListLocation[]
  clusters: Cluster[]
}

type Row = {
  kind: 'cluster' | 'location'
  id: number | null
  lng: number
  lat: number
  type_ids: number[] | null
  count: number
  in_list?: boolean | null
}

class MapPoints {
  db: Protocol

  constructor(db: Protocol, _pgp: Pgp) {
    this.db = db
  }

  async list(
    { bounds, muni = true, types = undefined, zoom }: MapPointsParams,
    user: { id: number } | null = null,
  ): Promise<MapPointsResult> {
    if (types && types.length === 0) {
      return { locations: [], clusters: [] }
    }
    const box = bounds_to_mercator_box(parse_bounds(bounds))
    const in_list = user
      ? `, exists (
          select 1
          from locations_routes
          join routes on routes.id = locations_routes.route_id
          where routes.user_id = ${parseInt(String(user.id))} and locations_routes.location_id = locations.id
        ) as in_list`
      : ', NULL::boolean AS in_list'
    const cells = gridcell_ranges_to_sql(gridcell_index_ranges(box, zoom))
    const common = { cells, in_list, zoom, per_cell: LOCATIONS_PER_CELL }

    let rows: Row[]
    if (zoom <= MAX_GRID_ZOOM) {
      rows = await this.db.any<Row>(sql.fromStoredClusters, {
        ...common,
        where: [
          zoom_to_sql(zoom),
          mercator_box_to_sql(pad_mercator_box(box, zoom)),
          muni_to_sql(muni),
          types_to_sql(types),
        ]
          .filter(Boolean)
          .join(' AND '),
        filters: [muni_to_sql(muni), types_array_to_sql(types)]
          .filter(Boolean)
          .map((filter) => ` AND ${filter}`)
          .join(''),
        circumference: EARTH_CIRCUMFERENCE,
      })
    } else {
      const padded = pad_mercator_box(snap_mercator_box(box, zoom), zoom)
      rows = await this.db.any<Row>(sql.fromLocations, {
        ...common,
        where: [
          'NOT hidden',
          mercator_box_to_envelopes_sql(padded, 'location'),
          muni_to_sql(muni),
          types_array_to_sql(types),
        ]
          .filter(Boolean)
          .join(' AND '),
      })
    }
    return {
      locations: rows
        .filter((row) => row.kind === 'location')
        .map((row) => ({
          id: row.id as number,
          lng: row.lng,
          lat: row.lat,
          type_ids: row.type_ids as number[],
          ...(user ? { in_list: Boolean(row.in_list) } : {}),
        })),
      clusters: rows
        .filter((row) => row.kind === 'cluster')
        .map((row) => ({ lng: row.lng, lat: row.lat, count: row.count })),
    }
  }
}

export default MapPoints
