<!-- 로그인 화면. Figma: v2 · auth / 다시 만나서 반가워요 (1440 · 390) -->
<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import AuthCard from '@/components/auth/AuthCard.vue'
import AuthLayout from '@/components/auth/AuthLayout.vue'
import BaseField from '@/components/common/BaseField.vue'
import PillButton from '@/components/common/PillButton.vue'
import { useAuthStore } from '@/stores/auth'
import { parseApiError } from '@/utils/apiErrors'
import { safeRedirect } from '@/utils/redirect'
import { hasErrors, validateEmail } from '@/utils/validators'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

// 회원가입 직후 자동 로그인이 실패해 넘어온 경우 이메일을 채워 둔다 (SignupView)
const form = reactive({
  email: typeof route.query.email === 'string' ? route.query.email : '',
  password: '',
})
const errors = reactive({ email: '', password: '' })
const formMessage = ref('')
const submitting = ref(false)

// 로그인에서는 비밀번호 규칙(8자 이상 등)을 검사하지 않는다.
// 규칙이 바뀌기 전에 가입한 회원도 있을 수 있고, 맞는지는 서버만 판단할 수 있다.
function validate() {
  errors.email = validateEmail(form.email)
  errors.password = form.password ? '' : '비밀번호를 입력해 주세요.'
  return !hasErrors(errors)
}

async function onSubmit() {
  formMessage.value = ''
  if (!validate()) return

  submitting.value = true
  try {
    await auth.login({ email: form.email.trim(), password: form.password })
    // 로그인이 필요한 화면에서 넘어왔으면 그곳으로, 아니면 홈으로 (Figma: 로그인 → 홈)
    router.replace(safeRedirect(route.query.redirect))
  } catch (error) {
    // 401(이메일·비밀번호 불일치)은 { code, message }로 오고, 어느 쪽이 틀렸는지 알려주지 않으므로 폼 전체 메시지로 보여준다
    const { fieldErrors, message } = parseApiError(error, ['email', 'password'])
    Object.assign(errors, fieldErrors)
    formMessage.value = message
    form.password = ''
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AuthLayout title="다시 만나서 반가워요" character="cookie-welcome">
    <AuthCard
      title="로그인"
      :message="formMessage"
      :switch-to="{ name: 'signup' }"
      switch-text="처음 오셨나요? 회원가입"
      @submit="onSubmit"
    >
      <BaseField
        v-model="form.email"
        label="이메일"
        required
        :error="errors.email"
        type="email"
        placeholder="you@example.com"
        autocomplete="email"
        @input="errors.email = ''"
      />
      <BaseField
        v-model="form.password"
        label="비밀번호"
        required
        :error="errors.password"
        type="password"
        placeholder="비밀번호를 입력하세요"
        autocomplete="current-password"
        @input="errors.password = ''"
      />

      <template #actions>
        <PillButton type="submit" :loading="submitting">로그인</PillButton>
      </template>
    </AuthCard>
  </AuthLayout>
</template>
