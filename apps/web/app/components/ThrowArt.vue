<script setup lang="ts">
import { THROWS, type ThrowId } from '@game/shared'

/** Món đồ lúc cầm trên tay, và lúc đã trúng đích (`hit`). */
defineProps<{ item: ThrowId; hit?: boolean }>()

/** Vệt bắn tung tóe: các giọt tròn quanh tâm, xa gần khác nhau. */
const drops = Array.from({ length: 11 }, (_, i) => {
  const angle = (i / 11) * Math.PI * 2
  const reach = [22, 28, 18, 26][i % 4]!
  return { x: 32 + Math.cos(angle) * reach, y: 32 + Math.sin(angle) * reach, r: [5, 3, 6.5, 4][i % 4]! }
})
const holes = [[25, 12], [32, 10], [39, 12], [25, 42], [32, 40], [39, 42], [25, 50], [32, 48], [39, 50], [32, 56], [28, 30], [36, 30]]
</script>

<template>
  <svg class="throw" :class="[item, { hit }]" viewBox="0 0 64 64" role="img" :aria-label="THROWS[item].name">
    <template v-if="item === 'hoa'">
      <template v-if="!hit">
        <path fill="none" stroke="#168a63" stroke-width="4" stroke-linecap="round" d="M32 34q-3 14 2 27" /><path fill="#1b9e5f" d="M33 52q11-10 17-3-7 9-17 3Z" />
        <g fill="#ff8fb0"><ellipse cx="17" cy="25" rx="7" ry="14" transform="rotate(-50 17 25)" /><ellipse cx="47" cy="25" rx="7" ry="14" transform="rotate(50 47 25)" /></g>
        <g fill="#f4557f"><ellipse cx="23" cy="20" rx="8" ry="16" transform="rotate(-24 23 20)" /><ellipse cx="41" cy="20" rx="8" ry="16" transform="rotate(24 41 20)" /></g>
        <ellipse cx="32" cy="20" rx="9" ry="17" fill="#ffb3c8" /><circle cx="32" cy="31" r="5" fill="#ffc53d" />
      </template>
      <g v-else fill="#f4557f">
        <path v-for="(d, i) in drops" :key="i" :transform="`translate(${d.x} ${d.y}) scale(${d.r / 8})`" :fill="i % 2 ? '#ffb3c8' : '#f4557f'" d="M0 8C-14-3-7-11 0-4 7-11 14-3 0 8Z" />
        <path transform="translate(32 33) scale(1.7)" d="M0 8C-14-3-7-11 0-4 7-11 14-3 0 8Z" />
      </g>
    </template>

    <template v-else-if="item === 'bia'">
      <template v-if="!hit">
        <path fill="none" stroke="#e8f1ff" stroke-width="6" d="M44 28h7q6 0 6 7v9q0 7-7 7h-6" /><path fill="#ffb21c" stroke="#e8f1ff" stroke-width="4" d="M12 20h33v36q0 4-4 4H16q-4 0-4-4Z" />
        <path stroke="#ffd877" stroke-width="4" stroke-linecap="round" d="M21 32v18M29 32v18M37 32v18" /><path fill="#fff" d="M9 22a8 8 0 0 1 8-10 10 10 0 0 1 17-3 9 9 0 0 1 14 11q0 6-6 5l-3 7q-3 3-5-1l-2-6H15q-6 1-6-3Z" />
      </template>
      <template v-else><circle v-for="(d, i) in drops" :key="i" :cx="d.x" :cy="d.y" :r="d.r" :fill="i % 2 ? '#fff' : '#ffb21c'" /><text x="32" y="40">Dzô!</text></template>
    </template>

    <template v-else-if="item === 'cachua' || item === 'trung'">
      <template v-if="!hit && item === 'cachua'">
        <ellipse cx="32" cy="36" rx="25" ry="23" fill="#e8334a" /><ellipse cx="22" cy="28" rx="5" ry="7" fill="#ff8b93" transform="rotate(30 22 28)" />
        <path fill="#1b9e5f" d="M32 19 18 13l11 1 2-9 5 8 11-2-10 6 6 7Z" />
      </template>
      <template v-else-if="!hit"><path fill="#fff3dc" d="M32 5c12 0 21 19 21 33a21 21 0 0 1-42 0C11 24 20 5 32 5Z" /><ellipse cx="24" cy="24" rx="4" ry="8" fill="#fff" transform="rotate(20 24 24)" /></template>
      <g v-else class="splat">
        <circle v-for="(d, i) in drops" :key="i" :cx="d.x" :cy="d.y" :r="d.r" /><circle cx="32" cy="32" r="20" /><path d="M20 40h8v18q-4 6-8 0ZM36 40h9v11q-5 6-9 0Z" />
        <circle class="core" cx="31" cy="30" r="10" /><circle cx="28" cy="27" r="3" fill="#fff" fill-opacity=".7" />
      </g>
    </template>

    <template v-else-if="item === 'dep'">
      <template v-if="!hit">
        <path fill="#fff7dc" stroke="#c9ae74" stroke-width="2" d="M32 2c11 0 15 9 14 20-1 8-3 10-2 18 1 13-3 22-12 22s-13-9-12-22c1-8-1-10-2-18C17 11 21 2 32 2Z" />
        <circle v-for="([x, y], i) in holes" :key="i" :cx="x" :cy="y" r="2.200" fill="#c9ae74" /><path fill="#f2dfae" stroke="#c9ae74" stroke-width="2" d="M15 20q17-10 34 0l-2 13q-15-9-30 0Z" />
        <path stroke="#c9ae74" stroke-width="3" stroke-linecap="round" stroke-dasharray=".1 6" d="M20 23q12-6 25 1" fill="none" />
      </template>
      <template v-else><path fill="#ffc53d" stroke="#dd2f4a" stroke-width="3" stroke-linejoin="round" d="m32 2 7 14 14-8-4 15 14 6-13 8 7 14-15-3-3 14-9-11-11 10 0-15-16 1 9-12L1 25l15-4L13 7l13 9Z" /><text x="32" y="40">Bốp!</text></template>
    </template>

    <template v-else>
      <template v-if="!hit">
        <path fill="none" stroke="#7d8bb0" stroke-width="3" d="M11 22C11-4 53-4 53 22" /><path fill="#2673e0" d="M8 22h48l-6 36q-1 4-5 4H19q-4 0-5-4Z" /><path fill="#174fa3" d="m11 38 1 6h40l1-6Z" /><ellipse cx="32" cy="22" rx="24" ry="7" fill="#8fd2ff" />
      </template>
      <template v-else>
        <path v-for="(d, i) in drops" :key="i" :transform="`translate(${d.x} ${d.y}) scale(${d.r / 5})`" :fill="i % 2 ? '#bfe6ff' : '#4aa8f2'" d="M0-8Q7 1 5 4 0 9-5 4-7 1 0-8Z" />
        <path fill="#4aa8f2" fill-opacity=".85" d="M8 30q6-14 12-6 5-20 12-8 9-14 12 6 9-8 12 8-2 20-24 20T8 30Z" />
      </template>
    </template>
  </svg>
</template>

<style scoped>
.throw { display: block; overflow: visible; }
.cachua .splat { fill: #e8334a; }
.cachua .core { fill: #ff8b93; }
.trung .splat { fill: #fff8ea; }
.trung .core { fill: #ffb800; }
text { font: 400 17px var(--display); fill: #fff; stroke: var(--red-deep); stroke-width: 6; stroke-linejoin: round; paint-order: stroke fill; text-anchor: middle; }
</style>
