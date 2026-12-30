<script setup lang="ts">
import { BOT_LEVELS, CHESS_MINUTES, GAME_IDS, MATCH_TARGETS, STAKES, TURN_SECONDS, gameInfo, isBetGame, minXu, type GameId, type RoomConfig, type RoomView } from '@game/shared'

const props = defineProps<{ room: RoomView }>()
const emit = defineEmits<{ config: [change: Partial<RoomConfig>]; addBot: []; remove: [id: number]; start: []; back: []; signedIn: [] }>()

const levelNames = { easy: 'Dễ', medium: 'Vừa', hard: 'Khó' }
const { aim } = useChat()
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
/** Điện thoại dọc chỉ đủ chỗ cho một bên, nên chia thẻ; màn rộng thì hiện cả hai. */
const tab = ref('people')
const tabs = computed(() => [
  { id: 'people', label: 'Người chơi', badge: `${props.room.members.length}/${info.value.maxPlayers}` },
  { id: 'games', label: info.value.name },
])
const setOption = (key: string, event: Event) =>
  emit('config', { options: { ...props.room.config.options, [key]: (event.target as HTMLInputElement).checked } })
</script>

<template>
  <div class="page" :class="`show-${tab}`">
    <header>
      <NuxtLink class="leave" to="/">Rời phòng</NuxtLink>
      <h1><small>Mã phòng</small> {{ room.code }}</h1>
      <div class="talk"><CardGuide :key="room.config.game" :config="room.config" /><ChatButton /></div>
      <div class="invite">
        <input ref="linkInput" :value="link" readonly aria-label="Link mời" @focus="linkInput?.select()" />
        <button class="btn plain small" @click="copy">{{ copied ? 'Đã chép' : 'Chép link mời' }}</button>
      </div>
      <p v-if="room.locked" class="secret">Phòng có mật khẩu, nhớ gửi kèm cho bạn bè.</p>
    </header>

    <TabBar v-model="tab" class="switch" :tabs="tabs" label="Người chơi hay trò chơi" />

    <section class="sheet people">
      <h2>Người chơi ({{ room.members.length }}/{{ info.maxPlayers }})</h2>
      <ul>
        <li v-for="member in room.members" :key="member.id" class="person">
          <span v-if="member.id === room.you" class="face" :data-member="member.id"><AvatarFace :avatar="member.avatar" /></span>
          <button v-else class="face" :data-member="member.id" :aria-label="`Ném đồ vào ${member.name}`" @click="aim(member, $event.currentTarget)"><AvatarFace :avatar="member.avatar" /></button>
          <span class="who">
            <span class="name">{{ member.name }}<template v-if="member.id === room.you"> (bạn)</template></span>
            <span class="tag">
              <PingBars v-if="!member.bot && member.connected" :id="member.id" number />
              <span>{{ member.bot ? 'Bot' : member.id === room.host ? 'Chủ phòng' : member.connected ? '' : 'Mất kết nối' }}</span>
            </span>
            <b v-if="coins && !member.bot" class="xu-have">{{ formatXu(member.score) }} xu</b>
          </span>
          <button v-if="!locked && member.id !== room.you" class="remove" :aria-label="`Bỏ ${member.name}`" @click="emit('remove', member.id)">×</button>
        </li>
      </ul>
      <button v-if="!locked && !coins" class="btn plain small" :disabled="full" @click="emit('addBot')">Thêm bot</button>
    </section>

    <section class="sheet games">
      <div class="choices" :class="{ dense: GAME_IDS.length > 8 }" :style="{ '--cols': Math.max(4, Math.ceil(GAME_IDS.length / 2)) }" role="radiogroup" aria-label="Game">
        <label v-for="id in GAME_IDS" :key="id">
          <input type="radio" name="game" :checked="room.config.game === id" :disabled="locked" @change="pickGame(id)" />
          <span><GameIcon :game="id" />{{ gameInfo(id).name }}<small>{{ playerRange(id) }} người</small></span>
        </label>
      </div>
      <div class="kind">
        <div class="modes" role="radiogroup" aria-label="Kiểu chơi">
          <label>
            <input type="radio" name="coins" :checked="!coins" :disabled="locked" @change="emit('config', { coins: false })" />
            <span>Chơi vui</span>
          </label>
          <label>
            <!-- Server có thể từ chối, nên chỉ đánh dấu theo trạng thái phòng. -->
            <input type="radio" name="coins" :checked="coins" :disabled="locked" @click.prevent="emit('config', { coins: true })" />
            <span><XuIcon />Ăn xu</span>
          </label>
        </div>
        <button v-if="me && !me.account" class="btn plain small sign-in" @click="dialog?.open()">Đăng nhập để chơi ăn xu</button>
      </div>
      <p v-if="!coins" class="explain tip">Khách và bot đều chơi được. Ăn xu thì cần tài khoản và không có bot.</p>
      <p v-else-if="isBetGame(room.config.game)" class="explain">Cược thẳng bằng xu trong ví. Cần ít nhất {{ minXu(room.config.game, room.config.stake) }} xu.</p>
      <template v-else>
        <div class="stakes" role="radiogroup" aria-label="Mức cược">
          <span>Cược mỗi {{ info.unit }}</span>
          <label v-for="stake in STAKES" :key="stake">
            <input type="radio" name="stake" :checked="room.config.stake === stake" :disabled="locked" @change="emit('config', { stake })" />
            <span>{{ stake }}</span>
          </label>
        </div>
        <p class="explain">
          {{ room.config.game === 'tienlen' ? 'Thua thì trả theo điểm. Thối bài trả người nhất, bị chặt trả người chặt.' : 'Mỗi người thua trả một mức cược cho người thắng, hòa thì thôi.' }}
        </p>
      </template>
      <AccountDialog ref="dialog" @done="emit('signedIn')" />

      <div class="settings">
      <label v-for="option in info.options" :key="option.key" class="check">
        <input type="checkbox" role="switch" :checked="room.config.options[option.key]" :disabled="locked" @change="setOption(option.key, $event)" />
        {{ option.label }}
      </label>
      <label v-if="room.config.game === 'tienlen'" class="turn">
        <span>Chơi tới mấy điểm</span>
        <select
          :value="room.config.target" :disabled="locked"
          @change="emit('config', { target: Number(($event.target as HTMLSelectElement).value) })"
        >
          <option v-for="n in MATCH_TARGETS" :key="n" :value="n">{{ n ? `${n} điểm` : 'Không dừng' }}</option>
        </select>
      </label>
      <label v-if="!coins && ['cotuong', 'caro', 'oanquan'].includes(room.config.game)" class="turn">
        <span>Độ khó của bot</span>
        <select
          :value="room.config.botLevel" :disabled="locked"
          @change="emit('config', { botLevel: ($event.target as HTMLSelectElement).value as RoomConfig['botLevel'] })"
        >
          <option v-for="level in BOT_LEVELS" :key="level" :value="level">{{ levelNames[level] }}</option>
        </select>
      </label>
      <label v-if="room.config.game === 'cotuong'" class="turn">
        <span>Thời gian mỗi bên</span>
        <select
          :value="room.config.chessMinutes" :disabled="locked"
          @change="emit('config', { chessMinutes: Number(($event.target as HTMLSelectElement).value) })"
        >
          <option v-for="m in CHESS_MINUTES" :key="m" :value="m">{{ m ? `${m} phút` : 'Không giới hạn' }}</option>
        </select>
      </label>
      <label v-if="room.config.game !== 'cotuong' || !room.config.chessMinutes" class="turn">
        <span>Thời gian mỗi lượt</span>
        <select
          :value="room.config.turnSeconds" :disabled="locked"
          @change="emit('config', { turnSeconds: Number(($event.target as HTMLSelectElement).value) })"
        >
          <option v-for="s in TURN_SECONDS" :key="s" :value="s">{{ s }} giây</option>
        </select>
      </label>
      </div>
    </section>

    <footer>
      <button v-if="room.away" class="btn" @click="emit('back')">Bạn đang ngồi ngoài, vào lại từ ván sau</button>
      <p v-else-if="midRound" role="status">Ván đang chơi, bạn sẽ vào từ ván sau.</p>
      <template v-else-if="isHost">
        <button class="btn" :disabled="missing > 0" @click="emit('start')">{{ missing > 0 ? `Cần thêm ${missing} người${coins ? '' : ' hoặc bot'}` : 'Bắt đầu' }}</button>
      </template>
      <p v-else-if="room.status === 'over'" role="status">Ván vừa xong, chờ ván mới…</p>
      <p v-else role="status">Chờ chủ phòng bắt đầu…</p>
    </footer>
  </div>
