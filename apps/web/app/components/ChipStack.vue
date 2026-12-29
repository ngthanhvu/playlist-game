<script setup lang="ts">
/**
 * Phỉnh cược 2D nhìn từ trên xuống: mỗi mệnh giá một màu, xếp thành từng cọc riêng cạnh nhau.
 * - `pot`: các cọc màu xếp ngang hàng giữa bàn.
 * - `stack`: cọc vốn của từng người chơi, xếp gọn thành lưới 2 cột (nhiều nhất 4 màu).
 */
const props = withDefaults(defineProps<{
  amount: number
  mode?: 'pot' | 'stack'
}>(), {
  mode: 'pot',
})

interface Denom {
  value: number
  color: string
}

/** Màu từng mệnh giá: đen 500, xám 100, xanh dương 50, vàng 20, đỏ 10, xanh lá 5, trắng 1. */
const DENOMS: readonly Denom[] = [
  { value: 500, color: '#2b2d38' },
  { value: 100, color: '#9aa0a8' },
  { value: 50, color: '#1976d2' },
  { value: 20, color: '#f5c518' },
  { value: 10, color: '#d31e24' },
  { value: 5, color: '#1c9a55' },
  { value: 1, color: '#e5e0d5' },
]

interface Column {
  denom: Denom
  count: number
}

const columns = computed<Column[]>(() => {
  const total = Math.max(0, Math.floor(props.amount))
  if (total === 0) return []

  const maxPerCol = props.mode === 'stack' ? 6 : 8
  const maxCols = props.mode === 'stack' ? 4 : 6

  // Chọn tập mệnh giá phù hợp với độ lớn số tiền để luôn hiện nhiều màu hài hòa.
  const pool = total >= 2000
    ? DENOMS.slice(0, 5)
    : total >= 100
      ? DENOMS.slice(1, 5) // xám 100, xanh dương 50, vàng 20, đỏ 10
      : DENOMS.slice(2)

  // Chia lần lượt, chừa một phần nhỏ cho mệnh giá kế tiếp để cọc vốn không dồn hết vào 1 màu.
  let left = total
  const result: Column[] = []
  pool.forEach((denom, idx) => {
    if (left < denom.value || result.length >= maxCols) return
    const hasSmaller = idx < pool.length - 1
    let count = Math.floor(left / denom.value)
    if (hasSmaller && count > 1) {
      // Giữ lại ít nhất ~35% cho các màu nhỏ hơn nằm cạnh.
      count = Math.max(1, Math.floor((left * 0.65) / denom.value))
    }
    const used = Math.min(count, maxPerCol)
    left -= used * denom.value
    result.push({ denom, count: used })
  })

  if (result.length === 0) result.push({ denom: DENOMS.at(-1)!, count: 1 })
  return result
})
</script>

<template>
  <span v-if="columns.length" class="chips" :class="[mode, { grid: mode === 'stack' && columns.length > 2 }]" aria-hidden="true">
    <span v-for="col in columns" :key="col.denom.value" class="col">
      <span
        v-for="i in col.count"
        :key="i"
        class="disc"
        :style="{ '--c': col.denom.color }"
      />
    </span>
  </span>
</template>

<style scoped>
.chips {
  --w: 24px;
  --step: 2.5px;
  display: inline-flex;
  align-items: flex-end;
  justify-content: center;
  gap: 5px;
  flex: none;
  pointer-events: none;
}
.chips.stack {
  --w: 18px;
  --step: 2px;
  gap: 3px;
}
/* 3–4 màu cạnh người chơi xếp thành cụm 2×2 gọn gàng. */
.chips.stack.grid {
  display: inline-grid;
  grid-template-columns: repeat(2, auto);
  align-items: end;
  gap: 2px 3px;
}
.col {
  display: inline-flex;
  flex-direction: column-reverse;
}
/* Phỉnh tròn phẳng 2D: viền đen, 6 khía trắng quanh mép, tâm trắng. */
.disc {
  width: var(--w);
  height: var(--w);
  border: 1.5px solid #111;
  border-radius: 50%;
  background:
    radial-gradient(circle, #fff 0 36%, var(--c) 38% 53%, transparent 55%),
    repeating-conic-gradient(from -10deg, #fff 0 20deg, var(--c) 0 60deg);
  box-shadow: 0 1px 2px rgb(0 0 0 / 45%);
  animation: pop 0.2s ease-out;
}
.disc + .disc {
  margin-bottom: calc(var(--w) * -1 + var(--step));
}

@keyframes pop {
  from { transform: translateY(-5px); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .disc { animation: none; }
}
</style>
