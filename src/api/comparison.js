import client from './client'

// API 명세서 8-2. AI 비교 분석 (시리즈의 모든 버전, OVENOTE-158)
export const comparisonApi = {
  // 저장된 결과 (남에게는 공개일 때만, 없으면 404 COMPARISON_NOT_FOUND)
  get: (pageId) => client.get(`/pages/${pageId}/comparison/`).then((r) => r.data),

  // 201 Comparison. 비공개 버전이 섞이면 isPublic 필수(400 VISIBILITY_REQUIRED),
  // 새 버전이 없으면 409 COMPARISON_UP_TO_DATE + { comparison }
  request: (pageId, isPublic) =>
    client
      .post(`/pages/${pageId}/comparison/`, isPublic === undefined ? {} : { isPublic })
      .then((r) => r.data),

  // { isPublic } → { isPublic }
  setVisibility: (pageId, isPublic) =>
    client.patch(`/pages/${pageId}/comparison/visibility/`, { isPublic }).then((r) => r.data),
}
