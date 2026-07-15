# vue3-calculate

> 解决金融 / 大数据场景下浮点计算精度丢失问题的 **Vue3 + TypeScript + Vite 库模式** NPM 包。

`0.1 + 0.2 === 0.30000000000000004` 这类问题，源于 JavaScript 使用 IEEE-754 双精度浮点数。本库基于 **BigInt** 实现任意精度十进制运算，**零运行时依赖**，并额外提供 Vue3 组合式 API，让你在表单、利息、对账等场景中既保证精度又保持响应式。

---

## 特性

- ✅ **彻底规避精度丢失**：内部以「缩放整数 + 小数位」表示，所有运算在数学层面精确
- ✅ **金融级舍入**：支持四舍五入、银行家舍入（四舍六入五成双）、向上 / 向下 / 趋零 / 趋无穷
- ✅ **函数式 + 链式 + OOP** 三种调用风格
- ✅ **Vue3 组合式 API**：`useCalculate` / `useMoney` 响应式、精度安全
- ✅ **金额格式化**：千分位、货币符号、百分比
- ✅ **零依赖**，产物同时输出 ESM / UMD，并自动生成 `.d.ts` 类型声明

---

## 一、用 Vue3 开发 NPM 包的原理

本项目不是普通的「Vue 应用」，而是一个 **可被他人 `npm install` 后 import 的库**。它的核心思路是 **Vite 的 Library 模式（Library Build Mode）** + **TypeScript 类型声明自动生成**。下面按「从源码到可发布包」的链路拆解原理。

### 1.1 为什么用 Vite 库模式，而不是直接 `vite build` 应用

普通 `vite build` 会把你的代码打包成一个**面向浏览器、带 `index.html` 入口的应用产物**。而发布 NPM 包需要的是：

- 一个**库入口**（如 `src/index.ts`），不是 HTML。
- 输出 **ESM**（`import`）和 **UMD**（`<script>` / `require`）两种格式，供不同环境消费。
- **不能把 Vue 打进产物**，否则使用者项目里会有两份 Vue，导致 `inject() can only be used inside setup()` 等报错。
- 自动生成 `.d.ts`，让使用者在 TS 中获得类型提示。

Vite 通过 `build.lib` 配置开启库模式，正好满足以上全部诉求。

### 1.2 `package.json` 关键字段（决定包如何被安装与解析）

| 字段 | 本项目值 | 作用 |
| --- | --- | --- |
| `name` | `@sher9/vue3-calculate` | 包名（scope 形式）。使用者 `import` 时用的就是这个名字 |
| `version` | `0.1.0` | 版本号，每次发布必须递增 |
| `main` | `./dist/vue3-calculate.umd.js` | 旧的 CommonJS 入口（给 `require` 用） |
| `module` | `./dist/vue3-calculate.es.js` | ESM 入口（现代打包器优先用这个） |
| `types` | `./dist/index.d.ts` | 类型声明入口（TS 自动读取） |
| `exports` | 见下 | **现代 Node 解析规则**：按 `import` / `require` / 类型分别映射文件 |
| `files` | `["dist"]` | `npm publish` 时**只上传** `dist`，不传源码 / 测试 |
| `sideEffects` | `false` | 告诉打包器本库无副作用，可被安全 tree-shaking |
| `peerDependencies` | `vue >=3.2` | Vue 不打包进库，由**宿主项目**提供；避免双 Vue 实例 |
| `type` | `module` | 让 `.js` 按 ESM 解析 |

`exports` 字段（现代写法，优先级高于 `main`/`module`）：

```json
"exports": {
  ".": {
    "types":  "./dist/index.d.ts",
    "import": "./dist/vue3-calculate.es.js",
    "require":"./dist/vue3-calculate.umd.js"
  }
}
```

> 关键经验：把 `vue` 放进 `peerDependencies` 而非 `dependencies`，并在打包时 `external`，是「Vue 库不打架」的核心。

### 1.3 `vite.config.ts` —— 库模式的核心配置

