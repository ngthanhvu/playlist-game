<script setup lang="ts">
/** Sáu con trên tờ bầu cua, thứ tự theo `BAUCUA_FACES`: nai, bầu, gà, cá, cua, tôm. */
defineProps<{ face: number }>()
</script>

<template>
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <template v-if="face === 0">
      <g fill="none" stroke="#6b3a1c" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"><path d="M25 25C20 20 18 13 19 5M19.500 14 11 9M21.500 19 12 18M39 25c5-5 7-12 6-20M44.500 14 53 9M42.500 19 52 18" /></g>
      <path d="M22 30 8 25q1 10 14 11zM42 30l14-5q-1 10-14 11z" fill="#b8692e" /><path d="M20 29q12-10 24 0l-4 18q-8 14-16 0z" fill="#cf8240" />
      <path d="M26 45q6-5 12 0l-1 7q-5 6-10 0z" fill="#ffe6c4" /><ellipse cx="32" cy="46" rx="4" ry="3" fill="#2b1a12" /><circle cx="26" cy="35" r="2.600" fill="#2b1a12" /><circle cx="38" cy="35" r="2.600" fill="#2b1a12" />
      <g fill="#ffe6c4"><circle cx="32" cy="28" r="1.500" /><circle cx="28.500" cy="30.500" r="1.200" /><circle cx="35.500" cy="30.500" r="1.200" /></g>
    </template>
    <template v-else-if="face === 1">
      <path d="M32 13q-1-7 6-9" fill="none" stroke="#5a7a22" stroke-width="4" stroke-linecap="round" /><path d="M36 9q9-7 17-1-7 7-17 1z" fill="#4c9a3a" />
      <path d="M32 11c9 0 13 6 12 13-1 5-3 6 2 11 11 11 2 26-14 26s-25-15-14-26c5-5 3-6 2-11-1-7 3-13 12-13z" fill="#8dbb3c" /><path d="M24 40c-5 5-5 11-1 14M26 18c-2 3-1 5 0 7" fill="none" stroke="#d9ef9a" stroke-width="3.500" stroke-linecap="round" />
      <path d="M22 31q10 5 20 0" fill="none" stroke="#dd2f4a" stroke-width="4" stroke-linecap="round" />
    </template>
    <template v-else-if="face === 2">
      <path d="M44 30C46 14 58 12 60 24c1 9-4 17-10 21z" fill="#1f6b5a" /><path d="M45 31c3-9 9-11 11-5 1 6-3 11-8 15z" fill="#2f9a6f" />
      <path d="M12 21q8-9 15 0c2 8 9 11 21 9 5 14-5 24-18 24S10 43 15 30z" fill="#e0752b" /><path d="M27 37q10-5 16 1-4 10-14 8z" fill="#a8431c" />
      <path d="M14 15q-3-8 3-7 1-6 5-1 5-3 4 4l-1 6H15z" fill="#dd2f4a" /><path d="M13 22 4 25l9 3z" fill="#ffc53d" /><path d="M13 28q-3 6 1 8 4-2 2-8z" fill="#dd2f4a" /><circle cx="18.500" cy="21" r="2.200" fill="#1d1a3d" />
      <path d="M26 53v7m-4 1h8M36 53v7m-4 1h8" fill="none" stroke="#c9821a" stroke-width="3" stroke-linecap="round" />
    </template>
    <template v-else-if="face === 3">
      <path d="M46 32 61 18q-3 14 0 28z" fill="#e2622c" /><path d="M24 20q10-13 19-3l-3 8zM26 46q6 10 14 6l-2-9z" fill="#e2622c" /><path d="M4 33q17-23 45-1-28 23-45 1z" fill="#ff9a3d" />
      <path d="M20 22q6 11 0 21" fill="none" stroke="#c44a1c" stroke-width="2.500" /><g fill="none" stroke="#c44a1c" stroke-width="2" stroke-linecap="round"><path d="M27 26q4 3 0 6M27 34q4 3 0 6M34 27q4 3 0 6M34 35q3 2 0 4" /></g>
      <circle cx="13.500" cy="30" r="3.800" fill="#fff" /><circle cx="13" cy="30" r="2" fill="#1d1a3d" />
    </template>
    <template v-else-if="face === 4">
      <g fill="none" stroke="#c42a2a" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"><path d="M17 40 6 42l-2 7M19 46l-9 5v7M47 40l11 2 2 7M45 46l9 5v7M18 32 10 25M46 32l8-7" /></g>
      <path d="M12 27C1 24 2 9 13 6l-1 9 8-5c2 9-1 16-8 17zM52 27C63 24 62 9 51 6l1 9-8-5c-2 9 1 16 8 17z" fill="#e8432f" /><ellipse cx="32" cy="40" rx="18" ry="13" fill="#e8432f" />
      <path d="M27 28v-6M37 28v-6" stroke="#c42a2a" stroke-width="3" /><circle cx="27" cy="21" r="3.500" fill="#fff" /><circle cx="37" cy="21" r="3.500" fill="#fff" /><circle cx="27" cy="21" r="1.700" fill="#1d1a3d" /><circle cx="37" cy="21" r="1.700" fill="#1d1a3d" />
      <path d="M25 44q7 6 14 0" fill="none" stroke="#7d1414" stroke-width="2.500" stroke-linecap="round" /><path d="M20 36q4-5 9-5" fill="none" stroke="#ff9a80" stroke-width="2.500" stroke-linecap="round" />
    </template>
    <template v-else>
      <g fill="none" stroke="#d9573f" stroke-width="2" stroke-linecap="round"><path d="M15 17Q22 2 42 5M14 19Q8 6 24 2" /><path d="M22 34l-7 5M26 39l-6 7M32 42l-4 8M39 42v8" /></g>
      <path d="M10 22q7-10 21-8c17 2 27 14 24 27-2 9-9 13-16 12 5-3 7-8 4-12-4-6-12-4-19-7-8-3-14-7-14-12z" fill="#ff8a66" /><path d="M41 52q-9-1-13 9 7 2 11-2 1 4 7 3 0-7-5-10z" fill="#e2573a" />
      <g fill="none" stroke="#d9573f" stroke-width="2.500" stroke-linecap="round"><path d="M29 14q-3 9 0 20M39 17q-6 7-4 18M48 24q-8 3-9 12M54 34q-7-1-11 5" /></g><circle cx="18" cy="21" r="2.600" fill="#1d1a3d" />
    </template>
  </svg>
</template>
