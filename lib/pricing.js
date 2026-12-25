import { t } from './i18n.js'
/**
 * 参考价表与费用换算（客户端无关）。
 *
 * 价格按**模型 id** 索引，并支持 `provider/model` 精确键与 `provider/*` 通配键，
 * 因此在任何 DSH 部署里都能按会话记录中的 provider/model 直接计价，不依赖特定
 * 客户端。两种价格结构：
 *   flat          {input, output, cached}
 *   peak/offpeak  {peak:{...}, offpeak:{...}}  —— 按消息时间判定高峰 / 空闲
 * 单位：元 / 百万 tokens。
 *
 * 字段口径与 DSH 的 TokenUsage 对齐：
 *   inputTokens      未缓存输入
 *   cacheReadTokens  缓存命中输入
 *   cacheWriteTokens 缓存写入（DSH 多数路由为 0）
 *   outputTokens     输出
 * 费用 = 未缓存输入×input + (缓存命中 + 缓存写入)×cached + 输出×output
 */
import { readFileSync } from 'node:fs'

/** 北京时间偏移；峰谷判定与日界都按此时区。 */
export const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000

/** 价格规则缓存：同一 provider/model 只解析一次。 */
export class PriceCache {
  constructor(models) {
    this.models = models ?? {}
    this.cache = new Map()
  }

  /** 解析一个 `provider/model` 组合的计价规则；未配置返回 null。 */
  get(provider, model) {
    const key = `${provider ?? ''}\u0000${model ?? ''}`
    if (this.cache.has(key)) return this.cache.get(key)
    const entry = this.#lookup(provider, model)
    const result = entry === null ? null : parseRule(entry)
    this.cache.set(key, result)
    return result
  }

  /** 展示名：display_name 优先，否则回退 `provider/model`。 */
  label(provider, model) {
    const entry = this.#lookup(provider, model)
    const displayName = entry === null ? undefined : entry.display_name
    if (typeof displayName === 'string' && displayName !== '') return displayName
    if (provider === null || provider === undefined || provider === '') return String(model ?? t('analytics.unknown_model'))
    return `${provider}/${model}`
  }

  #lookup(provider, model) {
    if (model === null || model === undefined || model === '') return null
    const candidates = []
    if (provider !== null && provider !== undefined && provider !== '') {
      candidates.push(`${provider}/${model}`, `${provider}/*`)
    }
    candidates.push(String(model))
    for (const candidate of candidates) {
      const entry = this.models[candidate]
      if (entry !== null && entry !== undefined && typeof entry === 'object' && !Array.isArray(entry)) return entry
    }
    return null
  }
}

function parseRates(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
  const input = Number.isFinite(value.input) ? Number(value.input) : null
  const output = Number.isFinite(value.output) ? Number(value.output) : null
  if (input === null || output === null) return null
  const cached = Number.isFinite(value.cached) ? Number(value.cached) : input
  return { input, output, cached }
}

function parseRule(entry) {
  if (entry.peak !== undefined || entry.offpeak !== undefined) {
    let peak = parseRates(entry.peak)
    let offpeak = parseRates(entry.offpeak)
    peak = peak ?? offpeak
    offpeak = offpeak ?? peak
    return peak === null ? null : { peak, offpeak }
  }
  const flat = parseRates(entry)
  return flat === null ? null : { flat }
}

/** 读取价表；文件缺失或损坏时返回空映射（此时只统计 token，不折算费用）。 */
export function loadPricing(path) {
  try {
    const data = JSON.parse(readFileSync(path, 'utf8'))
    const models = {}
    const raw = data.models
    if (raw !== null && typeof raw === 'object' && !Array.isArray(raw)) {
      for (const [key, value] of Object.entries(raw)) {
        if (key.startsWith('_')) continue
        if (value !== null && typeof value === 'object' && !Array.isArray(value)) models[key] = value
      }
    }
    return {
      models,
      currency: typeof data.currency === 'string' && data.currency !== '' ? data.currency : 'CNY',
      version: typeof data._version === 'string' ? data._version : null
    }
  } catch {
    return { models: {}, currency: 'CNY', version: null }
  }
}

/** 高峰时段：北京时间周一至周五 9:00-12:00、14:00-18:00。 */
export function isPeakHour(ms) {
  const local = new Date((Number(ms) || 0) + BEIJING_OFFSET_MS)
  const weekday = local.getUTCDay()
  if (weekday === 0 || weekday === 6) return false
  const hour = local.getUTCHours()
  return (hour >= 9 && hour < 12) || (hour >= 14 && hour < 18)
}

/** 单条用量记录的费用；rule 为 PriceCache.get() 的返回值，null 表示未配置单价。 */
export function usageCost(rule, usage, timeMs) {
  if (rule === null) return null
  const unit = rule.flat ?? (isPeakHour(timeMs) ? rule.peak : rule.offpeak)
  const input = Number(usage.inputTokens) || 0
  const cacheRead = Number(usage.cacheReadTokens) || 0
  const cacheWrite = Number(usage.cacheWriteTokens) || 0
  const output = Number(usage.outputTokens) || 0
  return (input / 1e6) * unit.input
    + ((cacheRead + cacheWrite) / 1e6) * unit.cached
    + (output / 1e6) * unit.output
}

/** 北京时间 YYYY-MM-DD。 */
export function beijingYmd(ms) {
  return new Date((Number(ms) || 0) + BEIJING_OFFSET_MS).toISOString().slice(0, 10)
}
