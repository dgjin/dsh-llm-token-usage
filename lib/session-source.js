import { t } from './i18n.js'
/**
 * 会话用量采集器 —— 通过 harness 自身的 `sessionQuery` 服务读取，客户端无关。
 *
 * 不读任何产品的私有数据库、不依赖文件布局：只要能提供 `ctx.sessionQuery`
 * 的 DSH 部署，本插件就能统计它自身的 token 用量。每条模型调用
 * （`assistant/message` 事件）自带 usage 与所属 provider/model，因此按天、按
 * 模型、按工作区、按会话的聚合都是**逐轮精确**的。
 */
import { recordsFromEvents } from './analytics.js'

const DEFAULT_MAX_SESSIONS = 200

/**
 * 采集本部署全部会话的用量记录。
 *
 * 单个会话读取失败（例如旧格式日志无法重放）不会中断整体采集，而是被隔离并
 * 计入 `failed`，由调用方如实报告覆盖缺口。
 *
 * @returns {{ records, sessions: number, read: number, failed: Array<{id, reason}>, truncated: boolean }}
 */
export async function collectUsage(sessionQuery, options = {}) {
  const logger = options.logger
  const maxSessions = Number.isFinite(options.maxSessions) && options.maxSessions > 0 ? options.maxSessions : DEFAULT_MAX_SESSIONS
  const signal = options.signal

  const listed = await sessionQuery.listSessions(signal)
  const ordered = [...listed].sort((left, right) => (Number(right.header?.createdAt) || 0) - (Number(left.header?.createdAt) || 0))
  const selected = ordered.slice(0, maxSessions)

  const records = []
  const failed = []
  for (const record of selected) {
    const id = record.header?.id
    if (id === undefined || id === null) continue
    try {
      const snapshot = await sessionQuery.readSession(id)
      let title = null
      try {
        const snapshotTitle = await sessionQuery.readTitle(id, signal)
        title = snapshotTitle?.title ?? null
      } catch {
        /* 标题读取失败不影响用量统计 */
      }
      records.push(...recordsFromEvents(snapshot.session, snapshot.events, title))
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      failed.push({ id: String(id), reason })
      logger?.warn?.(t('session-source.llm_token_usage_skipped_session_0_1', id, reason))
    }
  }

  return {
    records,
    sessions: ordered.length,
    read: selected.length - failed.length,
    failed,
    truncated: ordered.length > selected.length
  }
}
