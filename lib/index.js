import { t, currentLocale, normalizeLocale, resolveLocale, contextLocale, withLocale } from './i18n.js'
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
import {
  CONFIG_ROUTE,
  ConfigInputError,
  effectiveConfig,
  nextConfig,
  resetConfig,
  validateConfigPatch
} from './config-ui.js'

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
    throw new Error(t('index.unrecognized_argument_0_use_7_30_90', token, BY_CHOICES.join('|')))
  }
  if (options.by !== undefined && !BY_CHOICES.includes(options.by)) {
    throw new Error(t('index.by_supports_only_0_got_1', BY_CHOICES.join(' / '), options.by))
  }
  return options
}

function applyFlag(options, flag, value) {
  if (flag === 'days' || flag === 'since' || flag === 'until' || flag === 'by' || flag === 'top' || flag === 'format') {
    options[flag] = value
    return
  }
  throw new Error(t('index.unknown_argument_0', flag))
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

/** Read a small JSON request body for a loopback-only settings write. */
function readJsonBody(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let settled = false
    const fail = (error) => {
      if (settled) return
      settled = true
      reject(error)
    }
    req.on('data', (chunk) => {
      if (settled) return
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += bytes.length
      if (size > limit) {
        fail(new Error('Request body too large.'))
        return
      }
      chunks.push(bytes)
    })
    req.on('end', () => {
      if (settled) return
      settled = true
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'))
      } catch {
        const error = new Error('Request body must be valid JSON.')
        error.code = 'invalid-json'
        reject(error)
      }
    })
    req.on('error', fail)
  })
}

function apply(ctx, config = {}) {
  const configuredLocale = normalizeLocale(config.locale)
  const hostLocale = () => resolveLocale(configuredLocale, contextLocale(ctx))
  const requestLocale = req => {
    try {
      return resolveLocale(configuredLocale, new URL(req.url ?? '/', 'http://127.0.0.1').searchParams.get('locale') ?? contextLocale(ctx))
    } catch {
      return hostLocale()
    }
  }
  const localized = (fn, locale = hostLocale) => function (...args) {
    return withLocale(locale(...args), () => fn.apply(this, args))
  }
  const registerCommand = spec => ctx.commands.register({ ...spec, handler: localized(spec.handler) })
  const registerTool = spec => ctx.tools.register(defineTool({
    ...spec, execute: localized(spec.execute), presentCall: localized(spec.presentCall)
  }))
  return withLocale(hostLocale(), () => activate(ctx, config, { requestLocale, localized, registerCommand, registerTool, configuredLocale }))
}

