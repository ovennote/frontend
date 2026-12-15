<!-- 내 레시피로 가져오기 (레시피 포크, OVENOTE-127).
     Figma: v2 · recipe 'Action / 내 레시피로 가져오기'(페이지 상세, inline) ·
     v2 · publiccookie '이 작은 시도에서 시작해볼까요?'(버전 상세, card)
     가져오면 내 새 페이지가 생기고 ver.1 작성 화면으로 간다. 재료·과정·굽기는 작성 화면이 원본에서 채운다 -->
<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import PillButton from '@/components/common/PillButton.vue'
import { versionsApi } from '@/api/versions'
import { useAuthStore } from '@/stores/auth'
import { parseApiError } from '@/utils/apiErrors'
import { forkNote } from '@/utils/fork'

const props = defineProps({
  versionId: { type: Number, required: true },
  authorNickname: { type: String, required: true },
  layout: { type: String, default: 'inline', validator: (v) => ['inline', 'card'].includes(v) },
})

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const forking = ref(false)
const error = ref('')
const note = computed(() => forkNote(props.authorNickname))

async function onFork() {
  if (!auth.isLoggedIn) {
    router.push({ name: 'login', query: { redirect: route.fullPath } })
    return
  }
  forking.value = true
  error.value = ''
  try {
    const page = await versionsApi.fork(props.versionId)
    router.push({ name: 'version-create', params: { pageId: page.pageId } })
  } catch (err) {
    error.value = parseApiError(err).message || '레시피를 가져오지 못했어요. 잠시 후 다시 시도해 주세요.'
    forking.value = false
  }
}
</script>

<template>
  <section v-if="layout === 'card'" class="fork fork--card" aria-labelledby="fork-title">
    <h2 id="fork-title" class="fork__headline">이 작은 시도에서 시작해볼까요?</h2>
    <p class="fork__note">{{ note }}</p>
    <PillButton :loading="forking" @click="onFork">내 레시피로 가져오기</PillButton>
    <p v-if="error" class="fork__error" role="alert">{{ error }}</p>
  </section>

  <div v-else class="fork">
    <PillButton :loading="forking" @click="onFork">내 레시피로 가져오기</PillButton>
    <p class="fork__note">{{ note }}</p>
    <p v-if="error" class="fork__error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.fork {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-12);
}

/* Figma: v2 · publiccookie 1200×190 카드 */
.fork--card {
  padding: 25px 29px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.fork__headline {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 30px;
  line-height: 1.3;
}

.fork__note,
.fork__error {
  margin: 0;
  font-size: var(--text-label);
  line-height: var(--leading-body);
}

.fork__note {
  color: var(--color-muted);
}

.fork__error {
  color: var(--color-red);
}

@media (max-width: 767px) {
  /* 페이지 상세에서는 아래 북마크·팔로우 버튼처럼 폭을 다 쓴다 */
  .fork:not(.fork--card) {
    align-items: stretch;
  }

  .fork--card {
    padding: var(--space-24);
  }

  .fork__headline {
    font-size: 24px;
  }
}
</style>
