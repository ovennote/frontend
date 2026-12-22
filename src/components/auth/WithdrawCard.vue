<!-- 회원 탈퇴 카드 (OVENOTE-176). 프로필 화면 설정 카드 아래.
     처음엔 안내와 버튼만, 누르면 비밀번호·확인 체크를 받는다. 성공하면 세션을 지우고 홈으로. -->
<script setup>
import { nextTick, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'

import BaseField from '@/components/common/BaseField.vue'
import NoteCard from '@/components/common/NoteCard.vue'
import PillButton from '@/components/common/PillButton.vue'
import { usersApi } from '@/api/users'
import { useAuthStore } from '@/stores/auth'
import { WITHDRAW_NOTICE, validateWithdraw, withdrawError } from '@/utils/withdraw'

const auth = useAuthStore()
const router = useRouter()

const open = ref(false)
const form = reactive({ password: '', confirmed: false })
const errors = reactive({ password: '', confirmed: '' })
const message = ref('')
const pending = ref(false)
const formRef = ref(null)

async function start() {
  open.value = true
  await nextTick()
  formRef.value?.querySelector('input[type="password"]')?.focus()
}

function cancel() {
  open.value = false
  Object.assign(form, { password: '', confirmed: false })
  Object.assign(errors, { password: '', confirmed: '' })
  message.value = ''
}

async function onSubmit() {
  if (pending.value) return
  message.value = ''
  Object.assign(errors, validateWithdraw(form))
  if (errors.password || errors.confirmed) return

  pending.value = true
  try {
    await usersApi.withdraw(form.password)
    // 서버가 refresh 토큰까지 폐기했으므로 로그아웃 API는 부르지 않고 이 브라우저의 세션만 지운다
    auth.clearSession()
    await router.replace({ name: 'home' })
  } catch (error) {
    const result = withdrawError(error)
    errors.password = result.password
    message.value = result.message
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <NoteCard title="회원 탈퇴">
    <p class="notice">{{ WITHDRAW_NOTICE }}</p>

    <PillButton v-if="!open" variant="surface" :arrow="false" @click="start">회원 탈퇴</PillButton>

    <form v-else ref="formRef" class="withdraw" novalidate @submit.prevent="onSubmit">
      <BaseField
        v-model="form.password"
        label="비밀번호 확인"
        type="password"
        autocomplete="current-password"
        required
        :error="errors.password"
        @input="errors.password = ''"
      />
      <label class="check">
        <input v-model="form.confirmed" type="checkbox" @change="errors.confirmed = ''" />
        <span>모든 기록이 지워지는 것을 확인했어요</span>
      </label>
      <p v-if="errors.confirmed" class="error" role="alert">{{ errors.confirmed }}</p>
      <p v-if="message" class="error" role="alert">{{ message }}</p>

      <div class="actions">
        <PillButton variant="surface" :arrow="false" :disabled="pending" @click="cancel">취소</PillButton>
        <button class="danger" type="submit" :disabled="pending" :aria-busy="pending">탈퇴하기</button>
      </div>
    </form>
  </NoteCard>
</template>

<style scoped>
.notice {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.withdraw {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
  width: 100%;
}

.check {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 24px;
  font-size: var(--text-body);
  line-height: var(--leading-body);
  cursor: pointer;
}

.check input {
  width: 16px;
  height: 16px;
  margin: 0;
  accent-color: var(--color-red);
}

.error {
  margin: 0;
  font-size: var(--text-small);
  line-height: var(--leading-body);
  color: var(--color-red);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

/* 되돌릴 수 없는 동작이라 기본 버튼(버터)과 다른 색으로 */
.danger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 52px;
  padding: 0 28px;
  border: 1px solid var(--color-red);
  border-radius: var(--radius-pill);
  background: var(--color-red);
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
}

.danger:hover:not(:disabled) {
  filter: brightness(0.95);
}

.danger:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.danger:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}
</style>
