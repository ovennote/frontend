import client from './client'

// API 명세서 15. 대시보드
export const dashboardApi = {
  // { stats, pages, focus }. pageId를 빼면 서버가 가장 최근에 구운 페이지를 focus로 준다
  get: ({ pageId } = {}) =>
    client.get('/dashboard/', { params: pageId ? { pageId } : {} }).then((r) => r.data),
}
