/**
 * Client 半的加载契约测试：不需要浏览器。
 *
 * 用桩模拟 DSH 的 `window.__ModuleLoader__` 与 `require('react')`，验证：
 *   1. 文件确实以工厂封装的形式注册，id 与包名一致；
 *   2. 工厂返回的模块导出 apply / inject；
 *   3. apply(ctx) 会把仪表盘组件注册进 settings.section，且注册选项合法。
 */
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

let captured = null
const reactStub = {
  createElement: (...args) => ({ type: args[0], props: args[1], children: args.slice(2) }),
  useState: (initial) => [initial, () => {}],
  useEffect: () => {}
}

const requireStub = (id) => {
  if (id === 'react') return reactStub
  throw new Error(`测试桩未提供模块：${id}`)
}

// 浏览器把 client 文件当经典脚本执行（exports/module 由工厂壳提供），
// 因此这里用 vm 复现该环境，而不是用 ESM import 去加载它。
const code = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
const sandbox = {
  console,
  window: { __ModuleLoader__: { load(entry) { captured = entry } } }
}
vm.createContext(sandbox)
vm.runInContext(code, sandbox)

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

check('模块以 __ModuleLoader__.load 注册', captured !== null)
check('模块 id 与包名一致', captured?.id === 'dsh-llm-token-usage', String(captured?.id))
check('工厂是函数', typeof captured?.factory === 'function')

const exported = captured.factory(requireStub)
check('导出 apply', typeof exported.apply === 'function')
check('导出 inject 且声明 slots 依赖', Array.isArray(exported.inject) && exported.inject.includes('slots'), JSON.stringify(exported.inject))

const registrations = []
const injectedSlots = []
const selectedPanels = []
const ctx = {
  get(name) {
    if (name === 'layout') return { selectPanel: (id) => selectedPanels.push(id) }
    return undefined
  },
  slots: {
    inject(slotName, callback) {
      injectedSlots.push(slotName)
      callback()
    },
    register(options, Component) {
      registrations.push({ options, Component })
      return () => {}
    }
  }
}
exported.apply(ctx)

const settings = registrations.find((item) => item.options?.name === 'settings.section')
const pill = registrations.find((item) => item.options?.name === 'conversation.session.header.utilities')
const sidebar = registrations.find((item) => item.options?.name === 'sidebar.panellist')
const mainPanel = registrations.find((item) => item.options?.name === 'main')
const statusLine = registrations.find((item) => item.options?.name === 'conversation.composer.dock')

