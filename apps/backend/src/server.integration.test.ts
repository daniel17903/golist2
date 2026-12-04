import crypto from 'node:crypto'

import { buildItemHash } from '@golist/shared/domain/sync'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { buildServer } from './server.js'
import { InMemoryListRepository } from './test/in-memory-list-repository.js'

const testDeviceId = '11111111-1111-4111-8111-111111111111'

let baseUrl = ''
let app: ReturnType<typeof buildServer>

const openSyncSocket = async (targetBaseUrl: string = baseUrl) => {
  const socket = new WebSocket(`${targetBaseUrl.replace('http', 'ws')}/v1/ws`)
  const messages: Array<Record<string, unknown>> = []
  let notify: (() => void) | null = null

  const messageSchema = z.record(z.string(), z.unknown())

  socket.addEventListener('message', (event) => {
    messages.push(messageSchema.parse(JSON.parse(String(event.data))))
    notify?.()
  })

  await new Promise<void>((resolve, reject) => {
    socket.addEventListener('open', () => resolve(), { once: true })
    socket.addEventListener('error', () => reject(new Error('websocket connection failed')), { once: true })
  })

  const send = (message: Record<string, unknown>) => socket.send(JSON.stringify(message))

  const waitForMessage = async (
    predicate: (message: Record<string, unknown>) => boolean,
    timeoutMs = 2_000,
  ): Promise<Record<string, unknown>> => {
    const deadline = Date.now() + timeoutMs
    for (;;) {
      const found = messages.find(predicate)
      if (found) {
        return found
      }
      if (Date.now() > deadline) {
        throw new Error('timed out waiting for websocket message')
      }
      await new Promise<void>((resolve) => {
        notify = resolve
        setTimeout(resolve, 25)
      })
    }
  }

  return { socket, messages, send, waitForMessage }
}

const createShareTokenForList = async (listId: string, deviceId: string) => {
  const response = await fetch(`${baseUrl}/v1/lists/${listId}/share-tokens`, {
    method: 'POST',
    headers: { 'x-device-id': deviceId },
  })

  expect(response.status).toBe(201)

  return z
    .object({ tokenId: z.string().uuid(), listId: z.string().uuid(), shareToken: z.string().uuid() })
    .parse(await response.json())
}

