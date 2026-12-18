import { CACHE_TTL, OP_GG_SITE } from '../config.js'
import { getCached } from '../cache.js'
import { fetchOpgg } from '../upstream.js'
import { getActionScriptUrls, getAugmentActionId } from './augmentAction.js'
import { normalizeBoardPosition } from './normalization.js'

let actionScriptUrls = []

function decodeHtmlEntities(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/gi, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
}

function parseJsonObjectAt(value, start) {
  let depth = 0
  let inString = false
  let escaped = false

  for (let index = start; index < value.length; index += 1) {
    const character = value[index]
    if (inString) {
      if (escaped) escaped = false
      else if (character === '\\') escaped = true
      else if (character === '"') inString = false
    } else if (character === '"') {
      inString = true
    } else if (character === '{') {
      depth += 1
    } else if (character === '}') {
      depth -= 1
      if (depth === 0) return JSON.parse(value.slice(start, index + 1))
    }
  }

  throw new Error('OP.GG embedded comp data was incomplete')
}

function parseOfficialCompPayload(html) {
  for (const [, script] of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) {
    const push = script.match(/self\.__next_f\.push\(([\s\S]*?)\);?$/)
    if (!push) continue

    let payload
    try {
      payload = JSON.parse(push[1])
    } catch (error) {
      throw new Error('OP.GG comp page contained invalid embedded data', {
        cause: error,
      })
    }

    const chunk = payload?.[1]
    if (typeof chunk !== 'string') continue

    const sourceIndex = chunk.indexOf('"source":"v4"')
    if (sourceIndex < 1) continue

    const dataStart = sourceIndex - 1
    if (chunk[dataStart] !== '{') {
      throw new Error('OP.GG embedded comp data had an unexpected structure')
    }

    const data = parseJsonObjectAt(chunk, dataStart)
    if (
      data.source !== 'v4' ||
      data.status !== 'ready' ||
      !Array.isArray(data.comps) ||
      !Array.isArray(data.traits) ||
      !data.generation
    ) {
      throw new Error('OP.GG comp page returned incomplete embedded data')
    }

    return data
  }

  throw new Error('OP.GG comp page did not contain its deck data')
}

function getCompListUrl() {
  return new URL(
    '/zh-tw/tft/meta-trends/comps?region=global&tier=PLATINUM%2B&window=72',
    OP_GG_SITE,
  )
}

async function getFreshActionScripts() {
  const cacheKey = `official-action-scripts:${actionScriptUrls.join('|')}`
  actionScriptUrls = await getCached(cacheKey, 60 * 1000, async () => {
    const response = await fetchOpgg(getCompListUrl(), { signal: AbortSignal.timeout(10000) })
    if (!response.ok) throw new Error(`OP.GG comp list returned HTTP ${response.status}`)
    return getActionScriptUrls(await response.text())
  })
  return actionScriptUrls
}

