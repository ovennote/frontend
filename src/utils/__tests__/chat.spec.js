import { describe, expect, it } from 'vitest'

import {
  CHAT_CONTENT_MAX,
  chatGreeting,
  ovenNoteLines,
  pageOptions,
  parseSse,
  referenceLines,
  validateQuestion,
  isNearBottom,
  hasUnsavedChat,
  chatSaveStatus,
} from '../chat'

describe('parseSse', () => {
  it('완성된 덩어리만 이벤트로, 덜 온 부분은 rest로', () => {
    const { events, rest } = parseSse(
      'event: delta\ndata: {"text": "지금 "}\n\nevent: delta\ndata: {"text": "바로"}\n\nevent: me',
    )
    expect(events).toEqual([
      { event: 'delta', data: { text: '지금 ' } },
      { event: 'delta', data: { text: '바로' } },
    ])
    expect(rest).toBe('event: me')
  })

  it('조각이 나뉘어 와도 이어 붙이면 읽힌다', () => {
    const first = parseSse('event: meta\ndata: {"messageId"')
    expect(first.events).toEqual([])
    const second = parseSse(`${first.rest}: 5, "sources": []}\n\nevent: done\ndata: {}\n\n`)
    expect(second.events).toEqual([
      { event: 'meta', data: { messageId: 5, sources: [] } },
      { event: 'done', data: {} },
    ])
    expect(second.rest).toBe('')
  })

  it('CRLF 줄바꿈과 깨진 JSON', () => {
    const { events } = parseSse('event: error\r\ndata: {"code": "LLM_ERROR"}\r\n\r\nevent: delta\ndata: {깨짐\n\n')
    expect(events).toEqual([{ event: 'error', data: { code: 'LLM_ERROR' } }])
  })
})

describe('chatGreeting', () => {
  it('기본 인사', () => {
    expect(chatGreeting('도연')).toBe('도연님, 오늘은 어떤 베이킹을 하고 계세요? 이전 기록과 오븐 메모를 함께 살펴볼게요.')
  })

  it('기록 화면에서 열면 그 기록을 말한다', () => {
    expect(chatGreeting('도연', { pageTitle: '초코칩 쿠키 연구', versionNo: 3 })).toBe(
      '도연님, 초코칩 쿠키 연구 ver.3 기록을 같이 보고 있어요. 만드는 중 궁금한 걸 물어보세요.',
    )
  })
})

describe('referenceLines', () => {
  const version = { versionNo: 3, bake: { ovenTemp: 175, bakeMinutes: 12, restMinutes: 30, restType: '휴지' } }

  it('최근 버전 / 보고 있는 기록', () => {
    expect(referenceLines(version)).toEqual(['최근 버전 ver.3', '175℃ · 12분 · 휴지 30분'])
    expect(referenceLines(version, { picked: true })[0]).toBe('보고 있는 기록 ver.3')
  })

  it('버전이 없으면 빈 목록, 굽기 정보가 없으면 이름만', () => {
    expect(referenceLines(null)).toEqual([])
    expect(referenceLines({ versionNo: 1, bake: null })).toEqual(['최근 버전 ver.1'])
  })
})

describe('ovenNoteLines', () => {
  it('저장 전이면 빈 목록', () => {
    expect(ovenNoteLines({ ovenType: '', tempOffset: 0, memo: '', updatedAt: null })).toEqual([])
    expect(ovenNoteLines(null)).toEqual([])
  })

  it('종류 · 온도 차이 · 메모', () => {
    const base = { ovenType: '컨벡션 오븐', memo: ' 뒤쪽이 더 잘 탐 ', updatedAt: '2026-12-15T10:00:00+09:00' }
    expect(ovenNoteLines({ ...base, tempOffset: 10 })).toEqual(['컨벡션 오븐', '표기보다 10℃ 높음', '뒤쪽이 더 잘 탐'])
    expect(ovenNoteLines({ ...base, ovenType: '', memo: '', tempOffset: -5 })).toEqual(['표기보다 5℃ 낮음'])
    expect(ovenNoteLines({ ...base, ovenType: '', memo: '', tempOffset: 0 })).toEqual(['표기 온도와 같음'])
  })
})

describe('pageOptions', () => {
  const pages = [
    { pageId: 1, title: '초코칩 쿠키 연구' },
    { pageId: 2, title: '마카롱' },
  ]

  it('선택하지 않음 + 내 페이지', () => {
    expect(pageOptions(pages, null)).toEqual([
      { value: '', label: '선택하지 않음' },
      { value: '1', label: '초코칩 쿠키 연구' },
      { value: '2', label: '마카롱' },
    ])
  })

  it('목록 밖의 페이지를 보고 있으면 더한다', () => {
    expect(pageOptions(pages, { pageId: 9, title: '예전 식빵' })[1]).toEqual({ value: '9', label: '예전 식빵' })
    expect(pageOptions(pages, { pageId: 2, title: '마카롱' })).toHaveLength(3)
  })
})

describe('validateQuestion', () => {
  it('빈 질문과 길이', () => {
    expect(validateQuestion('  ')).toBe('질문을 적어 주세요.')
    expect(validateQuestion('a'.repeat(CHAT_CONTENT_MAX))).toBe('')
    expect(validateQuestion('a'.repeat(CHAT_CONTENT_MAX + 1))).toBe('질문은 1000자까지 보낼 수 있어요.')
  })
})

describe('isNearBottom', () => {
  it('맨 아래에서 48px 안이면 true', () => {
    expect(isNearBottom({ scrollTop: 500, scrollHeight: 1000, clientHeight: 500 })).toBe(true)
    expect(isNearBottom({ scrollTop: 452, scrollHeight: 1000, clientHeight: 500 })).toBe(true)
    expect(isNearBottom({ scrollTop: 400, scrollHeight: 1000, clientHeight: 500 })).toBe(false)
  })

  it('내용이 창보다 짧으면 늘 맨 아래', () => {
    expect(isNearBottom({ scrollTop: 0, scrollHeight: 300, clientHeight: 500 })).toBe(true)
  })
})

describe('hasUnsavedChat (OVENOTE-163)', () => {
  it('대화가 없으면 저장할 것도 없다', () => {
    expect(hasUnsavedChat(0, 0)).toBe(false)
  })
  it('저장한 적 없거나 저장 뒤 글이 늘면 저장 안 됨', () => {
    expect(hasUnsavedChat(2, 0)).toBe(true)
    expect(hasUnsavedChat(4, 2)).toBe(true)
  })
  it('저장한 때와 글 수가 같으면 저장됨', () => {
    expect(hasUnsavedChat(4, 4)).toBe(false)
  })
})

describe('chatSaveStatus (OVENOTE-163)', () => {
  it('상태별 한 줄', () => {
    expect(chatSaveStatus({ messageCount: 0, savedMessageCount: 0, saving: false })).toBe(
      '질문을 보내면 저장할 수 있어요.',
    )
    expect(chatSaveStatus({ messageCount: 2, savedMessageCount: 0, saving: false })).toBe(
      '아직 저장하지 않은 대화예요.',
    )
    expect(chatSaveStatus({ messageCount: 2, savedMessageCount: 0, saving: true })).toContain('요약')
    expect(chatSaveStatus({ messageCount: 2, savedMessageCount: 2, saving: false })).toContain('대시보드')
    expect(chatSaveStatus({ messageCount: 4, savedMessageCount: 2, saving: false })).toContain('다시 저장')
  })
})
