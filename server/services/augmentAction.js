import { OP_GG_SITE } from '../config.js'
import { fetchOpgg } from '../upstream.js'

const ACTION_NAME = 'getTftCompAugmentTiersAction'
const FAILURE_COOLDOWN = 60 * 1000
const SCAN_TIMEOUT = 20 * 1000
const MAX_SCRIPTS = 96

let resolvedAction
let discovery
let lastFailure
let lastForcedScan

export function getActionScriptUrls(html) {
  const urls = new Set()
  for (const [, source] of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)) {
    if (!source.startsWith('/') && !source.startsWith('https://s-stats-platform-cdn.op.gg/')) continue
    const url = new URL(source.replace(/&amp;/g, '&'), OP_GG_SITE)
    if (
      url.protocol === 'https:' &&
      (url.hostname === 'op.gg' || url.hostname === 's-stats-platform-cdn.op.gg') &&
      (url.pathname.startsWith('/_next/static/chunks/') ||
        url.pathname.startsWith('/app-router/_next/static/chunks/')) &&
      url.pathname.endsWith('.js')
    ) {
      urls.add(url.href)
    }
  }
  return [...urls]
}

async function discoverAction(scriptUrls) {
  if (!scriptUrls.length || scriptUrls.length > MAX_SCRIPTS) {
    throw new Error('OP.GG augment action scripts are missing or exceed the scan limit')
  }

  const deadline = Date.now() + SCAN_TIMEOUT
  for (const url of [...scriptUrls].reverse()) {
    const remaining = deadline - Date.now()
    if (remaining <= 0) throw new Error('OP.GG augment action discovery timed out')

    const response = await fetchOpgg(url, {
      redirect: 'error',
      signal: AbortSignal.timeout(Math.min(remaining, 5000)),
    })
    if (!response.ok) throw new Error(`OP.GG action script returned HTTP ${response.status}`)

    const text = await response.text()
    const matches = [...text.matchAll(
      /\.createServerReference\)\(\s*["']([0-9a-f]{40,64})["']\s*,[^)]{0,256}?,\s*["']getTftCompAugmentTiersAction["']\s*\)/g,
    )]
    const ids = [...new Set(matches.map((match) => match[1]))]
    if (ids.length > 1) throw new Error(`OP.GG returned ambiguous ${ACTION_NAME} identifiers`)
    if (ids.length === 1) return { id: ids[0], url }
  }

  throw new Error(`OP.GG ${ACTION_NAME} was not found in the page scripts`)
}

export async function getAugmentActionId(scriptUrls, force = false) {
  if (!force && resolvedAction && scriptUrls.includes(resolvedAction.url)) {
    return resolvedAction.id
  }
  if (discovery) return (await discovery).id
  if (lastFailure && Date.now() - lastFailure.time < FAILURE_COOLDOWN) {
    throw new Error(`OP.GG augment action discovery is cooling down: ${lastFailure.message}`)
  }
  const scriptKey = scriptUrls.join('\n')
  if (
    force && resolvedAction && lastForcedScan?.key === scriptKey &&
    Date.now() - lastForcedScan.time < FAILURE_COOLDOWN
  ) {
    return resolvedAction.id
  }

  discovery = discoverAction(scriptUrls)
  try {
    const action = await discovery
    if (force) lastForcedScan = { key: scriptKey, time: Date.now() }
    if (resolvedAction?.id !== action.id) {
      console.info('[official-augments] OP.GG augment action identifier updated')
    }
    resolvedAction = action
    lastFailure = undefined
    return action.id
  } catch (error) {
    lastFailure = { time: Date.now(), message: error.message }
    throw error
  } finally {
    discovery = undefined
  }
}
