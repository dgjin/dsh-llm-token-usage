/** Generate the classic-script client catalog from the canonical locale JSONs.
 * The DSH ModuleLoader cannot import Node modules or JSON ESM directly.
 * Run after changing client translation keys or locale resources.
 */
import { readFileSync, writeFileSync } from 'node:fs'
const file = new URL('../lib/client.js', import.meta.url)
const code = readFileSync(file, 'utf8')
const marker = /    \/\* BEGIN GENERATED LOCALE \*\/[\s\S]*?    \/\* END GENERATED LOCALE \*\//
if (!marker.test(code)) throw new Error('Client catalog markers are missing')
const source = code.replace(marker, '')
const keys = [...new Set([...source.matchAll(/\bt\('([^']+)'/g)].map(m => m[1]))].sort()
const catalogs = Object.fromEntries(['zh', 'en'].map(lang => {
  const { messages } = JSON.parse(readFileSync(new URL(`../locale/${lang}.json`, import.meta.url), 'utf8'))
  return [lang, Object.fromEntries(keys.map(key => {
    if (!Object.hasOwn(messages, key)) throw new Error(`Missing ${lang} translation: ${key}`)
    return [key, messages[key]]
  }))]
}))
const generated = '    /* BEGIN GENERATED LOCALE */\n    const catalogs = ' + JSON.stringify(catalogs, null, 2).replaceAll('\n', '\n    ') + '\n    /* END GENERATED LOCALE */'
const next = code.replace(marker, () => generated)
if (process.argv.includes('--check')) {
  if (code !== next) throw new Error('Generated client locale is stale')
} else writeFileSync(file, next)
