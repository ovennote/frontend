<!-- 회원가입 화면. Figma: v2 · signup / 나만의 베이킹 노트를 시작해요 (1440 · 390) -->
<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'

import { accountsApi } from '@/api/accounts'
import AuthWelcome from '@/components/auth/AuthWelcome.vue'
import BaseField from '@/components/common/BaseField.vue'
import PillButton from '@/components/common/PillButton.vue'
import { useAuthStore } from '@/stores/auth'
import { parseApiError } from '@/utils/apiErrors'
import {
  hasErrors,
  validateEmail,
  validateNickname,
  validatePassword,
  validatePasswordConfirm,
  validateSignup,
} from '@/utils/validators'

const router = useRouter()
const auth = useAuthStore()

const form = reactive({
  nickname: '',
  email: '',
  password: '',
  passwordConfirm: '',
  agreeTerms: false,
  agreePrivacy: false,
})
const errors = reactive({
  nickname: '',
  email: '',
  password: '',
  passwordConfirm: '',
  agreements: '',
})
const formMessage = ref('')
const submitting = ref(false)

// 중복 확인: 형식이 맞을 때만 서버에 묻는다. 응답이 늦게 와서 그 사이 값이 바뀌었으면 결과를 버린다.
// 확인 API가 실패해도 가입을 막지 않는다 (가입 요청에서 서버가 다시 검사함).
async function checkDuplicate(field, check, takenMessage) {
  const value = form[field].trim()
  try {
    const available = await check(value)
    if (form[field].trim() === value && !available) errors[field] = takenMessage
  } catch {
    /* 무시: 제출 시 서버 검증으로 대신 */
  }
}

function onNicknameBlur() {
  errors.nickname = validateNickname(form.nickname)
  if (!errors.nickname) checkDuplicate('nickname', accountsApi.checkNickname, '이미 사용 중인 닉네임이에요.')
}

function onEmailBlur() {
  errors.email = validateEmail(form.email)
  if (!errors.email) checkDuplicate('email', accountsApi.checkEmail, '이미 가입된 이메일이에요.')
}

function onPasswordBlur() {
  errors.password = validatePassword(form.password)
  if (form.passwordConfirm) errors.passwordConfirm = validatePasswordConfirm(form.password, form.passwordConfirm)
}

function onPasswordConfirmBlur() {
  errors.passwordConfirm = validatePasswordConfirm(form.password, form.passwordConfirm)
}

async function onSubmit() {
  formMessage.value = ''
  const next = validateSignup(form)
  // 중복 확인에서 받은 오류는 형식 검증이 통과해도 유지
  for (const key of Object.keys(next)) {
    errors[key] = next[key] || (key === 'nickname' || key === 'email' ? errors[key] : '')
  }
  if (hasErrors(errors)) return

  submitting.value = true
  const credentials = { email: form.email.trim(), password: form.password }
  try {
    await accountsApi.signup({ ...credentials, nickname: form.nickname.trim() })
  } catch (error) {
    const { fieldErrors, message } = parseApiError(error, ['nickname', 'email', 'password'])
    Object.assign(errors, fieldErrors)
    formMessage.value = message
    submitting.value = false
    return
  }

  // 가입 API는 토큰을 주지 않으므로 바로 로그인해 온보딩(오븐 정보 입력)으로 이어간다
  try {
    await auth.login(credentials)
    router.push({ name: 'onboarding' })
  } catch {
    router.push({ name: 'login', query: { email: credentials.email } })
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <main class="page">
    <header class="heading">
      <p class="heading__eyebrow">OVENOTE · 나만의 베이킹 노트</p>
      <h1 class="heading__title">나만의 베이킹 노트를 시작해요</h1>
      <p class="heading__lead">실패도 성공도, 다음 베이킹의 좋은 힌트가 돼요.</p>
    </header>

    <div class="auth">
      <AuthWelcome class="auth__welcome" character="mongsil-first" />

      <form class="card" novalidate @submit.prevent="onSubmit">
        <h2 class="card__title">회원가입</h2>

        <BaseField
          v-model="form.nickname"
          label="닉네임"
          required
          :error="errors.nickname"
          placeholder="도연의 오븐"
          autocomplete="nickname"
          :maxlength="20"
          @input="errors.nickname = ''"
          @blur="onNicknameBlur"
        />
        <BaseField
          v-model="form.email"
          label="이메일"
          required
          :error="errors.email"
          type="email"
          placeholder="you@example.com"
          autocomplete="email"
          @input="errors.email = ''"
          @blur="onEmailBlur"
        />
        <BaseField
          v-model="form.password"
          label="비밀번호"
          required
          :error="errors.password"
          type="password"
          placeholder="비밀번호를 입력하세요"
          autocomplete="new-password"
          hint="8자 이상, 숫자로만 이루어지지 않게"
          @input="errors.password = ''"
          @blur="onPasswordBlur"
        />
        <BaseField
          v-model="form.passwordConfirm"
          label="비밀번호 확인"
          required
          :error="errors.passwordConfirm"
          type="password"
          placeholder="비밀번호를 한 번 더 입력하세요"
          autocomplete="new-password"
          @input="errors.passwordConfirm = ''"
          @blur="onPasswordConfirmBlur"
        />

        <fieldset class="agreements" :aria-invalid="Boolean(errors.agreements)">
          <legend class="visually-hidden">약관 동의</legend>
          <label class="check">
            <input v-model="form.agreeTerms" type="checkbox" @change="errors.agreements = ''" />
            <span>이용약관 동의 (필수)</span>
          </label>
          <label class="check">
            <input v-model="form.agreePrivacy" type="checkbox" @change="errors.agreements = ''" />
            <span>개인정보 처리방침 동의 (필수)</span>
          </label>
          <p v-if="errors.agreements" class="error" role="alert">{{ errors.agreements }}</p>
        </fieldset>

        <PillButton type="submit" :loading="submitting">가입하고 프로필 설정</PillButton>

        <p v-if="formMessage" class="error" role="alert">{{ formMessage }}</p>

        <RouterLink class="card__switch" :to="{ name: 'login' }">이미 계정이 있나요? 로그인</RouterLink>
        <p class="card__note">입력 오류는 해당 항목 아래에 표시됩니다.</p>
      </form>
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

.card {
  flex: 582 1 0;
  min-width: 0;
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

.agreements {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
  margin: 0;
  padding: 0;
  border: 0;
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
  accent-color: var(--color-primary);
}

.error {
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

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

/* Tablet 768–1199: 폼과 상세 정보는 1열 전환 (디자인 가이드) */
@media (max-width: 1199px) {
  .auth {
    flex-direction: column;
    align-items: stretch;
  }

  .auth__welcome,
  .card {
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
