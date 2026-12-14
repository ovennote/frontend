// 베이킹 페이지 입력값 (API 명세 5장 / ERD 7. BakingPage)
export const PAGE_TITLE_MAX = 100
export const PAGE_GOAL_MAX = 200

export const PAGE_STATUS = {
  ing: '진행 중',
  done: '완료',
}

export const PAGE_STATUS_OPTIONS = Object.entries(PAGE_STATUS).map(([value, label]) => ({ value, label }))

// 연구실 목록 탭: 전체 / 진행 중 / 완료
export const PAGE_FILTERS = [{ value: '', label: '전체' }, ...PAGE_STATUS_OPTIONS]

export function statusLabel(status) {
  return PAGE_STATUS[status] ?? status
}

// 메뉴를 고르면 채워 주는 기본 제목 (Figma 예시: 나의 초코칩 쿠키 연구)
export function defaultPageTitle(menuName) {
  return menuName ? `나의 ${menuName} 연구` : ''
}

// 메뉴 목록 → select 옵션. 제과/제빵을 이름 옆에 붙여 구분한다
export function menuOptions(menus) {
  return [
    { value: '', label: '메뉴를 골라 주세요' },
    ...menus.map((m) => ({ value: String(m.menuId), label: m.category ? `${m.name} · ${m.category}` : m.name })),
  ]
}

export function validateTitle(title) {
  const v = (title ?? '').trim()
  if (!v) return '페이지 제목을 입력해 주세요.'
  if (v.length > PAGE_TITLE_MAX) return `제목은 ${PAGE_TITLE_MAX}자 이하로 입력해 주세요.`
  return ''
}

export function validateGoal(goal) {
  return (goal ?? '').trim().length > PAGE_GOAL_MAX ? `목표는 ${PAGE_GOAL_MAX}자 이하로 입력해 주세요.` : ''
}

// 생성 폼 검사. 오류가 없으면 모든 값이 ''
export function validatePageForm(form) {
  return {
    menuId: form.menuId ? '' : '메뉴를 골라 주세요.',
    title: validateTitle(form.title),
    goal: validateGoal(form.goal),
  }
}

// recipeId: '시작할 레시피'를 골랐으면 baseRecipeId로 함께 보낸다 (OVENOTE-143)
export function toCreatePayload(form) {
  const body = { menuId: Number(form.menuId), title: form.title.trim(), goal: form.goal.trim() }
  if (form.recipeId) body.baseRecipeId = Number(form.recipeId)
  return body
}

// 수정 폼: 서버 값과 달라진 항목만 보낸다
export function pageChanges(page, form) {
  const changes = {}
  if (form.title.trim() !== page.title) changes.title = form.title.trim()
  if (form.goal.trim() !== page.goal) changes.goal = form.goal.trim()
  if (form.status !== page.status) changes.status = form.status
  return changes
}

// '2026-12-10T…' → '2026.12.10'
export function formatDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`
}
