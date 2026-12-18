import { OP_GG_CDN } from '../config.js'

export function toPercent(value) {
  const numericValue = Number(value)
  if (value == null || value === '' || !Number.isFinite(numericValue)) {
    throw new Error('OP.GG returned an invalid rate')
  }
  return Number((numericValue <= 1 ? numericValue * 100 : numericValue).toFixed(1))
}

export function labelFromId(value) {
  return String(value)
    .replace(/^DA_/, '')
    .replace(/^TFT\d+_/, '')
    .replace(/^\d+_/, '')
    .replace(/\d+(?=_)/g, '')
    .replace(/\d+$/, '')
    .replace(/_UniqueTrait$/i, '')
    .replace(/_Trait$/i, '')
    .replace(/_/g, ' ')
    .replace(/\bRn\s*B\b/gi, 'R&B')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim()
}

const CHAMPION_NAMES_ZH_TW = {
  DA_AkaliKDA19: '阿卡莉 K/DA',
  DA_Alune19: '亞露妮',
  DA_Amumu19: '阿姆姆',
  DA_Annie19: '安妮',
  DA_Ashe19: '艾希',
  DA_Aurora19: '歐羅拉',
  DA_Braum19: '布朗姆',
  DA_Briar19: '布蕾爾',
  DA_Camille19: '卡蜜兒',
  DA_DrMundo19: '蒙多醫生',
  DA_Ekko19: '艾克',
  DA_Evelynn19: '伊芙琳',
  DA_Galio19: '加里歐',
  DA_Garen19: '蓋倫',
  DA_Gnar19: '吶兒',
  DA_Gragas19: '古拉格斯',
  DA_Graves19: '葛雷夫',
  DA_Janna19: '珍娜',
  DA_Jax19: '賈克斯',
  DA_Jhin19: '燼',
  DA_Jinx19: '吉茵珂絲',
  DA_KSante19: '凱莎帝',
  DA_Kayn19: '慨影',
  DA_Kennen19: '凱能',
  DA_Kobuko19: '可布柯',
  DA_LeeSin19: '李星',
  DA_Leona19: '雷歐娜',
  DA_Lillia19: '莉莉亞',
  DA_Lucian19: '路西恩',
  DA_Lulu19: '露璐',
  DA_Mel19: '梅爾',
  DA_MissFortune19: '好運姐',
  DA_Nasus19: '納瑟斯',
  DA_Neeko19: '妮可',
  DA_Olaf19: '歐拉夫',
  DA_Pyke19: '派克',
  DA_Qiyana19: '姬亞娜',
  DA_Seraphine19_Indie: '瑟菈紛',
  DA_Shyvana19: '希瓦娜',
  DA_Smeech19: '斯密奇',
  DA_Swain19: '斯溫',
  DA_Syndra19: '星朵拉',
  DA_Taric19: '塔里克',
  DA_Teemo19: '提摩',
  DA_Thresh19: '瑟雷西',
  DA_Tristana19: '崔絲塔娜',
  DA_TwistedFate19: '逆命',
  DA_Vayne19: '汎',
  DA_Vi19: '菲艾',
  DA_Viego19: '維爾戈',
  DA_Vladimir19: '弗拉迪米爾',
  DA_Wukong19: '悟空',
  DA_Xayah19: '剎雅',
  DA_Yasuo19: '犽宿',
  DA_Yone19: '犽凝',
  DA_Yorick19: '約瑞科',
  DA_Yuumi19: '悠咪',
  DA_Zac19: '札克',
  DA_Ziggs19: '希格斯',
}

const TRAIT_NAMES_ZH_TW = {
  DA_Amumu19_UniqueTrait: '阿姆姆',
  DA_Arcanist19: '秘術師',
  DA_Bodyguard19: '保鑣',
  DA_Choreographer19: '編舞者',
  DA_DemonVision19: '惡魔視野',
  DA_DrMundo19_UniqueTrait: '蒙多醫生',
  DA_EDM19: 'EDM',
  DA_Encore19: '安可',
  DA_Frontman19: '主唱',
  DA_Garen19_UniqueTrait: '蓋倫',
  DA_GlitterBomb19: '閃耀炸彈',
  DA_Heartsteel19: '心鋼',
  DA_Heavenscale19: '天龍',
  DA_Hitmaker19: '熱門製作人',
  DA_Illbeats19: '節拍大師',
  DA_IonicSpark19: '離子火花',
  DA_Janna19_UniqueTrait: '珍娜',
  DA_Jazz19: '爵士樂',
  DA_Juggernaut19: '重裝戰士',
  DA_KDA19: 'K/DA',
  DA_Manager19: '經紀人',
  DA_MissFortune19_UniqueTrait: '好運姐',
  DA_Mosher19: '舞者',
  DA_OceanSong19: '海洋之歌',
  DA_Pentakill19: '五殺樂團',
  DA_Prodigy19: '天才',
  DA_Renegade19: '叛徒',
  DA_RnB19: 'R&B',
  DA_Seraphine19_IndieTrait: '瑟菈紛 獨立樂團',
  DA_Swiftstriker19: '迅捷射手',
  DA_Teemo19_UniqueTrait: '提摩',
  DA_TwistedFate19_UniqueTrait: '逆命',
  DA_Trickshot19: '神射手',
  DA_TrueDamage19: '真實傷害',
  DA_Virtuosos19: '演奏家',
}

