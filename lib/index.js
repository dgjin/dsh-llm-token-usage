/**
 * dsh-llm-token-usage —— Host 半。
 *
 * 统计**运行本插件的 harness 自身**的 LLM token 用量，不绑定任何特定客户端：
 * 数据来自 `ctx.sessionQuery`（DSH 官方会话查询服务），每条模型调用事件自带
 * usage 与 provider/model，因此按天 / 模型 / 工作区 / 会话都能逐轮精确聚合。
 *
 *   · 斜杠命令 /token-usage            文本报表（任意会话可用）
 *   · 斜杠命令 /token-balance          钱包余额（估算）查看与设置
 *   · 斜杠命令 /token-usage-dashboard  导出自包含 HTML 仪表盘文件
 *   · 斜杠命令 /token-pricing          查看价表；`update` 从公开仓库同步
 *   · 模型工具 llm_token_usage         让 Agent 自己按需取数 / 导出仪表盘
 *   · HTTP 路由                       给设置页仪表盘、会话花费胶囊供数
 */
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { defineSimpleTool as defineTool } from './tool.js'
import {
  BY_CHOICES,
  DIM_LABEL,
  aggregate as aggregateRecords,
  buildRangePayload,
  buildRows,
  formatCost,
  formatInt,
  recordsFromEvents,
  renderMarkdown,
  resolveRange,
  summarize,
  withinRange
} from './analytics.js'
import { balanceLine, estimateBalance, loadBalance, resolveBalancePath, saveBalance } from './balance.js'
import { DEFAULT_TEMPLATE_PATH, generateDashboard, renderDashboardHtml } from './dashboard.js'
import { PriceCache, beijingYmd, loadPricing } from './pricing.js'
import { updatePricing } from './pricing-update.js'
import { createAccountReader, isAccountReady } from './account.js'
import {
  DEFAULT_INTERVAL_MS as DEFAULT_SYNC_INTERVAL_MS,
  readSyncState,
  resolveSyncStatePath,
  syncPricing,
  writeSyncState
} from './pricing-sync.js'
import { collectUsage } from './session-source.js'
import { buildSessionPayload } from './session.js'
import { resolvePricingPath } from './store.js'

const name = 'llm-token-usage'
const inject = ['commands', 'tools', 'sessionQuery']

/** 插件版本：包内 package.json 单一口径，用于「版本变化即同步价表」。 */
const PLUGIN_VERSION = (() => {
  try {
    const url = new URL('../package.json', import.meta.url)
    const parsed = JSON.parse(readFileSync(url, 'utf8'))
    return typeof parsed?.version === 'string' ? parsed.version : null
  } catch {
    return null
  }
})()

export const DATA_ROUTE = '/dsh-llm-token-usage/data'
export const HTML_ROUTE = '/dsh-llm-token-usage/dashboard'
export const OPEN_ROUTE = '/dsh-llm-token-usage/open'
export const SESSION_ROUTE = '/dsh-llm-token-usage/session'
const DEFAULT_CACHE_TTL_MS = 60_000
const DEFAULT_MAX_SESSIONS = 200
const SESSION_ID_RE = /^[A-Za-z0-9._:-]{1,160}$/u

/** 解析命令 / 工具的自由文本：`30`、`all`、`--by model`、`--days=90 --top 10`。 */
export function parseQuery(input) {
  const options = {}
  const tokens = String(input ?? '').trim().split(/\s+/).filter(Boolean)
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]
    const inline = /^--([a-z-]+)=(.*)$/u.exec(token)
    const bare = /^--([a-z-]+)$/u.exec(token)
    if (inline !== null) {
      applyFlag(options, inline[1], inline[2])
      continue
    }
    if (bare !== null) {
      const next = tokens[index + 1]
      if (next !== undefined && !next.startsWith('--')) {
        applyFlag(options, bare[1], next)
        index += 1
      } else {
        applyFlag(options, bare[1], 'true')
      }
      continue
    }
    if (/^(all|\d+)$/iu.test(token)) {
      options.days = token.toLowerCase() === 'all' ? 0 : Number.parseInt(token, 10)
      continue
    }
    throw new Error(`无法识别的参数「${token}」；可用：7 / 30 / 90 / all，或 --by ${BY_CHOICES.join('|')}`)
  }
  if (options.by !== undefined && !BY_CHOICES.includes(options.by)) {
    throw new Error(`--by 只支持 ${BY_CHOICES.join(' / ')}，得到「${options.by}」`)
  }
  return options
}

