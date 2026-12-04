import { defaultCategoryLanguage, detectCategoryLanguageForNames, getCategoryAndIconForItemName, supportedCategoryLanguages } from '@golist/shared/domain/item-category-mapping'
import { listTypes, maxDescriptionLength, maxTextLength, maxTodoPoints, type TodoFields } from '@golist/shared/domain/types'
import { type FastifyInstance } from 'fastify'
import { z } from 'zod'

import { createAuthGuards } from '../auth.js'
import { type ListRepository } from '../repositories/list-repository.js'
import { ListSyncCache } from '../sync/list-sync-cache.js'

const listIdParamsSchema = z.object({ listId: z.uuid() })
const listPutBodySchema = z.object({
  name: z.string().min(1).max(maxTextLength),
  listType: z.enum(listTypes).optional(),
  updatedAt: z.iso.datetime({ offset: true }).optional(),
})
const listCreateHeadersSchema = z.object({ 'x-device-id': z.uuid() })
const itemParamsSchema = z.object({ listId: z.uuid(), itemId: z.uuid() })
const itemUpsertSchema = z.object({
  name: z.string().min(1).max(maxTextLength),
  quantityOrUnit: z.string().min(1).max(maxTextLength).optional(),
  iconName: z.string().min(1).max(maxTextLength).optional(),
  category: z.string().min(1).max(maxTextLength).optional(),
  language: z.enum(supportedCategoryLanguages).optional(),
  deleted: z.boolean(),
  updatedAt: z.iso.datetime({ offset: true }),
  // Todo fields: omitted keeps the stored value (so callers that predate
  // todo lists never wipe them), null clears it.
  description: z.string().min(1).max(maxDescriptionLength).nullable().optional(),
  points: z.number().int().positive().max(maxTodoPoints).nullable().optional(),
  completedAt: z.iso.datetime({ offset: true }).nullable().optional(),
  dueDate: z.iso.datetime({ offset: true }).nullable().optional(),
  assignedTo: z.string().min(1).max(maxTextLength).nullable().optional(),
  recurrence: z.string().min(1).max(maxTextLength).nullable().optional(),
})

/** `undefined` (omitted) keeps the stored value, `null` clears it. */
const pick = <T>(value: T | null | undefined, existing: T | undefined): T | undefined =>
  value === undefined ? existing : (value ?? undefined)

const mergeTodoFields = (
  body: z.infer<typeof itemUpsertSchema>,
  existing: TodoFields<string> | null,
): TodoFields<string> => ({
  description: pick(body.description, existing?.description),
  points: pick(body.points, existing?.points),
  completedAt: pick(body.completedAt, existing?.completedAt),
  dueDate: pick(body.dueDate, existing?.dueDate),
  assignedTo: pick(body.assignedTo, existing?.assignedTo),
  recurrence: pick(body.recurrence, existing?.recurrence),
})

export function registerListRoutes(
  app: FastifyInstance,
  listRepository: ListRepository,
  listSyncCache: ListSyncCache = new ListSyncCache(),
) {
  const { requireListAccess } = createAuthGuards(listRepository)

  app.put('/v1/lists/:listId', async (request, reply) => {
    const params = listIdParamsSchema.parse(request.params)
    const body = listPutBodySchema.parse(request.body)
    const headers = listCreateHeadersSchema.parse(request.headers)

    const result = await listRepository.putList(
      params.listId,
      body.name,
      headers['x-device-id'],
      body.updatedAt,
      body.listType,
    )

    if (result.outcome === 'forbidden') {
      reply.code(403)
      return { message: 'Forbidden' }
    }

    // List name/updatedAt aren't part of the item digest today, but
    // invalidate defensively so a WebSocket-side cache entry can never
    // predate an accepted write to the list made over REST.
    if (result.outcome !== 'ignored') {
      listSyncCache.invalidate(params.listId)
    }

    reply.code(result.outcome === 'created' ? 201 : 200)
    return { listId: params.listId }
  })

  app.get('/v1/lists/:listId', { preHandler: requireListAccess }, async (request) => {
    const list = await listRepository.getList(request.auth!.listId)

    if (!list) {
      return {}
    }

    const items = await listRepository.listItems(request.auth!.listId)

    return {
      listId: list.id,
      name: list.name,
      listType: list.listType,
      createdAt: list.createdAt,
      updatedAt: list.updatedAt,
      items,
    }
  })

  app.delete('/v1/lists/:listId', { preHandler: requireListAccess }, async (request, reply) => {
    const deleted = await listRepository.deleteList(request.auth!.listId, request.auth!.deviceId)

    if (!deleted) {
      reply.code(403)
      return { message: 'Forbidden' }
    }

    listSyncCache.invalidate(request.auth!.listId)

    reply.code(204)
  })

  app.get('/v1/lists/:listId/items', { preHandler: requireListAccess }, async (request) => {
    const querystring = z.object({ updatedAfter: z.iso.datetime() }).parse(request.query)
    const items = await listRepository.listItemsUpdatedAfter(request.auth!.listId, querystring.updatedAfter)

    return { items }
  })

  app.get('/v1/lists/:listId/items/:itemId', { preHandler: requireListAccess }, async (request, reply) => {
    const params = itemParamsSchema.parse(request.params)
    const item = await listRepository.getListItem(request.auth!.listId, params.itemId)

    if (!item) {
      reply.code(404)
      return { message: 'Item not found' }
    }

    return item
  })

  app.put('/v1/lists/:listId/items/:itemId', { preHandler: requireListAccess }, async (request, reply) => {
    const params = itemParamsSchema.parse(request.params)
    const body = itemUpsertSchema.parse(request.body)
    const existingItem = await listRepository.getListItem(request.auth!.listId, params.itemId)
    const shouldAutoMapCategory = !body.category && (!existingItem || existingItem.name !== body.name)
    const shouldAutoMapIconName = !body.iconName && (!existingItem || existingItem.name !== body.name)
    const existingCategory = existingItem?.category ?? 'other'
    const existingIconName = existingItem?.iconName ?? 'default'
    let resolved: { category: string | undefined; iconName: string | undefined } | undefined
    if (shouldAutoMapCategory || shouldAutoMapIconName) {
      // When the client did not specify a language, infer it from the other
      // items already on the list so categories/icons match the list's
      // language instead of defaulting to English.
      let language = body.language
      if (!language) {
        const listItems = await listRepository.listItems(request.auth!.listId)
        const otherItemNames = listItems
          .filter((item) => !item.deleted && item.id !== params.itemId)
          .map((item) => item.name)
        language = detectCategoryLanguageForNames(otherItemNames, defaultCategoryLanguage)
      }
      resolved = getCategoryAndIconForItemName(body.name, language)
    }
    const category =
      body.category ?? (shouldAutoMapCategory ? resolved?.category ?? 'other' : existingCategory)
    const iconName =
      body.iconName ?? (shouldAutoMapIconName ? resolved?.iconName ?? 'default' : existingIconName)

    const result = await listRepository.upsertListItem(request.auth!.listId, params.itemId, request.auth!.deviceId, {
      name: body.name,
      iconName,
      quantityOrUnit: body.quantityOrUnit,
      category,
      deleted: body.deleted,
      updatedAt: body.updatedAt,
      ...mergeTodoFields(body, existingItem),
    })

    if (result.outcome === 'conflict') {
      reply.code(409)
      return { message: 'Item id belongs to another list' }
    }

    if (result.outcome === 'created' || result.outcome === 'updated') {
      listSyncCache.invalidate(request.auth!.listId)
    }

    reply.code(result.outcome === 'created' ? 201 : 204)
  })
}
