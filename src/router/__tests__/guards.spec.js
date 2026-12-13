import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createMemoryStorage } from '@/test/memoryStorage'

vi.stubGlobal('localStorage', createMemoryStorage())

const { authGuard } = await import('../guards')
const { useAuthStore } = await import('@/stores/auth')

const route = (meta, fullPath = '/somewhere') => ({ meta, fullPath })

describe('authGuard', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('로그인 필요 화면은 비로그인 시 로그인으로 보내고 돌아올 경로를 남긴다', () => {
    expect(authGuard(route({ requiresAuth: true }, '/lab'))).toEqual({
      name: 'login',
      query: { redirect: '/lab' },
    })
  })

  it('로그인 상태면 통과', () => {
    useAuthStore().setSession({ accessToken: 'a', refreshToken: 'r', user: { userId: 1, nickname: '도연' } })
    expect(authGuard(route({ requiresAuth: true }))).toBe(true)
  })

  it('로그인 상태에서 로그인·회원가입 화면은 홈으로', () => {
    useAuthStore().setSession({ accessToken: 'a', refreshToken: 'r', user: null })
    expect(authGuard(route({ guestOnly: true }))).toEqual({ name: 'home' })
  })

  it('세션을 비우면 다시 막힌다', () => {
    const auth = useAuthStore()
    auth.setSession({ accessToken: 'a', refreshToken: 'r', user: { userId: 1 } })
    auth.clearSession()
    expect(auth.user).toBeNull()
    expect(localStorage.getItem('ovenote.refreshToken')).toBeNull()
    expect(authGuard(route({ requiresAuth: true }))).toMatchObject({ name: 'login' })
  })
})
