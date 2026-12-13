<!-- 상단 메뉴(GNB). Figma: OVENOTE / GNB / Desktop(76px) · Tablet(64px) · Mobile(60px)
     Desktop: 로고 · 메뉴 5개 · 검색 | 기록하기 | 내 정보
     Tablet·Mobile: 메뉴를 접어 '메뉴' 버튼으로 펼친다 (Figma 가이드: 태블릿은 메뉴 축약) -->
<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import LineIcon from '@/components/common/LineIcon.vue'
import OvenoteLogo from '@/components/common/OvenoteLogo.vue'
import { useAuthStore } from '@/stores/auth'
import { NAV_ITEMS, WRITE_ITEM, activeNavKey } from '@/utils/nav'

const route = useRoute()
const auth = useAuthStore()

const active = computed(() => activeNavKey(route))
const accountLink = computed(() =>
  auth.isLoggedIn
    ? { to: { name: 'profile' }, label: '내 베이킹 프로필' }
    : { to: { name: 'login', query: { redirect: route.fullPath } }, label: '로그인' },
)

const menuOpen = ref(false)
watch(() => route.fullPath, () => (menuOpen.value = false))

function onKeydown(event) {
  if (event.key === 'Escape') menuOpen.value = false
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <header class="gnb">
    <div class="gnb__inner">
      <RouterLink class="gnb__logo" :to="{ name: 'home' }" aria-label="OVENOTE 홈">
        <OvenoteLogo class="gnb__mark" />
        <span class="gnb__brand" aria-hidden="true">OVENOTE</span>
      </RouterLink>

      <nav class="gnb__nav" aria-label="주요 메뉴">
        <RouterLink
          v-for="item in NAV_ITEMS"
          :key="item.key"
          class="gnb__nav-item"
          :class="{ 'gnb__nav-item--active': active === item.key }"
          :to="item.to"
          :aria-current="active === item.key ? 'page' : undefined"
        >
          {{ item.label }}
        </RouterLink>
      </nav>

      <div class="gnb__actions">
        <RouterLink class="gnb__icon" :to="{ name: 'explore' }" aria-label="레시피 검색">
          <LineIcon name="search" />
        </RouterLink>
        <span class="gnb__divider gnb__desktop-only" aria-hidden="true" />
        <RouterLink class="gnb__write" :to="WRITE_ITEM.to">
          <LineIcon name="edit" :size="20" />
          {{ WRITE_ITEM.label }}
        </RouterLink>
        <span class="gnb__divider gnb__desktop-only" aria-hidden="true" />
        <RouterLink class="gnb__icon gnb__desktop-only" :to="accountLink.to" :aria-label="accountLink.label">
          <LineIcon name="user" :size="28" />
        </RouterLink>
        <button
          type="button"
          class="gnb__icon gnb__menu-button"
          :aria-expanded="menuOpen"
          aria-controls="gnb-menu"
          :aria-label="menuOpen ? '메뉴 닫기' : '메뉴 열기'"
          @click="menuOpen = !menuOpen"
        >
          <LineIcon :name="menuOpen ? 'close' : 'menu'" />
        </button>
      </div>
    </div>

    <!-- Tablet·Mobile 펼침 메뉴 -->
    <nav v-show="menuOpen" id="gnb-menu" class="gnb__panel" aria-label="전체 메뉴">
      <RouterLink
        v-for="item in NAV_ITEMS"
        :key="item.key"
        class="gnb__panel-item"
        :class="{ 'gnb__panel-item--active': active === item.key }"
        :to="item.to"
        :aria-current="active === item.key ? 'page' : undefined"
      >
        {{ item.label }}
      </RouterLink>
      <RouterLink class="gnb__panel-item" :to="accountLink.to">{{ accountLink.label }}</RouterLink>
    </nav>
  </header>
</template>

<style scoped>
.gnb {
  position: sticky;
  top: 0;
  z-index: 20;
  border-bottom: 1px solid var(--color-line);
  background: var(--color-cream);
}

.gnb__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-24);
  height: 76px;
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 0 var(--gutter);
}

