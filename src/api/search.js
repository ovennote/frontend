import client from './client'

// API 명세서 11. "나도 같은 실패" 검색 → { items: [SimilarFailure], page, size, total, method }
// SimilarFailure = FeedItem + similarity(0~1) + solvedInVersionId(극복한 첫 버전, 없으면 null)
export const searchApi = {
  // 글로 찾기 (검색어 임베딩 1번 = GMS 크레딧)
  similarFailures: ({ q, menuId, symptomIds = [], overcomeOnly = false, page = 1, size = 20 } = {}) =>
    client
      .get('/search/similar-failures/', {
        params: {
          q,
          menuId: menuId || undefined,
          symptomIds: symptomIds.length ? symptomIds.join(',') : undefined,
          overcomeOnly: overcomeOnly || undefined,
          page,
          size,
        },
      })
      .then((r) => r.data),

  // 내 기록과 비슷한 남의 실패 (같은 메뉴). 색인된 글이면 크레딧을 쓰지 않는다
  similarToVersion: (versionId, { overcomeOnly = false, page = 1, size = 20 } = {}) =>
    client
      .post(`/versions/${versionId}/similar/`, { overcomeOnly }, { params: { page, size } })
      .then((r) => r.data),
}
