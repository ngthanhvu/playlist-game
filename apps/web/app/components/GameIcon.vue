<script setup lang="ts">
import type { GameId } from '@game/shared'

defineProps<{ game: GameId }>()
</script>

<template>
  <svg viewBox="0 0 80 64" aria-hidden="true">
    <template v-if="game === 'tienlen'">
      <g stroke="#1d1a3d" stroke-width="1.500">
        <rect x="12" y="14" width="28" height="40" rx="4" fill="#fff" transform="rotate(-20 26 54)" />
        <rect x="26" y="10" width="28" height="40" rx="4" fill="#fff" />
        <rect x="40" y="14" width="28" height="40" rx="4" fill="#fff" transform="rotate(20 54 54)" />
      </g>
      <g fill="#1d1a3d" transform="translate(9 20) rotate(-20) scale(0.6)"><SuitIcon :suit="0" /></g>
      <g fill="#dd2f4a" transform="translate(28 18)"><SuitIcon :suit="3" /></g>
      <g fill="#dd2f4a" transform="translate(58 14) rotate(20) scale(0.6)"><SuitIcon :suit="2" /></g>
    </template>
    <template v-else-if="game === 'uno'">
      <g stroke="#fff" stroke-width="3">
        <rect x="14" y="14" width="28" height="40" rx="5" fill="#2673e0" transform="rotate(-18 28 54)" /><rect x="38" y="14" width="28" height="40" rx="5" fill="#ffb800" transform="rotate(18 52 54)" />
        <rect x="26" y="9" width="28" height="42" rx="5" fill="#e8334a" />
      </g>
      <ellipse cx="40" cy="30" rx="9.500" ry="15" fill="#fff" transform="rotate(24 40 30)" /><path d="M36 24.500 41 20v20" fill="none" stroke="#e8334a" stroke-width="5" stroke-linejoin="round" />
    </template>
    <template v-else-if="game === 'xidach'">
      <g stroke="#1d1a3d" stroke-width="1.500"><rect x="14" y="10" width="30" height="43" rx="4" fill="#fff" transform="rotate(-12 29 32)" /><rect x="36" y="11" width="30" height="43" rx="4" fill="#fde4dc" transform="rotate(12 51 32)" /></g>
      <g fill="#1d1a3d" transform="translate(16 20) rotate(-12) scale(1.050)"><SuitIcon :suit="0" /></g>
      <path d="M41 32 55 20l9 17q-13 4-23-5z" fill="#f5b52e" transform="translate(0 -1)" /><circle cx="51" cy="38" r="7" fill="#f4cda4" /><path d="M39 51q9-10 19-2" fill="none" stroke="#dd2f4a" stroke-width="6" stroke-linecap="round" />
    </template>
    <template v-else-if="game === 'baicao'">
      <g stroke="#ffc53d" stroke-width="2" fill="#2b2a7c">
        <rect x="8" y="14" width="27" height="38" rx="4" /><rect x="45" y="14" width="27" height="38" rx="4" />
      </g>
      <circle cx="21.500" cy="33" r="7" fill="#ffc53d" /><circle cx="58.500" cy="33" r="7" fill="#ffc53d" />
      <rect x="25" y="8" width="30" height="44" rx="4" fill="#fff" stroke="#1d1a3d" stroke-width="1.500" />
      <g fill="#dd2f4a"><g v-for="i in 9" :key="i" :transform="`translate(${28 + ((i - 1) % 3) * 8.5} ${13 + Math.floor((i - 1) / 3) * 12}) scale(0.32)`"><SuitIcon :suit="3" /></g></g>
    </template>
    <template v-else-if="game === 'poker'">
      <g v-for="(c, i) in ['#dd2f4a', '#2467c9', '#168a63', '#dd2f4a']" :key="i" :transform="`translate(26 ${48 - i * 8})`">
        <ellipse cy="5" rx="18" ry="8" fill="#1d1a3d" /><ellipse rx="18" ry="8" :fill="c" /><ellipse rx="18" ry="8" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="7 6" /><ellipse rx="10" ry="4" fill="#fff" opacity="0.9" />
      </g>
      <g v-for="(c, i) in ['#ffc53d', '#1d1a3d']" :key="c" :transform="`translate(58 ${50 - i * 8})`">
        <ellipse cy="4" rx="15" ry="7" fill="#1d1a3d" /><ellipse rx="15" ry="7" :fill="c" /><ellipse rx="15" ry="7" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="6 5" />
      </g>
    </template>
    <template v-else-if="game === 'lieng'">
      <g stroke="#1d1a3d" stroke-width="1.500">
        <rect x="7" y="13" width="27" height="39" rx="4" fill="#fff" transform="rotate(-10 20 52)" /><rect x="26.500" y="9" width="27" height="39" rx="4" fill="#fff" /><rect x="46" y="13" width="27" height="39" rx="4" fill="#fff" transform="rotate(10 60 52)" />
      </g>
      <g font-size="19" font-weight="800" text-anchor="middle" fill="#1d1a3d"><text x="16" y="38" transform="rotate(-10 16 36)">Q</text><text x="40" y="34" fill="#dd2f4a">K</text><text x="64" y="38" transform="rotate(10 64 36)">A</text></g>
      <ellipse cx="40" cy="57" rx="13" ry="5.500" fill="#1d1a3d" /><ellipse cx="40" cy="54" rx="13" ry="5.500" fill="#ffc53d" /><ellipse cx="40" cy="54" rx="13" ry="5.500" fill="none" stroke="#fff" stroke-width="2.500" stroke-dasharray="5 4" />
    </template>
    <template v-else-if="game === 'baucua'">
      <rect x="6" y="6" width="68" height="52" rx="6" fill="#fffaf0" stroke="#7a1f22" stroke-width="2" /><path d="M28.700 6v52M51.300 6v52M6 32h68" stroke="#7a1f22" stroke-width="1.500" />
      <BauCuaArt v-for="face in 6" :key="face" :face="face - 1" :x="7.5 + ((face - 1) % 3) * 22.6" :y="8 + Math.floor((face - 1) / 3) * 26" width="20" height="22" />
    </template>
    <template v-else-if="game === 'loto'">
      <rect x="5" y="22" width="52" height="36" rx="4" fill="#fffaf0" stroke="#8f2350" stroke-width="2" /><path d="M15.400 22v36M25.800 22v36M36.200 22v36M46.600 22v36M5 34h52M5 46h52" stroke="#d8577a" stroke-width="1.200" />
      <g fill="#8f2350"><circle cx="10.200" cy="28" r="3.400" /><circle cx="31" cy="28" r="3.400" /><circle cx="20.600" cy="40" r="3.400" /><circle cx="41.400" cy="40" r="3.400" /><circle cx="51.800" cy="40" r="3.400" /><circle cx="10.200" cy="52" r="3.400" /><circle cx="41.400" cy="52" r="3.400" /></g>
      <circle cx="60" cy="21" r="16" fill="#c9821a" /><circle cx="60" cy="19" r="16" fill="#ffc53d" /><circle cx="60" cy="19" r="11.500" fill="#fffaf0" /><text x="60" y="24.500" font-size="15" font-weight="800" text-anchor="middle" fill="#dd2f4a">45</text>
    </template>
    <template v-else-if="game === 'cotuong'">
      <g v-for="(color, i) in ['#183442', '#b52227']" :key="color" :transform="i ? 'translate(50 39)' : 'translate(28 24)'">
        <circle cy="3" r="21" fill="#a65c29" />
        <circle r="21" fill="#ffe1a1" />
        <circle r="17" fill="none" :stroke="color" stroke-width="2" />
        <text y="5" text-anchor="middle" font-size="14" font-weight="900" :fill="color">{{ i ? 'Xe' : 'Mã' }}</text>
      </g>
    </template>
    <template v-else-if="game === 'caro'">
      <rect x="14" y="6" width="52" height="52" rx="4" fill="#fff" /><path d="M31.300 6v52M48.700 6v52M14 23.300h52M14 40.700h52" stroke="#8fb9d8" stroke-width="1.500" />
      <g fill="none" stroke-width="4" stroke-linecap="round">
        <path d="m18 10 9 9m0-9-9 9M35.500 27.500l9 9m0-9-9 9M53 45l9 9m0-9-9 9" stroke="#dd2f4a" /><circle cx="57.500" cy="14.500" r="5" stroke="#2467c9" /><circle cx="22.500" cy="49.500" r="5" stroke="#2467c9" />
      </g>
    </template>
    <template v-else-if="game === 'cangua'">
      <rect x="6" y="6" width="68" height="52" rx="8" fill="#fbf4e4" stroke="#6b3f23" stroke-width="2.500" />
      <rect x="11" y="11" width="18" height="18" rx="4" fill="#dbeafe" stroke="#2563eb" stroke-width="1.500" />
      <rect x="51" y="11" width="18" height="18" rx="4" fill="#fef3c7" stroke="#e59a16" stroke-width="1.500" />
      <rect x="11" y="35" width="18" height="18" rx="4" fill="#fde2e5" stroke="#d93848" stroke-width="1.500" />
      <rect x="51" y="35" width="18" height="18" rx="4" fill="#d1fae5" stroke="#168a5b" stroke-width="1.500" />
      <path d="M34 48h16l-1.8-6.4c2.5-2.6 3.7-5.9 3.4-10-.2-4.7-3.2-8.4-7.5-9.8L42.3 19l-2.6 2.8c-4 .8-7.2 4-8.2 8.2l3.8 2.5 3.9-1.4c-.9 2.8-3 5.2-4.8 8L34 48Z" fill="#d93848" stroke="#fffdf8" stroke-width="2" stroke-linejoin="round" />
      <circle cx="39.5" cy="27.2" r="1.5" fill="#fffdf8" />
      <rect x="53" y="36" width="18" height="18" rx="4" fill="#fffdf8" stroke="#1d1a3d" stroke-width="1.500" />
      <circle cx="58" cy="41" r="1.8" fill="#d93848" /><circle cx="66" cy="41" r="1.8" fill="#d93848" />
      <circle cx="58" cy="45" r="1.8" fill="#d93848" /><circle cx="66" cy="45" r="1.8" fill="#d93848" />
      <circle cx="58" cy="49" r="1.8" fill="#d93848" /><circle cx="66" cy="49" r="1.8" fill="#d93848" />
    </template>
    <template v-else>
      <rect x="4" y="14" width="72" height="38" rx="19" fill="#a5512f" stroke="#fffaf0" stroke-width="2.500" />
      <path d="M22 14v38M40 14v38M58 14v38M22 33h36" stroke="#fffaf0" stroke-width="2" />
      <ellipse cx="13" cy="33" rx="4.500" ry="6" fill="#dd2f4a" stroke="#fff" /><ellipse cx="67" cy="33" rx="4.500" ry="6" fill="#dd2f4a" stroke="#fff" />
      <g fill="#fffaf0" stroke="#5e2d1a" stroke-width="0.700"><circle cx="28" cy="22" r="3" /><circle cx="33.500" cy="25" r="3" /><circle cx="46" cy="22" r="3" /><circle cx="51.500" cy="24" r="3" /><circle cx="48" cy="27.500" r="3" /><circle cx="29" cy="43" r="3" /><circle cx="34" cy="41" r="3" /><circle cx="49" cy="43" r="3" /></g>
    </template>
  </svg>
</template>

<style scoped>
svg { display: block; width: 100%; height: auto; overflow: visible; }
</style>
