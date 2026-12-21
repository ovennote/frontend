// 메뉴 분류표 (OVENOTE-173): 대분류(제과·제빵·기타) › 중분류 › 메뉴.
// GET /menus/가 분류표 순서로 주므로 순서는 받은 그대로 쓴다. 분류표 원본은 backend data/seed/menu_taxonomy.json

export const MENU_CATEGORIES = ['제과', '제빵', '기타']

// 분류표에 없는 메뉴(관리자가 직접 만든 것)는 group이 비어 있어 이 이름으로 묶는다
export const UNGROUPED = '그 밖의 메뉴'

const groupOf = (menu) => menu?.group || UNGROUPED

// [{ name: '제과', count: 24, groups: [{ name: '쿠키·구움과자', menus: [...] }] }]
// 메뉴가 없는 대분류는 빼고, 목록에 없는 대분류가 오면 뒤에 붙인다
export function buildTaxonomy(menus) {
  const categories = []
  for (const menu of menus ?? []) {
    const name = menu.category || '기타'
    let category = categories.find((c) => c.name === name)
    if (!category) {
      category = { name, count: 0, groups: [] }
      categories.push(category)
    }
    let group = category.groups.find((g) => g.name === groupOf(menu))
    if (!group) {
      group = { name: groupOf(menu), menus: [] }
      category.groups.push(group)
    }
    group.menus.push(menu)
    category.count += 1
  }
  const rank = (name) => (MENU_CATEGORIES.includes(name) ? MENU_CATEGORIES.indexOf(name) : MENU_CATEGORIES.length)
  return categories.sort((a, b) => rank(a.name) - rank(b.name))
}

// 고른 대분류의 중분류 이름들 (분류표 순서)
export function groupsIn(menus, category) {
  if (!category) return []
  return buildTaxonomy(menus).find((c) => c.name === category)?.groups.map((g) => g.name) ?? []
}

// 고른 대분류(·중분류)의 메뉴. 대분류를 고르지 않았으면 빈 목록 (41개를 한 번에 늘어놓지 않음)
export function menusIn(menus, category, group = '') {
  if (!category) return []
  return (menus ?? []).filter((m) => m.category === category && (!group || groupOf(m) === group))
}

// 메뉴 하나의 자리: '제과 › 쿠키·구움과자 › 마카롱'
export function menuPath(menu) {
  if (!menu) return ''
  return [menu.category, groupOf(menu), menu.name].filter(Boolean).join(' › ')
}

// 토글 목록의 열림 상태 키
export const categoryKey = (category) => `c:${category}`
export const groupKey = (category, group) => `g:${category}/${group}`

// 메뉴가 골라져 있으면 그 메뉴가 들어 있는 대분류·중분류 토글을 연다
export function openKeysFor(menu) {
  if (!menu) return []
  return [categoryKey(menu.category), groupKey(menu.category, groupOf(menu))]
}
