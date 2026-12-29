<script setup lang="ts">
/** Mặt bàn hình bầu dục, giữa có hoa văn trống đồng. Chỉ để trang trí. */
</script>

<template>
  <div class="felt" aria-hidden="true">
    <svg viewBox="0 0 200 200">
      <g fill="none" stroke="currentColor">
        <circle cx="100" cy="100" r="97" stroke-width="2" /><circle cx="100" cy="100" r="90" stroke-width="7" stroke-dasharray="2 7" />
        <circle cx="100" cy="100" r="82" stroke-width="2" /><circle cx="100" cy="100" r="70" stroke-width="13" stroke-dasharray="13 5" opacity="0.55" />
        <circle cx="100" cy="100" r="58" stroke-width="2" /><circle cx="100" cy="100" r="52" stroke-width="4" stroke-dasharray="1 5" />
      </g>
      <polygon points="100.0,56.0 103.8,83.4 119.1,60.4 110.6,86.7 134.4,72.6 115.3,92.6 142.9,90.2 117.0,100.0 142.9,109.8 115.3,107.4 134.4,127.4 110.6,113.3 119.1,139.6 103.8,116.6 100.0,144.0 96.2,116.6 80.9,139.6 89.4,113.3 65.6,127.4 84.7,107.4 57.1,109.8 83.0,100.0 57.1,90.2 84.7,92.6 65.6,72.6 89.4,86.7 80.9,60.4 96.2,83.4" fill="currentColor" /><circle cx="100" cy="100" r="8" fill="currentColor" />
    </svg>
  </div>
</template>

<style scoped>
.felt {
  position: absolute;
  z-index: -1;
  inset: 15% 4% 38%;
  display: grid;
  place-items: center;
  overflow: hidden;
  border: 10px solid var(--rail);
  border-radius: 999px;
  background: radial-gradient(ellipse at 50% 35%, var(--felt-a), var(--felt-b));
  box-shadow:
    inset 0 0 0 2px rgb(246 205 118 / 32%),
    inset 0 0 38px rgb(0 0 0 / 48%),
    0 0 0 2px color-mix(in srgb, var(--rail), #fff 16%),
    0 12px 0 color-mix(in srgb, var(--rail), #000 48%),
    0 28px 46px rgb(0 0 0 / 48%);
  color: #fff;
  transition: background-color 0.4s;
}
/* Vân vải nỉ mịn để mặt bàn có chiều sâu hơn. */
.felt::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 120 120' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)' opacity='0.06'/%3E%3C/svg%3E");
  pointer-events: none;
}
/* Đường chỉ vàng mảnh chạy dọc mép trong mặt bàn. */
.felt::after {
  content: '';
  position: absolute;
  inset: 10px;
  border: 1.5px dashed rgb(246 205 118 / 24%);
  border-radius: inherit;
  pointer-events: none;
}
svg { position: relative; width: min(86%, 46vh); max-height: 88%; opacity: 0.11; }
@media (min-width: 600px) and (max-height: 500px) {
  .felt { inset: 9% 9% 27%; border-width: 8px; box-shadow: inset 0 0 0 2px rgb(246 205 118 / 28%), inset 0 0 24px rgb(0 0 0 / 45%), 0 8px 0 color-mix(in srgb, var(--rail), #000 48%); }
  .felt::after { inset: 7px; }
}
@media (min-width: 900px) and (min-height: 501px) {
  .felt { inset: 13% 12% 29%; border-width: 14px; }
  .felt::after { inset: 14px; }
}
</style>
