// JWT 토큰 보관소.
// 백엔드가 refresh 토큰을 응답 본문으로 내려주므로(httpOnly 쿠키 아님) localStorage에 둔다.
// 새로고침해도 로그인이 유지되게 하려는 선택이며, XSS에 취약하므로 v-html 등은 쓰지 않는다.
const ACCESS_KEY = 'ovenote.accessToken'
const REFRESH_KEY = 'ovenote.refreshToken'

export const tokenStorage = {
  getAccess: () => localStorage.getItem(ACCESS_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  setAccess(token) {
    localStorage.setItem(ACCESS_KEY, token)
  },
  setTokens({ accessToken, refreshToken }) {
    localStorage.setItem(ACCESS_KEY, accessToken)
    if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken)
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
  },
}
