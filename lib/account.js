/**
 * 平台账户余额（真实值）—— 通过 DSH 的 `deepseekAccount.getBalance()` 读取。
 *
 * 与 balance.json 的「估算余额」互补：
 *   · 账户余额：平台真值（充值钱包 + 赠金钱包），登录后可用；
 *   · 估算余额：`期初 − as_of 起的参考费用`，未登录或离线时仍有参考价值。
 *
 * 平台查询是网络请求，因此这里带 60s 缓存并合并并发调用；
 * 任何失败都降级为结构化状态，绝不抛出。
 */
export const DEFAULT_ACCOUNT_TTL_MS = 60_000

function clientMetadata(version) {
  return {
    version: typeof version === 'string' && version !== '' ? version : '0.0.0',
    locale: 'zh-CN',
    timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60
  }
}

function toWallet(wallet) {
  if (wallet === null || typeof wallet !== 'object') return null
  const currency = wallet.currency === 'USD' ? 'USD' : 'CNY'
  const raw = wallet.balance
  const amount = Number(raw)
  return {
    currency,
    raw: typeof raw === 'string' ? raw : String(raw ?? ''),
    amount: Number.isFinite(amount) ? amount : null
  }
}

/** 把 `getBalance()` 的结果归一化成客户端友好结构。 */
export function normalizeBalance(result) {
  if (result === null || result === undefined) return { status: 'signed-out' }
  if (result.status !== 'ready') {
    return { status: 'failed', error: typeof result.error === 'string' ? result.error : null }
  }
  const wallets = (Array.isArray(result.value) ? result.value : []).map(toWallet).filter(Boolean)
  const bonusWallets = (Array.isArray(result.bonusWallets) ? result.bonusWallets : []).map(toWallet).filter(Boolean)
  const primary = wallets.find((wallet) => wallet.currency === 'CNY')
    ?? wallets[0]
    ?? bonusWallets.find((wallet) => wallet.currency === 'CNY')
    ?? bonusWallets[0]
    ?? null
  return {
    status: 'ready',
    primary,
    wallets,
    bonusWallets,
    totalBonus: bonusWallets.reduce((sum, wallet) => sum + (wallet.amount ?? 0), 0)
  }
}

/**
 * 创建带缓存的余额读取器。
 * @param getService 惰性获取 `deepseekAccount`（可能尚未就绪）
 * @param options.version 插件版本（平台把它当客户端标识）
 */
export function createAccountReader(getService, options = {}) {
  const ttlMs = Number.isFinite(options.ttlMs) ? options.ttlMs : DEFAULT_ACCOUNT_TTL_MS
  const timeoutMs = Number.isFinite(options.timeoutMs) ? options.timeoutMs : 4000
  const TIMEOUT = Symbol('timeout')
  let cache = { at: 0, value: null }
  let inflight = null

  return async function readAccount(force = false) {
    const now = Date.now()
    if (!force && cache.value !== null && now - cache.at < ttlMs) return cache.value
    if (inflight !== null) return inflight

    const service = getService()
    if (service === null || service === undefined || typeof service.getBalance !== 'function') {
      return { status: 'unavailable' }
    }

    inflight = (async () => {
      try {
        let timer = null
        const timeout = new Promise((resolve) => {
          timer = setTimeout(() => resolve(TIMEOUT), timeoutMs)
        })
        let result
        try {
          result = await Promise.race([service.getBalance(clientMetadata(options.version)), timeout])
        } finally {
          if (timer !== null) clearTimeout(timer)
        }
        if (result === TIMEOUT) return { status: 'timeout' }
        const value = normalizeBalance(result)
        cache = { at: Date.now(), value }
        return value
      } catch (error) {
        return { status: 'failed', error: error instanceof Error ? error.message : String(error) }
      } finally {
        inflight = null
      }
    })()
    return inflight
  }
}

/** 余额是否可用于展示。 */
export function isAccountReady(account) {
  return account !== null
    && account !== undefined
    && account.status === 'ready'
    && account.primary !== null
    && account.primary !== undefined
    && Number.isFinite(account.primary.amount)
}
