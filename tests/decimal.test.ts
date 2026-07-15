import { describe, it, expect } from 'vitest'
import { Decimal, add, mul, div, sum, avg, max, min, round, formatMoney } from '../src/index'

describe('Decimal 基础精度', () => {
  it('0.1 + 0.2 === 0.3（经典精度丢失场景）', () => {
    expect(add('0.1', '0.2').toFixed()).toBe('0.3')
    expect(new Decimal(0.1).add(0.2).toFixed()).toBe('0.3')
  })

  it('乘法保持精度', () => {
    expect(mul('0.1', '0.2').toFixed()).toBe('0.02')
    expect(mul('1.1', '1.1').toFixed()).toBe('1.21')
  })

  it('大数据不溢出', () => {
    const a = '123456789012345678901234567890.123456789'
    const b = '987654321098765432109876543210.987654321'
    // 0.123456789 + 0.987654321 = 1.111111110，整数部分再 +1
    const r = add(a, b)
    expect(r.toFixed(9)).toBe('1111111110111111111011111111101.111111110')
  })
})

describe('Decimal 除法与舍入', () => {
  it('除法默认保留 20 位', () => {
    expect(div('1', '3').toFixed(4)).toBe('0.3333')
    expect(div('1', '3').toFixed()).toBe('0.33333333333333333333')
  })

  it('ROUND_HALF_UP 四舍五入', () => {
    expect(round('2.345', 2, 'ROUND_HALF_UP').toFixed()).toBe('2.35')
    expect(round('2.344', 2, 'ROUND_HALF_UP').toFixed()).toBe('2.34')
  })

  it('ROUND_HALF_EVEN 银行家舍入', () => {
    expect(round('2.345', 2, 'ROUND_HALF_EVEN').toFixed()).toBe('2.34')
    expect(round('2.355', 2, 'ROUND_HALF_EVEN').toFixed()).toBe('2.36')
  })

  it('负数除法', () => {
    expect(div('-1', '3', { precision: 2 }).toFixed()).toBe('-0.33')
  })
})

describe('聚合运算', () => {
  it('sum 高精度累加', () => {
    const total = sum(['0.1', '0.2', '0.3'])
    expect(total.toFixed()).toBe('0.6')
  })

  it('avg 平均', () => {
    expect(avg(['1', '2', '3']).toFixed()).toBe('2')
  })

  it('max / min', () => {
    expect(max(['1.1', '2.2', '0.5']).toFixed()).toBe('2.2')
    expect(min(['1.1', '2.2', '0.5']).toFixed()).toBe('0.5')
  })
})

describe('比较', () => {
  it('cmp / equals', () => {
    expect(new Decimal('1.10').equals('1.1')).toBe(true)
    expect(new Decimal('2').gt('1.99')).toBe(true)
    expect(new Decimal('0.3').lt('0.4')).toBe(true)
  })
})

describe('金融格式化', () => {
  it('formatMoney 千分位与货币符号', () => {
    expect(formatMoney('1234567.891', { symbol: '¥' })).toBe('¥1,234,567.89')
    expect(formatMoney('1234567.891', { symbol: '¥', decimals: 3 })).toBe('¥1,234,567.891')
  })

  it('负数格式化', () => {
    expect(formatMoney('-1234.567', { symbol: '$' })).toBe('-$1,234.57')
  })
})

describe('Decimal 构造函数与边界', () => {
  it('科学计数法', () => {
    expect(new Decimal('1e3').toNumber()).toBe(1000)
    expect(new Decimal('1.5e-2').toFixed()).toBe('0.015')
  })

  it('除零抛错', () => {
    expect(() => div('1', '0')).toThrow()
  })

  it('归一化去除末尾零', () => {
    expect(new Decimal('1.200').scale).toBe(1)
    expect(new Decimal('1.200').toFixed()).toBe('1.2')
  })
})
