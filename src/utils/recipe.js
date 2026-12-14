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
