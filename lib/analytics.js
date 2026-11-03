/**
 * 用量聚合核心（纯函数，客户端无关）。
 *
 * 输入是**归一化后的用量记录**：每条记录 = 一次模型调用（DSH 的
 * `assistant/message` 事件带 `usage`）。任何能提供这类记录的客户端都能复用本
 * 模块，因此这里不出现任何具体产品的名字、路径或表名。
 *
 * 口径（与 DSH 自身 tokenUsage 投影逐位对齐，见 tests/analytics-parity.mjs）：
 *   未缓存输入 inputTokens ／ 缓存命中 cacheReadTokens ／ 缓存写入 cacheWriteTokens
 *   ／ 输出 outputTokens；合计 = 四者之和；缓存命中率 = 命中 / （未缓存输入 + 命中）
 */
import { PriceCache, beijingYmd, usageCost } from './pricing.js'

export const BY_CHOICES = ['day', 'model', 'project', 'session']
export const DIM_LABEL = { day: '日期', model: '模型', project: '工作区', session: '会话' }
export const UNKNOWN_MODEL = '未知模型'
export const UNKNOWN_PROJECT = '(未知工作区)'
export const UNKNOWN_SESSION = '(未知会话)'
export const TZ_OFFSET_MS = 8 * 60 * 60 * 1000

/** 说明文字（报表与仪表盘共用，均不绑定具体客户端）。 */
export const FOOTNOTES = [
  '数据源为本机 harness 自身的会话记录（每条模型调用携带 usage），只读、不上传。',
  '参考费用按价表折算：未缓存输入×input 价 + 缓存命中/写入×cached 价 + 输出×output 价。',
  '高峰 / 空闲（峰谷）价按每条记录的时间判定，时区为北京时间（UTC+8）。',
  '未配置单价的模型只统计 token，费用列显示 “—”；可在用户数据目录的 pricing.json 中补充。'
]

/**
 * 把一条会话的事件流归一化为用量记录。
 * @param session 会话头（id / createdAt / cwd / agentPreset …）
 * @param events  该会话的完整事件流
 * @param title   可选会话标题
 */
export function recordsFromEvents(session, events, title = null) {
  const sessionId = session?.id ?? session?.sessionId ?? null
  const cwd = typeof session?.cwd === 'string' && session.cwd !== '' ? session.cwd : null
  const records = []
  for (const event of events ?? []) {
    if (event === null || typeof event !== 'object') continue
    if (event.type !== 'assistant/message') continue
    const data = event.data
    const usage = data?.usage
    if (usage === null || usage === undefined || typeof usage !== 'object') continue
    const source = data?.message?.source
    const provider = typeof source?.provider === 'string' ? source.provider : null
    const model = typeof source?.model === 'string' ? source.model : null
    records.push({
      sessionId,
      cwd,
      agentPreset: typeof session?.agentPreset === 'string' ? session.agentPreset : null,
      sessionCreatedAt: Number(session?.createdAt) || null,
      sessionTitle: title ?? null,
      seq: Number(event.seq) || 0,
      time: Number(event.time) || 0,
      turn: Number(data?.turn) || 0,
      step: Number(data?.step) || 0,
      provider,
      model,
      usage: {
        inputTokens: Number(usage.inputTokens) || 0,
        outputTokens: Number(usage.outputTokens) || 0,
        cacheReadTokens: Number(usage.cacheReadTokens) || 0,
        cacheWriteTokens: Number(usage.cacheWriteTokens) || 0,
        reasoningTokens: Number(usage.reasoningTokens) || 0
      }
    })
  }
  return records
}

/** 解析统计区间；days=0 或 'all' 表示全部历史。 */
export function resolveRange(options = {}, now = Date.now()) {
  const parseDays = (value) => {
    if (typeof value === 'number' && Number.isFinite(value)) return Math.max(0, Math.trunc(value))
    if (typeof value === 'string' && value.trim().toLowerCase() === 'all') return 0
    const parsed = Number.parseInt(String(value ?? ''), 10)
    if (!Number.isFinite(parsed) || parsed < 0) throw new Error(`days 应为非负整数或 'all'，得到: ${JSON.stringify(value)}`)
    return parsed
  }
  const parseDate = (value) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? '').trim())
    if (match === null) throw new Error(`日期格式应为 YYYY-MM-DD，得到: ${JSON.stringify(value)}`)
    const ms = Date.parse(`${match[1]}-${match[2]}-${match[3]}T00:00:00.000Z`)
    if (!Number.isFinite(ms)) throw new Error(`无效日期: ${value}`)
    return ms - TZ_OFFSET_MS
  }
  const hasSince = options.since !== undefined && options.since !== null && options.since !== ''
  const hasUntil = options.until !== undefined && options.until !== null && options.until !== ''
  if (hasSince || hasUntil) {
    const sinceMs = hasSince ? parseDate(options.since) : null
    const untilDay = hasUntil ? parseDate(options.until) : null
    return {
      sinceMs,
      untilMs: untilDay === null ? null : untilDay + 86400000 - 1,
      label: `${sinceMs === null ? '最早' : beijingYmd(sinceMs)} ~ ${untilDay === null ? '至今' : beijingYmd(untilDay)}`
    }
  }
  const days = parseDays(options.days ?? 7)
  if (days > 0) return { sinceMs: now - days * 86400000, untilMs: null, label: `近 ${days} 天` }
  return { sinceMs: null, untilMs: null, label: '全部历史' }
}

