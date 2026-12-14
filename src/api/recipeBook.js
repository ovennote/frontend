import client from './client'

// API 명세서 16. 레시피북 · 북마크
export const recipeBookApi = {
  // { completedCount, bookmarkCount, items: [RecipeBookItem], page, size, total }
  list: ({ tab = 'completed', page = 1, size = 12 } = {}) =>
    client.get('/recipe-book/', { params: { tab, page, size } }).then((r) => r.data),

  // { isBookmarked, bookmarkCount } — 두 번 눌러도 에러 없이 지금 상태를 준다
  bookmark: (pageId) => client.post(`/pages/${pageId}/bookmark/`).then((r) => r.data),
  unbookmark: (pageId) => client.delete(`/pages/${pageId}/bookmark/`).then((r) => r.data),
}