function fallbackChampionImage(championId, setNumber) {
  const slug = String(championId)
    .replace(/^DA_/, '')
    .replace(/^TFT\d+_/, '')
    .replace(/^\d+_/, '')
    .split('_')[0]
    .replace(/\d+$/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()

  return `${OP_GG_CDN}/set/${setNumber}/tft-champion/tiles/${slug}.jpg`
}

export function normalizeBoardPosition(cell, source, level = null) {
  const column = Number(cell?.x)
  const row = Number(cell?.y)
  if (
    !Number.isInteger(column) ||
    column < 1 ||
    column > 7 ||
    !Number.isInteger(row) ||
    row < 1 ||
    row > 4
  ) {
    return null
  }

  return {
    x: column,
    y: row,
    source,
    level: Number.isInteger(level) ? level : null,
  }
}

function getDeckBoardPositions(deck, officialPositions) {
  if (officialPositions?.size) return officialPositions

  const positions = new Map()
  const occupiedCells = new Set()

  for (const unit of deck.units) {
    const position = normalizeBoardPosition(unit.cell, 'deck')
    if (!position) continue

    const cellKey = `${position.x}-${position.y}`
    if (occupiedCells.has(cellKey)) continue

    const unitPositions = positions.get(unit.key) ?? []
    unitPositions.push(position)
    positions.set(unit.key, unitPositions)
    occupiedCells.add(cellKey)
  }

  return positions
}

function normalizeUnit(unit, deckName, setNumber, boardPosition) {
  const englishName = labelFromId(unit.key)
  const name = unit.name ?? CHAMPION_NAMES_ZH_TW[unit.key] ?? englishName
  const nameKey = englishName.toLowerCase().replace(/[^a-z0-9]/g, '')
  const deckKey = deckName.toLowerCase().replace(/[^a-z0-9]/g, '')
  const isCarry =
    unit.role === 'carry' || (nameKey.length > 2 && deckKey.includes(nameKey))
  const position = boardPosition
    ? boardPosition.y >= 3
      ? '前排'
      : '後排'
    : '站位未提供'
  const role = isCarry
    ? 'carry'
    : unit.role === 'tank' || position === '前排'
      ? 'frontline'
      : 'support'

  return {
    id: unit.key,
    instanceId: unit.instanceId,
    name,
    shortName: name.slice(0, 2),
    position: isCarry ? '主核心' : position,
    boardPosition,
    role,
    cost: unit.cost ?? null,
    imageUrl: unit.imageUrl ?? fallbackChampionImage(unit.key, setNumber),
    isThreeStar: Number(unit.observedStar ?? unit.tier) === 3,
    isItemCarrier: unit.isCore === true,
  }
}

export function normalizeDeck(deck, setNumber, officialPositions, recommendedAugments) {
  const stat = deck.stat?.deck ?? deck.stat?.label
  if (!deck.id || !stat || !Array.isArray(deck.units)) {
    throw new Error('OP.GG returned a meta deck with an unexpected data shape')
  }

  const stats = {
    averagePlacement: Number(stat.avgPlacement),
    topFourRate: toPercent(stat.top4Rate),
    winRate: toPercent(stat.winRate),
    matches: Number(stat.compsCount),
  }
  if (
    [stat.avgPlacement, stat.top4Rate, stat.winRate, stat.compsCount].some((value) => value == null) ||
    !Object.values(stats).every(Number.isFinite)
  ) {
    throw new Error(`OP.GG returned invalid statistics for ${deck.id}`)
  }

  const englishName = deck.name?.en_US ?? ''
  const name = deck.name?.zh_TW ?? englishName
  const boardPositions = getDeckBoardPositions(deck, officialPositions)
  const unitOccurrences = new Map()
  const champions = deck.units.map((unit) => {
    const occurrence = unitOccurrences.get(unit.key) ?? 0
    unitOccurrences.set(unit.key, occurrence + 1)
    const unitPositions = boardPositions.get(unit.key) ?? []
    return normalizeUnit(
      { ...unit, instanceId: `${unit.key}:${occurrence}` },
      englishName,
      setNumber,
      unitPositions[occurrence] ?? null,
    )
  })
  const coreChampion = champions.find((champion) => champion.role === 'carry')
  const itemCarrierIds = [
    ...new Set(
      champions
        .filter((champion) => champion.isItemCarrier)
        .map((champion) => champion.id),
    ),
  ]
  if (!itemCarrierIds.length && coreChampion) {
    itemCarrierIds.push(coreChampion.id)
  }
  const traits = (deck.traits ?? []).map((trait) => ({
    id: trait.key,
    name: trait.name ?? TRAIT_NAMES_ZH_TW[trait.key] ?? labelFromId(trait.key),
    count: Number(trait.numUnits),
    style: Number(trait.style),
  }))
  const activeTraits = traits.filter(
    (trait) => trait.style > 0 && Number.isInteger(trait.count) && trait.count > 0,
  )
  const tier = deck.stat?.opTier ?? 'A'

  return {
    id: deck.id,
    name,
    englishName,
    teamCode: typeof deck.teamCode === 'string' ? deck.teamCode : '',
    description:
      activeTraits
        .slice(0, 3)
        .map((trait) => trait.name)
        .join('・') || `OP.GG ${tier} 級推薦陣容`,
    style: tier,
    styleLabel: `${tier} 級推薦`,
    emblem: tier === 'OP' ? '✦' : tier === 'S' ? '◆' : '◇',
    tags: [tier, ...traits.map((trait) => trait.name)],
    traits: activeTraits,
    champions,
    recommendedAugments,
    itemCarrierIds,
    coreChampionId: coreChampion?.id ?? champions[0]?.id ?? '',
    items: [],
    stats,
    tip: '資料來自 OP.GG 即時陣容統計，陣容表現會隨版本與對局樣本變動。',
  }
}

