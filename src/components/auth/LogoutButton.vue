<!-- 로그아웃 버튼. Figma: 프로필 / 프로필과 환경 설정 카드의 Action / 로그아웃
     프로필 화면(OVENOTE-14·57) 구현 시 그 카드 맨 아래에 놓는다. -->
<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'

import PillButton from '@/components/common/PillButton.vue'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()
const pending = ref(false)

async function onLogout() {
  if (pending.value) return
  pending.value = true
  try {
    await auth.logout()
    // 로그인이 필요한 화면(프로필 등)에 머물 수 없으므로 홈으로. 뒤로 가기로 돌아오지 않게 replace
    await router.replace({ name: 'home' })
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <PillButton variant="surface" :arrow="false" :loading="pending" @click="onLogout">로그아웃</PillButton>
</template>
