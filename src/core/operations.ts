/**
 * 函数式 API —— 不依赖类实例，直接对原始输入做高精度运算。
 * 所有函数均返回新的 Decimal，绝不修改入参。
 */
import { Decimal, toDecimal, type DecimalInput, type DecimalOptions, type RoundingMode } from './decimal'

export function add(a: DecimalInput, b: DecimalInput, opts?: DecimalOptions): Decimal {
  return toDecimal(a).add(b, opts)
}

export function sub(a: DecimalInput, b: DecimalInput, opts?: DecimalOptions): Decimal {
  return toDecimal(a).sub(b, opts)
}

export function mul(a: DecimalInput, b: DecimalInput): Decimal {
  return toDecimal(a).mul(b)
}

export function div(a: DecimalInput, b: DecimalInput, opts?: DecimalOptions): Decimal {
  return toDecimal(a).div(b, opts)
}

export function mod(a: DecimalInput, b: DecimalInput): Decimal {
  return toDecimal(a).mod(b)
}

export function pow(a: DecimalInput, exp: number): Decimal {
  return toDecimal(a).pow(exp)
}

export function abs(a: DecimalInput): Decimal {
  return toDecimal(a).abs()
}

export function neg(a: DecimalInput): Decimal {
  return toDecimal(a).neg()
}

export function round(a: DecimalInput, scale?: number, rounding?: RoundingMode): Decimal {
  return toDecimal(a).round(scale, rounding)
}

export function cmp(a: DecimalInput, b: DecimalInput): -1 | 0 | 1 {
  return toDecimal(a).cmp(b)
}

export function max(list: DecimalInput[]): Decimal {
  if (list.length === 0) throw new Error('max: 列表不能为空')
  let best = toDecimal(list[0])
  for (let i = 1; i < list.length; i++) {
    const cur = toDecimal(list[i])
    if (cur.gt(best)) best = cur
  }
  return best
}

export function min(list: DecimalInput[]): Decimal {
  if (list.length === 0) throw new Error('min: 列表不能为空')
  let best = toDecimal(list[0])
  for (let i = 1; i < list.length; i++) {
    const cur = toDecimal(list[i])
    if (cur.lt(best)) best = cur
  }
  return best
}

/** 求和（高精度累加，避免逐项浮点误差） */
export function sum(list: DecimalInput[], opts?: DecimalOptions): Decimal {
  return list.reduce<Decimal>((acc, cur) => acc.add(cur, opts), new Decimal(0))
}

/** 平均值（sum / count，可配置精度） */
export function avg(list: DecimalInput[], opts?: DecimalOptions): Decimal {
  if (list.length === 0) throw new Error('avg: 列表不能为空')
  return sum(list, opts).div(list.length, opts)
}

/** 将数组按指定小数位与舍入模式四舍五入 */
export function roundList(list: DecimalInput[], scale: number, rounding: RoundingMode = 'ROUND_HALF_UP'): Decimal[] {
  return list.map((v) => toDecimal(v).round(scale, rounding))
}

/**
 * 复合计算构建器：链式调用，最终通过 .value 取得 Decimal。
 * 适合在模板 / 组合式 API 中做可读的金额计算。
 */
export class Calculate {
  private current: Decimal

  constructor(initial: DecimalInput = 0) {
    this.current = toDecimal(initial)
  }

  set(v: DecimalInput): this {
    this.current = toDecimal(v)
    return this
  }

  add(v: DecimalInput, opts?: DecimalOptions): this {
    this.current = this.current.add(v, opts)
    return this
  }

  sub(v: DecimalInput, opts?: DecimalOptions): this {
    this.current = this.current.sub(v, opts)
    return this
  }

  mul(v: DecimalInput): this {
    this.current = this.current.mul(v)
    return this
  }

  div(v: DecimalInput, opts?: DecimalOptions): this {
    this.current = this.current.div(v, opts)
    return this
  }

  round(scale?: number, rounding?: RoundingMode): this {
    this.current = this.current.round(scale, rounding)
    return this
  }

  get value(): Decimal {
    return this.current
  }

  toFixed(dp?: number): string {
    return this.current.toFixed(dp)
  }

  toNumber(): number {
    return this.current.toNumber()
  }
}

/** 便捷工厂 */
export function calculate(initial: DecimalInput = 0): Calculate {
  return new Calculate(initial)
}
