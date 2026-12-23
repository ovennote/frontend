<!-- 공통 레이아웃: 상단 메뉴 · 화면 · 푸터 · (모바일) 하단 탭바 (OVENOTE-151)
     meta.focus 화면(글쓰기 단계)은 푸터·탭바 없이 보여 준다 -->
<script setup>
import { computed } from 'vue'
import { RouterView, useRoute } from 'vue-router'

import AppFooter from '@/components/layout/AppFooter.vue'
import AppHeader from '@/components/layout/AppHeader.vue'
import MobileTabBar from '@/components/layout/MobileTabBar.vue'

const route = useRoute()
const focus = computed(() => Boolean(route.meta.focus))
</script>

<template>
  <div class="app" :class="{ 'app--with-tabbar': !focus }">
    <a class="skip-link" href="#main">본문으로 건너뛰기</a>
    <AppHeader />
    <div id="main" class="app__main" tabindex="-1">
      <!-- 화면 전환 (OVENOTE-181): 주소(경로)가 바뀔 때만 새 화면이 살짝 떠오른다. 필터처럼 query만 바뀌면 그대로 -->
      <RouterView v-slot="{ Component, route: viewRoute }">
        <Transition name="page">
          <component :is="Component" :key="viewRoute.path" />
        </Transition>
      </RouterView>
    </div>
    <AppFooter v-if="!focus" />
    <MobileTabBar v-if="!focus" />
  </div>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  min-height: 100dvh;
}

.app__main {
  flex: 1 0 auto;
  outline: none;
}

/* 키보드 사용자를 위한 건너뛰기 링크: 포커스될 때만 보인다 */
.skip-link {
  position: absolute;
  top: -100px;
  left: 16px;
  z-index: 30;
  padding: 8px 16px;
  border-radius: var(--radius-pill);
  background: var(--color-butter);
  font-weight: 700;
  text-decoration: none;
}

.skip-link:focus {
  top: 8px;
}

/* 모바일: 고정 탭바에 마지막 내용이 가리지 않게 */
@media (max-width: 767px) {
  .app--with-tabbar {
    padding-bottom: calc(var(--tabbar-height) + env(safe-area-inset-bottom));
  }
}
</style>