</template>

<style scoped>
/* Cao đúng một màn hình: tờ giấy ở giữa co lại, ô trò chơi co theo, nút Bắt đầu luôn thấy. */
.page { display: grid; grid-template: 'header' auto 'switch' auto 'sheet' minmax(0, 1fr) 'footer' auto / minmax(0, 1fr); gap: clamp(8px, 1.5dvh, 14px); width: min(100%, 480px); height: min(100dvh, 860px); min-height: 500px; margin: 0 auto; position: relative; top: max(0px, (100dvh - 860px) / 2); padding: calc(10px + env(safe-area-inset-top)) 14px calc(14px + env(safe-area-inset-bottom)); }
header { grid-area: header; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 8px; color: #fff; text-align: center; }
header .leave { justify-self: start; }
/* Thêm thẻ cha cho chắc thắng CSS riêng của component con, dù cái nào nạp trước. */
header .talk { display: flex; align-items: center; gap: 10px; justify-self: end; height: 44px; min-width: 48px; }
h1 { font: 400 clamp(22px, 7.4vw, 44px) / 1.1 var(--display); color: var(--gold); letter-spacing: 0.04em; text-shadow: 0 4px 0 rgb(10 8 40 / 45%); }
h1 small { display: block; color: #fff; font: 600 13px/1.2 var(--body); letter-spacing: 0; text-shadow: none; }
h2 { font: 400 20px/1.3 var(--display); color: var(--red); }
.invite { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
.invite input { min-width: 0; padding: 0 14px; border: 0; border-radius: 12px; background: var(--night); color: #fff; }
.secret { grid-column: 1 / -1; font-size: 14px; }
.page .switch { grid-area: switch; }
/* section: để không đụng vào hộp đăng nhập, cũng là .sheet. */
section.sheet { grid-area: sheet; align-self: start; display: flex; flex-direction: column; gap: 10px; min-height: 0; max-height: 100%; padding: 14px; overflow-y: auto; }

.people ul { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-content: start; gap: 8px; min-height: 60px; overflow: hidden auto; overscroll-behavior: contain; }
.person { --avatar: 38px; display: flex; align-items: center; gap: 8px; min-height: 54px; padding: 5px 4px 5px 7px; border-radius: 14px; background: #f4f0fd; animation: enter 0.35s cubic-bezier(0.3, 1.6, 0.5, 1); }
@keyframes enter { from { transform: scale(0.8); opacity: 0; } }
.face { flex: none; padding: 0; border: 0; border-radius: 50%; background: none; }
button.face { transition: transform 0.18s cubic-bezier(0.3, 1.8, 0.5, 1); }
button.face:hover { transform: scale(1.12) rotate(-6deg); }
.who { display: grid; flex: 1; min-width: 0; line-height: 1.3; }
.name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
.tag { --good: var(--green-deep); --weak: #8a4a00; --bad: var(--red-deep); display: flex; align-items: center; gap: 6px; color: var(--ink-soft); font-size: 13px; }
.tag > :last-child { overflow: hidden; min-width: 0; text-overflow: ellipsis; white-space: nowrap; }
/* Ô hẹp mà có chữ đi kèm thì chỉ còn cột sóng. */
.who { container-type: inline-size; }
@container (max-width: 135px) { .tag:not(:has(> span:last-child:empty)) :deep(b) { display: none; } }
.xu-have { color: #8a4a00; font-size: 13px; font-variant-numeric: tabular-nums; }
.remove { position: relative; flex: none; width: 32px; height: 32px; padding: 0; border: 0; border-radius: 10px; background: #fbdfe3; color: var(--red-deep); font-size: 20px; font-weight: 700; line-height: 1; }
.remove::after { content: ''; position: absolute; inset: -6px; }
.remove:hover { background: var(--red); color: #fff; }
.people > .btn { flex: none; }

.choices { display: grid; flex: 0 1 196px; grid-template: repeat(2, minmax(0, 1fr)) / repeat(var(--cols), minmax(0, 1fr)); gap: 8px; min-height: 116px; }
.choices label { position: relative; min-height: 0; }
.choices input { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.choices input:disabled { cursor: not-allowed; }
.choices span { display: flex; flex-direction: column; align-items: center; height: 100%; padding: 5px 2px 4px; border-radius: 14px; background: #ece7fb; font-size: 14px; font-weight: 800; line-height: 1.3; text-align: center; transition: background-color 0.15s, transform 0.15s; }
.choices svg { flex: 1; width: 100%; height: 0; min-height: 0; transition: transform 0.25s cubic-bezier(0.3, 1.8, 0.5, 1); }
.choices small { font-size: 12px; font-weight: 400; }
.choices input:checked + span { background: var(--gold); box-shadow: 0 4px 0 var(--gold-deep); }
.choices input:checked + span svg { transform: scale(1.1) rotate(-4deg); }
.choices input:not(:disabled):hover + span svg { transform: scale(1.08); }
.choices input:focus-visible + span { outline: 3px solid var(--ink); outline-offset: 2px; }
/* Kiểu chơi và mức cược, cùng dáng với ô chọn trò chơi. */
.modes { display: grid; flex: none; grid-template-columns: 1fr 1fr; gap: 8px; }
.modes label, .stakes label { position: relative; }
.modes input, .stakes input { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.modes input:disabled, .stakes input:disabled { cursor: not-allowed; }
.modes label > span { display: flex; align-items: center; justify-content: center; min-height: 44px; border-radius: 14px; background: #ece7fb; font-weight: 800; transition: background-color 0.15s; }
.modes .xu { margin-right: 6px; }
.stakes { display: grid; flex: none; grid-template-columns: minmax(0, 1fr) repeat(3, 60px); align-items: center; gap: 8px; }
.stakes label > span { display: grid; place-items: center; min-height: 44px; border-radius: 12px; background: #ece7fb; font-weight: 800; }
.modes input:checked + span, .stakes input:checked + span { background: var(--gold); box-shadow: 0 3px 0 var(--gold-deep); }
.modes input:focus-visible + span, .stakes input:focus-visible + span { outline: 3px solid var(--ink); outline-offset: 2px; }
.explain { flex: none; color: var(--ink-soft); font-size: 14px; line-height: 1.4; }
/* Màn dọc: nút đăng nhập nằm dưới câu giải thích; màn ngang thì chung hàng với kiểu chơi. */
.kind { display: contents; }
.sign-in { flex: none; order: 1; }
.settings { order: 2; display: flex; flex: none; flex-wrap: wrap; gap: 6px 10px; }
.check { display: flex; flex: 1 1 auto; align-items: center; gap: 8px; min-height: 36px; font-size: 15px; line-height: 1.3; }
/* Công tắc gạt: vẫn là checkbox thật nên bàn phím và trình đọc màn hình dùng như thường. */
.check input { position: relative; flex: none; width: 44px; height: 26px; margin: 0; border-radius: 99px; appearance: none; background: #a59fc2; cursor: pointer; transition: background-color 0.18s; }
.check input::before { content: ''; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgb(10 8 40 / 40%); transition: transform 0.18s cubic-bezier(0.3, 1.4, 0.5, 1); }
.check input:checked { background: var(--green); }
.check input:checked::before { transform: translateX(18px); }
.check input:disabled { opacity: 0.55; cursor: not-allowed; }
.check input:focus-visible { outline-color: var(--ink); }
.turn { display: grid; flex: 1 1 130px; gap: 2px; font-size: 14px; }
select { width: 100%; min-height: 44px; padding: 0 10px; border: 2px solid #cfc8e6; border-radius: 12px; background: #fff; font: inherit; font-size: 16px; color: inherit; }
footer { grid-area: footer; display: grid; gap: 6px; color: #fff; text-align: center; }
footer p { font-weight: 600; }
footer .btn { min-height: 54px; font: 400 21px var(--display); }
footer .btn:disabled { background: var(--night); }

@media (max-width: 859px) and (min-height: 501px), (max-width: 559px) {
  .show-people .games, .show-games .people, .show-games .invite { display: none; }
  /* Tên thẻ đã nói rồi, nhưng máy đọc màn hình vẫn cần. */
  h2 { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
}
@media (max-width: 899px) {
  .dense { gap: 6px; }
  .choices.dense span { font-size: 12px; line-height: 1.2; }
  .choices.dense small { font-size: 11px; }
}
/* Màn rộng: người chơi một bên, trò chơi một bên. */
@media (min-width: 860px), (min-width: 560px) and (max-height: 500px) {
  .page { grid-template: 'header header' auto 'people games' minmax(0, 1fr) 'footer games' auto / minmax(0, 5fr) minmax(0, 7fr); width: min(100%, 980px); }
  .page .switch { display: none; }
  section.people { grid-area: people; }
  section.games { grid-area: games; }
}
@media (max-height: 620px) { .tip { display: none; } }
/* Ô hẹp thì số người xuống hai dòng, chiếm hết chỗ của hình: nhường cho hình, thẻ "Người chơi" đã ghi số tối đa. */
@media (max-width: 559px) and (max-height: 740px) { .choices.dense small { display: none; } }
@media (max-width: 359px) {
  header .leave { padding: 0 8px; font-size: 14px; }
  h1 { font-size: 18px; }
}
@media (max-width: 559px) {
  /* Chỉ có một ô chọn thì nhãn đứng cùng hàng. */
  .settings:not(:has(.turn + .turn)) .turn { display: flex; flex-basis: 230px; align-items: center; gap: 10px; }
  .settings:not(:has(.turn + .turn)) .turn span { flex: none; }
}
/* Thấp quá thì mọi hàng đều gọn lại, để ô trò chơi còn chỗ cho hình. */
@media (max-width: 559px) and (max-height: 620px) {
  section.sheet { gap: 7px; padding: 11px; }
  .choices { min-height: 84px; }
  .choices small { display: none; }
  .choices span { justify-content: center; font-size: 13px; line-height: 1.15; }
  .modes label > span, .sign-in, select { min-height: 38px; }
  .check { min-height: 30px; font-size: 14px; }
  .settings { gap: 4px 10px; }
}
@media (max-height: 345px) {
  .choices svg { display: none; }
  .choices span { justify-content: center; }
}
@media (min-width: 860px) and (min-height: 501px) {
  .page { height: min(100dvh, 740px); min-height: 480px; top: max(0px, (100dvh - 740px) / 2); padding-block: 24px; gap: 16px 20px; }
  header { grid-template-columns: 1fr auto 1fr; }
  .invite { width: 460px; justify-self: center; }
  section.sheet { padding: 18px; gap: 14px; }
  .games { max-height: 100%; }
  .choices { flex-basis: 236px; }
  .choices span { padding-block: 10px 6px; font-size: 16px; }
}
/* Laptop màn thấp */
@media (min-width: 860px) and (min-height: 501px) and (max-height: 700px) {
  section.sheet { gap: 10px; }
  .kind { display: flex; flex: none; gap: 8px; }
  .modes { flex: 1; }
}
@media (min-width: 1400px) and (min-height: 760px) {
  .page { width: 1120px; }
}
/* Điện thoại ngang: mã, link mời và chat chung một hàng. */
@media (min-width: 560px) and (max-height: 500px) {
  .page { gap: 8px 12px; min-height: 310px; padding: 8px max(12px, env(safe-area-inset-left)); }
  header { grid-template-columns: auto auto minmax(0, 1fr) auto; }
  h1 { font-size: 26px; }
  header .talk { grid-area: 1 / 4; }
  .invite { grid-column: 3; }
  .secret { display: none; }
  section.sheet { gap: 7px; padding: 10px; }
  .people h2 { font-size: 16px; }
  .people ul { gap: 5px; }
  .person { --avatar: 30px; min-height: 42px; padding-block: 2px; font-size: 14px; }
  .choices { gap: 6px; min-height: 66px; }
  .choices small { display: none; }
  .choices span { font-size: 13px; }
  .modes label > span, .stakes label > span { min-height: 36px; }
  .kind { display: flex; flex: none; gap: 8px; }
  .modes { flex: 1; }
  .kind:has(.sign-in) .modes { font-size: 14px; }
  .sign-in { min-height: 36px; padding: 0 12px; font-size: 14px; white-space: nowrap; }
  .explain { font-size: 13px; line-height: 1.3; }
  .turn { display: flex; align-items: center; gap: 6px; font-size: 13px; line-height: 1.2; }
  .turn span { flex: 0 1 auto; }
  select { flex: 1 1 104px; min-height: 38px; padding: 0 4px; font-size: 14px; }
  .check { min-height: 30px; font-size: 14px; }
  footer p { font-size: 14px; }
  footer .btn { min-height: 46px; font-size: 18px; }
}
</style>
