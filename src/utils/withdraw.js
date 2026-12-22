// 회원 탈퇴 (OVENOTE-176, API 명세 1장 DELETE /users/me/)
import { parseApiError } from './apiErrors'

// 탈퇴하면 지워지는 것 (백엔드 OVENOTE-175와 같은 기준)
export const WITHDRAW_NOTICE =
  '탈퇴하면 베이킹 기록과 사진, 좋아요·저장·팔로우, AI 대화, 오븐 메모가 모두 지워지고 되돌릴 수 없어요. ' +
  "다른 베이커 글에 남긴 댓글은 '탈퇴한 회원'으로 남아요."

// 보내기 전 검사. 오류가 없으면 모든 값이 ''
export function validateWithdraw({ password, confirmed }) {
  return {
    password: password ? '' : '비밀번호를 입력해 주세요.',
    confirmed: confirmed ? '' : '안내를 확인했다고 체크해 주세요.',
  }
}

// 서버 오류 → { password, message } (비밀번호 틀림은 비밀번호 칸 아래, 나머지는 카드 아래)
export function withdrawError(error) {
  const status = error?.response?.status
  const data = error?.response?.data
  if (status === 429) return { password: '', message: '시도가 너무 잦아요. 1분 뒤에 다시 시도해 주세요.' }
  if (data?.code === 'WRONG_PASSWORD') return { password: data.message || '비밀번호가 맞지 않아요.', message: '' }
  const { fieldErrors, message } = parseApiError(error, ['password'])
  return { password: fieldErrors.password ?? '', message }
}