function applyFlag(options, flag, value) {
  if (flag === 'days' || flag === 'since' || flag === 'until' || flag === 'by' || flag === 'top' || flag === 'format') {
    options[flag] = value
    return
  }
  throw new Error(`未知参数 --${flag}`)
}

function isLoopbackAddress(address) {
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1'
}

function hasForwardedAddress(req) {
  return Boolean(
    req.headers.forwarded
    || req.headers['x-forwarded-for']
    || req.headers['x-real-ip']
    || req.headers['x-forwarded-host']
  )
}

/** 只接受本机回环直连：用量属于本机数据，代理转发与外部来源一律拒绝。 */
function isTrustedRequest(req) {
  if (!isLoopbackAddress(req.socket?.remoteAddress)) return false
  return !hasForwardedAddress(req)
}

/**
 * 用系统默认程序打开一个本地文件（macOS `open`、Windows `start`、Linux `xdg-open`）。
 * 宿主窗口会拦截 `window.open`，因此「打开独立仪表盘」必须由 Host 侧落盘 + 唤起系统浏览器。
 * 设置 `DSH_TOKEN_USAGE_NO_OPEN=1` 可禁用唤起（无头/服务器环境，或测试）。
 */
export function openWithSystemBrowser(target) {
  if (process.env.DSH_TOKEN_USAGE_NO_OPEN === '1') {
    return Promise.resolve({ ok: false, reason: 'disabled' })
  }
  return new Promise((resolve) => {
    const platform = process.platform
    const command = platform === 'darwin' ? 'open' : platform === 'win32' ? 'cmd' : 'xdg-open'
    const args = platform === 'win32' ? ['/c', 'start', '', target] : [target]
    let settled = false
    const done = (value) => {
      if (settled) return
      settled = true
      resolve(value)
    }
    try {
      const child = spawn(command, args, { stdio: 'ignore', detached: true })
      child.on('error', (error) => done({ ok: false, reason: error instanceof Error ? error.message : String(error) }))
      child.on('spawn', () => {
        child.unref()
        done({ ok: true })
      })
      setTimeout(() => done({ ok: false, reason: 'timeout' }), 4000).unref?.()
    } catch (error) {
      done({ ok: false, reason: error instanceof Error ? error.message : String(error) })
    }
  })
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body)
  })
  res.end(body)
}

function sendText(res, status, body, contentType) {
  res.writeHead(status, {
    'content-type': contentType,
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body)
  })
  res.end(body)
}

