/**
 * 采集器契约测试：用桩 sessionQuery 验证
 *   1. 只调用 harness 的官方会话查询服务，不读任何私有存储；
 *   2. 按 createdAt 取最新若干会话，超出上限时如实标记 truncated；
 *   3. 单个会话读取失败被隔离，不中断整体采集，并计入 failed。
 */
import { collectUsage } from '../lib/session-source.js'
import { recordsFromEvents } from '../lib/analytics.js'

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

const usage = { inputTokens: 10, outputTokens: 20, cacheReadTokens: 30, cacheWriteTokens: 0 }
const event = (seq) => ({
  type: 'assistant/message',
  seq,
  time: 1_800_000_000_000 + seq,
  data: { turn: 1, step: seq, message: { source: { kind: 'model', provider: 'p', model: 'm' } }, usage }
})

const sessions = [
  { header: { id: 'old', createdAt: 1000, cwd: '/a' } },
  { header: { id: 'new', createdAt: 3000, cwd: '/c' } },
  { header: { id: 'mid', createdAt: 2000, cwd: '/b' } }
]

const calls = { list: 0, read: [], title: [] }
const sessionQuery = {
  async listSessions() {
    calls.list += 1
    return sessions
  },
  async readSession(id) {
    calls.read.push(id)
    if (id === 'mid') throw new Error('日志格式不受支持')
    return { session: sessions.find((item) => item.header.id === id).header, events: [event(1), event(2)] }
  },
  async readTitle(id) {
    calls.title.push(id)
    return { title: `标题-${id}` }
  }
}

const result = await collectUsage(sessionQuery, {})
check('只通过 sessionQuery 取数', calls.list === 1 && calls.read.length === 3)
check('采集到全部会话的记录', result.records.length === 4, `${result.records.length} 条`)
check('会话数与读取数如实上报', result.sessions === 3 && result.read === 2, `sessions=${result.sessions} read=${result.read}`)
check('失败会话被隔离并记录原因', result.failed.length === 1 && result.failed[0].id === 'mid', JSON.stringify(result.failed))
check('未超上限时不标记 truncated', result.truncated === false)
check('标题被带入记录', result.records.some((record) => record.sessionTitle === '标题-new'))

const capped = await collectUsage(sessionQuery, { maxSessions: 2 })
check('maxSessions 生效且标记 truncated', capped.truncated === true && capped.read + capped.failed.length === 2, `read=${capped.read} failed=${capped.failed.length}`)
check('按 createdAt 取最新（new/mid 而非 old）', capped.records.every((record) => record.sessionId !== 'old'), capped.records.map((record) => record.sessionId).join(','))

// 全部会话都读失败时不应抛异常，也不应编造数据
const brokenQuery = {
  async listSessions() {
    return sessions
  },
  async readSession() {
    throw new Error('全部失败')
  },
  async readTitle() {
    return undefined
  }
}
const broken = await collectUsage(brokenQuery, {})
check('全部失败时不抛异常且记录为 0', broken.records.length === 0 && broken.failed.length === 3)

// 事件归一化：非 assistant/message 或缺 usage 的事件不进记录
const mixed = recordsFromEvents({ id: 'x', createdAt: 1, cwd: '/x' }, [
  { type: 'user/message', seq: 1, time: 1, data: {} },
  { type: 'assistant/message', seq: 2, time: 2, data: { turn: 1, step: 1, message: { source: {} }, usage: null } },
  event(3)
])
check('只保留带 usage 的 assistant/message', mixed.length === 1 && mixed[0].seq === 3)
check('缺 provider/model 时置 null 而不报错', recordsFromEvents({ id: 'y' }, [{ type: 'assistant/message', seq: 1, time: 1, data: { usage } }])[0].provider === null)

console.log(`\n==== 通过 ${passed} / 失败 ${failed} ====`)
process.exit(failed === 0 ? 0 : 1)
