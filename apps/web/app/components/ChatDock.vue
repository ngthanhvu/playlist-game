<script setup lang="ts">
import { MAX_CHAT_LENGTH, STICKER_IDS, STICKERS, THROW_IDS, THROWS, type ChatLine, type ChatMessage, type StickerId, type ThrowId } from '@game/shared'

/** Khung chat của phòng, bong bóng lời nói trên ghế và đồ ném qua lại. Dùng chung cho phòng chờ và mọi bàn chơi. */
const props = defineProps<{ lines: ChatLine[]; you: number; online: boolean }>()
const emit = defineEmits<{ say: [message: ChatMessage] }>()

const QUICK = ['Nhanh lên nào!', 'Hên thôi!', 'Đánh hay quá!', 'Chết rồi!', 'Ván nữa đi!']

const open = ref(false)
const unread = ref(0)
const text = ref('')
const log = useTemplateRef('log')
const input = useTemplateRef('input')
const panel = useTemplateRef('panel')
const small = () => matchMedia('(max-width: 899px), (max-height: 500px)').matches

async function scrollDown() {
  await nextTick()
  log.value?.scrollTo({ top: log.value.scrollHeight })
}
watch(open, (now) => {
  if (!now) return
  unread.value = 0
  void scrollDown()
  // Trên điện thoại thì đừng tự bật bàn phím, có khi chỉ muốn gửi sticker.
  if (matchMedia('(pointer: fine)').matches) void nextTick(() => input.value?.focus())
})
watch(() => props.lines, scrollDown)

function sendText() {
  const value = text.value.trim()
  if (!value || !props.online) return
  emit('say', { type: 'text', text: value })
  text.value = ''
}
/** Câu có sẵn và sticker: gửi xong thì trả lại màn hình nhỏ cho bàn chơi. */
function sendQuick(message: ChatMessage) {
  emit('say', message)
  if (small()) open.value = false
}

// Bàn phím điện thoại che đáy màn hình, nên đẩy khung chat lên trên nó.
const keyboard = ref(0)
const onViewport = () => {
  const view = window.visualViewport!
  keyboard.value = Math.max(0, innerHeight - view.height - view.offsetTop)
}
onMounted(() => window.visualViewport?.addEventListener('resize', onViewport))
onBeforeUnmount(() => window.visualViewport?.removeEventListener('resize', onViewport))

// --- Chọn đồ để ném ---
const target = ref<{ id: number; name: string; x: number; y: number } | null>(null)
const menu = useTemplateRef('menu')
const MENU = { width: 212, height: 186 }
function aim(member: { id: number; name: string }, at: EventTarget | null) {
  const box = (at as Element).getBoundingClientRect()
  const clamp = (value: number, max: number) => Math.max(8, Math.min(value, max - 8))
  const below = box.bottom + 8 + MENU.height < innerHeight
  target.value = {
    id: member.id, name: member.name,
    x: clamp(box.x + box.width / 2 - MENU.width / 2, innerWidth - MENU.width),
    y: clamp(below ? box.bottom + 8 : box.top - 8 - MENU.height, innerHeight - MENU.height),
  }
}
function throwAt(item: ThrowId) {
  emit('say', { type: 'throw', item, to: target.value!.id })
}
const closeMenu = (event: Event) => {
  if (!menu.value?.contains(event.target as Node)) target.value = null
}
const onEscape = (event: KeyboardEvent) => {
  if (event.key === 'Escape') target.value = null
}
onMounted(() => {
  document.addEventListener('pointerdown', closeMenu, true)
  document.addEventListener('keydown', onEscape)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', closeMenu, true)
  document.removeEventListener('keydown', onEscape)
  timers.forEach(clearTimeout)
})