export async function getOfficialCompDeckDetails() {
  return getCached('official-comp-list', CACHE_TTL.officialCompList, async () => {
    const url = getCompListUrl()
    const response = await fetchOpgg(url, { signal: AbortSignal.timeout(10000) })
    if (!response.ok) {
      throw new Error(`OP.GG comp list returned HTTP ${response.status}`)
    }

    const html = await response.text()
    const payload = parseOfficialCompPayload(html)
    const scripts = getActionScriptUrls(html)
    const compsById = new Map(payload.comps.map((comp) => [comp.id, comp]))
    const decks = []
    const cards = html.matchAll(
      /<article id="tft-comp-([^"]+)"[\s\S]*?(?=<article id="tft-comp-|$)/g,
    )

    for (const match of cards) {
      const cardHtml = match[0]
      const comp = compsById.get(match[1])
      if (!comp) {
        throw new Error(`OP.GG comp page was missing data for ${match[1]}`)
      }

      const traitLabels = [
        ...cardHtml.matchAll(/aria-label="(\d+)\s+([^"]+)"/g),
      ].map(([, count, name]) => ({
        count: Number(count),
        name: decodeHtmlEntities(name),
      })).filter((trait) => !/\s·\s每局不同的羈絆(?:\s·|$)/.test(trait.name))
      if (
        traitLabels.length !== comp.traits.length ||
        traitLabels.some((trait, index) => trait.count !== comp.traits[index].count)
      ) {
        throw new Error(`OP.GG trait labels did not match comp data for ${comp.id}`)
      }

      const cardUnits = [
        ...cardHtml.matchAll(
          /<a\b[^>]*href="\/zh-tw\/tft\/meta-trends\/champion\/([^"?&]+)[^"]*"[^>]*>([\s\S]*?)<\/a>/g,
        ),
      ]
      if (cardUnits.length !== comp.units.length) {
        throw new Error(`OP.GG roster did not match comp data for ${comp.id}`)
      }

      const units = cardUnits.map(([, key, unitHtml], index) => {
        const unit = comp.units[index]
        const name = unitHtml.match(/aria-label="([^"]+)"/)?.[1]
        const imageUrl = unitHtml.match(/<img[^>]+src="([^"]+)"/)?.[1]
        if (!name) {
          throw new Error(`OP.GG comp ${comp.id} had a unit without a name`)
        }
        return {
          key,
          name: decodeHtmlEntities(name),
          imageUrl: imageUrl ? decodeHtmlEntities(imageUrl) : undefined,
          tier: unit.observedStar ?? unit.star,
          isCore: unit.isCore === true,
          role: unit.role,
        }
      })

      if (
        !comp.id ||
        !comp.name ||
        !comp.teamCode ||
        !comp.stats ||
        !units.length
      ) {
        throw new Error(`OP.GG comp ${comp.id} was missing required data`)
      }

      decks.push({
        id: comp.id,
        name: { en_US: comp.name, zh_TW: comp.name },
        teamCode: comp.teamCode,
        stat: {
          opTier: comp.stats.tier,
          deck: {
            avgPlacement: comp.stats.avgPlacement,
            top4Rate: comp.stats.top4Rate,
            winRate: comp.stats.winRate,
            compsCount: comp.stats.count,
          },
        },
        units,
        traits: comp.traits.map((trait, index) => ({
          key: String(trait.trait),
          name: traitLabels[index].name,
          numUnits: trait.count,
          style: trait.style,
        })),
        deckId: comp.id,
        artifactVersion: payload.generation.artifactVersion,
        runId: payload.generation.runId,
        unitIds: units.map((unit) => unit.key),
      })
    }

    if (!decks.length) {
      throw new Error('OP.GG comp list did not contain any deck cards')
    }

    actionScriptUrls = scripts
    return { generation: payload.generation, decks }
  })
}

export async function getOfficialBoardUnits(deckId) {
  return getCached(`official-board:${deckId}`, CACHE_TTL.officialBoard, async () => {
    const url = new URL('/zh-tw/tft/team-builder', OP_GG_SITE)
    url.searchParams.set('deckId', deckId)
    const response = await fetchOpgg(url, { signal: AbortSignal.timeout(10000) })
    if (!response.ok) {
      throw new Error(`OP.GG board returned HTTP ${response.status} for ${deckId}`)
    }

    const html = await response.text()
    const units = [...html.matchAll(/data-cell="([^"]+)"[^>]*data-unit="([^"]+)"/g)]
      .map((match) => {
        const [x, y] = match[1].split(',').map(Number)
        const position = normalizeBoardPosition({ x, y }, 'official')
        return position ? { unitId: match[2], position } : null
      })
      .filter(Boolean)

    if (!units.length) {
      throw new Error(`OP.GG board page did not contain unit positions for ${deckId}`)
    }

    return units
  })
}