```ts
build: {
  lib: {
    entry: resolve(__dirname, 'src/index.ts'), // 库的唯一入口
    name: 'Vue3Calculate',                      // UMD 全局变量名（<script> 引入时用 window.Vue3Calculate）
    fileName: (format) => `vue3-calculate.${format}.js`,
    formats: ['es', 'umd'],                     // 同时输出 ESM 与 UMD
  },
  rollupOptions: {
    external: ['vue'],                          // 不把 vue 打进产物
    output: { globals: { vue: 'Vue' } },        // UMD 模式下用全局 Vue 变量
  },
}
```

- `lib.entry` 指向 `src/index.ts`，它 `export` 的所有内容就是对外 API。
- `external: ['vue']`：构建时遇到 `import ... from 'vue'` 直接跳过，运行时由宿主项目注入。
- `formats: ['es','umd']`：生成两份文件，覆盖 `import` 与 `require` / `script` 两种消费方式。

### 1.4 TypeScript 类型声明（`.d.ts`）如何自动生成

1. **`vue-tsc --noEmit`**：在 `build` 脚本里先做类型检查（`npm run build` = `vue-tsc --noEmit && vite build`）。
2. **`vite-plugin-dts`**：在 `vite build` 过程中扫描 `src`，自动把 `.ts` 编译为 `.d.ts`，并通过 `insertTypesEntry: true` 生成 `dist/index.d.ts` 作为类型入口。

这样使用者无论用 JS 还是 TS，都能获得完整类型提示，无需你手写声明文件。

### 1.5 本地联调 / 验证的原理：`npm pack` → 装 `.tgz`

库开发完成后，想在一个真实项目里验证，不必先发到 npm：

```bash
# 1. 在本库根目录打包（生成 sher9-vue3-calculate-0.1.0.tgz，文件名由 name+version 决定）
npm pack

# 2. 在消费项目中用相对路径直接安装这个本地包
cd demo
npm install ./sher9-vue3-calculate-0.1.0.tgz
```

`npm pack` 会按 `package.json` 的 `files`/`exports`/`main` 等规则把 `dist` 打成 tar 包；`npm install <本地tgz>` 等价于安装一个来自 npm 的包。这正是本项目 `demo/` 目录验证库的方式。

> 注意：项目里实际包名是 `@sher9/vue3-calculate`，所以 `demo` 里写的是 `import ... from '@sher9/vue3-calculate'`，而不是 `vue3-calculate`。

### 1.6 完整开发 / 发布流程

```
源码(src/**) ──┐
example/(本地演示) ──┤
                   ├─→ npm run dev  (vite 跑 example 预览)
                   │
                   └─→ npm run build
                          ├─ vue-tsc 类型检查
                          ├─ vite 库模式打包 → dist/(ESM + UMD)
                          └─ vite-plugin-dts → dist/index.d.ts
                                 │
                                 ├─ npm pack → *.tgz (本地验证用)
                                 └─ npm publish (发布到 npm 仓库)
```

---

## 二、项目结构与每个文件的作用

```
vue3-npm/                         # 库本体（@sher9/vue3-calculate）
├── package.json                  # 包元信息：name/version/exports/files/peerDeps/脚本
├── tsconfig.json                 # 源码 TS 配置（含 paths 别名）
├── tsconfig.node.json            # 仅给 vite.config.ts 用的 TS 配置
├── vite.config.ts                # Vite 库模式 + dts 插件 + vitest 测试配置
├── .gitignore                    # 忽略 node_modules / dist
├── index.html                    # vite dev 时挂载 example 的 HTML
├── README.md                     # 本文档
│
├── src/                          # ★ 库源码（打包入口）
│   ├── index.ts                  # 统一出口，re-export 所有对外 API
│   ├── core/
│   │   ├── decimal.ts            # ★ 核心：基于 BigInt 的 Decimal 类 + 类型/舍入模式
│   │   └── operations.ts         # 函数式 API（add/sub/mul...）+ 链式 Calculate 构建器
│   ├── utils/
│   │   └── format.ts             # 金融格式化：formatMoney / formatPercent / parseMoney
│   └── composables/
│       └── useCalculate.ts       # ★ Vue3 组合式 API：useCalculate / useMoney（响应式）
│
├── tests/
│   └── decimal.test.ts           # vitest 单元测试（精度 / 舍入 / 格式化等 16 例）
│
├── example/                      # ★ 库开发期本地演示（npm run dev 跑这里）
│   ├── main.ts                   # createApp(App).mount('#app')
│   └── App.vue                   # 演示所有 API 用法的界面
│
└── demo/                         # ★ 独立的「消费方」Vue3 项目（验证装包后能否用）
    ├── package.json              # 依赖 @sher9/vue3-calculate(本地tgz) + vue
    ├── vite.config.ts            # 普通 Vite + vue 插件（注意：非库模式）
    ├── index.html               # 消费方页面的 HTML 挂载点
    ├── src/
    │   ├── main.ts              # 创建 Vue 应用
    │   └── App.vue             # 真实 import 并使用库方法的示例页面
    └── sher9-vue3-calculate-0.1.0.tgz  # 本地包副本，供 npm install ./... 使用

sher9-vue3-calculate-0.1.0.tgz    # 库打包产物（npm pack 生成，可发到 npm）
```

