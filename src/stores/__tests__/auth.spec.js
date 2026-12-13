import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createMemoryStorage } from '@/test/memoryStorage'

vi.stubGlobal('localStorage', createMemoryStorage())

const { accountsApi } = await import('@/api/accounts')
const { useAuthStore } = await import('../auth')

describe('auth store login', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.restoreAllMocks()
  })

  it('로그인 응답으로 세션을 저장한다', async () => {
    vi.spyOn(accountsApi, 'login').mockResolvedValue({
      accessToken: 'a',
      refreshToken: 'r',
      user: { userId: 1, nickname: '도연', profileImageUrl: null },
    })
    const auth = useAuthStore()
    await auth.login({ email: 'a@b.kr', password: 'macaron12' })

    expect(auth.isLoggedIn).toBe(true)
    expect(auth.user.nickname).toBe('도연')
    expect(localStorage.getItem('ovenote.refreshToken')).toBe('r')
  })

  it('로그인 실패 시 세션을 만들지 않는다', async () => {
    vi.spyOn(accountsApi, 'login').mockRejectedValue(new Error('401'))
    const auth = useAuthStore()
    await expect(auth.login({ email: 'a@b.kr', password: 'x' })).rejects.toThrow()
    expect(auth.isLoggedIn).toBe(false)
  })
})

describe('auth store logout', () => {
  const session = { accessToken: 'a', refreshToken: 'r', user: { userId: 1, nickname: '도연', profileImageUrl: null } }

  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.restoreAllMocks()
  })

  it('refresh 토큰 폐기를 요청하고 세션을 지운다', async () => {
    const spy = vi.spyOn(accountsApi, 'logout').mockResolvedValue({ status: 204 })
    const auth = useAuthStore()
    auth.setSession(session)

    await auth.logout()

    expect(spy).toHaveBeenCalledWith('r')
    expect(auth.isLoggedIn).toBe(false)
    expect(auth.user).toBeNull()
    expect(localStorage.getItem('ovenote.refreshToken')).toBeNull()
    expect(localStorage.getItem('ovenote.user')).toBeNull()
  })

  it('서버 요청이 실패해도 이 기기에서는 로그아웃된다', async () => {
    vi.spyOn(accountsApi, 'logout').mockRejectedValue(new Error('network'))
    const auth = useAuthStore()
    auth.setSession(session)

    await expect(auth.logout()).resolves.toBeUndefined()
    expect(auth.isLoggedIn).toBe(false)
  })

  it('저장된 토큰이 없으면 서버를 부르지 않는다', async () => {
    const spy = vi.spyOn(accountsApi, 'logout')
    await useAuthStore().logout()
    expect(spy).not.toHaveBeenCalled()
  })
})
