/**
 * Visual configuration helpers for dsh-llm-token-usage.
 *
 * The Host exposes these values over a loopback-only HTTP route; the client
 * renders a form and persists edits through DSH's configEditor. Keeping the
 * normalization here also gives the tests one source of truth for defaults.
 */
import { normalizeLocale } from './i18n.js'

export const CONFIG_ROUTE = '/dsh-llm-token-usage/config'

export const CONFIG_DEFAULTS = Object.freeze({
  locale: 'auto',
  autoUpdatePricing: true,
  pricingSyncIntervalMs: 86_400_000,
  cacheTtlMs: 60_000,
  maxSessions: 200
})

export const CONFIG_KEYS = Object.freeze([
  'locale',
  'pricingPath',
  'autoUpdatePricing',
  'pricingSyncIntervalMs',
  'balancePath',
  'templatePath',
  'cacheTtlMs',
  'maxSessions'
])

export class ConfigInputError extends Error {
  constructor(field, code) {
    super(`Invalid plugin setting at ${field}: ${code}`)
    this.name = 'ConfigInputError'
    this.field = field
    this.code = code
  }
}

const PATH_FIELDS = ['pricingPath', 'balancePath', 'templatePath']

function textOrEmpty(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function finiteOr(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

/** Effective values as the running plugin reads them, plus editable defaults. */
export function effectiveConfig(config = {}) {
  const source = config !== null && typeof config === 'object' ? config : {}
  return {
    locale: normalizeLocale(source.locale) ?? CONFIG_DEFAULTS.locale,
    pricingPath: textOrEmpty(source.pricingPath),
    autoUpdatePricing: source.autoUpdatePricing !== false,
    pricingSyncIntervalMs: finiteOr(source.pricingSyncIntervalMs, CONFIG_DEFAULTS.pricingSyncIntervalMs),
    balancePath: textOrEmpty(source.balancePath),
    templatePath: textOrEmpty(source.templatePath),
    cacheTtlMs: finiteOr(source.cacheTtlMs, CONFIG_DEFAULTS.cacheTtlMs),
    maxSessions: finiteOr(source.maxSessions, CONFIG_DEFAULTS.maxSessions)
  }
}

function has(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key)
}

/** Validate a partial update from the form and return only the provided fields. */
export function validateConfigPatch(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new ConfigInputError('$', 'invalid-object')
  }
  const patch = {}
  if (has(input, 'locale')) {
    if (input.locale !== 'auto' && normalizeLocale(input.locale) === null) {
      throw new ConfigInputError('locale', 'invalid-locale')
    }
    patch.locale = input.locale === 'auto' ? 'auto' : normalizeLocale(input.locale)
  }
  if (has(input, 'autoUpdatePricing')) {
    if (typeof input.autoUpdatePricing !== 'boolean') {
      throw new ConfigInputError('autoUpdatePricing', 'invalid-boolean')
    }
    patch.autoUpdatePricing = input.autoUpdatePricing
  }
  if (has(input, 'pricingSyncIntervalMs')) {
    if (!Number.isInteger(input.pricingSyncIntervalMs) || input.pricingSyncIntervalMs < 360_000) {
      throw new ConfigInputError('pricingSyncIntervalMs', 'invalid-interval')
    }
    patch.pricingSyncIntervalMs = input.pricingSyncIntervalMs
  }
  if (has(input, 'cacheTtlMs')) {
    if (!Number.isInteger(input.cacheTtlMs) || input.cacheTtlMs < 0) {
      throw new ConfigInputError('cacheTtlMs', 'invalid-cache')
    }
    patch.cacheTtlMs = input.cacheTtlMs
  }
  if (has(input, 'maxSessions')) {
    if (!Number.isInteger(input.maxSessions) || input.maxSessions < 1 || input.maxSessions > 10_000) {
      throw new ConfigInputError('maxSessions', 'invalid-max-sessions')
    }
    patch.maxSessions = input.maxSessions
  }
  for (const field of PATH_FIELDS) {
    if (!has(input, field)) continue
    const value = input[field]
    if (typeof value !== 'string' || value.length > 4096 || value.includes('\0')) {
      throw new ConfigInputError(field, 'invalid-path')
    }
    patch[field] = value.trim()
  }
  if (Object.keys(patch).length === 0) throw new ConfigInputError('$', 'empty')
  return patch
}

function isDefaultValue(key, value) {
  if (key === 'locale') return value === CONFIG_DEFAULTS.locale
  if (key === 'autoUpdatePricing') return value === CONFIG_DEFAULTS.autoUpdatePricing
  if (key === 'pricingSyncIntervalMs') return value === CONFIG_DEFAULTS.pricingSyncIntervalMs
  if (key === 'cacheTtlMs') return value === CONFIG_DEFAULTS.cacheTtlMs
  if (key === 'maxSessions') return value === CONFIG_DEFAULTS.maxSessions
  if (PATH_FIELDS.includes(key)) return value === ''
  return false
}

/** Build the next raw row config, preserving unknown fields and dropping default overrides. */
export function nextConfig(current = {}, patch = {}) {
  const next = { ...(current !== null && typeof current === 'object' ? current : {}) }
  for (const [key, value] of Object.entries(patch)) {
    if (isDefaultValue(key, value)) delete next[key]
    else next[key] = value
  }
  return next
}

/** Remove every setting this visual editor owns, keeping unrelated row config intact. */
export function resetConfig(current = {}) {
  const next = { ...(current !== null && typeof current === 'object' ? current : {}) }
  for (const key of CONFIG_KEYS) delete next[key]
  return next
}
