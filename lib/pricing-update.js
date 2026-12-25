import { t } from './i18n.js'
/**
 * 价表在线更新 —— 对应原 Qoder 插件 0.3.0 起的 `/update-pricing`。
 *
 * 只从**本插件的公开仓库**拉取 pricing.json（HTTPS、大小与结构校验、原子写入、
 * 写入前自动备份）。上游价表按模型 id 索引，因此 DSH 里任何 provider/model 只要
 * 命中同名 id 就能直接计价；本地独有的键会被保留（上游同名键覆盖）。
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

export const UPDATE_SOURCES = [
  'https://gitee.com/dgjin/qoder-token-usage/raw/main/skills/token-usage/pricing.json',
  'https://raw.githubusercontent.com/dgjin/qoder-token-usage/main/skills/token-usage/pricing.json'
]

/**
 * 上游价表里与 DSH 无关的条目：Qoder 官方档位（qmodel/cmodel/gmodel/… 本来也没有单价）
 * 与 Qoder 的自定义模型统一键。同步时跳过，避免把别的产品的模型键灌进本机价表。
 */
const UPSTREAM_SKIP = /^(custom_model$|qmodel|kmodel|cmodel|gmodel|quest-auto$|lite$|auto$)/iu

const MAX_BYTES = 512 * 1024
const DEFAULT_TIMEOUT_MS = 8000
const SOURCE_LABEL = {
  'gitee.com': 'Gitee',
  'raw.githubusercontent.com': 'GitHub'
}

const DATE_VERSION = /^\d{4}\.\d{2}\.\d{2}$/u

/** 比较两个 `YYYY.MM.DD` 版本号；任一方格式不符则返回 null（不比较）。 */
export function compareVersions(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return null
  if (!DATE_VERSION.test(left.trim()) || !DATE_VERSION.test(right.trim())) return null
  const a = left.trim()
  const b = right.trim()
  if (a === b) return 0
  return a > b ? 1 : -1
}

const isPrice = (value) => typeof value === 'number' && Number.isFinite(value)

function isRates(value) {
  return value !== null
    && typeof value === 'object'
    && !Array.isArray(value)
    && isPrice(value.input)
    && isPrice(value.output)
}

/** 校验单个模型条目；合法返回规范化副本，否则 null。 */
export function validateEntry(entry) {
  if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) return null
  const copy = { ...entry }
  if (isRates(copy.peak) || isRates(copy.offpeak)) {
    if (!isRates(copy.peak) || !isRates(copy.offpeak)) return null
    return copy
  }
  return isRates(copy) ? copy : null
}

/** 校验整个价表文档；返回 { models, currency, version } 或抛错。 */
export function validateDocument(data) {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) throw new Error(t('pricing-update.price_table_root_must_be_an_object'))
  const raw = data.models
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(t('pricing-update.price_table_lacks_a_models_object'))
  const models = {}
  let rejected = 0
  for (const [key, value] of Object.entries(raw)) {
    if (key.startsWith('_')) continue
    const valid = validateEntry(value)
    if (valid === null) {
      rejected += 1
      continue
    }
    models[key] = valid
  }
  if (Object.keys(models).length === 0) throw new Error(t('pricing-update.price_table_has_no_usable_entries'))
  const currency = typeof data.currency === 'string' && data.currency !== '' ? data.currency : 'CNY'
  if (currency !== 'CNY' && currency !== 'USD') throw new Error(t('pricing-update.unsupported_currency_0', currency))
  const version = typeof data._version === 'string' ? data._version : null
  return { models, currency, version, rejected }
}

