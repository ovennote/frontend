import client from './client'

// API 명세서 4-1. 기본 레시피
export const recipesApi = {
  // { items: [RecipeSummary], page, size, total } — 팀 시드 → YouTube → TheMealDB 순
  list: ({ menuId, q = '', page = 1, size = 50 } = {}) =>
    client
      .get('/recipes/', { params: { menuId: menuId || undefined, q: q || undefined, page, size } })
      .then((r) => r.data),

  // RecipeDetail: 재료·과정·굽기는 버전 작성과 같은 모양
  get: (recipeId) => client.get(`/recipes/${recipeId}/`).then((r) => r.data),

  // 로그인 필요. { items: [RecipeSummary + difficulty + reason] } — 내 실패·실력에 맞춘 순서 (OVENOTE-110)
  recommended: ({ size = 4 } = {}) => client.get('/recipes/recommended/', { params: { size } }).then((r) => r.data),
}
