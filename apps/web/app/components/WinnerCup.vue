<template>
  <svg class="winner-cup" viewBox="0 0 32 32" role="img" aria-label="Về nhất">
    <path class="ear" d="M9 7H4.500c0 5 2 8 6 8.500M23 7h4.500c0 5-2 8-6 8.500" />
    <path class="body" d="M8 4h16v7c0 5-3 8.500-6.500 9.300V24h-3v-3.700C11 19.500 8 16 8 11Z" />
    <path class="shine" d="M11 6.500h2.500V11c0 2 .5 3.700 1.300 5C12.500 15 11 13 11 10.500Z" />
    <path class="foot" d="M10 24h12v4.500H10Z" />
  </svg>
</template>

<style scoped>
.winner-cup { display: block; overflow: visible; filter: drop-shadow(0 2px 2px rgb(10 8 40 / 45%)); }
path { stroke: var(--ink); stroke-width: 1.8; stroke-linejoin: round; paint-order: stroke; }
.ear { fill: none; stroke: var(--gold-deep); stroke-width: 2.6; stroke-linecap: round; }
.body { fill: var(--gold); }
.shine { fill: #fff3c4; stroke: none; }
.foot { fill: var(--red); }
</style>
