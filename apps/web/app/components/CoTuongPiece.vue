<script setup lang="ts">
import { pieceNames } from '@game/core'

/**
 * Quân cờ tướng vẽ minh họa SVG theo phong cách Hội Làng (cùng nét với PlayingCard và BauCuaArt).
 * `kind` từ 1 đến 7: Tướng, Sĩ, Tượng, Mã, Xe, Pháo, Tốt.
 */
const props = defineProps<{
  kind: number
  red: boolean
  /** Ẩn tên quân khi chỉ làm huy hiệu nhỏ bên cạnh ghế. */
  badge?: boolean
}>()

const name = computed(() => pieceNames[props.kind] ?? '')
</script>

<template>
  <span class="ct-piece" :class="{ red, badge }" aria-hidden="true">
    <svg viewBox="0 0 100 100">
      <!-- Nền mặt gỗ ngà và vòng khắc đồng tâm -->
      <circle cx="50" cy="50" r="46" class="face" />
      <circle cx="50" cy="50" r="41" class="ring" />
      <circle cx="50" cy="50" r="37.5" class="ring-inner" />

      <!-- 1. Tướng: mũ miện cánh chuồn, mặt uy nghi, râu dài -->
      <g v-if="kind === 1" transform="translate(0 -3)">
        <path d="M26 71c2-11 11-16 24-16s22 5 24 16z" class="main" />
        <path d="M40 56q10 11 20 0l4 3q-14 16-28 0z" class="gold" />
        <ellipse cx="50" cy="44" rx="12" ry="13" fill="#f6d2a8" />
        <path d="M39 50q11 5 22 0-2 13-11 16-9-3-11-16z" fill="#231c24" />
        <ellipse cx="29" cy="29" rx="7" ry="3.5" class="gold" />
        <ellipse cx="71" cy="29" rx="7" ry="3.5" class="gold" />
        <path d="M34 37v-9l6-3v-7h20v7l6 3v9q-16-6-32 0z" class="main" />
        <path d="M34 37v-4q16-6 32 0v4q-16-6-32 0z" class="gold" />
        <circle cx="50" cy="25" r="4" class="gold" />
        <circle cx="45.5" cy="43" r="1.8" fill="#231c24" />
        <circle cx="54.5" cy="43" r="1.8" fill="#231c24" />
        <path d="M46 49q4 2.5 8 0" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" />
      </g>

      <!-- 2. Sĩ: mũ quan văn và song kiếm hộ vệ -->
      <g v-else-if="kind === 2" transform="translate(0 -3)">
        <path d="M27 71c2-11 11-16 23-16s21 5 23 16z" class="main" />
        <path d="M43 56l7 11 7-11" fill="none" class="gold-stroke" stroke-width="3.5" stroke-linejoin="round" />
        <ellipse cx="50" cy="45" rx="11" ry="12" fill="#f6d2a8" />
        <path d="M24 35h52" class="main-stroke" stroke-width="4.5" stroke-linecap="round" />
        <path d="M36 37v-11q14-8 28 0v11q-14-5-28 0z" class="main" />
        <rect x="44" y="29" width="12" height="5" rx="2" class="gold" />
        <circle cx="45.5" cy="45" r="1.7" fill="#231c24" />
        <circle cx="54.5" cy="45" r="1.7" fill="#231c24" />
        <path d="M46.5 51q3.5 2.5 7 0" fill="none" stroke="#8a3c36" stroke-width="1.8" stroke-linecap="round" />
      </g>

      <!-- 3. Tượng: voi chiến đội yếm giáp vàng, đôi ngà cong -->
      <g v-else-if="kind === 3" transform="translate(0 -2)">
        <path d="M28 32c-10-1-13 14-6 23 4 4 9 2 11-4z" class="soft" />
        <path d="M72 32c10-1 13 14 6 23-4 4-9 2-11-4z" class="soft" />
        <path d="M30 43c0-14 9-22 20-22s20 8 20 22c0 12-7 19-14 21v7c0 4-3 6-6 6s-6-2-6-6v-7c-7-2-14-9-14-21z" class="main" />
        <!-- Yếm giáp trên trán voi -->
        <path d="M39 24q11-4 22 0l-4 12q-7 4-14 0z" class="gold" />
        <circle cx="50" cy="30" r="2.6" class="main" />
        <!-- Đôi ngà trắng sáng -->
        <path d="M39 51c-4 6-3 12 3 14-2-4-1-8 2-11z" fill="#fffdf6" stroke="#c8b38a" stroke-width="1.2" />
        <path d="M61 51c4 6 3 12-3 14 2-4 1-8-2-11z" fill="#fffdf6" stroke="#c8b38a" stroke-width="1.2" />
        <!-- Vòi uốn nhẹ -->
        <path d="M46 53c0 9 1 16 6 18 4 1 6-2 4-5" fill="none" stroke="#fffdf6" stroke-width="2.2" stroke-linecap="round" opacity="0.55" />
        <circle cx="41" cy="42" r="2.3" fill="#fff" />
        <circle cx="59" cy="42" r="2.3" fill="#fff" />
        <circle cx="41.5" cy="42" r="1.2" fill="#231c24" />
        <circle cx="58.5" cy="42" r="1.2" fill="#231c24" />
      </g>

      <!-- 4. Mã: đầu ngựa chiến bờm bay, dây cương vàng -->
      <g v-else-if="kind === 4" transform="translate(0 -2)">
        <!-- Bờm ngựa -->
        <path d="M51 20c13 3 21 15 19 32-4-3-7-2-9 2 3-11 0-22-10-28z" class="gold" />
        <!-- Đầu và cổ ngựa -->
        <path d="M35 70c1-13 5-20 10-24-5 2-12 3-16 0-3-2-2-7 1-10l12-12 1-8 7 6c11 3 16 14 14 31l4 17z" class="main" />
        <!-- Dây cương vàng -->
        <path d="M33 41l15-5m-6 12l16-4" fill="none" class="gold-stroke" stroke-width="2.4" stroke-linecap="round" />
        <circle cx="45" cy="34" r="2.4" fill="#fff" />
        <circle cx="44.5" cy="34" r="1.3" fill="#231c24" />
      </g>

      <!-- 5. Xe: chiến xa có lầu thành và hai bánh lớn -->
      <g v-else-if="kind === 5" transform="translate(0 -2)">
        <!-- Lầu chiến xa -->
        <path d="M31 24h7v6h6v-6h12v6h6v-6h7v14H31z" class="main" />
        <rect x="33" y="38" width="34" height="19" rx="2" class="main" />
        <rect x="33" y="42" width="34" height="4" class="gold" />
        <rect x="46" y="46" width="8" height="11" rx="4" fill="#fff7e2" />
        <!-- Hai bánh xe -->
        <circle cx="35" cy="61" r="9.5" class="wheel" />
        <circle cx="65" cy="61" r="9.5" class="wheel" />
        <circle cx="35" cy="61" r="3.5" class="gold" />
        <circle cx="65" cy="61" r="3.5" class="gold" />
      </g>

      <!-- 6. Pháo: khẩu thần công trên giá gỗ có tia lửa -->
      <g v-else-if="kind === 6" transform="translate(0 -2)">
        <!-- Tia lửa đầu nòng -->
        <path d="M68 24l6-5-2 7 7 1-6 4 3 6-6-4-4 5 0-7-6-2 6-3z" fill="#ff9f1c" />
        <!-- Nòng pháo -->
        <g transform="rotate(-24 48 44)">
          <rect x="26" y="34" width="44" height="16" rx="7" class="main" />
          <rect x="64" y="32" width="7" height="20" rx="2.5" class="gold" />
          <rect x="42" y="34" width="5" height="16" class="gold" />
          <circle cx="24" cy="42" r="4.5" class="main" />
        </g>
        <!-- Giá đỡ & bánh xe -->
        <path d="M31 58h36" class="gold-stroke" stroke-width="4" stroke-linecap="round" />
        <circle cx="44" cy="59" r="10.5" class="wheel" />
        <circle cx="44" cy="59" r="4" class="gold" />
      </g>

      <!-- 7. Tốt: lính nón dấu cầm giáo (cùng nét lá J trong PlayingCard) -->
      <g v-else-if="kind === 7" transform="translate(0 -3)">
        <path d="M72 71V26" stroke="#7c4b22" stroke-width="3.2" stroke-linecap="round" />
        <path d="M72 16l5 12h-10z" fill="#dce4f2" stroke="#64748b" stroke-width="1" />
        <path d="M29 71c2-11 9-15 20-15s18 4 20 15z" class="main" />
        <path d="M40 57q9 8 18 0" fill="none" class="gold-stroke" stroke-width="3" stroke-linecap="round" />
        <ellipse cx="49" cy="47" rx="10.5" ry="11.5" fill="#f6d2a8" />
        <!-- Nón dấu -->
        <path d="M31 41 49 21l18 20q-18 7-36 0z" class="gold" />
        <path d="M37 36q12 4.5 24 0" fill="none" stroke="#9a6414" stroke-width="1.8" />
        <circle cx="49" cy="20.5" r="3" class="main" />
        <circle cx="45" cy="47" r="1.7" fill="#231c24" />
        <circle cx="53" cy="47" r="1.7" fill="#231c24" />
        <path d="M46 52.5q3 2 6 0" fill="none" stroke="#9a3232" stroke-width="1.7" stroke-linecap="round" />
      </g>

      <!-- Dải tên quân ở đáy -->
      <g v-if="!badge">
        <rect x="21" y="68.5" width="58" height="17" rx="8.5" class="tag" />
        <text x="50" y="80.8" class="label" :class="{ long: kind === 1 || kind === 3 }">{{ name }}</text>
      </g>
    </svg>
  </span>
