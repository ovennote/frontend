import axios from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createMemoryStorage } from '@/test/memoryStorage'

vi.stubGlobal('localStorage', createMemoryStorage())

const { setAuthFailureHandler } = await import('../client')
const { tokenStorage } = await import('../tokenStorage')
const { chatApi } = await import('../chat')

// 서버가 SSE 덩어리를 여러 조각으로 보내는 흉내
function sseResponse(pieces, status = 200) {
  const encoder = new TextEncoder()
  const body = new ReadableStream({
    start(controller) {
      for (const piece of pieces) controller.enqueue(encoder.encode(piece))
      controller.close()
    },
  })
  return new Response(body, { status, headers: { 'Content-Type': 'text/event-stream' } })
}

function jsonResponse(status, data) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('chatApi.sendMessage', () => {
  let fetchMock
  let onFailure

  beforeEach(() => {
    localStorage.clear()
    tokenStorage.setTokens({ accessToken: 'access', refreshToken: 'r' })
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    onFailure = vi.fn()
    setAuthFailureHandler(onFailure)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('조각난 SSE를 이어 읽어 delta를 넘기고 meta를 돌려준다', async () => {
    fetchMock.mockResolvedValue(
      sseResponse([
        'event: delta\ndata: {"text": "지금 "}\n\nevent: del',
        'ta\ndata: {"text": "휴지하세요"}\n\n',
        'event: meta\ndata: {"messageId": 7, "sources": [], "usedTools": []}\n\nevent: done\ndata: {}\n\n',
      ]),
    )
    const deltas = []
    const meta = await chatApi.sendMessage(3, '구워도 돼?', { onDelta: (t) => deltas.push(t) })

    expect(deltas).toEqual(['지금 ', '휴지하세요'])
    expect(meta).toEqual({ messageId: 7, sources: [], usedTools: [] })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/v1/chat/sessions/3/messages/')
    expect(init.method).toBe('POST')
    expect(init.headers.Authorization).toBe('Bearer access')
    expect(JSON.parse(init.body)).toEqual({ content: '구워도 돼?' })
  })

  it('error 이벤트는 parseApiError가 읽는 모양으로 던진다', async () => {
    fetchMock.mockResolvedValue(
      sseResponse(['event: delta\ndata: {"text": "지금"}\n\nevent: error\ndata: {"code": "LLM_ERROR", "message": "실패"}\n\n']),
    )
    await expect(chatApi.sendMessage(3, '질문')).rejects.toMatchObject({
      response: { data: { code: 'LLM_ERROR', message: '실패' } },
    })
  })

  it('done 전에 끊기면 실패', async () => {
    fetchMock.mockResolvedValue(sseResponse(['event: delta\ndata: {"text": "지금"}\n\n']))
    await expect(chatApi.sendMessage(3, '질문')).rejects.toMatchObject({ response: { status: 0 } })
  })

  it('429 같은 JSON 오류는 그대로 넘긴다', async () => {
    fetchMock.mockResolvedValue(jsonResponse(429, { code: 'CHAT_LIMIT_EXCEEDED', message: '오늘은 끝', limit: 30 }))
    await expect(chatApi.sendMessage(3, '질문')).rejects.toMatchObject({
      response: { status: 429, data: { code: 'CHAT_LIMIT_EXCEEDED' } },
    })
  })

  it('401이면 토큰을 재발급하고 한 번 더 보낸다', async () => {
    vi.spyOn(axios, 'post').mockResolvedValue({ data: { accessToken: 'fresh' } })
    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { detail: 'expired' }))
      .mockResolvedValueOnce(sseResponse(['event: meta\ndata: {"messageId": 1}\n\nevent: done\ndata: {}\n\n']))

    await expect(chatApi.sendMessage(3, '질문')).resolves.toEqual({ messageId: 1 })
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer fresh')
  })

  it('재발급도 실패하면 로그아웃 처리', async () => {
    vi.spyOn(axios, 'post').mockRejectedValue(new Error('401'))
    fetchMock.mockResolvedValue(jsonResponse(401, {}))

    await expect(chatApi.sendMessage(3, '질문')).rejects.toThrow()
    expect(onFailure).toHaveBeenCalledTimes(1)
    expect(tokenStorage.getRefresh()).toBeNull()
  })
})
