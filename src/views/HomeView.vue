<!-- 자리만 잡아 둔 화면. 메인 홈은 별도 이슈에서 Figma 'v2 · home / 메인 홈' 기준으로 구현 -->
<script setup>
import LogoutButton from '@/components/auth/LogoutButton.vue'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
</script>

<template>
  <main class="placeholder">
    <h1>홈</h1>
    <!-- 임시: 로그인·로그아웃 흐름 확인용. 프로필 화면(OVENOTE-14·57)이 생기면 그쪽으로 옮기고 여기서는 지운다 -->
    <div class="session">
      <template v-if="auth.isLoggedIn">
        <p>{{ auth.user?.nickname }}님으로 로그인되어 있어요.</p>
        <LogoutButton />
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
