<script setup lang="ts">
import { AVATARS } from '@game/shared'

/** Nhân vật vẽ bằng các mảng phẳng; mỗi người là một bộ thông số ghép từ cùng các phần. */
interface Look {
  bg: string
  skin: string
  hair: string
  shirt: string
  style: 'nonla' | 'short' | 'bald' | 'bun' | 'curly' | 'cap' | 'braids' | 'turban' | 'spiky' | 'cat'
  scarf?: boolean
  glasses?: boolean
  beard?: boolean
  mustache?: boolean
  blush?: boolean
}
const LOOKS: Look[] = [
  { bg: '#e9b21c', skin: '#f0c49a', hair: '#2a2015', shirt: '#7a3b8f', style: 'nonla', blush: true },
  { bg: '#8fb8a4', skin: '#d79c6c', hair: '#2a2015', shirt: '#2a2015', style: 'short', scarf: true, mustache: true },
  { bg: '#9cc3e6', skin: '#f3cda8', hair: '#3b2616', shirt: '#fffdf5', style: 'short', glasses: true },
  { bg: '#d98f6a', skin: '#e6b48a', hair: '#e8e4da', shirt: '#6b4a2f', style: 'short', beard: true },
  { bg: '#c9a3cf', skin: '#ecc199', hair: '#8d8a86', shirt: '#b5213a', style: 'bun', glasses: true },
  { bg: '#f0a35e', skin: '#c98a5a', hair: '#2a1a12', shirt: '#2360b5', style: 'curly', blush: true },
  { bg: '#a9cf8c', skin: '#eebd92', hair: '#2a2015', shirt: '#2360b5', style: 'cap' },
  { bg: '#f3b7c0', skin: '#f5d0ad', hair: '#3b2616', shirt: '#23804a', style: 'braids', blush: true },
  { bg: '#b9b2e0', skin: '#dfa87a', hair: '#2a2015', shirt: '#e0701f', style: 'bald', mustache: true },
  { bg: '#e6c9a0', skin: '#e3b389', hair: '#1f3a5c', shirt: '#1f3a5c', style: 'turban', beard: true },
  { bg: '#7fc6c9', skin: '#efc096', hair: '#2a2015', shirt: '#e9b21c', style: 'spiky' },
  { bg: '#c7d3a0', skin: '#e39a4b', hair: '#8f4f1c', shirt: '#b5213a', style: 'cat' },
]
const props = defineProps<{ avatar: number }>()
const look = computed(() => LOOKS[props.avatar] ?? LOOKS[0]!)
</script>

