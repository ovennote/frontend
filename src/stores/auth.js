import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import { tokenStorage } from '@/api/tokenStorage'

const USER_KEY = 'ovenote.user'

function loadUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY))
  } catch {
    return null
  }
}

// 로그인 상태의 단일 출처. 로그인·로그아웃 API 호출은 OVENOTE-53/54에서 이 스토어에 액션으로 추가한다.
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

  function clearSession() {
    tokenStorage.clear()
    hasToken.value = false
    setUser(null)
  }

  return { user, isLoggedIn, setSession, setUser, clearSession }
})
