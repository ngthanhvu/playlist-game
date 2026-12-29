<script setup lang="ts">
const { account, gifts, refresh } = useAccount()
const dialog = useTemplateRef('dialog')
onMounted(() => refresh().catch(() => {})) // mất mạng thì sảnh đã báo rồi
</script>

<template>
  <div class="wallet">
    <NuxtLink v-if="account" to="/vi-xu" class="bar" :aria-label="`Ví xu của ${account.login}: ${formatXu(account.xu)} xu${gifts ? `, ${gifts} quà chờ nhận` : ''}`">
      <XuIcon />
      <span class="text"><b>{{ formatXu(account.xu) }} xu</b><small>{{ account.login }}</small></span>
      <span v-if="gifts" class="gifts">{{ gifts }} quà chờ nhận</span>
      <span v-else class="more">Ví xu</span>
    </NuxtLink>
    <button v-else-if="account === null" class="bar" @click="dialog?.open()">
      <XuIcon />
      <span class="text"><b>Đăng nhập</b><small>Có ví xu, điểm danh, vòng quay</small></span>
    </button>
    <AccountDialog ref="dialog" />
  </div>
</template>

<style scoped>
.wallet { min-height: 54px; }
.bar { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 54px; padding: 4px 14px; border: 0; border-radius: 18px; background: var(--night); color: #fff; box-shadow: inset 0 0 0 2px var(--gold), 0 5px 0 rgb(10 8 40 / 50%); text-align: left; text-decoration: none; transition: transform 0.12s; }
.bar:hover { transform: translateY(-2px); }
.bar .xu { width: 34px; height: 34px; }
.text { display: grid; flex: 1; min-width: 0; line-height: 1.3; }
.text > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
b { color: var(--gold); font-size: 19px; font-variant-numeric: tabular-nums; }
small { font-size: 14px; }
.gifts { flex: none; padding: 5px 12px; border-radius: 99px; background: var(--red); font-size: 14px; font-weight: 700; }
.more { font-weight: 700; }
@media (max-height: 500px) {
  .wallet, .bar { min-height: 46px; }
  .bar { padding-block: 0; }
  b { font-size: 16px; }
  small { font-size: 13px; }
}
</style>
