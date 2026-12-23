<!-- 축하 조각이 톡 터진다 (OVENOTE-181). 성공 기록을 저장했을 때 기록 상세에서 한 번.
     부모 요소(position: relative) 가운데에서 퍼지고, 끝나면 사라진다. '동작 줄이기'면 그리지 않는다 -->
<script setup>
import { onMounted, ref } from 'vue'

import { burstParticles, prefersReducedMotion } from '@/utils/motion'

const props = defineProps({
  count: { type: Number, default: 16 },
})

const particles = burstParticles(props.count, Date.now() % 1000)
const visible = ref(false)

onMounted(() => {
  if (prefersReducedMotion()) return
  visible.value = true
  setTimeout(() => {
    visible.value = false
  }, 1400)
})
</script>

<template>
  <span v-if="visible" class="burst" aria-hidden="true">
    <span
      v-for="p in particles"
      :key="p.key"
      class="burst__piece"
      :class="{ 'burst__piece--round': p.round }"
      :style="{
        '--dx': `${p.dx}px`,
        '--dy': `${p.dy}px`,
        '--rot': `${p.rotate}deg`,
        width: `${p.size}px`,
        height: `${p.size}px`,
        background: p.color,
      }"
    />
  </span>
</template>

<style scoped>
.burst {
  position: absolute;
  inset: 50% auto auto 50%;
  z-index: 3;
  width: 0;
  height: 0;
  pointer-events: none;
}

.burst__piece {
  position: absolute;
  top: 0;
  left: 0;
  border-radius: 2px;
  opacity: 0;
  animation: burst 1.1s var(--ease-out) forwards;
}

.burst__piece--round {
  border-radius: 50%;
}

@keyframes burst {
  0% {
    transform: translate(-50%, -50%) scale(0.4) rotate(0deg);
    opacity: 1;
  }

  70% {
    opacity: 1;
  }

  100% {
    transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy) + 24px)) scale(1) rotate(var(--rot));
    opacity: 0;
  }
}
</style>
