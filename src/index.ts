/**
 * vue3-calculate —— 金融级高精度计算库（Vue3 + TypeScript + Vite 库模式）
 *
 * 核心能力：
 *  - 基于 BigInt 的 Decimal，彻底规避 IEEE-754 浮点精度丢失
 *  - 函数式 API：add / sub / mul / div / sum / avg / max / min ...
 *  - 链式构建器 Calculate
 *  - Vue3 组合式 API：useCalculate / useMoney（响应式、精度安全）
 *  - 金融格式化：formatMoney / formatPercent
 *
 * @example
 * ```ts
 * import { add, div, formatMoney, useCalculate } from 'vue3-calculate'
 *
 * add('0.1', '0.2').toFixed() // "0.3"
 * div('1', '3', { precision: 4 }).toFixed() // "0.3333"
 * ```
 */

// 核心类与类型
export {
  Decimal,
  toDecimal,
  type DecimalInput,
  type DecimalOptions,
  type RoundingMode,
} from './core/decimal'

// 函数式 API
export {
  add,
  sub,
  mul,
  div,
  mod,
  pow,
  abs,
  neg,
  round,
  cmp,
  max,
  min,
  sum,
  avg,
  roundList,
  Calculate,
  calculate,
} from './core/operations'

// 格式化工具
export {
  formatMoney,
  parseMoney,
  formatPercent,
  type MoneyFormatOptions,
} from './utils/format'

// Vue3 组合式 API
export {
  useCalculate,
  useMoney,
  type UseCalculateReturn,
  type UseMoneyInputOptions,
} from './composables/useCalculate'

// 版本号
export const version = '0.1.0'