<template>
  <svg class="avatar" viewBox="0 0 64 64" role="img" :aria-label="AVATARS[avatar] ?? AVATARS[0]">
    <circle cx="32" cy="32" r="32" :fill="look.bg" />

    <!-- Tóc phía sau đầu -->
    <g :fill="look.hair">
      <path v-if="look.style === 'nonla'" d="M17 28h30l3 26H14z" />
      <circle v-if="look.style === 'bun'" cx="32" cy="12" r="7" />
      <template v-if="look.style === 'curly'">
        <circle cx="19" cy="26" r="9" /><circle cx="45" cy="26" r="9" /><circle cx="25" cy="17" r="9" />
        <circle cx="39" cy="17" r="9" /><circle cx="16" cy="37" r="7" /><circle cx="48" cy="37" r="7" />
      </template>
      <template v-if="look.style === 'braids'">
        <path d="M18 34q-9 3-7 17 5 3 8-1zM46 34q9 3 7 17-5 3-8-1z" />
        <path d="M11 45h9v4h-9zM44 45h9v4h-9z" fill="#b5213a" />
      </template>
    </g>

    <!-- Thân áo, giới hạn trong hình tròn -->
    <path d="M12.500 57.300C15 51 23 48.500 32 48.500s17 2.500 19.500 8.800A32 32 0 0 1 32 64a32 32 0 0 1-19.500-6.700z" :fill="look.shirt" />

    <template v-if="look.style === 'cat'">
      <path d="M17 30 16 13l12 8h8l12-8-1 17z" :fill="look.skin" />
      <path d="m19.500 23-.6-5.500 5 3.500zM44.500 23l.6-5.500-5 3.500z" fill="#f3b7c0" />
      <ellipse cx="32" cy="35" rx="17" ry="14.500" :fill="look.skin" />
      <path d="M32 21v6M26.500 22l1 5M37.500 22l-1 5" :stroke="look.hair" stroke-width="2.400" stroke-linecap="round" />
      <ellipse cx="32" cy="41" rx="8" ry="6" fill="#fffdf5" />
      <path d="M29.500 37.500h5L32 40.500z" fill="#b5213a" />
      <path d="M14 37l8 1.500M14 43l8-1.500M50 37l-8 1.500M50 43l-8-1.500" stroke="#fffdf5" stroke-width="1.300" stroke-linecap="round" />
      <ellipse cx="25" cy="33" rx="2.200" ry="3" fill="#2a2015" /><ellipse cx="39" cy="33" rx="2.200" ry="3" fill="#2a2015" />
      <path d="M32 40.500q-1 3-4 2.500M32 40.500q1 3 4 2.500" fill="none" stroke="#2a2015" stroke-width="1.400" stroke-linecap="round" />
    </template>

    <template v-else>
      <path d="M27 43h10v7q-5 4-10 0z" :fill="look.skin" />
      <circle cx="18.500" cy="35" r="3.200" :fill="look.skin" /><circle cx="45.500" cy="35" r="3.200" :fill="look.skin" />
      <ellipse cx="32" cy="33.500" rx="13.500" ry="14.500" :fill="look.skin" />

      <g v-if="look.blush" fill="#e2725b" opacity=".45"><circle cx="23.500" cy="39" r="2.600" /><circle cx="40.500" cy="39" r="2.600" /></g>
      <path v-if="look.beard" d="M19 37c0 9 3 18 13 21 10-3 13-12 13-21-3 3-7 3-13 3s-10 0-13-3z" fill="#e8e4da" />
      <circle cx="27" cy="34.500" r="1.800" fill="#2a2015" /><circle cx="37" cy="34.500" r="1.800" fill="#2a2015" />
      <path d="M27.500 41.500q4.500 3.500 9 0" fill="none" stroke="#2a2015" stroke-width="1.700" stroke-linecap="round" />
      <path v-if="look.mustache" d="M32 38.500c-3-2-7-.5-8 2 3 .6 6 0 8-1 2 1 5 1.600 8 1-1-2.500-5-4-8-2z" :fill="look.hair" />
      <g v-if="look.glasses" fill="none" stroke="#2a2015" stroke-width="1.700">
        <circle cx="26.500" cy="34.500" r="4.800" /><circle cx="37.500" cy="34.500" r="4.800" /><path d="M31.300 34h1.400" />
      </g>

      <!-- Tóc và mũ phía trước -->
      <path v-if="look.style === 'short' || look.style === 'bun' || look.style === 'braids' || look.style === 'curly'" d="M18 33c-3-19 31-19 28 0-1-6-5-8.500-14-8.500S19 27 18 33z" :fill="look.hair" />
      <path v-if="look.style === 'spiky'" d="m18 32-2-11 7 2.500L25 13l6.500 7L38 12l2 9 7.500-2.500L46 32c-2-5-7-6.500-14-6.500S20 27 18 32z" :fill="look.hair" />
      <g v-if="look.style === 'nonla'">
        <path d="M5 27 32 6l27 21c-13 6-41 6-54 0z" fill="#f3e3b3" />
        <path d="M14.500 20.500q17.500 6 35 0M23 13.500q9 3.500 18 0" fill="none" stroke="#b8975a" stroke-width="1.500" />
      </g>
      <g v-if="look.style === 'cap'">
        <path d="M17.500 28c-1-18 30-18 29 0z" fill="#b5213a" /><path d="M30 25.500h26q1 4-4 4.500H30z" fill="#8f162b" />
      </g>
      <g v-if="look.style === 'turban'">
        <path d="M17.500 30c-3-20 32-20 29 0-7-6-22-6-29 0z" :fill="look.hair" />
        <path d="M18 25q14-9 28 0M20 20q12-7 24 0" fill="none" stroke="#5d83b0" stroke-width="1.500" />
      </g>
    </template>

    <g v-if="look.scarf">
      <path d="M19 49q13 7 26 0l2 5q-15 8-30 0zM36 53l8 9-6 1.500-5-8z" fill="#fffdf5" />
      <path d="M24 51l-1.500 5.500M29 52.500l-.7 5.500M35 52.500l.7 5.500M40 51l1.500 5.500M18.500 52q13.500 7 27 0" stroke="#2a2015" stroke-width="1.300" fill="none" />
    </g>
  </svg>
</template>

<style scoped>
.avatar { display: block; flex: none; width: var(--avatar, 40px); height: var(--avatar, 40px); border-radius: 50%; }
</style>