async function fetchText(url, { fetchImpl, timeoutMs, signal }) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new Error(t('pricing-update.request_timed_out'))), timeoutMs)
  const abort = () => controller.abort(signal?.reason)
  signal?.addEventListener('abort', abort, { once: true })
  try {
    const response = await fetchImpl(url, {
      signal: controller.signal,
      headers: { accept: 'application/json', 'user-agent': 'dsh-llm-token-usage' }
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const text = await response.text()
    if (Buffer.byteLength(text, 'utf8') > MAX_BYTES) throw new Error(t('pricing-update.response_exceeds_size_limit'))
    return text
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}

/**
 * 拉取并合并上游价表。
 * @param options.path       本地价表路径
 * @param options.sources    候选 URL（默认 Gitee 优先、GitHub 兜底）
 * @param options.fetchImpl  可注入的 fetch（测试用）
 * @param options.now        可注入的时间戳（测试用）
 */
export async function updatePricing(options = {}) {
  const path = options.path
  if (typeof path !== 'string' || path === '') throw new Error(t('pricing-update.missing_local_price_table_path'))
  const sources = options.sources ?? UPDATE_SOURCES
  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  const timeoutMs = Number.isFinite(options.timeoutMs) ? options.timeoutMs : DEFAULT_TIMEOUT_MS
  const failures = []
  let remote = null
  let source = null

  for (const url of sources) {
    if (!String(url).startsWith('https://')) {
      failures.push({ url: String(url), reason: t('pricing-update.only_https_update_sources_allowed') })
      continue
    }
    try {
      const text = await fetchText(url, { fetchImpl, timeoutMs, signal: options.signal })
      remote = validateDocument(JSON.parse(text))
      source = url
      break
    } catch (error) {
      failures.push({ url, reason: error instanceof Error ? error.message : String(error) })
    }
  }
  if (remote === null) {
    return { status: 'error', reason: t('pricing-update.all_update_sources_failed'), failures }
  }

  let local = { models: {}, currency: remote.currency, version: null }
  let localRaw = {}
  if (existsSync(path)) {
    try {
      localRaw = JSON.parse(readFileSync(path, 'utf8'))
      const validated = validateDocument(localRaw)
      local = { models: validated.models, currency: validated.currency, version: validated.version }
    } catch {
      /* 本地文件损坏时用上游整体覆盖，但仍先备份 */
    }
  }

  // 上游不比本地新时不做回退：插件发布的新价表不应被较旧的远端覆盖
  const versionOrder = compareVersions(local.version, remote.version)
  if (versionOrder !== null && versionOrder > 0) {
    return {
      status: 'unchanged',
      source,
      sourceLabel: SOURCE_LABEL[new URL(source).hostname] ?? source,
      version: local.version,
      remoteVersion: remote.version,
      reason: 'upstream-older',
      added: [],
      updated: [],
      failures
    }
  }

  const merged = { ...local.models }
  const added = []
  const updated = []
  let skipped = 0
  for (const [key, value] of Object.entries(remote.models)) {
    if (UPSTREAM_SKIP.test(key)) {
      skipped += 1
      continue
    }
    if (!(key in merged)) added.push(key)
    else if (JSON.stringify(merged[key]) !== JSON.stringify(value)) updated.push(key)
    merged[key] = value
  }
  if (added.length === 0 && updated.length === 0 && local.version === remote.version) {
    return {
      status: 'unchanged',
      source,
      sourceLabel: SOURCE_LABEL[new URL(source).hostname] ?? source,
      version: remote.version,
      failures
    }
  }

  const next = {
    ...localRaw,
    _schema: localRaw._schema ?? 2,
    currency: remote.currency,
    unit: 'per_1m_tokens',
    _version: remote.version,
    _updatedAt: new Date(options.now ?? Date.now()).toISOString(),
    _updatedFrom: source,
    models: merged
  }
  mkdirSync(dirname(path), { recursive: true })
  if (existsSync(path)) {
    const backup = `${path}.bak-${new Date(options.now ?? Date.now()).toISOString().replace(/[:.]/gu, '-')}.json`
    try {
      copyFileSync(path, backup)
    } catch {
      /* 备份失败不阻止更新：文件本身仍会原子替换 */
    }
    next._backup = backup
  }
  const temporary = `${path}.tmp-${process.pid}-${Date.now()}`
  writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`, { encoding: 'utf8', mode: 0o644 })
  renameSync(temporary, path)

  return {
    status: added.length === 0 && updated.length === 0 ? 'unchanged' : 'updated',
    source,
    sourceLabel: SOURCE_LABEL[new URL(source).hostname] ?? source,
    version: remote.version,
    added,
    updated,
    total: Object.keys(merged).length,
    rejected: remote.rejected,
    skipped,
    failures
  }
}
