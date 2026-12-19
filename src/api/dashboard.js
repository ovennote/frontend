import client from './client'

// API 명세서 15. 대시보드
export const dashboardApi = {
  // { stats, pages, focus, recentVersion }. recentVersion은 메인 홈 '최근 남긴 기록'(버전이 없으면 null). pageId를 빼면 서버가 가장 최근에 구운 페이지를 focus로 준다
  get: ({ pageId } = {}) =>
    client.get('/dashboard/', { params: pageId ? { pageId } : {} }).then((r) => r.data),
}
