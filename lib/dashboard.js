import { t, currentLocale, messagesFor } from './i18n.js'
/**
 * 自包含 HTML 仪表盘生成器。
 *
 * 把聚合结果内联进模板的 __DATA__ 占位符，产出无外部依赖、双击即开的单文件
 * HTML。模板沿用原插件作者的原件，仅替换了标题与副标题文案。
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildDashboardPayload } from './analytics.js'

export const DEFAULT_TEMPLATE_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'dashboard-template.html')

/** 把 payload 内联进模板；`</` 转义避免提前闭合 script 标签。 */
export function renderDashboardHtml(payload, templatePath = DEFAULT_TEMPLATE_PATH) {
  const template = readFileSync(templatePath, 'utf8')
  if (!template.includes('__DATA__')) throw new Error(t('dashboard.dashboard_template_missing_data_placeholder_0', templatePath))
  const json = JSON.stringify(payload).replaceAll('</', '<\\/')
  const keys = [...new Set([...template.matchAll(/\bt\('([^']+)'/g)].map(match => match[1]))]
  const messages = JSON.stringify(messagesFor(currentLocale(), keys)).replaceAll('</', '<\\/')
  const esc = value => String(value).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  // Substitute template tokens before data, so user-provided strings are never reinterpreted.
  const localized = template
    .replaceAll('__LOCALE_LANG__', () => currentLocale() === 'en' ? 'en' : 'zh-CN')
    .replaceAll(/__I18N_([a-z0-9_.]+)__/g, (_, key) => esc(t(key)))
    .replaceAll('__LOCALE_MESSAGES__', () => messages)
  return localized.replaceAll('__DATA__', () => json)
}

/**
 * 生成仪表盘。
 * @param options.records 已归一化的用量记录
 * @param options.pricing loadPricing() 的返回值
 */
export function generateDashboard(options = {}) {
  const pricing = options.pricing ?? { models: {}, currency: 'CNY', version: null }
  const payload = buildDashboardPayload(options.records ?? [], pricing, options.now)
  return { html: renderDashboardHtml(payload, options.templatePath ?? DEFAULT_TEMPLATE_PATH), payload }
}
