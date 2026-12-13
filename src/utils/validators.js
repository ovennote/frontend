// 회원가입 입력 검증. 서버(Django) 규칙과 맞춘다:
// - nickname: max_length=20 (ERD), email: EmailField
// - password: Django 기본 검증기 중 클라이언트에서 확인 가능한 것(8자 이상, 숫자만 X)
//   흔한 비밀번호·이메일과 유사 여부는 서버가 판단하고, 그 오류는 서버 응답으로 표시한다.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const NICKNAME_MAX = 20
export const PASSWORD_MIN = 8

export function validateNickname(value) {
  const v = value.trim()
  if (!v) return '닉네임을 입력해 주세요.'
  if (v.length > NICKNAME_MAX) return `닉네임은 ${NICKNAME_MAX}자 이하로 입력해 주세요.`
  return ''
}

export function validateEmail(value) {
  const v = value.trim()
  if (!v) return '이메일을 입력해 주세요.'
  if (!EMAIL_RE.test(v)) return '이메일 형식을 확인해 주세요.'
  return ''
}

export function validatePassword(value) {
  if (!value) return '비밀번호를 입력해 주세요.'
  if (value.length < PASSWORD_MIN) return `비밀번호는 ${PASSWORD_MIN}자 이상이어야 해요.`
  if (/^\d+$/.test(value)) return '비밀번호를 숫자로만 만들 수는 없어요.'
  return ''
}

export function validatePasswordConfirm(password, confirm) {
  if (!confirm) return '비밀번호를 한 번 더 입력해 주세요.'
  if (password !== confirm) return '비밀번호가 서로 달라요.'
  return ''
}

export function validateSignup(form) {
  return {
    nickname: validateNickname(form.nickname),
    email: validateEmail(form.email),
    password: validatePassword(form.password),
    passwordConfirm: validatePasswordConfirm(form.password, form.passwordConfirm),
    agreements: form.agreeTerms && form.agreePrivacy ? '' : '필수 약관에 모두 동의해 주세요.',
  }
}

export const hasErrors = (errors) => Object.values(errors).some(Boolean)
