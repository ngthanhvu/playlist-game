<script setup lang="ts">
import { unoFace, type UnoCard, type UnoColor } from '@game/core'

/** `color` là màu đã chọn cho lá đổi màu đang nằm trên bàn. */
const props = defineProps<{ card: UnoCard; color?: UnoColor }>()
const face = computed(() => unoFace(props.card))
const text = computed(() => {
  const { kind, digit } = face.value
  return kind === 'number' ? `${digit}` : kind === 'draw2' ? '+2' : kind === 'wild4' ? '+4' : null
})
const isWild = computed(() => face.value.color === null)
const color = computed(() => face.value.color ?? props.color)
const QUARTERS = ['#e8334a', '#ffb800', '#1b9e5f', '#2673e0']
</script>

<template>
  <span class="card" :class="color === undefined ? 'wild' : `c${color}`" aria-hidden="true">
    <svg viewBox="0 0 100 142">
      <rect x="7" y="7" width="86" height="128" rx="8" class="ground" />
      <g transform="translate(50 71) rotate(24)">
        <ellipse rx="34" ry="54" fill="#fff" />
        <g v-if="isWild" transform="scale(30 50)">
          <path v-for="(fill, i) in QUARTERS" :key="fill" d="M0 0V-1A1 1 0 0 1 1 0z" :fill="fill" :transform="`rotate(${i * 90})`" />
        </g>
      </g>
      <text v-if="text" x="50" y="90" class="big" :class="{ light: isWild, long: text.length > 1 }">{{ text }}</text>
      <g v-else-if="face.kind === 'skip'" class="sign" transform="translate(50 71)"><circle r="19" /><path d="M-13 13 13-13" /></g>
      <g v-else-if="face.kind === 'reverse'" class="sign" transform="translate(50 71) rotate(24)"><path d="M-8 20V-12M-18-3l10-13 10 13M8-20v32M18 3 8 16-2 3" /></g>
      <path v-if="text === '6' || text === '9'" d="M38 98h24" class="under" />
      <text v-if="text" x="22" y="33" class="small" :class="{ long: text.length > 1 }">{{ text }}</text>
      <g v-else-if="face.kind === 'skip'" class="sign mini" transform="translate(22 25)"><circle r="8" /><path d="M-5.500 5.500l11-11" /></g>
      <g v-else-if="face.kind === 'reverse'" class="sign mini" transform="translate(22 25)"><path d="M-4 9V-5M-8.500-1-4-6.500.5-1M4-9V5M8.500 1 4 6.500-.5 1" /></g>
      <path v-else d="m22 13 3.500 8 8.500.6-6.500 5.600 2 8.400L22 31l-7.500 4.600 2-8.400L10 21.600l8.500-.6z" fill="#fff" />
    </svg>
  </span>
</template>

<style scoped>
.card { display: block; width: var(--cw); height: calc(var(--cw) * 1.42); border-radius: calc(var(--cw) * 0.13); background: #fff; box-shadow: 0 0 0 1px rgb(29 26 61 / 25%), 0 calc(var(--cw) * 0.04) calc(var(--cw) * 0.1) rgb(10 8 40 / 32%); color: var(--g); user-select: none; }
.c0 { --g: #e8334a; }
.c1 { --g: #f2a900; }
.c2 { --g: #1b9e5f; }
.c3 { --g: #2673e0; }
.wild { --g: #1d1a3d; }
svg { display: block; width: 100%; height: 100%; }
.ground { fill: var(--g); }
text { font-family: var(--display); text-anchor: middle; }
.big { font-size: 56px; fill: var(--g); stroke: var(--ink); stroke-width: 5; paint-order: stroke fill; }
.big.long { font-size: 42px; }
.big.light { fill: #fff; }
.small { font-size: 25px; fill: #fff; stroke: rgb(29 26 61 / 55%); stroke-width: 3; paint-order: stroke fill; }
.small.long { font-size: 19px; }
.sign { fill: none; stroke: var(--g); stroke-width: 8; stroke-linecap: round; stroke-linejoin: round; }
.mini { stroke: #fff; stroke-width: 3.500; }
.under { stroke: var(--ink); stroke-width: 4; stroke-linecap: round; }
</style>