/** 时间区间过滤。 */
export function withinRange(records, range) {
  return records.filter((record) => {
    if (range.sinceMs !== null && record.time < range.sinceMs) return false
    if (range.untilMs !== null && record.time > range.untilMs) return false
    return true
  })
}

function bucketKey(record, by) {
  if (by === 'day') return beijingYmd(record.time)
  if (by === 'model') return record.model === null || record.model === '' ? UNKNOWN_MODEL : `${record.provider ?? ''}\u0000${record.model}`
  if (by === 'session') return record.sessionTitle ?? record.sessionId ?? UNKNOWN_SESSION
  return record.cwd ?? UNKNOWN_PROJECT
}

/** 聚合；返回 Map<key, bucket>。cost 逐条累计，未配置单价的模型记入 missing。 */
export function aggregate(records, by, priceCache) {
  const cache = priceCache instanceof PriceCache ? priceCache : new PriceCache(priceCache)
  const buckets = new Map()
  for (const record of records) {
    const key = bucketKey(record, by)
    let bucket = buckets.get(key)
    if (bucket === undefined) {
      bucket = {
        key,
        calls: 0,
        turns: new Set(),
        inputTokens: 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        outputTokens: 0,
        reasoningTokens: 0,
        cost: 0,
        missing: new Set()
      }
      buckets.set(key, bucket)
    }
    bucket.calls += 1
    bucket.turns.add(`${record.sessionId ?? ''}#${record.turn}`)
    bucket.inputTokens += record.usage.inputTokens
    bucket.cacheReadTokens += record.usage.cacheReadTokens
    bucket.cacheWriteTokens += record.usage.cacheWriteTokens
    bucket.outputTokens += record.usage.outputTokens
    bucket.reasoningTokens += record.usage.reasoningTokens
    const rule = cache.get(record.provider, record.model)
    if (rule === null) bucket.missing.add(cache.label(record.provider, record.model))
    else bucket.cost += usageCost(rule, record.usage, record.time)
  }
  return buckets
}

/** 整理输出行：day 按日期倒序，其余按合计倒序并截断 top。 */
export function buildRows(buckets, by, top, priceCache) {
  const cache = priceCache instanceof PriceCache ? priceCache : new PriceCache(priceCache)
  const rows = []
  const missing = new Set()
  for (const bucket of buckets.values()) {
    for (const item of bucket.missing) missing.add(item)
    const label = by === 'model'
      ? cache.label(...String(bucket.key).split('\u0000'))
      : bucket.key
    rows.push({
      key: by === 'model' ? String(bucket.key).replace('\u0000', '/') : bucket.key,
      label,
      calls: bucket.calls,
      turns: bucket.turns.size,
      inputTokens: bucket.inputTokens,
      cacheReadTokens: bucket.cacheReadTokens,
      cacheWriteTokens: bucket.cacheWriteTokens,
      outputTokens: bucket.outputTokens,
      reasoningTokens: bucket.reasoningTokens,
      total: bucket.inputTokens + bucket.cacheReadTokens + bucket.cacheWriteTokens + bucket.outputTokens,
      cost: bucket.cost > 0 ? Math.round(bucket.cost * 100) / 100 : null
    })
  }
  if (by === 'day') rows.sort((left, right) => (left.key < right.key ? 1 : left.key > right.key ? -1 : 0))
  else rows.sort((left, right) => right.total - left.total)
  const limit = Number.parseInt(String(top ?? 50), 10)
  return { rows: by === 'day' ? rows : rows.slice(0, Number.isFinite(limit) && limit > 0 ? limit : 50), missing: [...missing].sort() }
}

