import { t } from './i18n.js'
/**
 * 钱包余额（估算）—— 对应原 Qoder 插件 0.5.0 的 balance.json。
 *
 * 期初余额由用户填写（余额存在云端，本机无法读到），插件只做**估算扣减**：
 *   剩余 ≈ 期初余额 − 自 as_of 起的参考费用
 * 因此这里永远不声称是官方余额；未配置单价的花费不计入扣减。
 *
 * 文件位置：`${DSH_HOME:-~/.dsh}/llm-token-usage/balance.json`
 *   { "balance": 100.0, "as_of": "2026-11-01" }
 * balance 为 null 表示尚未配置；as_of 缺省时按全部历史扣减。
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { BEIJING_OFFSET_MS, PriceCache, usageCost } from './pricing.js'
import { dataRoot } from './store.js'

export const BALANCE_FILE_NAME = 'balance.json'
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/u

export function resolveBalancePath(env = process.env) {
  return join(dataRoot(env), BALANCE_FILE_NAME)
}

/** 北京时间某日 00:00:00 的时间戳；日期非法返回 null。 */
export function beijingDayStart(ymd) {
  const match = DATE_RE.exec(String(ymd ?? '').trim())
  if (match === null) return null
  const ms = Date.parse(`${match[1]}-${match[2]}-${match[3]}T00:00:00.000Z`)
  if (!Number.isFinite(ms)) return null
  return ms - BEIJING_OFFSET_MS
}

function normalize(raw) {
  const balance = Number.isFinite(Number(raw?.balance)) && raw.balance !== null && raw.balance !== ''
    ? Number(raw.balance)
    : null
  const asOf = DATE_RE.test(String(raw?.as_of ?? '').trim()) ? String(raw.as_of).trim() : null
  return { balance, asOf }
}

/**
 * 读取余额配置。
 * @returns {{ path, exists, balance, asOf, error? }}
 */
export function loadBalance(path, env = process.env) {
  const target = path ?? resolveBalancePath(env)
  if (!existsSync(target)) return { path: target, exists: false, balance: null, asOf: null }
  try {
    const { balance, asOf } = normalize(JSON.parse(readFileSync(target, 'utf8')))
    return { path: target, exists: true, balance, asOf }
  } catch (error) {
    return {
      path: target,
      exists: true,
      balance: null,
      asOf: null,
      error: error instanceof Error ? error.message : String(error)
    }
  }
}

/** 原子写入余额配置，保留其它已有字段。 */
export function saveBalance(path, { balance, asOf }, env = process.env) {
  const target = path ?? resolveBalancePath(env)
  let current = {}
  try {
    current = JSON.parse(readFileSync(target, 'utf8'))
    if (current === null || typeof current !== 'object' || Array.isArray(current)) current = {}
  } catch {
    current = {}
  }
  const next = {
    ...current,
    balance: balance === null || balance === undefined ? null : Number(balance),
    as_of: asOf === null || asOf === undefined ? null : String(asOf)
  }
  if (!Number.isFinite(next.balance)) next.balance = null
  if (!DATE_RE.test(String(next.as_of ?? ''))) next.as_of = null
  mkdirSync(dirname(target), { recursive: true })
  const temporary = `${target}.tmp-${process.pid}-${Date.now()}`
  writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`, { encoding: 'utf8', mode: 0o644 })
  renameSync(temporary, target)
  return next
}

const round2 = (value) => Math.round(value * 100) / 100

/**
 * 估算剩余余额：期初余额 − as_of 起的参考费用（未配置单价的模型不计入）。
 * @param options.records 全部用量记录（未过滤）
 * @param options.pricing loadPricing() 的返回值
 * @param options.doc     loadBalance() 的返回值
 */
export function estimateBalance(options = {}) {
  const pricing = options.pricing ?? { models: {}, currency: 'CNY' }
  const doc = options.doc ?? { balance: null, asOf: null }
  const cache = new PriceCache(pricing.models)
  const sinceMs = doc.asOf === null ? null : beijingDayStart(doc.asOf)
  let spent = 0
  let unpricedCalls = 0
  for (const record of options.records ?? []) {
    if (sinceMs !== null && record.time < sinceMs) continue
    const rule = cache.get(record.provider, record.model)
    if (rule === null) {
      unpricedCalls += 1
      continue
    }
    spent += usageCost(rule, record.usage, record.time) ?? 0
  }
  const configured = doc.balance !== null && doc.balance !== undefined
  return {
    configured,
    balance: configured ? round2(doc.balance) : null,
    asOf: doc.asOf,
    currency: pricing.currency ?? 'CNY',
    spentSince: configured ? round2(spent) : round2(spent),
    remaining: configured ? round2(doc.balance - spent) : null,
    unpricedCalls,
    path: doc.path ?? null
  }
}

/** 供报表 / 仪表盘使用的一行说明；未配置时返回 null。 */
export function balanceLine(balance) {
  if (balance === undefined || balance === null) return null
  if (balance.configured !== true || balance.remaining === null) return null
  const unit = balance.currency === 'CNY' ? '¥' : ''
  const since = balance.asOf === null ? t('analytics.all_history') : t('balance.since_0', balance.asOf)
  return t('balance.wallet_balance_approx_0_1_opening_balance', unit, Number(balance.remaining).toFixed(2), unit, Number(balance.balance).toFixed(2), since, unit, Number(balance.spentSince).toFixed(2))
}