function activate(ctx, config, { requestLocale, localized, registerCommand, registerTool, configuredLocale }) {
  /** The active Loader row, used only by the visual configuration editor. */
  const configEntry = ctx.fiber?.entry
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
    const parts = [t('index.covered_0_1_sessions', collected.read, collected.sessions)]
    if (collected.truncated) parts.push(t('index.only_the_most_recent_sessions_were_read'))
    if (collected.failed.length > 0) parts.push(t('index.skipped_0_sessions_that_failed_to_load', collected.failed.length))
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
        if (next === undefined) throw new Error(t('index.path_requires_a_file_path'))
        options.path = next
        index += 1
        continue
      }
      throw new Error(t('index.unrecognized_argument_0_only_path_is_supported', token))
    }
    return options
  }

  // —— /token-usage ——
  ctx.effect(localized(() => registerCommand({
    name: 'token-usage',
    description: t('index.report_this_harness_s_llm_token_usage'),
    input: { hint: t('index.optional_7_30_90_all_or_by', BY_CHOICES.join('|')) },
    async handler(invocation) {
      try {
        const report = await runReport(invocation.rawInput)
        if (report.rows.length === 0) {
          return { kind: 'success', text: t('index.no_model_calls_in_this_range_0', coverageNote(report.collected)) }
        }
        const extra = balanceLine(report.balance)
        const lines = [report.markdown, '']
        if (report.account?.status === 'ready' && report.account.primary !== null) {
          lines.push(t('index.account_balance_0_1_2', report.account.primary.currency === 'CNY' ? '¥' : '$', Number(report.account.primary.amount).toFixed(2), report.account.totalBonus > 0 ? t('index.plus_bonus_0', report.account.totalBonus.toFixed(2)) : ''), '')
        }
        if (extra !== null) lines.push(`> ${extra}`, '')
        lines.push(t('index.data_coverage_0', coverageNote(report.collected)))
        return { kind: 'success', text: lines.join('\n') }
      } catch (error) {
        return { kind: 'error', text: t('index.usage_report_failed_0', error instanceof Error ? error.message : String(error)) }
      }
    }
  })), 'llm-token-usage: /token-usage')

  // —— /token-balance ——
  ctx.effect(localized(() => registerCommand({
    name: 'token-balance',
    description: t('index.show_balance_prefer_the_live_account_balance'),
    input: { hint: t('index.optional_set_100_records_opening_balance_from') },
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
          throw new Error(t('index.unrecognized_argument_0_use_set_as_of', token))
        }

        if (action === 'clear') {
          saveBalance(balancePath, { balance: null, asOf: null })
          return { kind: 'success', text: t('index.cleared_balance_settings_0', balancePath) }
        }
        if (action === 'set') {
          const value = Number(amount)
          if (!Number.isFinite(value) || value < 0) throw new Error(t('index.balance_must_be_a_nonnegative_number_got', amount ?? ''))
          const day = asOf ?? beijingYmd(Date.now())
          if (!/^\d{4}-\d{2}-\d{2}$/u.test(day)) throw new Error(t('index.as_of_must_be_yyyy_mm_dd', day))
          saveBalance(balancePath, { balance: value, asOf: day })
          const collected = await collect()
          const table = loadPricing(pricing.path)
          const balance = estimateBalance({ records: collected.records, pricing: table, doc: loadBalance(balancePath) })
          return {
            kind: 'success',
            text: [
              t('index.recorded_opening_balance_0_1_starting_2', table.currency === 'CNY' ? '¥' : '', value.toFixed(2), day),
              t('index.estimated_remaining_0_1', table.currency === 'CNY' ? '¥' : '', balance.remaining.toFixed(2)),
              '',
              t('index.balance_is_stored_in_the_cloud_and'),
              t('index.configuration_file_0', balancePath)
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
          lines.push(t('index.account_balance_0_1', symbol(primary.currency), primary.amount.toFixed(2)))
          if (account.wallets.length > 1) {
            lines.push(t('index.wallet_0', account.wallets.map((wallet) => `${symbol(wallet.currency)}${(wallet.amount ?? 0).toFixed(2)}`).join(' ｜ ')))
          }
          if (account.bonusWallets.length > 0) {
            lines.push(t('index.bonus_0', account.bonusWallets.map((wallet) => `${symbol(wallet.currency)}${(wallet.amount ?? 0).toFixed(2)}`).join(' ｜ ')))
          }
        } else if (account.status === 'signed-out') {
          lines.push(t('index.account_balance_not_signed_in_sign_in'))
        } else if (account.status === 'unavailable') {
          lines.push(t('index.account_balance_account_service_unavailable_in_this'))
        } else if (account.status === 'timeout') {
          lines.push(t('index.account_balance_request_timed_out_try_again'))
        } else {
          lines.push(t('index.account_balance_temporarily_unavailable_0', account.error === null || account.error === undefined ? '' : `（${account.error}）`))
        }

        lines.push('')
        if (balance.configured === true) {
          lines.push(t('index.estimated_balance_approx_0_1', table.currency === 'CNY' ? '¥' : '', balance.remaining.toFixed(2)))
          lines.push(t('index.opening_balance_0_1', table.currency === 'CNY' ? '¥' : '', balance.balance.toFixed(2)))
          lines.push(t('index.start_date_0', balance.asOf ?? t('analytics.all_history')))
          lines.push(t('index.reference_cost_since_start_0_1_2', table.currency === 'CNY' ? '¥' : '', balance.spentSince.toFixed(2), balance.unpricedCalls > 0 ? t('index.0_additional_unpriced_calls_excluded', balance.unpricedCalls) : ''))
        } else {
          lines.push(t('index.estimated_balance_not_configured_use_token_balance'))
        }
        lines.push('', t('index.configuration_file_0_170', balancePath))
        if (isAccountReady(account)) {
          lines.push('', t('index.the_platform_balance_is_the_live_server'))
        }
        return { kind: 'success', text: lines.join('\n') }
      } catch (error) {
        return { kind: 'error', text: t('index.balance_operation_failed_0', error instanceof Error ? error.message : String(error)) }
      }
    }
  })), 'llm-token-usage: /token-balance')

  // —— /token-usage-dashboard ——
  ctx.effect(localized(() => registerCommand({
    name: 'token-usage-dashboard',
    description: t('index.export_a_self_contained_html_dashboard_last'),
    input: { hint: t('index.optional_path') },
    async handler(invocation) {
      try {
        const options = parseExportOptions(invocation.rawInput)
        const exported = await exportDashboard({ path: options.path })
        const summary = exported.payload.ranges[0].summary
        return {
          kind: 'success',
          text: [
            t('index.self_contained_html_dashboard_generated_0', exported.path),
            '',
            t('index.last_7_days_0_calls_1_tokens', formatInt(summary.calls), formatInt(summary.total), formatCost(summary.cost, exported.payload.currency)),
            t('index.all_history_0_calls_1_sessions', formatInt(exported.payload.totalRecords), formatInt(exported.payload.totalSessions)),
            t('index.pricing_v_0_coverage_1', exported.payload.pricingVersion ?? t('client.unknown'), coverageNote(exported.collected)),
            balanceLine(exported.balance) === null ? '' : `- ${balanceLine(exported.balance)}`,
            '',
            t('index.double_click_to_open_in_a_browser')
          ].filter((line) => line !== '').join('\n')
        }
      } catch (error) {
        return { kind: 'error', text: t('index.dashboard_export_failed_0', error instanceof Error ? error.message : String(error)) }
      }
    }
  })), 'llm-token-usage: /token-usage-dashboard')

  // —— /token-pricing ——
  ctx.effect(localized(() => registerCommand({
    name: 'token-pricing',
    description: t('index.show_reference_price_table_location_version_and'),
    input: { hint: t('index.optional_update') },
    async handler(invocation) {
      try {
        const raw = String(invocation.rawInput ?? '').trim()
        if (raw === 'update' || raw === '--update') {
          const result = await updatePricing({ path: pricing.path })
          if (result.status === 'error') {
            return {
              kind: 'error',
              text: [
                t('index.price_table_update_failed_0', result.reason),
                ...result.failures.map((failure) => `- ${failure.url}：${failure.reason}`),
                '',
                t('index.you_can_edit_0_manually_offline_deployments', pricing.path)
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
              text: t('index.price_table_is_up_to_date_v', result.version ?? t('client.unknown'), result.sourceLabel)
            }
          }
          return {
            kind: 'success',
            text: [
              t('index.price_table_updated_to_v_0_source', result.version ?? t('client.unknown'), result.sourceLabel),
              t('index.added_models_0_1', result.added.length, result.added.length > 0 ? `（${result.added.slice(0, 8).join('、')}${result.added.length > 8 ? '…' : ''}）` : ''),
              t('index.updated_models_0_1', result.updated.length, result.updated.length > 0 ? `（${result.updated.slice(0, 8).join('、')}${result.updated.length > 8 ? '…' : ''}）` : ''),
              t('index.0_models_total_local_only_entries_retained', result.total),
              '',
              t('index.file_0_backed_up_before_update', pricing.path)
            ].join('\n')
          }
        }

        const table = loadPricing(pricing.path)
        const models = Object.keys(table.models)
        const syncState = readSyncState(syncStatePath)
        const stamp = (ms) => (Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 16).replace('T', ' ') : t('index.never'))
        const mode = !autoUpdatePricing
          ? t('index.disabled_plugin_config_autoupdatepricing_false')
          : offline
            ? t('index.disabled_dsh_token_usage_no_net_1')
            : t('index.enabled_every_0_h_immediately_on_plugin', Math.round(syncIntervalMs / 3600000))
        const lines = [
          t('index.reference_price_table_0', pricing.path),
          t('index.version_0_currency_1_configured_models_2', table.version ?? t('index.unspecified'), table.currency, models.length),
          pricing.seeded ? t('index.status_initialized_from_bundled_seed_on_first') : t('index.status_using_the_copy_in_the_user'),
          pricing.migrated === true ? t('index.status_old_price_table_structure_detected_backed') : '',
          pricing.writable ? '' : t('index.location_is_not_writable_set_pricingpath_to'),
          t('index.automatic_updates_0', mode),
          t('index.last_checked_0_last_successful_1_remote', stamp(syncState.lastCheckAt), stamp(syncState.lastSuccessAt), syncState.lastVersion ?? t('client.unknown'), syncState.lastError === null ? '' : t('index.last_failure_0', syncState.lastError)),
          '',
          models.length > 0
            ? t('index.configured_0_1', models.slice(0, 24).join('、'), models.length > 24 ? t('index.0_total', models.length) : '')
            : t('index.no_model_prices_configured_costs_show'),
          '',
          t('index.token_pricing_update_syncs_reference_prices_from'),
          t('index.you_can_also_edit_the_json_keys'),
          t('index.values_support_flat_input_output_cached_or')
        ]
        return { kind: 'success', text: lines.filter((line) => line !== '').join('\n') }
      } catch (error) {
        return { kind: 'error', text: t('index.failed_to_read_price_table_0', error instanceof Error ? error.message : String(error)) }
      }
    }
  })), 'llm-token-usage: /token-pricing')

  // —— 模型工具 ——
  ctx.effect(localized(() => registerTool({
    name: 'llm_token_usage',
    description: t('index.reports_this_harness_s_own_llm_token')
      + t('index.supports_aggregation_by_day_model_workspace_or')
      + t('index.use_when_asked_about_token_usage_cost'),
    parameters: {
      days: { type: 'string', description: t('index.last_n_days_or_all_for_all') },
      by: { type: 'string', enum: BY_CHOICES, description: t('index.grouping_dimension_default_day') },
      top: { type: 'number', description: t('index.maximum_rows_for_model_workspace_session_default') },
      format: { type: 'string', enum: ['markdown', 'html'], description: t('index.markdown_default_returns_a_report_html_exports') }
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
          t('index.self_contained_html_dashboard_generated_0_219', exported.path),
          '',
          t('index.last_7_days_0_calls_1_tokens', formatInt(summary.calls), formatInt(summary.total), formatCost(summary.cost, exported.payload.currency)),
          t('index.all_history_0_calls_1_sessions', formatInt(exported.payload.totalRecords), formatInt(exported.payload.totalSessions)),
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
        ? t('index.account_balance_0_1_2', report.account.primary.currency === 'CNY' ? '¥' : '$', Number(report.account.primary.amount).toFixed(2), report.account.totalBonus > 0 ? t('index.plus_bonus_0', report.account.totalBonus.toFixed(2)) : '')
        : null
      const tail = [extra === null ? null : `> ${extra}`, accountLine].filter((line) => line !== null)
      return tail.length === 0 ? report.markdown : [report.markdown, '', ...tail].join('\n')
    },
    presentCall(args) {
      if (args.format === 'html') {
        return { card: 'generic', title: t('index.llm_token_usage_dashboard'), kind: 'read', rawInput: 'html' }
      }
      const dimension = DIM_LABEL[args.by] ?? t('analytics.date')
      return {
        card: 'generic',
        title: t('index.llm_token_usage_last_0_days_by', args.days ?? 7, dimension),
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
        locale: currentLocale(),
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
        account,
        locale: currentLocale()
      }
    }

    const disposeLocale = webCtx.webServer.register({
      kind: 'exact',
      path: '/dsh-llm-token-usage/locale',
      handler: localized(async (req, res) => {
        if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed.' })
        if (!isTrustedRequest(req)) return sendJson(res, 403, { error: 'Request rejected.' })
        sendJson(res, 200, { locale: currentLocale(), configuredLocale })
      }, requestLocale)
    })

    const disposeData = webCtx.webServer.register({
      kind: 'exact',
      path: DATA_ROUTE,
      handler: localized(async (req, res) => {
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
      }, requestLocale)
    })

    const disposeSession = webCtx.webServer.register({
      kind: 'exact',
      path: SESSION_ROUTE,
      handler: localized(async (req, res) => {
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
      }, requestLocale)
    })

    const disposeOpen = webCtx.webServer.register({
      kind: 'exact',
      path: OPEN_ROUTE,
      handler: localized(async (req, res) => {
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
      }, requestLocale)
    })

    const disposeHtml = webCtx.webServer.register({
      kind: 'exact',
      path: HTML_ROUTE,
      handler: localized(async (req, res) => {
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
          sendText(res, 500, t('index.dashboard_generation_failed_0', error instanceof Error ? error.message : String(error)), 'text/plain; charset=utf-8')
        }
      }, requestLocale)
    })

    /** The visual settings form reads the effective values and persists edits through DSH's config editor. */
    const disposeConfig = webCtx.webServer.register({
      kind: 'exact',
      path: CONFIG_ROUTE,
      handler: localized(async (req, res) => {
        if (!isTrustedRequest(req)) {
          sendJson(res, 403, { ok: false, code: 'forbidden' })
          return
        }
        if (req.method === 'GET') {
          const editor = ctx.get('configEditor')
          const writable = Boolean(configEntry && editor && editor.entries?.().includes(configEntry))
          sendJson(res, 200, {
            ok: true,
            writable,
            values: effectiveConfig(configEntry?.options?.config ?? config),
            defaults: effectiveConfig({}),
            offline: offline === true
          })
          return
        }
        if (req.method !== 'POST') {
          sendJson(res, 405, { ok: false, code: 'method-not-allowed' })
          return
        }
        const origin = req.headers.origin
        if (typeof origin === 'string' && origin !== '' && origin !== `http://${req.headers.host}` && origin !== `https://${req.headers.host}`) {
          sendJson(res, 403, { ok: false, code: 'cross-origin' })
          return
        }
        const contentType = String(req.headers['content-type'] ?? '')
        if (!contentType.toLowerCase().startsWith('application/json')) {
          sendJson(res, 415, { ok: false, code: 'invalid-content-type' })
          return
        }
        const editor = ctx.get('configEditor')
        if (!configEntry || !editor || editor.entries?.().includes(configEntry) !== true) {
          sendJson(res, 503, { ok: false, code: 'not-writable' })
          return
        }
        let body
        try {
          body = await readJsonBody(req)
        } catch (error) {
          sendJson(res, error.message === 'Request body too large.' ? 413 : 400, {
            ok: false,
            code: error.message === 'Request body too large.' ? 'too-large' : 'invalid-json'
          })
          return
        }
        const reset = body !== null && typeof body === 'object' && body.reset === true
        let patch = null
        if (!reset) {
          try {
            patch = validateConfigPatch(body)
          } catch (error) {
            if (error instanceof ConfigInputError) {
              sendJson(res, 400, { ok: false, code: 'invalid-field', field: error.field, detail: error.code })
            } else {
              sendJson(res, 400, { ok: false, code: 'invalid-json' })
            }
            return
          }
        }
        let next = null
        try {
          await editor.edit(configEntry, (current) => {
            next = reset ? resetConfig(current) : nextConfig(current, patch)
            return next
          })
        } catch (error) {
          sendJson(res, 400, { ok: false, code: 'save-failed', error: error instanceof Error ? error.message : String(error) })
          return
        }
        sendJson(res, 200, { ok: true, reset, values: effectiveConfig(next ?? config) })
      }, requestLocale)
    })

    return () => {
      disposeLocale()
      disposeHtml()
      disposeOpen()
      disposeSession()
      disposeData()
      disposeConfig()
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
        ctx.logger?.info?.(t('index.llm_token_usage_price_table_auto_updated', detail.version ?? t('client.unknown'), outcome.reason, detail.added?.length ?? 0, detail.updated?.length ?? 0))
      } else if (outcome.status === 'error') {
        ctx.logger?.warn?.(t('index.llm_token_usage_automatic_price_update_failed', outcome.result?.reason ?? 'unknown'))
      }
    } catch (error) {
      ctx.logger?.warn?.(t('index.llm_token_usage_automatic_price_update_error', error instanceof Error ? error.message : String(error)))
    }
  }
  void runAutoPricingSync()

  ctx.logger?.info?.(`llm-token-usage ready (pricing=${pricing.path}${pricing.seeded ? ' [seeded]' : ''}, balance=${balancePath}, autoSync=${autoUpdatePricing && !offline})`)
  if (!pricing.writable) {
    ctx.logger?.warn?.(t('index.llm_token_usage_user_data_directory_not'))
  }
}

export { apply, formatCost, formatInt, inject, name }
