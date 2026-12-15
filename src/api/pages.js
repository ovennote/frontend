import client from './client'

// API 명세서 4. 메뉴, 5. 베이킹 페이지(시리즈)
export const pagesApi = {
  // [{ menuId, name, category, imageUrl }]
  listMenus: () => client.get('/menus/').then((r) => r.data),

  // { menuId, title, goal?, coverImageUrl?, baseRecipeId? } → PageDetail (baseRecipe 포함)
  createPage: (body) => client.post('/pages/', body).then((r) => r.data),

  getPage: (pageId) => client.get(`/pages/${pageId}/`).then((r) => r.data),

  // 보낸 항목만 바뀐다 { title?, goal?, status?, coverImageUrl? } (메뉴는 못 바꿈)
  updatePage: (pageId, changes) => client.patch(`/pages/${pageId}/`, changes).then((r) => r.data),

  deletePage: (pageId) => client.delete(`/pages/${pageId}/`),

  // 9장 버전 나란히 비교 → { versions, diffFields, ratings } (OVENOTE-102)
  compareVersions: (pageId, versionIds) =>
    client.get(`/pages/${pageId}/compare/`, { params: { versionIds: versionIds.join(',') } }).then((r) => r.data),

  // { items: [PageSummary], page, size, total }. status: 'ing' | 'done' | 없음(전체)
  listMyPages: ({ page = 1, size = 12, status } = {}) =>
    client
      .get('/users/me/pages/', { params: { page, size, ...(status ? { status } : {}) } })
      .then((r) => r.data),
}
