import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST_DIR = path.join(ROOT_DIR, 'dist')

const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
}

export async function sendStaticFile(response, pathname) {
  const requestedPath = pathname === '/' ? '/index.html' : decodeURIComponent(pathname)
  const filePath = path.resolve(DIST_DIR, `.${requestedPath}`)

  if (!filePath.startsWith(`${DIST_DIR}${path.sep}`)) {
    response.writeHead(403).end('Forbidden')
    return
  }

  try {
    const fileInfo = await stat(filePath)
    const resolvedPath = fileInfo.isDirectory()
      ? path.join(filePath, 'index.html')
      : filePath
    const content = await readFile(resolvedPath)
    response.writeHead(200, {
      'Content-Type': contentTypes[path.extname(resolvedPath)] ?? 'application/octet-stream',
    })
    response.end(content)
  } catch {
    response.writeHead(404).end('Not found')
  }
}

