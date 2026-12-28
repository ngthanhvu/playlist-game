<script setup lang="ts">
/** Sỏi trong một ô: viên quan lớn ở giữa, dân xếp xoắn ốc quanh tâm. */
const props = defineProps<{ dan: number; quan: boolean }>()
const MOST = 30
/** Ít dân thì viên to và thưa, nhiều dân thì tự khít lại cho vừa ô. */
const gap = computed(() => Math.min(props.quan ? 11 : 15, 42 / Math.sqrt(Math.min(props.dan, MOST) + (props.quan ? 6 : 0))))
const stones = computed(() =>
  Array.from({ length: Math.min(props.dan, MOST) }, (_, i) => {
    const n = i + (props.quan ? 6 : 0)
    const r = props.dan === 1 && !props.quan ? 0 : gap.value * Math.sqrt(n + 0.6)
    return { x: 50 + r * Math.cos(n * 2.4), y: 50 + r * Math.sin(n * 2.4), tone: i % 3 }
  }),
)
</script>

<template>
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <g v-if="quan" class="quan"><ellipse cx="50" cy="50" rx="18" ry="21" /><ellipse class="shine" cx="44" cy="41" rx="5" ry="7" /></g>
    <circle v-for="(stone, i) in stones" :key="i" :class="`tone${stone.tone}`" :cx="stone.x" :cy="stone.y" :r="gap * 0.8" />
  </svg>
</template>

<style scoped>
svg { display: block; width: 100%; height: 100%; min-height: 0; }
.quan { fill: #dd2f4a; stroke: var(--gold); stroke-width: 4; }
.shine { fill: #fff; fill-opacity: 0.55; stroke: none; }
/* Viên mới rơi từ trên xuống rồi nảy nhẹ. */
circle { stroke: rgb(60 25 15 / 60%); stroke-width: 1.500; transform-box: fill-box; transform-origin: center; animation: fall 0.28s cubic-bezier(0.3, 1.7, 0.5, 1); }
@keyframes fall { from { transform: translateY(-190%) scale(1.5); opacity: 0; } }
.tone0 { fill: #fff6df; }
.tone1 { fill: #e9c79a; }
.tone2 { fill: #b7cbd6; }
</style>
