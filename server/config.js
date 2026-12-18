import { integerEnv } from './env.js'

export const OP_GG_URL = 'https://mcp-api.op.gg/mcp'
export const OP_GG_SITE = 'https://op.gg'
export const OP_GG_CDN = 'https://c-tft-api.op.gg/img'
export const CLIENT_APP = 'QiShiTFT/0.1.0'

export const CACHE_TTL = {
  meta: integerEnv('CACHE_META_TTL_MS', 5 * 60 * 1000),
  officialCompList: integerEnv('CACHE_OFFICIAL_COMP_LIST_TTL_MS', 5 * 60 * 1000),
  officialBoard: integerEnv('CACHE_OFFICIAL_BOARD_TTL_MS', 60 * 60 * 1000),
  officialAugments: integerEnv('CACHE_OFFICIAL_AUGMENTS_TTL_MS', 60 * 60 * 1000),
  items: integerEnv('CACHE_ITEMS_TTL_MS', 60 * 60 * 1000),
  championBuild: integerEnv('CACHE_CHAMPION_BUILD_TTL_MS', 15 * 60 * 1000),
  championAppearance: integerEnv('CACHE_CHAMPION_APPEARANCE_TTL_MS', 12 * 60 * 60 * 1000),
}
