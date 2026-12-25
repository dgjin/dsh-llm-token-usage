import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Script } from 'node:vm'
import { setTimeout } from 'node:timers/promises'
import { normalizeLocale, resolveLocale, translate, withLocale, t, currentLocale } from '../lib/i18n.js'
import { buildDashboardPayload, renderMarkdown } from '../lib/analytics.js'
import { renderDashboardHtml } from '../lib/dashboard.js'

const zh = JSON.parse(readFileSync(new URL('../locale/zh.json', import.meta.url), 'utf8'))
const en = JSON.parse(readFileSync(new URL('../locale/en.json', import.meta.url), 'utf8'))
assert.deepEqual(Object.keys(en.messages).sort(), Object.keys(zh.messages).sort())
const placeholders = text => [...text.matchAll(/\{\d+\}/g)].map(x => x[0]).sort()
for (const key of Object.keys(zh.messages)) {
  assert.ok(en.messages[key].trim(), key)
  assert.deepEqual(placeholders(en.messages[key]), placeholders(zh.messages[key]), key)
}
assert.equal(normalizeLocale('EN-us'), 'en')
assert.equal(normalizeLocale('zh_Hans'), 'zh')
assert.equal(resolveLocale('en', 'zh'), 'en')
assert.equal(resolveLocale('auto', 'en-US'), 'en')
assert.equal(resolveLocale('auto', 'fr-FR'), 'zh')
assert.equal(translate('en', 'analytics.last_0_days', 10), 'Last 10 days')
assert.equal(translate('fr', 'analytics.last_0_days', 10), '近 10 天')
assert.equal(translate('en', 'missing.key'), 'missing.key')
const outputs = await Promise.all([
  withLocale('en', async () => { await setTimeout(5); return t('analytics.last_0_days', 7) }),
  withLocale('zh', async () => { await setTimeout(1); return t('analytics.last_0_days', 7) })
])
assert.deepEqual(outputs, ['Last 7 days', '近 7 天'])
assert.equal(currentLocale(), 'zh')
const pricing = { currency: 'CNY', models: {}, version: 'test' }
const now = Date.now()
for (const lang of ['zh', 'en']) withLocale(lang, () => {
  const payload = buildDashboardPayload([], pricing, now)
  const expected = lang === 'en' ? 'Last 7 days' : '近 7 天'
  assert.equal(payload.ranges[0].label, expected)
  assert.ok(renderMarkdown({ by: 'day', rows: [], missing: [], currency: 'CNY', rangeLabel: expected }).includes(expected))
  const html = renderDashboardHtml({ ...payload, untrusted: '</script>__I18N_analytics.date__' })
  assert.ok(html.includes(lang === 'en' ? '<html lang="en">' : '<html lang="zh-CN">'))
  assert.ok(html.includes(lang === 'en' ? '<title>LLM Token Usage</title>' : '<title>LLM Token 用量</title>'))
  assert.ok(html.includes('<\\/script>__I18N_analytics.date__'))
  assert.ok(!html.includes('__LOCALE_MESSAGES__'))
  new Script(html.match(/<script>([\s\S]*?)<\/script>/)[1])
})
console.log(`i18n: ${Object.keys(zh.messages).length} bilingual keys, interpolation, fallback, concurrent scopes and HTML exports passed`)
