import {
  MAX_GRID_ZOOM,
  EARTH_CIRCUMFERENCE,
  mercator_to_wgs84,
  wgs84_to_mercator,
} from './projection'
import type { MercatorBox } from './clustering'
import type { Point } from './parsers/point'

export function muni_to_sql(
  value: boolean | null | undefined,
): string | undefined {
  if (value === false) {
    return 'NOT muni'
  }
}

export function invasive_to_sql(
  value: boolean | null | undefined,
): string | undefined {
  if (value === true) {
    return 'invasive'
  }
}

export function ids_to_sql(
  value: number[] | null | undefined,
): string | undefined {
  if (value && value.length) {
    return `id IN (${value.join(',')})`
  }
}

export function types_to_sql(
  value: number[] | null | undefined,
): string | undefined {
  if (value && value.length) {
    return `type_id IN (${value.join(',')})`
  }
}

export function types_array_to_sql(
  value: number[] | null | undefined,
): string | undefined {
  if (value && value.length) {
    // Sorting shown to reduce db time 4x (?!). Requires intarray extension.
    return `type_ids && sort(ARRAY[${value.join(',')}])`
  }
}

/**
 * Convert bounding box to a PostGIS SQL condition on a geometry/geography column.
 *
 * @param bounds - Bounding box (WGS84).
 * @param geography - Name of the WGS84 geometry/geography column.
 * @param epsg - SRID of the envelope.
 * @returns SQL condition.
 */
export function bounds_to_geography_sql(
  bounds: Point[],
  geography: string,
  epsg = 4326,
): string {
  return (
    `${geography} && ST_MakeEnvelope(` +
    `${bounds[0].x}, ${bounds[0].y}, ${bounds[1].x}, ${bounds[1].y}, ${epsg})`
  )
}

/**
 * Convert bounding box to a SQL condition on `lng` and `lat` columns (WGS84).
 *
 * @param bounds - Bounding box (WGS84).
 * @returns SQL condition.
 */
export function bounds_to_lnglat_sql(bounds: Point[]): string {
  const operator = bounds[1].x > bounds[0].x ? 'AND' : 'OR'
  return (
    `(lng > ${bounds[0].x} ${operator} lng < ${bounds[1].x}) AND ` +
    `(lat > ${bounds[0].y} AND lat < ${bounds[1].y})`
  )
}

/**
 * Convert bounding box to a SQL condition on cached mercator `x` and `y` columns.
 *
 * @param bounds - Bounding box (WGS84), projected to Web Mercator here.
 * @returns SQL condition.
 */
export function bounds_to_mercator_sql(bounds: Point[]): string {
  const mercator = bounds.map((point) => wgs84_to_mercator(point, true))
  const operator = mercator[1].x > mercator[0].x ? 'AND' : 'OR'
  return (
    `(x > ${mercator[0].x} ${operator} x < ${mercator[1].x}) AND ` +
    `(y > ${mercator[0].y} AND y < ${mercator[1].y})`
  )
}

export function zoom_to_sql(value: string | number): string {
  const zoom = parseInt(String(value))
  if (zoom < 0 || zoom > MAX_GRID_ZOOM) {
    throw Error(`Zoom not in interval [0, ${MAX_GRID_ZOOM}]`)
  }
  return `zoom = ${zoom}`
}

export function bounds_to_mercator_box(bounds: Point[]): MercatorBox {
  const [sw, ne] = bounds.map((point) => wgs84_to_mercator(point, true))
  const half = EARTH_CIRCUMFERENCE / 2
  return {
    x:
      ne.x > sw.x
        ? [[sw.x, ne.x]]
        : [
            [sw.x, half],
            [-half, ne.x],
          ],
    y: [sw.y, ne.y],
  }
}

export function mercator_box_to_sql(box: MercatorBox): string {
  const x = box.x.map(([min, max]) => `(x > ${min} AND x < ${max})`)
  return `(${x.join(' OR ')}) AND (y > ${box.y[0]} AND y < ${box.y[1]})`
}

export function mercator_box_to_envelopes_sql(
  box: MercatorBox,
  geography: string,
  epsg = 4326,
): string {
  const min_lat = mercator_to_wgs84({ x: 0, y: box.y[0] }).y
  const max_lat = mercator_to_wgs84({ x: 0, y: box.y[1] }).y
  const envelopes = box.x.map(([min, max]) => {
    const min_lng = mercator_to_wgs84({ x: min, y: 0 }).x
    const max_lng = mercator_to_wgs84({ x: max, y: 0 }).x
    return `${geography}::geometry && ST_MakeEnvelope(${min_lng}, ${min_lat}, ${max_lng}, ${max_lat}, ${epsg})`
  })
  return `(${envelopes.join(' OR ')})`
}

export function gridcell_ranges_to_sql(ranges: {
  x: [number, number][]
  y: [number, number]
}): string {
  const x = ranges.x.map(([min, max]) => `xi BETWEEN ${min} AND ${max}`)
  return `(${x.join(' OR ')}) AND yi BETWEEN ${ranges.y[0]} AND ${ranges.y[1]}`
}
