import { createServer } from 'node:http'
import { integerEnv } from './env.js'
import { allowApiRequest } from './apiSecurity.js'
import { sendStaticFile } from './staticFiles.js'
import { callOpggTool } from './upstream.js'
import { getMetaResponse, getCompositionDetails } from './services/compositions.js'
import { getChampionAssets, getChampionBuild } from './services/champions.js'

const PORT = integerEnv('PORT', 3001, 0, 65535)
const HOST =
  process.env.HOST ??
  (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1')

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`)
  response.setHeader('Cache-Control', 'no-store')
  if (url.pathname.startsWith('/api/')) {
    const startedAt = Date.now()
    response.on('finish', () => {
      console.info(`[api] ${request.method} ${url.pathname}${url.search} ${response.statusCode} ${Date.now() - startedAt}ms`)
    })
    if (!allowApiRequest(request, response)) return
  }

  try {
    if (request.method === 'GET' && url.pathname === '/api/health') {
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
      response.end(JSON.stringify({ ok: true, upstream: 'OP.GG MCP' }))
      return
    }

    if (request.method === 'GET' && url.pathname === '/api/debug/tft/meta-decks') {
      if (process.env.NODE_ENV === 'production' || process.env.ENABLE_MCP_DEBUG !== '1') {
        response.writeHead(404).end('Not found')
        return
      }

      const data = await callOpggTool('tft_list_meta_decks')
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
      response.end(JSON.stringify(data))
      return
    }

    if (request.method === 'GET' && url.pathname === '/api/tft/meta') {
      const data = await getMetaResponse()
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
      response.end(JSON.stringify(data))
      return
    }

    const compositionDetailMatch = url.pathname.match(/^\/api\/tft\/compositions\/([^/]+)\/details$/)
    if (request.method === 'GET' && compositionDetailMatch) {
      const data = await getCompositionDetails(decodeURIComponent(compositionDetailMatch[1]))
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
      response.end(JSON.stringify(data))
      return
    }

    if (request.method === 'GET' && url.pathname === '/api/tft/champions/assets') {
      const ids = (url.searchParams.get('ids') ?? '').split(',').filter(Boolean)
      if (!ids.length || ids.length > 12) {
        const error = new Error('Provide between 1 and 12 champion IDs')
        error.statusCode = 400
        throw error
      }

      const data = await getChampionAssets(ids)
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
      response.end(JSON.stringify(data))
      return
    }

    const championBuildMatch = url.pathname.match(/^\/api\/tft\/champions\/([^/]+)\/items$/)
    if (request.method === 'GET' && championBuildMatch) {
      const data = await getChampionBuild(decodeURIComponent(championBuildMatch[1]))
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
      response.end(JSON.stringify(data))
      return
    }

    if (request.method === 'GET') {
      await sendStaticFile(response, url.pathname)
      return
    }

    response.writeHead(405, { Allow: 'GET' }).end('Method not allowed')
  } catch (error) {
    const statusCode = Number(error.statusCode) || 502
    console.error(`[api] ${error.message}`)
    if (statusCode === 503) response.setHeader('Retry-After', '3')
    response.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' })
    response.end(JSON.stringify({ error: error.message || 'OP.GG request failed' }))
  }
})

server.listen(PORT, HOST, () => {
  console.log(`TFT API listening on http://${HOST}:${PORT}`)
})

export { server }
export { withUpstreamLimit } from './upstream.js'