</template>

<style scoped>
.ct-piece {
  --tone: #1d334a;
  --tone-soft: #3a5572;
  --rim: #4b2d18;
  --gold: #e7aa24;
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 26%, #fffdf4, #efdcb0 68%, #d2b274);
  box-shadow:
    inset 0 1px 1px rgb(255 255 255 / 85%),
    0 3px 0 #482814,
    0 5px 8px rgb(24 10 4 / 42%);
  user-select: none;
}
.ct-piece.red {
  --tone: #c41d26;
  --tone-soft: #e0535a;
  --rim: #7b2219;
  --gold: #f5b82e;
  background: radial-gradient(circle at 35% 26%, #fffcf2, #f7dfb0 68%, #ddb26e);
  box-shadow:
    inset 0 1px 1px rgb(255 255 255 / 90%),
    0 3px 0 #7a2417,
    0 5px 8px rgb(40 12 4 / 42%);
}
svg { display: block; width: 100%; height: 100%; }
.face { fill: none; stroke: var(--rim); stroke-width: 2.6; }
.ring { fill: none; stroke: var(--tone); stroke-width: 2.4; }
.ring-inner { fill: none; stroke: var(--gold); stroke-width: 1.1; opacity: 0.85; }
.main { fill: var(--tone); }
.soft { fill: var(--tone-soft); }
.gold { fill: var(--gold); }
.main-stroke { stroke: var(--tone); }
.gold-stroke { stroke: var(--gold); }
.wheel { fill: #fff7e2; stroke: var(--tone); stroke-width: 4; }
.tag { fill: var(--tone); stroke: var(--gold); stroke-width: 1.3; }
.label {
  fill: #fffaf0;
  font: 800 11.8px/1 var(--body);
  text-anchor: middle;
  letter-spacing: -0.02em;
}
.label.long { font-size: 10.6px; }
</style>
