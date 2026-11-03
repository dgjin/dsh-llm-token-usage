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
  if (!template.includes('__DATA__')) throw new Error(`仪表盘模板缺少 __DATA__ 占位符：${templatePath}`)
  const json = JSON.stringify(payload).replaceAll('</', '<\\/')
  return template.replaceAll('__DATA__', () => json)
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
