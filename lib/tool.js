import { t } from './i18n.js'
/**
 * 极小的工具定义构造器（不依赖任何 harness 包）。
 *
 * 插件安装到 profile 后，裸导入 `@deepseek-ai/dsh-tools` 会解析到**另一个**安装
 * 版本（profiles/node_modules 下的全局 CLI 安装），跨版本复用 `defineTool` 既有
 * 兼容风险，也让插件在缺少该包时无法激活。工具定义的线上形态其实只是
 * `{ name, description, parameters(JSON Schema), output, execute }`，这里直接产出
 * 这一形态：注册表负责把参数 schema 投影给模型并在分发前校验。
 *
 * 支持的参数声明与 DSH 的 schema DSL 同形：
 *   { type:'string'|'number'|'integer'|'boolean'|'null'|'json', required?, description?, enum?, items?, properties? }
 */

const SCALARS = new Set(['string', 'number', 'integer', 'boolean', 'null', 'json'])

function toSchema(spec) {
  if (spec === null || typeof spec !== 'object' || Array.isArray(spec)) {
    throw new Error(t('tool.tool_parameter_declaration_must_be_an_object'))
  }
  const schema = {}
  if (spec.type === 'json') {
    // `json` 是 DSL 的任意 JSON 值；线上用空 schema 表达。
    if (spec.description !== undefined) schema.description = String(spec.description)
    return schema
  }
  if (spec.type === 'object') {
    const nested = toParameterSchema(spec.properties)
    schema.type = 'object'
    schema.properties = nested.properties
    schema.additionalProperties = false
    if (nested.required !== undefined) schema.required = nested.required
    if (spec.description !== undefined) schema.description = String(spec.description)
    return schema
  }
  if (!SCALARS.has(spec.type)) throw new Error(t('tool.unsupported_parameter_type_0', String(spec.type)))
  schema.type = spec.type
  if (spec.description !== undefined) schema.description = String(spec.description)
  if (Array.isArray(spec.enum)) schema.enum = [...spec.enum]
  if (spec.type === 'array') {
    schema.items = spec.items === undefined ? {} : toSchema(spec.items)
  }
  return schema
}

/** 把 `{ name: spec }` 转成模型可见的参数 JSON Schema（对象根）。 */
export function toParameterSchema(parameters) {
  const properties = {}
  const required = []
  for (const [key, spec] of Object.entries(parameters ?? {})) {
    const schema = toSchema(spec)
    if (spec.required === true) required.push(key)
    properties[key] = schema
  }
  const result = { type: 'object', properties, additionalProperties: false }
  if (required.length > 0) result.required = required
  return result
}

/**
 * 构造一个工具定义。
 * @param options.name        模型可见的工具名
 * @param options.description 模型可见的说明
 * @param options.parameters  参数声明
 * @param options.output      `{ schema, render(args, value) }`
 * @param options.execute     `(args, exec) => Promise<value>`
 * @param options.presentCall 可选的卡片提示
 */
export function defineSimpleTool(options) {
  const definition = {
    name: options.name,
    description: options.description,
    parameters: toParameterSchema(options.parameters),
    output: {
      schema: options.output.schema,
      render(args, value) {
        return options.output.render(args, value)
      }
    },
    async execute(args, exec) {
      return options.execute(args, exec)
    }
  }
  if (typeof options.presentCall === 'function') {
    definition.presentCall = (args) => {
      try {
        return options.presentCall(args)
      } catch {
        return undefined
      }
    }
  }
  return definition
}
