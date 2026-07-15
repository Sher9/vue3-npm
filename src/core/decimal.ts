/**
 * Decimal —— 基于 BigInt 的任意精度十进制数。
 *
 * 设计目标：彻底消除 JavaScript 浮点数（IEEE-754）在金融 / 大数据场景下的
 * 精度丢失问题，例如 0.1 + 0.2 !== 0.3。
 *
 * 内部以「缩放后的整数 value」+「小数位数 scale」表示一个数：
 *   realValue = value / 10^scale
 * 所有运算均在数学层面保持精确，仅在除法运算时可按指定精度与舍入模式截断。
 */

/** 舍入模式 */
export type RoundingMode =
  /** 四舍五入（半向上，远离零） */
  | 'ROUND_HALF_UP'
  /** 银行家舍入（四舍六入五成双，向最近的偶数舍入） */
  | 'ROUND_HALF_EVEN'
  /** 远离零方向舍入（只要有余数的绝对值就进位） */
  | 'ROUND_UP'
  /** 趋向零方向截断（直接舍去余数） */
  | 'ROUND_DOWN'
  /** 趋向正无穷（向上） */
  | 'ROUND_CEIL'
  /** 趋向负无穷（向下） */
  | 'ROUND_FLOOR'

/** 运算配置 */
export interface DecimalOptions {
  /** 除法运算保留的小数位数，默认 20 */
  precision?: number
  /** 舍入模式，默认 ROUND_HALF_UP */
  rounding?: RoundingMode
}

/** 可作为 Decimal 构造输入的原始类型 */
export type DecimalInput = Decimal | string | number | bigint

interface Parsed {
  value: bigint
  scale: number
}

/** 解析十进制字符串，支持负号、小数与科学计数法 */
function parseDecimalString(str: string): Parsed {
  str = str.trim()
  if (str === '' || str === '-' || str === '+') {
    throw new Error(`Decimal: 无法解析空或非数字字符串 "${str}"`)
  }

  let negative = false
  if (str[0] === '-') {
    negative = true
    str = str.slice(1)
  } else if (str[0] === '+') {
    str = str.slice(1)
  }

  let exponent = 0
  const eIndex = str.toLowerCase().indexOf('e')
  if (eIndex !== -1) {
    exponent = Number.parseInt(str.slice(eIndex + 1), 10)
    if (!Number.isFinite(exponent)) {
      throw new Error(`Decimal: 非法科学计数法 "${str}"`)
    }
    str = str.slice(0, eIndex)
  }

  const parts = str.split('.')
  if (parts.length > 2) {
    throw new Error(`Decimal: 非法数字 "${str}"`)
  }
  let intPart = parts[0] ?? ''
  const fracPart = parts[1] ?? ''
  if (intPart === '' && fracPart === '') {
    throw new Error(`Decimal: 非法数字 "${str}"`)
  }
  if (intPart === '') intPart = '0'

  let combined = intPart + fracPart
  let scale = fracPart.length

  if (exponent > 0) {
    combined += '0'.repeat(exponent)
  } else if (exponent < 0) {
    scale += -exponent
  }

  // 去除前导零，但至少保留一位数字
  combined = combined.replace(/^0+(?=\d)/, '')
  if (combined === '') combined = '0'

  let value = BigInt(combined)
  if (negative) value = -value

  return { value, scale }
}

function parseToBigInt(input: DecimalInput): Parsed {
  if (input instanceof Decimal) {
    return { value: input.value, scale: input.scale }
  }
  if (typeof input === 'bigint') {
    return { value: input, scale: 0 }
  }
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) {
      throw new Error(`Decimal: 无法表示非有限数字 ${input}`)
    }
    return parseDecimalString(input.toString())
  }
  if (typeof input === 'string') {
    return parseDecimalString(input)
  }
  throw new Error('Decimal: 不支持的输入类型')
}

