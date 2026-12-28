<script setup lang="ts">
import { CHECKIN_XU, RELIEF, type AccountView, type LedgerEntry } from '@game/shared'

const { account, refresh, logout, claim, history } = useAccount()
const error = ref('')
const entries = ref<LedgerEntry[]>([])
const more = ref(false)

const PAGE = 30
async function loadHistory(before?: number) {
  const page = await history(before)
  entries.value = before ? [...entries.value, ...page] : page
  more.value = page.length === PAGE
}
async function load() {
  await attempt(async () => {
    await refresh()
    if (account.value) await loadHistory()
  })
}
async function attempt(work: () => Promise<void>) {
  error.value = ''
  try {
    await work()
  } catch (cause) {
    error.value = (cause as Error).message
  }
}

const busy = ref(false)
async function show(wallet: AccountView) {
  account.value = wallet
  await attempt(() => loadHistory())
}
async function take(path: 'checkin' | 'relief' | 'mission', body?: object) {
  if (busy.value) return
  busy.value = true
  await attempt(async () => {
    const wallet = await claim(path, body)
    confetti()
    await show(wallet)
  })
  busy.value = false
}
async function leave() {
  await attempt(async () => {
    await logout()
    await navigateTo('/')
  })
}

// Để trang mở qua đêm hoặc chơi ở tab khác thì quay lại vẫn thấy đúng ngày, đúng xu.
const wake = () => {
  if (document.visibilityState === 'visible') void load()
}
onMounted(() => {
  void load()
  document.addEventListener('visibilitychange', wake)
})
onBeforeUnmount(() => document.removeEventListener('visibilitychange', wake))

const dayState = (step: number) => {
  const { step: today, done } = account.value!.checkin
  return step < today || (step === today && done) ? 'got' : step === today ? 'now' : 'later'
}
const nextGift = computed(() => CHECKIN_XU[(account.value!.checkin.step + 1) % CHECKIN_XU.length]!)
const time = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const signed = (xu: number) => `${xu > 0 ? '+' : '−'}${formatXu(Math.abs(xu))}`
</script>

<template>
  <main>
    <FestivalNight />
    <div class="page">
      <header>
        <NuxtLink to="/">Về sảnh</NuxtLink>
        <button v-if="account" @click="leave">Đăng xuất</button>
        <h1>Ví xu</h1>
        <template v-if="account">
          <p class="xu-total" role="status"><XuIcon /> {{ formatXu(account.xu) }} xu</p>
          <p>{{ account.login }}</p>
        </template>
      </header>

      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <section v-if="account === null" class="sheet guest"><AccountForm @done="load" /></section>

      <template v-else-if="account">
        <section v-if="account.relief" class="sheet relief">
          <h2>Sắp hết xu rồi</h2>
          <p>Còn dưới {{ RELIEF.below }} xu thì được bù cho đủ {{ formatXu(RELIEF.to) }}, lúc nào cũng nhận được.</p>
          <button class="btn" :disabled="busy" @click="take('relief')">Nhận cứu trợ</button>
        </section>

        <section class="sheet checkin">
          <h2>Điểm danh</h2>
          <ol>
            <li v-for="(xu, step) in CHECKIN_XU" :key="step" :class="dayState(step)">
              <span class="lantern">{{ dayState(step) === 'got' ? '✓' : step + 1 }}</span>
              <small>{{ formatXu(xu) }}</small>
            </li>
          </ol>
          <button class="btn" :disabled="account.checkin.done || busy" @click="take('checkin')">
            {{ account.checkin.done ? `Mai nhận tiếp ${formatXu(nextGift)} xu` : `Điểm danh, nhận ${formatXu(CHECKIN_XU[account.checkin.step]!)} xu` }}
          </button>
          <p class="note">Bỏ một ngày thì quay về ngày 1. Ngày mới bắt đầu lúc 0 giờ.</p>
        </section>

        <section class="sheet missions">
          <h2>Nhiệm vụ hôm nay</h2>
          <ul>
            <li v-for="mission in account.missions" :key="mission.id">
              <span>{{ mission.text }}</span>
              <progress :value="mission.progress" :max="mission.count" :aria-label="`${mission.text}: ${mission.progress} trên ${mission.count}`" />
              <small>{{ mission.progress }}/{{ mission.count }}</small>
              <button class="btn" :disabled="mission.done || mission.progress < mission.count || busy" @click="take('mission', { id: mission.id })">
                {{ mission.done ? 'Đã nhận' : `${formatXu(mission.xu)} xu` }}
              </button>
            </li>
          </ul>
          <p class="note">Tính cả ván với bot. Bot đánh thay lúc hết ván thì ván đó không tính.</p>
        </section>

        <section class="sheet spin">
          <h2>Vòng quay may mắn</h2>
          <LuckyWheel :landed="account.wheel" @done="show" @error="error = $event" />
        </section>

        <section class="sheet history">
          <h2>Lịch sử</h2>
          <ul>
            <li v-for="entry in entries" :key="entry.id">
              <span>{{ entry.text }}</span>
              <b :class="{ down: entry.change < 0 }">{{ signed(entry.change) }}</b>
              <small>{{ time.format(entry.at) }}</small>
              <small>còn {{ formatXu(entry.balance) }}</small>
            </li>
          </ul>
          <button v-if="more" class="btn plain" @click="attempt(() => loadHistory(entries.at(-1)!.id))">Xem thêm</button>
        </section>
        <p class="rule">Xu chỉ để chơi ở Hội Làng: không nạp, không đổi ra tiền hay quà, không chuyển cho nhau được.</p>
      </template>
    </div>
  </main>
