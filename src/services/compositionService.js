async function fetchJson(url, options = {}) {
  const startedAt = performance.now()
  const method = options.method ?? 'GET'
  let responseStatus = ''
  console.info(`[api] ${method} ${url} started`)
  try {
    const response = await fetch(url, options)
    responseStatus = String(response.status)
    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || `Request failed with status ${response.status}`)
    }

    console.info(`[api] ${method} ${url} ${response.status} ${Math.round(performance.now() - startedAt)}ms`)
    return data
  } catch (error) {
    const status = error.name === 'AbortError' ? 'cancelled' : 'failed'
    const message = `[api] ${method} ${url} ${responseStatus} ${status} ${Math.round(performance.now() - startedAt)}ms: ${error.message}`
    if (error.name === 'AbortError') console.info(message)
    else console.error(message)
    throw error
  }
}

export function getCompositions({ signal } = {}) {
  return fetchJson('/api/tft/meta', { signal })
}

export function getCompositionDetails(compositionId, { signal } = {}) {
  return fetchJson(
    `/api/tft/compositions/${encodeURIComponent(compositionId)}/details`,
    { signal },
  )
}

export function getRawMetaDecks({ signal } = {}) {
  return fetchJson('/api/debug/tft/meta-decks', { signal })
}

export function getChampionItems(championId, { signal } = {}) {
  return fetchJson(
    `/api/tft/champions/${encodeURIComponent(championId)}/items`,
    { signal },
  )
}

export function getChampionAssets(championIds, { signal } = {}) {
  const ids = championIds.map(encodeURIComponent).join(',')
  return fetchJson(`/api/tft/champions/assets?ids=${ids}`, { signal })
}