.gnb__logo {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex: none;
  text-decoration: none;
}

.gnb__mark {
  width: 40px;
  height: 40px;
}

.gnb__brand {
  font-size: 24px;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: 0.96px;
}

/* Figma Nav: 간격 56, 16px Medium. 아래 막대로 현재 위치 표시 */
.gnb__nav {
  display: flex;
  align-items: center;
  gap: 56px;
}

.gnb__nav-item {
  position: relative;
  padding: 9px 0 6px;
  font-size: 16px;
  font-weight: 500;
  line-height: 1.4;
  text-decoration: none;
  white-space: nowrap;
}

.gnb__nav-item::after {
  content: '';
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 3px;
  border-radius: var(--radius-pill);
  background: transparent;
}

.gnb__nav-item--active {
  font-weight: 700;
}

.gnb__nav-item--active::after,
.gnb__nav-item:hover::after {
  background: var(--color-butter);
}

/* Figma Actions: 간격 18 */
.gnb__actions {
  display: flex;
  align-items: center;
  gap: 18px;
  flex: none;
}

.gnb__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--touch-min);
  min-height: var(--touch-min);
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-ink);
  cursor: pointer;
}

.gnb__divider {
  width: 1px;
  height: 20px;
  background: var(--color-line);
}

/* Figma Write button: butter pill, 좌 18 · 우 22 · 상하 10, 15px Medium */
.gnb__write {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 22px 10px 18px;
  border-radius: var(--radius-pill);
  background: var(--color-butter);
  font-size: 15px;
  font-weight: 500;
  line-height: 1.4;
  text-decoration: none;
  white-space: nowrap;
}

.gnb__write:hover {
  filter: brightness(0.97);
}

.gnb__menu-button {
  display: none;
}

.gnb__panel {
  display: none;
}

.gnb a:focus-visible,
.gnb button:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
  border-radius: 8px;
}

/* Tablet 768–1199: 64px, 메뉴는 펼침 버튼으로 */
@media (max-width: 1199px) {
  .gnb__inner {
    height: 64px;
  }

  .gnb__mark {
    width: 32px;
    height: 32px;
  }

  .gnb__brand {
    font-size: 20px;
    letter-spacing: 0.8px;
  }

  .gnb__nav,
  .gnb__desktop-only {
    display: none;
  }

  .gnb__actions {
    gap: 8px;
  }

  .gnb__menu-button {
    display: inline-flex;
  }

  .gnb__panel {
    position: absolute;
    top: 100%;
    right: 0;
    left: 0;
    display: flex;
    flex-direction: column;
    padding: 8px var(--gutter) 16px;
    border-bottom: 1px solid var(--color-line);
    background: var(--color-cream);
    box-shadow: 0 12px 24px rgb(66 41 25 / 8%);
  }

  .gnb__panel-item {
    display: flex;
    align-items: center;
    min-height: 48px;
    border-bottom: 1px solid var(--color-line);
    font-size: 16px;
    font-weight: 500;
    text-decoration: none;
  }

  .gnb__panel-item:last-child {
    border-bottom: 0;
  }

  .gnb__panel-item--active {
    font-weight: 700;
    color: var(--color-primary);
  }
}

/* Mobile 390: 60px, 좌 20 · 우 12, 로고 26 + 17px, 검색·메뉴 터치 44. 기록하기는 하단 탭바로 */
@media (max-width: 767px) {
  .gnb__inner {
    height: 60px;
    padding: 0 12px 0 20px;
  }

  .gnb__logo {
    gap: 7px;
  }

  .gnb__mark {
    width: 26px;
    height: 26px;
  }

  .gnb__brand {
    font-size: 17px;
    letter-spacing: 0.68px;
  }

  .gnb__actions {
    gap: 10px;
  }

  .gnb__write {
    display: none;
  }
}
</style>
