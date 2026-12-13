import axios from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createMemoryStorage } from '@/test/memoryStorage'

vi.stubGlobal('localStorage', createMemoryStorage())

const { default: client, setAuthFailureHandler } = await import('../client')
const { tokenStorage } = await import('../tokenStorage')

function unauthorized(config) {
  const error = new Error('401')
  error.config = config
  error.response = { status: 401, data: {}, headers: {}, config }
  return Promise.reject(error)
}

// 서버 흉내: 'fresh-access'가 붙은 요청만 통과
function fakeServer(config) {
  if (config.headers.Authorization === 'Bearer fresh-access') {
    return Promise.resolve({ data: { ok: true }, status: 200, statusText: 'OK', headers: {}, config })
  }
  return unauthorized(config)
}

describe('api client', () => {
  let adapter
  let refreshSpy
  let onFailure

  beforeEach(() => {
    localStorage.clear()
    adapter = vi.fn(fakeServer)
    client.defaults.adapter = adapter
    refreshSpy = vi.spyOn(axios, 'post')
    onFailure = vi.fn()
    setAuthFailureHandler(onFailure)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('access 토큰을 Bearer 헤더로 붙인다', async () => {
    tokenStorage.setTokens({ accessToken: 'fresh-access', refreshToken: 'r' })
    await client.get('/users/me/')
    expect(adapter.mock.calls[0][0].headers.Authorization).toBe('Bearer fresh-access')
  })

  it('401이면 재발급 후 원래 요청을 다시 보낸다', async () => {
    tokenStorage.setTokens({ accessToken: 'stale', refreshToken: 'r' })
    refreshSpy.mockResolvedValue({ data: { accessToken: 'fresh-access' } })

    const res = await client.get('/users/me/')

    expect(res.data).toEqual({ ok: true })
    expect(refreshSpy).toHaveBeenCalledWith(
      '/api/v1/accounts/token/refresh/',
      { refreshToken: 'r' },
      expect.anything(),
    )
    expect(tokenStorage.getAccess()).toBe('fresh-access')
  })

  it('동시에 401이 나도 재발급은 한 번만 한다', async () => {
    tokenStorage.setTokens({ accessToken: 'stale', refreshToken: 'r' })
    refreshSpy.mockResolvedValue({ data: { accessToken: 'fresh-access' } })

    await Promise.all([client.get('/a/'), client.get('/b/'), client.get('/c/')])

    expect(refreshSpy).toHaveBeenCalledTimes(1)
  })

  it('재발급도 실패하면 토큰을 지우고 실패 핸들러를 부른다', async () => {
    tokenStorage.setTokens({ accessToken: 'stale', refreshToken: 'expired' })
    refreshSpy.mockRejectedValue(new Error('401'))

    await expect(client.get('/users/me/')).rejects.toThrow()

    expect(tokenStorage.getRefresh()).toBeNull()
    expect(onFailure).toHaveBeenCalledTimes(1)
  })

  it('refresh 토큰이 없으면(로그인 실패 등) 재발급을 시도하지 않는다', async () => {
    await expect(client.post('/accounts/login/', {})).rejects.toThrow()
    expect(refreshSpy).not.toHaveBeenCalled()
    expect(onFailure).not.toHaveBeenCalled()
  })

  it('로그인 실패(401)는 저장된 refresh 토큰이 있어도 재발급하지 않는다', async () => {
    tokenStorage.setTokens({ accessToken: 'stale', refreshToken: 'r' })

    await expect(client.post('/accounts/login/', {})).rejects.toThrow()

    expect(refreshSpy).not.toHaveBeenCalled()
    expect(onFailure).not.toHaveBeenCalled()
    expect(tokenStorage.getRefresh()).toBe('r')
  })

  it('skipAuthFailure 요청은 재발급이 실패해도 로그인 화면 이동 핸들러를 부르지 않는다', async () => {
    tokenStorage.setTokens({ accessToken: 'stale', refreshToken: 'expired' })
    refreshSpy.mockRejectedValue(new Error('401'))

    await expect(client.post('/accounts/logout/', {}, { skipAuthFailure: true })).rejects.toThrow()

    expect(refreshSpy).toHaveBeenCalledTimes(1)
    expect(onFailure).not.toHaveBeenCalled()
    expect(tokenStorage.getRefresh()).toBeNull()
  })
})
