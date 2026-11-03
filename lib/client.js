/**
 * dsh-llm-token-usage —— Client 半（设置页仪表盘面板）。
 *
 * 形态与生态内其它 DSH 插件一致：一个 __ModuleLoader__ 工厂封装，通过
 * require() 取运行时提供的 react，把自己的页面注册进 `settings.section`。
 * 数据来自 Host 半的只读 HTTP 路由；本文件不直接接触任何存储。
 */
window.__ModuleLoader__.load({
  id: 'dsh-llm-token-usage',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    const reactModule = require('react')
    const React = reactModule !== null && reactModule !== undefined && reactModule.default !== undefined && reactModule.default.createElement !== undefined
      ? reactModule.default
      : reactModule
    const h = React.createElement

    const inject = ['slots']
    const DATA_URL = '/dsh-llm-token-usage/data'
    const MAIN_PANEL_ID = 'llm-token-usage'
    const HTML_URL = '/dsh-llm-token-usage/dashboard'
    const OPEN_URL = '/dsh-llm-token-usage/open'
    const SESSION_URL = '/dsh-llm-token-usage/session'
    const SESSION_REFRESH_MS = 20000
    const RANGE_LABELS = { 7: '近 7 天', 30: '近 30 天', 90: '近 90 天', all: '全部历史' }
    const DIMENSIONS = [['day', '按天'], ['model', '按模型'], ['project', '按工作区'], ['session', '按会话']]
    const DIM_LABEL = { day: '日期', model: '模型', project: '工作区', session: '会话' }

    const C = {
      text: 'var(--dsw-alias-label-primary, inherit)',
      muted: 'var(--dsw-alias-label-secondary, rgba(128,128,128,0.9))',
      border: 'var(--dsw-alias-border-l1, rgba(128,128,128,0.25))',
      surface: 'var(--dsw-alias-bg-layer-1, transparent)',
      surface2: 'var(--dsw-alias-bg-layer-2, transparent)',
      accent: 'var(--dsw-alias-brand-primary, #4d6bfe)',
      success: 'var(--dsw-alias-state-success-primary, #2ea043)',
      warn: 'var(--dsw-alias-state-warn-primary, #d98b00)',
      error: 'var(--dsw-alias-state-error-primary, #d94a4a)'
    }

    /** 图表系列色：全部来自主题令牌，语义与颜色对应（输入=品牌、缓存=成功、输出=提醒）。 */
    const SERIES = {
      input: C.accent,
      cached: C.success,
      output: C.warn
    }

    const CHART_HEIGHT = 132
    const CHART_GAP = 6
    const CHART_CARD = { background: 'var(--dsw-alias-bg-layer-2, transparent)', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 10, padding: 12 }
    const CHART_HEAD = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8, fontSize: 12, color: 'var(--dsw-alias-label-secondary)' }

    const legendItem = (key, color, label, opacity = 1) => h('span', {
      key,
      style: { display: 'inline-flex', alignItems: 'center', gap: 5 }
    }, [
      h('span', {
        key: 'swatch',
        style: { display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: color, opacity }
      }),
      h('span', { key: 'label' }, label)
    ])

    /**
     * 组件级样式表（前缀 dtu-，只用 --dsw-alias-* 主题令牌）。
     * 颜色交给 CSS 而不是内联，才能做出 :hover / :focus-visible 状态；
     * 选中态不使用品牌色实底，避免深色主题「近白底 + 白字」隐形。
     */
    const UI_CSS = [
      '.dtu-chip{box-sizing:border-box;display:inline-flex;align-items:center;gap:6px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);padding:3px 11px;font:inherit;font-size:12px;line-height:18px;cursor:pointer;transition:background-color .12s ease,border-color .12s ease,color .12s ease}',
      '.dtu-chip:hover{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary)}',
      '.dtu-chip:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.dtu-chip[data-active="true"]{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-weight:600}',
      '.dtu-chip[data-active="true"]:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.dtu-btn{box-sizing:border-box;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);padding:3px 10px;font:inherit;font-size:12px;line-height:18px;cursor:pointer;transition:background-color .12s ease,border-color .12s ease}',
      '.dtu-btn:hover{border-color:var(--dsw-alias-brand-primary)}',
      '.dtu-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.dtu-btn:disabled{opacity:.55;cursor:progress}',
      '.dtu-sort{display:inline-block;width:100%;box-sizing:border-box;background:transparent;border:0;padding:6px 10px;font:inherit;font-size:12px;color:inherit;text-align:right;cursor:pointer;border-radius:6px}',
      '.dtu-sort:hover{color:var(--dsw-alias-label-primary)}',
      '.dtu-sort:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}',
      '.dtu-input{box-sizing:border-box;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);padding:3px 8px;font:inherit;font-size:12px;line-height:18px}',
      '.dtu-input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.dtu-link{font-size:12px;color:var(--dsw-alias-brand-primary);text-decoration:underline;text-underline-offset:2px;border-radius:4px}',
      '.dtu-link:hover{color:var(--dsw-alias-label-primary)}',
      '.dtu-link:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}'
    ].join('\n')

    /** 客户端 layout 服务：apply 时捕获，必要时惰性再取一次（服务可能晚于本插件就绪）。 */
    let clientCtx = null
    let layoutService = null

    function resolveLayout() {
      if (layoutService !== null) return layoutService
      try {
        layoutService = typeof clientCtx?.get === 'function' ? (clientCtx.get('layout') ?? null) : null
      } catch {
        layoutService = null
      }
      return layoutService
    }

    function openInApp() {
      const layout = resolveLayout()
      if (layout === null || typeof layout.selectPanel !== 'function') return false
      try {
        layout.selectPanel(MAIN_PANEL_ID)
        return true
      } catch (error) {
        console.error('[dsh-llm-token-usage] 切换主面板失败', error)
        return false
      }
    }

    function PluginStyles() {
      return h('style', { 'data-dsh-plugin': 'llm-token-usage' }, UI_CSS)
    }

    const intFmt = new Intl.NumberFormat('en-US')
    const fmtInt = (value) => intFmt.format(Number(value) || 0)
    const fmtCost = (value, currency) => (value === null || value === undefined)
      ? '—'
      : `${currency === 'CNY' ? '¥' : ''}${Number(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    const CURRENCY_SYMBOL = { CNY: '¥', USD: '$' }
    const fmtMoney = (value, currency) => `${CURRENCY_SYMBOL[currency] ?? ''}${Number(value).toFixed(2)}`

    /** 平台账户余额（真实值）：未登录/超时/无服务时返回 null。 */
    const accountWallet = (account) => {
      if (account === null || account === undefined) return null
      if (account.status !== 'ready' || account.primary === null || account.primary === undefined) return null
      return Number.isFinite(account.primary.amount) ? account.primary : null
    }

    const fmtTokens = (value) => {
      const n = Number(value) || 0
      if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`
      if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`
      if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`
      return String(n)
    }

    /**
     * 会话用量共享轮询器：头部胶囊与状态栏精简行共用一次请求，
     * 只有存在订阅者时才轮询，最后一个订阅者卸载即停止并清理。
     */
    const sessionUsageStores = new Map()

    function readSessionStore(sessionId) {
      let store = sessionUsageStores.get(sessionId)
      if (store === undefined) {
        store = { data: null, error: null, listeners: new Set(), timer: null }
        sessionUsageStores.set(sessionId, store)
      }
      return store
    }

    function notifySessionStore(store) {
      for (const listener of [...store.listeners]) {
        try {
          listener()
        } catch (error) {
          console.error('[dsh-llm-token-usage] 会话用量订阅回调失败', error)
        }
      }
    }

    function refreshSessionUsage(sessionId) {
      const store = readSessionStore(sessionId)
      fetch(`${SESSION_URL}?sessionId=${encodeURIComponent(sessionId)}`, { headers: { accept: 'application/json' } })
        .then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          return response.json()
        })
        .then((data) => {
          store.data = data
          store.error = null
          notifySessionStore(store)
        })
        .catch((error) => {
          store.error = error.message
          notifySessionStore(store)
        })
    }

    function subscribeSessionUsage(sessionId, listener) {
      const store = readSessionStore(sessionId)
      store.listeners.add(listener)
      if (store.listeners.size === 1) {
        refreshSessionUsage(sessionId)
        store.timer = setInterval(() => refreshSessionUsage(sessionId), SESSION_REFRESH_MS)
      }
      return () => {
        store.listeners.delete(listener)
        if (store.listeners.size === 0) {
          if (store.timer !== null) clearInterval(store.timer)
          sessionUsageStores.delete(sessionId)
        }
      }
    }

    /** 订阅当前会话的用量快照；sessionId 缺失时返回空快照且不发起请求。 */
    function useSessionUsage(sessionId) {
      const [, forceRender] = React.useState(0)
      React.useEffect(() => {
        if (sessionId === undefined || sessionId === null || sessionId === '') return undefined
        return subscribeSessionUsage(sessionId, () => forceRender((value) => value + 1))
      }, [sessionId])
      if (sessionId === undefined || sessionId === null || sessionId === '') {
        return { data: null, error: null }
      }
      const store = sessionUsageStores.get(sessionId)
      return { data: store === undefined ? null : store.data, error: store === undefined ? null : store.error }
    }

    /** 悬停明细：胶囊与状态栏精简行共用。 */
    function sessionUsageTooltip(data, balanceText) {
      const lines = [
        `本会话：${fmtCost(data.cost, data.currency)} ｜ ${fmtInt(data.total)} tokens（调用 ${fmtInt(data.calls)} 次，${fmtInt(data.turns)} 轮）`,
        `未缓存输入 ${fmtInt(data.inputTokens)} ｜ 缓存命中 ${fmtInt(data.cacheReadTokens)} ｜ 输出 ${fmtInt(data.outputTokens)}`,
        `缓存命中率 ${(data.cacheRate * 100).toFixed(1)}%`
      ]
      if (data.missing !== undefined && data.missing.length > 0) lines.push(`未配置单价：${data.missing.join('、')}`)
      const wallet = accountWallet(data.account)
      if (wallet !== null) {
        const bonus = Number.isFinite(data.account.totalBonus) && data.account.totalBonus > 0
          ? `（赠金 ${fmtMoney(data.account.totalBonus, wallet.currency)}）`
          : ''
        lines.push(`账户余额：${fmtMoney(wallet.amount, wallet.currency)}${bonus}`)
      }
      if (balanceText !== null) lines.push(balanceText)
      return lines.join('\n')
    }

    function balanceTooltip(balance, currency) {
      if (balance === undefined || balance === null) return null
      if (balance.configured !== true || balance.remaining === null) return null
      return `余额约 ${fmtCost(balance.remaining, currency)}（期初 ${fmtCost(balance.balance, currency)} − ${balance.asOf === null ? '全部历史' : `${balance.asOf} 起`}参考费用 ${fmtCost(balance.spentSince, currency)}，估算）`
    }

    /**
     * 会话花费胶囊（会话头部右侧）：本会话参考费用 + 累计 tokens，
     * 悬停（title）显示输入/输出拆分与估算余额。对应原插件 hooks 的
     * 「本会话花费 ｜ 钱包余额」浮出显示，只是落在 DSH 原生的头部操作区。
     */
    function SessionCostPill(props) {
      const { data, error } = useSessionUsage(props.sessionId)
      if (error !== null && data === null) return null
      if (data === null || data.found !== true) return null
      const costText = fmtCost(data.cost, data.currency)
      const balanceText = balanceTooltip(data.balance, data.currency)
      const wallet = accountWallet(data.account)
      const estimateConfigured = data.balance !== undefined && data.balance !== null && data.balance.configured === true && data.balance.remaining !== null
      const balanceLabel = wallet !== null
        ? `余 ${fmtMoney(wallet.amount, wallet.currency)}`
        : estimateConfigured ? `余 ${fmtCost(data.balance.remaining, data.currency)}` : null
      return h('span', {
        title: sessionUsageTooltip(data, balanceText),
        style: {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '2px 8px',
          borderRadius: 999,
          border: `1px solid ${C.border}`,
          color: C.muted,
          fontSize: 11,
          lineHeight: '18px',
          fontVariantNumeric: 'tabular-nums',
          whiteSpace: 'nowrap'
        }
      }, [
        h('span', { key: 'cost', style: { color: C.text } }, costText),
        h('span', { key: 'sep', style: { opacity: 0.4 } }, '·'),
        h('span', { key: 'tokens' }, fmtTokens(data.total)),
        balanceLabel === null ? null : h('span', { key: 'balance', style: { opacity: 0.85 } }, balanceLabel)
      ])
    }

    /**
     * 状态栏精简显示（composer 下方环境状态行）：
     * `本会话 ¥0.82 · 15.7M tokens · 余 ¥97.25`，单行、右对齐、不换行。
     * 与原插件 hooks 的浮出式状态行同义，但落在 DSH 自己的状态带里。
     */
    function SessionUsageStatus(props) {
      const { data } = useSessionUsage(props.sessionId)
      if (data === null || data.found !== true) return null
      const balance = data.balance
      const wallet = accountWallet(data.account)
      const configured = balance !== undefined && balance !== null && balance.configured === true && balance.remaining !== null
      const segments = [
        h('span', { key: 'label', style: { opacity: 0.75 } }, '本会话'),
        h('span', { key: 'cost', style: { color: C.text, fontWeight: 600 } }, fmtCost(data.cost, data.currency)),
        h('span', { key: 'tokens', style: { opacity: 0.85 } }, `${fmtTokens(data.total)} tokens`)
      ]
      if (wallet !== null) {
        segments.push(h('span', { key: 'balance', style: { opacity: 0.85 } }, `余 ${fmtMoney(wallet.amount, wallet.currency)}`))
      } else if (configured) {
        segments.push(h('span', { key: 'balance', style: { opacity: 0.85 } }, `余 ${fmtCost(balance.remaining, data.currency)}`))
      }
      const children = []
      segments.forEach((segment, index) => {
        if (index > 0) children.push(h('span', { key: `sep-${index}`, style: { opacity: 0.3 } }, '·'))
        children.push(segment)
      })
      return h('div', {
        title: sessionUsageTooltip(data, balanceTooltip(balance, data.currency)),
        'aria-label': `本会话 ${fmtCost(data.cost, data.currency)}，${fmtInt(data.total)} tokens`,
        style: {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: 6,
          padding: '1px 4px 0',
          fontSize: 11,
          lineHeight: '16px',
          color: C.muted,
          fontVariantNumeric: 'tabular-nums',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis'
        }
      }, children)
    }

    /**
     * 独立 HTML 仪表盘入口。
     *
     * 不用 `<a target="_blank">`：桌面宿主会拦截新窗口，点击常常「没反应」。
     * 这里显式 window.open（返回 null 即被判为拦截），失败时用组件内的
     * 隐藏下载链接兜底，给出可见的成败提示，而不是静默失败。
     */
    function DashboardActions(props) {
      const [state, setState] = React.useState({ busy: false, kind: null, text: null })
      const [file, setFile] = React.useState({ url: null, name: null })
      const linkRef = React.useRef(null)
      const pending = React.useRef(false)
      const lastUrl = React.useRef(null)

      React.useEffect(() => () => {
        if (lastUrl.current !== null) URL.revokeObjectURL(lastUrl.current)
      }, [])

      React.useEffect(() => {
        if (file.url === null || pending.current !== true) return
        pending.current = false
        if (linkRef.current !== null) linkRef.current.click()
      }, [file.url])

      const openInNewTab = () => {
        let opened = null
        // 绝对地址：桌面宿主把链接交给系统浏览器时，相对路径会解析失败
        const absolute = `${window.location.origin}${HTML_URL}`
        try {
          // 不能传 'noopener'：那样 window.open 一律返回 null，会被误判成"被拦截"
          opened = window.open(absolute, '_blank')
          if (opened !== null && opened !== undefined) opened.opener = null
        } catch (error) {
          opened = null
        }
        return opened !== null && opened !== undefined
      }

      const makeFile = async () => {
        const response = await fetch(HTML_URL, { headers: { accept: 'text/html' } })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const html = await response.text()
        if (html.indexOf('<html') === -1) throw new Error('返回内容不是 HTML')
        const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/gu, '')
        const name = `llm-token-usage-${stamp}.html`
        return { url: URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' })), name }
      }

      const rememberFile = (next) => {
        if (lastUrl.current !== null) {
          const stale = lastUrl.current
          setTimeout(() => URL.revokeObjectURL(stale), 5000)
        }
        lastUrl.current = next.url
        setFile(next)
        setTimeout(() => URL.revokeObjectURL(next.url), 120000)
      }

      /** 兜底链路：新窗口 → 下载。宿主内 `window.open` 常被拦截，所以放在 Host 唤起之后。 */
      const fallbackOpen = async (note) => {
        if (openInNewTab()) {
          setState({ busy: false, kind: 'ok', text: '已在新标签打开' })
          return
        }
        const next = await makeFile()
        rememberFile(next)
        pending.current = true
        setState({ busy: false, kind: 'warn', text: `${note}已下载 ${next.name}` })
      }

      /** 设置页里的主操作：关掉设置、切到本插件主面板（同一个 React 仪表盘）。 */
      const onOpenInApp = () => {
        setState({ busy: false, kind: null, text: null })
        if (typeof props.close === 'function') {
          try {
            props.close()
          } catch {
            /* 关闭设置失败不影响切面板 */
          }
        }
        if (!openInApp()) {
          setState({ busy: false, kind: 'warn', text: '宿主未提供面板导航，请用左侧栏「Token 用量」图标' })
        }
      }

      const onOpen = async () => {
        setState({ busy: true, kind: null, text: null })
        try {
          // 首选：Host 落盘后调用系统默认浏览器（桌面宿主会拦 window.open）
          const response = await fetch(OPEN_URL, {
            method: 'POST',
            headers: { accept: 'application/json' }
          })
          const data = await response.json().catch(() => ({}))
          if (response.ok && data.ok === true) {
            if (data.opened === true) {
              setState({ busy: false, kind: 'ok', text: '已在系统浏览器打开' })
              return
            }
            await fallbackOpen('宿主未唤起浏览器，')
            return
          }
          await fallbackOpen('')
        } catch (error) {
          setState({ busy: false, kind: 'error', text: `打开失败：${error instanceof Error ? error.message : String(error)}` })
        }
      }

      const onDownload = async () => {
        setState({ busy: true, kind: null, text: null })
        try {
          const next = await makeFile()
          rememberFile(next)
          pending.current = true
          setState({ busy: false, kind: 'ok', text: `已开始下载 ${next.name}` })
        } catch (error) {
          setState({ busy: false, kind: 'error', text: `下载失败：${error instanceof Error ? error.message : String(error)}` })
        }
      }

      const color = state.kind === 'error' ? C.error : state.kind === 'warn' ? C.warn : C.muted
      const inSettings = props.variant === 'settings'
      return h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6 } }, [
        h('button', {
          key: 'open',
          type: 'button',
          className: 'dtu-btn',
          onClick: inSettings ? onOpenInApp : onOpen,
          disabled: state.busy
        }, inSettings ? '在应用内打开' : (state.busy ? '生成中…' : '在浏览器打开')),
        h('button', {
          key: 'download',
          type: 'button',
          className: 'dtu-btn',
          onClick: onDownload,
          disabled: state.busy
        }, '下载 HTML'),
        h('a', {
          key: 'sink',
          ref: linkRef,
          href: file.url === null ? undefined : file.url,
          download: file.name === null ? undefined : file.name,
          style: { display: 'none' },
          'aria-hidden': true,
          tabIndex: -1
        }),
        state.text === null
          ? null
          : h('span', { key: 'status', style: { fontSize: 11, color } }, state.text)
      ])
    }

    function Card(props) {
      return h('div', {
        style: {
          background: C.surface,
          border: `1px solid ${C.border}`,
          borderRadius: 10,
          padding: '12px 14px',
          minWidth: 120,
          flex: '1 1 140px'
        }
      }, [
        h('div', { key: 'label', style: { color: C.muted, fontSize: 12, marginBottom: 6 } }, props.label),
        h('div', { key: 'value', style: { color: C.text, fontSize: 20, fontWeight: 600, letterSpacing: '-0.01em' } }, props.value),
        props.hint === undefined ? null : h('div', { key: 'hint', style: { color: C.muted, fontSize: 11, marginTop: 4 } }, props.hint)
      ])
    }

    /**
     * 胶囊标签按钮。
     *
     * ⚠️ 不要把文字放在品牌色实底上：`--dsw-alias-brand-primary` 在深色主题里是
     * 近白、浅色主题里是近黑，配 `#fff` 文字会出现「字色 = 底色」的隐形按钮。
     * 选中态因此改用「透明/次级底 + 品牌色描边 + 主文字色 + 前置圆点」表达，
     * 文字始终落在页面底色上，深浅主题都可读。
     */
    function Tabs(props) {
      return h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } }, props.items.map(([id, label]) => {
        const active = props.value === id
        return h('button', {
          key: id,
          type: 'button',
          'aria-pressed': active,
          onClick: () => props.onChange(id),
          className: 'dtu-chip',
          'data-active': active ? 'true' : 'false'
        }, [
          active
            ? h('span', {
              key: 'dot',
              'aria-hidden': true,
              style: { display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: C.accent }
            })
            : null,
          h('span', { key: 'label' }, label)
        ])
      }))
    }

    /** 图表公共坐标：柱宽随天数自适应，最少 6px。 */
    function chartGeometry(count) {
      const barWidth = Math.max(6, Math.min(26, Math.floor(560 / Math.max(count, 1)) - 4))
      const step = barWidth + CHART_GAP
      return { barWidth, step, width: Math.max(count * step + 8, 320) }
    }

    /**
     * 稀疏 X 轴日期刻度：最多约 6 个（首日、等距、末日），
     * 统一用 MM-DD，文字色走次要标签色。
     */
    function xAxisLabels(rows, step, height) {
      const every = Math.max(1, Math.ceil(rows.length / 6))
      return rows.map((row, index) => {
        if (index % every !== 0 && index !== rows.length - 1) return null
        const label = typeof row.key === 'string' && row.key.length >= 10 ? row.key.slice(5) : String(row.key)
        return h('text', {
          key: `x-${row.key}`,
          x: 4 + index * step + (step - CHART_GAP) / 2,
          y: height + 16,
          textAnchor: 'middle',
          style: { fill: C.muted, fontSize: 9, fontVariantNumeric: 'tabular-nums' }
        }, label)
      })
    }

    /** 每日用量堆叠柱：缓存命中 / 未缓存输入 / 输出，无第三方图表库。 */
    function DailyChart(props) {
      const rows = props.rows.slice().reverse()
      if (rows.length === 0) return h('div', { style: { color: C.muted, fontSize: 12 } }, '该区间没有数据')
      const max = Math.max(...rows.map((row) => row.total), 1)
      const { barWidth, step, width } = chartGeometry(rows.length)
      const height = CHART_HEIGHT
      const segments = [
        { key: 'cached', value: (row) => row.cacheReadTokens + row.cacheWriteTokens, color: SERIES.cached, opacity: 0.8 },
        { key: 'input', value: (row) => row.inputTokens, color: SERIES.input, opacity: 0.85 },
        { key: 'output', value: (row) => row.outputTokens, color: SERIES.output, opacity: 0.9 }
      ]
      return h('div', { style: { overflowX: 'auto' } }, [
        h('svg', {
          key: 'svg',
          width,
          height: height + 26,
          role: 'img',
          'aria-label': '每日 token 用量堆叠柱状图'
        }, [
          h('text', {
            key: 'max',
            x: 2,
            y: 10,
            style: { fill: C.muted, fontSize: 10, fontVariantNumeric: 'tabular-nums' }
          }, fmtTokens(max)),
          ...rows.map((row, index) => {
            const x = index * step + 4
            let y = height
            const bars = segments.map((segment) => {
              const value = segment.value(row)
              const scaled = Math.max(value / max * height, value > 0 ? 1 : 0)
              y -= scaled
              return h('rect', {
                key: segment.key,
                x,
                y,
                width: barWidth,
                height: scaled,
                rx: 2,
                fill: segment.color,
                opacity: segment.opacity
              })
            })
            bars.push(h('title', {
              key: 'title'
            }, `${row.key}\n合计 ${fmtInt(row.total)}\n缓存命中 ${fmtInt(row.cacheReadTokens + row.cacheWriteTokens)}\n未缓存输入 ${fmtInt(row.inputTokens)}\n输出 ${fmtInt(row.outputTokens)}\n调用 ${fmtInt(row.calls)} 次\n参考费用 ${fmtCost(row.cost, props.currency)}`))
            return h('g', { key: row.key }, bars)
          }),
          h('line', {
            key: 'axis',
            x1: 0,
            y1: height,
            x2: width,
            y2: height,
            stroke: C.border,
            strokeWidth: 1
          }),
          ...xAxisLabels(rows, step, height)
        ])
      ])
    }

    /**
     * 每日参考费用折线 + 面积。
     * 单一序列，用品牌色描边、渐变面积承托；未计价的那天按 0 处理并在悬停里标注。
     */
    function CostChart(props) {
      const rows = props.rows.slice().reverse()
      if (rows.length === 0) return h('div', { style: { color: C.muted, fontSize: 12 } }, '该区间没有数据')
      const priced = rows.filter((row) => row.cost !== null && row.cost !== undefined)
      if (priced.length === 0) {
        return h('div', { style: { color: C.muted, fontSize: 12 } }, '该区间没有配置单价的调用，暂无可折算费用')
      }
      const { step, width } = chartGeometry(rows.length)
      const height = CHART_HEIGHT
      const max = Math.max(...priced.map((row) => row.cost), 0.01)
      const innerHeight = height - 10
      const xOf = (index) => 4 + index * step + (step - CHART_GAP) / 2
      const yOf = (value) => height - (value / max) * innerHeight
      const points = rows.map((row, index) => [xOf(index), yOf(row.cost ?? 0)])
      const line = points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
      const area = `${line} L${points[points.length - 1][0].toFixed(1)} ${height} L${points[0][0].toFixed(1)} ${height} Z`
      const showDots = rows.length <= 31
      return h('div', { style: { overflowX: 'auto' } }, h('svg', {
        key: 'svg',
        width,
        height: height + 26,
        role: 'img',
        'aria-label': '每日参考费用折线图'
      }, [
        h('defs', { key: 'defs' }, h('linearGradient', {
          id: 'dtu-cost-fill',
          x1: 0,
          y1: 0,
          x2: 0,
          y2: 1
        }, [
          h('stop', { key: 's0', offset: '0%', style: { stopColor: SERIES.input, stopOpacity: 0.32 } }),
          h('stop', { key: 's1', offset: '100%', style: { stopColor: SERIES.input, stopOpacity: 0 } })
        ])),
        h('text', {
          key: 'max',
          x: 2,
          y: 10,
          style: { fill: C.muted, fontSize: 10, fontVariantNumeric: 'tabular-nums' }
        }, `${props.currency === 'CNY' ? '¥' : ''}${max.toFixed(2)}`),
        h('line', {
          key: 'grid',
          x1: 0,
          y1: 0.5,
          x2: width,
          y2: 0.5,
          stroke: C.border,
          strokeWidth: 1,
          strokeDasharray: '3 4',
          opacity: 0.6
        }),
        h('path', { key: 'area', d: area, fill: 'url(#dtu-cost-fill)', stroke: 'none' }),
        h('path', {
          key: 'line',
          d: line,
          fill: 'none',
          stroke: SERIES.input,
          strokeWidth: 1.8,
          strokeLinejoin: 'round',
          strokeLinecap: 'round'
        }),
        ...(showDots
          ? rows.map((row, index) => h('circle', {
            key: `p-${row.key}`,
            cx: points[index][0],
            cy: points[index][1],
            r: 2.2,
            fill: SERIES.input,
            stroke: C.surface2,
            strokeWidth: 1
          }, h('title', null, `${row.key}\n参考费用 ${fmtCost(row.cost, props.currency)}\n调用 ${fmtInt(row.calls)} 次`)))
          : []),
        h('line', {
          key: 'axis',
          x1: 0,
          y1: height,
          x2: width,
          y2: height,
          stroke: C.border,
          strokeWidth: 1
        }),
        ...xAxisLabels(rows, step, height)
      ]))
    }

    /**
     * 横向排行条：模型 / 工作区分布。
     * 左侧标签、中间比例条、右侧「合计 · 占比 · 费用」，与导出 HTML 的 bar-row 一致。
     */
    function BarList(props) {
      const all = props.rows ?? []
      const list = all.slice(0, props.limit ?? 8)
      if (list.length === 0) {
        return h('div', { style: { color: C.muted, fontSize: 12 } }, '该区间没有数据')
      }
      const max = Math.max(...list.map((row) => row.total), 1)
      const totalAll = all.reduce((sum, row) => sum + row.total, 0) || 1
      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } }, list.map((row) => {
        const selected = props.selectedKey !== undefined && props.selectedKey === row.key
        return h('div', {
        key: row.key,
        role: props.onSelect === undefined ? undefined : 'button',
        tabIndex: props.onSelect === undefined ? undefined : 0,
        'aria-pressed': props.onSelect === undefined ? undefined : selected,
        onClick: props.onSelect === undefined ? undefined : () => props.onSelect(row),
        onKeyDown: props.onSelect === undefined ? undefined : (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            props.onSelect(row)
          }
        },
        title: props.onSelect === undefined ? row.label : `${row.label}（点击筛选）`,
        style: {
          display: 'grid',
          gridTemplateColumns: 'minmax(64px, 132px) minmax(40px, 1fr) auto',
          alignItems: 'center',
          gap: 10,
          fontSize: 12,
          padding: '2px 4px',
          margin: '-2px -4px',
          borderRadius: 6,
          cursor: props.onSelect === undefined ? 'default' : 'pointer',
          background: selected ? C.surface : 'transparent',
          boxShadow: selected ? `inset 0 0 0 1px ${C.accent}` : 'none'
        }
      }, [
        h('div', {
          key: 'label',
          title: row.label,
          style: { color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
        }, row.label),
        h('div', {
          key: 'track',
          style: { height: 8, borderRadius: 999, background: C.surface, overflow: 'hidden' }
        }, h('div', {
          key: 'fill',
          style: {
            width: `${Math.max((row.total / max) * 100, 0.8)}%`,
            height: '100%',
            borderRadius: 999,
            background: props.color ?? SERIES.input,
            opacity: 0.85
          }
        })),
        h('div', {
          key: 'value',
          style: { color: C.muted, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }
        }, `${fmtTokens(row.total)} · ${((row.total / totalAll) * 100).toFixed(1)}%${row.cost === null || row.cost === undefined ? '' : ` · ${fmtCost(row.cost, props.currency)}`}`)
      ])
      }))
    }

    /** CSV 导出：把当前维度下的明细行落成文件（组件内隐藏链接触发，不写外部 DOM）。 */
    function CsvButton(props) {
      const [file, setFile] = React.useState({ url: null, name: null })
      const linkRef = React.useRef(null)
      const pending = React.useRef(false)

      React.useEffect(() => {
        if (file.url === null || pending.current !== true) return
        pending.current = false
        if (linkRef.current !== null) linkRef.current.click()
        const timer = setTimeout(() => URL.revokeObjectURL(file.url), 60000)
        return () => clearTimeout(timer)
      }, [file.url])

      const onClick = () => {
        const rows = props.rows ?? []
        const totalAll = rows.reduce((sum, row) => sum + row.total, 0) || 1
        const header = [DIM_LABEL[props.by] ?? '分组', '调用', '未缓存输入', '缓存命中', '输出', '合计Tokens', '占比', '命中率', '参考费用']
        const quote = (value) => `"${String(value).replace(/"/gu, '""')}"`
        const lines = [header.join(',')]
        for (const row of rows) {
          const denom = row.inputTokens + row.cacheReadTokens + row.cacheWriteTokens
          const rate = denom > 0 ? (row.cacheReadTokens + row.cacheWriteTokens) / denom : 0
          lines.push([
            quote(row.label),
            row.calls,
            row.inputTokens,
            row.cacheReadTokens,
            row.outputTokens,
            row.total,
            `${((row.total / totalAll) * 100).toFixed(1)}%`,
            `${(rate * 100).toFixed(1)}%`,
            row.cost === null || row.cost === undefined ? '' : row.cost.toFixed(2)
          ].join(','))
        }
        const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' })
        pending.current = true
        setFile({
          url: URL.createObjectURL(blob),
          name: `llm-token-${props.by}-${props.rangeId}.csv`
        })
      }

      return h('span', { style: { display: 'inline-flex', alignItems: 'center' } }, [
        h('button', { key: 'btn', type: 'button', className: 'dtu-btn', onClick }, '导出 CSV'),
        h('a', {
          key: 'sink',
          ref: linkRef,
          href: file.url === null ? undefined : file.url,
          download: file.name === null ? undefined : file.name,
          style: { display: 'none' },
          'aria-hidden': true,
          tabIndex: -1
        })
      ])
    }

    /**
     * 明细表：可排序（点表头切换升/降序）、含占比与每行缓存命中率。
     * 排序只影响当前维度下的展示顺序，不改动聚合结果。
     */
    function Table(props) {
      const all = props.rows ?? []
      const rows = all.slice(0, 60)
      const cell = { padding: '6px 10px', borderBottom: `1px solid ${C.border}`, fontSize: 12, whiteSpace: 'nowrap' }
      const num = { ...cell, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }
      const totalAll = all.reduce((sum, row) => sum + row.total, 0) || 1
      const columns = [
        { key: 'calls', label: '调用' },
        { key: 'inputTokens', label: '未缓存输入' },
        { key: 'cacheReadTokens', label: '缓存命中' },
        { key: 'outputTokens', label: '输出' },
        { key: 'total', label: '合计' },
        { key: 'share', label: '占比' },
        { key: 'cacheRate', label: '命中率' },
        { key: 'cost', label: '参考费用' }
      ]
      const sort = props.sort
      const headerCell = (column) => {
        const active = sort !== null && sort.key === column.key
        return h('th', {
          key: column.key,
          scope: 'col',
          'aria-sort': active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none',
          style: { padding: 0, borderBottom: `1px solid ${C.border}` }
        }, h('button', {
          type: 'button',
          className: 'dtu-sort',
          onClick: () => props.onSort(column.key),
          title: `按${column.label}排序`
        }, `${column.label}${active ? (sort.dir === 'asc' ? ' ↑' : ' ↓') : ''}`))
      }
      return h('div', { style: { overflowX: 'auto' } }, h('table', { style: { borderCollapse: 'collapse', width: '100%', color: C.text } }, [
        h('thead', { key: 'head' }, h('tr', null, [
          h('th', { key: 'k', scope: 'col', style: { ...cell, textAlign: 'left', color: C.muted, fontWeight: 500 } }, DIM_LABEL[props.by] ?? '分组'),
          ...columns.map(headerCell)
        ])),
        h('tbody', { key: 'body' }, rows.map((row) => {
          const rate = props.cacheRateOf(row)
          return h('tr', { key: row.key }, [
            h('td', { key: 'k', style: { ...cell, maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis' }, title: row.label }, row.label),
            h('td', { key: 'c', style: num }, fmtInt(row.calls)),
            h('td', { key: 'i', style: num }, fmtInt(row.inputTokens)),
            h('td', { key: 'cr', style: num }, fmtInt(row.cacheReadTokens)),
            h('td', { key: 'o', style: num }, fmtInt(row.outputTokens)),
            h('td', { key: 't', style: { ...num, fontWeight: 600 } }, fmtInt(row.total)),
            h('td', { key: 'share', style: { ...num, color: C.muted } }, `${((row.total / totalAll) * 100).toFixed(1)}%`),
            h('td', { key: 'rate', style: { ...num, color: C.muted } }, `${(rate * 100).toFixed(1)}%`),
            h('td', { key: 'cost', style: { ...num, color: row.cost === null ? C.muted : C.text } }, fmtCost(row.cost, props.currency))
          ])
        }))
      ]))
    }

    function Dashboard(props) {
      const [state, setState] = React.useState({ status: 'loading', payload: null, error: null })
      const [rangeId, setRangeId] = React.useState('7')
      const [by, setBy] = React.useState('day')
      const [reloadKey, setReloadKey] = React.useState(0)
      const [filter, setFilter] = React.useState(null)   // { kind: 'model'|'project', key, label }
      const [sort, setSort] = React.useState(null)       // { key, dir: 'desc'|'asc' }
      const [custom, setCustom] = React.useState(null)   // { since, until }
      const [draft, setDraft] = React.useState({ open: false, since: '', until: '' })

      // 打开面板期间每 60s 静默刷新一次；页面隐藏时跳过，避免后台白跑
      React.useEffect(() => {
        const timer = setInterval(() => {
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
          setReloadKey((value) => value + 1)
        }, 60000)
        return () => clearInterval(timer)
      }, [])

      React.useEffect(() => {
        let cancelled = false
        setState((current) => ({ ...current, status: 'loading' }))
        const params = new URLSearchParams()
        if (custom !== null) {
          params.set('since', custom.since)
          params.set('until', custom.until)
        }
        if (filter !== null) params.set(filter.kind, filter.key)
        const url = params.toString() === '' ? DATA_URL : `${DATA_URL}?${params.toString()}`
        fetch(url, { headers: { accept: 'application/json' } })
          .then(async (response) => {
            if (!response.ok) throw new Error(`HTTP ${response.status}`)
            const payload = await response.json()
            if (!cancelled) setState({ status: 'ready', payload, error: null })
          })
          .catch((error) => {
            if (!cancelled) setState({ status: 'error', payload: null, error: error.message })
          })
        return () => {
          cancelled = true
        }
      }, [reloadKey, filter, custom])

      const payload = state.payload
      const coverage = payload === null || payload.coverage === undefined ? null : payload.coverage
      const header = h('div', { key: 'header', style: { display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginBottom: 12 } }, [
        h('div', { key: 'title', style: { fontSize: 15, fontWeight: 600, color: C.text } }, 'LLM Token 用量'),
        h('div', { key: 'meta', style: { fontSize: 11, color: C.muted } }, payload === null
          ? ''
          : `快照 ${payload.generatedAt}（北京时间 UTC+8）｜ ${fmtInt(payload.totalRecords)} 次调用 / ${fmtInt(payload.totalSessions)} 个会话 ｜ 价表 v${payload.pricingVersion ?? '未知'}${coverage === null ? '' : ` ｜ 覆盖 ${coverage.read}/${coverage.sessions} 个会话`}`),
        h('div', { key: 'spacer', style: { flex: 1 } }),
        h(DashboardActions, { key: 'html', variant: props.variant ?? 'panel', close: props.close }),
        h('button', {
          key: 'refresh',
          type: 'button',
          onClick: () => setReloadKey((value) => value + 1),
          className: 'dtu-btn'
        }, state.status === 'loading' ? '刷新中…' : '刷新')
      ])

      if (state.status === 'loading' && payload === null) {
        return h('div', { style: { color: C.muted, fontSize: 13 } }, [header, '正在读取本机会话记录…'])
      }
      if (state.status === 'error' && payload === null) {
        return h('div', { style: { fontSize: 13 } }, [
          header,
          h('div', { key: 'err', style: { color: C.error } }, `读取失败：${state.error}`),
          h('div', { key: 'hint', style: { color: C.muted, marginTop: 6, fontSize: 12 } }, '本插件依赖 harness 的会话查询服务（sessionQuery）；若该服务不可用，插件行会处于等待状态。')
        ])
      }

      if ((payload.totalRecords ?? 0) === 0) {
        return h('div', { style: { fontSize: 13, color: C.text } }, [
          header,
          h('div', {
            key: 'empty',
            style: { ...CHART_CARD, display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }
          }, [
            h('div', { key: 't', style: { fontWeight: 600 } }, '还没有模型调用记录'),
            h('div', { key: 'd', style: { color: C.muted, fontSize: 12, lineHeight: 1.7 } },
              '发一轮对话后，这里会自动出现 KPI、每日用量与费用、模型与工作区分布。'),
            h('div', { key: 'h', style: { color: C.muted, fontSize: 11 } },
              '数据来自本机会话记录，只读、不上传；价表首次使用时从包内种子复制到用户数据目录。')
          ])
        ])
      }

      const range = payload.ranges.find((item) => item.id === rangeId) ?? payload.ranges[0]
      const summary = range.summary
      const rows = range[by] ?? []
      const cacheRateOf = (row) => {
        const total = row.inputTokens + row.cacheReadTokens + row.cacheWriteTokens
        return total > 0 ? (row.cacheReadTokens + row.cacheWriteTokens) / total : 0
      }
      const sortedRows = sort === null
        ? rows
        : [...rows].sort((left, right) => {
          const pick = (row) => (sort.key === 'cacheRate'
            ? cacheRateOf(row)
            : sort.key === 'share'
              ? row.total
              : sort.key === 'cost'
                ? (row.cost ?? -1)
                : row[sort.key])
          const diff = pick(left) - pick(right)
          return sort.dir === 'asc' ? diff : -diff
        })
      const toggleFilter = (kind, row) => {
        setFilter((previous) => (previous !== null && previous.kind === kind && previous.key === row.key
          ? null
          : { kind, key: row.key, label: row.label }))
      }
      const cycleSort = (key) => {
        setSort((previous) => {
          if (previous === null || previous.key !== key) return { key, dir: 'desc' }
          return { key, dir: previous.dir === 'desc' ? 'asc' : 'desc' }
        })
      }
      const applyCustom = () => {
        const since = draft.since.trim()
        const until = draft.until.trim()
        if (!/^\d{4}-\d{2}-\d{2}$/u.test(since) || !/^\d{4}-\d{2}-\d{2}$/u.test(until)) return
        setCustom({ since, until })
        setRangeId('custom')
        setDraft((previous) => ({ ...previous, open: false }))
      }
      const pickRange = (id) => {
        setCustom(null)
        setRangeId(id)
      }
      const customChip = custom === null ? null : h('span', {
        key: 'custom-chip',
        className: 'dtu-chip',
        'data-active': 'true',
        style: { cursor: 'default' }
      }, [
        h('span', { key: 'dot', style: { width: 6, height: 6, borderRadius: '50%', background: C.accent } }),
        h('span', { key: 'lb' }, `${custom.since} ~ ${custom.until}`),
        h('button', {
          key: 'clear',
          type: 'button',
          onClick: () => pickRange('7'),
          'aria-label': '清除自定义区间',
          style: { border: 0, background: 'transparent', color: 'inherit', cursor: 'pointer', padding: 0, fontSize: 12 }
        }, '✕')
      ])
      const filterChip = filter === null ? null : h('span', {
        key: 'filter-chip',
        className: 'dtu-chip',
        'data-active': 'true',
        style: { cursor: 'default' }
      }, [
        h('span', { key: 'dot', style: { width: 6, height: 6, borderRadius: '50%', background: C.accent } }),
        h('span', { key: 'lb' }, `${filter.kind === 'model' ? '模型' : '工作区'}：${filter.label}`),
        h('button', {
          key: 'clear',
          type: 'button',
          onClick: () => setFilter(null),
          'aria-label': '清除筛选',
          style: { border: 0, background: 'transparent', color: 'inherit', cursor: 'pointer', padding: 0, fontSize: 12 }
        }, '✕')
      ])

      return h('div', { style: { fontSize: 13, color: C.text } }, [
        header,
        h('div', { key: 'controls', style: { display: 'flex', gap: 18, flexWrap: 'wrap', marginBottom: 14 } }, [
          h('div', { key: 'r' }, [
            h('div', { key: 'l', style: { fontSize: 11, color: C.muted, marginBottom: 5 } }, '时间范围'),
            h('div', { key: 'row', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }, [
              h(Tabs, {
                key: 't',
                items: Object.entries(RANGE_LABELS),
                value: custom === null ? rangeId : 'custom',
                onChange: pickRange
              }),
              customChip,
              h('button', {
                key: 'custom',
                type: 'button',
                className: 'dtu-btn',
                onClick: () => setDraft((previous) => ({
                  open: !previous.open,
                  since: previous.since === '' ? new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10) : previous.since,
                  until: previous.until === '' ? new Date().toISOString().slice(0, 10) : previous.until
                }))
              }, '自定义…')
            ]),
            draft.open
              ? h('div', { key: 'form', style: { display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, flexWrap: 'wrap' } }, [
                h('input', {
                  key: 'since',
                  className: 'dtu-input',
                  type: 'date',
                  'aria-label': '开始日期',
                  value: draft.since,
                  onChange: (event) => setDraft((previous) => ({ ...previous, since: event.target.value }))
                }),
                h('span', { key: 'sep', style: { color: C.muted, fontSize: 11 } }, '至'),
                h('input', {
                  key: 'until',
                  className: 'dtu-input',
                  type: 'date',
                  'aria-label': '结束日期',
                  value: draft.until,
                  onChange: (event) => setDraft((previous) => ({ ...previous, until: event.target.value }))
                }),
                h('button', { key: 'apply', type: 'button', className: 'dtu-btn', onClick: applyCustom }, '应用'),
                h('button', {
                  key: 'cancel',
                  type: 'button',
                  className: 'dtu-btn',
                  onClick: () => setDraft((previous) => ({ ...previous, open: false }))
                }, '取消')
              ])
              : null
          ]),
          h('div', { key: 'd' }, [h('div', { key: 'l', style: { fontSize: 11, color: C.muted, marginBottom: 5 } }, '聚合维度'), h(Tabs, { key: 't', items: DIMENSIONS, value: by, onChange: setBy })]),
          filterChip === null ? null : h('div', { key: 'f', style: { display: 'flex', alignItems: 'flex-end' } }, filterChip)
        ]),
        h('div', { key: 'kpi', style: { display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 } }, [
          h(Card, { key: 'total', label: '合计 Tokens', value: fmtTokens(summary.total), hint: fmtInt(summary.total) }),
          h(Card, { key: 'cost', label: '参考费用', value: fmtCost(summary.cost, payload.currency), hint: '未配置单价的模型不计入' }),
          accountWallet(payload.account) !== null
            ? h(Card, {
              key: 'balance',
              label: '账户余额',
              value: fmtMoney(accountWallet(payload.account).amount, accountWallet(payload.account).currency),
              hint: payload.account.totalBonus > 0
                ? `含赠金 ${fmtMoney(payload.account.totalBonus, accountWallet(payload.account).currency)}`
                : '平台实时余额（充值钱包）'
            })
            : payload.balance !== undefined && payload.balance !== null && payload.balance.configured === true && payload.balance.remaining !== null
              ? h(Card, {
                key: 'balance',
                label: '余额（估算）',
                value: fmtCost(payload.balance.remaining, payload.currency),
                hint: payload.balance.asOf === null ? '期初 − 全部历史参考费用' : `期初 − ${payload.balance.asOf} 起参考费用`
              })
              : null,
          h(Card, {
            key: 'calls',
            label: '模型调用',
            value: fmtInt(summary.calls),
            hint: `未缓存输入 ${fmtTokens(summary.inputTokens)} ｜ 输出 ${fmtTokens(summary.outputTokens)}`
          }),
          h(Card, { key: 'cache', label: '缓存命中率', value: `${(summary.cacheRate * 100).toFixed(1)}%`, hint: `命中 ${fmtTokens(summary.cacheReadTokens)}` }),
          h(Card, { key: 'turns', label: '轮次', value: fmtInt(summary.turns), hint: '跨全部会话的对话轮次' })
        ]),
        h('div', { key: 'charts', style: { display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16 } }, [
          h('div', { key: 'tokens', style: { ...CHART_CARD, flex: '1 1 420px', minWidth: 0 } }, [
            h('div', { key: 'hd', style: CHART_HEAD }, [
              h('span', { key: 't' }, '每日 Token 用量'),
              h('span', { key: 'lg', style: { display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: 11 } }, [
                legendItem('cached', SERIES.cached, '缓存命中', 0.8),
                legendItem('input', SERIES.input, '未缓存输入', 0.85),
                legendItem('output', SERIES.output, '输出', 0.9)
              ])
            ]),
            h(DailyChart, { key: 'c', rows: range.day, currency: payload.currency })
          ]),
          h('div', { key: 'cost', style: { ...CHART_CARD, flex: '1 1 420px', minWidth: 0 } }, [
            h('div', { key: 'hd', style: CHART_HEAD }, [
              h('span', { key: 't' }, '每日参考费用'),
              h('span', { key: 'unit', style: { fontSize: 11 } }, payload.currency === 'CNY' ? '单位：元' : payload.currency)
            ]),
            h(CostChart, { key: 'c', rows: range.day, currency: payload.currency })
          ])
        ]),
        h('div', { key: 'bars', style: { display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16 } }, [
          h('div', { key: 'models', style: { ...CHART_CARD, flex: '1 1 420px', minWidth: 0 } }, [
            h('div', { key: 'hd', style: CHART_HEAD }, [
              h('span', { key: 't' }, '模型分布'),
              h('span', { key: 'h', style: { fontSize: 11 } }, '按合计 Tokens 排序')
            ]),
            h(BarList, {
              key: 'l',
              rows: range.model,
              limit: 8,
              currency: payload.currency,
              color: SERIES.input,
              onSelect: (row) => toggleFilter('model', row),
              selectedKey: filter !== null && filter.kind === 'model' ? filter.key : undefined
            })
          ]),
          h('div', { key: 'workspaces', style: { ...CHART_CARD, flex: '1 1 420px', minWidth: 0 } }, [
            h('div', { key: 'hd', style: CHART_HEAD }, [
              h('span', { key: 't' }, '工作区分布'),
              h('span', { key: 'h', style: { fontSize: 11 } }, '按会话所在目录聚合')
            ]),
            h(BarList, {
              key: 'l',
              rows: range.project,
              limit: 6,
              currency: payload.currency,
              color: SERIES.cached,
              onSelect: (row) => toggleFilter('project', row),
              selectedKey: filter !== null && filter.kind === 'project' ? filter.key : undefined
            })
          ])
        ]),
        h('div', { key: 'table', style: { background: C.surface2, border: `1px solid ${C.border}`, borderRadius: 10, padding: 12 } }, [
          h('div', { key: 'title', style: { ...CHART_HEAD, marginBottom: 8 } }, [
            h('span', { key: 't' }, `${range.label} · 按${DIM_LABEL[by]}`),
            h(CsvButton, { key: 'csv', rows: sortedRows, by, rangeId: custom === null ? rangeId : 'custom' })
          ]),
          h(Table, {
            key: 't',
            rows: sortedRows,
            by,
            currency: payload.currency,
            sort,
            onSort: cycleSort,
            cacheRateOf
          })
        ]),
        Array.isArray(range.missing) && range.missing.length > 0
          ? h('div', { key: 'missing', style: { fontSize: 11, color: C.muted, marginTop: 10 } }, `未配置单价的模型（费用未计入）：${range.missing.join('、')}`)
          : null,
        payload.balanceText === null || payload.balanceText === undefined
          ? null
          : h('div', { key: 'balance-note', style: { fontSize: 11, color: C.muted, marginTop: 10 } }, `· ${payload.balanceText}`),
        h('div', { key: 'notes', style: { fontSize: 11, color: C.muted, marginTop: 12, lineHeight: 1.7 } },
          (payload.footnotes ?? []).map((line, index) => h('div', { key: index }, `· ${line}`)))
      ])
    }

    /**
     * 左侧栏图标（Global panel icon）：与 Plugins / Schedules 并列，
     * 点击后由侧栏派发同名 `main` 面板（id 即 `main` 的 key）。
     * ownerProps 只有 size / active，颜色交给 currentColor 跟随主题。
     */
    function SidebarIcon(props) {
      const size = Number.isFinite(Number(props.size)) && Number(props.size) > 0 ? Number(props.size) : 18
      const active = props.active === true
      const bar = (key, x, y, height, opacity) => h('rect', {
        key,
        x,
        y,
        width: 3.8,
        height,
        rx: 1.2,
        fill: 'currentColor',
        opacity: active ? 1 : opacity
      })
      return h('svg', {
        viewBox: '0 0 24 24',
        width: size,
        height: size,
        role: 'img',
        'aria-hidden': true,
        style: { display: 'block', color: 'inherit' }
      }, [
        bar('b1', 3.6, 13.2, 7.2, 0.55),
        bar('b2', 10.1, 9.2, 11.2, 0.75),
        bar('b3', 16.6, 4.4, 16, 0.95),
        h('path', {
          key: 'base',
          d: 'M3.2 21.4h17.6',
          stroke: 'currentColor',
          strokeWidth: 1.4,
          strokeLinecap: 'round',
          opacity: 0.35
        })
      ])
    }

    /** 设置页外壳：先挂组件样式，再渲染同一份 Dashboard。 */
    function SettingsPage(props) {
      return h('div', null, [
        h(PluginStyles, { key: 'style' }),
        h(Dashboard, { key: 'dash', variant: 'settings', close: props?.close })
      ])
    }

    /** 主面板外壳：左侧栏图标点开后占据中栏，自带滚动与留白。 */
    function UsagePage() {
      return h('div', {
        key: 'page',
        style: {
          height: '100%',
          overflowY: 'auto',
          boxSizing: 'border-box',
          padding: '24px 28px 48px',
          background: 'var(--dsw-alias-bg-base, transparent)'
        }
      }, h('div', { style: { maxWidth: 1080, margin: '0 auto' } }, [h(PluginStyles, { key: 'style' }), h(Dashboard, { key: 'dash', variant: 'panel' })]))
    }

    function apply(ctx) {
      clientCtx = ctx
      layoutService = resolveLayout()

      try {
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'llm-token-usage',
          order: 41,
          label: () => 'LLM Token 用量'
        }, SettingsPage))
      } catch (error) {
        console.error('[dsh-llm-token-usage] 设置页注册失败', error)
      }

      // 左侧栏：图标 + 同名主面板（点图标即在中栏打开展示）
      try {
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'llm-token-usage',
          order: 20,
          label: () => 'Token 用量'
        }, SidebarIcon))
      } catch (error) {
        console.error('[dsh-llm-token-usage] 左侧栏图标注册失败', error)
      }

      try {
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'llm-token-usage'
        }, UsagePage))
      } catch (error) {
        console.error('[dsh-llm-token-usage] 主面板注册失败', error)
      }

      // 会话头部：本会话花费 + 估算余额（原插件 hooks 的「本会话花费 ｜ 余额」）
      try {
        ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities',
          id: 'llm-token-usage-session-cost',
          order: 5
        }, SessionCostPill))
      } catch (error) {
        console.error('[dsh-llm-token-usage] 会话花费胶囊注册失败', error)
      }

      // 状态栏精简显示：composer 下方的环境状态行
      try {
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'llm-token-usage-status',
          order: 2
        }, SessionUsageStatus))
      } catch (error) {
        console.error('[dsh-llm-token-usage] 状态栏精简显示注册失败', error)
      }
    }

    // 跨 bundle 共享：把完整面板挂到工作台可读的注册表（同一份源码，两处入口）
    try {
      const registry = window.__DSH_PANEL_REGISTRY__ === undefined || window.__DSH_PANEL_REGISTRY__ === null
        ? {}
        : window.__DSH_PANEL_REGISTRY__
      registry['llm-token-usage'] = Dashboard
      window.__DSH_PANEL_REGISTRY__ = registry
    } catch (error) {
      console.error('[dsh-llm-token-usage] 面板注册表挂载失败', error)
    }

    exports.apply = apply
    exports.inject = inject
    exports.panels = { 'llm-token-usage': Dashboard }
    exports.SessionCostPill = SessionCostPill
    exports.SessionUsageStatus = SessionUsageStatus
    exports.DashboardActions = DashboardActions
    exports.openInApp = openInApp
    exports.SidebarIcon = SidebarIcon
    exports.UsagePage = UsagePage
    return module.exports
  }
})