function normalizeAugmentRecommendations(data) {
  const recommendations = {
    silver: [],
    gold: [],
    prismatic: [],
  }

  for (const rank of ['S', 'A', 'B']) {
    if (!Array.isArray(data[rank])) {
      throw new Error(`OP.GG augment data is missing the ${rank} rank group`)
    }

    for (const augment of data[rank]) {
      const color = augment.grade?.toLowerCase()
      const group = recommendations[color]
      if (!group || group.length >= 3) continue
      if (
        typeof augment.key !== 'string' ||
        typeof augment.name !== 'string' ||
        typeof augment.imageUrl !== 'string' ||
        typeof augment.description !== 'string'
      ) {
        throw new Error('OP.GG returned an augment with an unexpected data shape')
      }

      group.push({
        id: augment.key,
        name: augment.name,
        description: augment.description,
        imageUrl: augment.imageUrl,
        color,
        rank,
      })
    }
  }

  return recommendations
}

export async function getOfficialAugmentRecommendations(
  officialDeck,
  setNumber,
  patch,
) {
  const cacheKey = `official-augments:${officialDeck.deckId}:${officialDeck.runId}`
  return getCached(cacheKey, CACHE_TTL.officialAugments, async () => {
    const set = Number(setNumber)
    if (
      !officialDeck.artifactVersion ||
      !officialDeck.runId ||
      !Number.isInteger(set) ||
      !patch
    ) {
      throw new Error(`OP.GG comp generation is incomplete for ${officialDeck.deckId}`)
    }

    const url = new URL('/zh-tw/tft/meta-trends/comps', OP_GG_SITE)
    url.searchParams.set('deckId', officialDeck.deckId)
    url.searchParams.set('region', 'global')
    url.searchParams.set('tier', 'PLATINUM+')
    url.searchParams.set('window', '72')
    const body = JSON.stringify([
        {
          deckId: officialDeck.deckId,
          generation: {
            artifactVersion: officialDeck.artifactVersion,
            runId: officialDeck.runId,
            set,
            patch: String(patch),
          },
          region: 'global',
          window: 72,
          locale: 'zh-tw',
        },
      ])
    const requestAugments = (actionId) => fetchOpgg(url, {
      method: 'POST',
      headers: {
        accept: 'text/x-component',
        'content-type': 'text/plain;charset=UTF-8',
        'next-action': actionId,
        origin: OP_GG_SITE,
        referer: url.href,
      },
      body,
      signal: AbortSignal.timeout(10000),
    })
    const actionId = await getAugmentActionId(actionScriptUrls)
    let response = await requestAugments(actionId)
    let responseText = await response.text()
    if (!response.ok && (
      response.headers.get('x-nextjs-action-not-found') === '1' ||
      /failed to find server action/i.test(responseText)
    )) {
      const refreshedActionId = await getAugmentActionId(await getFreshActionScripts(), true)
      if (refreshedActionId !== actionId) {
        response = await requestAugments(refreshedActionId)
        responseText = await response.text()
      }
    }
    if (!response.ok) {
      throw new Error(
        `OP.GG augment data returned HTTP ${response.status} for ${officialDeck.deckId}`,
      )
    }

    const payloadLine = responseText
      .split(/\r?\n/)
      .find((line) => line.startsWith('1:'))
    if (!payloadLine) {
      throw new Error(`OP.GG augment data was malformed for ${officialDeck.deckId}`)
    }

    let payload
    try {
      payload = JSON.parse(payloadLine.slice(2))
    } catch (error) {
      throw new Error(`OP.GG augment data was invalid for ${officialDeck.deckId}`, {
        cause: error,
      })
    }
    if (payload.ok !== true || !payload.data) {
      throw new Error(
        `OP.GG could not provide augment data for ${officialDeck.deckId}: ${payload.reason ?? 'unknown error'}`,
      )
    }

    return normalizeAugmentRecommendations(payload.data)
  })
}

