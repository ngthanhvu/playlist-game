<script setup lang="ts">
/** Quân ca rô viết tay bằng bút: X đỏ cho người đi trước, O xanh. Nét chạy ra khi quân xuất hiện. */
defineProps<{ x: boolean }>()
</script>

<template>
  <svg class="mark" :class="{ x }" viewBox="0 0 20 20" aria-hidden="true">
    <template v-if="x"><path d="M4.300 4.800Q10 9.500 15.800 15.600" pathLength="1" /><path class="second" d="M15.500 4.200Q9.500 10 4.500 15.800" pathLength="1" /></template>
    <path v-else d="M11 3.900C6 3.200 3.600 7 4 10.600c.5 3.800 3.600 5.800 6.600 5.500 3.600-.4 5.900-3.200 5.500-6.700C15.700 6 13.200 3.900 9.700 4.200" pathLength="1" />
  </svg>
</template>

<style scoped>
.mark { display: block; width: 100%; height: 100%; fill: none; stroke: #2359c4; stroke-width: 2.700; stroke-linecap: round; }
.x { stroke: #dd2f4a; }
path { stroke-dasharray: 1; animation: write 0.26s ease-out backwards; }
.second { animation-delay: 0.16s; }
@keyframes write { from { stroke-dashoffset: 1; stroke-opacity: 0; } }
</style>
