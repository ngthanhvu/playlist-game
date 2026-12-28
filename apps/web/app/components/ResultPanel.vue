<script setup lang="ts">
import type { RoomView } from '@game/shared'

export interface ResultRow {
  seat: number
  score: number
  note?: string
  /** Ghi chú xấu (thối, quắc) thì tô đỏ. */
  bad?: boolean
}

const props = withDefaults(
  defineProps<{ room: RoomView; you: number; title: string; subtitle?: string; rows: ResultRow[]; again?: string }>(),
  { again: 'Chia ván mới' },
)
defineEmits<{ start: []; lobby: [] }>()

const isHost = computed(() => props.room.host === props.room.you)
const unit = computed(() => unitOf(props.room))
/** Ở bàn ăn xu thì hiện số xu thật server đã cộng trừ, thay cho điểm của game. */
const change = (row: ResultRow) => props.room.table!.xu?.[row.seat] ?? row.score
const seatName = (seat: number) => (seat === props.you ? 'Bạn' : props.room.table!.seats[seat]!.name)
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${props.room.config.coins ? formatXu(Math.abs(n)) : Math.abs(n)}`

const button = useTemplateRef('button')
onMounted(() => {
  button.value?.focus({ preventScroll: true })
  if (props.rows.some((row) => row.seat === props.you && change(row) > 0)) confetti()
})
</script>

<template>
  <div class="veil">
    <section class="panel sheet" role="dialog" aria-modal="true" aria-labelledby="result-title">
      <h2 id="result-title">{{ title }}</h2>
      <p v-if="subtitle" class="subtitle">{{ subtitle }}</p>
      <p v-if="room.table!.reward" class="reward"><XuIcon /> Thắng bàn có bot, thưởng {{ room.table!.reward }} xu</p>
      <div class="extra"><slot /></div>
      <ol>
        <li v-for="(row, i) in rows" :key="row.seat" :class="{ me: row.seat === you }" :style="{ '--i': i }">
          <span class="name"><AvatarFace :avatar="room.table!.seats[row.seat]!.avatar" />{{ seatName(row.seat) }}</span>
          <span class="score" :class="{ up: change(row) > 0, down: change(row) < 0 }">{{ signed(change(row)) }}</span>
          <span class="total">{{ showScore(room.table!.seats[row.seat]!.score, unit) }}</span>
          <div class="detail">
            <div class="cards"><slot name="cards" :seat="row.seat" /></div>
            <span v-if="row.note" class="note" :class="{ bad: row.bad }">{{ row.note }}</span>
          </div>
        </li>
      </ol>
      <div class="buttons">
        <template v-if="isHost">
          <button ref="button" class="btn" @click="$emit('start')">{{ again }}</button>
          <button class="link" @click="$emit('lobby')">Về phòng chờ</button>
        </template>
        <p v-else>Chờ chủ phòng bắt đầu ván mới…</p>
        <NuxtLink v-if="!isHost" to="/">Rời bàn</NuxtLink>
      </div>
    </section>
  </div>
</template>

<style scoped>
.veil { position: fixed; inset: 0; z-index: 10; display: grid; padding: 12px; overflow: auto; background: rgb(15 13 45 / 66%); animation: veil 0.25s; }
.panel { display: grid; gap: 12px; width: min(100%, 460px); margin: auto; padding: 22px 20px 18px; animation: rise 0.45s cubic-bezier(0.25, 1.5, 0.5, 1); }
@keyframes veil { from { opacity: 0; } }
@keyframes rise { from { transform: translateY(60px) scale(0.86); opacity: 0; } }
@keyframes slide { from { transform: translateX(-24px); opacity: 0; } }
h2 { font: 400 32px/1.25 var(--display); color: var(--red); text-align: center; }
.subtitle { font-weight: 600; text-align: center; }
.reward { color: var(--green-deep); font-weight: 700; text-align: center; }
.extra:empty, .cards:empty { display: none; }
li { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(92px, auto); align-items: center; gap: 4px 12px; padding: 8px 0; border-top: 1px solid rgb(29 26 61 / 14%); animation: slide 0.35s ease-out backwards; animation-delay: calc(0.15s + var(--i) * 0.07s); }
.score.up { color: var(--green); }
.score.down { color: var(--red); }
.name { --avatar: 28px; display: flex; align-items: center; gap: 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.me .name { font-weight: 800; }
.score { font-size: 20px; font-weight: 800; font-variant-numeric: tabular-nums; }
.total { color: var(--ink-soft); text-align: right; font-variant-numeric: tabular-nums; }
.detail { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; }
.cards { --cw: 38px; display: flex; flex-wrap: wrap; row-gap: 4px; padding-right: 13px; }
.cards :slotted(*) { flex: none; margin-right: -13px; }
.note { font-weight: 600; }
.note.bad { color: var(--red); }
.buttons { position: sticky; bottom: -12px; padding: 8px 0; background: var(--paper); display: grid; gap: 4px; justify-items: stretch; text-align: center; }
.link { min-height: 44px; border: 0; background: none; font-weight: 600; text-decoration: underline; color: var(--green-deep); }
.buttons a { padding: 10px; color: var(--green-deep); font-weight: 600; }

/* Điện thoại ngang: đưa nút lên cạnh tiêu đề để luôn thấy ngay. */
@media (min-width: 600px) and (max-height: 500px) {
  .panel { grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 6px 16px; width: min(100%, 620px); padding: 14px 18px; }
  .buttons { grid-area: 1 / 2; position: static; padding: 0; display: flex; flex-direction: row-reverse; align-items: center; gap: 12px; }
  .buttons .btn { min-height: 44px; }
  .subtitle, .reward, .extra, ol { grid-column: 1 / -1; }
  li { padding: 5px 0; }
}
</style>
