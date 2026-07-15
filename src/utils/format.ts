/**
 * 金融场景常用的格式化工具。
 */
import { Decimal, toDecimal, type DecimalInput, type RoundingMode } from '../core/decimal'

export interface MoneyFormatOptions {
  /** 小数位，默认 2 */
  decimals?: number
  /** 千分位分隔符，默认 ','；传空字符串可关闭 */
  thousandsSeparator?: string
  /** 小数点符号，默认 '.' */
  decimalSeparator?: string
  /** 货币符号，如 '¥' '＄' '$'，置于最前 */
  symbol?: string
  /** 舍入模式，默认 ROUND_HALF_UP */
  rounding?: RoundingMode
}

/**
 * 将金额格式化为带千分位与货币符号的字符串。
 * 先按指定小数位高精度舍入，再做展示格式化，避免 0.1+0.2 显示为 0.30000000000000004。
 */
export function formatMoney(input: DecimalInput, options: MoneyFormatOptions = {}): string {
  const {
    decimals = 2,
    thousandsSeparator = ',',
    decimalSeparator = '.',
    symbol = '',
    rounding = 'ROUND_HALF_UP',
  } = options

  const d = toDecimal(input).round(decimals, rounding)
  const negative = d.value < 0n
  const fixed = d.toFixed(decimals)

  // 拆分整数与小数部（toFixed 已保证长度）
  const dotIndex = fixed.indexOf('.')
  const intPart = dotIndex === -1 ? fixed : fixed.slice(0, dotIndex)
  const fracPart = dotIndex === -1 ? '' : fixed.slice(dotIndex + 1)

  const sign = negative ? '-' : ''
  const absInt = intPart.replace(/^-/, '')

  let grouped = absInt
  if (thousandsSeparator) {
    grouped = absInt.replace(/\B(?=(\d{3})+(?!\d))/g, thousandsSeparator)
  }

  const withFrac = fracPart ? grouped + decimalSeparator + fracPart : grouped
  return `${sign}${symbol}${withFrac}`
}

/** 解析带符号 / 千分位的金额字符串为 Decimal（去除展示符号） */
export function parseMoney(text: string): Decimal {
  const cleaned = text.replace(/[^0-9.\-]/g, '')
  return new Decimal(cleaned)
}

/** 百分比展示：将 0.1234 展示为 "12.34%"（先乘 100 再格式化） */
export function formatPercent(input: DecimalInput, decimals = 2, rounding: RoundingMode = 'ROUND_HALF_UP'): string {
  const pct = toDecimal(input).mul(100).round(decimals, rounding)
  return `${pct.toFixed(decimals)}%`
}