/** 对「缩放整数 / 分母」执行带舍入的整数除法 */
function divideRound(numerator: bigint, denominator: bigint, mode: RoundingMode): bigint {
  if (denominator === 0n) {
    throw new Error('Decimal: 除数不能为零')
  }
  const sign: bigint = numerator < 0n !== denominator < 0n ? -1n : 1n
  const n = numerator < 0n ? -numerator : numerator
  const d = denominator < 0n ? -denominator : denominator

  const q = n / d
  const r = n % d
  let inc = 0n

  if (r !== 0n) {
    switch (mode) {
      case 'ROUND_UP':
        inc = 1n
        break
      case 'ROUND_DOWN':
        inc = 0n
        break
      case 'ROUND_CEIL':
        inc = sign > 0n ? 1n : 0n
        break
      case 'ROUND_FLOOR':
        inc = sign < 0n ? 1n : 0n
        break
      case 'ROUND_HALF_UP':
        inc = 2n * r >= d ? 1n : 0n
        break
      case 'ROUND_HALF_EVEN':
        if (2n * r > d) {
          inc = 1n
        } else if (2n * r === d) {
          inc = q % 2n === 1n ? 1n : 0n
        }
        break
    }
  }

  return sign * (q + inc)
}

/** 将两个 Decimal 对齐到同一 scale，返回 [aValue, bValue, commonScale] */
function align(a: Decimal, b: Decimal): [bigint, bigint, number] {
  if (a.scale === b.scale) return [a.value, b.value, a.scale]
  if (a.scale > b.scale) {
    const diff = a.scale - b.scale
    return [a.value, b.value * 10n ** BigInt(diff), a.scale]
  }
  const diff = b.scale - a.scale
  return [a.value * 10n ** BigInt(diff), b.value, b.scale]
}

export class Decimal {
  /** 缩放后的整数（value / 10^scale 即真实数值） */
  readonly value: bigint
  /** 小数位数 */
  readonly scale: number

  constructor(input: DecimalInput)
  constructor(value: bigint, scale: number)
  constructor(a: DecimalInput | bigint, b?: number) {
    let value: bigint
    let scale: number

    if (typeof a === 'bigint' && b !== undefined) {
      value = a
      scale = b
    } else {
      const parsed = parseToBigInt(a as DecimalInput)
      value = parsed.value
      scale = parsed.scale
    }

    // 归一化：去除末尾多余的零，得到最简 scale（不改变数值）
    if (value !== 0n) {
      while (scale > 0 && value % 10n === 0n) {
        value /= 10n
        scale -= 1
      }
    }

    this.value = value
    this.scale = scale
  }

  /** 由缩放整数与小数位直接构造（不做解析） */
  static fromRaw(value: bigint, scale: number): Decimal {
    return new Decimal(value, scale)
  }

  /** 零常量 */
  static get ZERO(): Decimal {
    return new Decimal(0n, 0)
  }

  static get ONE(): Decimal {
    return new Decimal(1n, 0)
  }

  isZero(): boolean {
    return this.value === 0n
  }

  isPositive(): boolean {
    return this.value > 0n
  }

  isNegative(): boolean {
    return this.value < 0n
  }

  isInteger(): boolean {
    return this.scale === 0
  }

  /** 取相反数 */
  neg(): Decimal {
    return new Decimal(-this.value, this.scale)
  }

  /** 取绝对值 */
  abs(): Decimal {
    if (this.value < 0n) return new Decimal(-this.value, this.scale)
    return new Decimal(this.value, this.scale)
  }

  /** 加法 */
  add(other: DecimalInput, _opts?: DecimalOptions): Decimal {
    const [av, bv, s] = align(this, toDecimal(other))
    return new Decimal(av + bv, s)
  }

  /** 减法 */
  sub(other: DecimalInput, _opts?: DecimalOptions): Decimal {
    const [av, bv, s] = align(this, toDecimal(other))
    return new Decimal(av - bv, s)
  }

  /** 乘法 */
  mul(other: DecimalInput): Decimal {
    const b = toDecimal(other)
    return new Decimal(this.value * b.value, this.scale + b.scale)
  }

  /**
   * 除法。
   * @param precision 结果保留的小数位数（默认 20）
   * @param rounding 舍入模式（默认 ROUND_HALF_UP）
   */
  div(other: DecimalInput, opts?: DecimalOptions): Decimal {
    return this.divide(other, opts)
  }

