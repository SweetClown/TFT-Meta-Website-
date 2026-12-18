const UPSTREAM_FAILURE_COOLDOWN = 3 * 1000
const cache = new Map()

export function getCached(key, ttl, loader) {
  const cached = cache.get(key)
  if (cached && (cached.expiresAt === 0 || cached.expiresAt > Date.now())) {
    if (cached.error) return Promise.reject(cached.error)
    return cached.promise
  }

  const promise = Promise.resolve().then(loader)
  cache.set(key, { promise, expiresAt: 0 })

  return promise
    .then((data) => {
      cache.set(key, { promise: Promise.resolve(data), expiresAt: Date.now() + ttl })
      return data
    })
    .catch((error) => {
      if (error.statusCode >= 400 && error.statusCode < 500) {
        cache.delete(key)
      } else {
        cache.set(key, { error, expiresAt: Date.now() + UPSTREAM_FAILURE_COOLDOWN })
      }
      throw error
    })
}

