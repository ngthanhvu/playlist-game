<script setup lang="ts">
/** Dãy thẻ chuyển qua lại giữa các phần của một trang. */
const props = defineProps<{ tabs: { id: string; label: string; badge?: string | number }[]; label: string }>()
const model = defineModel<string>({ required: true })
const root = useTemplateRef('root')

function step(by: number) {
  const at = props.tabs.findIndex((tab) => tab.id === model.value)
  const next = (at + by + props.tabs.length) % props.tabs.length
  model.value = props.tabs[next]!.id
  root.value?.querySelectorAll('button')[next]?.focus()
}
</script>

<template>
  <div ref="root" class="tab-bar" :class="{ many: tabs.length > 3 }" role="tablist" :aria-label="label" @keydown.left.prevent="step(-1)" @keydown.right.prevent="step(1)">
    <button
      v-for="tab in tabs" :key="tab.id" type="button" role="tab"
      :aria-selected="model === tab.id" :tabindex="model === tab.id ? 0 : -1" @click="model = tab.id"
    >{{ tab.label }}<b v-if="tab.badge">{{ tab.badge }}</b></button>
  </div>
</template>

<style scoped>
.tab-bar { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 4px; padding: 4px; border-radius: 16px; background: var(--night); box-shadow: inset 0 0 0 2px rgb(255 255 255 / 14%); }
button { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0 6px; min-width: 0; min-height: 40px; padding: 0 4px; border: 0; border-radius: 12px; background: none; color: #fff; font-weight: 700; line-height: 1.2; transition: background-color 0.15s; }
button:hover { background: rgb(255 255 255 / 12%); }
button[aria-selected='true'] { background: var(--gold); color: var(--ink); }
b { padding: 1px 8px; border-radius: 99px; background: rgb(255 255 255 / 18%); font-size: 13px; }
[aria-selected='true'] b { background: rgb(29 26 61 / 14%); }
@media (max-width: 480px) {
  button { font-size: 15px; }
  .many button { position: relative; font-size: 14px; white-space: nowrap; }
  .many b, .many [aria-selected='true'] b { position: absolute; top: -8px; right: 0; background: var(--red); color: #fff; line-height: 18px; padding: 0 6px; }
}
@media (max-width: 359px) { .many button { font-size: 12px; } }
</style>
