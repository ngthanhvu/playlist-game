<script setup lang="ts">
import { RANKS, SUITS, cardLabel, isRed, rankOf, suitOf, type Card } from '@game/core'

/** Từng lá bài của đối thủ: úp khi chỉ biết số lá, ngửa khi server đã cho xem. */
const props = defineProps<{ count: number; faces?: Card[] | null }>()
const label = computed(() => (props.faces ? props.faces.map(cardLabel).join(' ') : `${props.count} lá úp`))
</script>

<template>
  <span class="row" role="img" :aria-label="label">
    <template v-if="faces">
      <span v-for="card in faces" :key="card" class="slot">
        <span class="mini back face" :class="{ red: isRed(card) }">{{ RANKS[rankOf(card)] }}<i>{{ SUITS[suitOf(card)] }}&#xFE0E;</i></span>
      </span>
    </template>
    <template v-else><span v-for="i in count" :key="i" class="slot"><span class="mini back down" /></span></template>
  </span>
</template>

<style scoped>
/* Lá sau đè lá trước, tự khít lại khi ghế hẹp. */
.row { display: flex; justify-content: center; min-width: 0; flex: 0 1 auto; }
.slot { flex: 0 1 calc(var(--mini, 30px) * 0.8); min-width: 0; }
.slot:last-child { flex: 0 0 var(--mini, 30px); }
.mini { display: grid; place-content: center; justify-items: center; width: var(--mini, 30px); height: calc(var(--mini, 30px) * 1.4); border-radius: calc(var(--mini, 30px) * 0.12); box-shadow: 0 0 0 1px rgb(29 26 61 / 40%), 0 2px 4px rgb(10 8 40 / 35%); }
.down { background: var(--card-back) center / 100% 100%; }
.face { animation: turn 0.3s ease-out; background: #fff; color: var(--ink); font-size: calc(var(--mini, 30px) * 0.5); font-weight: 800; line-height: 1.05; }
.face.red { color: var(--red); }
@keyframes turn { from { transform: scaleX(0); } }
i { font-style: normal; font-weight: 400; }
</style>
