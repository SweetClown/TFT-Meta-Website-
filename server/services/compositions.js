import { CACHE_TTL } from '../config.js'
import { getCached } from '../cache.js'
import { normalizeDeck } from './normalization.js'
import { getOfficialCompDeckDetails, getOfficialBoardUnits, getOfficialAugmentRecommendations } from './officialComps.js'

function getChampionLookupKey(value) {
  return String(value)
    .replace(/^DA_/i, '')
    .replace(/\d+/g, '')
    .replace(/(?:superstar|indie)$/i, '')
    .replace(/[^a-z]/gi, '')
    .toLowerCase()
}

function mapOfficialBoardPositions(deck, officialUnits) {
  const unitKeysByLookup = new Map()
  const ambiguousKeys = new Set()

  for (const unit of deck.units) {
    const key = getChampionLookupKey(unit.key)
    if (!key || ambiguousKeys.has(key)) continue
    const existingUnitKey = unitKeysByLookup.get(key)
    if (existingUnitKey && existingUnitKey !== unit.key) {
      unitKeysByLookup.delete(key)
      ambiguousKeys.add(key)
    } else {
      unitKeysByLookup.set(key, unit.key)
    }
  }

  const positions = new Map()
  const occupiedCells = new Set()
  for (const officialUnit of officialUnits) {
    const unitKey =
      deck.units.find((unit) => unit.key === officialUnit.unitId)?.key ??
      unitKeysByLookup.get(getChampionLookupKey(officialUnit.unitId))
    if (!unitKey) continue

    const cellKey = `${officialUnit.position.x}-${officialUnit.position.y}`
    if (occupiedCells.has(cellKey)) continue

    const unitPositions = positions.get(unitKey) ?? []
    unitPositions.push(officialUnit.position)
    positions.set(unitKey, unitPositions)
    occupiedCells.add(cellKey)
  }

  const mappedPositionCount = [...positions.values()].reduce(
    (count, unitPositions) => count + unitPositions.length,
    0,
  )
  if (!mappedPositionCount) {
    console.warn(`[official-positions] No comp units matched the official board for "${deck.name?.zh_TW}"`)
    return positions
  }

  const rosterCoverage = mappedPositionCount / deck.units.length
  const boardCoverage = mappedPositionCount / officialUnits.length
  if (rosterCoverage < 0.6 || boardCoverage < 0.6) {
    console.warn(
      `[official-positions] Rejected incomplete board data for "${deck.name?.zh_TW}" (${mappedPositionCount}/${deck.units.length} comp units, ${mappedPositionCount}/${officialUnits.length} board units)`,
    )
    return new Map()
  }

  return positions
}

function getGenerationTimestamp(runId) {
  const match = runId.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/)
  if (!match) {
    throw new Error('OP.GG comp generation returned an invalid run ID')
  }

  const [, year, month, day, hour, minute, second] = match
  return new Date(
    `${year}-${month}-${day}T${hour}:${minute}:${second}Z`,
  ).toISOString()
}

export async function getMetaResponse() {
  return getCached('meta', CACHE_TTL.meta, async () => {
    const officialCompData = await getOfficialCompDeckDetails()

    if (!officialCompData.decks.length) {
      throw new Error('OP.GG returned incomplete official comp data')
    }

    const { decks, generation } = officialCompData
    const compositions = decks.map((deck) =>
      normalizeDeck(deck, generation.set, null, null),
    )
    const totalMatches = compositions.reduce((total, composition) => total + composition.stats.matches, 0)
    const topFourRate = totalMatches
      ? compositions.reduce(
          (total, composition) => total + composition.stats.topFourRate * composition.stats.matches,
          0,
        ) / totalMatches
      : 0

    return {
      source: 'OP.GG',
      updatedAt: getGenerationTimestamp(generation.runId),
      set: generation.set,
      version: generation.patch,
      averageTopFourRate: Number(topFourRate.toFixed(1)),
      compositions,
    }
  })
}

export async function getCompositionDetails(deckId) {
  const { decks, generation } = await getOfficialCompDeckDetails()
  const deck = decks.find((candidate) => candidate.id === deckId)
  if (!deck) {
    const error = new Error(`Unknown TFT composition ID: ${deckId}`)
    error.statusCode = 404
    throw error
  }

  const [board, augments] = await Promise.allSettled([
    getOfficialBoardUnits(deck.deckId),
    getOfficialAugmentRecommendations(deck, generation.set, generation.patch),
  ])
  const errors = {}
  let positions = new Map()
  if (board.status === 'fulfilled') {
    positions = mapOfficialBoardPositions(deck, board.value)
    if (!positions.size) errors.positions = 'OP.GG 站位資料無法與陣容配對'
  } else {
    errors.positions = board.reason.message
    console.warn(`[official-positions] ${deck.name?.zh_TW}: ${errors.positions}`)
  }
  if (augments.status === 'rejected') {
    errors.augments = augments.reason.message
    console.warn(`[official-augments] ${deck.name?.zh_TW}: ${errors.augments}`)
  }
  const composition = normalizeDeck(
    deck,
    generation.set,
    positions,
    augments.status === 'fulfilled' ? augments.value : null,
  )
  return {
    id: deck.id,
    champions: composition.champions,
    recommendedAugments: composition.recommendedAugments,
    errors,
  }
}

