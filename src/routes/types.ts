import makeRouter from './makeRouter'
import type { Services } from './services'
import { isAdmin } from '../auth'
import { z } from '../schemas/registry'
import {
  Type,
  AdminType,
  TypeCount,
  SubmitType,
} from '../schemas/schemas'
import {
  boundsParam,
  muniParam,
  typeIdParam,
  recaptchaParam,
} from '../schemas/parameters'

export default function ({ db, middleware, auth }: Services) {
  const { router, get, post, put, drop } = makeRouter()

  get(
    {
      path: '/types',
      summary: 'Fetch Types.',
      tags: ['Types'],
      security: [{ key: [] }],
      responses: {
        '200': { description: 'Success', schema: z.array(Type) },
      },
    },
    auth.none,
    () => db.types.list(),
  )

  post(
    {
      path: '/types',
      summary: 'Submit new Type.',
      description: 'Only an admin can submit a type with `pending: false`.',
      tags: ['Types'],
      security: [{ key: [] }, { key: [], token: [] }],
      request: {
        headers: [recaptchaParam],
        body: { schema: SubmitType, required: true },
      },
      responses: {
        '200': { description: 'Success', schema: Type },
      },
    },
    auth.optional,
    middleware.recaptcha,
    (req, user, res) => {
      if (req.body.pending === false && !isAdmin(user)) {
        return void res
          .status(403)
          .json({ error: 'Only admins can approve a type (pending: false)' })
      }
      const user_id = user ? user.id : null
      return db.types.add({ ...req.body, user_id })
    },
  )

  get(
    {
      path: '/types/counts',
      summary: 'Count Types.',
      tags: ['Types'],
      security: [{ key: [] }],
      request: {
        query: z.object({
          bounds: boundsParam,
          muni: muniParam,
          zoom: z.coerce.number().int().min(0).optional().openapi({
            description:
              'Zoom level, where the world is divided into a 2<sup>zoom</sup> x 2<sup>zoom</sup> grid. If provided, only counts the Types of Locations whose Cluster centerpoints at this zoom level fall within `bounds` (faster). Otherwise, a full count is performed using Location coordinates.',
            default: null,
          }),
        }),
      },
      responses: {
        '200': { description: 'Success', schema: z.array(TypeCount) },
      },
    },
    auth.none,
    (req) => db.types.count(req.query),
  )

  get(
    {
      path: '/types/:id',
      summary: 'Fetch Type.',
      tags: ['Types'],
      security: [{ key: [] }, { key: [], token: [] }],
      request: { params: z.object({ id: typeIdParam }) },
      responses: {
        '200': { description: 'Success', schema: AdminType },
      },
    },
    auth.optional,
    (req, user) => {
      const admin = isAdmin(user)
      return db.types.show(req.params.id, {
        includeNotes: admin,
        includeEdibility: admin,
      })
    },
  )

  put(
    {
      path: '/types/:id',
      summary: 'Edit Type (admin only).',
      tags: ['Types'],
      security: [{ key: [], token: [] }],
      request: {
        params: z.object({ id: typeIdParam }),
        body: { schema: SubmitType, required: true },
      },
      responses: {
        '200': { description: 'Success', schema: AdminType },
      },
    },
    auth.required_role('admin'),
    async (req, _user, res) => {
      const edited = await db.types.edit(req.params.id, req.body)
      if (!edited) {
        return void res.status(404).json({ error: 'Not found' })
      }
      return edited
    },
  )

  drop(
    {
      path: '/types/:id',
      summary: 'Delete unused Type (admin only).',
      tags: ['Types'],
      security: [{ key: [], token: [] }],
      request: { params: z.object({ id: typeIdParam }) },
      responses: {
        '204': { description: 'Success (no content)' },
      },
    },
    auth.required_role('admin'),
    async (req, _user, res) => {
      const result = await db.types.delete(req.params.id)
      if (result === 'not_found') {
        return void res.status(404).json({ error: 'Not found' })
      }
      if (result === 'in_use') {
        return void res.status(409).json({
          error: 'Type is used by Locations; merge it into another Type instead',
        })
      }
      return void res.status(204).send()
    },
  )

  post(
    {
      path: '/types/:id/merge',
      summary: 'Merge Type into another Type (admin only).',
      description:
        'Moves all Locations, clusters, invasive records, and child Types of the Type to `into_id`, then deletes the Type. Returns the target Type.',
      tags: ['Types'],
      security: [{ key: [], token: [] }],
      request: {
        params: z.object({ id: typeIdParam }),
        body: {
          schema: z.object({
            into_id: z.number().int().min(1).openapi({
              description: 'ID of the Type to merge into.',
              example: 114,
            }),
          }),
          required: true,
        },
      },
      responses: {
        '200': { description: 'Success', schema: Type },
      },
    },
    auth.required_role('admin'),
    async (req, _user, res) => {
      if (req.body.into_id === Number(req.params.id)) {
        return void res
          .status(400)
          .json({ error: 'Cannot merge a type into itself' })
      }
      const merged = await db.types.merge(req.params.id, req.body.into_id)
      if (!merged) {
        return void res.status(404).json({ error: 'Not found' })
      }
      return merged
    },
  )

  return router
}
