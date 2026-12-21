// 레시피 탐색(피드) 화면 계산. Figma: v2 · explore / all · following · filtered · filters open
import { UNGROUPED, groupsIn, menusIn } from './menuTaxonomy'
import { formatChange } from './recipeBook'

export { groupsIn, menusIn }

export const FEED_SCOPES = [
  { value: 'all', label: '전체 사용자' },
  { value: 'following', label: '팔로잉' },
]

// 분류표 (OVENOTE-173): 대분류(제과·제빵·기타) → 중분류 → 메뉴 → 그 메뉴의 증상
export const FEED_CATEGORIES = [
  { value: '', label: '전체' },
  { value: '제과', label: '제과' },
  { value: '제빵', label: '제빵' },
  { value: '기타', label: '기타' },
]
export const MAX_GROUP_LENGTH = 30

export const FEED_SORTS = [
  { value: 'latest', label: '최신순' },
  { value: 'popular', label: '인기순' },
]

export const MAX_QUERY_LENGTH = 50
export const MAX_COMMENT_LENGTH = 500

const first = (value) => (Array.isArray(value) ? value[0] : value)
const pick = (value, options) => (options.some((o) => o.value === value) ? value : options[0].value)

// 주소(?type&sort&category&group&menu&symptom&q)를 화면 상태로. 잘못된 값은 기본값으로 돌린다
export function parseFeedQuery(query = {}) {
  const menuId = Number.parseInt(first(query.menu), 10)
  const category = first(query.category)
  const rawSymptoms = query.symptom == null ? [] : [].concat(query.symptom)
  const symptoms = [...new Set(rawSymptoms.map((s) => String(s).trim()).filter(Boolean))]
  return {
    type: pick(first(query.type), FEED_SCOPES),
    sort: pick(first(query.sort), FEED_SORTS),
    category: FEED_CATEGORIES.some((c) => c.value && c.value === category) ? category : '',
    group: String(first(query.group) ?? '').trim().slice(0, MAX_GROUP_LENGTH),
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
    category: state.category || undefined,
    group: state.group || undefined,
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

// 지금 보고 있는 대분류. 주소에 메뉴만 있으면(예전 주소·다른 화면 링크) 그 메뉴의 분류
export function activeCategory(state, menus) {
  const menu = (menus ?? []).find((m) => m.menuId === state.menuId)
  return menu?.category ?? state.category ?? ''
}

// 지금 보고 있는 중분류. 메뉴가 골라져 있으면 그 메뉴의 중분류, 아니면 주소의 값(그 대분류에 있을 때만)
export function activeGroup(state, menus) {
  const menu = (menus ?? []).find((m) => m.menuId === state.menuId)
  if (menu) return menu.group || UNGROUPED
  const category = activeCategory(state, menus)
  return state.group && groupsIn(menus, category).includes(state.group) ? state.group : ''
}

// 대분류를 바꾸면: 다른 분류의 중분류·메뉴·증상은 뺀다
export function changeCategory(state, category, menus) {
  const menu = (menus ?? []).find((m) => m.menuId === state.menuId)
  const keepMenu = menu && menu.category === category
  return {
    category,
    group: keepMenu ? state.group : '',
    menuId: keepMenu ? state.menuId : null,
    symptoms: keepMenu ? state.symptoms : [],
  }
}

// 중분류를 바꾸면: 다른 중분류의 메뉴·증상은 뺀다
export function changeGroup(state, group, menus) {
  const menu = (menus ?? []).find((m) => m.menuId === state.menuId)
  const keepMenu = menu && (menu.group || UNGROUPED) === group
  return { group, menuId: keepMenu ? state.menuId : null, symptoms: keepMenu ? state.symptoms : [] }
}

// 서버에 보낼 중분류. '그 밖의 메뉴'는 서버의 빈 값이라 보내지 않는다(대분류로만 거름)
export const groupParam = (group) => (group && group !== UNGROUPED ? group : '')

// 고른 필터 경로: ['제과', '쿠키·구움과자', '마카롱', '피에 없음 · 속 빔']
export function filterPath({ category, group, menuName, symptoms = [] }) {
  return [category, group, menuName, symptoms.join(' · ')].filter(Boolean)
}

// 단계 안내 한 줄. hasSymptoms: 고른 메뉴에 증상 태그가 있는지 (분류표의 새 메뉴는 아직 없음)
export function filterHint({ category, group, menuId, hasSymptoms = true }) {
  if (!category) return '분류를 고르면 중분류가 나와요.'
  if (!group && !menuId) return '중분류를 고르면 메뉴가 나와요.'
  if (!menuId) return '메뉴를 고르면 그 메뉴의 증상으로 좁힐 수 있어요.'
  if (!hasSymptoms) return '이 메뉴는 아직 증상 태그가 없어요. 검색어로 찾아보세요.'
  return ''
}

// 결과 제목: '최근 공개된 기록' / '팔로우한 오븐의 기록' / '제과 기록' / '식사빵 기록' / '쿠키 · 너무 퍼짐 기록' / '"퍼짐" 검색 결과'
export function resultsTitle({ type, category, group, menuName, symptoms = [], q }) {
  if (q) return `‘${q}’ 검색 결과`
  const filters = [menuName || group || category, ...symptoms].filter(Boolean)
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
