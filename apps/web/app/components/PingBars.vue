<script setup lang="ts">
import { MAX_PING } from '@game/shared'

/** Cột sóng của một người; `number` thì ghi thêm số ms. Chưa đo được thì các cột mờ đi. */
const props = defineProps<{ id: number; number?: boolean }>()
const pings = usePings()
const ms = computed(() => pings.value[props.id] ?? null)
const level = computed(() => (ms.value === null ? 0 : pingLevel(ms.value)))
const text = computed(() => {
  if (ms.value === null) return ['…', '']
  if (ms.value >= MAX_PING) return [`> ${MAX_PING / 1000}`, ' s']
  return ms.value < 1000 ? [ms.value, ' ms'] : [(ms.value / 1000).toFixed(1).replace('.', ','), ' s']
})
const label = computed(() => (ms.value === null ? 'Đang đo mạng' : `Mạng ${['', 'rất yếu', 'yếu', 'khá', 'tốt'][level.value]}, ${text.value.join('')}`))
</script>

<template>
  <span class="ping" :class="`l${level}`" role="img" :aria-label="label" :title="label">
    <svg viewBox="0 0 16 12" aria-hidden="true">
      <rect v-for="i in 4" :key="i" :class="{ on: i <= level }" :x="(i - 1) * 4.2" :y="12 - i * 3" width="3" :height="i * 3" rx="0.8" />
    </svg>
    <b v-if="number">{{ text[0] }}<i>{{ text[1] }}</i></b>
  </span>
</template>

<style scoped>
/* Nền sáng thì nơi dùng đổi --good, --weak, --bad cho đủ tương phản. */
.ping { display: inline-flex; align-items: center; gap: 4px; color: var(--good, #6fe0a0); white-space: nowrap; }
.l0 { color: inherit; }
.l2 { color: var(--weak, var(--gold)); }
.l1 { color: var(--bad, #ff8f9f); }
svg { flex: none; width: 16px; height: 12px; }
rect { fill: currentColor; opacity: 0.28; }
.on { opacity: 1; }
i { font-style: normal; }
/* Chừa sẵn chỗ cho ba chữ số, để số nhảy mà chữ bên cạnh đứng yên. */
b { min-width: 45px; font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; }
</style>
