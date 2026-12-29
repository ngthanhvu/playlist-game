<script setup lang="ts">
/** Cảnh đêm hội phía sau sảnh và phòng chờ: đình làng, cờ ngũ sắc, dây đèn lồng. */
const STARS = Array.from({ length: 46 }, (_, i) => ({ x: (Math.abs(Math.sin(i * 12.9898)) * 43758.5) % 100, y: (Math.abs(Math.sin(i * 78.233)) * 24634.6) % 56, r: 1.5 + (i % 3) * 0.8, late: (i % 7) * 0.6 }))
const LANTERNS = [
  { x: 6, y: 9, c: '#ff5a3c' }, { x: 21, y: 15, c: '#ffb02e' }, { x: 37, y: 18, c: '#f0437a' },
  { x: 63, y: 18, c: '#ffb02e' }, { x: 79, y: 15, c: '#ff5a3c' }, { x: 94, y: 9, c: '#35b6a0' },
]
const FLAG = ['#dd2f4a', '#ffc53d', '#2467c9', '#fffaf0', '#168a63']
</script>

<template>
  <div class="night" aria-hidden="true">
    <i v-for="(s, i) in STARS" :key="i" class="star" :style="{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.r}px`, animationDelay: `${s.late}s` }" />
    <span class="moon" />
    <svg class="string" viewBox="0 0 100 20" preserveAspectRatio="none"><path d="M-2 2Q50 34 102 2" /></svg>
    <span v-for="(l, i) in LANTERNS" :key="l.x" class="lantern" :style="{ left: `${l.x}%`, '--y': l.y, '--c': l.c, animationDelay: `${-i * 0.7}s` }">
      <svg viewBox="0 0 40 70"><path d="M20 0v10" stroke="#1a1746" stroke-width="2" /><rect x="13" y="9" width="14" height="4" rx="1" fill="#7a3b12" /><ellipse cx="20" cy="28" rx="18" ry="16" fill="var(--c)" /><path d="M20 12v32M11 14q-6 14 0 28M29 14q6 14 0 28" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.500" /><rect x="13" y="43" width="14" height="4" rx="1" fill="#7a3b12" /><path d="M16 47v14M20 47v19M24 47v14" stroke="#ffc53d" stroke-width="2" /></svg>
    </span>
    <svg class="village" viewBox="0 0 1200 320" preserveAspectRatio="xMidYMax slice">
      <path d="M0 320V214q70-60 150-24 60-50 140-6 90 40 160 8h300q90 30 170-10 80-46 140 4 80-34 140 26v108z" fill="#2c2668" />
      <g transform="translate(600 0)">
        <rect x="-250" y="170" width="500" height="150" fill="#3a1c3f" />
        <g fill="#ffb845"><rect v-for="x in [-215, -125, -35, 55, 145]" :key="x" :x="x" y="196" width="70" height="124" rx="3" /></g>
        <g stroke="#7a2b3a" stroke-width="3"><path v-for="x in [-192, -168, -102, -78, -12, 12, 78, 102, 168, 192]" :key="x" :d="`M${x} 196v124`" /></g>
        <path d="M-330 176q60-8 100-86h460q40 78 100 86-6 18-34 12H-296q-28 6-34-12z" fill="#7c2340" />
        <path d="M-330 176q-22-2-30-26 26 18 50 14zM330 176q22-2 30-26-26 18-50 14z" fill="#7c2340" />
        <path d="M-238 90q10-30-14-46 40 6 60 34h384q20-28 60-34-24 16-14 46z" fill="#9c2f4a" />
        <path d="M-262 130H262M-296 160H296" stroke="#5a1630" stroke-width="4" /><circle cy="66" r="15" fill="#ffc53d" /><path d="M-46 74q24-24 34-4M46 74q-24-24-34-4" fill="none" stroke="#ffc53d" stroke-width="7" stroke-linecap="round" />
      </g>
      <g v-for="(x, k) in [150, 1000]" :key="x" :transform="`translate(${x} 0)`">
        <path d="M0 320V40" stroke="#1a1340" stroke-width="7" />
        <g class="flag" :style="{ animationDelay: `${-k}s` }"><rect v-for="(c, i) in FLAG" :key="c" :x="4 + i * 9" :y="44 + i * 9" :width="104 - i * 18" :height="104 - i * 18" :fill="c" /></g>
      </g>
      <path d="M0 320v-22q300-26 600-14t600 8v28z" fill="#120f36" />
    </svg>
  </div>
</template>

<style scoped>
.night { position: fixed; inset: 0; z-index: -1; overflow: hidden; background: linear-gradient(#17143f, #34297c 48%, #a04a86 78%, #f08a5a); }
.star { position: absolute; aspect-ratio: 1; border-radius: 50%; background: #fff; animation: blink 4s ease-in-out infinite; }
.moon { position: absolute; top: 15%; right: 9%; width: clamp(60px, 9vw, 120px); aspect-ratio: 1; border-radius: 50%; background: #ffe9b0; box-shadow: 0 0 70px 14px rgb(255 226 150 / 45%); }
.string { position: absolute; top: 0; left: 0; width: 100%; height: 20vh; fill: none; stroke: #120f36; stroke-width: 2; }
.string path { vector-effect: non-scaling-stroke; }
.lantern { position: absolute; top: calc(var(--y) * 0.92vh); width: clamp(28px, 4.4vw, 58px); margin-left: calc(clamp(28px, 4.4vw, 58px) / -2); transform-origin: 50% 0; animation: sway 4.600s ease-in-out infinite alternate; filter: drop-shadow(0 0 16px var(--c)); }
.lantern svg { display: block; }
.village { position: absolute; bottom: 0; left: 0; width: 100%; height: max(clamp(180px, 40vh, 420px), 26.7vw); }
.flag { transform-origin: 0 90px; animation: wave 3s ease-in-out infinite alternate; }
@keyframes sway { from { transform: rotate(-6deg); } to { transform: rotate(6deg); } }
@keyframes wave { from { transform: skewY(-4deg) scaleX(0.96); } to { transform: skewY(5deg); } }
@keyframes blink { 50% { opacity: 0.25; } }
</style>
