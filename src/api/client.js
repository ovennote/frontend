import axios from 'axios'

import { tokenStorage } from './tokenStorage'

export const REFRESH_URL = '/accounts/token/refresh/'
export const LOGIN_URL = '/accounts/login/'

// 이 요청들의 401은 "토큰 만료"가 아니라 그 자체의 실패(잘못된 refresh 토큰, 비밀번호 틀림)라 재발급하지 않는다
const NO_REFRESH_URLS = [REFRESH_URL, LOGIN_URL]

// 개발 중에는 vite proxy(/api → Django 8000)를 타므로 상대경로로 충분하다
const baseURL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'
// axios를 쓰지 않는 요청(챗봇 SSE는 fetch로 읽는다)도 같은 주소를 쓰도록 내보낸다
export const API_BASE_URL = baseURL

const client = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
})

// refresh 토큰까지 만료됐을 때 호출할 콜백 (main.js에서 스토어 정리 + 로그인 이동을 등록)
let onAuthFailure = () => {}
export function setAuthFailureHandler(handler) {
  onAuthFailure = handler
}

client.interceptors.request.use((config) => {
  const access = tokenStorage.getAccess()
  if (access && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${access}`
  }
  return config
})

// 여러 요청이 동시에 401을 받아도 재발급은 한 번만 하도록 진행 중인 Promise를 공유한다
let refreshPromise = null

async function refreshAccessToken() {
  const refreshToken = tokenStorage.getRefresh()
  if (!refreshToken) throw new Error('NO_REFRESH_TOKEN')

  // 인터셉터를 다시 타지 않도록 기본 axios로 직접 호출
  const { data } = await axios.post(
    `${baseURL}${REFRESH_URL}`,
    { refreshToken },
    { headers: { 'Content-Type': 'application/json' } },
  )
  tokenStorage.setAccess(data.accessToken)
  return data.accessToken
}

// 동시에 여러 번 불려도 재발급은 한 번만
export function refreshAccess() {
  refreshPromise ??= refreshAccessToken().finally(() => {
    refreshPromise = null
  })
  return refreshPromise
}

// fetch로 보낸 요청이 401일 때: 재발급하고, refresh 토큰도 만료됐으면 axios 요청과 똑같이 로그아웃 처리
export async function refreshOrLogout() {
  try {
    return await refreshAccess()
  } catch (error) {
    tokenStorage.clear()
    onAuthFailure()
    throw error
  }
}

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    const status = error.response?.status

    if (status !== 401 || !original || original._retry || NO_REFRESH_URLS.includes(original.url)) {
      return Promise.reject(error)
    }
    // 토큰 없이 보낸 요청(로그인 실패 등)의 401은 재발급 대상이 아니다
    if (!tokenStorage.getRefresh()) {
      return Promise.reject(error)
    }

    original._retry = true
    try {
      const access = await refreshAccess()
      original.headers.Authorization = `Bearer ${access}`
      return client(original)
    } catch (refreshError) {
      tokenStorage.clear()
      // 로그아웃처럼 호출한 쪽이 이후 이동을 직접 정하는 요청은 로그인 화면으로 보내지 않는다
      if (!original.skipAuthFailure) onAuthFailure()
      return Promise.reject(refreshError)
    }
  },
)

export default client
