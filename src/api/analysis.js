import client from './client'

// API 명세서 8-1. 버전 분석
export const analysisApi = {
  // 201 { type: 'result', ... } (저장) 또는 200 { type: 'question', questions } (저장 안 함)
  request: (versionId) => client.post(`/versions/${versionId}/analysis/`).then((r) => r.data),

  // 되묻기 답변 → 추가 정보에 붙고 바로 재분석 → 201 { type: 'result', ... }
  answer: (versionId, answers) =>
    client.post(`/versions/${versionId}/analysis/answers/`, { answers }).then((r) => r.data),
}
