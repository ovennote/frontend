// 기본 레시피 (API 명세 4-1장 / ERD 6. Recipe)
import { fromVersion } from './version'

export const RECIPE_SOURCE = {
  seed: '팀 직접 입력',
  youtube: 'YouTube',
  themealdb: 'TheMealDB',
}

// 출처 표시(NF07): 'YouTube · 한세 HANSE' / '팀 직접 입력' / 'TheMealDB'
export function recipeSource(recipe) {
  if (!recipe) return ''
  const kind = RECIPE_SOURCE[recipe.sourceType] ?? recipe.sourceName ?? ''
  if (recipe.sourceType === 'youtube' && recipe.sourceName) return `${kind} · ${recipe.sourceName}`
  return kind
}

// '시작할 레시피' select 옵션. 비워 두면 빈 노트로 시작
export function recipeOptions(recipes) {
  return [
    { value: '', label: '빈 노트로 시작' },
    ...recipes.map((r) => ({ value: String(r.recipeId), label: `${r.title} · ${recipeSource(r)}` })),
  ]
}

// '꼬끄 약 20쌍 · 150℃ 14분 · 재료 4가지 · 과정 6단계'
export function recipeMeta(recipe) {
  if (!recipe) return ''
  const parts = []
  if (recipe.servings) parts.push(recipe.servings)
  if (recipe.ovenTemp && recipe.bakeMinutes) parts.push(`${recipe.ovenTemp}℃ ${recipe.bakeMinutes}분`)
  else if (recipe.ovenTemp) parts.push(`${recipe.ovenTemp}℃`)
  if (recipe.ingredientCount) parts.push(`재료 ${recipe.ingredientCount}가지`)
  if (recipe.stepCount) parts.push(`과정 ${recipe.stepCount}단계`)
  return parts.join(' · ')
}

// 메뉴를 고른 뒤 '시작할 레시피' 안내 문구
export function recipeFieldHint({ menuId, loading, failed, count }) {
  if (!menuId) return '메뉴를 고르면 기본 레시피를 고를 수 있어요.'
  if (loading) return '기본 레시피를 불러오는 중이에요…'
  if (failed) return '기본 레시피를 불러오지 못했어요. 빈 노트로 시작할 수 있어요.'
  if (!count) return '이 메뉴의 기본 레시피는 아직 없어요. 빈 노트로 시작해요.'
  return `기본 레시피 ${count}개 중에서 골라 시작할 수 있어요. 재료·과정·굽기 조건이 ver.1 기록에 미리 채워져요.`
}

// 레시피 상세 → 버전 작성 폼 값 (재료·과정·굽기만. 결과·증상은 직접 적는다)
export function fromRecipe(recipe) {
  const form = fromVersion({ ingredients: recipe.ingredients, steps: recipe.steps, bake: recipe.bake })
  return {
    ingredients: form.ingredients,
    steps: form.steps,
    ovenTemp: form.ovenTemp,
    bakeMinutes: form.bakeMinutes,
    restType: form.restType,
    restMinutes: form.restMinutes,
  }
}

// ver.1 작성 화면 안내: '기본 마카롱'(팀 직접 입력) 레시피에서 … 불러왔어요
export function recipeStartNote(recipe) {
  if (!recipe) return ''
  return `‘${recipe.title}’(${recipeSource(recipe)}) 레시피에서 재료·과정·굽기 조건을 불러왔어요. 내 오븐에 맞게 고쳐 주세요.`
}

// 레시피 상세에서 고르고 온 레시피가 메뉴 없는 레시피(TheMealDB 일부)면 메뉴 레시피 목록 끝에 더한다
export function withPresetRecipe(recipes, preset) {
  if (!preset || preset.menuId != null) return recipes
  if (recipes.some((r) => r.recipeId === preset.recipeId)) return recipes
  return [...recipes, preset]
}

// ---- 기본 레시피 검색·상세 화면 (OVENOTE-144) ----

export const RECIPE_QUERY_MAX = 50 // API 명세 4-1: q 50자
export const RECIPE_PAGE_SIZE = 12

// 주소(?menuId&q) ↔ 검색 상태. 잘못된 값은 버린다
export function parseRecipeQuery(query = {}) {
  const menuId = /^\d+$/.test(String(query.menuId ?? '')) ? String(query.menuId) : ''
  const q = typeof query.q === 'string' ? query.q.trim().slice(0, RECIPE_QUERY_MAX) : ''
  return { menuId, q }
}

export function toRecipeQuery({ menuId, q }) {
  const query = {}
  if (menuId) query.menuId = String(menuId)
  if (q && q.trim()) query.q = q.trim().slice(0, RECIPE_QUERY_MAX)
  return query
}

// 검색 결과 제목: '마카롱 기본 레시피' / '‘버터’ 검색 결과' / '전체 기본 레시피'
export function recipeResultsTitle({ menuName, q }) {
  if (q) return menuName ? `${menuName}에서 ‘${q}’ 검색 결과` : `‘${q}’ 검색 결과`
  return menuName ? `${menuName} 기본 레시피` : '전체 기본 레시피'
}

export function recipeEmptyText({ menuId, q }) {
  if (q) return '검색어와 맞는 기본 레시피가 없어요. 다른 말로 찾아보세요.'
  if (menuId) return '이 메뉴의 기본 레시피는 아직 없어요.'
  return '기본 레시피가 아직 없어요.'
}

// 상세의 굽기 정보 줄: ['150℃ · 14분', '건조 40분']. 값이 빠진 수집 레시피는 있는 것만
export function recipeBakeLines(bake) {
  if (!bake) return []
  const lines = []
  const temp = bake.ovenTemp != null ? `${bake.ovenTemp}℃` : ''
  const time = bake.bakeMinutes != null ? `${bake.bakeMinutes}분` : ''
  if (temp || time) lines.push([temp, time].filter(Boolean).join(' · '))
  if (bake.restMinutes != null) lines.push(`${bake.restType || '휴지'} ${bake.restMinutes}분`)
  return lines
}

// 원본 링크는 http(s)만 연다
export function safeSourceUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url) ? url : ''
}

// '이 레시피로 시작' → 새 페이지 만들기. 메뉴가 있으면 페이지 만들기 화면이 알아서 고른다
export function startRecipeLocation(recipe) {
  return { name: 'page-create', query: { recipeId: String(recipe.recipeId) } }
}

// ---- 맞춤 레시피 추천 (OVENOTE-111) ----

export const RECOMMEND_SIZE = 4

export const RECIPE_DIFFICULTY = {
  easy: '쉬움',
  normal: '보통',
  hard: '어려움',
}

// 'easy' → '쉬움'. 모르는 값은 표시하지 않는다
export function difficultyLabel(level) {
  return RECIPE_DIFFICULTY[level] ?? ''
}

// 서버의 추천 이유 '피에 없음을 줄이는 마카로나주 연습 · 지금 실력에 맞는 보통 난이도' → 두 줄로 나눠 보여 준다
export function recommendReasons(reason) {
  if (typeof reason !== 'string') return []
  return reason
    .split('·')
    .map((part) => part.trim())
    .filter(Boolean)
}
