import client from './client'

// API 명세서 10. 피드 · 하트 · 댓글 (+ 4. 증상 태그 전체 목록)
export const feedApi = {
  // { items: [FeedItem], page, size, total }
  // category: 제과·제빵·기타 대분류 (OVENOTE-166), group: 중분류 (OVENOTE-172)
  list: ({ type = 'all', sort = 'latest', category = '', group = '', menuId, symptomIds = [], q = '', page = 1, size = 12 } = {}) =>
    client
      .get('/feed/', {
        params: {
          type,
          sort,
          category: category || undefined,
          group: group || undefined,
          menuId: menuId || undefined,
          symptomIds: symptomIds.length ? symptomIds.join(',') : undefined,
          q: q || undefined,
          page,
          size,
        },
      })
      .then((r) => r.data),

  // [{ symptomId, menuId, name }] — 같은 이름이 여러 메뉴에 있다
  listAllSymptoms: () => client.get('/symptoms/').then((r) => r.data),

  // { isLiked, likeCount } — 두 번 눌러도 에러 없이 지금 상태를 준다
  like: (versionId) => client.post(`/versions/${versionId}/likes/`).then((r) => r.data),
  unlike: (versionId) => client.delete(`/versions/${versionId}/likes/`).then((r) => r.data),

  // { items: [Comment], page, size, total } — 오래된 순
  listComments: (versionId, { page = 1, size = 20 } = {}) =>
    client.get(`/versions/${versionId}/comments/`, { params: { page, size } }).then((r) => r.data),
  createComment: (versionId, content) =>
    client.post(`/versions/${versionId}/comments/`, { content }).then((r) => r.data),
  updateComment: (commentId, content) => client.patch(`/comments/${commentId}/`, { content }).then((r) => r.data),
  deleteComment: (commentId) => client.delete(`/comments/${commentId}/`),
}
