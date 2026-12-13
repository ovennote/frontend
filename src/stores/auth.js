import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import { accountsApi } from '@/api/accounts'
import { tokenStorage } from '@/api/tokenStorage'

const USER_KEY = 'ovenote.user'

function loadUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY))
  } catch {
    return null
  }
}

// 로그인 상태의 단일 출처
export const useAuthStore = defineStore('auth', () => {
  // 화면 표시용 최소 정보 { userId, nickname, profileImageUrl }
  const user = ref(loadUser())
  const hasToken = ref(Boolean(tokenStorage.getRefresh()))

  const isLoggedIn = computed(() => hasToken.value)

  // 로그인 응답 { accessToken, refreshToken, user } 를 그대로 받는다
  function setSession({ accessToken, refreshToken, user: nextUser }) {
    tokenStorage.setTokens({ accessToken, refreshToken })
    hasToken.value = true
    setUser(nextUser ?? null)
  }

  function setUser(nextUser) {
    user.value = nextUser
    if (nextUser) localStorage.setItem(USER_KEY, JSON.stringify(nextUser))
    else localStorage.removeItem(USER_KEY)
  }

  // 로그인 API 호출 후 세션 저장 (회원가입 직후 자동 로그인, 로그인 화면에서 공용)
  async function login(credentials) {
    const data = await accountsApi.login(credentials)
    setSession(data)
    return data.user
  }

  // 서버에 refresh 토큰 폐기를 요청하고, 성공·실패와 관계없이 이 기기의 세션은 지운다.
  // (서버가 응답하지 않는다고 사용자가 로그아웃하지 못하면 안 되므로)
  async function logout() {
    const refreshToken = tokenStorage.getRefresh()
    try {
      if (refreshToken) await accountsApi.logout(refreshToken)
    } catch {
      /* 이미 만료됐거나 네트워크 오류: 서버 쪽 토큰은 만료 시 자연히 무효가 된다 */
    } finally {
      clearSession()
    }
  }

  function clearSession() {
    tokenStorage.clear()
    hasToken.value = false
    setUser(null)
  }

  return { user, isLoggedIn, setSession, setUser, login, logout, clearSession }
})
