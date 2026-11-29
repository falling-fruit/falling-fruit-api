import sqlModule from '../sql'
import { MAX_GRID_ZOOM } from '../../projection'
import {
  bounds_to_lnglat_sql,
  bounds_to_mercator_sql,
  muni_to_sql,
} from '../../sql_formatters'
import Type from '../../mappers/type'
import { parse_bounds } from '../../parsers/bounds'
import type { Protocol, Pgp } from '../types'
import type { default as TypesRow } from '../generated/public/Types'
import type {
  SubmitType,
  Type as ApiType,
  TypeCount,
} from '../../schemas/schemas'

const sql = sqlModule.types

type TypeRow = Parameters<typeof Type.fromRow>[0]

type TypeColumn = Extract<keyof TypesRow, string>

class Types {
  db: Protocol
  pgp: Pgp
  default_names: TypeColumn[]

  constructor(db: Protocol, pgp: Pgp) {
    this.db = db
    this.pgp = pgp
    this.default_names = ['en_name', 'scientific_name']
  }

  async nameColumns(): Promise<TypeColumn[]> {
    const result = await this.db.any<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'types'`,
    )
    return result
      .map((row) => row.column_name)
      .filter((key) => key.endsWith('_name')) as TypeColumn[]
  }

  async add(
    obj: Partial<SubmitType> & Record<string, unknown>,
  ): Promise<ApiType> {
    const nameColumns = await this.nameColumns()
    const values = Type.toRow(obj, {
      nameColumns,
      defaultNames: this.default_names,
    })
    const type = await this.db.one<TypeRow>(sql.add, values)
    return Type.fromRow(type)
  }

  async edit(
    id: number | string,
    obj: Partial<SubmitType> & Record<string, unknown>,
  ): Promise<
    (ApiType & { notes?: string | null; edibility?: string | null }) | null
  > {
    const typeId = parseInt(String(id))
    const oldRow = await this.db.oneOrNone<TypeRow>(sql.show, { id: typeId })
    if (!oldRow) {
      return null
    }
    const old = Type.fromRow(oldRow, {
      includeNotes: true,
      includeEdibility: true,
    })
    const nameColumns = await this.nameColumns()
    const values = Type.toRow(
      { ...old, ...obj },
      { nameColumns, defaultNames: this.default_names },
    )
    const type = await this.db.one<TypeRow>(sql.edit, {
      ...values,
      id: typeId,
    })
    return Type.fromRow(type, {
      includeNotes: true,
      includeEdibility: true,
    })
  }

  async delete(
    id: number | string,
  ): Promise<'deleted' | 'not_found' | 'in_use'> {
    const values = { id: parseInt(String(id)) }
    return this.db.tx(async (t) => {
      const found = await t.oneOrNone<{ id: number }>(
        'SELECT id FROM types WHERE id = ${id}',
        values,
      )
      if (!found) {
        return 'not_found'
      }
      const used = await t.one<{ used: boolean }>(
        'SELECT EXISTS (SELECT 1 FROM locations WHERE type_ids @> ARRAY[${id}::integer]) AS used',
        values,
      )
      if (used.used) {
        return 'in_use'
      }
      await t.none('DELETE FROM clusters WHERE type_id = ${id}', values)
      await t.none('UPDATE invasives SET type_id = NULL WHERE type_id = ${id}', values)
      await t.none(
        'UPDATE types SET parent_id = (SELECT parent_id FROM types WHERE id = ${id}) WHERE parent_id = ${id}',
        values,
      )
      await t.none('DELETE FROM types WHERE id = ${id}', values)
      return 'deleted'
    })
  }

  async merge(
    id: number | string,
    intoId: number | string,
  ): Promise<ApiType | null> {
    const values = {
      from_id: parseInt(String(id)),
      into_id: parseInt(String(intoId)),
    }
    return this.db.tx(async (t) => {
      const found = await t.any<{ id: number }>(
        'SELECT id FROM types WHERE id IN (${from_id}, ${into_id})',
        values,
      )
      if (found.length < 2) {
        return null
      }
      await t.none(sql.merge, values)
      const type = await t.one<TypeRow>(sql.show, { id: values.into_id })
      return Type.fromRow(type)
    })
  }

  async show(
    id: number | string,
    {
      includeNotes = false,
      includeEdibility = false,
    }: { includeNotes?: boolean; includeEdibility?: boolean } = {},
  ): Promise<ApiType & { notes?: string | null; edibility?: string | null }> {
    const type = await this.db.one<TypeRow>(sql.show, { id: parseInt(String(id)) })
    return Type.fromRow(type, { includeNotes, includeEdibility })
  }

  async list(): Promise<ApiType[]> {
    const types = await this.db.any<TypeRow>(sql.list)
    return types.map((type) => Type.fromRow(type))
  }

  count({
    bounds,
    muni = true,
    zoom = undefined,
  }: {
    bounds: string[]
    muni?: boolean
    zoom?: number
  }): Promise<TypeCount[]> {
    let parsedZoom: number | null = zoom ?? null
    if (parsedZoom) {
      if (parsedZoom > MAX_GRID_ZOOM) {
        parsedZoom = null
      }
    }
    let filters
    let values
    if (parsedZoom === null) {
      filters = [
        'NOT hidden',
        bounds_to_lnglat_sql(parse_bounds(bounds)),
        muni_to_sql(muni),
      ]
      values = { where: filters.filter(Boolean).join(' AND ') }
      return this.db.any<TypeCount>(sql.count, values)
    }
    filters = [
      bounds_to_mercator_sql(parse_bounds(bounds)),
      muni_to_sql(muni),
    ]
    values = { where: filters.filter(Boolean).join(' AND '), zoom: parsedZoom }
    return this.db.any<TypeCount>(sql.countClusters, values)
  }
}

export default Types
