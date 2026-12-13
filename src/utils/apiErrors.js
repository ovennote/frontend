// 서버 오류 응답을 화면용으로 바꾼다.
// - DRF 필드 검증 오류: { email: ['...'], password: ['...'] } → 해당 항목 아래에 표시
// - 공통 형식(API 명세 0장): { code, message } → 폼 전체 메시지
// - 네트워크 오류 등 응답 없음 → 기본 메시지
const DEFAULT_MESSAGE = '잠시 후 다시 시도해 주세요.'

export function parseApiError(error, fields = []) {
  const data = error?.response?.data
  const fieldErrors = {}

  if (data && typeof data === 'object') {
    for (const field of fields) {
      const value = data[field]
      if (value) fieldErrors[field] = Array.isArray(value) ? value.join(' ') : String(value)
    }
    if (Object.keys(fieldErrors).length) return { fieldErrors, message: '' }
    if (data.message) return { fieldErrors, message: data.message }
    if (Array.isArray(data.non_field_errors)) return { fieldErrors, message: data.non_field_errors.join(' ') }
    if (data.detail) return { fieldErrors, message: String(data.detail) }
  }
  return { fieldErrors, message: DEFAULT_MESSAGE }
}