function apply(ctx, config = {}) {
  const pricing = resolvePricingPath({ pricingPath: config.pricingPath })
  const balancePath = config.balancePath ?? resolveBalancePath()
  const templatePath = config.templatePath ?? DEFAULT_TEMPLATE_PATH
  const cacheTtlMs = Number.isFinite(config.cacheTtlMs) ? config.cacheTtlMs : DEFAULT_CACHE_TTL_MS
  const maxSessions = Number.isFinite(config.maxSessions) ? config.maxSessions : DEFAULT_MAX_SESSIONS
  const syncStatePath = resolveSyncStatePath(pricing.root)
  const autoUpdatePricing = config.autoUpdatePricing !== false
  const syncIntervalMs = Number.isFinite(config.pricingSyncIntervalMs) ? config.pricingSyncIntervalMs : DEFAULT_SYNC_INTERVAL_MS
  const offline = process.env.DSH_TOKEN_USAGE_NO_NET === '1'
  /** 平台账户余额读取器（可选服务：未登录/无该服务时降级）。 */
  const readAccount = createAccountReader(() => {
    try {
      return typeof ctx.get === 'function' ? (ctx.get('deepseekAccount') ?? null) : null
    } catch {
      return null
    }
  }, { version: PLUGIN_VERSION })
  let cache = null

  /** 采集（带 TTL 缓存）：一次全量读取，各时间档在内存中切片。 */
  const collect = async () => {
    const now = Date.now()
    if (cache !== null && now - cache.at < cacheTtlMs) return cache.value
    const value = await collectUsage(ctx.sessionQuery, { logger: ctx.logger, maxSessions })
    cache = { at: now, value }
    return value
  }

  const runReport = async (query) => {
    const options = parseQuery(query)
    const collected = await collect()
    const table = loadPricing(pricing.path)
    const range = resolveRange(options)
    const by = BY_CHOICES.includes(options.by) ? options.by : 'day'
    const priceCache = new PriceCache(table.models)
    const records = withinRange(collected.records, range)
    const { rows, missing } = buildRows(aggregateRecords(records, by, priceCache), by, options.top ?? 50, priceCache)
    const balance = estimateBalance({ records: collected.records, pricing: table, doc: loadBalance(balancePath) })
    const account = await readAccount()
    return {
      collected,
      table,
      range,
      by,
      rows,
      missing,
      balance,
      account,
      summary: summarize(rows),
      markdown: renderMarkdown({ by, rows, missing, currency: table.currency, rangeLabel: range.label })
    }
  }

  const coverageNote = (collected) => {
    const parts = [`覆盖 ${collected.read}/${collected.sessions} 个会话`]
    if (collected.truncated) parts.push('仅读取最近若干个（已达上限）')
    if (collected.failed.length > 0) parts.push(`${collected.failed.length} 个会话读取失败已跳过`)
    return parts.join(' ｜ ')
  }

  /** 生成自包含 HTML 仪表盘并写入文件，返回路径与摘要。 */
  const exportDashboard = async (options = {}) => {
    const collected = await collect()
    const table = loadPricing(pricing.path)
    const balance = estimateBalance({ records: collected.records, pricing: table, doc: loadBalance(balancePath) })
    const { payload } = generateDashboard({ records: collected.records, pricing: table, templatePath })
    const html = renderDashboardHtml({ ...payload, balance }, templatePath)
    const target = options.path ?? join(pricing.root, 'dashboard.html')
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, html, 'utf8')
    return { path: target, payload, balance, collected }
  }

  /** 解析 `/token-usage-dashboard` 的参数：只接受 `--path <文件>`。 */
  const parseExportOptions = (input) => {
    const tokens = String(input ?? '').trim().split(/\s+/).filter(Boolean)
    const options = {}
    for (let index = 0; index < tokens.length; index += 1) {
      const token = tokens[index]
      const inline = /^--path=(.+)$/u.exec(token)
      if (inline !== null) {
        options.path = inline[1]
        continue
      }
      if (token === '--path') {
        const next = tokens[index + 1]
        if (next === undefined) throw new Error('--path 需要一个文件路径')
        options.path = next
        index += 1
        continue
      }
      throw new Error(`无法识别的参数「${token}」；只支持 --path <输出文件>`)
    }
    return options
  }

  // —— /token-usage ——
  ctx.effect(() => ctx.commands.register({
    name: 'token-usage',
    description: '统计本 harness 的 LLM token 用量与参考费用，可按天、模型、工作区、会话聚合',
    input: { hint: `可选：7 / 30 / 90 / all，或 --by ${BY_CHOICES.join('|')}` },
    async handler(invocation) {
      try {
        const report = await runReport(invocation.rawInput)
        if (report.rows.length === 0) {
          return { kind: 'success', text: `该区间没有模型调用记录（${coverageNote(report.collected)}）。` }
        }
        const extra = balanceLine(report.balance)
        const lines = [report.markdown, '']
        if (report.account?.status === 'ready' && report.account.primary !== null) {
          lines.push(`> 账户余额：${report.account.primary.currency === 'CNY' ? '¥' : '$'}${Number(report.account.primary.amount).toFixed(2)}${report.account.totalBonus > 0 ? `（另有赠金 ${report.account.totalBonus.toFixed(2)}）` : ''}`, '')
        }
        if (extra !== null) lines.push(`> ${extra}`, '')
        lines.push(`> 数据覆盖：${coverageNote(report.collected)}`)
        return { kind: 'success', text: lines.join('\n') }
      } catch (error) {
        return { kind: 'error', text: `用量统计失败：${error instanceof Error ? error.message : String(error)}` }
      }
    }
  }), 'llm-token-usage: /token-usage')

  // —— /token-balance ——
  ctx.effect(() => ctx.commands.register({
    name: 'token-balance',
    description: '查看余额：优先显示平台账户真实余额（充值 + 赠金），并给出「期初 − 参考费用」的估算口径',
    input: { hint: '可选：--set 100 设置期初余额（默认今天起算）；--as-of 2026-09-01 指定起算日；--clear 清除' },
    async handler(invocation) {
      try {
        const raw = String(invocation.rawInput ?? '').trim()
        const tokens = raw.split(/\s+/).filter(Boolean)
        let action = 'show'
        let amount = null
        let asOf = null
        for (let index = 0; index < tokens.length; index += 1) {
          const token = tokens[index]
          if (token === '--clear') {
            action = 'clear'
            continue
          }
          const setMatch = /^--set(?:=(.+))?$/u.exec(token)
          if (setMatch !== null) {
            action = 'set'
            amount = setMatch[1] ?? tokens[++index]
            continue
          }
          const asOfMatch = /^--as-of(?:=(.+))?$/u.exec(token)
          if (asOfMatch !== null) {
            asOf = asOfMatch[1] ?? tokens[++index]
            continue
          }
          if (/^\d+(\.\d+)?$/u.test(token)) {
            action = 'set'
            amount = token
            continue
          }
          throw new Error(`无法识别的参数「${token}」；可用：--set <金额>、--as-of YYYY-MM-DD、--clear`)
        }

        if (action === 'clear') {
          saveBalance(balancePath, { balance: null, asOf: null })
          return { kind: 'success', text: `已清除余额配置（${balancePath}）。` }
        }
        if (action === 'set') {
          const value = Number(amount)
          if (!Number.isFinite(value) || value < 0) throw new Error(`余额应为非负数字，得到「${amount ?? ''}」`)
          const day = asOf ?? beijingYmd(Date.now())
          if (!/^\d{4}-\d{2}-\d{2}$/u.test(day)) throw new Error(`as-of 应为 YYYY-MM-DD，得到「${day}」`)
          saveBalance(balancePath, { balance: value, asOf: day })
          const collected = await collect()
          const table = loadPricing(pricing.path)
          const balance = estimateBalance({ records: collected.records, pricing: table, doc: loadBalance(balancePath) })
          return {
            kind: 'success',
            text: [
              `已记录期初余额 ${table.currency === 'CNY' ? '¥' : ''}${value.toFixed(2)}（自 ${day} 起算）。`,
              `估算剩余：${table.currency === 'CNY' ? '¥' : ''}${balance.remaining.toFixed(2)}`,
              '',
              `> 余额存于云端，本机无法读取；这是「期初余额 − 此后的参考费用」，未配置单价的模型不计入扣减。`,
              `> 配置文件：${balancePath}`
            ].join('\n')
          }
        }

        const collected = await collect()
        const table = loadPricing(pricing.path)
        const balance = estimateBalance({ records: collected.records, pricing: table, doc: loadBalance(balancePath) })
        const account = await readAccount()
        const symbol = (currency) => (currency === 'CNY' ? '¥' : currency === 'USD' ? '$' : '')
        const lines = []

        if (isAccountReady(account)) {
          const primary = account.primary
          lines.push(`**平台账户余额**：${symbol(primary.currency)}${primary.amount.toFixed(2)}`)
          if (account.wallets.length > 1) {
            lines.push(`- 钱包：${account.wallets.map((wallet) => `${symbol(wallet.currency)}${(wallet.amount ?? 0).toFixed(2)}`).join(' ｜ ')}`)
          }
          if (account.bonusWallets.length > 0) {
            lines.push(`- 赠金：${account.bonusWallets.map((wallet) => `${symbol(wallet.currency)}${(wallet.amount ?? 0).toFixed(2)}`).join(' ｜ ')}`)
          }
        } else if (account.status === 'signed-out') {
          lines.push('**平台账户余额**：未登录（在 设置 → 账户 登录后可显示真实余额）')
        } else if (account.status === 'unavailable') {
          lines.push('**平台账户余额**：当前部署没有账户服务')
        } else if (account.status === 'timeout') {
          lines.push('**平台账户余额**：查询超时，稍后重试')
        } else {
          lines.push(`**平台账户余额**：暂不可用${account.error === null || account.error === undefined ? '' : `（${account.error}）`}`)
        }

        lines.push('')
        if (balance.configured === true) {
          lines.push(`**估算余额**：约 ${table.currency === 'CNY' ? '¥' : ''}${balance.remaining.toFixed(2)}`)
          lines.push(`- 期初余额：${table.currency === 'CNY' ? '¥' : ''}${balance.balance.toFixed(2)}`)
          lines.push(`- 起算日：${balance.asOf ?? '全部历史'}`)
          lines.push(`- 此后参考费用：${table.currency === 'CNY' ? '¥' : ''}${balance.spentSince.toFixed(2)}${balance.unpricedCalls > 0 ? `（另有 ${balance.unpricedCalls} 次调用未配置单价，未计入）` : ''}`)
        } else {
          lines.push('**估算余额**：未配置。`/token-balance --set 100` 记下期初余额后，可按参考费用推算剩余。')
        }
        lines.push('', `配置文件：${balancePath}`)
        if (isAccountReady(account)) {
          lines.push('', '> 平台余额为服务端真值（充值 + 赠金），由 DSH 账户服务读取；估算余额为本地「期初 − 参考费用」，两者口径不同。')
        }
        return { kind: 'success', text: lines.join('\n') }
      } catch (error) {
        return { kind: 'error', text: `余额操作失败：${error instanceof Error ? error.message : String(error)}` }
      }
    }
  }), 'llm-token-usage: /token-balance')

  // —— /token-usage-dashboard ——
  ctx.effect(() => ctx.commands.register({
    name: 'token-usage-dashboard',
    description: '导出自包含 HTML 仪表盘文件（近 7 / 30 / 90 天与全部历史四档）',
    input: { hint: '可选：--path <输出文件>' },
    async handler(invocation) {
      try {
        const options = parseExportOptions(invocation.rawInput)
        const exported = await exportDashboard({ path: options.path })
        const summary = exported.payload.ranges[0].summary
        return {
          kind: 'success',
          text: [
            `已生成自包含 HTML 仪表盘：\`${exported.path}\``,
            '',
            `- 近 7 天：${formatInt(summary.calls)} 次调用 / ${formatInt(summary.total)} tokens / ${formatCost(summary.cost, exported.payload.currency)}`,
            `- 全部历史：${formatInt(exported.payload.totalRecords)} 次调用 / ${formatInt(exported.payload.totalSessions)} 个会话`,
            `- 价表：v${exported.payload.pricingVersion ?? '未知'} ｜ 覆盖 ${coverageNote(exported.collected)}`,
            balanceLine(exported.balance) === null ? '' : `- ${balanceLine(exported.balance)}`,
            '',
            '> 双击即可在浏览器打开；换页或刷新即重新读取当时的数据。'
          ].filter((line) => line !== '').join('\n')
        }
      } catch (error) {
        return { kind: 'error', text: `导出仪表盘失败：${error instanceof Error ? error.message : String(error)}` }
      }
    }
  }), 'llm-token-usage: /token-usage-dashboard')

  // —— /token-pricing ——
  ctx.effect(() => ctx.commands.register({
    name: 'token-pricing',
    description: '查看参考价表的位置、版本与已配置模型（费用换算依赖它）；`update` 从公开仓库同步',
    input: { hint: '可选：update' },
    async handler(invocation) {
      try {
        const raw = String(invocation.rawInput ?? '').trim()
        if (raw === 'update' || raw === '--update') {
          const result = await updatePricing({ path: pricing.path })
          if (result.status === 'error') {
            return {
              kind: 'error',
              text: [
                `价表更新失败：${result.reason}`,
                ...result.failures.map((failure) => `- ${failure.url}：${failure.reason}`),
                '',
                `> 可手动编辑 ${pricing.path}；离线部署无需联网。`
              ].join('\n')
            }
          }
          writeSyncState(syncStatePath, {
            lastCheckAt: Date.now(),
            lastSuccessAt: Date.now(),
            lastVersion: result.version ?? null,
            pluginVersion: PLUGIN_VERSION,
            lastError: null
          })
          if (result.status === 'unchanged') {
            return {
              kind: 'success',
              text: `价表已是最新（v${result.version ?? '未知'}，来源 ${result.sourceLabel}）。`
            }
          }
          return {
            kind: 'success',
            text: [
              `价表已更新到 v${result.version ?? '未知'}（来源 ${result.sourceLabel}）。`,
              `- 新增模型：${result.added.length} 个${result.added.length > 0 ? `（${result.added.slice(0, 8).join('、')}${result.added.length > 8 ? '…' : ''}）` : ''}`,
              `- 更新模型：${result.updated.length} 个${result.updated.length > 0 ? `（${result.updated.slice(0, 8).join('、')}${result.updated.length > 8 ? '…' : ''}）` : ''}`,
              `- 当前共 ${result.total} 个模型；本地独有条目已保留`,
              '',
              `> 文件：${pricing.path}（更新前已自动备份）`
            ].join('\n')
          }
        }

        const table = loadPricing(pricing.path)
        const models = Object.keys(table.models)
        const syncState = readSyncState(syncStatePath)
        const stamp = (ms) => (Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 16).replace('T', ' ') : '从未')
        const mode = !autoUpdatePricing
          ? '已关闭（插件行 autoUpdatePricing: false）'
          : offline
            ? '已关闭（DSH_TOKEN_USAGE_NO_NET=1）'
            : `开启：每 ${Math.round(syncIntervalMs / 3600000)}h 一次，插件版本变化时立即检查`
        const lines = [
          `**参考价表**：\`${pricing.path}\``,
          `- 版本：${table.version ?? '未标注'} ｜ 币种：${table.currency} ｜ 已配置模型：${models.length} 个`,
          pricing.seeded ? '- 状态：本次首次运行，已从包内种子创建' : '- 状态：使用用户数据目录中的副本',
          pricing.migrated === true ? '- 状态：检测到旧版价表结构，已备份并重建（旧文件名为 pricing.json.pre-v2-*.bak）' : '',
          pricing.writable ? '' : '- ⚠️ 该位置不可写，修改价表请把插件行的 pricingPath 指向可写位置',
          `- 自动更新：${mode}`,
          `- 上次检查：${stamp(syncState.lastCheckAt)} ｜ 上次成功：${stamp(syncState.lastSuccessAt)} ｜ 远端版本：${syncState.lastVersion ?? '未知'}${syncState.lastError === null ? '' : ` ｜ 上次失败：${syncState.lastError}`}`,
          '',
          models.length > 0
            ? `已配置：${models.slice(0, 24).join('、')}${models.length > 24 ? ` …共 ${models.length} 个` : ''}`
            : '尚未配置任何模型单价，费用列将显示 “—”。',
          '',
          '> `/token-pricing update` 从本插件公开仓库（Gitee 优先、GitHub 兜底）同步最新官网参考价。',
          '> 也可直接编辑该 JSON：`models` 下每个键支持 `模型id`、`provider/模型id` 或 `provider/*`；',
          '> 值可用 flat（input/output/cached）或峰谷（peak/offpeak）结构，单位为元 / 百万 tokens。'
        ]
        return { kind: 'success', text: lines.filter((line) => line !== '').join('\n') }
      } catch (error) {
        return { kind: 'error', text: `读取价表失败：${error instanceof Error ? error.message : String(error)}` }
      }
    }
  }), 'llm-token-usage: /token-pricing')

  // —— 模型工具 ——
  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'llm_token_usage',
    description: '统计当前 harness 自身的 LLM token 用量与参考费用（数据来自本机会话记录，每条模型调用自带 usage 与 provider/model）。'
      + '支持按天 / 模型 / 工作区 / 会话聚合，可按时间范围过滤；format="html" 时导出自包含 HTML 仪表盘文件并返回路径。'
      + '当用户问「用了多少 token」「花了多少钱」「哪个模型或项目最费」「缓存命中率」「看仪表盘」时使用。',
    parameters: {
      days: { type: 'string', description: "统计近 N 天，或 'all' 表示全部历史（默认 7）" },
      by: { type: 'string', enum: BY_CHOICES, description: '聚合维度，默认 day' },
      top: { type: 'number', description: '模型/工作区/会话维度的最大行数，默认 50' },
      format: { type: 'string', enum: ['markdown', 'html'], description: 'markdown（默认）返回报表；html 导出仪表盘文件并返回路径' }
    },
    output: {
      schema: { type: 'string' },
      render(_args, value) {
        return [{ type: 'text', text: String(value) }]
      }
    },
    async execute(args) {
      if (args.format === 'html') {
        const exported = await exportDashboard({})
        const summary = exported.payload.ranges[0].summary
        return [
          `已生成自包含 HTML 仪表盘：${exported.path}`,
          '',
          `- 近 7 天：${formatInt(summary.calls)} 次调用 / ${formatInt(summary.total)} tokens / ${formatCost(summary.cost, exported.payload.currency)}`,
          `- 全部历史：${formatInt(exported.payload.totalRecords)} 次调用 / ${formatInt(exported.payload.totalSessions)} 个会话`,
          balanceLine(exported.balance) === null ? '' : `- ${balanceLine(exported.balance)}`
        ].filter((line) => line !== '').join('\n')
      }
      const parts = []
      if (args.days !== undefined) parts.push(String(args.days))
      if (args.by !== undefined) parts.push(`--by ${args.by}`)
      if (args.top !== undefined) parts.push(`--top ${args.top}`)
      const report = await runReport(parts.join(' '))
      const extra = balanceLine(report.balance)
      const accountLine = report.account?.status === 'ready' && report.account.primary !== null
        ? `> 账户余额：${report.account.primary.currency === 'CNY' ? '¥' : '$'}${Number(report.account.primary.amount).toFixed(2)}${report.account.totalBonus > 0 ? `（另有赠金 ${report.account.totalBonus.toFixed(2)}）` : ''}`
        : null
      const tail = [extra === null ? null : `> ${extra}`, accountLine].filter((line) => line !== null)
      return tail.length === 0 ? report.markdown : [report.markdown, '', ...tail].join('\n')
    },
    presentCall(args) {
      if (args.format === 'html') {
        return { card: 'generic', title: 'LLM Token 用量仪表盘', kind: 'read', rawInput: 'html' }
      }
      const dimension = DIM_LABEL[args.by] ?? '日期'
      return {
        card: 'generic',
        title: `LLM Token 用量：近 ${args.days ?? 7} 天 · 按${dimension}`,
        kind: 'read',
        rawInput: `${args.days ?? 7} ${args.by ?? 'day'}`
      }
    }
  })), 'llm-token-usage: llm_token_usage tool')

  // —— 设置页仪表盘 / 会话花费胶囊 / 独立仪表盘的数据与页面路由 ——
  ctx.inject(['webServer'], (webCtx) => webCtx.effect(() => {
    /**
     * 面板数据。支持三种服务端联动：
     *   · `model`   —— 只看某个 `provider/model`（排行条点击）
     *   · `project` —— 只看某个工作区目录
     *   · `since` / `until` —— 自定义区间，额外返回一档 `custom`
     * 余额与覆盖信息始终按全量计算，避免筛选后误读。
     */
    const payloadFor = async (params = {}) => {
      const collected = await collect()
      const table = loadPricing(pricing.path)
      const filter = {
        model: typeof params.model === 'string' && params.model !== '' ? params.model : null,
        project: typeof params.project === 'string' && params.project !== '' ? params.project : null
      }
      let records = collected.records
      if (filter.model !== null) {
        records = records.filter((record) => `${record.provider ?? ''}/${record.model ?? ''}` === filter.model)
      }
      if (filter.project !== null) {
        records = records.filter((record) => (record.cwd ?? '') === filter.project)
      }
      const { payload } = generateDashboard({ records, pricing: table, templatePath })
      if (params.since !== undefined || params.until !== undefined) {
        const range = resolveRange({ since: params.since, until: params.until })
        const subset = records.filter((record) => (range.sinceMs === null || record.time >= range.sinceMs)
          && (range.untilMs === null || record.time <= range.untilMs))
        payload.ranges.push(buildRangePayload(subset, table, 'custom', range.label))
      }
      const balance = estimateBalance({ records: collected.records, pricing: table, doc: loadBalance(balancePath) })
      const account = await readAccount()
      return {
        ...payload,
        balance,
        balanceText: balanceLine(balance),
        account,
        filter,
        coverage: {
          sessions: collected.sessions,
          read: collected.read,
          failed: collected.failed.length,
          truncated: collected.truncated
        }
      }
    }

    /** 单个会话：只重读该会话的日志，余额部分复用全局缓存。 */
    const sessionPayload = async (sessionId) => {
      const collected = await collect()
      const snapshot = await ctx.sessionQuery.readSession(sessionId)
      let title = null
      try {
        title = (await ctx.sessionQuery.readTitle(sessionId))?.title ?? null
      } catch {
        /* 标题读取失败不影响用量统计 */
      }
      const records = recordsFromEvents(snapshot.session, snapshot.events, title)
      const account = await readAccount()
      return {
        ...buildSessionPayload({
          sessionId,
          sessionRecords: records,
          allRecords: collected.records,
          pricing: loadPricing(pricing.path),
          balance: loadBalance(balancePath)
        }),
        account
      }
    }

    const disposeData = webCtx.webServer.register({
      kind: 'exact',
      path: DATA_ROUTE,
      handler: async (req, res) => {
        if (req.method !== 'GET') {
          sendJson(res, 405, { error: 'Method not allowed.' })
          return
        }
        if (!isTrustedRequest(req)) {
          sendJson(res, 403, { error: 'Request rejected.' })
          return
        }
        const url = new URL(req.url ?? '/', 'http://127.0.0.1')
        const params = {
          model: url.searchParams.get('model') ?? undefined,
          project: url.searchParams.get('project') ?? undefined,
          since: url.searchParams.get('since') ?? undefined,
          until: url.searchParams.get('until') ?? undefined
        }
        if ((params.model !== undefined && params.model.length > 300)
          || (params.project !== undefined && params.project.length > 500)) {
          sendJson(res, 400, { error: 'Filter too long.' })
          return
        }
        if ((params.since !== undefined && !/^\d{4}-\d{2}-\d{2}$/u.test(params.since))
          || (params.until !== undefined && !/^\d{4}-\d{2}-\d{2}$/u.test(params.until))) {
          sendJson(res, 400, { error: 'since/until must be YYYY-MM-DD.' })
          return
        }
        try {
          sendJson(res, 200, await payloadFor(params))
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          sendJson(res, 400, { error: message })
        }
      }
    })

    const disposeSession = webCtx.webServer.register({
      kind: 'exact',
      path: SESSION_ROUTE,
      handler: async (req, res) => {
        if (req.method !== 'GET') {
          sendJson(res, 405, { error: 'Method not allowed.' })
          return
        }
        if (!isTrustedRequest(req)) {
          sendJson(res, 403, { error: 'Request rejected.' })
          return
        }
        const url = new URL(req.url ?? '/', 'http://127.0.0.1')
        const sessionId = url.searchParams.get('sessionId') ?? ''
        if (!SESSION_ID_RE.test(sessionId)) {
          sendJson(res, 400, { error: 'Invalid sessionId.' })
          return
        }
        try {
          sendJson(res, 200, await sessionPayload(sessionId))
        } catch (error) {
          sendJson(res, 500, { error: error instanceof Error ? error.message : String(error) })
        }
      }
    })

    const disposeOpen = webCtx.webServer.register({
      kind: 'exact',
      path: OPEN_ROUTE,
      handler: async (req, res) => {
        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'Method not allowed.' })
          return
        }
        if (!isTrustedRequest(req)) {
          sendJson(res, 403, { error: 'Request rejected.' })
          return
        }
        const origin = req.headers.origin
        if (typeof origin === 'string' && origin !== '' && origin !== `http://${req.headers.host}` && origin !== `https://${req.headers.host}`) {
          sendJson(res, 403, { error: 'Cross-origin request rejected.' })
          return
        }
        try {
          const collected = await collect()
          const table = loadPricing(pricing.path)
          const { payload } = generateDashboard({ records: collected.records, pricing: table, templatePath })
          const balance = estimateBalance({ records: collected.records, pricing: table, doc: loadBalance(balancePath) })
          const target = join(pricing.root, 'dashboard.html')
          mkdirSync(dirname(target), { recursive: true })
          writeFileSync(target, renderDashboardHtml({ ...payload, balance }, templatePath), 'utf8')
          const opened = await openWithSystemBrowser(target)
          sendJson(res, 200, { ok: true, path: target, opened: opened.ok, reason: opened.reason ?? null })
        } catch (error) {
          sendJson(res, 500, { error: error instanceof Error ? error.message : String(error) })
        }
      }
    })

    const disposeHtml = webCtx.webServer.register({
      kind: 'exact',
      path: HTML_ROUTE,
      handler: async (req, res) => {
        if (req.method !== 'GET') {
          sendText(res, 405, 'Method not allowed.', 'text/plain; charset=utf-8')
          return
        }
        if (!isTrustedRequest(req)) {
          sendText(res, 403, 'Request rejected.', 'text/plain; charset=utf-8')
          return
        }
        try {
          const collected = await collect()
          const table = loadPricing(pricing.path)
          const { payload } = generateDashboard({ records: collected.records, pricing: table, templatePath })
          const balance = estimateBalance({ records: collected.records, pricing: table, doc: loadBalance(balancePath) })
          const html = renderDashboardHtml({ ...payload, balance }, templatePath)
          sendText(res, 200, html, 'text/html; charset=utf-8')
        } catch (error) {
          sendText(res, 500, `仪表盘生成失败：${error instanceof Error ? error.message : String(error)}`, 'text/plain; charset=utf-8')
        }
      }
    })

    return () => {
      disposeHtml()
      disposeOpen()
      disposeSession()
      disposeData()
    }
  }, 'llm-token-usage: http routes'))

  /**
   * 自动更新价表：插件每次更新（版本变化）或距上次检查超过间隔时，后台同步一次。
   * fire-and-forget —— 不阻塞激活，失败只记状态，不影响任何统计功能。
   */
  const runAutoPricingSync = async () => {
    if (!autoUpdatePricing || offline) return
    try {
      const outcome = await syncPricing({
        path: pricing.path,
        statePath: syncStatePath,
        pluginVersion: PLUGIN_VERSION,
        intervalMs: syncIntervalMs
      })
      if (outcome.status === 'updated') {
        const detail = outcome.result
        ctx.logger?.info?.(`llm-token-usage: 价表已自动更新到 v${detail.version ?? '未知'}（${outcome.reason}；新增 ${detail.added?.length ?? 0}、更新 ${detail.updated?.length ?? 0}）`)
      } else if (outcome.status === 'error') {
        ctx.logger?.warn?.(`llm-token-usage: 价表自动更新失败（${outcome.result?.reason ?? 'unknown'}），将在 1 小时后重试`)
      }
    } catch (error) {
      ctx.logger?.warn?.(`llm-token-usage: 价表自动更新异常（${error instanceof Error ? error.message : String(error)}）`)
    }
  }
  void runAutoPricingSync()

  ctx.logger?.info?.(`llm-token-usage ready (pricing=${pricing.path}${pricing.seeded ? ' [seeded]' : ''}, balance=${balancePath}, autoSync=${autoUpdatePricing && !offline})`)
  if (!pricing.writable) {
    ctx.logger?.warn?.('llm-token-usage: 用户数据目录不可写，价表以只读种子运行')
  }
}

export { apply, formatCost, formatInt, inject, name }
