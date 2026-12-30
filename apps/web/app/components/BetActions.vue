<script setup lang="ts">
import type { BetMove, BettingView } from '@game/core'

/** Nút bỏ, theo, tố và bảng chọn mức tố, dùng chung cho Poker, Bài cào và Liêng. Đặt trong slot `actions` của TableFrame. */
const props = defineProps<{
  view: BettingView
  names: { fold: string; check: string }
  /** Mức tố tròn theo số này. */
  step: number
}>()
const emit = defineEmits<{ move: [move: BetMove] }>()

const myTurn = computed(() => props.view.turn === props.view.you)
const raising = ref(false)
const amount = ref(0)
const valid = computed(() => {
  const range = props.view.raise
  return range && Number.isSafeInteger(amount.value) && amount.value >= range.min && amount.value <= range.max
})
watch(myTurn, () => (raising.value = false))
const clamp = (value: number) => {
  const { min, max } = props.view.raise!
  // Sát mức tất tay thì giữ nguyên, không làm tròn mất.
  const round = value >= max ? max : Math.round(value / props.step) * props.step
  return Math.min(max, Math.max(min, round || min))
}
const presets = computed(() => {
  const { raise, currentBet, pot, toCall } = props.view
  if (!raise) return []
  // Số chip giữa bàn tính sau khi đã theo.
  const after = pot + toCall
  return [
    { label: 'Vừa', title: 'Tố thêm bằng nửa số chip giữa bàn', to: clamp(currentBet + after / 2) },
    { label: 'Lớn', title: 'Tố thêm bằng cả số chip giữa bàn', to: clamp(currentBet + after) },
    { label: 'Tất tay', title: 'Tố mức cao nhất được phép', to: raise.max },
  ]
})
function openRaise() {
  amount.value = props.view.raise!.min
  raising.value = true
}
function confirmRaise() {
  if (!valid.value) return
  emit('move', { type: 'raise', to: amount.value })
  raising.value = false
}
const fold = () => emit('move', { type: 'fold' })
const callOrCheck = () => emit('move', { type: props.view.toCall > 0 ? 'call' : 'check' })

function onKey(event: KeyboardEvent) {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || !myTurn.value) return
  const key = event.key.toLowerCase()
  if (key === 'escape') raising.value = false
  if (raising.value || (event.target as HTMLElement).closest('input')) return
  if (key === 'c') callOrCheck()
  else if (key === 'f') fold()
  else if (key === 'r' && props.view.raise) openRaise()
}
onMounted(() => addEventListener('keydown', onKey))
onBeforeUnmount(() => removeEventListener('keydown', onKey))
</script>

<template>
  <div v-if="raising && view.raise" class="raise">
    <div class="amount">
      <input type="range" :value="amount" :min="view.raise.min" :max="view.raise.max" step="1" aria-label="Mức tố"
        @input="amount = clamp(($event.target as HTMLInputElement).valueAsNumber)" />
      <input v-model.number="amount" type="number" inputmode="numeric" :min="view.raise.min" :max="view.raise.max" step="1"
        aria-label="Nhập tổng mức tố" :aria-invalid="!valid" @focus="($event.target as HTMLInputElement).select()" />
    </div>
    <div class="presets">
      <button v-for="preset in presets" :key="preset.label" class="btn plain" :title="preset.title" @click="amount = preset.to">
        <span>{{ preset.label }}</span><small>{{ preset.to }}</small>
      </button>
    </div>
    <div class="presets">
      <button class="btn plain" @click="raising = false">Thôi</button>
      <button class="btn wide" :disabled="!valid" @click="confirmRaise">
        <template v-if="valid">
          <span>{{ amount === view.raise.max ? 'Tất tay' : 'Tố lên' }} {{ amount }}</span>
          <small>bỏ thêm {{ amount - view.bets[view.you]! }}</small>
        </template>
        <small v-else>Nhập {{ view.raise.min }} – {{ view.raise.max }}</small>
      </button>
    </div>
  </div>
  <template v-else>
    <button class="btn plain" :disabled="!myTurn" aria-keyshortcuts="F" @click="fold">{{ names.fold }} <kbd>F</kbd></button>
    <button class="btn plain" :disabled="!myTurn" aria-keyshortcuts="C" @click="callOrCheck">
      {{ view.toCall > 0 ? `Theo ${view.toCall}` : names.check }} <kbd>C</kbd>
    </button>
    <button class="btn" :disabled="!view.raise" aria-keyshortcuts="R" @click="openRaise">Tố <kbd>R</kbd></button>
  </template>
</template>

<style scoped>
.amount { display: grid; grid-template-columns: minmax(0, 1fr) 94px; align-items: center; gap: 10px; }
.amount input { min-width: 0; }
.amount input[type=number] { border: 2px solid var(--gold); border-radius: 10px; background: var(--paper); color: var(--ink); text-align: center; font-size: 16px; font-weight: 700; }
.amount input[aria-invalid=true] { border-color: var(--red); }
.raise { display: grid; gap: 8px; width: min(100vw - 24px, 330px); }
.raise input { width: 100%; height: 36px; margin: 0; accent-color: var(--gold); }
.presets { display: flex; gap: 8px; }
.presets .btn { flex: 1; padding: 0 8px; white-space: nowrap; }
.presets .wide { flex: 2; }
.presets :is(span, small) { display: block; line-height: 1.2; }
.presets small { font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; }

@media (max-width: 599px) {
  .btn { padding: 0 16px; }
  /* Bảng tố nổi ngay trên bài của mình, để không đẩy bàn chơi lên. */
  .crowd .raise { position: absolute; left: 50%; bottom: calc(clamp(66px, 19vw, 92px) * 1.42 + 28px + var(--own-extra, 0px)); translate: -50% 0; z-index: 2; gap: 6px; padding: 8px; border-radius: 12px; background: var(--panel); }
  .crowd .raise input { height: 28px; }
  .crowd .raise .btn { min-height: 44px; }
}
@media (min-width: 600px) and (max-width: 1000px) {
  .btn { padding: 0 13px; white-space: nowrap; }
}
@media (min-width: 600px) and (max-height: 500px) {
  .btn { padding: 0 13px !important; white-space: nowrap; }
  /* Bảng tố nổi ở góc phải, cạnh bài, để không đẩy bàn chơi lên. */
  .raise { position: absolute; right: max(12px, env(safe-area-inset-right)); bottom: 18px; z-index: 2; width: 250px; gap: 5px; padding: 8px; border-radius: 12px; background: var(--panel); }
  .raise input { height: 24px; }
  .presets .btn { min-height: 40px !important; padding: 0 4px !important; font-size: 14px; }
}
</style>
