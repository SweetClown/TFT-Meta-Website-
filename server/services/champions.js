import { CACHE_TTL, OP_GG_SITE, OP_GG_CDN } from '../config.js'
import { getCached } from '../cache.js'
import { callOpggTool, fetchOpgg } from '../upstream.js'
import { getMetaResponse } from './compositions.js'
import { labelFromId, toPercent } from './normalization.js'

async function getItemCatalog() {
  return getCached('items', CACHE_TTL.items, () =>
    callOpggTool('tft_list_item_combinations', { lang: 'zh_TW' }),
  )
}

async function getChampionAppearance(champion) {
  return getCached(
    `champion-appearance:${champion.id}`,
    CACHE_TTL.championAppearance,
    async () => {
      const response = await fetchOpgg(
        `${OP_GG_SITE}/tft/meta-trends/champion/${encodeURIComponent(champion.id)}`,
        {
          headers: { Accept: 'text/html' },
          signal: AbortSignal.timeout(12000),
        },
      )

      if (!response.ok) {
        throw new Error(`OP.GG champion page returned HTTP ${response.status}`)
      }

      const html = await response.text()
      const headingStart = html.indexOf('data-slot="section-header-title"')
      const headingEnd = headingStart >= 0 ? html.indexOf('</h1>', headingStart) : -1
      const heading = headingEnd >= 0 ? html.slice(headingStart, headingEnd) : ''
      const cost = Number(heading.match(/<\/svg>\s*(\d+)\s*<\/span>/)?.[1])
      const imageUrl = html.match(
        /https:\/\/c-tft-api\.op\.gg\/img\/set\/\d+\/tft-champion\/tiles\/[^"'\s<>]+\.jpg/,
      )?.[0]

      if (!imageUrl || !Number.isInteger(cost) || cost < 1 || cost > 9) {
        throw new Error(`OP.GG champion page is missing image or cost data for ${champion.id}`)
      }

      return { id: champion.id, imageUrl, cost }
    },
  )
}

export async function getChampionAssets(ids) {
  const meta = await getMetaResponse()
  const championsById = new Map(
    meta.compositions.flatMap((composition) =>
      composition.champions.map((champion) => [champion.id, champion]),
    ),
  )
  const unknownId = ids.find((id) => !championsById.has(id))
  if (unknownId) {
    const error = new Error(`Unknown TFT champion ID: ${unknownId}`)
    error.statusCode = 404
    throw error
  }

  const assets = []
  for (let index = 0; index < ids.length; index += 3) {
    const batch = ids.slice(index, index + 3)
    const batchAssets = await Promise.all(
      batch.map(async (id) => {
        const champion = championsById.get(id)
        try {
          return await getChampionAppearance(champion)
        } catch (error) {
          console.warn(`[assets] ${id}: ${error.message}`)
          return {
            id,
            cost: null,
            imageUrl: champion.imageUrl,
            error: error.message,
          }
        }
      }),
    )
    assets.push(...batchAssets)
  }

  return { assets }
}

export async function getChampionBuild(championId) {
  const keyPattern = /^[A-Za-z0-9_]+$/
  if (!keyPattern.test(championId)) {
    const error = new Error('Invalid champion ID')
    error.statusCode = 400
    throw error
  }

  return getCached(`champion-build:${championId}`, CACHE_TTL.championBuild, async () => {
    const meta = await getMetaResponse()
    const knownChampion = meta.compositions.some((composition) =>
      composition.champions.some((champion) => champion.id === championId),
    )
    if (!knownChampion) {
      const error = new Error(`Unknown TFT champion ID: ${championId}`)
      error.statusCode = 404
      throw error
    }

    const [buildData, itemCatalog] = await Promise.all([
      getCached(`champion-builds:${championId}`, CACHE_TTL.championBuild, () =>
        callOpggTool('tft_get_champion_item_build', { champion_id: championId }),
      ),
      getItemCatalog(),
    ])
    const builds = (buildData.data ?? [])
      .filter(
        (build) =>
          build.characterId === championId &&
          Array.isArray(build.itemNames) &&
          build.itemNames.length >= 3,
      )
      .sort((left, right) => Number(right.itemCount) - Number(left.itemCount))

    if (!builds.length) {
      return {
        championId,
        championName: labelFromId(championId),
        items: [],
        stats: null,
      }
    }

    const bestBuild = builds[0]
    const itemsById = new Map(
      itemCatalog.data.map((item) => [
        item.apiName,
        {
          name: item.name,
          description: String(item.desc ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
        },
      ]),
    )

    return {
      championId,
      championName: labelFromId(championId),
      items: bestBuild.itemNames.map((id) => {
        const catalogItem = itemsById.get(id)
        return {
          id,
          name: catalogItem?.name ?? labelFromId(id),
          description: catalogItem?.description ?? '',
          imageUrl: `${OP_GG_CDN}/set/${itemCatalog.set}/tft-item/${encodeURIComponent(id)}.png`,
        }
      }),
      stats: {
        averagePlacement: Number(bestBuild.avgPlacement),
        topFourRate: toPercent(bestBuild.top4Rate),
        winRate: toPercent(bestBuild.winRate),
        matches: Number(bestBuild.itemCount),
      },
    }
  })
}

