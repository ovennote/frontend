<!-- 로그인·회원가입 폼 카드. Figma: Authentication / 로그인 · 회원가입
     제목 → 입력 항목(기본 슬롯) → 제출 버튼(actions 슬롯) → 폼 전체 오류 → 화면 전환 링크 → 안내 문구 -->
<script setup>
defineProps({
  title: { type: String, required: true },
  // 특정 항목에 붙일 수 없는 오류(로그인 실패, 네트워크 오류 등)
  message: { type: String, default: '' },
  switchTo: { type: Object, required: true },
  switchText: { type: String, required: true },
})

defineEmits(['submit'])
</script>

<template>
  <form class="card" novalidate @submit.prevent="$emit('submit')">
    <h2 class="card__title">{{ title }}</h2>
    <slot />
    <slot name="actions" />
    <p v-if="message" class="card__error" role="alert">{{ message }}</p>
    <RouterLink class="card__switch" :to="switchTo">{{ switchText }}</RouterLink>
    <p class="card__note">입력 오류는 해당 항목 아래에 표시됩니다.</p>
  </form>
</template>

<style scoped>
.card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-16);
  padding: var(--space-24);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.card__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 26px;
  line-height: 1.25;
}

.card__error {
  margin: 0;
  font-size: var(--text-small);
  line-height: var(--leading-body);
  color: var(--color-red);
}

.card__switch {
  font-size: var(--text-label);
  font-weight: 500;
  line-height: var(--leading-body);
  text-decoration: none;
}

.card__switch:hover {
  text-decoration: underline;
}

.card__note {
  margin: 0;
  font-size: var(--text-small);
  line-height: var(--leading-body);
}
</style>