### 各文件职责详解

**库本体（被发布的包）**

- `src/index.ts`：`export` 出全部对外 API（Decimal、函数式、格式化、组合式），是 `package.json` 中 `lib.entry` 指向的文件，也是 `dist/index.d.ts` 的来源。
- `src/core/decimal.ts`：**精度引擎**。用 `value: bigint` + `scale: number` 表示小数（`real = value / 10^scale`），所有运算在数学上精确；定义 `RoundingMode`、`DecimalOptions`、`DecimalInput` 等类型。
- `src/core/operations.ts`：在 `Decimal` 之上封装**函数式 API**（`add/sub/mul/div/sum/avg/max/min...`）与**链式构建器** `Calculate`/`calculate`，对原始输入直接算，返回新 `Decimal`，不改入参。
- `src/utils/format.ts`：金融场景格式化——`formatMoney`（千分位 + 货币符号）、`formatPercent`、`parseMoney`。
- `src/composables/useCalculate.ts`：**Vue3 专属**。把 `Decimal` 包进 `ref/computed`，提供 `useCalculate`（响应式计算单元，支持链式 `add().mul()`）与 `useMoney`（金额双向绑定 `model` + 展示 `display`）。

**配置 / 演示 / 验证**

- `package.json` (`vue3-npm`)：包名 `@sher9/vue3-calculate`、`exports`/`files`/`peerDependencies`、脚本（`dev/build/test/release`）。
- `tsconfig.json` / `tsconfig.node.json`：类型检查规则；`paths` 把 `vue3-calculate` 别名指向 `src/index.ts` 便于内部引用。
- `vite.config.ts`：库模式 `build.lib`、`external: ['vue']`、`vite-plugin-dts`、vitest `test` 配置。
- `example/`：库作者开发时用 `npm run dev` 预览的演示页（从 `../src/index` 直接引源码）。
- `demo/`：**模拟使用者项目**，用 `import from '@sher9/vue3-calculate'` 验证「装包后能否正常 import 并构建」，是端到端验证的关键。
- `tests/decimal.test.ts`：vitest 单测，覆盖经典精度丢失、大数据、银行家舍入、格式化等。

---

## 三、安装

```bash
npm install @sher9/vue3-calculate
# or
pnpm add @sher9/vue3-calculate
# or
yarn add @sher9/vue3-calculate
```

> 需要在宿主项目中安装 `vue`（peerDependency，`>=3.2`）。

本仓库内 `demo/` 目录通过本地 tgz 验证：

```bash
cd demo
npm install ./sher9-vue3-calculate-0.1.0.tgz
npm run dev
```

---

## 四、快速开始

```ts
import { add, div, sum, formatMoney } from '@sher9/vue3-calculate'

// 经典精度丢失
add('0.1', '0.2').toFixed()           // "0.3" ✅
0.1 + 0.2                             // 0.30000000000000004 ❌

// 除法可配置精度与舍入
div('1', '3', { precision: 4 }).toFixed()  // "0.3333"

// 批量求和（高精度累加）
sum(['0.1', '0.2', '0.3']).toFixed()  // "0.6"

// 金额格式化
formatMoney('1234567.891', { symbol: '¥' }) // "¥1,234,567.89"
```

> 💡 **输入建议用字符串**：number 类型在传入前可能已被浮点误差污染。字符串 / bigint 可保证端到端精确。

