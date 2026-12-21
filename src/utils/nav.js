// 공통 레이아웃의 메뉴 구성. Figma: OVENOTE / GNB / Desktop · OVENOTE / Tab bar / Mobile
// key는 라우트 meta.nav와 짝을 이룬다 (router/routes.js)

// 상단 메뉴 (Figma GNB Desktop의 Nav 순서 그대로)
export const NAV_ITEMS = [
  { key: 'explore', label: '레시피 탐색', to: { name: 'explore' } },
  { key: 'lab', label: '나의 연구실', to: { name: 'lab' } },
  { key: 'ai', label: 'AI 베이킹', to: { name: 'ai-baking' } },
  { key: 'dashboard', label: '대시보드', to: { name: 'dashboard' } },
  { key: 'book', label: '레시피북', to: { name: 'recipe-book' } },
]

// GNB의 '기록하기': 어느 베이킹 페이지에 기록할지 고른 뒤 버전 작성(OVENOTE-72)으로
export const WRITE_ITEM = { key: 'write', label: '기록하기', to: { name: 'write' } }

// 모바일 하단 탭바. Figma 탭바는 항목 정보가 없어 GNB 메뉴·아이콘 세트(Home·Compass·Edit·Layers·User)로 구성 (확인 필요)
export const TAB_ITEMS = [
  { key: 'home', label: '홈', icon: 'home', to: { name: 'home' } },
  { key: 'explore', label: '탐색', icon: 'compass', to: { name: 'explore' } },
  { key: 'write', label: '기록', icon: 'edit', to: WRITE_ITEM.to },
  { key: 'lab', label: '연구실', icon: 'layers', to: { name: 'lab' } },
  { key: 'me', label: '내 정보', icon: 'user', to: { name: 'profile' } },
]

// '레시피 탐색'에 마우스를 올리면(키보드는 포커스) 나오는 서브 메뉴 (OVENOTE-167).
// 전체·팔로잉은 피드 범위(?type)라, 탐색 화면에 있을 때는 고른 필터를 그대로 두고 범위만 바꾼다
export const EXPLORE_SUB_ITEMS = [
  { key: 'all', label: '전체 사용자 기록' },
  { key: 'following', label: '팔로잉 기록' },
  { key: 'recipes', label: '기본 레시피' },
]

export function exploreSubLink(key, route) {
  if (key === 'recipes') return { name: 'recipes' }
  const keep = route?.name === 'explore' ? { ...route.query } : {}
  delete keep.type
  return { name: 'explore', query: key === 'following' ? { ...keep, type: 'following' } : keep }
}

// 서브 메뉴에서 불이 들어올 항목
export function activeExploreSub(route) {
  if (route?.name === 'recipes' || route?.name === 'recipe-detail') return 'recipes'
  if (route?.name !== 'explore') return ''
  const type = Array.isArray(route.query?.type) ? route.query.type[0] : route.query?.type
  return type === 'following' ? 'following' : 'all'
}

// 현재 화면에서 불이 들어올 메뉴 key
export function activeNavKey(route) {
  return route?.meta?.nav ?? ''
}

// 경로 표시(빵부스러기)에서 '← 이전'으로 쓸 항목: 링크가 있는 마지막 항목
export function backCrumb(crumbs = []) {
  return [...crumbs].reverse().find((c) => c.to) ?? null
}