describe('backend runtime integration', () => {
  beforeAll(async () => {
    app = buildServer({ listRepository: new InMemoryListRepository() })
    await app.listen({ host: '127.0.0.1', port: 0 })

    const address = app.server.address()

    if (!address || typeof address === 'string') {
      throw new Error('Failed to resolve server address for integration test')
    }

    baseUrl = `http://127.0.0.1:${address.port}`
  })

  afterAll(async () => {
    await app.close()
  })

  it('serves health and handles list lifecycle endpoints', async () => {
    const healthResponse = await fetch(`${baseUrl}/health`)

    expect(healthResponse.status).toBe(200)
    expect(await healthResponse.json()).toEqual({ status: 'ok' })

    const listId = crypto.randomUUID()
    const createResponse = await fetch(`${baseUrl}/v1/lists/${listId}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-device-id': testDeviceId },
      body: JSON.stringify({ name: 'Integration Test List' }),
    })

    expect(createResponse.status).toBe(201)

    const createPayload = z.object({ listId: z.string().uuid() }).parse(await createResponse.json())

    expect(createPayload.listId).toBe(listId)

    const initialToken = await createShareTokenForList(createPayload.listId, testDeviceId)

    const authHeaders = { 'x-device-id': testDeviceId }

    const redeemResponse = await fetch(
      `${baseUrl}/v1/share-tokens/${initialToken.shareToken}/redeem`,
      {
        method: 'POST',
        headers: authHeaders,
      },
    )

    expect(redeemResponse.status).toBe(200)

    const redeemPayload = z.object({ listId: z.string().uuid() }).parse(await redeemResponse.json())

    const listResponse = await fetch(`${baseUrl}/v1/lists/${redeemPayload.listId}`, {
      headers: authHeaders,
    })

    expect(listResponse.status).toBe(200)
    expect(await listResponse.json()).toEqual(
      expect.objectContaining({
        name: 'Integration Test List',
        items: [],
      }),
    )
  })

  it('handles CORS preflight for list creation endpoint', async () => {
    const listId = crypto.randomUUID()
    const response = await fetch(`${baseUrl}/v1/lists/${listId}`, {
      method: 'OPTIONS',
      headers: {
        origin: 'http://localhost:5173',
        'access-control-request-method': 'PUT',
        'access-control-request-headers': 'content-type,x-device-id',
      },
    })

    expect(response.status).toBe(204)
    expect(response.headers.get('access-control-allow-origin')).toBe('http://localhost:5173')
    expect(response.headers.get('access-control-allow-methods')).toContain('PUT')
    expect(response.headers.get('access-control-allow-headers')).toContain('X-Device-Id')
  })

  it('answers a disallowed origin normally, without CORS headers (not a 500)', async () => {
    const response = await fetch(`${baseUrl}/health`, { headers: { origin: 'https://evil.example' } })

    expect(response.status).toBe(200)
    expect(response.headers.get('access-control-allow-origin')).toBeNull()

    const preflight = await fetch(`${baseUrl}/v1/lists/${crypto.randomUUID()}`, {
      method: 'OPTIONS',
      headers: { origin: 'https://evil.example', 'access-control-request-method': 'PUT' },
    })
    expect(preflight.status).toBeLessThan(500)
    expect(preflight.headers.get('access-control-allow-origin')).toBeNull()
  })

  it('rejects an item name over the length limit with 400', async () => {
    const listId = crypto.randomUUID()
    const headers = { 'content-type': 'application/json', 'x-device-id': testDeviceId }
    await fetch(`${baseUrl}/v1/lists/${listId}`, { method: 'PUT', headers, body: JSON.stringify({ name: 'Limits' }) })

    const response = await fetch(`${baseUrl}/v1/lists/${listId}/items/${crypto.randomUUID()}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ name: 'x'.repeat(501), deleted: false, updatedAt: new Date().toISOString() }),
    })

    expect(response.status).toBe(400)
  })

  it('closes a websocket that sends an oversized message and keeps serving', async () => {
    const { socket, send } = await openSyncSocket()
    const closed = new Promise<void>((resolve) => socket.addEventListener('close', () => resolve(), { once: true }))

    send({ type: 'item_patch', padding: 'x'.repeat(2 * 1_048_576) })
    await closed

    const health = await fetch(`${baseUrl}/health`)
    expect(health.status).toBe(200)
  })

  it('creates items via PUT and enforces deterministic LWW tie-break conflicts', async () => {
    const listId = crypto.randomUUID()
    const createResponse = await fetch(`${baseUrl}/v1/lists/${listId}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-device-id': testDeviceId },
      body: JSON.stringify({ name: 'Conflict List' }),
    })

    expect(createResponse.status).toBe(201)

    const createPayload = z.object({ listId: z.string().uuid() }).parse(await createResponse.json())

    const initialToken = await createShareTokenForList(createPayload.listId, testDeviceId)

    const authHeaders = { 'x-device-id': testDeviceId }

    const redeemResponse = await fetch(
      `${baseUrl}/v1/share-tokens/${initialToken.shareToken}/redeem`,
      {
        method: 'POST',
        headers: authHeaders,
      },
    )

    expect(redeemResponse.status).toBe(200)

    const itemId = crypto.randomUUID()
    const createItemTimestamp = new Date().toISOString()

    const createItemResponse = await fetch(
      `${baseUrl}/v1/lists/${createPayload.listId}/items/${itemId}`,
      {
        method: 'PUT',
        headers: {
          ...authHeaders,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          name: 'Milk',
          quantityOrUnit: '1L',
          category: 'dairy',
          deleted: false,
          updatedAt: createItemTimestamp,
        }),
      },
    )

    expect(createItemResponse.status).toBe(201)

    const baselineItemResponse = await fetch(
      `${baseUrl}/v1/lists/${createPayload.listId}/items/${itemId}`,
      {
        headers: authHeaders,
      },
    )

    expect(baselineItemResponse.status).toBe(200)

    const baselineItem = z
      .object({
        id: z.string().uuid(),
        updatedAt: z.string().datetime(),
      })
      .parse(await baselineItemResponse.json())

    const sameTimestamp = new Date(Date.parse(baselineItem.updatedAt) + 60_000).toISOString()

    const candidateA = { name: 'Yogurt', iconName: 'default', quantityOrUnit: '2', category: 'dairy', deleted: false }
    const candidateB = { name: 'Apple', iconName: 'default', quantityOrUnit: '5', category: 'produce', deleted: false }

    const [firstUpdateResponse, secondUpdateResponse] = await Promise.all(
      [candidateA, candidateB].map((candidate) =>
        fetch(`${baseUrl}/v1/lists/${createPayload.listId}/items/${itemId}`, {
          method: 'PUT',
          headers: {
            ...authHeaders,
            'content-type': 'application/json',
          },
          body: JSON.stringify({ ...candidate, updatedAt: sameTimestamp }),
        }),
      ),
    )

    expect(firstUpdateResponse.status).toBe(204)
    expect(secondUpdateResponse.status).toBe(204)

    // The winner of an equal-timestamp conflict is the candidate with the
    // larger shared item hash — the same rule the web client applies.
    const hashOfCandidate = (candidate: typeof candidateA) =>
      buildItemHash({
        id: itemId,
        listId: createPayload.listId,
        ...candidate,
        updatedAt: Date.parse(sameTimestamp),
      })
    const expectedWinner = hashOfCandidate(candidateA) > hashOfCandidate(candidateB) ? candidateA : candidateB

    const itemResponse = await fetch(`${baseUrl}/v1/lists/${createPayload.listId}/items/${itemId}`, {
      headers: authHeaders,
    })

    expect(itemResponse.status).toBe(200)
    expect(await itemResponse.json()).toEqual(
      expect.objectContaining({
        id: itemId,
        ...expectedWinner,
        updatedAt: sameTimestamp,
      }),
    )
  })

  it('applies last-write-wins to websocket list metadata patches', async () => {
    const listId = crypto.randomUUID()
    const createResponse = await fetch(`${baseUrl}/v1/lists/${listId}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-device-id': testDeviceId },
      body: JSON.stringify({ name: 'Original Name' }),
    })

    expect(createResponse.status).toBe(201)

    const clientA = await openSyncSocket()
    const clientB = await openSyncSocket()

    try {
      for (const client of [clientA, clientB]) {
        client.send({ type: 'hello', deviceId: testDeviceId })
        await client.waitForMessage((message) => message.type === 'hello_ack')
        client.send({ type: 'subscribe_list', listId })
        await client.waitForMessage((message) => message.type === 'subscribed')
      }

      const subscribed = await clientB.waitForMessage((message) => message.type === 'subscribed')
      const listUpdatedAt = z.number().parse(subscribed.listUpdatedAt)

      const freshUpdatedAt = listUpdatedAt + 60_000
      clientB.send({ type: 'list_metadata_patch', listId, name: 'Stale Name', updatedAt: listUpdatedAt - 60_000 })
      clientB.send({ type: 'list_metadata_patch', listId, name: 'Fresh Name', updatedAt: freshUpdatedAt })

      const patch = await clientA.waitForMessage((message) => message.type === 'list_metadata_patch')

      expect(patch).toEqual({ type: 'list_metadata_patch', listId, name: 'Fresh Name', listType: 'shopping', updatedAt: freshUpdatedAt })
      expect(clientA.messages.filter((message) => message.type === 'list_metadata_patch')).toHaveLength(1)

      const listResponse = await fetch(`${baseUrl}/v1/lists/${listId}`, {
        headers: { 'x-device-id': testDeviceId },
      })

      expect(listResponse.status).toBe(200)
      expect(await listResponse.json()).toEqual(
        expect.objectContaining({
          name: 'Fresh Name',
          updatedAt: new Date(freshUpdatedAt).toISOString(),
        }),
      )
    } finally {
      clientA.socket.close()
      clientB.socket.close()
    }
  })

  it('deterministically resolves same-timestamp websocket list-metadata rename conflicts regardless of arrival order', async () => {
    // Simulates two offline devices independently renaming the same shared
    // list, then reconnecting near-simultaneously so both `list_metadata_patch`
    // messages carry the exact same millisecond `updatedAt`. Without a
    // deterministic tie-break, whichever patch the server happened to apply
    // last would win — letting devices diverge depending on network timing.
    // The rule (lexicographically greater name wins on a tie) must produce
    // the same final name no matter which patch arrives first.
    const runScenario = async (firstPatchName: string, secondPatchName: string) => {
      const listId = crypto.randomUUID()
      const createResponse = await fetch(`${baseUrl}/v1/lists/${listId}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json', 'x-device-id': testDeviceId },
        body: JSON.stringify({ name: 'Original Name' }),
      })

      expect(createResponse.status).toBe(201)

      const clientA = await openSyncSocket()
      const clientB = await openSyncSocket()

      try {
        for (const client of [clientA, clientB]) {
          client.send({ type: 'hello', deviceId: testDeviceId })
          await client.waitForMessage((message) => message.type === 'hello_ack')
          client.send({ type: 'subscribe_list', listId })
          await client.waitForMessage((message) => message.type === 'subscribed')
        }

        const subscribed = await clientB.waitForMessage((message) => message.type === 'subscribed')
        const listUpdatedAt = z.number().parse(subscribed.listUpdatedAt)
        const tiedUpdatedAt = listUpdatedAt + 60_000

        clientB.send({ type: 'list_metadata_patch', listId, name: firstPatchName, updatedAt: tiedUpdatedAt })
        clientB.send({ type: 'list_metadata_patch', listId, name: secondPatchName, updatedAt: tiedUpdatedAt })

        // "Zebra" always wins the tie, so it always ends up broadcast to the
        // observing client — either directly (it's the winning patch) or
        // because it was applied first and the later, losing patch is
        // dropped without a broadcast.
        await clientA.waitForMessage(
          (message) => message.type === 'list_metadata_patch' && message.name === 'Zebra',
        )

        const listResponse = await fetch(`${baseUrl}/v1/lists/${listId}`, {
          headers: { 'x-device-id': testDeviceId },
        })

        expect(listResponse.status).toBe(200)
        return z.object({ name: z.string(), updatedAt: z.string() }).parse(await listResponse.json())
      } finally {
        clientA.socket.close()
        clientB.socket.close()
      }
    }

    // Each scenario uses its own list (and therefore its own tied `updatedAt`,
    // derived from that list's creation time) — what must hold regardless of
    // arrival order is that the lexicographically greater name always wins.
    const orderOneResult = await runScenario('Alpha', 'Zebra')
    const orderTwoResult = await runScenario('Zebra', 'Alpha')

    expect(orderOneResult.name).toBe('Zebra')
    expect(orderTwoResult.name).toBe('Zebra')
  })

  it('processes a socket\'s messages in order, so a patch right after subscribe_list is not dropped', async () => {
    // subscribe_list awaits an access check before registering the
    // subscription; messages sent right behind it must wait for that instead
    // of failing with "not subscribed to list".
    const listId = crypto.randomUUID()
    const createResponse = await fetch(`${baseUrl}/v1/lists/${listId}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-device-id': testDeviceId },
      body: JSON.stringify({ name: 'Ordered' }),
    })
    expect(createResponse.status).toBe(201)

    const client = await openSyncSocket()
    try {
      const itemId = crypto.randomUUID()
      const now = Date.now()
      // No awaits in between: all frames are in flight at once.
      client.send({ type: 'hello', deviceId: testDeviceId })
      client.send({ type: 'subscribe_list', listId })
      client.send({ type: 'unsubscribe_list', listId })
      client.send({ type: 'subscribe_list', listId })
      client.send({
        type: 'item_patch',
        listId,
        items: [
          { id: itemId, listId, name: 'Milk', iconName: 'milk', category: 'dairy', deleted: false, createdAt: now, updatedAt: now },
        ],
      })
      client.send({ type: 'list_metadata_patch', listId, name: 'Renamed', updatedAt: now + 1 })

      await client.waitForMessage(
        (message) => message.type === 'item_patch' && JSON.stringify(message.items).includes(itemId),
      )
      expect(client.messages.filter((message) => message.type === 'error')).toEqual([])
      const list = await fetch(`${baseUrl}/v1/lists/${listId}`, { headers: { 'x-device-id': testDeviceId } })
      expect(await list.json()).toMatchObject({ name: 'Renamed' })
    } finally {
      client.socket.close()
    }
  })

  it('sends the winning version back to the sender of a losing patch', async () => {
    const listId = crypto.randomUUID()
    const createResponse = await fetch(`${baseUrl}/v1/lists/${listId}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-device-id': testDeviceId },
      body: JSON.stringify({ name: 'Winner name', updatedAt: new Date(5_000).toISOString() }),
    })
    expect(createResponse.status).toBe(201)

    const client = await openSyncSocket()
    try {
      client.send({ type: 'hello', deviceId: testDeviceId })
      client.send({ type: 'subscribe_list', listId })
      await client.waitForMessage((message) => message.type === 'subscribed')

      const itemId = crypto.randomUUID()
      const item = { id: itemId, listId, name: 'Milk', iconName: 'milk', category: 'dairy', deleted: false, createdAt: 1, updatedAt: 2_000 }
      client.send({ type: 'item_patch', listId, items: [item] })
      await client.waitForMessage((message) => message.type === 'item_patch')
      client.messages.length = 0

      // Older than what the server has: loses, and the sender gets the winner.
      client.send({ type: 'item_patch', listId, items: [{ ...item, name: 'Stale', updatedAt: 1_000 }] })
      const echoed = await client.waitForMessage((message) => message.type === 'item_patch')
      expect(echoed.items).toEqual([expect.objectContaining({ id: itemId, name: 'Milk', updatedAt: 2_000 })])

      client.send({ type: 'list_metadata_patch', listId, name: 'Stale name', updatedAt: 1_000 })
      const metadata = await client.waitForMessage((message) => message.type === 'list_metadata_patch')
      expect(metadata).toEqual({ type: 'list_metadata_patch', listId, name: 'Winner name', listType: 'shopping', updatedAt: 5_000 })
    } finally {
      client.socket.close()
    }
  })

  it('broadcasts a websocket rename even when the same rename already arrived over REST', async () => {
    // The web client sends every rename twice — PUT /v1/lists/:id and a
    // `list_metadata_patch` with identical name/updatedAt. When the REST call
    // lands first, the socket patch no longer "wins" LWW, but the other
    // subscribers have not heard about the rename yet and must still get it.
    const listId = crypto.randomUUID()
    const createResponse = await fetch(`${baseUrl}/v1/lists/${listId}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-device-id': testDeviceId },
      body: JSON.stringify({ name: 'Before Rename' }),
    })
    expect(createResponse.status).toBe(201)

    const clientA = await openSyncSocket()
    const clientB = await openSyncSocket()

    try {
      for (const client of [clientA, clientB]) {
        client.send({ type: 'hello', deviceId: testDeviceId })
        await client.waitForMessage((message) => message.type === 'hello_ack')
        client.send({ type: 'subscribe_list', listId })
        await client.waitForMessage((message) => message.type === 'subscribed')
      }

      const renamedAt = Date.now() + 1_000
      const restRename = await fetch(`${baseUrl}/v1/lists/${listId}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json', 'x-device-id': testDeviceId },
        body: JSON.stringify({ name: 'After Rename', updatedAt: new Date(renamedAt).toISOString() }),
      })
      expect(restRename.status).toBe(200)

      clientB.send({ type: 'list_metadata_patch', listId, name: 'After Rename', updatedAt: renamedAt })

      const patch = await clientA.waitForMessage((message) => message.type === 'list_metadata_patch')
      expect(patch).toEqual({ type: 'list_metadata_patch', listId, name: 'After Rename', listType: 'shopping', updatedAt: renamedAt })
    } finally {
      clientA.socket.close()
      clientB.socket.close()
    }
  })

  it('tells a sender without a list type which type is stored', async () => {
    const listId = crypto.randomUUID()
    const createResponse = await fetch(`${baseUrl}/v1/lists/${listId}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-device-id': testDeviceId },
      body: JSON.stringify({ name: 'Chores', listType: 'todo' }),
    })
    expect(createResponse.status).toBe(201)

    const client = await openSyncSocket()
    try {
      client.send({ type: 'hello', deviceId: testDeviceId })
      await client.waitForMessage((message) => message.type === 'hello_ack')
      client.send({ type: 'subscribe_list', listId })
      await client.waitForMessage((message) => message.type === 'subscribed')

      // A rename from a device whose stored list predates list types.
      const renamedAt = Date.now() + 1_000
      client.send({ type: 'list_metadata_patch', listId, name: 'Household', updatedAt: renamedAt })

      const echo = await client.waitForMessage((message) => message.type === 'list_metadata_patch')
      expect(echo).toEqual({ type: 'list_metadata_patch', listId, name: 'Household', listType: 'todo', updatedAt: renamedAt })
    } finally {
      client.socket.close()
    }
  })

  it('syncs the list type and todo fields over the websocket', async () => {
    const listId = crypto.randomUUID()
    const createResponse = await fetch(`${baseUrl}/v1/lists/${listId}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-device-id': testDeviceId },
      body: JSON.stringify({ name: 'Chores', listType: 'todo' }),
    })
    expect(createResponse.status).toBe(201)

    const clientA = await openSyncSocket()
    const clientB = await openSyncSocket()

    try {
      for (const client of [clientA, clientB]) {
        client.send({ type: 'hello', deviceId: testDeviceId })
        await client.waitForMessage((message) => message.type === 'hello_ack')
        client.send({ type: 'subscribe_list', listId })
        const subscribed = await client.waitForMessage((message) => message.type === 'subscribed')
        expect(subscribed.listType).toBe('todo')
      }

      const now = Date.now()
      const todo = {
        id: crypto.randomUUID(),
        listId,
        name: 'Water plants',
        iconName: 'default',
        category: 'other',
        deleted: false,
        createdAt: now,
        updatedAt: now,
        points: 2,
        dueDate: now + 86_400_000,
        completedAt: now,
        assignedTo: 'Kim',
        description: 'Balcony',
        recurrence: JSON.stringify({ every: 3, unit: 'day', anchor: 'from_completion' }),
      }
      clientB.send({ type: 'item_patch', listId, items: [todo] })
      const itemPatch = await clientA.waitForMessage((message) => message.type === 'item_patch')
      expect(itemPatch.items).toEqual([expect.objectContaining({ ...todo, createdAt: expect.any(Number) })])

      clientB.send({ type: 'list_metadata_patch', listId, name: 'Chores', listType: 'shopping', updatedAt: now + 5_000 })
      const metadata = await clientA.waitForMessage((message) => message.type === 'list_metadata_patch')
      expect(metadata).toEqual({ type: 'list_metadata_patch', listId, name: 'Chores', listType: 'shopping', updatedAt: now + 5_000 })

      const listResponse = await fetch(`${baseUrl}/v1/lists/${listId}`, { headers: { 'x-device-id': testDeviceId } })
      expect(await listResponse.json()).toEqual(
        expect.objectContaining({
          listType: 'shopping',
          items: [expect.objectContaining({ points: 2, assignedTo: 'Kim', description: 'Balcony' })],
        }),
      )
    } finally {
      clientA.socket.close()
      clientB.socket.close()
    }
  })

  it('does not rebroadcast websocket item patches that lose conflict resolution', async () => {
    const listId = crypto.randomUUID()
    const createResponse = await fetch(`${baseUrl}/v1/lists/${listId}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-device-id': testDeviceId },
      body: JSON.stringify({ name: 'Item Patch List' }),
    })

    expect(createResponse.status).toBe(201)

    const itemId = crypto.randomUUID()
    const baseTimestamp = Date.now()
    const createItemResponse = await fetch(`${baseUrl}/v1/lists/${listId}/items/${itemId}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-device-id': testDeviceId },
      body: JSON.stringify({
        name: 'Milk',
        iconName: 'default',
        category: 'dairy',
        deleted: false,
        updatedAt: new Date(baseTimestamp).toISOString(),
      }),
    })

    expect(createItemResponse.status).toBe(201)

    const clientA = await openSyncSocket()
    const clientB = await openSyncSocket()

    try {
      for (const client of [clientA, clientB]) {
        client.send({ type: 'hello', deviceId: testDeviceId })
        await client.waitForMessage((message) => message.type === 'hello_ack')
        client.send({ type: 'subscribe_list', listId })
        await client.waitForMessage((message) => message.type === 'subscribed')
      }

      const buildPatchItem = (name: string, updatedAt: number) => ({
        id: itemId,
        listId,
        name,
        iconName: 'default',
        category: 'dairy',
        deleted: false,
        createdAt: baseTimestamp,
        updatedAt,
      })

      const freshUpdatedAt = baseTimestamp + 60_000
      clientB.send({ type: 'item_patch', listId, items: [buildPatchItem('Stale Milk', baseTimestamp - 60_000)] })
      clientB.send({ type: 'item_patch', listId, items: [buildPatchItem('Fresh Milk', freshUpdatedAt)] })

      const patch = await clientA.waitForMessage((message) => message.type === 'item_patch')

      expect(patch).toEqual(
        expect.objectContaining({
          type: 'item_patch',
          listId,
          items: [expect.objectContaining({ id: itemId, name: 'Fresh Milk', updatedAt: freshUpdatedAt })],
        }),
      )
      expect(clientA.messages.filter((message) => message.type === 'item_patch')).toHaveLength(1)

      const itemResponse = await fetch(`${baseUrl}/v1/lists/${listId}/items/${itemId}`, {
        headers: { 'x-device-id': testDeviceId },
      })

      expect(itemResponse.status).toBe(200)
      expect(await itemResponse.json()).toEqual(
        expect.objectContaining({
          name: 'Fresh Milk',
          updatedAt: new Date(freshUpdatedAt).toISOString(),
        }),
      )
    } finally {
      clientA.socket.close()
      clientB.socket.close()
    }
  })

  it('does not keep a socket that closed while its subscribe_list was awaiting the database', async () => {
    // A slow access check (real I/O with Postgres) leaves a window in which
    // the client can disconnect; the socket must not be registered after
    // that, or every later broadcast for the list goes to a dead socket.
    const repository = new InMemoryListRepository()
    const hasListAccess = repository.hasListAccess.bind(repository)
    vi.spyOn(repository, 'hasListAccess').mockImplementation(async (listId, deviceId) => {
      await new Promise((resolve) => setTimeout(resolve, 100))
      return hasListAccess(listId, deviceId)
    })
    const scopedApp = buildServer({ listRepository: repository, logger: false })
    await scopedApp.listen({ host: '127.0.0.1', port: 0 })
    const address = scopedApp.server.address()
    if (!address || typeof address === 'string') {
      throw new Error('Failed to resolve server address for scoped test app')
    }
    const scopedBaseUrl = `http://127.0.0.1:${address.port}`
    try {
      const listId = crypto.randomUUID()
      const createResponse = await fetch(`${scopedBaseUrl}/v1/lists/${listId}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json', 'x-device-id': testDeviceId },
        body: JSON.stringify({ name: 'Closing' }),
      })
      expect(createResponse.status).toBe(201)

      const leaving = await openSyncSocket(scopedBaseUrl)
      leaving.send({ type: 'hello', deviceId: testDeviceId })
      leaving.send({ type: 'subscribe_list', listId })
      leaving.socket.close()
      await new Promise((resolve) => setTimeout(resolve, 250))
      // The subscribe finished after the close: nothing may be registered.
      expect(scopedApp.syncSubscriberCount(listId)).toBe(0)

      const staying = await openSyncSocket(scopedBaseUrl)
      try {
        staying.send({ type: 'hello', deviceId: testDeviceId })
        staying.send({ type: 'subscribe_list', listId })
        await staying.waitForMessage((message) => message.type === 'subscribed')
        const now = Date.now()
        staying.send({
          type: 'item_patch',
          listId,
          items: [{ id: crypto.randomUUID(), listId, name: 'Milk', iconName: 'milk', category: 'dairy', deleted: false, createdAt: now, updatedAt: now }],
        })
        await staying.waitForMessage((message) => message.type === 'item_patch')
        // Only the live socket is registered.
        expect(scopedApp.syncSubscriberCount(listId)).toBe(1)
      } finally {
        staying.socket.close()
      }
      await vi.waitFor(() => expect(scopedApp.syncSubscriberCount(listId)).toBe(0))
    } finally {
      await scopedApp.close()
    }
  })

  it('applies writes queued behind a slow subscribe even when the client disconnects right after sending them', async () => {
    // The client sends subscribe + patches and closes at once. The close
    // arrives while subscribe_list still awaits the access check; the queued
    // patches reached the server and must still be stored (and broadcast),
    // not rejected with "not subscribed to list".
    const repository = new InMemoryListRepository()
    const hasListAccess = repository.hasListAccess.bind(repository)
    vi.spyOn(repository, 'hasListAccess').mockImplementation(async (listId, deviceId) => {
      await new Promise((resolve) => setTimeout(resolve, 100))
      return hasListAccess(listId, deviceId)
    })
    const scopedApp = buildServer({ listRepository: repository, logger: false })
    await scopedApp.listen({ host: '127.0.0.1', port: 0 })
    const address = scopedApp.server.address()
    if (!address || typeof address === 'string') {
      throw new Error('Failed to resolve server address for scoped test app')
    }
    const scopedBaseUrl = `http://127.0.0.1:${address.port}`

    try {
      const listId = crypto.randomUUID()
      const createResponse = await fetch(`${scopedBaseUrl}/v1/lists/${listId}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json', 'x-device-id': testDeviceId },
        body: JSON.stringify({ name: 'Before', updatedAt: new Date(1_000).toISOString() }),
      })
      expect(createResponse.status).toBe(201)

      // Another device, already subscribed, must receive the broadcasts.
      const observer = await openSyncSocket(scopedBaseUrl)
      observer.send({ type: 'hello', deviceId: testDeviceId })
      observer.send({ type: 'subscribe_list', listId })
      await observer.waitForMessage((message) => message.type === 'subscribed')

      const client = await openSyncSocket(scopedBaseUrl)
      const now = Date.now()
      const item = (name: string) => ({
        id: crypto.randomUUID(), listId, name, iconName: 'default', category: 'other', deleted: false, createdAt: now, updatedAt: now,
      })
      const milk = item('Milk')
      const bread = item('Bread')
      client.send({ type: 'hello', deviceId: testDeviceId })
      client.send({ type: 'subscribe_list', listId })
      client.send({ type: 'item_patch', listId, items: [milk] })
      client.send({ type: 'item_patch', listId, items: [bread] })
      client.send({ type: 'list_metadata_patch', listId, name: 'After', updatedAt: 2_000 })
      client.socket.close()

      await vi.waitFor(
        async () => {
          expect((await repository.listItems(listId)).map((stored) => stored.name).sort()).toEqual(['Bread', 'Milk'])
          expect((await repository.getList(listId))?.name).toBe('After')
        },
        { timeout: 3_000, interval: 50 },
      )
      await observer.waitForMessage(
        (message) => message.type === 'item_patch' && JSON.stringify(message.items).includes(bread.id),
      )
      await observer.waitForMessage(
        (message) => message.type === 'list_metadata_patch' && message.name === 'After',
      )
      observer.socket.close()
    } finally {
      await scopedApp.close()
    }
  })

  it('caches the list digest snapshot so repeated list_digest checks do not re-query the repository', async () => {
    const repository = new InMemoryListRepository()
    const scopedApp = buildServer({ listRepository: repository })
    await scopedApp.listen({ host: '127.0.0.1', port: 0 })

    const address = scopedApp.server.address()
    if (!address || typeof address === 'string') {
      throw new Error('Failed to resolve server address for scoped test app')
    }

    const scopedBaseUrl = `http://127.0.0.1:${address.port}`

    try {
      const listId = crypto.randomUUID()
      const createResponse = await fetch(`${scopedBaseUrl}/v1/lists/${listId}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json', 'x-device-id': testDeviceId },
        body: JSON.stringify({ name: 'Digest Cache List' }),
      })

      expect(createResponse.status).toBe(201)

      const listItemsSpy = vi.spyOn(repository, 'listItems')

      const client = await openSyncSocket(scopedBaseUrl)

      try {
        client.send({ type: 'hello', deviceId: testDeviceId })
        await client.waitForMessage((message) => message.type === 'hello_ack')

        client.send({ type: 'subscribe_list', listId })
        const subscribed = await client.waitForMessage((message) => message.type === 'subscribed')

        // subscribe_list has to read the item set once to build the initial
        // digest/summaries snapshot — this seeds the cache.
        expect(listItemsSpy).toHaveBeenCalledTimes(1)

        const serverDigest = z.string().parse(subscribed.serverListDigest)

        client.send({ type: 'list_digest', listId, digest: serverDigest })
        await new Promise((resolve) => setTimeout(resolve, 100))

        // A digest ping for an unchanged list must be served from the cached
        // snapshot rather than re-fetching and re-hashing every item.
        expect(listItemsSpy).toHaveBeenCalledTimes(1)
        // Digests match, so no unsolicited hash_diff should follow (only the
        // one hash_diff subscribe_list already sent).
        expect(client.messages.filter((message) => message.type === 'hash_diff')).toHaveLength(1)

        // A second, independent list_digest ping must also hit the cache.
        client.send({ type: 'list_digest', listId, digest: serverDigest })
        await new Promise((resolve) => setTimeout(resolve, 100))

        expect(listItemsSpy).toHaveBeenCalledTimes(1)
      } finally {
        client.socket.close()
      }
    } finally {
      await scopedApp.close()
    }
  })

  it('forbids putting an existing list without a valid access token', async () => {
    const listId = crypto.randomUUID()

    const createResponse = await fetch(`${baseUrl}/v1/lists/${listId}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-device-id': testDeviceId },
      body: JSON.stringify({ name: 'Owned List' }),
    })

    expect(createResponse.status).toBe(201)

    const intruderDeviceId = '22222222-2222-4222-8222-222222222222'
    const forbiddenUpdateResponse = await fetch(`${baseUrl}/v1/lists/${listId}`, {
      method: 'PUT',
      headers: {
        'content-type': 'application/json',
        'x-device-id': intruderDeviceId,
      },
      body: JSON.stringify({ name: 'Should Fail' }),
    })

    expect(forbiddenUpdateResponse.status).toBe(403)
  })

  it('completes share-token creation and redemption across multiple devices', async () => {
    const ownerDeviceId = '33333333-3333-4333-8333-333333333333'
    const guestDeviceId = '44444444-4444-4444-8444-444444444444'
    const secondGuestDeviceId = '55555555-5555-4555-8555-555555555555'
    const listId = crypto.randomUUID()

    const createResponse = await fetch(`${baseUrl}/v1/lists/${listId}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-device-id': ownerDeviceId },
      body: JSON.stringify({ name: 'Token Flow List' }),
    })

    expect(createResponse.status).toBe(201)

    const createdList = z.object({ listId: z.string().uuid() }).parse(await createResponse.json())

    const primaryToken = await createShareTokenForList(createdList.listId, ownerDeviceId)

    const unredeemedGuestHeaders = { 'x-device-id': guestDeviceId }

    const unredeemedGuestListResponse = await fetch(`${baseUrl}/v1/lists/${createdList.listId}`, {
      headers: unredeemedGuestHeaders,
    })

    expect(unredeemedGuestListResponse.status).toBe(403)

    const redeemPrimaryTokenResponse = await fetch(
      `${baseUrl}/v1/share-tokens/${primaryToken.shareToken}/redeem`,
      {
        method: 'POST',
        headers: unredeemedGuestHeaders,
      },
    )

    expect(redeemPrimaryTokenResponse.status).toBe(200)

    const primaryRedeemPayload = z.object({ listId: z.string().uuid() }).parse(await redeemPrimaryTokenResponse.json())

    const redeemedGuestListResponse = await fetch(`${baseUrl}/v1/lists/${primaryRedeemPayload.listId}`, {
      headers: unredeemedGuestHeaders,
    })

    expect(redeemedGuestListResponse.status).toBe(200)

    const secondaryToken = await createShareTokenForList(createdList.listId, guestDeviceId)

    expect(secondaryToken.listId).toBe(listId)
    expect(secondaryToken.shareToken).toBe(secondaryToken.tokenId)

    const secondGuestHeaders = { 'x-device-id': secondGuestDeviceId }

    const secondUnredeemedListResponse = await fetch(`${baseUrl}/v1/lists/${secondaryToken.listId}`, {
      headers: secondGuestHeaders,
    })

    expect(secondUnredeemedListResponse.status).toBe(403)

    const redeemSecondaryTokenResponse = await fetch(
      `${baseUrl}/v1/share-tokens/${secondaryToken.shareToken}/redeem`,
      {
        method: 'POST',
        headers: secondGuestHeaders,
      },
    )

    expect(redeemSecondaryTokenResponse.status).toBe(200)

    const secondaryRedeemPayload = z.object({ listId: z.string().uuid() }).parse(await redeemSecondaryTokenResponse.json())

    const secondRedeemedListResponse = await fetch(`${baseUrl}/v1/lists/${secondaryRedeemPayload.listId}`, {
      headers: secondGuestHeaders,
    })

    expect(secondRedeemedListResponse.status).toBe(200)
  })

  it('rejects invalid patch batches atomically and echoes canonical accepted items to the sender', async () => {
    const listId = crypto.randomUUID()
    const metadataUpdatedAt = '2026-01-01T00:00:00.000Z'
    const createResponse = await fetch(`${baseUrl}/v1/lists/${listId}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-device-id': testDeviceId },
      body: JSON.stringify({ name: 'Validated Patch List', updatedAt: metadataUpdatedAt }),
    })
    expect(createResponse.status).toBe(201)

    const client = await openSyncSocket()
    try {
      client.send({ type: 'hello', deviceId: testDeviceId })
      await client.waitForMessage((message) => message.type === 'hello_ack')
      client.send({ type: 'subscribe_list', listId })
      await client.waitForMessage((message) => message.type === 'subscribed')

      const mismatchedItemId = crypto.randomUUID()
      client.send({
        type: 'item_patch',
        listId,
        items: [{
          id: mismatchedItemId,
          listId: crypto.randomUUID(),
          name: 'Wrong list',
          iconName: 'default',
          category: 'other',
          deleted: false,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        }],
      })
      await client.waitForMessage(
        (message) => message.type === 'error' && message.message === 'invalid_message',
      )

      const atomicallyRejectedItemId = crypto.randomUUID()
      client.send({
        type: 'item_patch',
        listId,
        items: [
          {
            id: atomicallyRejectedItemId,
            listId,
            name: 'Would otherwise persist',
            iconName: 'default',
            category: 'other',
            deleted: false,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
          {
            id: crypto.randomUUID(),
            listId,
            name: 'Invalid timestamp',
            iconName: 'default',
            category: 'other',
            deleted: false,
            createdAt: Date.now(),
            updatedAt: 8_640_000_000_000_001,
          },
        ],
      })
      await client.waitForMessage(
        (message) => message.type === 'error' && message.message === 'invalid_message',
      )

      const rejectedItemResponse = await fetch(
        `${baseUrl}/v1/lists/${listId}/items/${atomicallyRejectedItemId}`,
        { headers: { 'x-device-id': testDeviceId } },
      )
      expect(rejectedItemResponse.status).toBe(404)

      const acceptedItemId = crypto.randomUUID()
      const updatedAt = Date.now()
      client.send({
        type: 'item_patch',
        listId,
        items: [{
          id: acceptedItemId,
          listId,
          name: 'Canonical item',
          iconName: 'default',
          category: 'other',
          deleted: false,
          createdAt: 1,
          updatedAt,
        }],
      })
      const canonicalPatch = await client.waitForMessage(
        (message) => message.type === 'item_patch',
      )
      expect(canonicalPatch).toEqual(expect.objectContaining({
        listId,
        items: [expect.objectContaining({ id: acceptedItemId, listId, updatedAt })],
      }))
      const canonicalItems = z.array(z.object({ createdAt: z.number() })).parse(canonicalPatch.items)
      expect(canonicalItems[0]?.createdAt).not.toBe(1)

      const persistedListResponse = await fetch(`${baseUrl}/v1/lists/${listId}`, {
        headers: { 'x-device-id': testDeviceId },
      })
      expect(persistedListResponse.status).toBe(200)
      expect(await persistedListResponse.json()).toEqual(
        expect.objectContaining({
          name: 'Validated Patch List',
          updatedAt: metadataUpdatedAt,
        }),
      )
    } finally {
      client.socket.close()
    }
  })

})
