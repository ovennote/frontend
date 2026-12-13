<!-- 로그인·회원가입 공통 레이아웃. Figma: v2 · auth / signup 프레임의 Main content
     페이지 제목 + (왼쪽 환영 영역 · 오른쪽 폼 카드). 폼 카드는 기본 슬롯(AuthCard)으로 받는다. -->
<script setup>
import AuthWelcome from './AuthWelcome.vue'

defineProps({
  title: { type: String, required: true },
  // AuthWelcome 캐릭터 컷 (mongsil-first | cookie-welcome)
  character: { type: String, required: true },
})
</script>

<template>
  <main class="page">
    <header class="heading">
      <p class="heading__eyebrow">OVENOTE · 나만의 베이킹 노트</p>
      <h1 class="heading__title">{{ title }}</h1>
      <p class="heading__lead">실패도 성공도, 다음 베이킹의 좋은 힌트가 돼요.</p>
    </header>

    <div class="auth">
      <AuthWelcome class="auth__welcome" :character="character" />
      <div class="auth__form">
        <slot />
      </div>
    </div>
  </main>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 28px;
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 32px var(--gutter) 40px;
}

.heading {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.heading__eyebrow {
  margin: 0;
  font-size: var(--text-small);
  line-height: 1.45;
}

.heading__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 44px;
  line-height: 1.25;
}

.heading__lead {
  margin: 0;
  font-size: 16px;
  line-height: var(--leading-body);
}

/* Desktop: 환영 570 · 폼 582, 간격 48 */
.auth {
  display: flex;
  gap: var(--space-48);
  align-items: flex-start;
}

.auth__welcome {
  flex: 570 1 0;
  min-width: 0;
}

.auth__form {
  flex: 582 1 0;
  min-width: 0;
}

/* Tablet 768–1199: 폼과 상세 정보는 1열 전환 (디자인 가이드) */
@media (max-width: 1199px) {
  .auth {
    flex-direction: column;
    align-items: stretch;
  }

  .auth__welcome,
  .auth__form {
    flex: none;
  }
}

/* Mobile 390 */
@media (max-width: 767px) {
  .heading__title {
    font-size: 32px;
  }

  .heading__lead {
    font-size: 14px;
  }
}
</style>
