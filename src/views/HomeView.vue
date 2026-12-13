<!-- 자리만 잡아 둔 화면. 메인 홈은 별도 이슈에서 Figma 'v2 · home / 메인 홈' 기준으로 구현 -->
<script setup>
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
</script>

<template>
  <main class="placeholder">
    <h1>홈</h1>
    <!-- 임시: 로그인 상태 확인용. GNB(상단 메뉴)가 생기면 지운다. 로그아웃은 프로필 화면으로 옮김 -->
    <div class="session">
      <template v-if="auth.isLoggedIn">
        <p>{{ auth.user?.nickname }}님으로 로그인되어 있어요.</p>
        <RouterLink :to="{ name: 'lab' }">나의 연구실로 가기</RouterLink>
        <RouterLink :to="{ name: 'profile' }">내 베이킹 프로필로 가기</RouterLink>
      </template>
      <RouterLink v-else :to="{ name: 'login' }">로그인하러 가기</RouterLink>
    </div>
  </main>
</template>

<style scoped>
.placeholder {
  max-width: var(--content-max);
  margin: 0 auto;
  padding: 32px var(--gutter);
}

h1 {
  font-family: var(--font-display);
  font-size: 44px;
  line-height: 1.25;
  margin: 0;
}

.session {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-16);
  margin-top: var(--space-24);
}

.session p {
  margin: 0;
}
</style>
