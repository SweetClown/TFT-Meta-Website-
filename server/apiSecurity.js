import { integerEnv } from './env.js'

const API_RATE_LIMIT = integerEnv('API_RATE_LIMIT', 120)
const API_RATE_WINDOW = integerEnv('API_RATE_WINDOW_MS', 60 * 1000)
const API_RATE_CLIENT_LIMIT = integerEnv('API_RATE_CLIENT_LIMIT', 10000)
const API_CONCURRENCY_LIMIT = integerEnv('API_CONCURRENCY_LIMIT', 100)

const apiClients = new Map()
let activeApiRequests = 0

export function allowApiRequest(request, response) {
  const now = Date.now()
  const clientIp = request.socket.remoteAddress ?? 'unknown'
  let client = apiClients.get(clientIp)
  if (!client || client.expiresAt <= now) {
    if (apiClients.size >= API_RATE_CLIENT_LIMIT) {
      for (const [ip, entry] of apiClients) {
        if (entry.expiresAt <= now) apiClients.delete(ip)
      }
      if (!client && apiClients.size >= API_RATE_CLIENT_LIMIT) {
        response.setHeader('Retry-After', String(Math.ceil(API_RATE_WINDOW / 1000)))
        response.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' })
        response.end(JSON.stringify({ error: 'API rate limiter is full; please try again later' }))
        return false
      }
    }
    client = { count: 0, expiresAt: now + API_RATE_WINDOW }
    apiClients.set(clientIp, client)
  }
  if (client.count >= API_RATE_LIMIT) {
    response.setHeader('Retry-After', String(Math.max(1, Math.ceil((client.expiresAt - now) / 1000))))
    response.writeHead(429, { 'Content-Type': 'application/json; charset=utf-8' })
    response.end(JSON.stringify({ error: 'Too many API requests; please try again later' }))
    return false
  }
  client.count += 1
  if (activeApiRequests >= API_CONCURRENCY_LIMIT) {
    response.setHeader('Retry-After', '1')
    response.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' })
    response.end(JSON.stringify({ error: 'API is busy; please try again later' }))
    return false
  }
  activeApiRequests += 1
  response.once('close', () => {
    activeApiRequests -= 1
  })
  return true
}

