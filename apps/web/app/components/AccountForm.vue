<script setup lang="ts">
import { MAX_ACCOUNT_PASSWORD, MIN_ACCOUNT_PASSWORD, START_XU } from '@game/shared'

const emit = defineEmits<{ done: [] }>()
const { enter } = useAccount()
const { name } = usePlayer()
const id = useId()

const mode = ref<'login' | 'register'>('login')
const login = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)
const plainHttp = location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(location.hostname)

async function submit() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await enter(mode.value, login.value, password.value)
    // Chưa đặt tên thì lấy luôn tên đăng nhập.
    name.value ||= login.value.trim()
    password.value = ''
    emit('done')
  } catch (cause) {
    error.value = (cause as Error).message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <form class="account" @submit.prevent="submit">
    <div class="modes" role="radiogroup" aria-label="Đăng nhập hay tạo mới">
      <label><input v-model="mode" type="radio" :name="id" value="login" @change="error = ''" /><span>Đăng nhập</span></label>
      <label><input v-model="mode" type="radio" :name="id" value="register" @change="error = ''" /><span>Tạo tài khoản</span></label>
    </div>
    <p v-if="mode === 'register'" class="gift"><XuIcon /> Tặng ngay {{ formatXu(START_XU) }} xu</p>
    <label class="field">
      Tên đăng nhập
      <input v-model="login" required minlength="3" maxlength="16" autocomplete="username" autocapitalize="none" spellcheck="false" />
    </label>
    <label class="field">
      Mật khẩu
      <input
        v-model="password" type="password" required :minlength="mode === 'register' ? MIN_ACCOUNT_PASSWORD : undefined"
        :maxlength="MAX_ACCOUNT_PASSWORD" :autocomplete="mode === 'register' ? 'new-password' : 'current-password'"
      />
    </label>
    <p v-if="mode === 'register'" class="hint">Mật khẩu từ {{ MIN_ACCOUNT_PASSWORD }} ký tự. Không cần email, nên nhớ kỹ nhé.</p>
    <p v-if="plainHttp" class="hint">Trang đang mở qua http, không mã hóa. Đừng dùng mật khẩu bạn dùng ở nơi khác.</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <button class="btn" :disabled="busy">{{ mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản' }}</button>
  </form>
</template>

<style scoped>
.account { display: grid; gap: 14px; width: 100%; }
.modes { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; border-radius: 16px; background: #ece7fb; }
.modes label { position: relative; }
.modes input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.modes span { display: grid; place-items: center; min-height: 46px; border-radius: 12px; font-weight: 700; transition: background-color 0.15s; }
.modes input:checked + span { background: var(--gold); box-shadow: 0 3px 0 var(--gold-deep); }
.modes input:focus-visible + span { outline: 3px solid var(--ink); }
.gift { font-weight: 700; text-align: center; }
.hint { color: var(--ink-soft); font-size: 14px; text-align: left; }
.error { color: var(--red); font-weight: 600; }
/* Điện thoại ngang: hai ô nhập cạnh nhau. */
@media (min-width: 560px) and (max-height: 500px) {
  .account { grid-template-columns: 1fr 1fr; gap: 8px 12px; }
  .account > :not(.field) { grid-column: 1 / -1; }
  .modes span { min-height: 38px; }
  .field input, .btn { min-height: 46px; }
  .hint { font-size: 13px; line-height: 1.3; }
}
</style>
