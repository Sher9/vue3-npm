/**
 * Vue3 组合式 API —— 高精度、响应式的金额 / 计算状态。
 *
 * 适用于表单金额输入、实时利息计算、对账汇总等需要保证精度且保持响应式的场景。
 */
import { ref, computed, toValue, isRef, type Ref, type MaybeRefOrGetter, type ComputedRef } from 'vue'
import { Decimal, toDecimal, type DecimalInput, type DecimalOptions, type RoundingMode } from '../core/decimal'

export interface UseCalculateReturn {
  /** 当前高精度值（Decimal 实例） */
  decimal: ComputedRef<Decimal>
  /** 当前值的字符串形式（最简小数位） */
  string: ComputedRef<string>
  /** 设置新值 */
  set: (v: DecimalInput) => void
  /** 加法 */
  add: (v: DecimalInput) => void
  /** 减法 */
  sub: (v: DecimalInput) => void
  /** 乘法 */
  mul: (v: DecimalInput) => void
  /** 除法（带精度/舍入配置） */
  div: (v: DecimalInput, opts?: DecimalOptions) => void
  /** 舍入到指定小数位 */
  round: (scale?: number, rounding?: RoundingMode) => void
  /** 格式化输出固定小数位 */
  toFixed: (dp?: number) => string
  /** 转为 number */
  toNumber: () => number
}

/**
 * 创建一个响应式高精度计算单元。
 * @param initial 初始值（可为 ref / getter / 原始值）
 * @param options 默认精度与舍入模式，作用于除法与舍入
 */
export function useCalculate(
  initial: MaybeRefOrGetter<DecimalInput> = 0,
  options: DecimalOptions = {},
): UseCalculateReturn {
  const source: Ref<DecimalInput> = isRef(initial)
    ? (initial as Ref<DecimalInput>)
    : ref(initial) as Ref<DecimalInput>

  const decimal = computed(() => toDecimal(toValue(source)))

  const set = (v: DecimalInput) => {
    source.value = v
  }

  const add = (v: DecimalInput) => {
    source.value = decimal.value.add(v, options).toString()
    return api
  }

  const sub = (v: DecimalInput) => {
    source.value = decimal.value.sub(v, options).toString()
    return api
  }

  const mul = (v: DecimalInput) => {
    source.value = decimal.value.mul(v).toString()
    return api
  }

  const div = (v: DecimalInput, opts?: DecimalOptions) => {
    source.value = decimal.value.div(v, { ...options, ...opts }).toString()
    return api
  }

  const round = (scale?: number, rounding?: RoundingMode) => {
    source.value = decimal.value.round(scale, rounding).toString()
    return api
  }

  const toFixed = (dp?: number) => decimal.value.toFixed(dp)

  const toNumber = () => decimal.value.toNumber()

  const string = computed(() => decimal.value.toString())

  const api: UseCalculateReturn = {
    decimal,
    string,
    set,
    add,
    sub,
    mul,
    div,
    round,
    toFixed,
    toNumber,
  }

  return api
}

export interface UseMoneyInputOptions extends DecimalOptions {
  /** 展示小数位，默认 2 */
  decimals?: number
  /** 货币符号，默认 '¥' */
  symbol?: string
  /** 是否开启千分位，默认 true */
  thousands?: boolean
}

/**
 * 金额输入双向绑定辅助：在「用户输入字符串」与「高精度 Decimal」之间架桥。
 * 提供 v-model 友好的 ref 与格式化后的展示字符串。
 */
export function useMoney(
  initial: MaybeRefOrGetter<DecimalInput> = 0,
  options: UseMoneyInputOptions = {},
) {
  const { decimals = 2, symbol = '¥', thousands = true, ...calcOptions } = options
  const calc = useCalculate(initial, calcOptions)

  /** 内部存储原始高精度值 */
  const value = computed(() => calc.decimal.value)

  /** 用于输入框双向绑定的字符串（无格式化，便于编辑） */
  const model = computed({
    get: () => calc.string.value,
    set: (v: string) => calc.set(v),
  })

  /** 展示用格式化字符串，如 ¥1,234.56 */
  const display = computed(() =>
    formatForDisplay(calc.decimal.value, decimals, symbol, thousands),
  )

  return {
    value,
    model,
    display,
    add: calc.add,
    sub: calc.sub,
    mul: calc.mul,
    div: calc.div,
    round: calc.round,
    toNumber: calc.toNumber,
  }
}

function formatForDisplay(d: Decimal, decimals: number, symbol: string, thousands: boolean): string {
  const rounded = d.round(decimals)
  const negative = rounded.value < 0n
  const fixed = rounded.toFixed(decimals)
  const dotIndex = fixed.indexOf('.')
  const intPart = dotIndex === -1 ? fixed : fixed.slice(0, dotIndex)
  const fracPart = dotIndex === -1 ? '' : fixed.slice(dotIndex + 1)
  const absInt = intPart.replace(/^-/, '')
  const grouped = thousands ? absInt.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : absInt
  return `${negative ? '-' : ''}${symbol}${grouped}${fracPart ? '.' + fracPart : ''}`
}
