<script setup lang="ts">
import { GAME_IDS, STAKES, TURN_SECONDS, gameInfo, isBetGame, minXu, type GameId, type RoomConfig, type RoomView } from '@game/shared'

const props = defineProps<{ room: RoomView }>()
const emit = defineEmits<{ config: [change: Partial<RoomConfig>]; addBot: []; remove: [id: number]; start: []; signedIn: [] }>()

const isHost = computed(() => props.room.host === props.room.you)
const info = computed(() => gameInfo(props.room.config.game))
const full = computed(() => props.room.members.length >= info.value.maxPlayers)
const missing = computed(() => info.value.minPlayers - props.room.members.length)
/** Vào giữa ván thì ngồi chờ ở đây tới ván sau. */
const midRound = computed(() => props.room.status === 'playing')
const locked = computed(() => !isHost.value || midRound.value)

const link = computed(() => `${location.origin}/phong/${props.room.code}`)
const linkInput = useTemplateRef('linkInput')
const copied = ref(false)
async function copy() {
  try {
    await navigator.clipboard.writeText(link.value)
  } catch {
    // Trang không chạy HTTPS thì không có clipboard API: chọn sẵn link và dùng cách cũ.
    linkInput.value?.select()
    if (!document.execCommand('copy')) return
  }
  copied.value = true
  setTimeout(() => (copied.value = false), 2000)
}

const playerRange = (id: GameId) => {
  const { minPlayers, maxPlayers } = gameInfo(id)
  return minPlayers === maxPlayers ? minPlayers : `${minPlayers}–${maxPlayers}`
}
const pickGame = (game: GameId) => emit('config', { game })
const coins = computed(() => props.room.config.coins)
const me = computed(() => props.room.members.find((member) => member.id === props.room.you))
const dialog = useTemplateRef('dialog')
const setOption = (key: string, event: Event) =>
  emit('config', { options: { ...props.room.config.options, [key]: (event.target as HTMLInputElement).checked } })
</script>

