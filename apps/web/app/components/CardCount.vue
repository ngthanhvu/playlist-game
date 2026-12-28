<script setup lang="ts">
/** Một lá úp với số lá còn lại ở giữa. */
defineProps<{ count: number }>()
</script>

<template><span class="back" role="img" :aria-label="`Còn ${count} lá`"><b>{{ count }}</b></span></template>

<style scoped>
.back {
  display: grid;
  place-items: center;
  flex: none;
  width: var(--mini, 30px);
  height: calc(var(--mini, 30px) * 1.4);
  background: var(--card-back) center / 100% 100%;
  filter: drop-shadow(3px 2px 0 rgb(255 250 240 / 55%)) drop-shadow(0 3px 3px rgb(10 8 40 / 40%));
}
b { min-width: 1.5em; padding: 0 2px; border-radius: 6px; background: var(--gold); color: var(--ink); font-size: calc(var(--mini, 30px) * 0.5); line-height: 1.45; text-align: center; font-variant-numeric: tabular-nums; }
</style>
