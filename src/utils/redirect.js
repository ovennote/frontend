// 로그인 후 돌아갈 경로(?redirect=)를 검사한다.
// 주소창에서 마음대로 바꿀 수 있는 값이라, 앱 안의 경로('/'로 시작)만 허용하고
// 외부 사이트로 보내는 값('//evil.com', 'https://…', '/\\evil.com')은 기본 경로로 바꾼다 (open redirect 방지).
export function safeRedirect(value, fallback = '/') {
  if (typeof value !== 'string' || !value.startsWith('/')) return fallback
  if (value.startsWith('//') || value.startsWith('/\\')) return fallback
  // 로그인·회원가입으로 다시 돌아가면 guestOnly 가드에 걸려 홈으로 튕기므로 의미가 없다
  if (/^\/(login|signup)(?:[/?#]|$)/.test(value)) return fallback
  return value
}
