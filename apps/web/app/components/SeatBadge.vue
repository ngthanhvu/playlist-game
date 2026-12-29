<script setup lang="ts">
import type { SeatInfo } from '@game/shared'

/** Ghế của một đối thủ. Slot mặc định là bài, nằm trên bàn, ngoài khung tên; slot `bet` là dòng cược. */
const props = defineProps<{ seat: SeatInfo; unit: string; active: boolean; dim?: boolean; seconds: number | null; left: number; note?: string; champion?: boolean }>()
const { aim } = useChat()
/** Dòng trạng thái đang trống. */
const quiet = computed(() => !props.active && !props.note && (props.seat.bot || props.seat.connected) && !props.seat.auto)
</script>

<template>
  <div class="seat" :class="{ active, dim, quiet }">
    <div class="box">
      <span class="face" :data-member="seat.id" :style="{ '--left': left }"><AvatarFace :avatar="seat.avatar" /><PingBars v-if="!seat.bot && seat.connected" :id="seat.id" class="signal" /><WinnerCup v-if="champion" /></span>
      <div class="text">
        <strong>{{ seat.name }}</strong>
        <span class="score">{{ showScore(seat.score, unit) }}</span>
        <slot name="bet" />
        <span class="state">
          <template v-if="active">Nghĩ…<template v-if="seconds !== null"> {{ seconds }}s</template></template>
          <span v-else-if="note" :key="note" class="note">{{ note }}</span>
          <template v-else-if="!seat.bot && !seat.connected">Mất kết nối</template>
          <template v-else-if="seat.auto">Bot đánh thay</template>
        </span>
      </div>
      <button class="poke" :aria-label="`Ném đồ vào ${seat.name}`" @click="aim(seat, $event.currentTarget)" />
    </div>
    <div class="cards"><slot /></div>
  </div>
</template>

<style scoped>
/* Mặc định bài nằm ngay dưới khung; bàn đủ rộng thì TableFrame xếp bài sang bên cạnh. */
.seat {
  --avatar: 42px;
  --mini: 30px;
  /* Chỗ chừa cho dòng trạng thái, để khung không đổi cỡ khi có chữ. */
  --line: 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
}
.box {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  align-content: start;
  gap: 3px;
  flex: 1 0 auto;
  width: min(100%, 160px);
  min-width: 0;
  padding: 6px;
  border-radius: 18px;
  background: rgb(20 29 25 / 82%);
  backdrop-filter: blur(8px);
  color: #f8f3e8;
  text-align: center;
  box-shadow: 0 0 0 1.5px rgb(246 205 118 / 26%), 0 8px 18px rgb(0 0 0 / 34%);
  transition: box-shadow 0.25s, background-color 0.25s;
}
/* Chạm vào khung để ném đồ. */
.poke { position: absolute; inset: 0; border: 0; border-radius: inherit; background: none; }
.poke:hover { box-shadow: inset 0 0 0 2px rgb(255 197 61 / 70%); }
.active .box { box-shadow: 0 0 0 2.5px var(--gold), 0 0 24px rgb(255 197 61 / 48%); }
.dim .text { opacity: 0.62; }
.dim .face:not(:has(.winner-cup)) { filter: grayscale(0.85) brightness(0.75); }
/* Tới lượt thì có vòng thời gian quanh nhân vật, và nhân vật nhấp nhổm. */
.face { position: relative; display: block; }
.face::before { content: ''; position: absolute; inset: -3px; border-radius: 50%; background: rgb(255 255 255 / 25%); transition: --left 1s linear; }
.active .face::before { background: conic-gradient(var(--gold) calc(var(--left) * 360deg), rgb(255 255 255 / 25%) 0); }
.face > * { position: relative; }
/* Cột sóng gắn ở góc nhân vật để ghế không phải rộng thêm. */
.face > .signal { position: absolute; right: -9px; bottom: -3px; padding: 2px 3px; border-radius: 5px; background: var(--ink); }
.signal :deep(svg) { width: 12px; height: 9px; }
/* Cúp của người về nhất, đội lệch trên đầu nhân vật. */
.face > .winner-cup { position: absolute; top: -9px; left: -9px; width: max(22px, calc(var(--avatar) * 0.52)); rotate: -16deg; animation: crown 0.55s cubic-bezier(0.3, 1.9, 0.5, 1); }
@keyframes crown { from { transform: translateY(-26px) scale(0); } }
.active .avatar { animation: think 0.7s ease-in-out infinite alternate; }
@keyframes think { to { transform: translateY(-2px) rotate(4deg); } }
.note { display: inline-block; max-width: 100%; overflow: hidden; padding: 0 9px; border-radius: 99px; background: #fff; color: var(--ink); font-weight: 800; text-overflow: ellipsis; vertical-align: top; animation: pop 0.3s cubic-bezier(0.3, 1.8, 0.5, 1); }
@keyframes pop { from { transform: scale(0); } }
.score { color: #f6cd76; }
/* Giữ chỗ kể cả khi hết bài, để bàn không nhảy. */
.cards { display: flex; align-items: center; justify-content: center; max-width: 100%; min-width: 0; min-height: calc(var(--mini) * 1.4); font-weight: 800; line-height: 1.2; }
.text { display: grid; grid-template-columns: minmax(0, 1fr); width: 100%; }
.text > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.score, .state { font-size: 13px; }
.state { min-height: var(--line); }
/* Chưa có trạng thái thì nhân vật và tên lùi xuống giữa khung. */
.face, .text { transition: translate 0.2s; }
.quiet .face, .quiet .text { translate: 0 calc(var(--line) / 2); }
</style>
