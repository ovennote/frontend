<!-- 목표 달성도 그래프: 버전마다 남긴 별점(1~5) 막대. 대시보드에 있던 것을 노트 상세로 옮김 (OVENOTE-169)
     Figma: v2 · dashboard '목표 달성도' (막대 최대 108, 별 5개는 버터색) -->
<script setup>
import { computed } from 'vue'

import { ratingBars } from '@/utils/dashboard'

const props = defineProps({
  ratings: { type: Array, default: () => [] },
})

const bars = computed(() => ratingBars(props.ratings))
</script>

<template>
  <div class="rating-graph">
    <ol class="graph">
      <li v-for="(bar, i) in bars" :key="bar.versionId" class="graph__item" :style="{ '--i': i }">
        <RouterLink
          class="graph__link"
          :to="{ name: 'version-detail', params: { versionId: bar.versionId } }"
          :aria-label="bar.ariaLabel"
          :title="bar.ariaLabel"
        >
          <span class="graph__score" aria-hidden="true">{{ bar.label }}</span>
          <span
            class="graph__bar"
            :class="{ 'graph__bar--empty': bar.rating === null, 'graph__bar--overcome': bar.overcome }"
            :style="{ height: `${bar.height}px` }"
            aria-hidden="true"
          />
          <span class="graph__ver" aria-hidden="true">ver.{{ bar.versionNo }}</span>
        </RouterLink>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.rating-graph {
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
  min-width: 0;
}

.graph {
  display: flex;
  align-items: flex-end;
  gap: 28px;
  min-height: 166px;
  margin: 0;
  padding: 0 0 4px;
  overflow-x: auto;
  list-style: none;
}

.graph__item {
  flex: 1 1 0;
  min-width: 56px;
  max-width: 160px;
}

.graph__link {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  color: inherit;
  text-align: center;
  text-decoration: none;
  border-radius: var(--radius-12);
}

.graph__link:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.graph__score {
  font-weight: 700;
  font-size: 16px;
  line-height: 22px;
}

.graph__bar {
  display: block;
  border-radius: var(--radius-12) var(--radius-12) 4px 4px;
  background: var(--color-peach);
  transform-origin: center bottom;
  transition: background 0.15s;
  /* 버전 순서대로 막대가 아래에서 차례로 올라온다 (OVENOTE-181) */
  animation: graph-grow 700ms var(--ease-out) both;
  animation-delay: calc(var(--i, 0) * 80ms);
}

@keyframes graph-grow {
  from {
    transform: scaleY(0);
  }
}

.graph__link:hover .graph__bar {
  background: var(--color-butter);
}

.graph__bar--overcome {
  background: var(--color-butter);
}

.graph__bar--empty {
  border: 1px dashed var(--color-line);
  background: transparent;
}

.graph__ver {
  font-size: var(--text-label);
  line-height: 20px;
  color: var(--color-muted);
}

@media (max-width: 767px) {
  .graph {
    gap: 12px;
  }

  .graph__item {
    min-width: 40px;
  }
}
</style>
