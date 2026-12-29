<script setup lang="ts">
import { STICKERS, type StickerId } from '@game/shared'

/** Sticker là mặt nạ Ông Địa của đội múa lân, mỗi cái một vẻ mặt. */
defineProps<{ sticker: StickerId }>()
</script>

<template>
  <svg class="sticker" viewBox="0 0 120 124" role="img" :aria-label="STICKERS[sticker]">
    <!-- Viền trắng như cắt từ giấy dán -->
    <g fill="#fff" stroke="#fff" stroke-width="10" stroke-linejoin="round">
      <circle cx="60" cy="13" r="8" /><circle cx="15" cy="60" r="9" /><circle cx="105" cy="60" r="9" /><ellipse cx="60" cy="56" rx="45" ry="42" />
    </g>
    <g class="skin" :class="sticker">
      <circle cx="15" cy="60" r="9" /><circle cx="105" cy="60" r="9" /><ellipse cx="60" cy="56" rx="45" ry="42" />
    </g>
    <path class="ink" d="M60 5a8 8 0 0 1 6 13q-6 6-12 0a8 8 0 0 1 6-13ZM45 21q15-10 30 0-15-3-30 0Z" />
    <g fill="#ff8f8f"><circle cx="28" cy="67" r="9" /><circle cx="92" cy="67" r="9" /></g>
    <path class="line" d="M56 60q4 5 8 0" />

    <template v-if="sticker === 'cuoi'">
      <path class="line" d="M31 51q8-13 16 0M73 51q8-13 16 0" />
      <path class="mouth" d="M35 68h50q-3 24-25 24T35 68Z" /><path fill="#ff7b86" d="M47 86q13-10 26 0-6 6-13 6t-13-6Z" />
    </template>
    <template v-else-if="sticker === 'khoc'">
      <path class="line" d="M29 40l16-5M91 40l-16-5M31 50q8 7 16 0M73 50q8 7 16 0" />
      <path fill="#5ab4f5" d="M33 55h11v30q-6 9-11 0ZM76 55h11v30q-6 9-11 0Z" />
      <path class="mouth" d="M47 84q13-20 26 0-13 5-26 0Z" />
    </template>
    <template v-else-if="sticker === 'gian'">
      <path class="line thick" d="M29 35l19 9M91 35l-19 9" /><circle class="ink" cx="40" cy="52" r="5" /><circle class="ink" cx="80" cy="52" r="5" />
      <path class="line white" d="M41 72h38v13H41ZM51 72v13M60 72v13M69 72v13" />
    </template>
    <template v-else-if="sticker === 'ngau'">
      <path class="ink" d="M23 42h74v6q-3 17-17 17-13 0-16-15h-8q-3 15-16 15-14 0-17-17Z" /><path stroke="#fff" stroke-width="4" stroke-linecap="round" d="M34 57l8-10M75 57l8-10" />
      <path class="line" d="M44 78q18 10 32-5" />
    </template>
    <template v-else-if="sticker === 'ha'">
      <path class="line" d="M31 31q8-6 16 0M73 31q8-6 16 0" />
      <g class="line white"><circle cx="39" cy="50" r="11" /><circle cx="81" cy="50" r="11" /></g>
      <circle class="ink" cx="39" cy="50" r="4" /><circle class="ink" cx="81" cy="50" r="4" /><ellipse class="mouth" cx="60" cy="81" rx="9" ry="11" />
    </template>
    <template v-else-if="sticker === 'thuong'">
      <path fill="#dd2f4a" d="M39 62C20 48 27 35 34 36q4 1 5 6 1-5 5-6c7-1 14 12-5 26ZM81 62C62 48 69 35 76 36q4 1 5 6 1-5 5-6c7-1 14 12-5 26Z" />
      <path class="mouth" d="M43 72h34q-3 16-17 16T43 72Z" />
    </template>
    <template v-else-if="sticker === 'lau'">
      <path class="line" d="M30 50h18M72 50h18M50 80q10-5 20 0" /><path class="line blue" d="M84 20h11L84 32h11M101 6h8l-8 9h8" />
    </template>
    <template v-else>
      <path class="line" d="M31 50q8-11 16 0" /><circle class="ink" cx="80" cy="49" r="6" />
      <path class="mouth" d="M36 69h42q-3 20-21 20T36 69Z" />
      <path class="line hand" d="M83 82q9-4 9-17 9-3 9 9v7h11q5 1 4 7l-3 14q-1 5-6 5H83Z" />
    </template>

    <text x="60" y="117" text-anchor="middle">{{ STICKERS[sticker] }}</text>
  </svg>
</template>

<style scoped>
.sticker { display: block; overflow: visible; filter: drop-shadow(0 3px 3px rgb(10 8 40 / 35%)); }
.skin { fill: #ffc98f; }
.skin.gian { fill: #ff8d6b; }
.skin.khoc { fill: #ffd9b0; }
.ink { fill: #1d1a3d; }
.line { fill: none; stroke: #1d1a3d; stroke-width: 4.500; stroke-linecap: round; stroke-linejoin: round; }
.white { fill: #fff; }
.hand { fill: #ffc98f; }
.blue { stroke: #2673e0; }
.thick { stroke-width: 7; }
.mouth { fill: #7a1426; stroke: #1d1a3d; stroke-width: 3.500; stroke-linejoin: round; }
text { font: 400 23px var(--display); fill: var(--gold); stroke: var(--red-deep); stroke-width: 7; stroke-linejoin: round; paint-order: stroke fill; }
</style>
