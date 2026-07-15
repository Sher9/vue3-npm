<script setup lang="ts">
import { ref, computed } from 'vue'
import {
  add,
  div,
  sum,
  formatMoney,
  useCalculate,
  useMoney,
} from '@sher9/vue3-calculate'

// ① 函数式：经典精度丢失对比
const floatResult = 0.1 + 0.2
const decimalResult = add('0.1', '0.2').toFixed()

// ② 除法可配置精度
const piLike = div('1', '3', { precision: 6 }).toFixed()

// ③ 批量求和
const bills = ['19.99', '8.5', '12.345', '0.1', '0.2']
const billSum = sum(bills).toFixed(2)

// ④ 金额格式化
const moneyText = formatMoney('1234567.891', { symbol: '¥' })

// ⑤ 组合式 API：useCalculate（响应式高精度计算）
const calc = useCalculate('0', { precision: 6 })
calc.add('1.1').add('2.2').mul('3')
const chainResult = computed(() => calc.string.value)

// ⑥ 组合式 API：useMoney（金额输入 + 格式化展示）
const principal = ref('10000')
const rate = ref('0.0345')
const years = ref(3)
const money = useMoney('0', { symbol: '¥', decimals: 2 })
const interest = computed(() =>
  money.value.value.mul(rate.value).mul(years.value).toFixed(2),
)
</script>

<template>
  <main style="max-width: 760px; margin: 40px auto; font-family: system-ui; line-height: 1.7">
    <h1>vue3-calculate 使用示例</h1>

    <section>
      <h2>① 浮点精度丢失对比</h2>
      <p>JavaScript: 0.1 + 0.2 = <code>{{ floatResult }}</code></p>
      <p>Decimal:&nbsp;&nbsp;&nbsp;0.1 + 0.2 = <code>{{ decimalResult }}</code> ✅</p>
    </section>

    <section>
      <h2>② 除法（可配置精度）</h2>
      <p>1 ÷ 3（保留 6 位）= <code>{{ piLike }}</code></p>
    </section>

    <section>
      <h2>③ 批量求和</h2>
      <p>{{ bills.join(' + ') }} = <code>{{ billSum }}</code></p>
    </section>

    <section>
      <h2>④ 金额格式化</h2>
      <p>formatMoney('1234567.891', {{ '{ symbol: "¥" }' }}) = <code>{{ moneyText }}</code></p>
    </section>

    <section>
      <h2>⑤ 链式计算 useCalculate</h2>
      <p>(1.1 + 2.2) × 3 = <code>{{ chainResult }}</code></p>
    </section>

    <section>
      <h2>⑥ 利息计算 useMoney</h2>
      <p>
        本金 <input v-model="principal" style="width:90px" />
        年利率 <input v-model="rate" style="width:70px" />
        年 <input v-model="years" style="width:48px" />
      </p>
      <p>利息（本金 × 利率 × 年数）= <code>{{ interest }}</code></p>
    </section>
  </main>
</template>
