<!-- 메인 홈 자리. 실제 홈은 Figma 'v2 · home / 메인 홈' 기준으로 별도 작업에서 구현한다.
     메뉴 이동은 상단 메뉴·하단 탭바(OVENOTE-151)로 하므로 여기엔 시작하기 안내만 둔다.
     로그인하면 맞춤 레시피 추천(OVENOTE-111)을 보여 준다 -->
<script setup>
import { useRouter } from 'vue-router'

import cookieWelcome from '@/assets/images/characters/cookie/welcome.png'
import PageHeading from '@/components/common/PageHeading.vue'
import PillButton from '@/components/common/PillButton.vue'
import RecommendedRecipes from '@/components/recipe/RecommendedRecipes.vue'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
</script>

<template>
  <main class="home">
    <PageHeading
      title="작은 실패가, 나만의 레시피가 되는 곳"
      :lead="auth.isLoggedIn ? `${auth.user?.nickname ?? ''}님, 오늘은 무엇을 구워 볼까요?` : '구울 때마다 조금 더 나답게.'"
    />
    <section class="start">
      <img class="start__character" :src="cookieWelcome" alt="" />
      <template v-if="auth.isLoggedIn">
        <PillButton @click="router.push({ name: 'lab' })">나의 연구실로 가기</PillButton>
      </template>
      <template v-else>
        <PillButton @click="router.push({ name: 'login' })">로그인</PillButton>
        <PillButton variant="surface" :arrow="false" @click="router.push({ name: 'signup' })">회원가입</PillButton>
      </template>
    </section>
    <RecommendedRecipes v-if="auth.isLoggedIn" />
  </main>
</template>

<style scoped>
.home {
  display: flex;
  flex-direction: column;
  gap: 28px;
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 32px var(--gutter) 48px;
}

.start {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-16);
}

.start__character {
  width: 96px;
  height: auto;
}
</style>
