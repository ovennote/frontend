// AI 비교 분석 화면 도우미 (OVENOTE-159, API 명세 8-2)
import { parseApiError } from './apiErrors'
import { formatDate } from './bakingPage'

// 결과 세 목록. 비어 있는 목록도 제목은 두고 빈 문구를 보여 준다(무엇이 없었는지도 정보라서)
const SECTIONS = [
  { key: 'effectiveChanges', title: '효과 있던 변화', icon: 'check-circle', empty: '뚜렷하게 좋아진 변화는 아직 없어요.' },
  { key: 'ineffectiveChanges', title: '효과 없던 변화', icon: 'close', empty: '효과 없던 변화는 없었어요.' },
  { key: 'nextSuggestion', title: '다음에 해 볼 것', icon: 'lightbulb', empty: '다음 제안이 없어요.' },
]

export function comparisonSections(comparison) {
  return SECTIONS.map((section) => ({ ...section, items: comparison?.[section.key] ?? [] }))
}

// '버전 3개 비교 · 2026.12.20'
export function comparisonMeta(comparison) {
  if (!comparison) return ''
  const date = formatDate(comparison.createdAt)
  return [`버전 ${comparison.coveredVersionCount}개 비교`, date].filter(Boolean).join(' · ')
}

// 비공개 버전이 하나라도 있으면 요청 전에 '결과 공개 여부'를 고르게 한다 (서버도 400 VISIBILITY_REQUIRED)
export function hasPrivateVersion(versions) {
  return (versions ?? []).some((v) => v.isPublic === false)
}

// 요청 실패를 화면 상태로. 409 최신 상태는 오류가 아니라 기존 결과를 보여 준다
export function comparisonFailure(error) {
  const data = error?.response?.data
  const code = data?.code
  if (code === 'COMPARISON_UP_TO_DATE' && data.comparison) {
    return { comparison: data.comparison, notice: '새 버전이 없어서 지난 비교 결과를 보여 드려요.' }
  }
  if (code === 'VISIBILITY_REQUIRED') {
    return { needsVisibility: true, message: '비공개 버전이 섞여 있어요. 결과를 공개할지 골라 주세요.' }
  }
  if (error?.response?.status === 429) {
    return { message: 'AI 요청이 너무 잦아요. 1분 뒤 다시 시도해 주세요.' }
  }
  return { message: parseApiError(error).message }
}
