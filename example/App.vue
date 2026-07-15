<script setup lang="ts">
import { ref, computed } from 'vue'
import {
  add,
  sub,
  mul,
  div,
  sum,
  formatMoney,
  useCalculate,
  useMoney,
} from '../src/index'

// 1) 经典精度丢失对比
const floatResult = 0.1 + 0.2
const decimalResult = add('0.1', '0.2').toFixed()

// 2) 利息计算示例（响应式）
const principal = ref('10000')
const rate = ref('0.0345')
const years = ref(3)

const interest = computed(() =>
  mul(principal.value, mul(rate.value, years.value)).toFixed(2),
)
const total = computed(() =>
  add(principal.value, interest.value).toFixed(2),
)

// 3) 组合式 API：useCalculate
const calc = useCalculate('0', { precision: 6 })
calc.add('1.1').add('2.2').mul('3')

// 4) 组合式 API：useMoney（带格式化展示）
const money = useMoney('1234567.891', { symbol: '¥', decimals: 2 })

// 5) 批量求和
const bills = ['19.99', '8.5', '12.345', '0.1', '0.2']
const billSum = sum(bills).toFixed(2)
</script>

<template>
  <main style="max-width: 720px; margin: 40px auto; font-family: system-ui; line-height: 1.6">
    <h1>vue3-calculate 演示</h1>

    <section>
      <h2>① 浮点精度丢失对比</h2>
      <p>JavaScript: 0.1 + 0.2 = <code>{{ floatResult }}</code></p>
      <p>Decimal: 0.1 + 0.2 = <code>{{ decimalResult }}</code></p>
    </section>

    <section>
      <h2>② 利息计算（响应式）</h2>
      <p>本金 <input v-model="principal" /> 利率 <input v-model="rate" /> 年 <input v-model="years" style="width:48px" /></p>
      <p>利息：{{ interest }}　本息合计：{{ total }}</p>
    </section>

    <section>
      <h2>③ 链式计算 useCalculate</h2>
      <p>(1.1 + 2.2) × 3 = <code>{{ calc.string.value }}</code></p>
    </section>

    <section>
      <h2>④ 金额格式化 useMoney</h2>
      <p>原始：{{ money.model.value }}　展示：<code>{{ money.display.value }}</code></p>
    </section>

    <section>
      <h2>⑤ 批量账单求和</h2>
      <p>{{ bills.join(' + ') }} = <code>{{ billSum }}</code></p>
      <p>格式化：{{ formatMoney(billSum, { symbol: '¥' }) }}</p>
    </section>
  </main>
</template>
