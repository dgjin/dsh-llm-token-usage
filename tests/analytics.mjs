/**
 * 聚合与计价单元测试（使用合成数据，不依赖本机会话）。
 */
import { fileURLToPath } from 'node:url'
import { aggregate, buildDashboardPayload, buildRows, recordsFromEvents, renderMarkdown, resolveRange, summarize, withinRange } from '../lib/analytics.js'
import { PriceCache, isPeakHour, loadPricing, usageCost } from '../lib/pricing.js'

let passed = 0
let failed = 0
const check = (label, condition, detail = '') => {
  if (condition) {
    passed += 1
    console.log(`✅ ${label}${detail === '' ? '' : ` — ${detail}`}`)
  } else {
    failed += 1
    console.log(`❌ ${label}${detail === '' ? '' : ` — ${detail}`}`)
  }
}

const pricing = {
  models: {
    'vendor-a/model-x': { display_name: 'Model X', input: 1, output: 2, cached: 0.1 },
    'vendor-b/*': { display_name: 'Vendor B 默认', input: 4, output: 8, cached: 0.4 },
    'peak-model': { display_name: '峰谷模型', peak: { input: 2, output: 8, cached: 0.04 }, offpeak: { input: 1, output: 4, cached: 0.02 } }
  },
  currency: 'CNY',
  version: 'test'
}

const event = (seq, time, provider, model, usage, turn = 1) => ({
  type: 'assistant/message',
  seq,
  time,
  data: { turn, step: seq, message: { source: { kind: 'model', provider, model } }, usage }
})

// 2026-09-25 是周五 → 02:00Z = 北京时间周五 10:00（高峰）
const PEAK_MS = Date.parse('2026-09-25T02:00:00Z')
// 16:00Z = 北京时间周六 00:00（周末，空闲）
const OFFPEAK_MS = Date.parse('2026-09-25T16:00:00Z')

check('高峰判定：北京时间工作日 10:00', isPeakHour(PEAK_MS) === true)
check('高峰判定：北京时间 00:00 为空闲', isPeakHour(OFFPEAK_MS) === false)

const sessions = [
  { id: 's1', createdAt: Date.parse('2026-09-26T01:00:00Z'), cwd: '/work/alpha', agentPreset: 'standard' },
  { id: 's2', createdAt: Date.parse('2026-09-26T03:00:00Z'), cwd: '/work/beta', agentPreset: 'standard' }
]
const events = [
  event(1, PEAK_MS, 'vendor-a', 'model-x', { inputTokens: 1_000_000, outputTokens: 1_000_000, cacheReadTokens: 1_000_000, cacheWriteTokens: 0 }, 1),
  event(2, PEAK_MS, 'vendor-a', 'model-x', { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }, 2),
  event(3, OFFPEAK_MS, 'vendor-b', 'model-y', { inputTokens: 1_000_000, outputTokens: 1_000_000, cacheReadTokens: 0, cacheWriteTokens: 0 }, 1),
  event(4, OFFPEAK_MS, 'vendor-c', 'model-z', { inputTokens: 500_000, outputTokens: 500_000, cacheReadTokens: 0, cacheWriteTokens: 0 }, 1)
]
const records = [
  ...recordsFromEvents(sessions[0], events.slice(0, 2), 'Alpha 会话'),
  ...recordsFromEvents(sessions[1], events.slice(2), null)
]
check('事件归一化条数', records.length === 4)
check('空 usage 也被保留（0 值调用计入次数）', records[1].usage.inputTokens === 0)

const cache = new PriceCache(pricing.models)

// —— 计价 ——
check('flat 计价（1 元/百万输入 + 2 元/百万输出 + 0.1 元/百万缓存）',
  usageCost(cache.get('vendor-a', 'model-x'), { inputTokens: 1_000_000, outputTokens: 1_000_000, cacheReadTokens: 1_000_000, cacheWriteTokens: 0 }, PEAK_MS) === 3.1)
check('峰谷：同一模型高峰价更高',
  usageCost(cache.get(null, 'peak-model'), { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }, PEAK_MS) === 2
  && usageCost(cache.get(null, 'peak-model'), { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }, OFFPEAK_MS) === 1)
