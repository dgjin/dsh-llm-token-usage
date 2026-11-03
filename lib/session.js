/**
 * 单个会话的用量与费用快照 —— 对应原 Qoder 插件 hooks 的「本会话花费」。
 *
 * 输入是该会话的用量记录（一次模型调用一条）与全部记录（仅用于余额估算），
 * 因此调用方可以只用一次 `readSession()` 取到最新的本会话数字，而不必每次全量扫描。
 */
import { estimateBalance } from './balance.js'
import { PriceCache, usageCost } from './pricing.js'

const round2 = (value) => Math.round(value * 100) / 100

/**
 * 汇总一组用量记录。
 * @param records 已按会话筛过的用量记录
 * @param pricing loadPricing() 的返回值
 */
export function summarizeRecords(records, pricing) {
  const cache = new PriceCache(pricing?.models ?? {})
  const turns = new Set()
  const missing = new Set()
  let calls = 0
  let inputTokens = 0
  let cacheReadTokens = 0
  let cacheWriteTokens = 0
  let outputTokens = 0
  let reasoningTokens = 0
  let cost = 0
  let firstAt = null
  let lastAt = null
  for (const record of records) {
    calls += 1
    inputTokens += record.usage.inputTokens
    cacheReadTokens += record.usage.cacheReadTokens
    cacheWriteTokens += record.usage.cacheWriteTokens
    outputTokens += record.usage.outputTokens
    reasoningTokens += record.usage.reasoningTokens
    turns.add(`${record.sessionId ?? ''}#${record.turn}`)
    const rule = cache.get(record.provider, record.model)
    if (rule === null) missing.add(cache.label(record.provider, record.model))
    else cost += usageCost(rule, record.usage, record.time) ?? 0
    if (record.time > 0) {
      if (firstAt === null || record.time < firstAt) firstAt = record.time
      if (lastAt === null || record.time > lastAt) lastAt = record.time
    }
  }
  const inputSide = inputTokens + cacheReadTokens + cacheWriteTokens
  return {
    calls,
    turns: turns.size,
    inputTokens,
    cacheReadTokens,
    cacheWriteTokens,
    outputTokens,
    reasoningTokens,
    total: inputSide + outputTokens,
    cost: cost > 0 ? round2(cost) : null,
    cacheRate: inputSide > 0 ? (cacheReadTokens + cacheWriteTokens) / inputSide : 0,
    missing: [...missing].sort(),
    firstAt,
    lastAt
  }
}

/**
 * 组装「本会话」快照（含估算余额）。
 * @param options.sessionId     当前会话 id
 * @param options.sessionRecords 当前会话的用量记录（可为空）
 * @param options.allRecords    全部会话记录，仅用于余额扣减
 * @param options.pricing       loadPricing() 的返回值
 * @param options.balance       loadBalance() 的返回值
 */
export function buildSessionPayload(options = {}) {
  const pricing = options.pricing ?? { models: {}, currency: 'CNY', version: null }
  const records = options.sessionRecords ?? []
  const summary = summarizeRecords(records, pricing)
  const first = records.find((record) => record.sessionTitle !== null || record.cwd !== null) ?? records[0] ?? null
  const balance = estimateBalance({
    records: options.allRecords ?? records,
    pricing,
    doc: options.balance ?? { balance: null, asOf: null }
  })
  return {
    sessionId: options.sessionId ?? null,
    found: records.length > 0,
    title: first?.sessionTitle ?? null,
    cwd: first?.cwd ?? null,
    agentPreset: first?.agentPreset ?? null,
    currency: pricing.currency,
    balance,
    ...summary
  }
}