</template>

<style scoped>
main { position: relative; min-height: 100%; isolation: isolate; }
.page { display: grid; gap: 18px; width: min(100%, 480px); margin: 0 auto; padding: 18px 16px 40px; }
header { display: grid; grid-template-columns: 1fr auto; gap: 2px 12px; color: #fff; text-align: center; }
header a, header button { justify-self: start; min-height: 44px; padding: 10px 0; border: 0; background: none; color: var(--gold); font-weight: 600; text-decoration: underline; }
h1, header p { grid-column: 1 / -1; }
h1 { font: 400 clamp(44px, 13vw, 64px) / 1.2 var(--display); color: var(--gold); text-shadow: 0 5px 0 rgb(10 8 40 / 45%); }
.xu-total { font: 400 30px/1.4 var(--display); font-variant-numeric: tabular-nums; }
h2 { font: 400 21px/1.3 var(--display); color: var(--red); }
section { display: grid; align-content: start; gap: 14px; min-width: 0; padding: 18px 16px; }
.error { padding: 12px 16px; border-radius: 14px; background: var(--paper); color: var(--red); font-weight: 600; }
.note { color: var(--ink-soft); font-size: 14px; }
.rule { color: #fff; font-size: 14px; text-align: center; text-wrap: balance; }

/* Bảy ngày là bảy chiếc đèn lồng, nhận rồi thì đèn sáng. */
.checkin ol { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.checkin li { display: grid; justify-items: center; gap: 8px; }
.lantern { position: relative; display: grid; place-items: center; width: min(100%, 48px); aspect-ratio: 1 / 1.1; margin-top: 6px; border-radius: 42%; background: #ded7f2; color: var(--ink-soft); font-weight: 800; }
.lantern::before, .lantern::after { content: ''; position: absolute; left: 28%; right: 28%; height: 5px; border-radius: 3px; background: var(--gold-deep); }
.lantern::before { top: -4px; }
.lantern::after { bottom: -4px; }
.got .lantern { background: radial-gradient(circle at 50% 45%, #ffe08a, #f08a2c 75%); color: #5a1d08; }
.now .lantern { background: var(--red); color: #fff; animation: sway 1.4s ease-in-out infinite alternate; transform-origin: 50% -10px; }
@keyframes sway { from { rotate: -7deg; } to { rotate: 7deg; } }
.checkin small { font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; }

.missions li { display: grid; grid-template-columns: minmax(0, 1fr) auto 112px; align-items: center; gap: 4px 10px; padding: 10px 0; border-top: 1px solid rgb(29 26 61 / 14%); }
.missions li:first-child, .history li:first-child { border-top: 0; }
.missions span { grid-column: 1 / 3; font-weight: 600; }
.missions .btn { grid-area: 1 / 3 / 3 / 4; min-height: 46px; padding: 0 8px; }
progress { width: 100%; height: 10px; border: 0; border-radius: 99px; overflow: hidden; appearance: none; background: #ded7f2; }
progress::-webkit-progress-bar { background: #ded7f2; }
progress::-webkit-progress-value { background: var(--green); }
progress::-moz-progress-bar { background: var(--green); }

.history li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 12px; padding: 9px 0; border-top: 1px solid rgb(29 26 61 / 14%); font-variant-numeric: tabular-nums; }
.history b { color: var(--green); text-align: right; }
.history b.down { color: var(--red); }
.history small { color: var(--ink-soft); font-size: 14px; }
.history small:last-child { text-align: right; }

@media (min-width: 980px) {
  .page { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; gap: 20px; width: min(100%, 1040px); }
  header, .error, .rule, .relief { grid-column: 1 / -1; }
  .guest { grid-column: 1 / -1; justify-self: center; width: 400px; }
  .history { grid-column: 2; grid-row: span 2; }
  .spin { grid-column: 1; }
}
</style>
