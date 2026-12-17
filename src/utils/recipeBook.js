// 나만의 레시피북 표시 규칙. Figma: v2 · book / 나만의 레시피북
import { formatDate, statusLabel } from './bakingPage'

// 'AI 분석 이력'은 Figma 'Tag / AI 분석 이력'처럼 개수를 붙이지 않는다
export const RECIPE_BOOK_TABS = [
  { value: 'completed', label: '완성 레시피', countKey: 'completedCount', title: '오래 간직할 나의 레시피' },
  { value: 'bookmarks', label: '북마크', countKey: 'bookmarkCount', title: '다시 꺼내 볼 레시피' },
  { value: 'analyses', label: 'AI 분석 이력', countKey: null, title: '지난 AI 분석 노트' },
]

export const ANALYSES_TAB = 'analyses'
// 완성 레시피·북마크 탭 아래 '최근 AI 분석 노트'에 보이는 개수 (Figma 2개)
export const RECENT_NOTES_SIZE = 2

export const DEFAULT_TAB = RECIPE_BOOK_TABS[0].value

// 주소의 ?tab= 값 → 아는 탭이 아니면 기본 탭
export function normalizeTab(value) {
  return RECIPE_BOOK_TABS.some((t) => t.value === value) ? value : DEFAULT_TAB
}

export function findTab(value) {
  return RECIPE_BOOK_TABS.find((t) => t.value === normalizeTab(value))
}

// Figma 'Tag / 완성 레시피 3'
export function tabLabel(tab, counts) {
  const count = counts?.[tab.countKey]
  return Number.isInteger(count) ? `${tab.label} ${count}` : tab.label
}

function amount(value, unit) {
  if (value === null || value === undefined) return ''
  // 온도·시간은 붙여 쓰고(180°C, 30분) 재료 단위는 띄운다(100 g) — Figma 표기
  if (!unit) return String(value)
  return unit === '°C' || unit === '분' ? `${value}${unit}` : `${value} ${unit}`
}

// { label: '건조', before: 30, after: 60, unit: '분' } → '건조 30분 → 60분'
export function formatChange(change) {
  if (!change) return ''
  const before = amount(change.before, change.unit)
  const after = amount(change.after, change.unit)
  if (!before && after) return `${change.label} ${after} 추가`
  if (before && !after) return `${change.label} ${before} 없앰`
  return `${change.label} ${before} → ${after}`
}

// 카드 한 장에 필요한 값
export function recipeCard(item) {
  const highlight = item.highlight
  const count = item.versionCount ?? 0
  return {
    photo: item.coverImageUrl || highlight?.thumbnailUrl || '',
    badge: item.overcomeBadge
      ? { label: '극복 완료', tone: 'butter' }
      : { label: statusLabel(item.status), tone: item.status === 'done' ? 'butter' : 'sage' },
    meta: count ? `기록 ${count}개 · 최근 ver.${item.latestVersionNo}` : '아직 기록이 없어요',
    change: formatChange(highlight?.changes?.[0]),
    result: (highlight?.resultText ?? '').trim(),
    // 결과가 어느 버전 이야기인지 (대표 버전이 최신이 아닐 때 헷갈리지 않게)
    resultVersion: highlight ? `ver.${highlight.versionNo}` : '',
  }
}

export function emptyState(tab) {
  if (normalizeTab(tab) === ANALYSES_TAB) {
    return {
      title: '아직 AI 분석 기록이 없어요.',
      lead: "내 버전 기록에서 'AI 분석 요청하기'를 누르면 결과가 여기에 모여요.",
    }
  }
  if (normalizeTab(tab) === 'bookmarks') {
    return {
      title: '아직 북마크한 레시피가 없어요.',
      lead: "다른 베이커의 페이지에서 '북마크에 저장'을 누르면 여기에 모여요.",
    }
  }
  return {
    title: '아직 완성한 레시피가 없어요.',
    lead: '버전에 별 5개를 주거나 페이지를 완료로 바꾸면 여기에 모여요.',
  }
}

// 북마크 버튼 문구 (Figma: Action / 북마크에 저장)
export function bookmarkButton(isBookmarked) {
  return isBookmarked
    ? { label: '북마크 해제', ariaLabel: '북마크에서 빼기' }
    : { label: '북마크에 저장', ariaLabel: '레시피북 북마크에 저장' }
}

// AI 분석 노트 한 줄. Figma '최근 AI 분석 노트':
//   '초코칩 쿠키 ver.3 · 휴지 시간 바꾸기' / '2026.12.10 · 저장된 결과'
export function analysisNote(item) {
  const improvements = (item.improvements ?? []).map((line) => line.trim()).filter(Boolean)
  const cause = (item.cause ?? '').trim()
  const title = `${item.pageTitle} ver.${item.versionNo}`
  const summary = improvements[0] || cause
  return {
    title,
    heading: summary ? `${title} · ${summary}` : title,
    cause,
    improvements,
    isGuess: Boolean(item.isGuess),
    meta: [formatDate(item.createdAt), item.analysisStale ? '글이 바뀌어 다시 분석할 수 있어요' : '저장된 결과']
      .filter(Boolean)
      .join(' · '),
    photo: item.thumbnailUrl || '',
  }
}
