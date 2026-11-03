/**
 * 0.3.0 新增能力的单元测试：余额估算、会话快照、工具 schema、价表在线更新。
 * 全部离线运行（fetch 用注入的桩），不触碰真实会话与网络。
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beijingDayStart, estimateBalance, loadBalance, resolveBalancePath, saveBalance } from '../lib/balance.js'
import { buildSessionPayload, summarizeRecords } from '../lib/session.js'
import { toParameterSchema, defineSimpleTool } from '../lib/tool.js'
import { compareVersions, updatePricing, validateDocument } from '../lib/pricing-update.js'
import { readSyncState, shouldSync, syncPricing, writeSyncState, resolveSyncStatePath } from '../lib/pricing-sync.js'
import { createAccountReader, isAccountReady, normalizeBalance } from '../lib/account.js'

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

const root = mkdtempSync(join(tmpdir(), 'dsh-token-usage-'))
try {
  // —— 余额文件 ——
  const balancePath = join(root, 'balance.json')
  check('默认路径落在数据目录', resolveBalancePath({ DSH_HOME: root }).endsWith('llm-token-usage/balance.json'), resolveBalancePath({ DSH_HOME: root }))
  const missing = loadBalance(balancePath)
  check('文件不存在时返回未配置', missing.exists === false && missing.balance === null)

  saveBalance(balancePath, { balance: 100, asOf: '2026-09-01' })
  const loaded = loadBalance(balancePath)
  check('写入后可读回', loaded.balance === 100 && loaded.asOf === '2026-09-01', JSON.stringify(loaded))
  check('写入文件是合法 JSON', JSON.parse(readFileSync(balancePath, 'utf8')).balance === 100)
  check('as_of 使用下划线字段名', JSON.parse(readFileSync(balancePath, 'utf8')).as_of === '2026-09-01')

  saveBalance(balancePath, { balance: null, asOf: 'not-a-date' })
  const cleared = loadBalance(balancePath)
  check('清除余额时 as_of 一并置空', cleared.balance === null && cleared.asOf === null, JSON.stringify(cleared))

  writeFileSync(balancePath, '{坏 JSON', 'utf8')
  const broken = loadBalance(balancePath)
  check('坏文件降级为未配置并带错误', broken.balance === null && typeof broken.error === 'string')

  saveBalance(balancePath, { balance: 100, asOf: '2026-09-01' })

  // —— 时间与余额估算 ——
  check('as_of 00:00 按北京时间换算', beijingDayStart('2026-09-01') === Date.parse('2026-08-31T16:00:00.000Z'), String(beijingDayStart('2026-09-01')))
  check('非法日期返回 null', beijingDayStart('2026-13-40') === null)

  const pricing = { currency: 'CNY', models: { 'deepseek-flash': { input: 2, output: 8, cached: 0.04 } } }
  const usage = (input, output, cached = 0) => ({
    inputTokens: input, outputTokens: output, cacheReadTokens: cached, cacheWriteTokens: 0, reasoningTokens: 0
  })
  const at = (ymd) => beijingDayStart(ymd) + 3600_000
  const records = [
    { sessionId: 's1', provider: 'deepseek-official', model: 'deepseek-flash', time: at('2026-08-20'), turn: 1, usage: usage(1_000_000, 1_000_000) },
    { sessionId: 's2', provider: 'deepseek-official', model: 'deepseek-flash', time: at('2026-10-01'), turn: 1, usage: usage(1_000_000, 1_000_000) },
    { sessionId: 's2', provider: 'local', model: 'unknown-model', time: at('2026-10-01'), turn: 2, usage: usage(1_000_000, 0) }
  ]
  const balance = estimateBalance({ records, pricing, doc: loaded })
  check('期初余额按 2 位小数保留', balance.balance === 100, String(balance.balance))
  check('只扣减 as_of 之后的费用', balance.spentSince === 10, String(balance.spentSince))
  check('剩余 = 期初 − 扣减', balance.remaining === 90, String(balance.remaining))
  check('未配置单价的调用被计数但不扣费', balance.unpricedCalls === 1, String(balance.unpricedCalls))

  const allHistory = estimateBalance({ records, pricing, doc: { balance: 100, asOf: null } })
  check('as_of 为空时扣减全部历史', allHistory.spentSince === 20, String(allHistory.spentSince))

  // —— 会话快照 ——
  const sessionRecords = records.filter((record) => record.sessionId === 's2')
  const summary = summarizeRecords(sessionRecords, pricing)
  check('会话快照统计调用次数', summary.calls === 2, String(summary.calls))
  check('会话快照合计 = 四项之和', summary.total === 3_000_000, String(summary.total))
  check('会话快照费用只算已配置单价的调用', summary.cost === 10, String(summary.cost))
  check('会话快照记录缺失单价的模型', summary.missing.includes('local/unknown-model'), JSON.stringify(summary.missing))

  const payload = buildSessionPayload({
    sessionId: 's2',
    sessionRecords,
    allRecords: records,
    pricing,
    balance: loaded
  })
  check('会话快照带 sessionId', payload.sessionId === 's2')
  check('会话快照标记 found', payload.found === true)
  check('会话快照带余额估算', payload.balance.remaining === 90, String(payload.balance.remaining))
  const emptyPayload = buildSessionPayload({ sessionId: 'nope', sessionRecords: [], allRecords: [], pricing, balance: loaded })
  check('空会话标记 found=false', emptyPayload.found === false && emptyPayload.calls === 0)

  // —— 工具 schema ——
  const schema = toParameterSchema({
    days: { type: 'string', description: '统计近 N 天' },
    by: { type: 'string', enum: ['day', 'model'] },
    top: { type: 'number' }
  })
  check('参数 schema 是对象根', schema.type === 'object')
  check('required 只包含显式必填', schema.required === undefined, JSON.stringify(schema.required))
  check('enum 透传', JSON.stringify(schema.properties.by.enum) === '["day","model"]')
  check('禁止额外字段', schema.additionalProperties === false)
  const tool = defineSimpleTool({
    name: 'demo',
    description: 'demo',
    parameters: { days: { type: 'string', required: true } },
    output: { schema: { type: 'string' }, render: (_args, value) => [{ type: 'text', text: String(value) }] },
    async execute() { return 'ok' }
  })
  check('工具定义带 name/description/parameters', tool.name === 'demo' && tool.parameters.required?.[0] === 'days')
  check('工具 output.render 返回文本块', tool.output.render({}, 'x')[0].text === 'x')

  // —— 价表在线更新 ——
  const pricingPath = join(root, 'pricing.json')
  writeFileSync(pricingPath, JSON.stringify({
    _schema: 2,
    currency: 'CNY',
    models: {
      'deepseek-flash': { input: 2, output: 8, cached: 0.04 },
      'local-only': { input: 1, output: 2 }
    }
  }, null, 2), 'utf8')

  const remoteDoc = {
    _version: '2026.11.01',
    currency: 'CNY',
    models: {
      'deepseek-flash': { input: 3, output: 9, cached: 0.05 },
      'kimi-k3': { input: 20, output: 100, cached: 2 },
      'bad-entry': { note: '没有价格' },
      'null-price': { display_name: '空价格', input: null, output: null, cached: null }
    }
  }
  const fakeFetch = async () => ({
    ok: true,
    status: 200,
    async text() { return JSON.stringify(remoteDoc) }
  })

  const updated = await updatePricing({ path: pricingPath, fetchImpl: fakeFetch, sources: ['https://example.invalid/p.json'] })
  check('更新状态为 updated', updated.status === 'updated', updated.status)
  check('新增模型被计入', updated.added.includes('kimi-k3'), JSON.stringify(updated.added))
  check('变更模型被计入', updated.updated.includes('deepseek-flash'), JSON.stringify(updated.updated))
  check('非法条目被拒绝（含 null 价格）', updated.rejected === 2, String(updated.rejected))
  const mergedDoc = JSON.parse(readFileSync(pricingPath, 'utf8'))
  check('上游价覆盖本地同名键', mergedDoc.models['deepseek-flash'].input === 3, JSON.stringify(mergedDoc.models['deepseek-flash']))
  check('本地独有键被保留', mergedDoc.models['local-only'].input === 1)
  check('版本号来自上游', mergedDoc._version === '2026.11.01', mergedDoc._version)
  check('更新前自动备份', existsSync(mergedDoc._backup), String(mergedDoc._backup))

  const again = await updatePricing({ path: pricingPath, fetchImpl: fakeFetch, sources: ['https://example.invalid/p.json'] })
  check('无差异时返回 unchanged', again.status === 'unchanged', again.status)

  const failing = await updatePricing({
    path: pricingPath,
    fetchImpl: async () => ({ ok: false, status: 500, async text() { return '' } }),
    sources: ['https://example.invalid/p.json']
  })
  check('全部源失败时返回 error', failing.status === 'error' && failing.failures.length === 1, JSON.stringify(failing.reason))

  let threw = false
  try {
    validateDocument({ models: { bad: { foo: 1 } } })
  } catch {
    threw = true
  }
  check('没有任何可用条目时拒绝整表', threw)

  const httpSource = await updatePricing({ path: pricingPath, fetchImpl: fakeFetch, sources: ['http://insecure/p.json'] })
  check('非 https 源被拒绝', httpSource.status === 'error', JSON.stringify(httpSource.failures))

  // —— 版本比较与回滚保护 ——
  check('版本比较：新于', compareVersions('2026.11.01', '2026.09.24') === 1)
  check('版本比较：相同', compareVersions('2026.09.24', '2026.09.24') === 0)
  check('版本比较：旧于', compareVersions('2026.01.01', '2026.09.24') === -1)
  check('版本格式不符则不比较', compareVersions('v2', '2026.09.24') === null)

  const newerLocalPath = join(root, 'newer-local.json')
  writeFileSync(newerLocalPath, JSON.stringify({ _schema: 2, currency: 'CNY', _version: '2026.11.30', models: { 'deepseek-flash': { input: 2, output: 8, cached: 0.04 } } }, null, 2), 'utf8')
  const olderRemoteFetch = async () => ({ ok: true, status: 200, async text() { return JSON.stringify({ _version: '2026.09.24', currency: 'CNY', models: { 'deepseek-flash': { input: 2, output: 8, cached: 0.04 } } }) } })
  const downgrade = await updatePricing({ path: newerLocalPath, fetchImpl: olderRemoteFetch, sources: ['https://example.invalid/p.json'] })
  check('上游更旧时不回退', downgrade.status === 'unchanged' && downgrade.reason === 'upstream-older', JSON.stringify({ status: downgrade.status, reason: downgrade.reason }))
  check('本地较新版本号被保留', JSON.parse(readFileSync(newerLocalPath, 'utf8'))._version === '2026.11.30')
  check('回退被拒时不做备份', !readdirSync(root).some((name) => name.startsWith('newer-local.json.bak')))

  // —— 价表自动同步 ——
  const syncPricingPath = join(root, 'auto', 'pricing.json')
  mkdirSync(join(root, 'auto'), { recursive: true })
  writeFileSync(syncPricingPath, JSON.stringify({ _schema: 2, currency: 'CNY', _version: '2026.09.26', models: { 'deepseek-flash': { input: 2, output: 8, cached: 0.04 } } }), 'utf8')
  const statePath = resolveSyncStatePath(join(root, 'auto'))
  check('状态文件落在数据目录', statePath.endsWith('pricing-sync.json'), statePath)

  const remoteV2 = {
    _version: '2026.11.20',
    currency: 'CNY',
    models: { 'deepseek-flash': { input: 2.5, output: 9, cached: 0.05 }, 'deepseek-v5': { input: 3, output: 12, cached: 0.06 } }
  }
  const syncFetch = async () => ({ ok: true, status: 200, async text() { return JSON.stringify(remoteV2) } })
  const first = await syncPricing({
    path: syncPricingPath,
    statePath,
    pluginVersion: '0.5.0',
    now: Date.parse('2026-11-02T10:00:00Z'),
    fetchImpl: syncFetch,
    sources: ['https://example.invalid/p.json']
  })
  check('首次运行即同步', first.status === 'updated' && first.reason === 'first-run', JSON.stringify({ status: first.status, reason: first.reason }))
  check('同步后版本来自远端', JSON.parse(readFileSync(syncPricingPath, 'utf8'))._version === '2026.11.20')
  const savedState = readSyncState(statePath)
  check('状态记录插件版本与远端版本', savedState.pluginVersion === '0.5.0' && savedState.lastVersion === '2026.11.20', JSON.stringify(savedState))

  const againSync = await syncPricing({
    path: syncPricingPath,
    statePath,
    pluginVersion: '0.5.0',
    now: Date.parse('2026-11-02T11:00:00Z'),
    fetchImpl: async () => { throw new Error('不应联网') },
    sources: ['https://example.invalid/p.json']
  })
  check('24h 内且版本未变则跳过（不联网）', againSync.status === 'skipped' && againSync.reason === 'fresh', JSON.stringify({ status: againSync.status, reason: againSync.reason }))

  const afterUpgrade = await syncPricing({
    path: syncPricingPath,
    statePath,
    pluginVersion: '0.5.1',
    now: Date.parse('2026-11-02T11:05:00Z'),
    fetchImpl: syncFetch,
    sources: ['https://example.invalid/p.json']
  })
  check('插件版本变化时立即检查', afterUpgrade.reason === 'plugin-updated', String(afterUpgrade.reason))

  const offlineRun = await syncPricing({
    path: syncPricingPath,
    statePath,
    pluginVersion: '0.5.1',
    offline: true,
    now: Date.parse('2026-11-03T12:00:00Z'),
    fetchImpl: syncFetch,
    sources: ['https://example.invalid/p.json']
  })
  check('离线开关直接跳过', offlineRun.status === 'skipped' && offlineRun.reason === 'offline', JSON.stringify(offlineRun.reason))

  const failingRun = await syncPricing({
    path: syncPricingPath,
    statePath,
    pluginVersion: '0.5.2',
    now: Date.parse('2026-11-04T12:00:00Z'),
    fetchImpl: async () => ({ ok: false, status: 503, async text() { return '' } }),
    sources: ['https://example.invalid/p.json']
  })
  check('失败写入错误状态', failingRun.status === 'error' && readSyncState(statePath).lastError !== null, JSON.stringify(readSyncState(statePath).lastError))

  const backoff = shouldSync(readSyncState(statePath), { now: Date.parse('2026-11-04T12:30:00Z'), intervalMs: 24 * 3600_000, pluginVersion: '0.5.2' })
  check('失败后 1 小时内退避', backoff.sync === false && backoff.reason === 'backoff', JSON.stringify(backoff))
  const retry = shouldSync(readSyncState(statePath), { now: Date.parse('2026-11-04T13:30:01Z'), intervalMs: 24 * 3600_000, pluginVersion: '0.5.2' })
  check('失败后 1 小时重试', retry.sync === true && retry.reason === 'retry', JSON.stringify(retry))

  // —— 平台账户余额 ——
  check('未登录时归一化为 signed-out', normalizeBalance(null).status === 'signed-out')
  check('查询失败归一化为 failed', normalizeBalance({ status: 'failed' }).status === 'failed')
  const readyBalance = normalizeBalance({
    status: 'ready',
    value: [{ currency: 'CNY', balance: '42.50' }, { currency: 'USD', balance: '3' }],
    bonusWallets: [{ currency: 'CNY', balance: '5.00' }]
  })
  check('优先取人民币钱包', readyBalance.primary.currency === 'CNY' && readyBalance.primary.amount === 42.5, JSON.stringify(readyBalance.primary))
  check('赠金单独汇总', readyBalance.totalBonus === 5, String(readyBalance.totalBonus))
  check('isAccountReady 判定可用', isAccountReady(readyBalance) === true && isAccountReady(normalizeBalance(null)) === false)

  let accountCalls = 0
  const fakeAccount = { async getBalance() { accountCalls += 1; return { status: 'ready', value: [{ currency: 'CNY', balance: '9.90' }], bonusWallets: [] } } }
  const readAccount = createAccountReader(() => fakeAccount, { ttlMs: 50, timeoutMs: 200, version: 'x' })
  const firstRead = await readAccount()
  check('账户余额读取成功', firstRead.status === 'ready' && firstRead.primary.amount === 9.9, JSON.stringify(firstRead))
  await readAccount()
  check('60s 内命中缓存，不重复请求', accountCalls === 1, String(accountCalls))
  await new Promise((resolve) => setTimeout(resolve, 60))
  await readAccount()
  check('过期后重新请求', accountCalls === 2, String(accountCalls))

  const unavailable = createAccountReader(() => null, { version: 'x' })
  check('没有账户服务时降级', (await unavailable()).status === 'unavailable')

  const failingAccount = createAccountReader(() => ({ async getBalance() { throw new Error('boom') } }), { version: 'x' })
  const failedRead = await failingAccount()
  check('账户查询抛错时降级', failedRead.status === 'failed' && failedRead.error === 'boom', JSON.stringify(failedRead))

  const slow = createAccountReader(() => ({ getBalance: () => new Promise(() => {}) }), { version: 'x', timeoutMs: 30 })
  check('账户查询超时返回 timeout', (await slow()).status === 'timeout')

  const corruptState = join(root, 'auto', 'bad-state.json')
  writeFileSync(corruptState, '{坏', 'utf8')
  check('状态文件损坏时安全降级', readSyncState(corruptState).lastCheckAt === null)
  writeSyncState(corruptState, { lastCheckAt: 123, lastSuccessAt: null, lastVersion: 'x', pluginVersion: '1.0.0', lastError: null })
  check('状态文件可重写', readSyncState(corruptState).lastVersion === 'x')
} finally {
  rmSync(root, { recursive: true, force: true })
}

console.log(`\n==== 通过 ${passed} / 失败 ${failed} ====`)
process.exit(failed === 0 ? 0 : 1)
