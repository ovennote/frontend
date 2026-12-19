// 메인 홈 화면 계산. Figma: v2 · home / 메인 홈 (Desktop 1440 · Mobile 390)
import { formatChange } from './recipeBook'

// '차곡차곡 쌓인 베이킹 이야기': 크게 1장 + 작게 2장
export const STORY_COUNT = 3

// '나의 베이킹 노트' 카드: 진행 중 페이지 수 · 누적 기록 수 (API 명세 15장)
export function noteCounts(dashboard) {
  const pages = dashboard?.pages ?? []
  return {
    ing: pages.filter((p) => p.status === 'ing').length,
    versions: dashboard?.stats?.versionCount ?? 0,
  }
}

// Figma 꼬리표: '3번째 기록 · ver.3'
export function versionPill(versionNo) {
  return versionNo ? `${versionNo}번째 기록 · ver.${versionNo}` : ''
}

// '최근 남긴 기록' 카드 (dashboard.recentVersion). 기록이 없으면 null
// 바뀐 점은 Figma처럼 한 줄만: 첫 번째 변화 + 나머지 개수
export function recentCard(recent) {
  if (!recent) return null
  const changes = recent.changes ?? []
  const first = formatChange(changes[0])
  return {
    versionId: recent.versionId,
    title: recent.pageTitle || recent.menu?.name || '나의 베이킹',
    photo: recent.thumbnailUrl || '',
    pill: versionPill(recent.versionNo),
    change: first && changes.length > 1 ? `${first} 외 ${changes.length - 1}개` : first,
    result: (recent.resultText ?? '').trim(),
    isPublic: Boolean(recent.isPublic),
    hasAnalysis: Boolean(recent.hasAnalysis),
  }
}

// '다음 시도를 함께 생각해요' 카드: 최근 기록으로 이어 준다. 기록이 없으면 첫 기록부터
export function analysisAction(recent) {
  if (!recent) {
    return { label: '첫 기록 남기기', to: { name: 'write' } }
  }
  return {
    label: recent.hasAnalysis ? '분석 결과 보기' : '분석하러 가기',
    to: { name: 'version-detail', params: { versionId: recent.versionId } },
  }
}

// 피드 항목 → 이야기 카드
export function storyCard(item) {
  return {
    versionId: item.versionId,
    title: item.pageTitle || item.menuName || '베이킹 기록',
    photo: item.thumbnailUrl || '',
    text: (item.resultText ?? '').trim() || formatChange(item.changes?.[0]) || `${item.author?.nickname ?? '누군가'}님의 베이킹 기록`,
    pill: [item.menuName, item.versionNo ? `ver.${item.versionNo}` : ''].filter(Boolean).join(' · '),
  }
}
