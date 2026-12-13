import client, { LOGIN_URL } from './client'

// API 명세서 1. 인증 / 회원
export const accountsApi = {
  signup: ({ email, password, nickname }) =>
    client.post('/accounts/signup/', { email, password, nickname }).then((r) => r.data),

  login: ({ email, password }) => client.post(LOGIN_URL, { email, password }).then((r) => r.data),

  // 204. access 만료 시엔 인터셉터가 재발급 후 다시 보낸다
  logout: (refreshToken) => client.post('/accounts/logout/', { refreshToken }, { skipAuthFailure: true }),

  checkEmail: (email) =>
    client.get('/accounts/check-email/', { params: { email } }).then((r) => r.data.available),

  checkNickname: (nickname) =>
    client.get('/accounts/check-nickname/', { params: { nickname } }).then((r) => r.data.available),
}
