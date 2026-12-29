<script setup lang="ts">
import { CODE_LENGTH, MAX_NAME_LENGTH, MAX_PASSWORD_LENGTH, GAME_IDS, gameInfo, type GameId, type RoomListing } from '@game/shared'

const { name, avatar, save } = usePlayer()
const password = ref('')
const game = ref<GameId>('tienlen')
const code = ref('')
const error = ref('')
const busy = ref(false)
/** Mở phòng mới hay tìm phòng để vào. */
const tab = ref('new')
const tabs = computed(() => [{ id: 'new', label: 'Chơi mới' }, { id: 'find', label: 'Tìm phòng', badge: rooms.value?.length }])
const nameInput = useTemplateRef('nameInput')

function ready(): boolean {
  name.value = name.value.trim()
  if (!name.value) {
    nameInput.value?.focus()
    nameInput.value?.reportValidity()
    return false
  }
  save()
  return true
}

async function create() {
  if (!ready() || busy.value) return
  busy.value = true
  error.value = ''
  try {
    await navigateTo(`/phong/${await createRoom(password.value, game.value)}`)
  } catch (cause) {
    console.error('Không tạo được phòng', cause)
    error.value = 'Không tạo được phòng. Kiểm tra mạng rồi thử lại.'
    busy.value = false
  }
}
const enter = (target: string) => {
  if (ready() && target.trim()) void navigateTo(`/phong/${target.trim().toUpperCase()}`)
}

