<script setup lang="ts">
/** Bài trên tay: hai hàng trên điện thoại dọc, một hàng xếp chồng khi đủ rộng. */
const props = defineProps<{
  cards: number[]
  /** Bài đã xếp thành bộ, cùng thứ tự với `cards`: các bộ cách nhau ra và có vạch vàng bên dưới. */
  groups?: number[][]
  pressed?: (card: number) => boolean
  label: (card: number) => string
}>()
defineEmits<{ pick: [card: number] }>()
const columns = computed(() => Math.max(7, Math.ceil(props.cards.length / 2)))
const marks = computed(() => new Map(props.groups?.flatMap((group, at) => group.map((card, i) => [card, {
  set: group.length > 1,
  first: at > 0 && i === 0,
  last: i === group.length - 1,
}] as const))))
</script>

<template>
  <ul class="hand" aria-label="Bài của bạn" :style="{ '--cols': columns }">
    <li
      v-for="(card, i) in cards"
      :key="card"
      :data-card="card"
      :class="marks.get(card)"
      :style="{ '--pos': cards.length > 1 ? (2 * i) / (cards.length - 1) - 1 : 0 }"
    >
      <button :aria-pressed="pressed?.(card)" :aria-label="label(card)" @click="$emit('pick', card)">
        <slot :card="card" />
      </button>
    </li>
  </ul>
</template>

<style scoped>
/* Điện thoại dọc: hai hàng, mỗi lá đủ rộng để chạm trúng. */
.hand {
  --cw: min(15vw, 66px);
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  row-gap: 6px;
  min-height: calc(var(--cw) * 2.84 + 6px);
  padding-right: 2vw;
  align-content: end;
}
/* Lá nhấc lên vẫn nằm dưới lá kế bên, không che mất chỗ chạm của lá đó. */
li { position: relative; }
.set::after { content: ''; position: absolute; inset: auto 0 -5px; height: 3px; background: var(--gold); pointer-events: none; }
.set.last::after { right: 6px; }
button { display: block; padding: 0; border: 0; background: none; border-radius: 8px; transition: transform 0.18s cubic-bezier(0.3, 1.6, 0.5, 1); }
button[aria-pressed='true'] { transform: translateY(-14px); }
button[aria-pressed='true'] :deep(.card) { outline: 3px solid var(--gold); }

@media (min-width: 600px) {
  .hand {
    --cw: clamp(56px, 8.4vw, 92px);
    display: flex;
    justify-content: center;
    min-height: calc(var(--cw) * 1.42);
    padding: 0;
  }
  /* Nhiều lá thì các lá tự co chỗ, lá cuối luôn hiện đủ. Xòe nhẹ hình quạt như cầm bài thật. */
  li { flex: 0 1 calc(var(--cw) * 0.7); min-width: 0; transform: rotate(calc(var(--pos, 0) * 3deg)) translateY(calc(var(--pos, 0) * var(--pos, 0) * 5px)); transform-origin: 50% 100%; }
  li:last-child { flex: 0 0 var(--cw); }
  .first { margin-left: 10px; }
}
@media (min-width: 600px) and (max-height: 500px) {
  .hand { --cw: clamp(50px, 8vw, 64px); }
}
@media (min-width: 900px) and (min-height: 501px) {
  button:hover { transform: translateY(-8px); }
  button[aria-pressed='true'] { transform: translateY(-20px); }
}
</style>