check('注入 settings.section', injectedSlots.includes('settings.section'), JSON.stringify(injectedSlots))
check('注入会话头部操作区', injectedSlots.includes('conversation.session.header.utilities'), JSON.stringify(injectedSlots))
check('注入左侧栏', injectedSlots.includes('sidebar.panellist'), JSON.stringify(injectedSlots))
check('注入主面板', injectedSlots.includes('main'), JSON.stringify(injectedSlots))
check('注入状态栏（composer dock）', injectedSlots.includes('conversation.composer.dock'), JSON.stringify(injectedSlots))
check('注册数量 = 5', registrations.length === 5, String(registrations.length))
check('设置页注册 id 唯一且非空', typeof settings?.options?.id === 'string' && settings.options.id.length > 0, String(settings?.options?.id))
check('设置页注册了 order', Number.isFinite(settings?.options?.order), String(settings?.options?.order))
check('label 是惰性函数', typeof settings?.options?.label === 'function' && typeof settings.options.label() === 'string', settings?.options?.label?.())
check('设置页显示名为「LLM Token 用量」', settings?.options?.label?.() === 'LLM Token 用量', String(settings?.options?.label?.()))
check('设置页注册的是 React 组件函数', typeof settings?.Component === 'function')
check('会话胶囊注册 id 唯一且非空', typeof pill?.options?.id === 'string' && pill.options.id.length > 0, String(pill?.options?.id))
check('会话胶囊注册了 order', Number.isFinite(pill?.options?.order), String(pill?.options?.order))
check('会话胶囊注册的是 React 组件函数', typeof pill?.Component === 'function')
check('会话胶囊读取 sessionId 与 session 路由', code.includes('SESSION_URL') && code.includes('props.sessionId'))
check('左侧栏图标注册 id 与主面板 key 一致', sidebar?.options?.id === 'llm-token-usage' && mainPanel?.options?.key === 'llm-token-usage', `${sidebar?.options?.id} / ${mainPanel?.options?.key}`)
check('左侧栏图标注册了 order 与惰性 label', Number.isFinite(sidebar?.options?.order) && typeof sidebar?.options?.label === 'function', String(sidebar?.options?.label?.()))
check('左侧栏图标是 React 组件', typeof sidebar?.Component === 'function')
check('主面板是 React 组件', typeof mainPanel?.Component === 'function')
check('主面板复用同一份 Dashboard', typeof exported.panels?.['llm-token-usage'] === 'function' && typeof exported.UsagePage === 'function')
check('导出左侧栏图标组件', typeof exported.SidebarIcon === 'function')
check('状态栏精简显示注册 id 唯一且非空', typeof statusLine?.options?.id === 'string' && statusLine.options.id.length > 0, String(statusLine?.options?.id))
check('状态栏精简显示注册了 order', Number.isFinite(statusLine?.options?.order), String(statusLine?.options?.order))
check('状态栏精简显示是 React 组件', typeof statusLine?.Component === 'function')
check('导出状态栏精简组件', typeof exported.SessionUsageStatus === 'function')
check('设置页包含可视化配置面板', code.includes('h(ConfigPanel, { key: \'config\' })') && typeof exported.ConfigPanel === 'function')
check('导出配置草稿转换 helper', typeof exported.configDraftFromValues === 'function' && exported.configDraftFromValues({ pricingSyncIntervalMs: 3600000 }).pricingSyncIntervalHours === '1')
const validConfigDraft = exported.configDraftFromValues({ locale: 'en', autoUpdatePricing: true, pricingSyncIntervalMs: 3600000, cacheTtlMs: 30000, maxSessions: 500, pricingPath: '', balancePath: '', templatePath: '' })
const validConfigRequest = exported.configRequestFromDraft(validConfigDraft, (key) => key)
check('配置草稿校验通过并转换为毫秒', validConfigRequest.errors === null && validConfigRequest.payload.pricingSyncIntervalMs === 3600000 && validConfigRequest.payload.cacheTtlMs === 30000 && validConfigRequest.payload.maxSessions === 500)
check('空缓存字段不会被当作 0 保存', exported.configRequestFromDraft({ ...validConfigDraft, cacheTtlSeconds: '' }, (key) => key).errors?.cacheTtlMs !== undefined)
check('空同步间隔与空会话数被拒绝', exported.configRequestFromDraft({ ...validConfigDraft, pricingSyncIntervalHours: '', maxSessions: '' }, (key) => key).errors?.pricingSyncIntervalMs !== undefined)
check('图表使用语义化主题色', code.includes('input: C.accent') && code.includes('cached: C.success') && code.includes('output: C.warn'))
check('新增每日费用图表组件', code.includes('function CostChart') && code.includes('每日参考费用'))
check('两张图并排渲染', code.includes("key: 'charts'") && code.includes('h(CostChart') && code.includes('h(DailyChart'))
check('费用图带渐变面积与折线', code.includes('dtu-cost-fill') && code.includes("key: 'line'") && code.includes("key: 'area'"))
check('图表无硬编码色值（除令牌回退）', !/fill:\s*'#|stroke:\s*'#/u.test(code))
check('新增模型/工作区排行条', code.includes('function BarList') && code.includes('模型分布') && code.includes('工作区分布'))
check('排行条显示占比与费用', code.includes("((row.total / totalAll) * 100).toFixed(1)") && code.includes('fmtCost(row.cost'))
check('明细表新增占比列', code.includes("t('client.share')") && code.includes("key: 'share'"))
check('新增 CSV 导出', code.includes('function CsvButton') && code.includes('text/csv') && code.includes('导出 CSV'))
check('CSV 用隐藏锚点触发下载', code.includes('download: file.name') && code.includes('URL.createObjectURL'))
check('KPI 增加轮次卡片', code.includes("label: t('client.turns')"))
check('两张图都有稀疏 X 轴日期刻度', code.includes('function xAxisLabels') && (code.match(/xAxisLabels\(rows, step, height\)/gu) ?? []).length >= 2)
check('打开面板时静默自动刷新', code.includes('setInterval') && code.includes('60000') && code.includes('visibilityState'))
check('表格表头带 scope=col', (code.match(/scope: 'col'/gu) ?? []).length >= 2)
check('无数据时有引导空态', code.includes('还没有模型调用记录'))
check('快照标注北京时间', code.includes('北京时间 UTC+8'))
check('排行条点击联动筛选', code.includes('toggleFilter') && code.includes("onSelect: (row) => toggleFilter('model', row)") && code.includes("onSelect: (row) => toggleFilter('project', row)"))
check('筛选通过查询参数交给 Host', code.includes("params.set(filter.kind, filter.key)") && code.includes('?${params.toString()}'))
check('筛选与自定义区间有可见 chip', code.includes('filterChip') && code.includes('customChip') && code.includes("清除筛选"))
check('自定义区间表单带两个日期输入', code.includes("type: 'date'") && code.includes('applyCustom') && code.includes('自定义…'))
check('明细表可排序', code.includes('function Table(props)') && code.includes('onSort') && code.includes("aria-sort") && code.includes('dtu-sort'))
check('明细表新增命中率列', code.includes('cacheRateOf') && code.includes("label: t('client.hit_rate')"))
check('CSV 含命中率列', code.includes("t('client.hit_rate')") && code.includes("(rate * 100).toFixed(1)"))
check('胶囊与状态栏共用同一轮询器', code.includes('sessionUsageStores') && code.includes('subscribeSessionUsage') && code.includes('useSessionUsage'))
check('状态栏精简行不建 live region（避免每 20s 播报）', !code.includes("role: 'status'") && code.includes("'aria-label'"))
check('没有任何硬编码白字（深色主题品牌色接近白会隐形）', !code.includes("'#fff'") && !code.includes('"#fff"'))
check('标签按钮走 CSS 类而非内联配色', code.includes("className: 'dtu-chip'") && code.includes("'data-active': active ? 'true' : 'false'"))
check('选中态用品牌色描边 + 主文字色（不实底反白）', code.includes('.dtu-chip[data-active="true"]{border-color:var(--dsw-alias-brand-primary)') && code.includes('color:var(--dsw-alias-label-primary)'))
check('按钮有 hover 与 focus-visible 状态', code.includes('.dtu-chip:hover') && code.includes('.dtu-chip:focus-visible') && code.includes('.dtu-btn:focus-visible'))
check('刷新与导出按钮共用 dtu-btn 类', (code.match(/className: 'dtu-btn'/gu) ?? []).length >= 3, String((code.match(/className: 'dtu-btn'/gu) ?? []).length))
check('独立仪表盘用显式 window.open 而非 target=_blank', code.includes('window.open(absolute') && !code.includes("target: '_blank'"))
check('新窗口用绝对地址（宿主外开时相对路径会失效）', code.includes('window.location.origin') && code.includes('${HTML_URL}'))
check('最终兜底仍是下载（隐藏 anchor + download）', code.includes('download: file.name') && code.includes('已下载'))
check('导出组件同时提供「下载 HTML」', code.includes('下载 HTML') && code.includes('URL.createObjectURL'))
check('导出组件在卸载时回收 blob URL', code.includes('URL.revokeObjectURL'))
check('惰性解析客户端 layout 服务', code.includes("clientCtx.get('layout')") && code.includes('resolveLayout'))
check('在应用内打开调用 selectPanel 主面板 id', exported.openInApp() === true && selectedPanels[0] === 'llm-token-usage', JSON.stringify(selectedPanels))
check('主面板 id 与 main 槽 key 一致', code.includes("const MAIN_PANEL_ID = 'llm-token-usage'") && mainPanel?.options?.key === 'llm-token-usage')
check('设置页主按钮为「在应用内打开」', code.includes("inSettings ? t('client.open_in_app')"))
check('设置页把 close 传入仪表盘', code.includes("variant: 'settings', close: props?.close"))
check('主面板保留「在浏览器打开」', code.includes("t('client.open_in_browser')"))
check('「打开」优先走 Host 唤起系统浏览器', code.includes("const OPEN_URL = '/dsh-llm-token-usage/open'") && code.includes("method: 'POST'"))
check('Host 唤起失败时才回退新窗口/下载', code.includes('fallbackOpen') && code.includes('宿主未唤起浏览器'))
check('组件样式表挂载于设置页与主面板', code.includes('function PluginStyles') && (code.match(/h\(PluginStyles/g) ?? []).length === 2)
check('发布共享面板（工作台复用它，不再自建简化视图）', code.includes('__DSH_PANEL_REGISTRY__'))
check('exports 里带 panels 映射', typeof exported.panels?.['llm-token-usage'] === 'function')
check('exports 里带会话胶囊组件', typeof exported.SessionCostPill === 'function')

// apply 在缺少 slots 服务时必须安静降级，而不是把整个插件树打挂
let threw = false
try {
  exported.apply({ slots: { inject() { throw new Error('boom') } } })
} catch {
  threw = true
}
check('slots 异常被就地捕获（不影响插件树）', threw === false)

// The exact same client bundle follows the host language and explicit config.
sandbox.document = { documentElement: { lang: 'en-US' } }
exported.apply(ctx)
const enSettings = registrations.findLast(item => item.options?.name === 'settings.section')
check('英文宿主显示英文设置页名称', enSettings.options.label() === 'LLM Token Usage')
const enPanel = exported.panels['llm-token-usage']({})
check('英文面板加载提示已翻译', JSON.stringify(enPanel).includes('Reading local session records'))
sandbox.document.documentElement.lang = 'fr-FR'
check('不支持的宿主语言回退中文', enSettings.options.label() === 'LLM Token 用量')
sandbox.fetch = async () => ({ ok: true, json: async () => ({ locale: 'en', configuredLocale: 'en' }) })
exported.apply(ctx)
await new Promise(resolve => setImmediate(resolve))
check('显式英文配置优先于宿主语言', enSettings.options.label() === 'LLM Token Usage')
sandbox.document.documentElement.lang = 'zh-CN'
check('显式英文配置不会被中文宿主覆盖', enSettings.options.label() === 'LLM Token Usage')

console.log(`\n==== 通过 ${passed} / 失败 ${failed} ====`)
process.exit(failed === 0 ? 0 : 1)
