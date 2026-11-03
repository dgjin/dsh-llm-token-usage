/**
 * 价表自动同步 —— 插件每次更新（版本变化）或距上次检查超过间隔时，
 * 自动从公开仓库拉一次最新参考价。
 *
 * 设计约束：
 *   · 不阻塞激活：调用方 fire-and-forget，失败只记状态不抛；
 *   · 有节流：默认 24h 一次；插件版本变化时绕过时间节流立即检查；
 *   · 可关闭：`DSH_TOKEN_USAGE_NO_NET=1` 或插件行 `autoUpdatePricing: false`；
 *   · 失败退避：失败后 1 小时内不再重试，避免离线环境反复打网；
 *   · 状态落盘：`<数据目录>/pricing-sync.json`，便于 `/token-pricing` 展示。
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { updatePricing } from './pricing-update.js'

export const SYNC_STATE_FILE = 'pricing-sync.json'
export const DEFAULT_INTERVAL_MS = 24 * 60 * 60 * 1000
export const FAIL_RETRY_MS = 60 * 60 * 1000

export function resolveSyncStatePath(pricingRoot) {
  return join(pricingRoot, SYNC_STATE_FILE)
}

/** 读取同步状态；文件缺失或损坏时返回空状态。 */
export function readSyncState(path) {
  if (!existsSync(path)) return { lastCheckAt: null, lastSuccessAt: null, lastVersion: null, pluginVersion: null, lastError: null }
  try {
    const raw = JSON.parse(readFileSync(path, 'utf8'))
    return {
      lastCheckAt: Number.isFinite(raw?.lastCheckAt) ? raw.lastCheckAt : null,
      lastSuccessAt: Number.isFinite(raw?.lastSuccessAt) ? raw.lastSuccessAt : null,
      lastVersion: typeof raw?.lastVersion === 'string' ? raw.lastVersion : null,
      pluginVersion: typeof raw?.pluginVersion === 'string' ? raw.pluginVersion : null,
      lastError: typeof raw?.lastError === 'string' ? raw.lastError : null
    }
  } catch {
    return { lastCheckAt: null, lastSuccessAt: null, lastVersion: null, pluginVersion: null, lastError: null }
  }
}

export function writeSyncState(path, state) {
  try {
    mkdirSync(dirname(path), { recursive: true })
    const temporary = `${path}.tmp-${process.pid}-${Date.now()}`
    writeFileSync(temporary, `${JSON.stringify(state, null, 2)}\n`, { encoding: 'utf8', mode: 0o644 })
    renameSync(temporary, path)
    return true
  } catch {
    return false
  }
}

/**
 * 判断这次要不要同步。
 * @returns {{ sync: boolean, reason: string }}
 */
export function shouldSync(state, options = {}) {
  if (options.offline === true) return { sync: false, reason: 'offline' }
  const now = Number.isFinite(options.now) ? options.now : Date.now()
  const intervalMs = Number.isFinite(options.intervalMs) ? options.intervalMs : DEFAULT_INTERVAL_MS
  const pluginVersion = options.pluginVersion ?? null
  const lastCheck = state.lastCheckAt

  if (pluginVersion !== null && state.pluginVersion !== null && state.pluginVersion !== pluginVersion) {
    return { sync: true, reason: 'plugin-updated' }
  }
  if (lastCheck === null) return { sync: true, reason: 'first-run' }
  const elapsed = now - lastCheck
  if (elapsed < 0) return { sync: true, reason: 'clock-moved-back' }
  if (state.lastError !== null) {
    return elapsed >= Math.min(intervalMs, FAIL_RETRY_MS)
      ? { sync: true, reason: 'retry' }
      : { sync: false, reason: 'backoff' }
  }
  return elapsed >= intervalMs ? { sync: true, reason: 'interval' } : { sync: false, reason: 'fresh' }
}

/**
 * 自动同步一次价表。永不抛出；返回结构化结果供日志与命令展示。
 * @param options.path        本地价表路径
 * @param options.statePath   同步状态文件路径
 * @param options.pluginVersion 当前插件版本
 * @param options.offline     明确声明离线（环境变量已由调用方折算）
 */
export async function syncPricing(options = {}) {
  const statePath = options.statePath
  const pluginVersion = options.pluginVersion ?? null
  const now = Number.isFinite(options.now) ? options.now : Date.now()
  const intervalMs = Number.isFinite(options.intervalMs) ? options.intervalMs : DEFAULT_INTERVAL_MS
  const state = readSyncState(statePath)
  const decision = shouldSync(state, { now, intervalMs, pluginVersion, offline: options.offline === true })
  if (!decision.sync) return { status: 'skipped', reason: decision.reason, state }

  let result
  try {
    result = await updatePricing({
      path: options.path,
      sources: options.sources,
      fetchImpl: options.fetchImpl,
      timeoutMs: options.timeoutMs,
      signal: options.signal
    })
  } catch (error) {
    result = { status: 'error', reason: error instanceof Error ? error.message : String(error) }
  }

  const ok = result.status === 'updated' || result.status === 'unchanged'
  const next = {
    lastCheckAt: now,
    lastSuccessAt: ok ? now : state.lastSuccessAt,
    lastVersion: ok ? (result.version ?? state.lastVersion) : state.lastVersion,
    pluginVersion,
    lastError: ok ? null : (result.reason ?? 'unknown')
  }
  writeSyncState(statePath, next)
  return { status: result.status, result, state: next, reason: decision.reason }
}
