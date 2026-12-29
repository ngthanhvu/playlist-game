<script setup lang="ts">
/**
 * Phỉnh cược tối giản xếp quạt: mỗi mệnh giá một màu sắc nét, xếp chồng nhẹ thành hàng.
 * - `pot`: phỉnh cỡ lớn giữa bàn, hiện mệnh giá ở tâm.
 * - `stack`: phỉnh gọn cạnh bài của từng người chơi.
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

/** Màu từng mệnh giá: đen 500, vàng hổ phách 100, xanh dương 50, đỏ 20, xanh lá 10, tím 5, xám 1. */
const DENOMS: readonly Denom[] = [
  { value: 500, color: '#334155' },
  { value: 100, color: '#d97706' },
  { value: 50, color: '#2563eb' },
  { value: 20, color: '#e11d48' },
  { value: 10, color: '#059669' },
  { value: 5, color: '#7c3aed' },
  { value: 1, color: '#64748b' },
]

const chips = computed<Denom[]>(() => {
  const total = Math.max(0, Math.floor(props.amount))
  if (total === 0) return []

  const maxChips = props.mode === 'stack' ? 3 : 4
  const pool = total >= 2000
    ? DENOMS.slice(0, 5)
    : total >= 100
      ? DENOMS.slice(1, 5)
      : DENOMS.slice(2)

  let left = total
  const result: Denom[] = []
  pool.forEach((denom, idx) => {
    if (left < denom.value || result.length >= maxChips) return
    const hasSmaller = idx < pool.length - 1
    let count = Math.floor(left / denom.value)
    if (hasSmaller && count > 1) {
      count = Math.max(1, Math.floor((left * 0.65) / denom.value))
    }
    left -= count * denom.value
    result.push(denom)
  })

  if (result.length === 0) result.push(DENOMS.at(-1)!)
  return result
})
</script>

<template>
  <span v-if="chips.length" class="chips" :class="`chip-${mode}`" aria-hidden="true">
    <span
      v-for="(chip, i) in chips"
      :key="`${chip.value}-${i}`"
      class="disc"
      :style="{ '--c': chip.color, '--rot': `${(i - (chips.length - 1) / 2) * 8}deg` }"
    >
      <b v-if="mode === 'pot'">{{ chip.value }}</b>
    </span>
  </span>
</template>

<style scoped>
.chips {
  --w: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  pointer-events: none;
}
.chips.chip-stack {
  --w: 20px;
}
.disc {
  position: relative;
  display: grid;
  place-items: center;
  width: var(--w);
  height: var(--w);
  border: 2px solid rgb(255 255 255 / 88%);
  border-radius: 50%;
  background: var(--c);
  color: #fff;
  font-size: 10px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  box-shadow:
    inset 0 1.5px 1px rgb(255 255 255 / 45%),
    inset 0 -2px 3px rgb(0 0 0 / 32%),
    0 3px 7px rgb(0 0 0 / 42%);
  transform: rotate(var(--rot));
  animation: pop 0.2s ease-out;
}
.disc::before {
  content: '';
  position: absolute;
  inset: 2.5px;
  border: 1.5px dashed rgb(255 255 255 / 65%);
  border-radius: 50%;
}
.disc > b {
  position: relative;
  line-height: 1;
}
.disc + .disc {
  margin-left: calc(var(--w) * -0.32);
}
.chips.chip-stack .disc + .disc {
  margin-left: calc(var(--w) * -0.38);
}

@media (max-width: 899px), (max-height: 500px) {
  .chips { --w: 26px; }
  .chips.chip-stack { --w: 18px; }
  .disc { border-width: 1.5px; font-size: 8px; }
  .disc::before { inset: 2px; border-width: 1px; }
}

@keyframes pop {
  from { transform: translateY(-5px) rotate(var(--rot)); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .disc { animation: none; }
}
</style>
