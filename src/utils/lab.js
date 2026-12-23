// 나의 연구실 화면 계산. Figma: v2 · lab / 나의 연구실 'Recent' (1440 · 768 · 390)
import { shortDate } from './feed'
import { recentCard } from './home'

// '최근 베이킹 기록'은 세 줄만
export const RECENT_RECORD_COUNT = 3

// 한 줄: 사진 · 12.10 | 제목 · ver.3 · 바꾼 점 (GET /users/me/versions/ 의 RecentVersion, OVENOTE-196)
// 바꾼 점은 메인 홈 '최근 남긴 기록'과 같은 규칙(첫 변화 + 나머지 개수)
export function recentRecord(item) {
  const card = recentCard(item)
  return {
    versionId: card.versionId,
    title: card.title,
    photo: card.photo,
    date: shortDate(item.createdAt),
    ver: item.versionNo ? `ver.${item.versionNo}` : '',
    change: card.change || (item.versionNo === 1 ? '첫 기록' : '바꾼 점 없음'),
    to: { name: 'version-detail', params: { versionId: card.versionId } },
  }
}
