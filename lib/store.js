/**
 * 运行时可写数据的位置。
 *
 * 包内的 assets/pricing.json 只作为**种子/基线**：首次使用时复制一份到用户
 * 数据目录，之后价格表更新、备份与节流状态都落在那里。这样插件升级或重装
 * （pnpm 会重建 node_modules）不会把已更新的价格表冲回旧版本，也不会往包内
 * 写运行时状态。若用户目录不可写，则退化为只读使用包内种子。
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const SEED_PRICING_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'pricing.json')

/** 用户数据目录里价表的结构版本；不匹配历史版本时自动备份并重新播种。 */
export const PRICING_SCHEMA = 2

/** 用户数据根：优先 DSH_HOME，其次 ~/.dsh。 */
export function dataRoot(env = process.env) {
  const configured = typeof env.DSH_HOME === 'string' && env.DSH_HOME.trim() !== '' ? env.DSH_HOME.trim() : null
  return join(configured ?? join(homedir(), '.dsh'), 'llm-token-usage')
}

/** 改名前的数据目录名；旧目录存在且新目录尚未建立时迁移，避免丢掉已更新的价格表。 */
const LEGACY_DIR_NAME = 'qoder-token-usage'

function migrateLegacyRoot(root, env = process.env) {
  const configured = typeof env.DSH_HOME === 'string' && env.DSH_HOME.trim() !== '' ? env.DSH_HOME.trim() : null
  const legacy = join(configured ?? join(homedir(), '.dsh'), LEGACY_DIR_NAME)
  if (legacy === root || !existsSync(legacy)) return
  try {
    if (existsSync(root)) {
      if (!existsSync(join(root, 'pricing.json')) && existsSync(join(legacy, 'pricing.json'))) {
        copyFileSync(join(legacy, 'pricing.json'), join(root, 'pricing.json'))
      }
      return
    }
    renameSync(legacy, root)
  } catch {
    /* 迁移失败不影响使用：下面会按种子重新建立 */
  }
}

/**
 * 解析实际使用的价格表路径。
 * @returns {{ path: string, seeded: boolean, writable: boolean, root: string }}
 */
export function resolvePricingPath(options = {}, env = process.env) {
  if (typeof options.pricingPath === 'string' && options.pricingPath.trim() !== '') {
    return { path: options.pricingPath.trim(), seeded: false, writable: true, root: dirname(options.pricingPath.trim()) }
  }
  const root = dataRoot(env)
  const target = join(root, 'pricing.json')
  try {
    migrateLegacyRoot(root, env)
    mkdirSync(root, { recursive: true })
    if (!existsSync(target)) {
      seed(target)
      return { path: target, seeded: true, migrated: false, writable: true, root }
    }
    // 结构版本不匹配（例如从按客户端口径的旧版价表升上来）：
    // 先备份用户文件，再用包内种子重建，避免"文件存在就永不更新"导致费用算不出来。
    const migrated = migrateSchema(target)
    return { path: target, seeded: false, migrated, writable: true, root }
  } catch {
    return { path: SEED_PRICING_PATH, seeded: false, migrated: false, writable: false, root }
  }
}

function seed(target) {
  if (existsSync(SEED_PRICING_PATH)) copyFileSync(SEED_PRICING_PATH, target)
  else writeFileSync(target, '{}\n', 'utf8')
}

/** 返回是否发生了结构迁移。读不出来的文件也算迁移（备份后重建）。 */
function migrateSchema(target) {
  let current = null
  try {
    current = JSON.parse(readFileSync(target, 'utf8'))
  } catch {
    current = null
  }
  if (current !== null && current._schema === PRICING_SCHEMA) return false
  const backup = `${target}.pre-v${PRICING_SCHEMA}-${Date.now()}.bak`
  try {
    renameSync(target, backup)
  } catch {
    /* 备份失败时仍继续重建：种子可随时从包内恢复 */
  }
  seed(target)
  return true
}
