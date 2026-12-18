import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { OP_GG_URL, CLIENT_APP } from './config.js'

const UPSTREAM_CONCURRENCY_LIMIT = 8
const UPSTREAM_QUEUE_LIMIT = 24
const UPSTREAM_QUEUE_TIMEOUT = 10 * 1000
const MCP_TIMEOUT = 15 * 1000

const upstreamQueue = []
let activeUpstreamRequests = 0
let mcpClient
let mcpConnection

function serviceBusy(message) {
  const error = new Error(message)
  error.statusCode = 503
  return error
}

export async function withUpstreamLimit(task) {
  if (activeUpstreamRequests >= UPSTREAM_CONCURRENCY_LIMIT) {
    if (upstreamQueue.length >= UPSTREAM_QUEUE_LIMIT) {
      throw serviceBusy('OP.GG request queue is full; please try again later')
    }
    await new Promise((resolve, reject) => {
      const entry = { resolve }
      entry.timer = setTimeout(() => {
        const index = upstreamQueue.indexOf(entry)
        if (index !== -1) upstreamQueue.splice(index, 1)
        reject(serviceBusy('OP.GG request queue timed out; please try again later'))
      }, UPSTREAM_QUEUE_TIMEOUT)
      upstreamQueue.push(entry)
    })
  } else {
    activeUpstreamRequests += 1
  }

  try {
    return await task()
  } finally {
    const next = upstreamQueue.shift()
    if (next) {
      clearTimeout(next.timer)
      next.resolve()
    } else {
      activeUpstreamRequests -= 1
    }
  }
}

export async function fetchOpgg(url, options = {}) {
  const startedAt = Date.now()
  const method = options.method ?? 'GET'
  try {
    const result = await withUpstreamLimit(async () => {
      const response = await fetch(url, options)
      const body = await response.text()
      return { status: response.status, ok: response.ok, headers: response.headers, text: () => Promise.resolve(body) }
    })
    console.info(`[opgg:http] ${method} ${url} ${result.status} ${Date.now() - startedAt}ms`)
    return result
  } catch (error) {
    console.error(`[opgg:http] ${method} ${url} failed ${Date.now() - startedAt}ms: ${error.message}`)
    throw error
  }
}

async function connectMcp() {
  if (!mcpConnection) {
    const client = new Client(
      { name: 'qi-shi-tft', version: '0.1.0' },
      { capabilities: {} },
    )
    const transport = new StreamableHTTPClientTransport(new URL(OP_GG_URL))
    mcpConnection = client
      .connect(transport, { timeout: MCP_TIMEOUT })
      .then(() => {
        mcpClient = client
      })
      .catch((error) => {
        mcpConnection = undefined
        throw error
      })
  }

  await mcpConnection
  return mcpClient
}

export async function callOpggTool(name, args = {}) {
  const startedAt = Date.now()
  try {
    const data = await withUpstreamLimit(() => callOpggToolResult(name, args))
    console.info(`[opgg:mcp] ${name} ${JSON.stringify(args)} success ${Date.now() - startedAt}ms`)
    return data
  } catch (error) {
    console.error(`[opgg:mcp] ${name} ${JSON.stringify(args)} failed ${Date.now() - startedAt}ms: ${error.message}`)
    throw error
  }
}

async function callOpggToolResult(name, args) {
  const client = await connectMcp()
  const result = await client.callTool({
    name,
    arguments: { ...args, client_app: CLIENT_APP },
  }, undefined, { timeout: MCP_TIMEOUT })

  if (result.isError) {
    const errorText = result.content
      ?.filter((part) => part.type === 'text')
      .map((part) => part.text)
      .join('\n')
    throw new Error(errorText || `OP.GG MCP tool failed: ${name}`)
  }

  const text = result.content
    ?.filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('\n')

  if (!text) throw new Error(`OP.GG MCP returned no data for ${name}`)

  try {
    return JSON.parse(text)
  } catch (error) {
    throw new Error(`OP.GG MCP returned invalid JSON for ${name}`, { cause: error })
  }
}