const rooms = ref<RoomListing[] | null>(null)
const offline = ref(false)
async function refresh() {
  if (document.hidden) return
  try {
    rooms.value = await fetchRooms()
    offline.value = false
  } catch {
    offline.value = true
  }
}
let timer: ReturnType<typeof setInterval>
onMounted(() => {
  void refresh()
  timer = setInterval(refresh, 4000)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <main>
    <FestivalNight />
    <div class="page" :class="tab">
      <header>
        <h1>Hội Làng</h1>
        <p>Đánh bài, đánh cờ, bầu cua, lô tô với bạn bè</p>
      </header>

      <WalletBar />
      <TabBar v-model="tab" class="switch" :tabs="tabs" label="Chơi mới hay tìm phòng" />

      <fieldset class="games">
        <legend>Chọn trò chơi</legend>
        <div class="tiles" :class="{ dense: GAME_IDS.length > 8 }" :style="{ '--cols': Math.max(4, Math.ceil(GAME_IDS.length / 2)) }">
          <label v-for="(id, i) in GAME_IDS" :key="id" :class="`scene-${id}`" :style="{ '--i': i }">
            <input v-model="game" type="radio" name="game" :value="id" :aria-label="gameInfo(id).name" />
            <span><GameIcon :game="id" />{{ gameInfo(id).name }}</span>
          </label>
        </div>
      </fieldset>

      <div class="sheet">
        <div class="who">
          <AvatarPicker v-model="avatar" />
          <label class="field inset">
            <span>Tên của bạn</span>
            <input ref="nameInput" v-model="name" :maxlength="MAX_NAME_LENGTH" required autocomplete="nickname" />
          </label>
        </div>

        <form v-if="tab === 'new'" class="create" @submit.prevent="create">
          <label class="field inset">
            <span>Mật khẩu phòng (không bắt buộc)</span>
            <input v-model="password" :maxlength="MAX_PASSWORD_LENGTH" autocomplete="off" />
          </label>
          <button class="btn main" :disabled="busy">{{ busy ? 'Đang tạo phòng…' : 'Tạo phòng' }}</button>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
        </form>

        <template v-else>
          <form class="join" @submit.prevent="enter(code)">
            <label class="field inset">
              <span>Mã phòng</span>
              <input v-model="code" class="code" :maxlength="CODE_LENGTH" required autocomplete="off" autocapitalize="characters" spellcheck="false" />
            </label>
            <button class="btn">Vào phòng</button>
          </form>
          <section class="open">
            <h2>Phòng đang mở</h2>
            <p v-if="offline">Không kết nối được máy chủ, đang thử lại…</p>
            <p v-else-if="rooms?.length === 0">Chưa có phòng nào. Tạo phòng rồi gửi link cho bạn bè.</p>
            <ul v-else>
              <li v-for="room in rooms" :key="room.code">
                <button @click="enter(room.code)">
                  <GameIcon :game="room.game" />
                  <strong>{{ gameInfo(room.game).name }} · {{ room.host }}</strong>
                  <span>{{ room.players }}/{{ room.maxPlayers }} người</span>
                  <span>{{ room.code }}{{ room.locked ? ' · có mật khẩu' : '' }}</span>
                  <span>{{ room.status === 'waiting' ? 'Đang chờ' : 'Đang chơi' }}</span>
                  <span v-if="room.coins" class="coins"><XuIcon /> Bàn {{ stakeText(room) }}</span>
                </button>
              </li>
            </ul>
          </section>
        </template>
      </div>
    </div>
  </main>
</template>

<style scoped>
main { position: relative; min-height: 100%; overflow: clip; isolation: isolate; }
/* Cả sảnh cao đúng một màn hình: ô trò chơi co giãn theo chỗ còn lại, danh sách phòng cuộn trong khung. */
.page { display: grid; grid-template: 'header' auto 'wallet' auto 'switch' auto 'games' minmax(0, 270px) 'sheet' auto / minmax(0, 1fr); align-content: center; gap: clamp(8px, 1.7dvh, 18px); width: min(100%, 460px); height: 100dvh; min-height: 540px; margin: 0 auto; padding: calc(8px + env(safe-area-inset-top)) 14px calc(12px + env(safe-area-inset-bottom)); }
.page.find { grid-template-rows: auto auto auto 0 minmax(0, 1fr); }
.find .games { display: none; }
header { grid-area: header; color: #fff; text-align: center; }
.wallet { grid-area: wallet; }
.switch { grid-area: switch; }
.games { grid-area: games; }
.sheet { grid-area: sheet; }
h1 { font: 400 min(15vw, 9dvh, 72px) / 1.15 var(--display); white-space: nowrap; color: var(--gold); text-shadow: 0 3px 0 #e2622c, 0 6px 0 #b8303f, 0 14px 26px rgb(10 8 40 / 55%); animation: drop 0.7s cubic-bezier(0.3, 1.6, 0.5, 1) backwards; }
@keyframes drop { from { transform: translateY(-60px) scale(0.8); opacity: 0; } }
header p { margin-top: 8px; text-wrap: balance; font-weight: 600; }

.games { display: flex; flex-direction: column; min-width: 0; min-height: 0; margin: 0; padding: 0; border: 0; }
.games legend { float: left; margin-bottom: 6px; padding: 0; font: 400 18px/1.3 var(--display); color: #fff; }
.tiles { display: grid; flex: 1; grid-template: repeat(2, minmax(0, 1fr)) / repeat(var(--cols), minmax(0, 1fr)); gap: 10px 8px; min-height: 0; padding-bottom: 5px; }
.tiles label { position: relative; min-height: 0; animation: deal 0.45s cubic-bezier(0.3, 1.5, 0.5, 1) backwards; animation-delay: calc(0.15s + var(--i) * 0.06s); }
@keyframes deal { from { transform: translateY(40px) rotate(-14deg); opacity: 0; } }
.tiles input { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.tiles span { display: flex; flex-direction: column; align-items: center; gap: 2px; height: 100%; padding: 6px 2px 4px; border-radius: 16px; background: linear-gradient(var(--sky-a), var(--sky-b)); box-shadow: inset 0 0 0 2px rgb(255 255 255 / 22%), 0 5px 0 rgb(10 8 40 / 50%); color: #fff; font-size: 14px; font-weight: 800; line-height: 1.3; text-align: center; transition: transform 0.18s cubic-bezier(0.3, 1.8, 0.5, 1), box-shadow 0.18s; }
.tiles svg { flex: 1; width: 100%; height: 0; min-height: 0; }
.tiles input:hover + span { transform: translateY(-3px); }
.tiles input:checked + span { transform: translateY(-3px); box-shadow: inset 0 0 0 4px var(--gold), 0 8px 0 rgb(10 8 40 / 50%), 0 0 26px rgb(255 197 61 / 45%); }
.tiles input:focus-visible + span { outline: 3px solid #fff; outline-offset: 3px; }

.sheet { display: flex; flex-direction: column; gap: 10px; padding: 14px; }
.find .sheet { min-height: 0; }
.who { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 12px; }
.create { display: grid; gap: 10px; }
.main { min-height: 54px; font: 400 21px var(--display); }
.join { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 10px; }
.code { text-transform: uppercase; font-weight: 800; letter-spacing: 0.1em; }
.error { color: var(--red); font-weight: 600; }

.open { display: flex; flex: 1; flex-direction: column; gap: 6px; min-height: 0; padding-top: 8px; border-top: 2px dashed #d9d2ee; }
h2 { font: 400 18px/1.4 var(--display); color: var(--red); }
ul { display: grid; align-content: start; gap: 8px; min-height: 0; margin-inline: -4px; padding: 2px 4px 6px; overflow-y: auto; overscroll-behavior: contain; }
li button { display: grid; grid-template-columns: 46px minmax(0, 1fr) auto; align-items: center; gap: 0 12px; width: 100%; padding: 7px 12px; border: 0; border-radius: 14px; background: #ece7fb; box-shadow: 0 3px 0 #c5bce2; text-align: left; }
li button:hover { background: #ddd4f7; }
li button > svg { grid-row: 1 / 3; }
li .coins { grid-column: 2 / -1; color: #8a4a00; font-weight: 600; text-align: left; }
li strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
li span:nth-of-type(odd) { text-align: right; }
li span { font-size: 14px; }
@media (max-height: 640px) {
  header p, .games legend { display: none; }
  .sheet { padding: 12px; }
}
@media (max-width: 359px) { .tiles span { font-size: 12px; } }
@media (max-width: 899px) {
  /* Từ 9 trò thì năm cột, chữ nhỏ lại cho vừa ô. */
  .dense { column-gap: 6px; }
  .dense span { font-size: 12px; }
}
@media (max-width: 359px) { .dense span { font-size: 10.5px; } }

/* Màn rộng: tên và trò chơi bên trái, ví và tờ ghi tên bên phải. */
@media (min-width: 900px), (min-width: 560px) and (max-height: 500px) {
  .page, .page.find { grid-template: 'header wallet' auto 'header switch' auto 'games sheet' minmax(0, 340px) / minmax(0, 1fr) clamp(270px, 40vw, 400px); gap: 14px clamp(16px, 4vw, 48px); width: min(100%, 1100px); padding-inline: max(24px, env(safe-area-inset-left)); }
  .find .games { display: flex; }
  .new .sheet { align-self: start; }
  header { align-self: center; text-align: left; }
  h1 { font-size: clamp(40px, min(8.5vw, 14dvh), 104px); }
  header p { font-size: 19px; }
}
@media (min-width: 900px) and (min-height: 501px) {
  .page .switch { align-self: end; }
  .tiles span { padding-block: 12px 8px; font-size: 16px; }
  .sheet { gap: 14px; padding: 18px; }
  .create { gap: 14px; }
}
@media (min-width: 560px) and (max-height: 500px) {
  .page, .page.find { min-height: 310px; gap: 8px 16px; padding-block: 8px; }
  header p { display: none; }
  .sheet { gap: 8px; padding: 10px 12px; }
  .create { gap: 8px; }
  .main { min-height: 46px; }
  h2 { display: none; }
}
</style>
