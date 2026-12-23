import client, { API_BASE_URL, refreshOrLogout } from './client'
import { tokenStorage } from './tokenStorage'
import { parseSse } from '@/utils/chat'

const HISTORY_PAGE_SIZE = 50 // 서버 최대

// axios 오류와 같은 모양({ response: { status, data } })으로 만들어 parseApiError를 그대로 쓴다
function streamError(status, data) {
  const error = new Error(data?.message ?? 'CHAT_STREAM_FAILED')
  error.response = { status, data }
  return error
}

function postMessage(sessionId, content, signal) {
  const access = tokenStorage.getAccess()
  return fetch(`${API_BASE_URL}/chat/sessions/${sessionId}/messages/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...(access ? { Authorization: `Bearer ${access}` } : {}),
    },
    body: JSON.stringify({ content }),
    signal,
  })
}

// API 명세서 14. 베이킹 챗봇
export const chatApi = {
  // { versionId? } → { sessionId, versionId, createdAt }. 내 버전이면 "굽는 중" 모드
  createSession: (versionId = null) =>
    client.post('/chat/sessions/', versionId ? { versionId } : {}).then((r) => r.data),

  // 최근에 이야기한 순 { items: [{ sessionId, title, versionId, lastMessageAt, summary, savedAt }], page, size, total }
  // saved=true면 저장한 대화만, 저장한 순 (OVENOTE-161)
  listSessions: ({ page = 1, size = 20, saved = false } = {}) =>
    client
      .get('/chat/sessions/', { params: { page, size, ...(saved ? { saved: true } : {}) } })
      .then((r) => r.data),

  // 대화를 AI가 요약해 저장 → { sessionId, title, summary, versionId, messageCount, savedAt }
  // 저장한 뒤 새 글이 없으면 서버가 요약을 다시 만들지 않고 그대로 돌려준다
  saveSession: (sessionId) => client.post(`/chat/sessions/${sessionId}/save/`).then((r) => r.data),

  // 저장 취소 (대화는 다시 숨겨진다)
  unsaveSession: (sessionId) => client.delete(`/chat/sessions/${sessionId}/save/`),

  deleteSession: (sessionId) => client.delete(`/chat/sessions/${sessionId}/`),

  // 대화 1개 { sessionId, title, versionId, lastMessageAt, summary, savedAt } (OVENOTE-164)
  getSession: (sessionId) => client.get(`/chat/sessions/${sessionId}/`).then((r) => r.data),

  // 대화로 기록하기: 대화에서 정한 바꿀 값 제안 { sessionId, baseVersionId, baseVersionNo, suggestions }
  // pageId 페이지의 최근 버전과 비교한다. 제안은 저장되지 않고, 화면에서 눌러야 칸에 들어간다
  recordDraft: (sessionId, pageId = null) =>
    client.post(`/chat/sessions/${sessionId}/record-draft/`, pageId ? { pageId } : {}).then((r) => r.data),

  // 대화로 기록할 페이지 찾기·만들기 (OVENOTE-200) → { sessionId, page: { pageId, title, menu } | null, created, candidates }
  // menuId를 빼면 대화에 나온 메뉴(하나일 때만)로 정한다. 그 메뉴의 진행 중 페이지가 있으면 거기에 이어 쓴다
  recordPage: (sessionId, menuId = null) =>
    client.post(`/chat/sessions/${sessionId}/record-page/`, menuId ? { menuId } : {}).then((r) => r.data),

  // 대화 기록 전부(오래된 순). 하루 제한이 있어 길지 않지만 50개씩 끝까지 받는다
  async listAllMessages(sessionId) {
    const items = []
    for (let page = 1; ; page += 1) {
      const { data } = await client.get(`/chat/sessions/${sessionId}/messages/`, {
        params: { page, size: HISTORY_PAGE_SIZE },
      })
      items.push(...data.items)
      if (!data.items.length || items.length >= data.total) return items
    }
  },

  // 메시지 전송 → SSE를 읽으며 글 조각마다 onDelta(text). 끝나면 meta { messageId, sources, usedTools }
  // POST라 EventSource 대신 fetch + ReadableStream으로 읽는다 (AI 설계안 6장)
  async sendMessage(sessionId, content, { onDelta = () => {}, signal } = {}) {
    let res = await postMessage(sessionId, content, signal)
    if (res.status === 401 && tokenStorage.getRefresh()) {
      await refreshOrLogout()
      res = await postMessage(sessionId, content, signal)
    }
    if (!res.ok) {
      const data = await res.json().catch(() => null)
      throw streamError(res.status, data)
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let meta = null
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const parsed = parseSse(buffer)
      buffer = parsed.rest
      for (const { event, data } of parsed.events) {
        if (event === 'delta' && typeof data.text === 'string') onDelta(data.text)
        else if (event === 'meta') meta = data
        else if (event === 'error') throw streamError(res.status, data)
      }
    }
    // done 전에 끊겼으면 서버는 아무것도 저장하지 않았다 → 실패로 본다
    if (!meta) throw streamError(0, null)
    return meta
  },
}
