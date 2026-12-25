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
    const CONFIG_URL = '/dsh-llm-token-usage/config'
    const SESSION_REFRESH_MS = 20000
    /* BEGIN GENERATED LOCALE */
    const catalogs = {
      "zh": {
        "analytics.all_history": "全部历史",
        "analytics.date": "日期",
        "analytics.last_30_days": "近 30 天",
        "analytics.last_7_days": "近 7 天",
        "analytics.last_90_days": "近 90 天",
        "analytics.model": "模型",
        "analytics.session": "会话",
        "analytics.workspace": "工作区",
        "balance.since_0": "{0} 起",
        "client.0_by_1": "{0} · 按{1}",
        "client.0_click_to_filter": "{0}（点击筛选）",
        "client.0_downloaded_1": "{0}已下载 {1}",
        "client.0_reference_cost_1_calls_2": "{0}\n参考费用 {1}\n调用 {2} 次",
        "client.0_total_1_cache_hits_2_uncached": "{0}\n合计 {1}\n缓存命中 {2}\n未缓存输入 {3}\n输出 {4}\n调用 {5} 次\n参考费用 {6}",
        "client.account_balance": "账户余额",
        "client.account_balance_0_1": "账户余额：{0}{1}",
        "client.apply": "应用",
        "client.approx_balance_0_opening_1_2_reference": "余额约 {0}（期初 {1} − {2}参考费用 {3}，估算）",
        "client.balance_estimate": "余额（估算）",
        "client.bonus_0": "（赠金 {0}）",
        "client.by_day": "按天",
        "client.by_model": "按模型",
        "client.by_session": "按会话",
        "client.by_workspace": "按工作区",
        "client.cache_hit_rate": "缓存命中率",
        "client.cache_hit_rate_0": "缓存命中率 {0}%",
        "client.cache_hits": "缓存命中",
        "client.calls": "调用",
        "client.cancel": "取消",
        "client.clear_custom_range": "清除自定义区间",
        "client.clear_filter": "清除筛选",
        "client.conversation_turns_across_all_sessions": "跨全部会话的对话轮次",
        "client.coverage_0_1_sessions": " ｜ 覆盖 {0}/{1} 个会话",
        "client.custom": "自定义…",
        "client.daily_reference_cost": "每日参考费用",
        "client.daily_reference_cost_line_chart": "每日参考费用折线图",
        "client.daily_token_usage": "每日 Token 用量",
        "client.daily_token_usage_stacked_bar_chart": "每日 token 用量堆叠柱状图",
        "client.data_comes_from_local_session_records_read": "数据来自本机会话记录，只读、不上传；价表首次使用时从包内种子复制到用户数据目录。",
        "client.download_failed_0": "下载失败：{0}",
        "client.download_html": "下载 HTML",
        "client.end_date": "结束日期",
        "client.export_csv": "导出 CSV",
        "client.failed_to_open_0": "打开失败：{0}",
        "client.failed_to_switch_panel": "[dsh-llm-token-usage] 切换主面板失败",
        "client.generating": "生成中…",
        "client.group": "分组",
        "client.group_by": "聚合维度",
        "client.grouped_by_session_directory": "按会话所在目录聚合",
        "client.hit_rate": "命中率",
        "client.hits_0": "命中 {0}",
        "client.host_could_not_open_the_browser": "宿主未唤起浏览器，",
        "client.host_navigation_is_unavailable_use_the_token": "宿主未提供面板导航，请用左侧栏「Token 用量」图标",
        "client.includes_bonus_0": "含赠金 {0}",
        "client.left_0": "余 {0}",
        "client.live_account_balance_paid_wallet": "平台实时余额（充值钱包）",
        "client.llm_token_usage": "LLM Token 用量",
        "client.main_panel_registration_failed": "[dsh-llm-token-usage] 主面板注册失败",
        "client.model_calls": "模型调用",
        "client.model_distribution": "模型分布",
        "client.no_data_in_this_range": "该区间没有数据",
        "client.no_model_calls_yet": "还没有模型调用记录",
        "client.no_priced_calls_in_this_range_cost": "该区间没有配置单价的调用，暂无可折算费用",
        "client.open_in_app": "在应用内打开",
        "client.open_in_browser": "在浏览器打开",
        "client.opened_in_a_new_tab": "已在新标签打开",
        "client.opened_in_the_system_browser": "已在系统浏览器打开",
        "client.opening_balance_all_historical_reference_cost": "期初 − 全部历史参考费用",
        "client.opening_balance_reference_cost_since_0": "期初 − {0} 起参考费用",
        "client.output": "输出",
        "client.panel_registry_attachment_failed": "[dsh-llm-token-usage] 面板注册表挂载失败",
        "client.read_failed_0": "读取失败：{0}",
        "client.reading_local_session_records": "正在读取本机会话记录…",
        "client.reference_cost": "参考费用",
        "client.refresh": "刷新",
        "client.refreshing": "刷新中…",
        "client.response_is_not_html": "返回内容不是 HTML",
        "client.session_cost_pill_registration_failed": "[dsh-llm-token-usage] 会话花费胶囊注册失败",
        "client.session_usage_subscriber_failed": "[dsh-llm-token-usage] 会话用量订阅回调失败",
        "client.settings_registration_failed": "[dsh-llm-token-usage] 设置页注册失败",
        "client.share": "占比",
        "client.sidebar_registration_failed": "[dsh-llm-token-usage] 左侧栏图标注册失败",
        "client.snapshot_0_beijing_time_utc_8_1": "快照 {0}（北京时间 UTC+8）｜ {1} 次调用 / {2} 个会话 ｜ 价表 v{3}{4}",
        "client.sort_by_0": "按{0}排序",
        "client.sorted_by_total_tokens": "按合计 Tokens 排序",
        "client.start_a_conversation_to_see_kpis_daily": "发一轮对话后，这里会自动出现 KPI、每日用量与费用、模型与工作区分布。",
        "client.start_date": "开始日期",
        "client.started_downloading_0": "已开始下载 {0}",
        "client.status_bar_registration_failed": "[dsh-llm-token-usage] 状态栏精简显示注册失败",
        "client.this_plugin_requires_the_harness_sessionquery_service": "本插件依赖 harness 的会话查询服务（sessionQuery）；若该服务不可用，插件行会处于等待状态。",
        "client.this_session": "本会话",
        "client.this_session_0_1_tokens": "本会话 {0}，{1} tokens",
        "client.this_session_0_1_tokens_2_calls": "本会话：{0} ｜ {1} tokens（调用 {2} 次，{3} 轮）",
        "client.time_range": "时间范围",
        "client.to": "至",
        "client.token_usage": "Token 用量",
        "client.total": "合计",
        "client.total_tokens": "合计Tokens",
        "client.total_tokens_101": "合计 Tokens",
        "client.turns": "轮次",
        "client.uncached_input": "未缓存输入",
        "client.uncached_input_0_cache_hits_1_output": "未缓存输入 {0} ｜ 缓存命中 {1} ｜ 输出 {2}",
        "client.uncached_input_0_output_1": "未缓存输入 {0} ｜ 输出 {1}",
        "client.unit_cny": "单位：元",
        "client.unknown": "未知",
        "client.unpriced_0": "未配置单价：{0}",
        "client.unpriced_models_cost_excluded_0": "未配置单价的模型（费用未计入）：{0}",
        "client.unpriced_models_excluded": "未配置单价的模型不计入",
        "client.workspace_distribution": "工作区分布",
        "config.advanced": "高级：文件路径",
        "config.auto_update": "自动同步参考价表",
        "config.auto_update_hint": "插件更新时或达到设定间隔后，自动获取新的参考价表。",
        "config.balance_path": "估算余额文件路径",
        "config.balance_path_hint": "留空使用用户数据目录中的 balance.json。",
        "config.cache_ttl": "采集缓存（秒）",
        "config.cache_ttl_hint": "默认 {0} 秒；填 0 表示每次请求都重新采集。",
        "config.description": "修改本插件的行为并保存到当前 profile。保存后插件会自动重新加载。",
        "config.error_cache": "缓存时间必须是不小于 0 的数字。",
        "config.error_interval": "同步间隔必须不小于 0.1 小时。",
        "config.error_invalid": "请检查标红的输入项。",
        "config.error_path": "路径过长或包含无效字符。",
        "config.error_sessions": "最大读取会话数必须是 1–10000 的整数。",
        "config.language": "界面与报表语言",
        "config.language_auto": "自动（跟随宿主）",
        "config.language_en": "English",
        "config.language_hint": "默认跟随宿主语言，也可固定为中文或英文；保存后生效。",
        "config.language_zh": "中文",
        "config.load_failed": "读取配置失败：{0}",
        "config.loading": "正在读取配置…",
        "config.max_sessions": "最大读取会话数",
        "config.max_sessions_hint": "只读取最近的 N 个会话，默认 {0}。范围 1–10000。",
        "config.offline": "环境变量 DSH_TOKEN_USAGE_NO_NET=1 已禁用自动价表同步。",
        "config.pricing_path": "参考价表路径",
        "config.pricing_path_hint": "留空使用用户数据目录中的 pricing.json。",
        "config.read_only": "当前 profile 不允许修改此插件配置（缺少配置编辑器），以下值仅供查看。",
        "config.reset": "恢复默认",
        "config.reset_confirm": "再次点击确认恢复默认",
        "config.resetting": "恢复中…",
        "config.save": "保存并应用",
        "config.save_failed": "保存失败：{0}",
        "config.saving": "保存中…",
        "config.sync_interval": "同步间隔（小时）",
        "config.sync_interval_hint": "默认 {0} 小时；仅在开启自动同步时生效。可填小数。",
        "config.template_path": "仪表盘模板路径",
        "config.template_path_hint": "留空使用插件内置的 HTML 模板。",
        "config.title": "插件配置"
      },
      "en": {
        "analytics.all_history": "All history",
        "analytics.date": "Date",
        "analytics.last_30_days": "Last 30 days",
        "analytics.last_7_days": "Last 7 days",
        "analytics.last_90_days": "Last 90 days",
        "analytics.model": "Model",
        "analytics.session": "Session",
        "analytics.workspace": "Workspace",
        "balance.since_0": "since {0} ",
        "client.0_by_1": "{0} · By {1}",
        "client.0_click_to_filter": "{0} (click to filter)",
        "client.0_downloaded_1": "{0}Downloaded {1}",
        "client.0_reference_cost_1_calls_2": "{0}\nReference cost {1}\nCalls {2}",
        "client.0_total_1_cache_hits_2_uncached": "{0}\nTotal {1}\nCache hits {2}\nUncached input {3}\nOutput {4}\nCalls {5}\nReference cost {6}",
        "client.account_balance": "Account balance",
        "client.account_balance_0_1": "Account balance: {0}{1}",
        "client.apply": "Apply",
        "client.approx_balance_0_opening_1_2_reference": "Approx. balance {0} (opening {1} − {2}reference cost {3}; estimate)",
        "client.balance_estimate": "Balance (estimate)",
        "client.bonus_0": " (bonus {0})",
        "client.by_day": "By day",
        "client.by_model": "By model",
        "client.by_session": "By session",
        "client.by_workspace": "By workspace",
        "client.cache_hit_rate": "Cache hit rate",
        "client.cache_hit_rate_0": "Cache hit rate {0}%",
        "client.cache_hits": "Cache hits",
        "client.calls": "Calls",
        "client.cancel": "Cancel",
        "client.clear_custom_range": "Clear custom range",
        "client.clear_filter": "Clear filter",
        "client.conversation_turns_across_all_sessions": "Conversation turns across all sessions",
        "client.coverage_0_1_sessions": " | Coverage {0}/{1} sessions",
        "client.custom": "Custom…",
        "client.daily_reference_cost": "Daily reference cost",
        "client.daily_reference_cost_line_chart": "Daily reference cost line chart",
        "client.daily_token_usage": "Daily token usage",
        "client.daily_token_usage_stacked_bar_chart": "Daily token usage stacked bar chart",
        "client.data_comes_from_local_session_records_read": "Data comes from local session records, read-only and never uploaded; the price table is copied from the bundled seed on first use.",
        "client.download_failed_0": "Download failed: {0}",
        "client.download_html": "Download HTML",
        "client.end_date": "End date",
        "client.export_csv": "Export CSV",
        "client.failed_to_open_0": "Failed to open: {0}",
        "client.failed_to_switch_panel": "[dsh-llm-token-usage] Failed to switch panel",
        "client.generating": "Generating…",
        "client.group": "Group",
        "client.group_by": "Group by",
        "client.grouped_by_session_directory": "Grouped by session directory",
        "client.hit_rate": "Hit rate",
        "client.hits_0": "Hits {0}",
        "client.host_could_not_open_the_browser": "Host could not open the browser; ",
        "client.host_navigation_is_unavailable_use_the_token": "Host navigation is unavailable; use the Token Usage icon in the sidebar",
        "client.includes_bonus_0": "Includes bonus {0}",
        "client.left_0": "Left {0}",
        "client.live_account_balance_paid_wallet": "Live account balance (paid wallet)",
        "client.llm_token_usage": "LLM Token Usage",
        "client.main_panel_registration_failed": "[dsh-llm-token-usage] Main panel registration failed",
        "client.model_calls": "Model calls",
        "client.model_distribution": "Model distribution",
        "client.no_data_in_this_range": "No data in this range",
        "client.no_model_calls_yet": "No model calls yet",
        "client.no_priced_calls_in_this_range_cost": "No priced calls in this range; cost unavailable",
        "client.open_in_app": "Open in app",
        "client.open_in_browser": "Open in browser",
        "client.opened_in_a_new_tab": "Opened in a new tab",
        "client.opened_in_the_system_browser": "Opened in the system browser",
        "client.opening_balance_all_historical_reference_cost": "Opening balance − all historical reference cost",
        "client.opening_balance_reference_cost_since_0": "Opening balance − reference cost since {0}",
        "client.output": "Output",
        "client.panel_registry_attachment_failed": "[dsh-llm-token-usage] Panel registry attachment failed",
        "client.read_failed_0": "Read failed: {0}",
        "client.reading_local_session_records": "Reading local session records…",
        "client.reference_cost": "Reference cost",
        "client.refresh": "Refresh",
        "client.refreshing": "Refreshing…",
        "client.response_is_not_html": "Response is not HTML",
        "client.session_cost_pill_registration_failed": "[dsh-llm-token-usage] Session cost pill registration failed",
        "client.session_usage_subscriber_failed": "[dsh-llm-token-usage] Session usage subscriber failed",
        "client.settings_registration_failed": "[dsh-llm-token-usage] Settings registration failed",
        "client.share": "Share",
        "client.sidebar_registration_failed": "[dsh-llm-token-usage] Sidebar registration failed",
        "client.snapshot_0_beijing_time_utc_8_1": "Snapshot {0} (Beijing time UTC+8) | {1} calls / {2} sessions | Pricing v{3}{4}",
        "client.sort_by_0": "Sort by {0}",
        "client.sorted_by_total_tokens": "Sorted by total tokens",
        "client.start_a_conversation_to_see_kpis_daily": "Start a conversation to see KPIs, daily usage and cost, and model and workspace distribution.",
        "client.start_date": "Start date",
        "client.started_downloading_0": "Started downloading {0}",
        "client.status_bar_registration_failed": "[dsh-llm-token-usage] Status bar registration failed",
        "client.this_plugin_requires_the_harness_sessionquery_service": "This plugin requires the harness sessionQuery service; if unavailable, the plugin will remain pending.",
        "client.this_session": "This session",
        "client.this_session_0_1_tokens": "This session {0}, {1} tokens",
        "client.this_session_0_1_tokens_2_calls": "This session: {0} | {1} tokens ({2} calls, {3} turns)",
        "client.time_range": "Time range",
        "client.to": "to",
        "client.token_usage": "Token Usage",
        "client.total": "Total",
        "client.total_tokens": "Total tokens",
        "client.total_tokens_101": "Total tokens",
        "client.turns": "Turns",
        "client.uncached_input": "Uncached input",
        "client.uncached_input_0_cache_hits_1_output": "Uncached input {0} | Cache hits {1} | Output {2}",
        "client.uncached_input_0_output_1": "Uncached input {0} | Output {1}",
        "client.unit_cny": "Unit: CNY",
        "client.unknown": "Unknown",
        "client.unpriced_0": "Unpriced: {0}",
        "client.unpriced_models_cost_excluded_0": "Unpriced models (cost excluded): {0}",
        "client.unpriced_models_excluded": "Unpriced models excluded",
        "client.workspace_distribution": "Workspace distribution",
        "config.advanced": "Advanced: file paths",
        "config.auto_update": "Auto-update reference pricing",
        "config.auto_update_hint": "Fetch a newer reference price table on plugin update or after the set interval.",
        "config.balance_path": "Estimated balance file path",
        "config.balance_path_hint": "Leave empty to use balance.json in the user data directory.",
        "config.cache_ttl": "Collection cache (seconds)",
        "config.cache_ttl_hint": "Default: {0} seconds. Use 0 to recollect on every request.",
        "config.description": "Change this plugin's behavior in the current profile. Saving reloads the plugin automatically.",
        "config.error_cache": "Cache time must be a number no less than 0.",
        "config.error_interval": "Sync interval must be at least 0.1 hours.",
        "config.error_invalid": "Check the highlighted inputs.",
        "config.error_path": "A path is too long or contains invalid characters.",
        "config.error_sessions": "Maximum sessions must be an integer from 1 to 10000.",
        "config.language": "Interface and report language",
        "config.language_auto": "Auto (follow host)",
        "config.language_en": "English",
        "config.language_hint": "Follows the host language by default; you can also pin Chinese or English. Takes effect after saving.",
        "config.language_zh": "中文",
        "config.load_failed": "Could not load settings: {0}",
        "config.loading": "Loading settings…",
        "config.max_sessions": "Maximum sessions to scan",
        "config.max_sessions_hint": "Only the N most recent sessions are read. Default: {0}. Range: 1–10000.",
        "config.offline": "The DSH_TOKEN_USAGE_NO_NET=1 environment variable disables automatic price-table sync.",
        "config.pricing_path": "Reference price table path",
        "config.pricing_path_hint": "Leave empty to use pricing.json in the user data directory.",
        "config.read_only": "This profile cannot edit this plugin's settings (no configuration editor). The values below are read-only.",
        "config.reset": "Reset to defaults",
        "config.reset_confirm": "Click again to confirm reset",
        "config.resetting": "Resetting…",
        "config.save": "Save and apply",
        "config.save_failed": "Could not save: {0}",
        "config.saving": "Saving…",
        "config.sync_interval": "Sync interval (hours)",
        "config.sync_interval_hint": "Default: {0} hours. Used only while auto-update is on. Decimals are allowed.",
        "config.template_path": "Dashboard template path",
        "config.template_path_hint": "Leave empty to use the bundled HTML template.",
        "config.title": "Plugin settings"
      }
    }
    /* END GENERATED LOCALE */
    let configuredLocale = null
    let resolvedHostLocale = null
    const localeListeners = new Set()
    function normalizeLocale(value) {
      if (typeof value !== 'string') return null
      const base = value.trim().toLowerCase().split(/[-_]/)[0]
      return base === 'en' || base === 'zh' ? base : null
    }
    function hostLocale() {
      try {
        const service = clientCtx?.get?.('locale') ?? clientCtx?.locale
        const lang = typeof service === 'string' ? service : service?.locale ?? service?.language
        return normalizeLocale(lang) ?? normalizeLocale(globalThis.document?.documentElement?.lang)
      } catch {
        return normalizeLocale(globalThis.document?.documentElement?.lang)
      }
    }
    function language() {
      return configuredLocale ?? hostLocale() ?? resolvedHostLocale ?? 'zh'
    }
    function t(key, ...args) {
      const text = catalogs[language()][key] ?? catalogs.zh[key] ?? key
      return text.replace(/\{(\d+)\}/g, (placeholder, index) => Number(index) < args.length ? String(args[index]) : placeholder)
    }
    function localizedUrl(url) {
      const locale = hostLocale()
      if (!locale) return url
      return url + (url.includes('?') ? '&' : '?') + 'locale=' + encodeURIComponent(locale)
    }
    function notifyLocale() {
      for (const listener of localeListeners) listener()
    }
    function useLanguage() {
      const [lang, setLang] = React.useState(language())
      React.useEffect(() => {
        const update = () => setLang(language())
        localeListeners.add(update)
        update()
        // Host language can change via the document's lang attribute.
        const root = globalThis.document?.documentElement
        const observer = root && typeof MutationObserver === 'function' ? new MutationObserver(update) : null
        observer?.observe(root, { attributes: true, attributeFilter: ['lang'] })
        return () => { localeListeners.delete(update); observer?.disconnect() }
      }, [])
      return lang
    }
    function initializeLocale() {
      if (typeof fetch !== 'function') return Promise.resolve()
      return fetch(localizedUrl('/dsh-llm-token-usage/locale'), { headers: { accept: 'application/json' } })
        .then(response => response.ok ? response.json() : null)
        .then(data => {
          if (!data) return
          configuredLocale = normalizeLocale(data.configuredLocale)
          resolvedHostLocale = normalizeLocale(data.locale)
          notifyLocale()
        }).catch(() => { /* older hosts fall back to their document language */ })
    }
    const rangeLabels = () => ({ 7: t('analytics.last_7_days'), 30: t('analytics.last_30_days'), 90: t('analytics.last_90_days'), all: t('analytics.all_history') })
    const dimensions = () => [['day', t('client.by_day')], ['model', t('client.by_model')], ['project', t('client.by_workspace')], ['session', t('client.by_session')]]
    const DIM_LABEL = { get day() { return t('analytics.date') }, get model() { return t('analytics.model') }, get project() { return t('analytics.workspace') }, get session() { return t('analytics.session') } }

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
      '.dtu-link:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.dtu-btn[data-primary="true"]{border-color:var(--dsw-alias-brand-primary);font-weight:600}',
      '.dtu-config{box-sizing:border-box;margin:0 0 18px;padding:14px 16px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.dtu-config-head{display:flex;flex-direction:column;gap:3px;margin-bottom:12px}',
      '.dtu-config-title{font-size:13px;font-weight:600}',
      '.dtu-config-desc{font-size:11px;line-height:1.6;color:var(--dsw-alias-label-secondary);max-width:760px}',
      '.dtu-config-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr));gap:12px 18px}',
      '.dtu-config-field{display:flex;flex-direction:column;gap:4px;min-width:0}',
      '.dtu-config-field[data-invalid="true"] .dtu-input{border-color:var(--dsw-alias-state-error-primary)}',
      '.dtu-config-label{font-size:12px;font-weight:600}',
      '.dtu-config-hint{font-size:11px;line-height:1.55;color:var(--dsw-alias-label-secondary)}',
      '.dtu-config-error{font-size:11px;line-height:1.5;color:var(--dsw-alias-state-error-primary)}',
      '.dtu-config-control{width:100%;min-height:28px}',
      '.dtu-config-check{display:flex;align-items:center;gap:8px;min-height:28px;font-size:12px;font-weight:600;cursor:pointer}',
      '.dtu-config-check input{width:16px;height:16px;margin:0;accent-color:var(--dsw-alias-brand-primary)}',
      '.dtu-config-advanced{margin-top:12px;padding-top:10px;border-top:1px solid var(--dsw-alias-border-l1)}',
      '.dtu-config-advanced > summary{cursor:pointer;user-select:none;font-size:12px;color:var(--dsw-alias-label-secondary)}',
      '.dtu-config-advanced[open] > summary{margin-bottom:10px}',
      '.dtu-config-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid var(--dsw-alias-border-l1)}',
      '.dtu-config .dtu-btn:disabled{cursor:not-allowed}',
      '.dtu-config-status{font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary);min-height:1.5em}',
      '.dtu-config-status[data-kind="success"]{color:var(--dsw-alias-state-success-primary)}',
      '.dtu-config-status[data-kind="error"]{color:var(--dsw-alias-state-error-primary)}'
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
        console.error(t('client.failed_to_switch_panel'), error)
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
          console.error(t('client.session_usage_subscriber_failed'), error)
        }
      }
    }

    function refreshSessionUsage(sessionId) {
      const store = readSessionStore(sessionId)
      fetch(localizedUrl(`${SESSION_URL}?sessionId=${encodeURIComponent(sessionId)}`), { headers: { accept: 'application/json' } })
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
        t('client.this_session_0_1_tokens_2_calls', fmtCost(data.cost, data.currency), fmtInt(data.total), fmtInt(data.calls), fmtInt(data.turns)),
        t('client.uncached_input_0_cache_hits_1_output', fmtInt(data.inputTokens), fmtInt(data.cacheReadTokens), fmtInt(data.outputTokens)),
        t('client.cache_hit_rate_0', (data.cacheRate * 100).toFixed(1))
      ]
      if (data.missing !== undefined && data.missing.length > 0) lines.push(t('client.unpriced_0', data.missing.join('、')))
      const wallet = accountWallet(data.account)
      if (wallet !== null) {
        const bonus = Number.isFinite(data.account.totalBonus) && data.account.totalBonus > 0
          ? t('client.bonus_0', fmtMoney(data.account.totalBonus, wallet.currency))
          : ''
        lines.push(t('client.account_balance_0_1', fmtMoney(wallet.amount, wallet.currency), bonus))
      }
      if (balanceText !== null) lines.push(balanceText)
      return lines.join('\n')
    }

    function balanceTooltip(balance, currency) {
      if (balance === undefined || balance === null) return null
      if (balance.configured !== true || balance.remaining === null) return null
      return t('client.approx_balance_0_opening_1_2_reference', fmtCost(balance.remaining, currency), fmtCost(balance.balance, currency), balance.asOf === null ? t('analytics.all_history') : t('balance.since_0', balance.asOf), fmtCost(balance.spentSince, currency))
    }

    /**
     * 会话花费胶囊（会话头部右侧）：本会话参考费用 + 累计 tokens，
     * 悬停（title）显示输入/输出拆分与估算余额。对应原插件 hooks 的
     * 「本会话花费 ｜ 钱包余额」浮出显示，只是落在 DSH 原生的头部操作区。
     */
    function SessionCostPill(props) {
      useLanguage()
      const { data, error } = useSessionUsage(props.sessionId)
      if (error !== null && data === null) return null
      if (data === null || data.found !== true) return null
      const costText = fmtCost(data.cost, data.currency)
      const balanceText = balanceTooltip(data.balance, data.currency)
      const wallet = accountWallet(data.account)
      const estimateConfigured = data.balance !== undefined && data.balance !== null && data.balance.configured === true && data.balance.remaining !== null
      const balanceLabel = wallet !== null
        ? t('client.left_0', fmtMoney(wallet.amount, wallet.currency))
        : estimateConfigured ? t('client.left_0', fmtCost(data.balance.remaining, data.currency)) : null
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
      useLanguage()
      const { data } = useSessionUsage(props.sessionId)
      if (data === null || data.found !== true) return null
      const balance = data.balance
      const wallet = accountWallet(data.account)
      const configured = balance !== undefined && balance !== null && balance.configured === true && balance.remaining !== null
      const segments = [
        h('span', { key: 'label', style: { opacity: 0.75 } }, t('client.this_session')),
        h('span', { key: 'cost', style: { color: C.text, fontWeight: 600 } }, fmtCost(data.cost, data.currency)),
        h('span', { key: 'tokens', style: { opacity: 0.85 } }, `${fmtTokens(data.total)} tokens`)
      ]
      if (wallet !== null) {
        segments.push(h('span', { key: 'balance', style: { opacity: 0.85 } }, t('client.left_0', fmtMoney(wallet.amount, wallet.currency))))
      } else if (configured) {
        segments.push(h('span', { key: 'balance', style: { opacity: 0.85 } }, t('client.left_0', fmtCost(balance.remaining, data.currency))))
      }
      const children = []
      segments.forEach((segment, index) => {
        if (index > 0) children.push(h('span', { key: `sep-${index}`, style: { opacity: 0.3 } }, '·'))
        children.push(segment)
      })
      return h('div', {
        title: sessionUsageTooltip(data, balanceTooltip(balance, data.currency)),
        'aria-label': t('client.this_session_0_1_tokens', fmtCost(data.cost, data.currency), fmtInt(data.total)),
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
      useLanguage()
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
        const absolute = localizedUrl(`${window.location.origin}${HTML_URL}`)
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
        const response = await fetch(localizedUrl(HTML_URL), { headers: { accept: 'text/html' } })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const html = await response.text()
        if (html.indexOf('<html') === -1) throw new Error(t('client.response_is_not_html'))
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
          setState({ busy: false, kind: 'ok', text: t('client.opened_in_a_new_tab') })
          return
        }
        const next = await makeFile()
        rememberFile(next)
        pending.current = true
        setState({ busy: false, kind: 'warn', text: t('client.0_downloaded_1', note, next.name) })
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
          setState({ busy: false, kind: 'warn', text: t('client.host_navigation_is_unavailable_use_the_token') })
        }
      }

      const onOpen = async () => {
        setState({ busy: true, kind: null, text: null })
        try {
          // 首选：Host 落盘后调用系统默认浏览器（桌面宿主会拦 window.open）
          const response = await fetch(localizedUrl(OPEN_URL), {
            method: 'POST',
            headers: { accept: 'application/json' }
          })
          const data = await response.json().catch(() => ({}))
          if (response.ok && data.ok === true) {
            if (data.opened === true) {
              setState({ busy: false, kind: 'ok', text: t('client.opened_in_the_system_browser') })
              return
            }
            await fallbackOpen(t('client.host_could_not_open_the_browser'))
            return
          }
          await fallbackOpen('')
        } catch (error) {
          setState({ busy: false, kind: 'error', text: t('client.failed_to_open_0', error instanceof Error ? error.message : String(error)) })
        }
      }

      const onDownload = async () => {
        setState({ busy: true, kind: null, text: null })
        try {
          const next = await makeFile()
          rememberFile(next)
          pending.current = true
          setState({ busy: false, kind: 'ok', text: t('client.started_downloading_0', next.name) })
        } catch (error) {
          setState({ busy: false, kind: 'error', text: t('client.download_failed_0', error instanceof Error ? error.message : String(error)) })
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
        }, inSettings ? t('client.open_in_app') : (state.busy ? t('client.generating') : t('client.open_in_browser'))),
        h('button', {
          key: 'download',
          type: 'button',
          className: 'dtu-btn',
          onClick: onDownload,
          disabled: state.busy
        }, t('client.download_html')),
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
      if (rows.length === 0) return h('div', { style: { color: C.muted, fontSize: 12 } }, t('client.no_data_in_this_range'))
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
          'aria-label': t('client.daily_token_usage_stacked_bar_chart')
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
            }, t('client.0_total_1_cache_hits_2_uncached', row.key, fmtInt(row.total), fmtInt(row.cacheReadTokens + row.cacheWriteTokens), fmtInt(row.inputTokens), fmtInt(row.outputTokens), fmtInt(row.calls), fmtCost(row.cost, props.currency))))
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
      if (rows.length === 0) return h('div', { style: { color: C.muted, fontSize: 12 } }, t('client.no_data_in_this_range'))
      const priced = rows.filter((row) => row.cost !== null && row.cost !== undefined)
      if (priced.length === 0) {
        return h('div', { style: { color: C.muted, fontSize: 12 } }, t('client.no_priced_calls_in_this_range_cost'))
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
        'aria-label': t('client.daily_reference_cost_line_chart')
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
          }, h('title', null, t('client.0_reference_cost_1_calls_2', row.key, fmtCost(row.cost, props.currency), fmtInt(row.calls)))))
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
        return h('div', { style: { color: C.muted, fontSize: 12 } }, t('client.no_data_in_this_range'))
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
        title: props.onSelect === undefined ? row.label : t('client.0_click_to_filter', row.label),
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
        const header = [DIM_LABEL[props.by] ?? t('client.group'), t('client.calls'), t('client.uncached_input'), t('client.cache_hits'), t('client.output'), t('client.total_tokens'), t('client.share'), t('client.hit_rate'), t('client.reference_cost')]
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
        h('button', { key: 'btn', type: 'button', className: 'dtu-btn', onClick }, t('client.export_csv')),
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
        { key: 'calls', label: t('client.calls') },
        { key: 'inputTokens', label: t('client.uncached_input') },
        { key: 'cacheReadTokens', label: t('client.cache_hits') },
        { key: 'outputTokens', label: t('client.output') },
        { key: 'total', label: t('client.total') },
        { key: 'share', label: t('client.share') },
        { key: 'cacheRate', label: t('client.hit_rate') },
        { key: 'cost', label: t('client.reference_cost') }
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
          title: t('client.sort_by_0', column.label)
        }, `${column.label}${active ? (sort.dir === 'asc' ? ' ↑' : ' ↓') : ''}`))
      }
      return h('div', { style: { overflowX: 'auto' } }, h('table', { style: { borderCollapse: 'collapse', width: '100%', color: C.text } }, [
        h('thead', { key: 'head' }, h('tr', null, [
          h('th', { key: 'k', scope: 'col', style: { ...cell, textAlign: 'left', color: C.muted, fontWeight: 500 } }, DIM_LABEL[props.by] ?? t('client.group')),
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
      const lang = useLanguage()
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
        fetch(localizedUrl(url), { headers: { accept: 'application/json' } })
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
      }, [reloadKey, filter, custom, lang])

      const payload = state.payload
      const coverage = payload === null || payload.coverage === undefined ? null : payload.coverage
      const header = h('div', { key: 'header', style: { display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginBottom: 12 } }, [
        h('div', { key: 'title', style: { fontSize: 15, fontWeight: 600, color: C.text } }, t('client.llm_token_usage')),
        h('div', { key: 'meta', style: { fontSize: 11, color: C.muted } }, payload === null
          ? ''
          : t('client.snapshot_0_beijing_time_utc_8_1', payload.generatedAt, fmtInt(payload.totalRecords), fmtInt(payload.totalSessions), payload.pricingVersion ?? t('client.unknown'), coverage === null ? '' : t('client.coverage_0_1_sessions', coverage.read, coverage.sessions))),
        h('div', { key: 'spacer', style: { flex: 1 } }),
        h(DashboardActions, { key: 'html', variant: props.variant ?? 'panel', close: props.close }),
        h('button', {
          key: 'refresh',
          type: 'button',
          onClick: () => setReloadKey((value) => value + 1),
          className: 'dtu-btn'
        }, state.status === 'loading' ? t('client.refreshing') : t('client.refresh'))
      ])

      if (state.status === 'loading' && payload === null) {
        return h('div', { style: { color: C.muted, fontSize: 13 } }, [header, t('client.reading_local_session_records')])
      }
      if (state.status === 'error' && payload === null) {
        return h('div', { style: { fontSize: 13 } }, [
          header,
          h('div', { key: 'err', style: { color: C.error } }, t('client.read_failed_0', state.error)),
          h('div', { key: 'hint', style: { color: C.muted, marginTop: 6, fontSize: 12 } }, t('client.this_plugin_requires_the_harness_sessionquery_service'))
        ])
      }

      if ((payload.totalRecords ?? 0) === 0) {
        return h('div', { style: { fontSize: 13, color: C.text } }, [
          header,
          h('div', {
            key: 'empty',
            style: { ...CHART_CARD, display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }
          }, [
            h('div', { key: 't', style: { fontWeight: 600 } }, t('client.no_model_calls_yet')),
            h('div', { key: 'd', style: { color: C.muted, fontSize: 12, lineHeight: 1.7 } },
              t('client.start_a_conversation_to_see_kpis_daily')),
            h('div', { key: 'h', style: { color: C.muted, fontSize: 11 } },
              t('client.data_comes_from_local_session_records_read'))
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
          'aria-label': t('client.clear_custom_range'),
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
        h('span', { key: 'lb' }, `${filter.kind === 'model' ? t('analytics.model') : t('analytics.workspace')}：${filter.label}`),
        h('button', {
          key: 'clear',
          type: 'button',
          onClick: () => setFilter(null),
          'aria-label': t('client.clear_filter'),
          style: { border: 0, background: 'transparent', color: 'inherit', cursor: 'pointer', padding: 0, fontSize: 12 }
        }, '✕')
      ])

      return h('div', { style: { fontSize: 13, color: C.text } }, [
        header,
        h('div', { key: 'controls', style: { display: 'flex', gap: 18, flexWrap: 'wrap', marginBottom: 14 } }, [
          h('div', { key: 'r' }, [
            h('div', { key: 'l', style: { fontSize: 11, color: C.muted, marginBottom: 5 } }, t('client.time_range')),
            h('div', { key: 'row', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }, [
              h(Tabs, {
                key: 't',
                items: Object.entries(rangeLabels()),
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
              }, t('client.custom'))
            ]),
            draft.open
              ? h('div', { key: 'form', style: { display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, flexWrap: 'wrap' } }, [
                h('input', {
                  key: 'since',
                  className: 'dtu-input',
                  type: 'date',
                  'aria-label': t('client.start_date'),
                  value: draft.since,
                  onChange: (event) => setDraft((previous) => ({ ...previous, since: event.target.value }))
                }),
                h('span', { key: 'sep', style: { color: C.muted, fontSize: 11 } }, t('client.to')),
                h('input', {
                  key: 'until',
                  className: 'dtu-input',
                  type: 'date',
                  'aria-label': t('client.end_date'),
                  value: draft.until,
                  onChange: (event) => setDraft((previous) => ({ ...previous, until: event.target.value }))
                }),
                h('button', { key: 'apply', type: 'button', className: 'dtu-btn', onClick: applyCustom }, t('client.apply')),
                h('button', {
                  key: 'cancel',
                  type: 'button',
                  className: 'dtu-btn',
                  onClick: () => setDraft((previous) => ({ ...previous, open: false }))
                }, t('client.cancel'))
              ])
              : null
          ]),
          h('div', { key: 'd' }, [h('div', { key: 'l', style: { fontSize: 11, color: C.muted, marginBottom: 5 } }, t('client.group_by')), h(Tabs, { key: 't', items: dimensions(), value: by, onChange: setBy })]),
          filterChip === null ? null : h('div', { key: 'f', style: { display: 'flex', alignItems: 'flex-end' } }, filterChip)
        ]),
        h('div', { key: 'kpi', style: { display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 } }, [
          h(Card, { key: 'total', label: t('client.total_tokens_101'), value: fmtTokens(summary.total), hint: fmtInt(summary.total) }),
          h(Card, { key: 'cost', label: t('client.reference_cost'), value: fmtCost(summary.cost, payload.currency), hint: t('client.unpriced_models_excluded') }),
          accountWallet(payload.account) !== null
            ? h(Card, {
              key: 'balance',
              label: t('client.account_balance'),
              value: fmtMoney(accountWallet(payload.account).amount, accountWallet(payload.account).currency),
              hint: payload.account.totalBonus > 0
                ? t('client.includes_bonus_0', fmtMoney(payload.account.totalBonus, accountWallet(payload.account).currency))
                : t('client.live_account_balance_paid_wallet')
            })
            : payload.balance !== undefined && payload.balance !== null && payload.balance.configured === true && payload.balance.remaining !== null
              ? h(Card, {
                key: 'balance',
                label: t('client.balance_estimate'),
                value: fmtCost(payload.balance.remaining, payload.currency),
                hint: payload.balance.asOf === null ? t('client.opening_balance_all_historical_reference_cost') : t('client.opening_balance_reference_cost_since_0', payload.balance.asOf)
              })
              : null,
          h(Card, {
            key: 'calls',
            label: t('client.model_calls'),
            value: fmtInt(summary.calls),
            hint: t('client.uncached_input_0_output_1', fmtTokens(summary.inputTokens), fmtTokens(summary.outputTokens))
          }),
          h(Card, { key: 'cache', label: t('client.cache_hit_rate'), value: `${(summary.cacheRate * 100).toFixed(1)}%`, hint: t('client.hits_0', fmtTokens(summary.cacheReadTokens)) }),
          h(Card, { key: 'turns', label: t('client.turns'), value: fmtInt(summary.turns), hint: t('client.conversation_turns_across_all_sessions') })
        ]),
        h('div', { key: 'charts', style: { display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16 } }, [
          h('div', { key: 'tokens', style: { ...CHART_CARD, flex: '1 1 420px', minWidth: 0 } }, [
            h('div', { key: 'hd', style: CHART_HEAD }, [
              h('span', { key: 't' }, t('client.daily_token_usage')),
              h('span', { key: 'lg', style: { display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: 11 } }, [
                legendItem('cached', SERIES.cached, t('client.cache_hits'), 0.8),
                legendItem('input', SERIES.input, t('client.uncached_input'), 0.85),
                legendItem('output', SERIES.output, t('client.output'), 0.9)
              ])
            ]),
            h(DailyChart, { key: 'c', rows: range.day, currency: payload.currency })
          ]),
          h('div', { key: 'cost', style: { ...CHART_CARD, flex: '1 1 420px', minWidth: 0 } }, [
            h('div', { key: 'hd', style: CHART_HEAD }, [
              h('span', { key: 't' }, t('client.daily_reference_cost')),
              h('span', { key: 'unit', style: { fontSize: 11 } }, payload.currency === 'CNY' ? t('client.unit_cny') : payload.currency)
            ]),
            h(CostChart, { key: 'c', rows: range.day, currency: payload.currency })
          ])
        ]),
        h('div', { key: 'bars', style: { display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16 } }, [
          h('div', { key: 'models', style: { ...CHART_CARD, flex: '1 1 420px', minWidth: 0 } }, [
            h('div', { key: 'hd', style: CHART_HEAD }, [
              h('span', { key: 't' }, t('client.model_distribution')),
              h('span', { key: 'h', style: { fontSize: 11 } }, t('client.sorted_by_total_tokens'))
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
              h('span', { key: 't' }, t('client.workspace_distribution')),
              h('span', { key: 'h', style: { fontSize: 11 } }, t('client.grouped_by_session_directory'))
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
            h('span', { key: 't' }, t('client.0_by_1', range.label, DIM_LABEL[by])),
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
          ? h('div', { key: 'missing', style: { fontSize: 11, color: C.muted, marginTop: 10 } }, t('client.unpriced_models_cost_excluded_0', range.missing.join('、')))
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
      useLanguage()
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

    /** Convert a value from the Host config response into the form's string-based draft. */
    function configDraftFromValues(values) {
      const source = values !== null && typeof values === 'object' ? values : {}
      const fromMs = (value, divisor, fallback) => {
        const number = Number(value)
        return Number.isFinite(number) ? String(Number((number / divisor).toFixed(4))) : String(fallback)
      }
      return {
        locale: source.locale === 'zh' || source.locale === 'en' ? source.locale : 'auto',
        autoUpdatePricing: source.autoUpdatePricing !== false,
        pricingSyncIntervalHours: fromMs(source.pricingSyncIntervalMs, 3600000, 24),
        cacheTtlSeconds: fromMs(source.cacheTtlMs, 1000, 60),
        maxSessions: Number.isFinite(Number(source.maxSessions)) ? String(source.maxSessions) : '200',
        pricingPath: typeof source.pricingPath === 'string' ? source.pricingPath : '',
        balancePath: typeof source.balancePath === 'string' ? source.balancePath : '',
        templatePath: typeof source.templatePath === 'string' ? source.templatePath : ''
      }
    }

    function configValuesMatch(values, expected) {
      if (values === null || values === undefined || expected === null || expected === undefined) return false
      for (const key of ['locale', 'autoUpdatePricing', 'pricingSyncIntervalMs', 'cacheTtlMs', 'maxSessions']) {
        if (values[key] !== expected[key]) return false
      }
      for (const key of ['pricingPath', 'balancePath', 'templatePath']) {
        if (String(values[key] ?? '') !== String(expected[key] ?? '')) return false
      }
      return true
    }

    async function requestConfig(init = {}) {
      const headers = Object.assign({ accept: 'application/json' }, init.headers ?? {})
      if (init.body !== undefined) headers['content-type'] = 'application/json'
      const response = await fetch(CONFIG_URL, Object.assign({}, init, { headers }))
      let data = null
      try {
        data = await response.json()
      } catch {
        data = null
      }
      if (!response.ok || data === null || data.ok !== true) {
        const error = new Error(data !== null && typeof data.error === 'string' ? data.error : `HTTP ${response.status}`)
        error.code = data?.code
        error.field = data?.field
        error.detail = data?.detail
        throw error
      }
      return data
    }

    async function waitForConfigValues(expected) {
      for (let attempt = 0; attempt < 12; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 300))
        try {
          const data = await requestConfig()
          if (configValuesMatch(data.values, expected)) return data
        } catch {
          /* the plugin may be in the middle of its hot reload */
        }
      }
      return null
    }

    function configErrorMessage(error, t) {
      if (error?.code === 'not-writable') return t('config.read_only')
      if (error?.code === 'invalid-field') {
        if (error.field === 'pricingSyncIntervalMs') return t('config.error_interval')
        if (error.field === 'cacheTtlMs') return t('config.error_cache')
        if (error.field === 'maxSessions') return t('config.error_sessions')
        if (error.field === 'pricingPath' || error.field === 'balancePath' || error.field === 'templatePath') return t('config.error_path')
        return t('config.error_invalid')
      }
      return t('config.save_failed', error?.message ?? String(error))
    }

    function configRequestFromDraft(draft, t) {
      const nextErrors = {}
      const readNumber = (value) => (typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN)
      const syncHours = readNumber(draft.pricingSyncIntervalHours)
      if (!Number.isFinite(syncHours) || syncHours < 0.1) nextErrors.pricingSyncIntervalMs = t('config.error_interval')
      const cacheSeconds = readNumber(draft.cacheTtlSeconds)
      if (!Number.isFinite(cacheSeconds) || cacheSeconds < 0) nextErrors.cacheTtlMs = t('config.error_cache')
      const maxSessions = readNumber(draft.maxSessions)
      if (!Number.isInteger(maxSessions) || maxSessions < 1 || maxSessions > 10000) nextErrors.maxSessions = t('config.error_sessions')
      for (const key of ['pricingPath', 'balancePath', 'templatePath']) {
        if (draft[key].length > 4096 || draft[key].includes('\0')) nextErrors[key] = t('config.error_path')
      }
      if (Object.keys(nextErrors).length > 0) return { errors: nextErrors, payload: null }
      return {
        errors: null,
        payload: {
          locale: draft.locale,
          autoUpdatePricing: draft.autoUpdatePricing === true,
          pricingSyncIntervalMs: Math.round(syncHours * 3600000),
          cacheTtlMs: Math.round(cacheSeconds * 1000),
          maxSessions,
          pricingPath: draft.pricingPath.trim(),
          balancePath: draft.balancePath.trim(),
          templatePath: draft.templatePath.trim()
        }
      }
    }

    /**
     * 可视化配置：读写走 Host 的 loopback 路由，由 configEditor 负责持久化与热重载。
     * 表单里的字符串先转回配置字段的毫秒/秒单位，再提交。
     */
    function ConfigPanel() {
      useLanguage()
      const [state, setState] = React.useState({
        status: 'loading', writable: false, values: null, defaults: null, offline: false, error: null
      })
      const [draft, setDraft] = React.useState(null)
      const [errors, setErrors] = React.useState({})
      const [notice, setNotice] = React.useState(null)
      const [busyAction, setBusyAction] = React.useState(null)
      const [resetArmed, setResetArmed] = React.useState(false)

      React.useEffect(() => {
        let cancelled = false
        requestConfig()
          .then((data) => {
            if (cancelled) return
            setState({
              status: 'ready',
              writable: data.writable === true,
              values: data.values,
              defaults: data.defaults,
              offline: data.offline === true,
              error: null
            })
            setDraft(configDraftFromValues(data.values))
          })
          .catch((error) => {
            if (!cancelled) {
              setState({
                status: 'error', writable: false, values: null, defaults: null, offline: false,
                error: error?.message ?? String(error)
              })
            }
          })
        return () => { cancelled = true }
      }, [])

      if (state.status === 'loading') {
        return h('section', { className: 'dtu-config' },
          h('div', { className: 'dtu-config-desc' }, t('config.loading')))
      }
      if (state.status === 'error') {
        return h('section', { className: 'dtu-config' }, [
          h('div', { key: 'head', className: 'dtu-config-head' },
            h('div', { className: 'dtu-config-title' }, t('config.title'))),
          h('div', { key: 'error', className: 'dtu-config-error', role: 'alert' }, t('config.load_failed', state.error))
        ])
      }
      if (draft === null) return null

      const readOnly = state.writable !== true
      const busy = busyAction !== null
      const disabled = readOnly || busy
      const dirty = JSON.stringify(draft) !== JSON.stringify(configDraftFromValues(state.values))
      const update = (key) => (event) => {
        const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value
        setDraft((previous) => ({ ...previous, [key]: value }))
        setErrors({})
        setNotice(null)
        setResetArmed(false)
      }

      const showSaved = async (messageKey, data) => {
        if (data?.values) {
          setState((previous) => ({ ...previous, values: data.values }))
          setDraft(configDraftFromValues(data.values))
        }
        // The Host's locale endpoint reads the newly applied plugin config; this
        // switches the mounted client UI without needing a page refresh.
        await initializeLocale()
        setNotice({ kind: 'success', text: t(messageKey) })
      }

      const applyServerFieldError = (error) => {
        if (error?.code !== 'invalid-field' || typeof error.field !== 'string' || error.field === '$') return false
        setErrors((previous) => ({ ...previous, [error.field]: configErrorMessage(error, t) }))
        setNotice({ kind: 'error', text: t('config.error_invalid') })
        try {
          globalThis.document?.getElementById(`dtu-config-${error.field}`)?.focus?.()
        } catch {
          /* the field may live inside a closed details element */
        }
        return true
      }

      const save = async () => {
        if (disabled || !dirty) return
        setResetArmed(false)
        const request = configRequestFromDraft(draft, t)
        if (request.errors !== null) {
          setErrors(request.errors)
          setNotice({ kind: 'error', text: t('config.error_invalid') })
          return
        }
        setBusyAction('save')
        setErrors({})
        setNotice(null)
        try {
          const data = await requestConfig({ method: 'POST', body: JSON.stringify(request.payload) })
          await showSaved('config.saved', data)
        } catch (error) {
          if (applyServerFieldError(error)) return
          const verified = error?.code === undefined || error?.code === 'save-failed'
            ? await waitForConfigValues(request.payload)
            : null
          if (verified !== null) await showSaved('config.saved', verified)
          else setNotice({ kind: 'error', text: configErrorMessage(error, t) })
        } finally {
          setBusyAction(null)
        }
      }

      const reset = async () => {
        if (disabled) return
        setResetArmed(false)
        setBusyAction('reset')
        setErrors({})
        setNotice(null)
        try {
          const data = await requestConfig({ method: 'POST', body: JSON.stringify({ reset: true }) })
          await showSaved('config.reset_done', data)
        } catch (error) {
          if (applyServerFieldError(error)) return
          const verified = error?.code === undefined || error?.code === 'save-failed'
            ? await waitForConfigValues(state.defaults)
            : null
          if (verified !== null) await showSaved('config.reset_done', verified)
          else setNotice({ kind: 'error', text: configErrorMessage(error, t) })
        } finally {
          setBusyAction(null)
        }
      }

      const invalid = (name) => (errors[name] ? 'true' : 'false')
      const describedBy = (name) => `dtu-config-${name}-hint${errors[name] ? ` dtu-config-${name}-error` : ''}`
      const errorLine = (name) => errors[name]
        ? h('div', { key: 'error', id: `dtu-config-${name}-error`, className: 'dtu-config-error', role: 'alert' }, errors[name])
        : null
      const numberField = (name, label, hint, draftKey, min, step) => h('div', {
        key: name,
        className: 'dtu-config-field',
        'data-invalid': invalid(name)
      }, [
        h('label', { key: 'label', className: 'dtu-config-label', htmlFor: `dtu-config-${name}` }, label),
        h('input', {
          key: 'control',
          id: `dtu-config-${name}`,
          className: 'dtu-input dtu-config-control',
          type: 'number',
          min,
          step,
          value: draft[draftKey],
          disabled,
          'aria-invalid': errors[name] ? 'true' : undefined,
          'aria-describedby': describedBy(name),
          onChange: update(draftKey)
        }),
        h('div', { key: 'hint', id: `dtu-config-${name}-hint`, className: 'dtu-config-hint' }, hint),
        errorLine(name)
      ])
      const pathField = (name, label, hint) => h('div', {
        key: name,
        className: 'dtu-config-field',
        'data-invalid': invalid(name)
      }, [
        h('label', { key: 'label', className: 'dtu-config-label', htmlFor: `dtu-config-${name}` }, label),
        h('input', {
          key: 'control',
          id: `dtu-config-${name}`,
          className: 'dtu-input dtu-config-control',
          type: 'text',
          value: draft[name],
          disabled,
          spellCheck: false,
          autoComplete: 'off',
          'aria-invalid': errors[name] ? 'true' : undefined,
          'aria-describedby': describedBy(name),
          onChange: update(name)
        }),
        h('div', { key: 'hint', id: `dtu-config-${name}-hint`, className: 'dtu-config-hint' }, hint),
        errorLine(name)
      ])

      const defaultHours = state.defaults === null ? 24 : state.defaults.pricingSyncIntervalMs / 3600000
      const defaultSeconds = state.defaults === null ? 60 : state.defaults.cacheTtlMs / 1000
      const defaultSessions = state.defaults === null ? 200 : state.defaults.maxSessions

      return h('section', { className: 'dtu-config', 'aria-busy': busy ? 'true' : 'false' }, [
        h('div', { key: 'head', className: 'dtu-config-head' }, [
          h('div', { key: 'title', className: 'dtu-config-title' }, t('config.title')),
          h('div', { key: 'desc', className: 'dtu-config-desc' }, t('config.description'))
        ]),
        readOnly
          ? h('div', { key: 'readonly', className: 'dtu-config-desc', role: 'note' }, t('config.read_only'))
          : null,
        state.offline
          ? h('div', { key: 'offline', className: 'dtu-config-desc', role: 'note' }, t('config.offline'))
          : null,
        h('div', { key: 'grid', className: 'dtu-config-grid' }, [
          h('div', { key: 'locale', className: 'dtu-config-field', 'data-invalid': invalid('locale') }, [
            h('label', { key: 'label', className: 'dtu-config-label', htmlFor: 'dtu-config-locale' }, t('config.language')),
            h('select', {
              key: 'control',
              id: 'dtu-config-locale',
              className: 'dtu-input dtu-config-control',
              value: draft.locale,
              disabled,
              'aria-invalid': errors.locale ? 'true' : undefined,
              'aria-describedby': describedBy('locale'),
              onChange: update('locale')
            }, [
              h('option', { key: 'auto', value: 'auto' }, t('config.language_auto')),
              h('option', { key: 'zh', value: 'zh' }, t('config.language_zh')),
              h('option', { key: 'en', value: 'en' }, t('config.language_en'))
            ]),
            h('div', { key: 'hint', id: 'dtu-config-locale-hint', className: 'dtu-config-hint' }, t('config.language_hint')),
            errorLine('locale')
          ]),
          h('div', { key: 'autoUpdatePricing', className: 'dtu-config-field', 'data-invalid': invalid('autoUpdatePricing') }, [
            h('label', { key: 'control', className: 'dtu-config-check', htmlFor: 'dtu-config-autoUpdatePricing' }, [
              h('input', {
                key: 'input',
                id: 'dtu-config-autoUpdatePricing',
                type: 'checkbox',
                checked: draft.autoUpdatePricing,
                disabled,
                'aria-invalid': errors.autoUpdatePricing ? 'true' : undefined,
                'aria-describedby': describedBy('autoUpdatePricing'),
                onChange: update('autoUpdatePricing')
              }),
              h('span', { key: 'text' }, t('config.auto_update'))
            ]),
            h('div', { key: 'hint', id: 'dtu-config-autoUpdatePricing-hint', className: 'dtu-config-hint' }, t('config.auto_update_hint')),
            errorLine('autoUpdatePricing')
          ]),
          numberField('pricingSyncIntervalMs', t('config.sync_interval'), t('config.sync_interval_hint', defaultHours), 'pricingSyncIntervalHours', '0.1', 'any'),
          numberField('cacheTtlMs', t('config.cache_ttl'), t('config.cache_ttl_hint', defaultSeconds), 'cacheTtlSeconds', '0', '1'),
          numberField('maxSessions', t('config.max_sessions'), t('config.max_sessions_hint', defaultSessions), 'maxSessions', '1', '1')
        ]),
        h('details', { key: 'advanced', className: 'dtu-config-advanced' }, [
          h('summary', { key: 'summary' }, t('config.advanced')),
          h('div', { key: 'paths', className: 'dtu-config-grid' }, [
            pathField('pricingPath', t('config.pricing_path'), t('config.pricing_path_hint')),
            pathField('balancePath', t('config.balance_path'), t('config.balance_path_hint')),
            pathField('templatePath', t('config.template_path'), t('config.template_path_hint'))
          ])
        ]),
        h('div', { key: 'actions', className: 'dtu-config-actions' }, [
          h('button', {
            key: 'save',
            type: 'button',
            className: 'dtu-btn',
            'data-primary': 'true',
            disabled: disabled || !dirty,
            onClick: save
          }, busyAction === 'save' ? t('config.saving') : t('config.save')),
          h('button', {
            key: 'reset',
            type: 'button',
            className: 'dtu-btn',
            disabled,
            onClick: () => {
              if (!resetArmed) setResetArmed(true)
              else reset()
            }
          }, busyAction === 'reset'
            ? t('config.resetting')
            : (resetArmed ? t('config.reset_confirm') : t('config.reset'))),
          h('span', {
            key: 'notice',
            className: 'dtu-config-status',
            'data-kind': notice?.kind,
            'aria-live': 'polite'
          }, notice?.text ?? '')
        ])
      ])
    }

    /** 设置页外壳：先挂组件样式，再渲染同一份 Dashboard。 */
    function SettingsPage(props) {
      return h('div', null, [
        h(PluginStyles, { key: 'style' }),
        h(ConfigPanel, { key: 'config' }),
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
      initializeLocale()
      layoutService = resolveLayout()

      try {
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'llm-token-usage',
          order: 41,
          label: () => t('client.llm_token_usage')
        }, SettingsPage))
      } catch (error) {
        console.error(t('client.settings_registration_failed'), error)
      }

      // 左侧栏：图标 + 同名主面板（点图标即在中栏打开展示）
      try {
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'llm-token-usage',
          order: 20,
          label: () => t('client.token_usage')
        }, SidebarIcon))
      } catch (error) {
        console.error(t('client.sidebar_registration_failed'), error)
      }

      try {
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'llm-token-usage'
        }, UsagePage))
      } catch (error) {
        console.error(t('client.main_panel_registration_failed'), error)
      }

      // 会话头部：本会话花费 + 估算余额（原插件 hooks 的「本会话花费 ｜ 余额」）
      try {
        ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities',
          id: 'llm-token-usage-session-cost',
          order: 5
        }, SessionCostPill))
      } catch (error) {
        console.error(t('client.session_cost_pill_registration_failed'), error)
      }

      // 状态栏精简显示：composer 下方的环境状态行
      try {
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'llm-token-usage-status',
          order: 2
        }, SessionUsageStatus))
      } catch (error) {
        console.error(t('client.status_bar_registration_failed'), error)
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
      console.error(t('client.panel_registry_attachment_failed'), error)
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
    exports.ConfigPanel = ConfigPanel
    exports.configDraftFromValues = configDraftFromValues
    exports.configValuesMatch = configValuesMatch
    exports.configRequestFromDraft = configRequestFromDraft
    return module.exports
  }
})
