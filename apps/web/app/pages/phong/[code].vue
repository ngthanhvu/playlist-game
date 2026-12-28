<script setup lang="ts">
import { MAX_NAME_LENGTH } from '@game/shared'

const code = String(useRoute().params.code).toUpperCase()
const { name, avatar, save } = usePlayer()
const { view, status, reason, notice, join, rejoin, send } = useRoom(code)

// Vào bằng link mời lần đầu thì chưa có tên.
const needsName = ref(!name.value.trim())
const password = ref('')
function submitName() {
  name.value = name.value.trim()
  if (!name.value) return
  save()
  needsName.value = false
  join()
}
onMounted(() => {
  if (!needsName.value) join()
})
</script>

<template>
  <main>
    <FestivalNight v-if="!view?.table" />
    <form v-if="needsName" class="notice" @submit.prevent="submitName">
      <h1>Vào phòng {{ code }}</h1>
      <label>Tên của bạn <input v-model="name" :maxlength="MAX_NAME_LENGTH" required autofocus autocomplete="nickname" /></label>
      <AvatarPicker v-model="avatar" />
      <button class="btn">Vào phòng</button>
    </form>

    <form v-else-if="status === 'password'" class="notice" @submit.prevent="join(password)">
      <h1>Phòng {{ code }} có mật khẩu</h1>
      <label>Mật khẩu <input v-model="password" required autofocus autocomplete="off" /></label>
      <p v-if="reason" class="bad" role="alert">{{ reason }}</p>
      <button class="btn">Vào phòng</button>
      <NuxtLink to="/">Về sảnh</NuxtLink>
    </form>

    <div v-else-if="status === 'account'" class="notice">
      <h1>{{ reason }}</h1>
      <AccountForm @done="join(password)" />
      <NuxtLink to="/">Về sảnh</NuxtLink>
    </div>

    <div v-else-if="status === 'closed'" class="notice" role="status">
      <h1>{{ reason }}</h1>
      <NuxtLink class="btn" to="/">Về sảnh</NuxtLink>
    </div>

    <template v-else-if="view">
      <TienLenTable
        v-if="view.table?.game === 'tienlen'"
        :room="view" :view="view.table.view"
        @move="send('move', $event)" @back="send('back')" @start="send('start')" @lobby="send('lobby')"
      />
      <UnoTable
        v-else-if="view.table?.game === 'uno'"
        :room="view" :view="view.table.view"
        @move="send('move', $event)" @back="send('back')" @start="send('start')" @lobby="send('lobby')"
      />
      <XiDachTable
        v-else-if="view.table?.game === 'xidach'"
        :room="view" :view="view.table.view"
        @move="send('move', $event)" @back="send('back')" @start="send('start')" @lobby="send('lobby')"
      />
      <BaiCaoTable
        v-else-if="view.table?.game === 'baicao'"
        :room="view" :view="view.table.view"
        @move="send('move', $event)" @back="send('back')" @start="send('start')" @lobby="send('lobby')"
      />
      <PokerTable
        v-else-if="view.table?.game === 'poker'"
        :room="view" :view="view.table.view"
        @move="send('move', $event)" @back="send('back')" @start="send('start')" @lobby="send('lobby')"
      />
      <CaroTable
        v-else-if="view.table?.game === 'caro'"
        :room="view" :view="view.table.view"
        @move="send('move', $event)" @back="send('back')" @start="send('start')" @lobby="send('lobby')"
      />
      <OAnQuanTable
        v-else-if="view.table?.game === 'oanquan'"
        :room="view" :view="view.table.view"
        @move="send('move', $event)" @back="send('back')" @start="send('start')" @lobby="send('lobby')"
      />
      <WaitingRoom
        v-else
        :room="view"
        @config="send('config', $event)" @add-bot="send('addBot')" @remove="send('removeMember', { id: $event })" @start="send('start')" @signed-in="rejoin"
      />
    </template>

    <p v-else class="notice" role="status">Đang vào phòng {{ code }}…</p>

    <p v-if="status === 'reconnecting'" class="toast" role="status">Mất mạng, đang nối lại. Bot đánh thay bạn trong lúc chờ.</p>
    <p v-else-if="notice" class="toast" role="alert">{{ notice }}</p>
  </main>
</template>

<style scoped>
main { position: relative; min-height: 100%; isolation: isolate; }
.notice { position: absolute; top: 50%; left: 50%; display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 16px; width: min(100% - 32px, 380px); padding: 28px 22px; border-radius: 22px; background: var(--paper); box-shadow: 0 18px 40px rgb(10 8 40 / 38%); text-align: center; translate: -50% -50%; }
h1 { font: 400 25px/1.3 var(--display); color: var(--red); }
label:has(> input:not([type='radio'])) { display: grid; gap: 6px; width: 100%; text-align: left; font-weight: 600; }
input { min-height: 52px; padding: 0 14px; border: 2px solid #cfc8e6; border-radius: 14px; background: #fff; font-size: 18px; }
.notice .btn { display: grid; place-items: center; width: 100%; text-decoration: none; }
a:not(.btn) { color: var(--green-deep); font-weight: 600; }
.bad { color: var(--red); font-weight: 600; }
.toast { position: fixed; top: 24px; left: 50%; z-index: 20; width: max-content; max-width: calc(100% - 24px); padding: 12px 18px; border-radius: 10px; background: var(--paper); color: var(--ink); box-shadow: 0 8px 24px rgb(10 8 40 / 45%); font-weight: 600; text-align: center; transform: translateX(-50%); }
</style>