  /** 除法（别名，明确表达可配置精度） */
  divide(other: DecimalInput, opts?: DecimalOptions): Decimal {
    const b = toDecimal(other)
    if (b.value === 0n) {
      throw new Error('Decimal: 除数不能为零')
    }
    const precision = opts?.precision ?? 20
    const rounding = opts?.rounding ?? 'ROUND_HALF_UP'

    const exp = b.scale - this.scale + precision
    if (exp >= 0) {
      const numerator = this.value * 10n ** BigInt(exp)
      return new Decimal(divideRound(numerator, b.value, rounding), precision)
    }
    const denominator = b.value * 10n ** BigInt(-exp)
    return new Decimal(divideRound(this.value, denominator, rounding), precision)
  }

  /** 求余（与 this 保持同一 scale） */
  mod(other: DecimalInput): Decimal {
    const [av, bv, s] = align(this, toDecimal(other))
    return new Decimal(av % bv, s)
  }

  /**
   * 按指定小数位舍入。
   */
  round(scale = 0, rounding: RoundingMode = 'ROUND_HALF_UP'): Decimal {
    if (scale < 0) {
      throw new Error('Decimal: round 的 scale 不能为负')
    }
    const diff = this.scale - scale
    if (diff <= 0) {
      return new Decimal(this.value, scale)
    }
    const factor = 10n ** BigInt(diff)
    return new Decimal(divideRound(this.value, factor, rounding), scale)
  }

  /** 比较：a > b 返回 1，a < b 返回 -1，相等返回 0 */
  cmp(other: DecimalInput): -1 | 0 | 1 {
    const [av, bv] = align(this, toDecimal(other))
    if (av > bv) return 1
    if (av < bv) return -1
    return 0
  }

  equals(other: DecimalInput): boolean {
    return this.cmp(other) === 0
  }

  gt(other: DecimalInput): boolean {
    return this.cmp(other) > 0
  }

  gte(other: DecimalInput): boolean {
    return this.cmp(other) >= 0
  }

  lt(other: DecimalInput): boolean {
    return this.cmp(other) < 0
  }

  lte(other: DecimalInput): boolean {
    return this.cmp(other) <= 0
  }

  /** 整数次幂（指数必须为整数） */
  pow(exp: number): Decimal {
    if (!Number.isInteger(exp)) {
      throw new Error('Decimal: pow 仅支持整数指数')
    }
    if (exp === 0) return Decimal.ONE
    if (exp < 0) {
      return Decimal.ONE.divide(this, { precision: 20 + this.scale * -exp })
    }
    let result = new Decimal(1n, 0)
    let base: Decimal = this
    let e = exp
    while (e > 0) {
      if (e & 1) result = result.mul(base)
      base = base.mul(base)
      e = Math.floor(e / 2)
    }
    return result
  }

  /** 转为缩放整数（按指定 scale 对齐），便于序列化 */
  toRaw(scale?: number): { value: bigint; scale: number } {
    if (scale === undefined || scale === this.scale) {
      return { value: this.value, scale: this.scale }
    }
    const diff = scale - this.scale
    const value = diff >= 0 ? this.value * 10n ** BigInt(diff) : this.value / 10n ** BigInt(-diff)
    return { value, scale }
  }

  /** 格式化为固定小数位的字符串 */
  toFixed(dp?: number): string {
    const scale = dp ?? this.scale
    if (scale < 0) {
      throw new Error('Decimal: toFixed 的小数位不能为负')
    }
    const negative = this.value < 0n
    let mag = this.value < 0n ? -this.value : this.value
    const diff = scale - this.scale
    if (diff >= 0) {
      mag = mag * 10n ** BigInt(diff)
    } else {
      mag = mag / 10n ** BigInt(-diff)
    }
    let s = mag.toString()
    if (scale === 0) {
      return (negative ? '-' : '') + s
    }
    while (s.length <= scale) {
      s = '0' + s
    }
    const intPart = s.slice(0, s.length - scale)
    const fracPart = s.slice(s.length - scale)
    return (negative ? '-' : '') + intPart + '.' + fracPart
  }

  /** 转为字符串（采用最简小数位） */
  toString(): string {
    return this.toFixed(this.scale)
  }

  /** 转为 number（超大数可能再次产生精度损失，仅用于展示/兼容） */
  toNumber(): number {
    return Number(this.value) / Number(10n ** BigInt(this.scale))
  }

  /** 转为 JSON 字符串 */
  toJSON(): string {
    return this.toString()
  }
}

/** 将任意输入统一转换为 Decimal 实例 */
export function toDecimal(input: DecimalInput): Decimal {
  return input instanceof Decimal ? input : new Decimal(input)
}
