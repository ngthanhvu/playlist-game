<script setup lang="ts">
import type { Standing } from '@game/shared'

/** Bảng xếp hạng của trận Tiến lên. */
defineProps<{ standings: Standing[]; you: number; target: number; over: boolean }>()
const signed = (n: number) => (n < 0 ? `−${-n}` : String(n))
</script>

<template>
  <div class="standings">
    <p class="goal">{{ over ? `Hết trận ${target} điểm` : target ? `Ai tới ${target} điểm trước là vô địch` : 'Chơi mãi, không có điểm dừng' }}</p>
    <table>
      <thead>
        <tr><th scope="col"><span class="hidden">Hạng</span></th><th scope="col">Người chơi</th><th scope="col">Nhất</th><th scope="col">Chặt</th><th scope="col">Bị chặt</th><th scope="col">Điểm</th></tr>
      </thead>
      <tbody>
        <tr v-for="(row, i) in standings" :key="row.id" :class="{ me: row.id === you }" :style="{ '--i': i }">
          <td><span class="place" :class="row.rounds ? `p${row.place}` : undefined">{{ row.rounds ? row.place : '–' }}</span></td>
          <th scope="row"><span><AvatarFace :avatar="row.avatar" /><span class="name">{{ row.id === you ? 'Bạn' : row.name }}</span></span></th>
          <td>{{ row.firsts }}</td>
          <td :class="{ up: row.chop }">{{ row.chop ? `+${row.chop}` : 0 }}</td>
          <td :class="{ down: row.chopped }">{{ row.chopped ? `−${row.chopped}` : 0 }}</td>
          <td class="points">
            {{ signed(row.points) }}
            <span v-if="target" class="track"><i :style="{ width: `${Math.max(0, Math.min(1, row.points / target)) * 100}%` }" /></span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.standings { display: grid; gap: 8px; }
.goal { color: var(--ink-soft); font-weight: 600; text-align: center; }
table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
th, td { padding: 7px 4px; text-align: center; }
thead th { color: var(--ink-soft); font-size: 13px; font-weight: 600; line-height: 1.2; }
thead th:nth-child(2), tbody th { text-align: left; }
thead th:last-child, .points { text-align: right; }
tbody tr { border-top: 1px solid rgb(29 26 61 / 14%); animation: slide 0.35s ease-out backwards; animation-delay: calc(0.08s + var(--i) * 0.07s); }
@keyframes slide { from { transform: translateX(-20px); opacity: 0; } }
tbody th { --avatar: 30px; width: 100%; max-width: 0; font-weight: 600; }
tbody th > span { display: flex; align-items: center; gap: 8px; }
.name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.me th { font-weight: 800; }
.place { display: inline-grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; background: #ece7fb; font-weight: 800; }
.p1 { background: var(--gold); box-shadow: 0 2px 0 var(--gold-deep); }
.p2 { background: #cfd6e6; box-shadow: 0 2px 0 #97a2bb; }
.p3 { background: #e9a877; box-shadow: 0 2px 0 #b06f3f; }
.up { color: var(--green-deep); }
.down { color: var(--red); }
.points { min-width: 52px; font-size: 20px; font-weight: 800; line-height: 1.2; }
.track { display: block; height: 5px; margin-top: 3px; overflow: hidden; border-radius: 9px; background: #ded6f3; }
.track i { display: block; height: 100%; border-radius: 9px; background: var(--gold-deep); }
@media (max-width: 599px) {
  th, td { padding-inline: 2px; }
  thead th { font-size: 12px; }
  tbody th { --avatar: 24px; }
  tbody th > span { gap: 5px; }
  .place { width: 25px; height: 25px; }
  .points { min-width: 44px; }
}
@media (max-height: 500px) {
  .standings { gap: 2px; }
  th, td { padding-block: 3px; }
  thead th { font-size: 12px; }
  tbody th { --avatar: 26px; }
  .points { font-size: 17px; }
}
.hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
