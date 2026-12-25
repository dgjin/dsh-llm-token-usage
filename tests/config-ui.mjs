/**
 * 可视化配置的单元与 Host 路由测试（离线）。
 * 用桩 configEditor 验证 GET/POST、字段校验、默认值回填与权限边界。
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'

const home = mkdtempSync(join(tmpdir(), 'dsh-token-usage-config-'))
process.env.DSH_HOME = home

const { apply } = await import('../lib/index.js')
const {
  CONFIG_ROUTE,
  effectiveConfig,
  validateConfigPatch,
  nextConfig,
  resetConfig,
  ConfigInputError
} = await import('../lib/config-ui.js')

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

// —— pure helpers ——
check('effectiveConfig 回填默认值', JSON.stringify(effectiveConfig({})) === JSON.stringify({
  locale: 'auto', pricingPath: '', autoUpdatePricing: true, pricingSyncIntervalMs: 86400000,
  balancePath: '', templatePath: '', cacheTtlMs: 60000, maxSessions: 200
}), JSON.stringify(effectiveConfig({})))
check('effectiveConfig 归一化语言与路径', effectiveConfig({ locale: 'en-US', pricingPath: ' /a/pricing.json ', autoUpdatePricing: false }).locale === 'en' && effectiveConfig({ pricingPath: ' /a ' }).pricingPath === '/a')
check('effectiveConfig 非数字/未知语言回退默认', effectiveConfig({ pricingSyncIntervalMs: 'bad', locale: 'fr' }).pricingSyncIntervalMs === 86400000 && effectiveConfig({ locale: 'fr' }).locale === 'auto')
check('validateConfigPatch 接受完整表单', validateConfigPatch({ locale: 'en', autoUpdatePricing: false, pricingSyncIntervalMs: 360000, cacheTtlMs: 0, maxSessions: 50, pricingPath: '', balancePath: '', templatePath: '' }).maxSessions === 50)
check('validateConfigPatch 拒绝过小的同步间隔', (() => { try { validateConfigPatch({ pricingSyncIntervalMs: 60000 }); return false } catch (e) { return e instanceof ConfigInputError && e.field === 'pricingSyncIntervalMs' } })())
check('validateConfigPatch 拒绝非法 maxSessions', (() => { try { validateConfigPatch({ maxSessions: 0 }); return false } catch (e) { return e instanceof ConfigInputError && e.field === 'maxSessions' } })())
check('nextConfig 删除默认覆盖、保留未知字段', JSON.stringify(nextConfig({ locale: 'en', keep: 1, custom: { a: true } }, { locale: 'auto', autoUpdatePricing: true, maxSessions: 200 })) === JSON.stringify({ keep: 1, custom: { a: true } }))
check('nextConfig 保留非默认值', nextConfig({}, { locale: 'zh', maxSessions: 500, pricingPath: '/x' }).pricingPath === '/x')
check('resetConfig 仅清除本插件配置', JSON.stringify(resetConfig({ locale: 'en', other: 1, maxSessions: 9 })) === JSON.stringify({ other: 1 }))

// —— Host route with a stub configEditor ——
let rowConfig = { locale: 'zh', autoUpdatePricing: false, customField: 'keep' }
const entry = { options: { id: 'llm-token-usage', config: rowConfig } }
let editCalls = 0
const configEditor = {
  entries() { return [entry] },
  async edit(target, change) {
    if (target !== entry) throw new Error('wrong entry')
    editCalls += 1
    const next = change(structuredClone(target.options.config), {})
    target.options.config = next
    rowConfig = next
  }
}
const commands = new Map()
const tools = new Map()
const routes = new Map()
const ctx = {
  fiber: { entry },
  get(name) {
    if (name === 'configEditor') return configEditor
    if (name === 'deepseekAccount') return undefined
    return undefined
  },
  logger: { info() {}, warn() {} },
  sessionQuery: {},
  effect(fn) { fn() },
  commands: { register(def) { commands.set(def.name, def); return () => commands.delete(def.name) } },
  tools: { register(def) { tools.set(def.name, def); return () => tools.delete(def.name) } },
  inject(services, cb) {
    if (!services.includes('webServer')) return undefined
    const webCtx = { effect: (fn) => fn(), webServer: { register(route) { routes.set(route.path, route); return () => routes.delete(route.path) } } }
    return cb(webCtx)
  }
}

apply(ctx, { locale: 'zh', autoUpdatePricing: false, customField: 'keep' })

const makeRes = () => ({
  status: 0, headers: null, body: '',
  writeHead(status, headers) { this.status = status; this.headers = headers; return this },
  end(body) { this.body = body; return this }
})
const call = async ({ method = 'GET', body, headers = {}, address = '127.0.0.1' } = {}) => {
  const route = routes.get(CONFIG_ROUTE)
  if (!route) throw new Error('config route missing')
  const req = new PassThrough()
  req.method = method
  req.url = CONFIG_ROUTE
  req.headers = { host: '127.0.0.1:50000', ...headers }
  req.socket = { remoteAddress: address }
  const res = makeRes()
  const pending = route.handler(req, res)
  if (body === undefined) req.end()
  else req.end(typeof body === 'string' ? body : JSON.stringify(body))
  await pending
  return res
}
const json = (res) => JSON.parse(res.body)

const get = await call()
check('GET 配置路由返回 200', get.status === 200, String(get.status))
check('GET 配置返回可写与当前值', json(get).writable === true && json(get).values.locale === 'zh' && json(get).values.autoUpdatePricing === false)
check('GET 配置返回默认值', json(get).defaults.locale === 'auto' && json(get).defaults.maxSessions === 200)

const valid = await call({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: {
    locale: 'en', autoUpdatePricing: true, pricingSyncIntervalMs: 3600000, cacheTtlMs: 30000, maxSessions: 500,
    pricingPath: ' /tmp/pricing.json ', balancePath: '', templatePath: ''
  }
})
check('POST 合法配置返回 200', valid.status === 200, String(valid.status))
check('POST 调用 configEditor.edit', editCalls === 1, String(editCalls))
check('POST 持久化新值且删除默认覆盖', rowConfig.locale === 'en' && rowConfig.autoUpdatePricing === undefined && rowConfig.pricingSyncIntervalMs === 3600000 && rowConfig.pricingPath === '/tmp/pricing.json' && rowConfig.customField === 'keep', JSON.stringify(rowConfig))
check('POST 返回新的 values', json(valid).values.locale === 'en' && json(valid).values.maxSessions === 500)

const bad = await call({ method: 'POST', headers: { 'content-type': 'application/json' }, body: { maxSessions: 0 } })
check('POST 非法值返回 400 invalid-field', bad.status === 400 && json(bad).code === 'invalid-field' && json(bad).field === 'maxSessions', bad.body)
check('POST 非法值不调用编辑', editCalls === 1, String(editCalls))

const cross = await call({ method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://evil.example' }, body: { maxSessions: 10 } })
check('POST 跨源被拒绝', cross.status === 403 && json(cross).code === 'cross-origin', cross.body)
const remote = await call({ method: 'POST', headers: { 'content-type': 'application/json' }, body: { maxSessions: 10 }, address: '10.0.0.1' })
check('POST 非本机来源被拒绝', remote.status === 403, remote.body)
const wrongType = await call({ method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ maxSessions: 10 }) })
check('POST 非 JSON Content-Type 被拒绝', wrongType.status === 415, wrongType.body)
const invalidJson = await call({ method: 'POST', headers: { 'content-type': 'application/json' }, body: '{nope' })
check('POST 非法 JSON 返回 400', invalidJson.status === 400 && json(invalidJson).code === 'invalid-json', invalidJson.body)

const reset = await call({ method: 'POST', headers: { 'content-type': 'application/json' }, body: { reset: true } })
check('POST reset 恢复默认值', reset.status === 200 && rowConfig.locale === undefined && rowConfig.customField === 'keep', JSON.stringify(rowConfig))
check('POST reset 结果回传 defaults', json(reset).values.locale === 'auto' && json(reset).values.maxSessions === 200, reset.body)
check('GET 反映重置后的默认值', (await call()).status === 200 && json(await call()).values.locale === 'auto')

rmSync(home, { recursive: true, force: true })
console.log(`\n==== 通过 ${passed} / 失败 ${failed} ====`)
process.exit(failed === 0 ? 0 : 1)
