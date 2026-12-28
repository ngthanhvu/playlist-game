<script setup lang="ts">
import { CODE_LENGTH, MAX_NAME_LENGTH, MAX_PASSWORD_LENGTH, GAME_IDS, gameInfo, type GameId, type RoomListing } from '@game/shared'

const { name, avatar, save } = usePlayer()
const password = ref('')
const game = ref<GameId>('tienlen')
const code = ref('')
const error = ref('')
const busy = ref(false)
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
    <div class="page">
      <header>
        <h1>Hội Làng</h1>
        <p>Đánh bài, đánh cờ, rải ô ăn quan với bạn bè</p>
      </header>

      <WalletBar />

      <fieldset class="games">
        <legend>Chọn trò chơi</legend>
        <label v-for="(id, i) in GAME_IDS" :key="id" :class="`scene-${id}`" :style="{ '--i': i }">
          <input v-model="game" type="radio" name="game" :value="id" :aria-label="gameInfo(id).name" />
          <span><GameIcon :game="id" />{{ gameInfo(id).name }}</span>
        </label>
      </fieldset>

      <div class="sheet">
        <label class="field">
          Tên của bạn
          <input ref="nameInput" v-model="name" :maxlength="MAX_NAME_LENGTH" required autocomplete="nickname" />
        </label>

        <AvatarPicker v-model="avatar" />

        <form class="create" @submit.prevent="create">
          <label class="field">
            Mật khẩu phòng (không bắt buộc)
            <input v-model="password" :maxlength="MAX_PASSWORD_LENGTH" autocomplete="off" />
          </label>
          <button class="btn main" :disabled="busy">Tạo phòng</button>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
        </form>

        <form class="join" @submit.prevent="enter(code)">
          <label class="field">
            Mã phòng
            <input v-model="code" class="code" :maxlength="CODE_LENGTH" required autocomplete="off" autocapitalize="characters" spellcheck="false" />
          </label>
          <button class="btn plain">Vào phòng</button>
        </form>
      </div>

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
    </div>
  </main>
</template>

<style scoped>
main { position: relative; min-height: 100%; isolation: isolate; }
.page { display: grid; gap: 22px; width: min(100%, 460px); margin: 0 auto; padding: 15vh 16px 40px; }
header { color: #fff; text-align: center; }
h1 { font: 400 clamp(54px, 17vw, 104px) / 1.15 var(--display); color: var(--gold); text-shadow: 0 3px 0 #e2622c, 0 6px 0 #b8303f, 0 14px 26px rgb(10 8 40 / 55%); animation: drop 0.7s cubic-bezier(0.3, 1.6, 0.5, 1) backwards; }
@keyframes drop { from { transform: translateY(-60px) scale(0.8); opacity: 0; } }
header p { margin-top: 12px; text-wrap: balance; font-size: 17px; font-weight: 600; }
h2, legend { font: 400 20px/1.4 var(--display); color: #fff; }

.games { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; min-width: 0; margin: 0; padding: 0; border: 0; }
.games legend { margin-bottom: 8px; padding: 0; }
.games label { position: relative; animation: deal 0.45s cubic-bezier(0.3, 1.5, 0.5, 1) backwards; animation-delay: calc(0.15s + var(--i) * 0.06s); }
@keyframes deal { from { transform: translateY(40px) rotate(-14deg); opacity: 0; } }
.games input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.games span { display: grid; align-content: space-between; justify-items: center; gap: 4px; height: 100%; padding: 12px 4px 9px; border-radius: 16px; background: linear-gradient(var(--sky-a), var(--sky-b)); box-shadow: inset 0 0 0 2px rgb(255 255 255 / 22%), 0 5px 0 rgb(10 8 40 / 50%); color: #fff; font-size: 14px; font-weight: 800; text-align: center; transition: transform 0.18s cubic-bezier(0.3, 1.8, 0.5, 1), box-shadow 0.18s; }
.games svg { width: min(100%, 92px); padding: 0 4px; }
.games input:hover + span { transform: translateY(-4px); }
.games input:checked + span { transform: translateY(-4px); box-shadow: inset 0 0 0 4px var(--gold), 0 9px 0 rgb(10 8 40 / 50%), 0 0 26px rgb(255 197 61 / 45%); }
.games input:focus-visible + span { outline: 3px solid #fff; outline-offset: 3px; }

.sheet { display: grid; gap: 18px; padding: 20px 18px 22px; }
.create { display: grid; gap: 14px; }
.main { min-height: 60px; font: 400 21px var(--display); }
.join { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: 10px; padding-top: 18px; border-top: 2px dashed #d9d2ee; }
.join .btn { background: #ece7fb; }
.code { text-transform: uppercase; font-weight: 800; letter-spacing: 0.1em; }
.error { color: var(--red); font-weight: 600; }

.open { color: #fff; }
.open p { margin-top: 6px; padding: 12px 16px; border-radius: 14px; background: var(--night); }
ul { display: grid; gap: 10px; margin-top: 8px; }
li button { display: grid; grid-template-columns: 52px minmax(0, 1fr) auto; align-items: center; gap: 1px 12px; width: 100%; padding: 10px 14px; border: 0; border-radius: 16px; background: var(--paper); color: var(--ink); box-shadow: 0 4px 0 #b9b1d6; text-align: left; transition: transform 0.12s; }
li button:hover { transform: translateY(-2px); }
li button > svg { grid-row: 1 / 3; }
li .coins { grid-column: 2 / -1; color: #8a4a00; font-weight: 600; text-align: left; }
li strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
li span:nth-of-type(odd) { text-align: right; }
li span { font-size: 15px; }

/* Màn rộng: trò chơi bên trái, tờ ghi tên bên phải. */
@media (min-width: 980px) {
  .page { grid-template-columns: minmax(0, 1fr) 400px; grid-template-rows: auto auto 1fr; gap: 26px 48px; position: relative; width: min(100%, 1140px); padding: 19vh 24px 40px; }
  header { text-align: left; }
  header p { font-size: 20px; }
  .sheet { grid-area: 1 / 2 / 4 / 3; align-self: start; }
  .wallet { position: absolute; top: calc(19vh - 88px); right: 24px; width: 400px; }
  .games span { font-size: 16px; padding-block: 16px 12px; }
}
</style>
