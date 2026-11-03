/**
 * 口径对账测试：把本插件的聚合结果与 **harness 自己的 tokenUsage 投影**逐位比对。
 *
 * 基准取自真实会话日志（tests/fixtures/session-usage.json）；同一段 seq 区间
 * （≤ 1097）在 harness 的 storages/session_projcache 检查点里记为
 *   uncachedInputTokens 439850 ／ outputTokens 157704 ／ cacheReadTokens 31331712 ／ cacheWriteTokens 0
 * 本插件的 recordsFromEvents + aggregate + summarize 必须给出完全相同的四个数，
 * 且调用次数与检查点内的 assistant/message 数一致（196）。
 *
 * 这是"统计口径正确"的硬证据：不是我们自己说对，而是和客户端自身的账对上。
 */
import { readFileSync } from 'node:fs'
import { aggregate, buildRows, recordsFromEvents, summarize } from '../lib/analytics.js'
import { PriceCache } from '../lib/pricing.js'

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

const fixture = JSON.parse(readFileSync(new URL('./fixtures/session-usage.json', import.meta.url), 'utf8'))
const { expect, cutSeq } = fixture.harnessProjection

const events = fixture.events.filter((event) => event.seq <= cutSeq)
const records = recordsFromEvents(fixture.session, events)
const cache = new PriceCache({})
const { rows } = buildRows(aggregate(records, 'model', cache), 'model', 50, cache)
const summary = summarize(rows)

check('事件数与该检查点内一致', events.length === expect.calls, `${events.length} vs ${expect.calls}`)
check('调用次数一致', summary.calls === expect.calls, `${summary.calls}`)
check('未缓存输入一致', summary.inputTokens === expect.inputTokens, `${summary.inputTokens} vs ${expect.inputTokens}`)
check('输出一致', summary.outputTokens === expect.outputTokens, `${summary.outputTokens} vs ${expect.outputTokens}`)
check('缓存命中一致', summary.cacheReadTokens === expect.cacheReadTokens, `${summary.cacheReadTokens} vs ${expect.cacheReadTokens}`)
check('缓存写入一致', summary.cacheWriteTokens === expect.cacheWriteTokens, `${summary.cacheWriteTokens} vs ${expect.cacheWriteTokens}`)
check('合计 = 四者之和', summary.total === expect.inputTokens + expect.outputTokens + expect.cacheReadTokens + expect.cacheWriteTokens)
check('provider/model 已被解析出来', records.every((record) => typeof record.provider === 'string' && typeof record.model === 'string'), `${records[0]?.provider}/${records[0]?.model}`)
check('会话头字段已带出', records[0]?.cwd === fixture.session.cwd && records[0]?.sessionCreatedAt === fixture.session.createdAt)

// 未配置单价时应如实标记，而不是编造费用
check('未配置单价时费用为 null 且记入 missing', rows.every((row) => row.cost === null))

console.log(`\n==== 通过 ${passed} / 失败 ${failed} ====`)
process.exit(failed === 0 ? 0 : 1)