<template>
  <div class="page">
    <header>
      <NuxtLink to="/">Rời phòng</NuxtLink>
      <p>Mã phòng</p>
      <h1>{{ room.code }}</h1>
      <div class="invite">
        <input ref="linkInput" :value="link" readonly aria-label="Link mời" @focus="linkInput?.select()" />
        <button class="btn plain" @click="copy">{{ copied ? 'Đã chép' : 'Chép link mời' }}</button>
      </div>
      <p v-if="room.locked">Phòng có mật khẩu, nhớ gửi kèm cho bạn bè.</p>
    </header>

    <section class="sheet people">
      <h2>Người chơi ({{ room.members.length }}/{{ info.maxPlayers }})</h2>
      <ul>
        <li v-for="member in room.members" :key="member.id" class="person">
          <AvatarFace :avatar="member.avatar" />
          <span class="name">{{ member.name }}<template v-if="member.id === room.you"> (bạn)</template></span>
          <span class="tag">
            <b v-if="coins && !member.bot" class="xu-have">{{ formatXu(member.score) }} xu</b>
            {{ member.bot ? 'Bot' : member.id === room.host ? 'Chủ phòng' : member.connected ? '' : 'Mất kết nối' }}
          </span>
          <button v-if="!locked && member.id !== room.you" class="remove" :aria-label="`Bỏ ${member.name}`" @click="emit('remove', member.id)">Bỏ</button>
        </li>
      </ul>
      <button v-if="!locked && !coins" class="btn plain" :disabled="full" @click="emit('addBot')">Thêm bot</button>
    </section>

    <section class="sheet games">
      <h2>Chọn trò chơi</h2>
      <div class="choices" role="radiogroup" aria-label="Game">
        <label v-for="id in GAME_IDS" :key="id">
          <input type="radio" name="game" :checked="room.config.game === id" :disabled="locked" @change="pickGame(id)" />
          <span><GameIcon :game="id" />{{ gameInfo(id).name }}<small>{{ playerRange(id) }} người</small></span>
        </label>
      </div>
      <h2>Chơi kiểu gì</h2>
      <div class="modes" role="radiogroup" aria-label="Kiểu chơi">
        <label>
          <input type="radio" name="coins" :checked="!coins" :disabled="locked" @change="emit('config', { coins: false })" />
          <span>Chơi vui<small>Khách và bot đều chơi được</small></span>
        </label>
        <label>
          <!-- Server có thể từ chối, nên chỉ đánh dấu theo trạng thái phòng. -->
          <input type="radio" name="coins" :checked="coins" :disabled="locked" @click.prevent="emit('config', { coins: true })" />
          <span><XuIcon />Ăn xu<small>Cần tài khoản, không có bot</small></span>
        </label>
      </div>
      <p v-if="coins && isBetGame(room.config.game)" class="explain">Cược thẳng bằng xu trong ví. Cần ít nhất {{ minXu(room.config.game, room.config.stake) }} xu.</p>
      <template v-else-if="coins">
        <div class="stakes" role="radiogroup" aria-label="Mức cược">
          <span>Mức cược mỗi {{ info.unit }}</span>
          <label v-for="stake in STAKES" :key="stake">
            <input type="radio" name="stake" :checked="room.config.stake === stake" :disabled="locked" @change="emit('config', { stake })" />
            <span>{{ stake }}</span>
          </label>
        </div>
        <p class="explain">
          {{ room.config.game === 'tienlen' ? 'Thắng thua theo điểm về nhất, nhì, ba, bét. Người thối bài trả thêm cho người nhất.' : 'Mỗi người thua trả một mức cược cho người thắng, hòa thì thôi.' }}
        </p>
      </template>
      <button v-if="me && !me.account" class="btn plain sign-in" @click="dialog?.open()">Đăng nhập để chơi ăn xu</button>
      <AccountDialog ref="dialog" @done="emit('signedIn')" />

      <label v-for="option in info.options" :key="option.key" class="check">
        <input type="checkbox" :checked="room.config.options[option.key]" :disabled="locked" @change="setOption(option.key, $event)" />
        {{ option.label }}
      </label>
      <label class="turn">
        Thời gian mỗi lượt
        <select
          :value="room.config.turnSeconds" :disabled="locked"
          @change="emit('config', { turnSeconds: Number(($event.target as HTMLSelectElement).value) })"
        >
          <option v-for="s in TURN_SECONDS" :key="s" :value="s">{{ s }} giây</option>
        </select>
      </label>
    </section>

    <footer>
      <p v-if="midRound" role="status">Ván đang chơi, bạn sẽ vào từ ván sau.</p>
      <template v-else-if="isHost">
        <p v-if="missing > 0">Cần thêm {{ missing }} người{{ coins ? '' : ' hoặc bot' }}.</p>
        <button class="btn" :disabled="missing > 0" @click="emit('start')">Bắt đầu</button>
      </template>
      <p v-else role="status">Chờ chủ phòng bắt đầu…</p>
    </footer>
  </div>
</template>

