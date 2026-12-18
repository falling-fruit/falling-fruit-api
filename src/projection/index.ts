import {
  EARTH_RADIUS,
  EARTH_CIRCUMFERENCE,
  MAX_LATITUDE,
  MAX_GRID_ZOOM,
} from './constants'
import type { Point } from '../parsers/point'

/**
 * Transform point from WGS84 to Web Mercator.
 *
 * @param point - Point (WGS84) with latitude in interval [-85.0511, 85.0511].
 * @param clip - Whether to clip out of bound latitude to interval.
 * @returns Point (Web Mercator).
 */
export function wgs84_to_mercator({ x, y }: Point, clip = false): Point {
  if (clip) {
    y = Math.sign(y) * Math.min(Math.abs(y), MAX_LATITUDE)
  }
  if (Math.abs(y) > MAX_LATITUDE) {
    throw Error(`Latitude not in the interval [-${MAX_LATITUDE}, ${MAX_LATITUDE}]`)
  }
  return {
    x: (x / 360) * EARTH_CIRCUMFERENCE,
    y: Math.log(Math.tan((y + 90) * (Math.PI / 360))) * EARTH_RADIUS,
  }
}

/**
 * Transform point from Web Mercator to WGS84.
 *
 * @param point - Point (Web Mercator).
 * @returns Point (WGS84).
 */
export function mercator_to_wgs84({ x, y }: Point): Point {
  return {
    x: (x / EARTH_CIRCUMFERENCE) * 360,
    y: (Math.atan(Math.sinh(y / EARTH_RADIUS)) * 180) / Math.PI,
  }
}

export { EARTH_RADIUS, EARTH_CIRCUMFERENCE, MAX_LATITUDE, MAX_GRID_ZOOM }