// --- Hiện trên bàn ---
type Bubble = { id: number; name: string | null; line: ChatLine; x: number; y: number; under: boolean }
type Flight = { id: number; item: ThrowId; hit: boolean }
const bubbles = ref<Bubble[]>([])
const flights = ref<Flight[]>([])
const layer = useTemplateRef('layer')
const timers = new Set<ReturnType<typeof setTimeout>>()
function later(ms: number, run: () => void) {
  const timer = setTimeout(() => (timers.delete(timer), run()), ms)
  timers.add(timer)
}
const faceOf = (id: number) => document.querySelector(`[data-member="${id}"]`)
const middleOf = (el: Element) => {
  const box = el.getBoundingClientRect()
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function showBubble(line: ChatLine) {
  const face = faceOf(line.from.id)
  // Người đang ở phòng chờ hoặc đã rời bàn thì nói từ nút chat.
  const over = document.querySelector('.veil') !== null
  const box = (face ?? document.querySelector('.chat-button'))?.getBoundingClientRect()
  if (!box) return
  const under = over || box.top < 110
  const named = !face || over
  bubbles.value = bubbles.value.filter((bubble) => bubble.line.from.id !== line.from.id)
  // Đang hiện bảng kết quả thì ghế bị che, bong bóng xếp từ mép trên xuống để không đè lên nút.
  const x = over ? innerWidth / 2 : box.x + box.width / 2
  const y = over ? 10 + bubbles.value.length * 60 : under ? box.bottom + 8 : box.top - 8
  bubbles.value.push({ id: line.id, name: named ? line.from.name : null, line, x, y, under })
  later(line.type === 'text' ? 5000 : 3000, () => (bubbles.value = bubbles.value.filter((bubble) => bubble.id !== line.id)))
  await nextTick()
  const el = layer.value?.querySelector<HTMLElement>(`[data-bubble="${line.id}"]`)
  const bubble = bubbles.value.find((one) => one.id === line.id)
  if (!el || !bubble) return
  const half = el.offsetWidth / 2 + 8
  bubble.x = Math.max(half, Math.min(bubble.x, innerWidth - half))
}

async function showThrow(line: ChatLine & { type: 'throw' }) {
  const face = faceOf(line.to.id)
  if (!face) return
  const thrower = faceOf(line.from.id)
  flights.value.push({ id: line.id, item: line.item, hit: false })
  await nextTick()
  const el = layer.value?.querySelector(`[data-flight="${line.id}"]`)
  if (!el) return
  hurl(el, thrower ? middleOf(thrower) : { x: innerWidth / 2, y: innerHeight }, middleOf(face), face, () => {
    const flight = flights.value.find((one) => one.id === line.id)
    if (flight) flight.hit = true
    later(1500, () => (flights.value = flights.value.filter((one) => one.id !== line.id)))
  })
}

/** Một câu vừa nói, không phải lịch sử. */
function show(line: ChatLine) {
  if (line.type === 'throw') void showThrow(line)
  else void showBubble(line)
  if (!open.value && line.from.id !== props.you) unread.value++
}
defineExpose({ show })
provide(chatKey, { open, unread, aim })
</script>

<template>
  <slot />

  <aside v-if="open" ref="panel" class="panel" aria-label="Trò chuyện" :style="{ '--keyboard': `${keyboard}px` }" @keydown.stop="$event.key === 'Escape' && (open = false)">
    <header>
      <h2>Trò chuyện</h2>
      <button class="close" aria-label="Đóng trò chuyện" @click="open = false">✕</button>
    </header>
    <ol ref="log" role="log" tabindex="0" aria-label="Các câu đã nói">
      <li v-if="lines.length === 0" class="empty">Chưa ai nói gì. Chào cả bàn một câu đi. Chạm vào nhân vật của người khác thì ném đồ được.</li>
      <li v-for="line in lines" :key="line.id" :class="{ mine: line.from.id === you, act: line.type === 'throw' }">
        <template v-if="line.type === 'throw'">
          <ThrowArt :item="line.item" />
          <span>{{ line.from.id === you ? 'Bạn' : line.from.name }} {{ THROWS[line.item].verb }} {{ line.to.id === you ? 'bạn' : line.to.name }}</span>
        </template>
        <template v-else>
          <AvatarFace v-if="line.from.id !== you" :avatar="line.from.avatar" />
          <div>
            <b v-if="line.from.id !== you">{{ line.from.name }}</b>
            <p v-if="line.type === 'text'">{{ line.text }}</p>
            <StickerArt v-else :sticker="line.sticker" />
          </div>
        </template>
      </li>
    </ol>
    <div class="row stickers" role="group" aria-label="Sticker">
      <button v-for="id in STICKER_IDS" :key="id" :disabled="!online" :aria-label="`Gửi sticker ${STICKERS[id]}`" @click="sendQuick({ type: 'sticker', sticker: id as StickerId })"><StickerArt :sticker="id" /></button>
    </div>
    <div class="row quick" role="group" aria-label="Câu có sẵn">
      <button v-for="phrase in QUICK" :key="phrase" :disabled="!online" @click="sendQuick({ type: 'text', text: phrase })">{{ phrase }}</button>
    </div>
    <form @submit.prevent="sendText">
      <input ref="input" v-model="text" :maxlength="MAX_CHAT_LENGTH" aria-label="Nhắn cả bàn" placeholder="Nhắn cả bàn…" autocomplete="off" enterkeyhint="send" />
      <button class="btn" :disabled="!online || !text.trim()">Gửi</button>
    </form>
  </aside>

  <div v-if="target" ref="menu" class="menu" role="group" :aria-label="`Ném vào ${target.name}`" :style="{ left: `${target.x}px`, top: `${target.y}px`, width: `${MENU.width}px` }">
    <p>Cho {{ target.name }}</p>
    <button v-for="item in THROW_IDS" :key="item" :disabled="!online" @click="throwAt(item)"><ThrowArt :item="item" aria-hidden="true" />{{ THROWS[item].name }}</button>
  </div>

  <div ref="layer" class="layer" aria-hidden="true">
    <div
      v-for="{ id, name, line, x, y, under } in bubbles" :key="id" :data-bubble="id"
      class="bubble" :class="{ under, bare: line.type === 'sticker' }" :style="{ left: `${x}px`, top: `${y}px` }"
    >
      <div><b v-if="name">{{ name }}</b><template v-if="line.type === 'text'">{{ line.text }}</template><StickerArt v-else-if="line.type === 'sticker'" :sticker="line.sticker" /></div>
    </div>
    <span v-for="flight in flights" :key="flight.id" :data-flight="flight.id" class="flight" :class="{ hit: flight.hit }"><ThrowArt :key="String(flight.hit)" :item="flight.item" :hit="flight.hit" /></span>
  </div>
</template>

<style scoped>
.panel { position: fixed; z-index: 15; right: 0; bottom: var(--keyboard); left: 0; display: grid; grid-template-rows: auto minmax(0, 1fr) auto auto auto; gap: 8px; height: min(430px, 70dvh, 100dvh - var(--keyboard) - 8px); padding: 10px 12px calc(12px + env(safe-area-inset-bottom)); border-radius: 22px 22px 0 0; background: var(--paper); color: var(--ink); box-shadow: 0 -10px 34px rgb(10 8 40 / 45%); animation: rise 0.28s cubic-bezier(0.25, 1.3, 0.5, 1); }
@keyframes rise { from { transform: translateY(40px); opacity: 0; } }
header { display: flex; align-items: center; justify-content: space-between; }
h2 { font: 400 20px/1.3 var(--display); color: var(--red); }
.close { width: 44px; height: 36px; border: 0; border-radius: 12px; background: #ece7fb; color: inherit; font-weight: 800; }

ol { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 2px; overflow-y: auto; overscroll-behavior: contain; list-style: none; }
ol > :first-child { margin-top: auto; }
li { --avatar: 30px; display: flex; align-items: end; gap: 8px; max-width: 88%; }
li div { min-width: 0; }
li b { display: block; padding-left: 4px; color: var(--ink-soft); font-size: 13px; font-weight: 600; line-height: 1.3; }
li p { padding: 6px 12px; border-radius: 4px 14px 14px; background: #ece7fb; overflow-wrap: anywhere; }
li .sticker { width: 76px; }
.mine { align-self: end; }
.mine p { border-radius: 14px 14px 4px; background: var(--gold); }
.act, .empty { align-self: center; align-items: center; max-width: 100%; color: var(--ink-soft); font-size: 14px; }
.empty { display: block; text-align: center; text-wrap: balance; }
.act .throw { flex: none; width: 22px; }

.row { display: flex; gap: 8px; margin-inline: -12px; padding: 2px 12px; overflow-x: auto; scrollbar-width: none; }
.row button { flex: none; border: 0; background: none; color: inherit; }
.stickers button { width: 62px; padding: 3px 0; transition: transform 0.18s cubic-bezier(0.3, 1.8, 0.5, 1); }
.stickers button:not(:disabled):hover { transform: scale(1.12) rotate(-4deg); }
.quick button { min-height: 40px; padding: 0 14px; border-radius: 99px; background: #ece7fb; font-size: 15px; font-weight: 600; white-space: nowrap; }
.quick button:not(:disabled):hover { background: #ddd4f7; }
button:disabled { opacity: 0.5; }
form { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
/* Chữ 16px trở lên thì iPhone không tự phóng to trang khi chạm vào ô nhập. */
input { min-width: 0; min-height: 46px; padding: 0 14px; border: 2px solid #cfc8e6; border-radius: 14px; background: #fff; color: inherit; font: inherit; font-size: 16px; }
form .btn { min-height: 46px; padding: 0 18px; }
form .btn:disabled { background: #ece7fb; box-shadow: none; color: var(--ink-soft); opacity: 1; }

/* Điện thoại ngang: khung nằm bên trái, chừa bên phải cho bàn chơi. */
@media (min-width: 600px) and (max-height: 500px) {
  .panel { inset: 0 auto auto 0; bottom: auto; width: min(330px, 50vw); height: calc(100dvh - var(--keyboard)); gap: 4px; padding: 8px 12px 10px max(12px, env(safe-area-inset-left)); border-radius: 0 22px 22px 0; }
  .stickers button { width: 48px; }
  .quick button { min-height: 34px; font-size: 14px; }
}
@media (min-width: 600px) and (min-height: 501px) {
  .panel { inset: 86px auto auto 20px; bottom: auto; width: 350px; height: clamp(400px, 100dvh - 266px, 620px); max-height: calc(100dvh - 96px); padding: 14px 14px 16px; border-radius: 22px; box-shadow: 0 18px 44px rgb(10 8 40 / 50%); }
  .row { flex-wrap: wrap; margin-inline: 0; padding-inline: 0; overflow: visible; }
  .stickers { display: grid; grid-template-columns: repeat(4, 1fr); }
  .stickers button { width: auto; padding: 2px 6px; }
  .quick button { min-height: 34px; padding: 0 11px; font-size: 14px; }
}

.menu { position: fixed; z-index: 16; display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; padding: 8px; border-radius: 18px; background: var(--paper); color: var(--ink); box-shadow: 0 14px 34px rgb(10 8 40 / 50%); animation: grow 0.22s cubic-bezier(0.3, 1.6, 0.5, 1); }
@keyframes grow { from { transform: scale(0.7); opacity: 0; } }
.menu p { grid-column: 1 / -1; overflow: hidden; font-size: 14px; font-weight: 600; line-height: 1.3; text-align: center; text-overflow: ellipsis; white-space: nowrap; }
.menu button { display: grid; justify-items: center; gap: 2px; padding: 6px 0 4px; border: 0; border-radius: 12px; background: #ece7fb; color: inherit; font-size: 13px; font-weight: 600; line-height: 1.3; }
.menu button:not(:disabled):hover { background: #ddd4f7; }
.menu .throw { width: 38px; transition: transform 0.18s cubic-bezier(0.3, 1.8, 0.5, 1); }
.menu button:not(:disabled):hover .throw { transform: rotate(-14deg) scale(1.12); }

.layer { position: fixed; inset: 0; z-index: 14; overflow: hidden; pointer-events: none; }
.bubble { position: absolute; width: max-content; max-width: min(220px, 60vw); translate: -50% -100%; }
.bubble.under { translate: -50% 0; }
.bubble > div { padding: 6px 13px; border-radius: 16px; background: #fff; color: var(--ink); box-shadow: 0 5px 16px rgb(10 8 40 / 45%); font-weight: 600; line-height: 1.35; overflow-wrap: anywhere; transform-origin: 50% 100%; animation: speak 0.35s cubic-bezier(0.3, 1.8, 0.5, 1); }
.bubble.under > div { transform-origin: 50% 0; }
.bubble b { display: block; color: var(--red); font-size: 13px; }
.bubble.bare > div { display: grid; justify-items: center; padding: 0; background: none; box-shadow: none; animation: speak 0.4s cubic-bezier(0.3, 1.8, 0.5, 1), sway 0.5s 0.4s ease-in-out 4 alternate; }
.bubble.bare b { padding: 0 10px; border-radius: 99px; background: #fff; }
.bubble .sticker { width: 104px; }
@keyframes speak { from { transform: scale(0); } }
@keyframes sway { from { transform: rotate(-5deg); } to { transform: rotate(5deg) scale(1.06); } }
.flight { position: absolute; top: 0; left: 0; width: 54px; }
.flight.hit { width: 84px; }
.flight.hit .throw { animation: splat 1.5s ease-in forwards; }
@keyframes splat { 0% { transform: scale(0.3); } 9% { transform: scale(1.15); } 16% { transform: none; } 70% { transform: translateY(5px); opacity: 1; } 100% { transform: translateY(16px); opacity: 0; } }
@media (max-width: 899px), (max-height: 500px) {
  .bubble { max-width: min(180px, 60vw); font-size: 14px; }
  .bubble .sticker { width: 84px; }
  .flight { width: 42px; }
  .flight.hit { width: 64px; }
}
</style>