---

## 五、API 速览

### 类 `Decimal`

| 方法 | 说明 |
| --- | --- |
| `new Decimal(input)` | 由 string / number / bigint / Decimal 构造 |
| `.add(other, opts?)` | 加 |
| `.sub(other, opts?)` | 减 |
| `.mul(other)` | 乘 |
| `.div(other, opts?)` | 除（`precision` 默认 20，`rounding` 默认 `ROUND_HALF_UP`） |
| `.mod(other)` | 取余 |
| `.pow(n)` | 整数次幂 |
| `.round(scale?, mode?)` | 舍入 |
| `.cmp(other)` / `.equals` / `.gt` / `.gte` / `.lt` / `.lte` | 比较 |
| `.toFixed(dp?)` / `.toString()` / `.toNumber()` | 输出 |

### 函数式

`add` · `sub` · `mul` · `div` · `mod` · `pow` · `abs` · `neg` · `round` · `cmp`
`sum` · `avg` · `max` · `min` · `roundList`

### 链式构建器

```ts
import { calculate } from '@sher9/vue3-calculate'

calculate('1.1').add('2.2').mul('3').round(2).toFixed() // "9.90"
```

### 格式化

`formatMoney(input, { decimals, thousandsSeparator, symbol, rounding })`
`formatPercent(input, decimals?)` · `parseMoney(text)`

### 舍入模式 `RoundingMode`

`'ROUND_HALF_UP'` · `'ROUND_HALF_EVEN'` · `'ROUND_UP'` · `'ROUND_DOWN'` · `'ROUND_CEIL'` · `'ROUND_FLOOR'`

---

## 六、Vue3 组合式 API

### `useCalculate` —— 响应式计算单元

```vue
<script setup lang="ts">
import { useCalculate } from 'vue3-calculate'

const calc = useCalculate('0', { precision: 6 })
calc.add('1.1').add('2.2').mul('3')
// calc.decimal.value -> Decimal(9.9)
// calc.string.value  -> "9.9"
</script>
```

### `useMoney` —— 金额双向绑定与展示

```vue
<script setup lang="ts">
import { useMoney } from '@sher9/vue3-calculate'

const money = useMoney('1234567.891', { symbol: '¥', decimals: 2 })
// money.model.value  -> "1234567.891"  （可直接 v-model 到 <input>）
// money.display.value -> "¥1,234,567.89"
</script>

<template>
  <input v-model="money.model.value" />
  <span>{{ money.display.value }}</span>
</template>
```

---

## 七、开发 / 构建

```bash
npm install          # 安装依赖
npm run dev          # 本地演示（example/App.vue）
npm test             # vitest 单元测试
npm run build        # 类型检查 + 打包 dist（ESM + UMD + d.ts）
npm pack             # 生成本地 *.tgz 供 demo 验证
npm run release      # 构建并发布到 npm
```

`demo/` 消费方项目：

```bash
cd demo
npm install ./sher9-vue3-calculate-0.1.0.tgz
npm run dev          # 验证库在真实 Vue3 项目中可用
```

---

## 八、为什么不用 `number` 或现成 decimal 库？

- 原生 `number`：IEEE-754 双精度，**必然**出现金融场景的精度丢失。
- 本库：**BigInt** 实现，整数运算无误差；除法是唯一可能无限循环的操作，因此提供 `precision` 显式截断，行为完全可控、可审计，适合监管与对账。



## 九、执行npm publish --access public  的时候 npm error code E403
npm error 403 403 Forbidden - PUT https://registry.npmjs.org/@sher9%2fvue3-calculate - Two-factor authentication or granular access token with bypass 2fa enabled is required to publish packages.
npm error 403 In most cases, you or one of your dependencies are requesting
npm error 403 a package version that is forbidden by your security policy, or
npm error 403 on a server you do not have access to.


用「绕过 2FA」的细粒度 Token
1.npmjs.com → Access Tokens → Generate New Token → Granular Access Token。
2.范围选你的 @sher9 scope，勾选 Publish 权限，并启用 Bypass 2FA（绕过两步验证）。
3.复制生成的 Token，本地设置：
npm config set //registry.npmjs.org/:_authToken=npm_你的token
npm publish --access public

## License

MIT