check('provider/* 通配命中', cache.get('vendor-b', 'anything') !== null)
check('未配置模型返回 null', cache.get('vendor-z', 'nope') === null)

// —— 聚合维度 ——
const byModel = buildRows(aggregate(records, 'model', cache), 'model', 50, cache)
check('按模型：三个 provider/model 组合', byModel.rows.length === 3, byModel.rows.map((row) => row.label).join(', '))
check('按模型：展示名来自价表', byModel.rows.some((row) => row.label === 'Model X'))
check('按模型：未配置单价的模型进入 missing', byModel.missing.some((name) => name.includes('vendor-c')), JSON.stringify(byModel.missing))
check('按模型：调用次数求和', summarize(byModel.rows).calls === 4)

const byProject = buildRows(aggregate(records, 'project', cache), 'project', 50, cache)
check('按工作区：分组键为 cwd', byProject.rows.map((row) => row.key).sort().join(',') === '/work/alpha,/work/beta')

const bySession = buildRows(aggregate(records, 'session', cache), 'session', 50, cache)
check('按会话：优先使用标题', bySession.rows.some((row) => row.label === 'Alpha 会话'))
check('按会话：无标题时回退会话 id', bySession.rows.some((row) => row.label === 's2'))

const byDay = buildRows(aggregate(records, 'day', cache), 'day', 50, cache)
check('按日期：倒序排列', byDay.rows.length >= 1 && (byDay.rows.length === 1 || byDay.rows[0].key > byDay.rows[1].key), byDay.rows.map((row) => row.key).join(' > '))

// —— 时间范围 ——
const range7 = resolveRange({ days: 7 }, PEAK_MS)
check('近 7 天区间过滤', withinRange(records, range7).length === 4)
const rangeFixed = resolveRange({ since: '2026-09-26', until: '2026-09-26' }, PEAK_MS)
check('自定义区间（北京时间日界）', withinRange(records, rangeFixed).length === 2, `命中 ${withinRange(records, rangeFixed).length} 条`)
check('全部历史别名', resolveRange({ days: 'all' }, PEAK_MS).sinceMs === null)

// —— 报表与仪表盘 ——
const markdown = renderMarkdown({ by: 'model', rows: byModel.rows, missing: byModel.missing, currency: 'CNY', rangeLabel: '近 7 天' })
check('报表含新列头', markdown.includes('| 模型 | 调用 | 未缓存输入 | 缓存命中 | 输出 | 合计 Tokens | 参考费用 |'))
check('报表含未配置单价提示', markdown.includes('未配置单价的模型'))
check('报表不含旧口径字样', !markdown.includes('消息数合计') && !markdown.includes('Qoder'))

const payload = buildDashboardPayload(records, pricing, PEAK_MS)
check('仪表盘四档齐全', payload.ranges.length === 4)
const first = payload.ranges[0]
check('每档四个维度齐全', ['day', 'model', 'project', 'session'].every((key) => Array.isArray(first[key])))
check('summary 字段齐备', ['calls', 'turns', 'inputTokens', 'cacheReadTokens', 'outputTokens', 'total', 'cost', 'cacheRate'].every((key) => key in first.summary))
check('缓存命中率口径 = 命中 /（未缓存 + 命中）', Math.abs(first.summary.cacheRate - (1_000_000 / 3_500_000)) < 1e-12, String(first.summary.cacheRate))
check('没有遗留旧字段', !('msgs' in first.summary) && !('prompt' in first.summary) && !('customShare' in first.summary))

// —— 价表加载（含真实包内价表） ——
const realTable = loadPricing(fileURLToPath(new URL('../assets/pricing.json', import.meta.url)))
check('包内价表可加载且有模型', Object.keys(realTable.models).length >= 10, `${Object.keys(realTable.models).length} 个`)
check('包内价表按模型 id 索引（deepseek-flash）', realTable.models['deepseek-flash'] !== undefined)
check('包内价表可给 deepseek-official/deepseek-flash 计价', new PriceCache(realTable.models).get('deepseek-official', 'deepseek-flash') !== null)
check('价表损坏时安全降级', loadPricing('/nonexistent/pricing.json').models !== undefined)

console.log(`\n==== 通过 ${passed} / 失败 ${failed} ====`)
process.exit(failed === 0 ? 0 : 1)
