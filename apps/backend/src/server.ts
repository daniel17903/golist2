import Fastify, { type FastifyRequest, type RouteOptions } from 'fastify'
import cors from '@fastify/cors'

import { env } from './config/env.js'
import { redactUrlSecrets } from './lib/redact-url.js'
import { registerErrorHandler } from './plugins/error-handler.js'
import { registerObservability } from './plugins/observability.js'
import { type ListRepository } from './repositories/list-repository.js'
import { postgresListRepository } from './repositories/postgres-list-repository.js'
import { registerConnectorRoutes } from './routes/connectors.js'
import { registerHealthRoutes } from './routes/health.js'
import { registerListRoutes } from './routes/lists.js'
import { registerMcpRoutes } from './routes/mcp.js'
import { registerShareTokenRoutes } from './routes/share-tokens.js'
import { registerSyncWebsocketRoute } from './routes/sync-websocket.js'
import { ListBroadcaster } from './sync/list-broadcaster.js'
import { ListSyncCache } from './sync/list-sync-cache.js'

const PRODUCTION_ORIGIN = 'https://go-list.app'
// Matches any localhost/127.0.0.1 origin regardless of port: the web app's
// Vite dev server (5173), its preview server used by the Playwright E2E
// suite (4173 in CI, a per-checkout port locally), and any other local port a
// developer runs it on.
const LOCAL_DEV_ORIGIN_PATTERN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/

function isAllowedOrigin(origin: string): boolean {
  if (origin === PRODUCTION_ORIGIN) {
    return true
  }

  return env.NODE_ENV !== 'production' && LOCAL_DEV_ORIGIN_PATTERN.test(origin)
}

export type BuildServerOptions = {
  listRepository?: ListRepository
  // Test-only: where log lines go (defaults to stdout), or `false` to
  // silence logging entirely (the web sync simulation harness).
  logger?: { stream: { write(line: string): void } } | false
  // Test-only: called for every route as it is registered (the OpenAPI spec
  // test uses it to compare the registered routes with openapi.yaml).
  onRoute?: (route: RouteOptions) => void
  // Origin of the web app for share links (defaults to PUBLIC_APP_URL).
  appUrl?: string
}

export function buildServer(deps: BuildServerOptions = {}) {
  const app = Fastify({
    logger: deps.logger === false ? false : {
      ...(deps.logger ? { stream: deps.logger.stream } : {}),
      // Fastify's built-in logger already logs "incoming request"/"request
      // completed" (with responseTime) for every request, so we rely on it
      // as the single source of request logging instead of duplicating it
      // in a custom hook (see plugins/observability.ts). The req serializer
      // is overridden only to redact share tokens, which travel in the URL
      // path, out of the logged `url` field.
      serializers: {
        req(request: FastifyRequest) {
          return {
            method: request.method,
            url: redactUrlSecrets(request.url),
            hostname: request.hostname,
            remoteAddress: request.ip,
            remotePort: request.socket?.remotePort,
          }
        },
      },
    },
  })
  if (deps.onRoute) {
    app.addHook('onRoute', deps.onRoute)
  }
  const listRepository = deps.listRepository ?? postgresListRepository
  // Shared between the REST list/item routes and the WebSocket sync route so
  // that a write made over either transport invalidates the same cached
  // digest/summaries snapshot (see sync/list-sync-cache.ts).
  const listSyncCache = new ListSyncCache()
  // The sockets subscribed to each list: the WebSocket route registers them,
  // and the MCP server pushes its writes to them too.
  const broadcaster = new ListBroadcaster()

  const appCorsOptions = {
    origin: (origin: string | undefined, callback: (error: Error | null, allow: boolean) => void) => {
      // No Origin header (e.g. same-origin requests, curl) — allow, matching
      // the prior @fastify/cors default behavior for non-browser callers.
      if (!origin || isAllowedOrigin(origin)) {
        callback(null, true)
        return
      }

      // Not an error: answer normally without CORS headers and let the browser block it.
      callback(null, false)
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Device-Id'],
  }
  // The MCP endpoint is called by AI assistants, some of them from a browser
  // page on their own origin (e.g. the MCP Inspector). The secret key in the
  // path is the credential (no cookies), so any origin may call it.
  const mcpCorsOptions = {
    origin: true,
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept', 'Authorization', 'Mcp-Protocol-Version', 'Mcp-Session-Id', 'Last-Event-ID'],
    exposedHeaders: ['Mcp-Session-Id', 'Mcp-Protocol-Version'],
  }
  void app.register(cors, {
    delegator: (request, callback) => {
      callback(null, request.url.startsWith('/v1/mcp/') ? mcpCorsOptions : appCorsOptions)
    },
  })

  registerObservability(app)
  registerErrorHandler(app)
  registerHealthRoutes(app, listRepository)
  registerListRoutes(app, listRepository, listSyncCache)
  registerShareTokenRoutes(app, listRepository)
  registerConnectorRoutes(app, listRepository)
  registerMcpRoutes(app, { listRepository, listSyncCache, broadcaster, appUrl: deps.appUrl ?? env.PUBLIC_APP_URL })
  void registerSyncWebsocketRoute(app, listRepository, listSyncCache, broadcaster)

  return app
}
