/**
 * Host 半的端到端契约测试（不需要真实 harness）：
 * 用桩服务挂载 lib/index.js，走通命令、工具、HTTP 路由与文件导出。
 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const home = mkdtempSync(join(tmpdir(), 'dsh-token-usage-host-'))
process.env.DSH_HOME = home

const { apply } = await import('../lib/index.js')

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

const HOUR = 3600_000
const now = Date.now()
const usage = (input, output, cached) => ({
  inputTokens: input, outputTokens: output, cacheReadTokens: cached, cacheWriteTokens: 0, reasoningTokens: 0
})
const sessions = [
  {
    header: { id: 'session-aaaa1111', createdAt: now - 3 * 24 * HOUR, cwd: '/Users/demo/alpha', agentPreset: 'standard' },
    title: '会话 A',
    events: [
      { type: 'assistant/message', seq: 1, time: now - 2 * 24 * HOUR, data: { turn: 1, step: 1, usage: usage(1_000_000, 200_000, 500_000), message: { source: { provider: 'deepseek-official', model: 'deepseek-flash' } } } },
      { type: 'assistant/message', seq: 2, time: now - 1 * 24 * HOUR, data: { turn: 2, step: 1, usage: usage(400_000, 100_000, 0), message: { source: { provider: 'deepseek-official', model: 'deepseek-flash' } } } },
      { type: 'user/message', seq: 3, time: now - 1 * 24 * HOUR, data: {} }
    ]
  },
  {
    header: { id: 'session-bbbb2222', createdAt: now - 6 * 24 * HOUR, cwd: '/Users/demo/beta' },
    title: '会话 B',
    events: [
      { type: 'assistant/message', seq: 1, time: now - 5 * 24 * HOUR, data: { turn: 1, step: 1, usage: usage(300_000, 50_000, 0), message: { source: { provider: 'local-ollama', model: 'qwen3.8:27b-mlx' } } } }
    ]
  },
  {
    header: { id: 'session-cccc3333', createdAt: now - 40 * 24 * HOUR, cwd: '/Users/demo/alpha' },
    title: '旧会话',
    events: [
      { type: 'assistant/message', seq: 1, time: now - 39 * 24 * HOUR, data: { turn: 1, step: 1, usage: usage(100_000, 10_000, 0), message: { source: { provider: 'deepseek-official', model: 'deepseek-flash' } } } }
    ]
  }
]

const sessionQuery = {
  async listSessions() {
    return sessions.map((item) => ({ header: item.header, live: false, persisted: true }))
  },
  async readSession(id) {
    const item = sessions.find((entry) => entry.header.id === id)
    if (item === undefined) throw new Error(`unknown session ${id}`)
    return { session: item.header, inheritedEventCount: 0, events: item.events }
  },
  async readTitle(id) {
    const item = sessions.find((entry) => entry.header.id === id)
    return item === undefined ? undefined : { title: item.title, eventSeq: 1, updatedAt: now }
  }
}

const accountService = {
  async getBalance() {
    return {
      status: 'ready',
      value: [{ currency: 'CNY', balance: '42.50' }],
      bonusWallets: [{ currency: 'CNY', balance: '5.00' }]
    }
  }
}

const commands = new Map()
const tools = new Map()
const routes = new Map()
const logs = []
const ctx = {
  get(name) {
    return name === 'deepseekAccount' ? accountService : undefined
  },
  logger: { info: (message) => logs.push(String(message)), warn: (message) => logs.push(String(message)) },
  sessionQuery,
  effect(callback) {
    return callback()
  },
  commands: { register(definition) { commands.set(definition.name, definition); return () => commands.delete(definition.name) } },
  tools: { register(definition) { tools.set(definition.name, definition); return () => tools.delete(definition.name) } },
  inject(services, callback) {
    if (!services.includes('webServer')) return undefined
    const webCtx = {
      effect: (fn) => fn(),
      webServer: { register(route) { routes.set(route.path, route); return () => routes.delete(route.path) } }
    }
    return callback(webCtx)
  }
}

apply(ctx, { autoUpdatePricing: false })

// —— 注册面 ——
check('注册了 4 个斜杠命令', commands.size === 4, [...commands.keys()].join(','))
check('注册了 llm_token_usage 工具', tools.has('llm_token_usage'))
check('工具参数是对象根 schema', tools.get('llm_token_usage').parameters.type === 'object')
check('工具参数含 format 枚举', JSON.stringify(tools.get('llm_token_usage').parameters.properties.format.enum) === '["markdown","html"]')
check('注册了 6 条 HTTP 路由（含语言配置与可视化配置）', routes.size === 6, [...routes.keys()].join(','))
check('价表已播种到用户目录', existsSync(join(home, 'llm-token-usage/pricing.json')))

const run = async (name, rawInput = '') => {
  const result = await commands.get(name).handler({ rawInput })
  return result
}

// —— /token-usage ——
const report = await run('token-usage', '7')
check('报表返回 success', report.kind === 'success', report.kind)
check('报表含近 7 天抬头', report.text.includes('近 7 天'))
check('报表含汇总行', report.text.includes('合计 Tokens'))
check('报表未配置余额时不出现余额行', !report.text.includes('钱包余额（估算）'))
check('报表标注数据覆盖', report.text.includes('数据覆盖：覆盖 3/3 个会话'))

const allByModel = await run('token-usage', 'all --by model')
check('按模型聚合使用价表展示名', allByModel.text.includes('DeepSeek-Flash'), allByModel.text.slice(0, 80))
check('未配置单价的模型按 provider/model 列出', allByModel.text.includes('local-ollama/qwen3.8:27b-mlx'))
check('未配置单价的模型进入提示', allByModel.text.includes('未配置单价'))

const bySession = await run('token-usage', 'all --by session')
check('按会话聚合使用会话标题', bySession.text.includes('会话 A') && bySession.text.includes('会话 B'))

const bad = await run('token-usage', '--by nope')
check('非法维度返回 error', bad.kind === 'error' && bad.text.includes('--by 只支持'), bad.text)

// —— /token-balance ——
const beforeSet = await run('token-balance')
check('未配置时提示如何设置', beforeSet.kind === 'success' && beforeSet.text.includes('--set 100'), beforeSet.text.slice(0, 60))

const set = await run('token-balance', '--set 100 --as-of 2026-09-01')
check('设置余额返回 success', set.kind === 'success', set.kind)
check('设置余额写回文件', JSON.parse(readFileSync(join(home, 'llm-token-usage/balance.json'), 'utf8')).balance === 100)

const shown = await run('token-balance')
check('余额查询展示平台账户余额', shown.text.includes('平台账户余额') && shown.text.includes('42.50'), shown.text.slice(0, 90))
check('余额查询展示赠金', shown.text.includes('赠金') && shown.text.includes('5.00'), shown.text.slice(0, 160))
check('余额查询同时给出估算口径', shown.text.includes('估算余额'), shown.text.slice(0, 160))

const afterBalance = await run('token-usage', 'all')
check('报表在配置后带余额行', afterBalance.text.includes('钱包余额：约'), afterBalance.text.slice(-160))

const pricingInfo = await run('token-pricing')
check('价表命令返回 success', pricingInfo.kind === 'success', pricingInfo.kind)
check('价表命令展示自动更新状态', pricingInfo.text.includes('自动更新：') && pricingInfo.text.includes('上次检查'), pricingInfo.text.slice(0, 120))
check('关闭自动更新时如实标注', pricingInfo.text.includes('已关闭'), pricingInfo.text.slice(0, 120))

const cleared = await run('token-balance', '--clear')
check('清除余额返回 success', cleared.kind === 'success' && cleared.text.includes('已清除'))

// —— /token-usage-dashboard ——
const dashboard = await run('token-usage-dashboard')
check('导出仪表盘返回 success', dashboard.kind === 'success', dashboard.kind)
const dashboardPath = join(home, 'llm-token-usage/dashboard.html')
check('仪表盘文件已写入', existsSync(dashboardPath), dashboardPath)
const html = readFileSync(dashboardPath, 'utf8')
check('仪表盘是自包含 HTML', html.startsWith('<!DOCTYPE html') || html.includes('<html'))
check('模板占位符已被替换', !html.includes('__DATA__'))
check('仪表盘内联了真实数据', html.includes('deepseek-flash'))
check('仪表盘含余额字段', html.includes('"balance":'))

// —— 自定义输出路径 ——
const customPath = join(home, 'custom/dash.html')
const custom = await run('token-usage-dashboard', `--path ${customPath}`)
check('支持 --path 指定输出', custom.kind === 'success' && existsSync(customPath), custom.text.slice(0, 60))
const badPath = await run('token-usage-dashboard', '--nope')
check('未知参数返回 error', badPath.kind === 'error', badPath.text)

// —— 工具 ——
const toolReport = await tools.get('llm_token_usage').execute({ days: '30', by: 'workspace'.replace('workspace', 'project') })
check('工具返回 markdown 报表', toolReport.includes('# LLM Token 用量'))
const toolHtml = await tools.get('llm_token_usage').execute({ format: 'html' })
check('工具支持导出 HTML', toolHtml.includes('已生成自包含 HTML 仪表盘'))
const rendered = tools.get('llm_token_usage').output.render({}, 'x')
check('工具 render 返回文本块', rendered[0].type === 'text' && rendered[0].text === 'x')

// —— HTTP 路由 ——
const callRoute = async (path, { method = 'GET', url = path, headers = {}, address = '127.0.0.1' } = {}) => {
  const route = routes.get(path)
  const res = {
    status: 0,
    headers: null,
    body: '',
    writeHead(status, responseHeaders) {
      this.status = status
      this.headers = responseHeaders
      return this
    },
    end(body) {
      this.body = body
      return this
    }
  }
  await route.handler({ method, url, headers, socket: { remoteAddress: address } }, res)
  return res
}

const dataRoute = await callRoute('/dsh-llm-token-usage/data')
const dataPayload = JSON.parse(dataRoute.body)
check('数据路由返回 200', dataRoute.status === 200, String(dataRoute.status))
check('数据路由含四档时间范围', dataPayload.ranges.length === 4)
check('数据路由含覆盖信息', dataPayload.coverage.sessions === 3)
check('数据路由含余额字段', dataPayload.balance !== undefined)
check('数据路由含平台账户余额', dataPayload.account?.status === 'ready' && dataPayload.account.primary.amount === 42.5, JSON.stringify(dataPayload.account?.status))
check('数据路由带赠金合计', dataPayload.account.totalBonus === 5, String(dataPayload.account.totalBonus))
check('数据路由四档齐全且带 summary', dataPayload.ranges.every((range) => range.summary !== undefined))

// —— 服务端联动：模型/工作区筛选、自定义区间 ——
const byModel = await callRoute('/dsh-llm-token-usage/data', { url: '/dsh-llm-token-usage/data?model=deepseek-official/deepseek-flash' })
const byModelPayload = JSON.parse(byModel.body)
check('模型筛选返回 200', byModel.status === 200, String(byModel.status))
check('模型筛选只保留该模型', byModelPayload.filter.model === 'deepseek-official/deepseek-flash'
  && byModelPayload.ranges.every((range) => range.model.length === 1), JSON.stringify(byModelPayload.filter))
check('模型筛选后总量变小', byModelPayload.totalRecords === 3, String(byModelPayload.totalRecords))

const byProject = await callRoute('/dsh-llm-token-usage/data', { url: '/dsh-llm-token-usage/data?project=/Users/demo/beta' })
const byProjectPayload = JSON.parse(byProject.body)
check('工作区筛选只保留该目录', byProjectPayload.filter.project === '/Users/demo/beta' && byProjectPayload.totalRecords === 1, String(byProjectPayload.totalRecords))

const customRange = await callRoute('/dsh-llm-token-usage/data', { url: '/dsh-llm-token-usage/data?since=2026-10-01&until=2026-10-03' })
const customPayload = JSON.parse(customRange.body)
const customEntry = customPayload.ranges.find((range) => range.id === 'custom')
check('自定义区间追加 custom 档', customRange.status === 200 && customEntry !== undefined, JSON.stringify(customPayload.ranges.map((range) => range.id)))
check('自定义区间带标签', typeof customEntry.label === 'string' && customEntry.label.length > 0, String(customEntry.label))
check('自定义区间不影响固定四档', customPayload.ranges.length === 5)

const badDate = await callRoute('/dsh-llm-token-usage/data', { url: '/dsh-llm-token-usage/data?since=2026-13-40' })
check('非法日期返回 400', badDate.status === 400, String(badDate.status))

const longFilter = await callRoute('/dsh-llm-token-usage/data', { url: `/dsh-llm-token-usage/data?model=${'x'.repeat(400)}` })
check('超长筛选返回 400', longFilter.status === 400, String(longFilter.status))

const sessionRoute = await callRoute('/dsh-llm-token-usage/session', {
  url: '/dsh-llm-token-usage/session?sessionId=session-aaaa1111'
})
const sessionPayload = JSON.parse(sessionRoute.body)
check('会话路由返回 200', sessionRoute.status === 200, String(sessionRoute.status))
check('会话路由统计该会话调用数', sessionPayload.calls === 2, String(sessionPayload.calls))
check('会话路由带会话标题', sessionPayload.title === '会话 A', String(sessionPayload.title))
check('会话路由带参考费用', sessionPayload.cost > 0, String(sessionPayload.cost))
check('会话路由带余额估算字段', sessionPayload.balance !== undefined && sessionPayload.balance.configured === false)
check('会话路由带平台账户余额', sessionPayload.account?.status === 'ready' && sessionPayload.account.primary.amount === 42.5)

const badSession = await callRoute('/dsh-llm-token-usage/session', {
  url: '/dsh-llm-token-usage/session?sessionId=../etc/passwd'
})
check('非法 sessionId 返回 400', badSession.status === 400, String(badSession.status))

const forwarded = await callRoute('/dsh-llm-token-usage/data', { headers: { 'x-forwarded-for': '10.0.0.1' } })
check('带转发头的请求被拒绝', forwarded.status === 403, String(forwarded.status))

const remote = await callRoute('/dsh-llm-token-usage/data', { address: '10.1.2.3' })
check('非回环来源被拒绝', remote.status === 403, String(remote.status))

const wrongMethod = await callRoute('/dsh-llm-token-usage/data', { method: 'POST' })
check('非 GET 返回 405', wrongMethod.status === 405, String(wrongMethod.status))

// —— 打开独立仪表盘：Host 落盘 + 唤起系统浏览器（测试里禁用唤起） ——
process.env.DSH_TOKEN_USAGE_NO_OPEN = '1'
const openRoute = await callRoute('/dsh-llm-token-usage/open', { method: 'POST', headers: { host: '127.0.0.1:54081', origin: 'http://127.0.0.1:54081' } })
const openPayload = JSON.parse(openRoute.body)
check('打开路由返回 200', openRoute.status === 200, String(openRoute.status))
check('打开路由报告落盘路径', openPayload.ok === true && typeof openPayload.path === 'string', JSON.stringify(openPayload))
check('打开路由把 HTML 写入数据目录', existsSync(openPayload.path), String(openPayload.path))
check('写入文件不含模板占位符', !readFileSync(openPayload.path, 'utf8').includes('__DATA__'))
check('禁用唤起时如实返回 opened=false', openPayload.opened === false && openPayload.reason === 'disabled', JSON.stringify({ opened: openPayload.opened, reason: openPayload.reason }))

const openGet = await callRoute('/dsh-llm-token-usage/open', { method: 'GET' })
check('打开路由只接受 POST', openGet.status === 405, String(openGet.status))

const openCrossOrigin = await callRoute('/dsh-llm-token-usage/open', {
  method: 'POST',
  headers: { host: '127.0.0.1:54081', origin: 'http://evil.example' }
})
check('打开路由拒绝跨源提交', openCrossOrigin.status === 403, String(openCrossOrigin.status))
delete process.env.DSH_TOKEN_USAGE_NO_OPEN

const htmlRoute = await callRoute('/dsh-llm-token-usage/dashboard')
check('HTML 路由返回自包含页面', htmlRoute.status === 200 && htmlRoute.body.includes('<html'), String(htmlRoute.status))
check('HTML 路由不含模板占位符', !htmlRoute.body.includes('__DATA__'))

// Request-scoped locale: two simultaneous clients must not affect each other.
const [englishResponse, chineseResponse] = await Promise.all([
  callRoute('/dsh-llm-token-usage/data', { url: '/dsh-llm-token-usage/data?locale=en-US' }),
  callRoute('/dsh-llm-token-usage/data', { url: '/dsh-llm-token-usage/data?locale=zh-CN' })
])
const english = JSON.parse(englishResponse.body)
const chinese = JSON.parse(chineseResponse.body)
check('英文数据范围和脚注', english.locale === 'en' && english.ranges[0].label === 'Last 7 days' && english.footnotes[0].startsWith('Data comes'))
check('并发中文请求保持中文', chinese.locale === 'zh' && chinese.ranges[0].label === '近 7 天')
check('语言不影响统计口径', JSON.stringify(english.ranges[0].summary) === JSON.stringify(chinese.ranges[0].summary))
check('语言不影响模型 key', JSON.stringify(english.ranges[0].model.map(x => x.key)) === JSON.stringify(chinese.ranges[0].model.map(x => x.key)))
const enHtml = await callRoute('/dsh-llm-token-usage/dashboard', { url: '/dsh-llm-token-usage/dashboard?locale=en' })
check('英文 HTML 标题、lang 属性和独立脚本', enHtml.status === 200 && enHtml.body.includes('<html lang="en">') && enHtml.body.includes('<title>LLM Token Usage</title>') && !enHtml.body.includes('__LOCALE_MESSAGES__'))
const localePath = '/dsh-llm-token-usage/locale'
check('语言路由拒绝远程请求', (await callRoute(localePath, { address: '10.0.0.1' })).status === 403)
apply(ctx, { autoUpdatePricing: false, locale: 'en' })
const englishReport = await run('token-usage', '7')
check('显式英文配置：命令报表', englishReport.kind === 'success' && englishReport.text.includes('# LLM Token Usage (Last 7 days)'))
check('显式英文配置：余额命令', (await run('token-balance')).text.includes('Account balance'))
check('显式英文配置：价表命令', (await run('token-pricing')).text.includes('Reference price table'))
check('显式英文配置：模型工具', (await tools.get('llm_token_usage').execute({days: '7'})).includes('LLM Token Usage'))
check('显式配置优先于请求语言', JSON.parse((await callRoute(localePath, { url: localePath + '?locale=zh' })).body).locale === 'en')
check('语言配置路由返回显式设置', JSON.parse((await callRoute(localePath)).body).configuredLocale === 'en')
apply(ctx, { autoUpdatePricing: false, locale: 'zh' })
check('显式中文保持原有报表', (await run('token-usage', '7')).text.includes('LLM Token 用量'))
check('显式中文不被英文请求覆盖', JSON.parse((await callRoute(localePath, { url: localePath + '?locale=en' })).body).locale === 'zh')

rmSync(home, { recursive: true, force: true })
console.log(`\n==== 通过 ${passed} / 失败 ${failed} ====`)
process.exit(failed === 0 ? 0 : 1)
