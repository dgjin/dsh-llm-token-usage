/** Shared locale resolution. Request-scoped language avoids cross-request leaks. */
import { AsyncLocalStorage } from 'node:async_hooks'
import { readFileSync } from 'node:fs'

const catalogs = Object.fromEntries(['zh', 'en'].map(locale => [
  locale, JSON.parse(readFileSync(new URL(`../locale/${locale}.json`, import.meta.url), 'utf8')).messages
]))
const scope = new AsyncLocalStorage()

// DSH/browser variants (en-US, zh-CN, zh_Hans, etc.) use the base language.
export function normalizeLocale(value) {
  if (typeof value !== 'string') return null
  const base = value.trim().toLowerCase().split(/[-_]/)[0]
  return base === 'en' || base === 'zh' ? base : null
}
export function resolveLocale(config, host) {
  return normalizeLocale(config) ?? normalizeLocale(host) ?? 'zh'
}
export function contextLocale(ctx) {
  // The service is optional; older Host/Client runtimes may not expose it.
  try {
    const service = ctx?.get?.('locale') ?? ctx?.locale
    return normalizeLocale(typeof service === 'string' ? service : service?.locale ?? service?.language)
  } catch {
    return null
  }
}
export const currentLocale = () => scope.getStore() ?? 'zh'
export const withLocale = (locale, fn) => scope.run(resolveLocale(locale), fn)

export function translate(locale, key, ...args) {
  const lang = resolveLocale(locale)
  const text = Object.hasOwn(catalogs[lang], key) ? catalogs[lang][key]
    : Object.hasOwn(catalogs.zh, key) ? catalogs.zh[key] : key
  return text.replace(/\{(\d+)\}/g, (placeholder, index) => Number(index) < args.length ? String(args[index]) : placeholder)
}
export function t(key, ...args) {
  return translate(currentLocale(), key, ...args)
}

export function messagesFor(locale, keys) {
  return Object.fromEntries(keys.map(key => [key, translate(locale, key)]))
}