export function summarize(rows) {
  const sum = (pick) => rows.reduce((total, row) => total + pick(row), 0)
  const inputTokens = sum((row) => row.inputTokens)
  const cacheReadTokens = sum((row) => row.cacheReadTokens)
  const cacheWriteTokens = sum((row) => row.cacheWriteTokens)
  const outputTokens = sum((row) => row.outputTokens)
  const cost = Math.round(sum((row) => row.cost ?? 0) * 100) / 100
  const inputSide = inputTokens + cacheReadTokens + cacheWriteTokens
  return {
    calls: sum((row) => row.calls),
    turns: sum((row) => row.turns),
    inputTokens,
    cacheReadTokens,
    cacheWriteTokens,
    outputTokens,
    total: inputSide + outputTokens,
    cost: cost > 0 ? cost : null,
    cacheRate: inputSide > 0 ? (cacheReadTokens + cacheWriteTokens) / inputSide : 0
  }
}

export const formatInt = (value) => Number(value ?? 0).toLocaleString('en-US')

export function formatCost(cost, currency) {
  if (cost === null || cost === undefined) return '—'
  return `${currency === 'CNY' ? '¥' : ''}${cost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/** 渲染 markdown 报表。 */
export function renderMarkdown({ by, rows, missing, currency, rangeLabel }) {
  const dim = DIM_LABEL[by] ?? '日期'
  const summary = summarize(rows)
  const lines = [
    `# LLM Token 用量（${rangeLabel}）`,
    '',
    `- 聚合维度：按${dim}`,
    `- 模型调用：${formatInt(summary.calls)} 次 ｜ 轮次：${formatInt(summary.turns)}`,
    `- 合计 Tokens：${formatInt(summary.total)}（未缓存输入 ${formatInt(summary.inputTokens)} / 缓存命中 ${formatInt(summary.cacheReadTokens)} / 输出 ${formatInt(summary.outputTokens)}）`,
    `- 缓存命中率：${(summary.cacheRate * 100).toFixed(1)}% ｜ 参考费用：${formatCost(summary.cost, currency)}`,
    '',
    `| ${dim} | 调用 | 未缓存输入 | 缓存命中 | 输出 | 合计 Tokens | 参考费用 |`,
    '|---|---:|---:|---:|---:|---:|---:|'
  ]
  for (const row of rows) {
    lines.push(`| ${row.label} | ${formatInt(row.calls)} | ${formatInt(row.inputTokens)} | ${formatInt(row.cacheReadTokens)} | ${formatInt(row.outputTokens)} | ${formatInt(row.total)} | ${formatCost(row.cost, currency)} |`)
  }
  if (missing.length > 0) {
    lines.push('', `> 未配置单价的模型（费用未计入）：${missing.join('、')}`)
  }
  lines.push('', ...FOOTNOTES.map((line) => `> ${line}`))
  return lines.join('\n')
}

/** 四个时间档（仪表盘与面板共用）。 */
export const DASHBOARD_RANGES = [
  { id: '7', label: '近 7 天', days: 7 },
  { id: '30', label: '近 30 天', days: 30 },
  { id: '90', label: '近 90 天', days: 90 },
  { id: 'all', label: '全部历史', days: 0 }
]

export function buildRangePayload(subset, pricing, id, label) {
  const cache = new PriceCache(pricing.models)
  const range = { id, label }
  for (const [by, top] of [['day', 400], ['model', 30], ['project', 30], ['session', 30]]) {
    const { rows, missing } = buildRows(aggregate(subset, by, cache), by, top, cache)
    range[by] = rows
    if (by === 'model') range.missing = missing
  }
  range.summary = summarize(range.day)
  return range
}

/**
 * 组装仪表盘 / 面板所需的完整数据。
 * @param records 全部用量记录（未过滤）
 */
export function buildDashboardPayload(records, pricing, now = Date.now()) {
  const ranges = DASHBOARD_RANGES.map(({ id, label, days }) => {
    const subset = days > 0 ? records.filter((record) => record.time >= now - days * 86400000) : records
    return buildRangePayload(subset, pricing, id, label)
  })
  const cache = new PriceCache(pricing.models)
  const sessions = new Set(records.map((record) => record.sessionId).filter(Boolean))
  const models = new Set(records.map((record) => `${record.provider ?? ''}/${record.model ?? ''}`))
  return {
    generatedAt: new Date(now + TZ_OFFSET_MS).toISOString().slice(0, 16).replace('T', ' '),
    currency: pricing.currency,
    pricingVersion: pricing.version,
    totalRecords: records.length,
    totalSessions: sessions.size,
    totalModels: models.size,
    ranges,
    footnotes: FOOTNOTES
  }
}
