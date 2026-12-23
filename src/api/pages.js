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

  // 대표 사진 올리기(교체) → 새 coverImageUrl (OVENOTE-16). 지우면 최근 기록 사진·메뉴 사진으로 돌아간다
  uploadCover: (pageId, file) => {
    const body = new FormData()
    body.append('image', file)
    return client
      .post(`/pages/${pageId}/cover/`, body, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data.coverImageUrl)
  },

  deleteCover: (pageId) => client.delete(`/pages/${pageId}/cover/`),

  // 9장 버전 나란히 비교 → { versions, diffFields, ratings } (OVENOTE-102)
  compareVersions: (pageId, versionIds) =>
    client.get(`/pages/${pageId}/compare/`, { params: { versionIds: versionIds.join(',') } }).then((r) => r.data),

  // { items: [PageSummary], page, size, total }. status: 'ing' | 'done' | 없음(전체)
  listMyPages: ({ page = 1, size = 12, status } = {}) =>
    client
      .get('/users/me/pages/', { params: { page, size, ...(status ? { status } : {}) } })
      .then((r) => r.data),

  // 15장 내 버전 최신순(비공개 포함) → { items: [RecentVersion], page, size, total }. 나의 연구실 '최근 베이킹 기록' (OVENOTE-197)
  listMyVersions: ({ page = 1, size = 3 } = {}) =>
    client.get('/users/me/versions/', { params: { page, size } }).then((r) => r.data),
}