<style scoped>
.page { display: grid; gap: 18px; width: min(100%, 480px); margin: 0 auto; padding: 22px 16px 28px; }
header { display: grid; gap: 4px; color: #fff; text-align: center; }
header a { justify-self: start; padding: 6px 0; color: var(--gold); font-weight: 600; }
h1 { font: 400 clamp(46px, 15vw, 70px) / 1.1 var(--display); color: var(--gold); letter-spacing: 0.06em; text-shadow: 0 5px 0 rgb(10 8 40 / 45%); }
h2 { font: 400 20px/1.3 var(--display); color: var(--red); }
section { display: grid; align-content: start; gap: 10px; padding: 18px 16px; }
.invite { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; margin-top: 6px; }
.invite input { min-width: 0; padding: 0 14px; border: 0; border-radius: 14px; background: var(--night); color: #fff; }
.invite .btn { padding: 0 16px; }
.person { --avatar: 42px; display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; align-items: center; gap: 10px; min-height: 56px; border-top: 1px solid rgb(29 26 61 / 12%); animation: enter 0.35s cubic-bezier(0.3, 1.6, 0.5, 1); }
.person:first-child { border-top: 0; }
@keyframes enter { from { transform: scale(0.8); opacity: 0; } }
.name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
.tag { color: var(--ink-soft); font-size: 14px; }
.remove { min-height: 44px; padding: 0 8px; border: 0; background: none; color: var(--red); font-weight: 600; text-decoration: underline; }
.people .btn.plain { background: #ece7fb; }
.choices { display: grid; grid-template-columns: repeat(auto-fill, minmax(116px, 1fr)); gap: 10px; }
.choices label { position: relative; }
.choices input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.choices input:disabled { cursor: not-allowed; }
.choices span { display: grid; justify-items: center; height: 100%; padding: 10px 6px; border-radius: 16px; background: #ece7fb; font-weight: 800; text-align: center; transition: background-color 0.15s, transform 0.15s; }
.choices svg { width: 64px; margin-bottom: 4px; transition: transform 0.25s cubic-bezier(0.3, 1.8, 0.5, 1); }
.choices small { font-weight: 400; }
.choices input:checked + span { background: var(--gold); box-shadow: 0 4px 0 var(--gold-deep); }
.choices input:checked + span svg { transform: scale(1.14) rotate(-4deg); }
.choices input:not(:disabled):hover + span svg { transform: scale(1.1); }
.choices input:focus-visible + span { outline: 3px solid var(--ink); outline-offset: 2px; }
/* Kiểu chơi và mức cược, cùng dáng với ô chọn trò chơi. */
.modes { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.modes label, .stakes label { position: relative; }
.modes input, .stakes input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.modes input:disabled, .stakes input:disabled { cursor: not-allowed; }
.modes label > span { display: block; height: 100%; padding: 10px 12px; border-radius: 16px; background: #ece7fb; font-weight: 800; transition: background-color 0.15s; }
.modes .xu { margin-right: 6px; }
.modes small { display: block; font-weight: 400; }
.stakes { display: grid; grid-template-columns: minmax(0, 1fr) repeat(3, 64px); align-items: center; gap: 8px; }
.stakes label > span { display: grid; place-items: center; min-height: 46px; border-radius: 12px; background: #ece7fb; font-weight: 800; }
.modes input:checked + span, .stakes input:checked + span { background: var(--gold); box-shadow: 0 4px 0 var(--gold-deep); }
.modes input:focus-visible + span, .stakes input:focus-visible + span { outline: 3px solid var(--ink); outline-offset: 2px; }
.explain { color: var(--ink-soft); font-size: 15px; }
.sign-in { background: #ece7fb; }
.xu-have { display: block; color: #8a4a00; font-variant-numeric: tabular-nums; text-align: right; }
.check, .turn { display: flex; align-items: center; gap: 10px; min-height: 44px; }
.check input { flex: none; width: 22px; height: 22px; accent-color: var(--green); }
.turn { justify-content: space-between; }
select { min-height: 44px; padding: 0 10px; border: 2px solid #cfc8e6; border-radius: 12px; background: #fff; font: inherit; color: inherit; }
footer { display: grid; gap: 8px; color: #fff; text-align: center; }
footer p { font-weight: 600; }
footer .btn { min-height: 60px; font: 400 21px var(--display); }

/* Màn rộng: người chơi một bên, trò chơi một bên. */
@media (min-width: 860px) {
  .page { grid-template-columns: 340px minmax(0, 1fr); width: min(100%, 980px); padding-top: 34px; }
  header, footer { grid-column: 1 / -1; }
  .invite { width: 460px; margin-inline: auto; }
  .choices { grid-template-columns: repeat(4, 1fr); }
  footer { justify-self: center; width: 340px; }
}
</style>
