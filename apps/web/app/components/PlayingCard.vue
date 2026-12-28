<script setup lang="ts">
import { RANKS, isRed, rankOf, suitOf, type Card } from '@game/core'

/** Lá bài Tây vẽ hoàn toàn bằng SVG. J là lính nón dấu, Q là hoàng hậu khăn vành, K là vua đội miện. */
const props = defineProps<{ card: Card }>()
const rank = computed(() => RANKS[rankOf(props.card)]!)
const suit = computed(() => suitOf(props.card))
const red = computed(() => isRed(props.card))
const face = computed(() => ('JQK'.includes(rank.value) ? rank.value : null))

const [L, C, R] = [50, 67, 84]
/** Chỗ đặt nút bài; nửa dưới lộn ngược như bài thật. */
const PIPS: Record<string, [number, number][]> = {
  2: [[C, 26], [C, 118]],
  3: [[C, 26], [C, 72], [C, 118]],
  4: [[L, 26], [R, 26], [L, 118], [R, 118]],
  5: [[L, 26], [R, 26], [C, 72], [L, 118], [R, 118]],
  6: [[L, 26], [R, 26], [L, 72], [R, 72], [L, 118], [R, 118]],
  7: [[L, 26], [R, 26], [C, 49], [L, 72], [R, 72], [L, 118], [R, 118]],
  8: [[L, 26], [R, 26], [C, 49], [L, 72], [R, 72], [C, 95], [L, 118], [R, 118]],
  9: [[L, 24], [R, 24], [L, 56], [R, 56], [C, 72], [L, 88], [R, 88], [L, 120], [R, 120]],
  10: [[L, 24], [R, 24], [C, 40], [L, 56], [R, 56], [L, 88], [R, 88], [C, 104], [L, 120], [R, 120]],
}
const pips = computed(() => PIPS[rank.value] ?? [])
</script>

<template>
  <span class="card" :class="{ red }" aria-hidden="true">
    <svg viewBox="0 0 100 142">
      <text x="20" y="34" :class="{ ten: rank === '10' }">{{ rank }}</text>
      <g transform="translate(8 40)"><SuitIcon :suit="suit" /></g>

      <g v-for="([x, y], i) in pips" :key="i" :transform="`translate(${x} ${y}) rotate(${y > 72 ? 180 : 0}) scale(0.88) translate(-12 -12)`"><SuitIcon :suit="suit" /></g>

      <template v-if="rank === 'A'">
        <circle cx="64" cy="86" r="31" class="ring" /><circle cx="64" cy="86" r="26" class="ring dots" />
        <g transform="translate(64 86) scale(1.7) translate(-12 -12)"><SuitIcon :suit="suit" /></g>
      </template>

      <g v-if="face" class="figure">
        <rect x="38" y="16" width="55" height="118" rx="7" class="frame" />
        <template v-if="face === 'J'">
          <path d="M87 134V34" stroke="#8a5a2b" stroke-width="3" /><path d="m87 20 5 15h-10z" fill="#c9d3e6" />
        </template>
        <template v-if="face === 'Q'">
          <ellipse cx="65" cy="58" rx="25" ry="17" class="robe" /><ellipse cx="65" cy="60" rx="20" ry="13" class="gold" /><ellipse cx="65" cy="62" rx="16" ry="11" class="robe" />
        </template>
        <path d="M39 134v-14q3-18 26-20 23 2 27 20v14z" class="robe" />
        <path d="M54 101q11 16 22 0l5 3q-16 24-32 0z" class="gold" />
        <circle cx="65" cy="124" r="5.500" class="gold" />
        <path d="M59 88h12v13q-6 6-12 0z" fill="#dfa97c" />
        <ellipse cx="65" cy="78" rx="14" ry="16" fill="#f4cda4" />
        <template v-if="face === 'J'">
          <path d="M44 68 65 42l21 26q-21 9-42 0z" class="gold" /><path d="M52 61q13 6 26 0" class="line" /><circle cx="65" cy="41" r="4" class="robe" />
        </template>
        <template v-if="face === 'Q'">
          <path d="M51 78c-2-20 30-20 28 0-3-8-8-10-14-10s-11 2-14 10z" fill="#2a1c28" />
          <circle cx="50" cy="86" r="2.500" class="gold" /><circle cx="80" cy="86" r="2.500" class="gold" />
        </template>
        <template v-if="face === 'K'">
          <ellipse cx="45" cy="58" rx="7" ry="4" class="gold" /><ellipse cx="85" cy="58" rx="7" ry="4" class="gold" />
          <path d="M49 69V56l6-4V41h20v11l6 4v13q-16-7-32 0z" class="robe" /><path d="M49 69v-6q16-7 32 0v6q-16-7-32 0z" class="gold" /><circle cx="65" cy="50" r="4.500" class="gold" />
          <path d="M54 86q11 5 22 0-2 18-11 22-9-4-11-22z" fill="#2a1c28" />
        </template>
        <circle cx="59.500" cy="78" r="1.900" fill="#2a1c28" /><circle cx="70.500" cy="78" r="1.900" fill="#2a1c28" />
        <path d="M61 86.500q4 3 8 0" fill="none" :stroke="face === 'K' ? '#fff' : '#b3283f'" stroke-width="2" stroke-linecap="round" />
      </g>
    </svg>
  </span>
</template>

<style scoped>
.card {
  display: block;
  width: var(--cw);
  height: calc(var(--cw) * 1.42);
  border-radius: calc(var(--cw) * 0.11);
  background: linear-gradient(160deg, #fff, #f6f0e2);
  box-shadow: 0 0 0 1px rgb(29 26 61 / 28%), 0 calc(var(--cw) * 0.04) calc(var(--cw) * 0.1) rgb(10 8 40 / 32%);
  color: #22204a;
  user-select: none;
}
.red { color: #d5203f; }
svg { display: block; width: 100%; height: 100%; fill: currentColor; }
text { font: 800 34px var(--body); text-anchor: middle; }
.ten { letter-spacing: -4px; font-size: 32px; }
.ring { fill: none; stroke: currentColor; stroke-width: 1.500; opacity: 0.5; }
.dots { stroke-width: 4; stroke-dasharray: 1.500 4; }
.frame { fill: #e4e6f8; stroke: #d99a3a; stroke-width: 2; }
.red .frame { fill: #fde4dc; }
.robe { fill: #3b3f9e; }
.red .robe { fill: #d5304a; }
.gold { fill: #f5b52e; }
.line { fill: none; stroke: #a56a16; stroke-width: 2; }
</style>
