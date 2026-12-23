// 성공 배지·결과 표시 (OVENOTE-180, API 명세 5장)
// 서버: overcomeBadge = 성공한 기록(결과 '만족' 또는 별 5개)이 있음, firstTryBadge = 첫 기록부터 성공
import { OUTCOMES } from './version'

export const FIRST_TRY_LABEL = '한 번에 성공'
export const OVERCOME_LABEL = '극복 완료'

// 노트 카드 배지. 성공한 기록이 없으면 null
export function successBadge(item) {
  if (!item?.overcomeBadge) return null
  return item.firstTryBadge
    ? { label: FIRST_TRY_LABEL, tone: 'sage' }
    : { label: OVERCOME_LABEL, tone: 'butter' }
}

// 기록 한 개의 결과 태그. 예전 기록처럼 결과가 없으면 null
const OUTCOME_TONES = { fail: 'peach', partial: 'butter', success: 'sage' }

export function outcomeTag(outcome, { short = false } = {}) {
  const found = OUTCOMES.find((o) => o.value === outcome)
  return found ? { label: short ? found.short : found.label, tone: OUTCOME_TONES[found.value] } : null
}

// 노트 상세의 버전 목록 태그. 실패는 따로 표시하지 않는다(대부분이 실패 기록이라)
// 별 5개는 결과를 고르기 전부터 쓰던 '극복' 표시라 그대로 둔다
export function versionTag(v) {
  if (v?.outcome === 'success') return outcomeTag('success', { short: true })
  if (v?.rating === 5) return { label: '극복', tone: 'butter' }
  if (v?.outcome === 'partial') return outcomeTag('partial', { short: true })
  return null
}
