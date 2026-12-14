// 레시피 탐색(피드) 화면 계산. Figma: v2 · explore / all · following · filtered · filters open
import { formatChange } from './recipeBook'

export const FEED_SCOPES = [
  { value: 'all', label: '전체' },
  { value: 'following', label: '팔로잉' },
]

export const FEED_SORTS = [
  { value: 'latest', label: '최신순' },
  { value: 'popular', label: '인기순' },
]

export const MAX_QUERY_LENGTH = 50
export const MAX_COMMENT_LENGTH = 500

const first = (value) => (Array.isArray(value) ? value[0] : value)
const pick = (value, options) => (options.some((o) => o.value === value) ? value : options[0].value)

// 주소(?type&sort&menu&symptom&q)를 화면 상태로. 잘못된 값은 기본값으로 돌린다
export function parseFeedQuery(query = {}) {
  const menuId = Number.parseInt(first(query.menu), 10)
  const rawSymptoms = query.symptom == null ? [] : [].concat(query.symptom)
  const symptoms = [...new Set(rawSymptoms.map((s) => String(s).trim()).filter(Boolean))]
  return {
    type: pick(first(query.type), FEED_SCOPES),
    sort: pick(first(query.sort), FEED_SORTS),
    menuId: Number.isInteger(menuId) && menuId > 0 ? menuId : null,
    symptoms,
    q: String(first(query.q) ?? '').trim().slice(0, MAX_QUERY_LENGTH),
  }
}

// 화면 상태 → 주소. 기본값은 주소에 남기지 않는다
export function toFeedQuery(state) {
  return {
    type: state.type !== 'all' ? state.type : undefined,
    sort: state.sort !== 'latest' ? state.sort : undefined,
    menu: state.menuId ? String(state.menuId) : undefined,
    symptom: state.symptoms?.length ? [...state.symptoms] : undefined,
    q: state.q || undefined,
  }
}

// 증상 칩: 메뉴를 고르면 그 메뉴의 증상, 아니면 모든 메뉴의 증상을 이름으로 묶어 한 번씩
export function symptomChoices(allSymptoms, menuId) {
  const names = []
  for (const s of allSymptoms ?? []) {
    if (menuId && s.menuId !== menuId) continue
    if (!names.includes(s.name)) names.push(s.name)
  }
  return names
}

// 고른 증상 이름 → 서버에 보낼 태그 id (같은 이름의 다른 메뉴 태그까지)
export function symptomIdsFor(allSymptoms, names, menuId) {
  if (!names?.length) return []
  return (allSymptoms ?? [])
    .filter((s) => names.includes(s.name) && (!menuId || s.menuId === menuId))
    .map((s) => s.symptomId)
}

export function symptomButtonLabel(count) {
  return count ? `증상 필터 · ${count}` : '증상으로 좁혀보기'
}

export function symptomPanelTitle(menuName) {
  return menuName ? `${menuName}의 어떤 점이 궁금한가요?` : '비슷한 증상의 기록을 찾아요'
}

// 결과 제목: '최근 공개된 기록' / '팔로우한 오븐의 기록' / '쿠키 · 너무 퍼짐 기록' / '"퍼짐" 검색 결과'
export function resultsTitle({ type, menuName, symptoms = [], q }) {
  if (q) return `‘${q}’ 검색 결과`
  const filters = [menuName, ...symptoms].filter(Boolean)
  if (filters.length) return `${filters.join(' · ')} 기록`
  return type === 'following' ? '팔로우한 오븐의 기록' : '최근 공개된 기록'
}

export function shortDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getMonth() + 1)}.${pad(d.getDate())}`
}

// 카드 한 장 (Figma Recipe card: ver.3 · 너무 퍼짐 / 제목 / 바꾼 점 / 결과 / 작성자 · 12.10 · 좋아요 18 · 댓글 3)
export function feedCard(item) {
  return {
    photo: item.thumbnailUrl || '',
    version: `ver.${item.versionNo}`,
    symptoms: (item.symptoms ?? []).join(' · '),
    change: formatChange(item.changes?.[0]),
    result: (item.resultText ?? '').trim(),
    meta: [shortDate(item.createdAt), `좋아요 ${item.likeCount ?? 0}`, `댓글 ${item.commentCount ?? 0}`]
      .filter(Boolean)
      .join(' · '),
  }
}

export function feedEmptyState({ type, isLoggedIn, filtered }) {
  if (type === 'following' && !isLoggedIn) {
    return { title: '로그인하면 팔로우한 오븐의 기록을 볼 수 있어요.', lead: '', action: 'login' }
  }
  if (filtered) {
    return { title: '조건에 맞는 기록이 아직 없어요.', lead: '필터를 줄이거나 다른 말로 찾아보세요.', action: 'reset' }
  }
  if (type === 'following') {
    return { title: '아직 팔로우한 오븐의 기록이 없어요.', lead: '마음에 드는 기록의 페이지에서 베이커를 팔로우해 보세요.', action: 'all' }
  }
  return { title: '아직 공개된 기록이 없어요.', lead: '첫 기록을 공개해 다른 베이커에게 힌트를 나눠 주세요.', action: '' }
}

// 같은 페이지의 카드는 북마크 상태를 함께 바꾼다 (북마크는 페이지 단위)
export function applyBookmark(items, pageId, isBookmarked) {
  return items.map((item) => (item.pageId === pageId ? { ...item, isBookmarked } : item))
}

// 댓글 시간: 방금 전 / n분 전 / n시간 전 / n일 전 / 2026.12.09
export function relativeTime(iso, now = new Date()) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const minutes = Math.floor((now.getTime() - d.getTime()) / 60000)
  if (minutes < 1) return '방금 전'
  if (minutes < 60) return `${minutes}분 전`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}시간 전`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}일 전`
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`
}

export function cleanComment(text) {
  return String(text ?? '').trim()
}

// 작성 직후에도 updatedAt이 createdAt보다 아주 조금 늦게 찍히므로 1초 넘게 차이 날 때만 '수정됨'
export function isEdited(comment) {
  const created = new Date(comment?.createdAt).getTime()
  const updated = new Date(comment?.updatedAt).getTime()
  if (Number.isNaN(created) || Number.isNaN(updated)) return false
  return updated - created > 1000
}
