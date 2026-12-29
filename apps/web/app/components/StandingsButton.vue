<script setup lang="ts">
import type { Standing } from '@game/shared'

/** Nút cúp ở góc bàn, mở bảng xếp hạng giữa ván. */
defineProps<{ standings: Standing[]; you: number; target: number; over: boolean }>()
const open = ref(false)
const button = useTemplateRef('button')
const panel = useTemplateRef('panel')

const onPointer = (event: Event) => {
  const at = event.target as Node
  if (!panel.value?.contains(at) && !button.value?.contains(at)) open.value = false
}
const onKey = (event: KeyboardEvent) => {
  if (event.key === 'Escape') open.value = false
}
onMounted(() => {
  document.addEventListener('pointerdown', onPointer, true)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointer, true)
  document.removeEventListener('keydown', onKey)
})
</script>

<template>
  <button ref="button" class="cup" aria-label="Bảng xếp hạng" :aria-expanded="open" @click="open = !open">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v2h4v3c0 3-2 5-4.600 5.300A6 6 0 0 1 13.200 16v2.500H17V21H7v-2.500h3.800V16a6 6 0 0 1-4.200-2.700C4 13 2 11 2 8V5h4Zm0 4.500H4.400c0 1.500.6 2.600 1.800 3.100L6 9.500Zm12 0v2l-.2 1.100c1.200-.5 1.800-1.600 1.800-3.100Z" /></svg>
  </button>
  <!-- Ra ngoài bàn, vì góc bàn nằm dưới các lớp khác. -->
  <Teleport to="body">
    <section v-if="open" ref="panel" class="board sheet" aria-label="Bảng xếp hạng">
      <h2>Xếp hạng</h2>
      <StandingsTable :standings="standings" :you="you" :target="target" :over="over" />
    </section>
  </Teleport>
</template>

<style scoped>
.cup { position: relative; display: grid; place-items: center; min-width: 40px; height: 36px; padding: 0 8px; border: 0; border-radius: 12px; background: var(--night); box-shadow: 0 0 0 2px rgb(255 255 255 / 16%); }
.cup::after { content: ''; position: absolute; inset: -6px -3px; }
.cup:hover, .cup[aria-expanded='true'] { box-shadow: 0 0 0 2px var(--gold); }
svg { width: 24px; fill: var(--gold); }
.board { position: fixed; z-index: 12; top: calc(66px + env(safe-area-inset-top)); left: 50%; display: grid; gap: 4px; width: min(460px, 100vw - 24px); max-height: calc(100dvh - 80px); padding: 14px 16px; overflow: auto; translate: -50% 0; animation: drop 0.3s cubic-bezier(0.25, 1.5, 0.5, 1); }
@keyframes drop { from { transform: translateY(-24px) scale(0.92); opacity: 0; } }
h2 { font: 400 22px/1.3 var(--display); color: var(--red); text-align: center; }
@media (max-height: 500px) {
  .board { top: 8px; max-height: calc(100dvh - 16px); }
}
</style>
