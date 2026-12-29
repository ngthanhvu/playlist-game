<script setup lang="ts">
import { WHEEL, type AccountView } from '@game/shared'

const props = defineProps<{ landed: number | null }>()
const emit = defineEmits<{ done: [wallet: AccountView]; error: [message: string] }>()
const { claim } = useAccount()

const SLICE = 360 / WHEEL.length
const COLORS = ['#dd2f4a', '#2467c9', '#168a63', '#ffc53d', '#7a3fd0', '#e2622c', '#1f6f78', '#a51a35']
const SPIN_MS = 4200
const at = (degrees: number, radius: number) => {
  const angle = ((degrees - 90) * Math.PI) / 180
  return `${(100 + radius * Math.cos(angle)).toFixed(2)} ${(100 + radius * Math.sin(angle)).toFixed(2)}`
}
const slices = WHEEL.map(({ xu }, i) => ({
  xu, color: COLORS[i]!, ink: COLORS[i] === '#ffc53d' ? '#1d1a3d' : '#fff', middle: (i + 0.5) * SLICE,
  path: `M100 100 L${at(i * SLICE, 92)} A92 92 0 0 1 ${at((i + 1) * SLICE, 92)} Z`,
}))
const odds = [...WHEEL].sort((a, b) => a.xu - b.xu)

const restAt = (xu: number | null) => -(WHEEL.findIndex((slice) => slice.xu === xu) + 0.5) * SLICE
const angle = ref(props.landed === null ? 0 : restAt(props.landed))
const spinning = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(timer))

async function spin() {
  if (spinning.value) return
  spinning.value = true
  try {
    const wallet = await claim('wheel')
    angle.value = 360 * 6 + restAt(wallet.wheel)
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    timer = setTimeout(() => {
      spinning.value = false
      confetti()
      emit('done', wallet)
    }, still ? 0 : SPIN_MS + 150)
  } catch (cause) {
    spinning.value = false
    emit('error', (cause as Error).message)
  }
}
</script>

<template>
  <div class="lucky">
    <div class="wheel">
      <svg viewBox="0 0 200 200" role="img" aria-label="Vòng quay may mắn">
        <circle cx="100" cy="100" r="99" fill="#7a1230" />
        <g class="disc" :style="{ transform: `rotate(${angle}deg)`, transitionDuration: `${spinning ? SPIN_MS : 0}ms` }">
          <g v-for="slice in slices" :key="slice.xu">
            <path :d="slice.path" :fill="slice.color" stroke="#fffaf0" stroke-width="1.500" />
            <text x="100" y="42" :fill="slice.ink" :transform="`rotate(${slice.middle} 100 100)`">{{ formatXu(slice.xu) }}</text>
          </g>
        </g>
        <circle cx="100" cy="100" r="17" fill="#ffc53d" stroke="#fffaf0" stroke-width="3" />
        <path d="M94 94h12v12H94z" fill="#7a3b12" />
        <path d="M88 1h24l-12 21z" fill="#fffaf0" stroke="#1d1a3d" stroke-width="2" stroke-linejoin="round" />
      </svg>
    </div>
    <div class="side">
      <p v-if="landed !== null" class="won" role="status">Hôm nay bạn quay được <b>{{ formatXu(landed) }} xu</b></p>
      <button class="btn" :disabled="landed !== null || spinning" @click="spin">
        {{ landed !== null ? 'Mai quay tiếp nhé' : spinning ? 'Đang quay…' : 'Quay' }}
      </button>
      <table>
        <caption>Tỉ lệ trúng</caption>
        <tbody>
          <tr v-for="{ xu, percent } in odds" :key="xu"><td>{{ formatXu(xu) }} xu</td><td>{{ percent }}%</td></tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.lucky { display: grid; gap: clamp(8px, 1.8dvh, 18px); justify-items: center; }
.wheel { width: min(100%, 28dvh, 300px); }
svg { display: block; width: 100%; filter: drop-shadow(0 8px 10px rgb(10 8 40 / 30%)); }
.disc { transform-origin: 100px 100px; transition: transform cubic-bezier(0.15, 0.75, 0.15, 1); }
text { font: 800 13px var(--body); text-anchor: middle; }
.side { display: grid; gap: 12px; width: 100%; }
.won { text-align: center; }
.won b { color: var(--green); }
table { display: block; font-size: 15px; font-variant-numeric: tabular-nums; }
caption { display: block; font-weight: 700; text-align: left; }
/* Bốn hàng hai cột, đọc từ trên xuống. */
tbody { display: grid; grid-auto-flow: column; grid-template: repeat(4, auto) / 1fr 1fr; column-gap: 20px; }
tr { display: flex; justify-content: space-between; }
tr { border-top: 1px solid rgb(29 26 61 / 14%); }
td { padding: 3px 0; }
td:last-child { text-align: right; }
/* Điện thoại nhỏ: nút Quay đứng cạnh vòng quay, tỉ lệ ở dưới. */
@media (max-width: 559px) and (max-height: 640px) {
  .lucky { grid-template-columns: 150px minmax(0, 1fr); align-items: center; gap: 8px 14px; }
  .wheel { width: 150px; grid-row: 1 / 3; }
  .side { display: contents; }
  .btn { width: 100%; }
  .btn:first-child { grid-row: 1 / 3; }
  table { grid-column: 1 / -1; width: 100%; }
}
@media (min-width: 560px) and (max-height: 500px) {
  .wheel { width: min(100%, 54dvh); }
}
@media (min-width: 560px) {
  .lucky { grid-template-columns: minmax(0, 250px) minmax(0, 1fr); align-items: center; gap: 24px; }
}
</style>
