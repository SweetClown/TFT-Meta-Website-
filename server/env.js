import { existsSync } from 'node:fs'
import { loadEnvFile } from 'node:process'

if (process.env.NODE_ENV !== 'production' && existsSync('.env')) loadEnvFile('.env')

export function integerEnv(name, fallback, min = 1, max = 2147483647) {
  const value = process.env[name]
  if (value === undefined) return fallback
  if (!/^\d+$/.test(value)) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`)
  }
  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`)
  }
  return parsed
}
