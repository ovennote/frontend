<!-- 모바일 하단 탭바. Figma: OVENOTE / Tab bar / Mobile (390×76). 767px 이하에서만 보인다 -->
<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import LineIcon from '@/components/common/LineIcon.vue'
import { TAB_ITEMS, activeNavKey } from '@/utils/nav'

const route = useRoute()
const active = computed(() => activeNavKey(route))
</script>

<template>
  <nav class="tabbar" aria-label="하단 메뉴">
    <RouterLink
      v-for="item in TAB_ITEMS"
      :key="item.key"
      class="tabbar__item"
      :class="{ 'tabbar__item--active': active === item.key, 'tabbar__item--write': item.key === 'write' }"
      :to="item.to"
      :aria-current="active === item.key ? 'page' : undefined"
    >
      <span class="tabbar__icon"><LineIcon :name="item.icon" /></span>
      <span class="tabbar__label">{{ item.label }}</span>
    </RouterLink>
  </nav>
</template>

<style scoped>
.tabbar {
  display: none;
}

@media (max-width: 767px) {
  .tabbar {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 20;
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    height: calc(var(--tabbar-height) + env(safe-area-inset-bottom));
    padding-bottom: env(safe-area-inset-bottom);
    border-top: 1px solid var(--color-line);
    background: var(--color-surface);
  }

  .tabbar__item {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    color: var(--color-muted);
    text-decoration: none;
  }

  .tabbar__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 32px;
    border-radius: var(--radius-pill);
  }

  .tabbar__label {
    font-size: 12px;
    font-weight: 500;
    line-height: 1.2;
  }

  .tabbar__item--active {
    color: var(--color-ink);
  }

  .tabbar__item--active .tabbar__label {
    font-weight: 700;
  }

  /* 현재 탭은 peach, '기록'은 주요 동작이라 GNB 기록하기 버튼처럼 늘 butter */
  .tabbar__item--active .tabbar__icon {
    background: var(--color-peach);
  }

  .tabbar__item--write .tabbar__icon {
    background: var(--color-butter);
  }

  .tabbar__item:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: -4px;
    border-radius: 12px;
  }
}
</style>
