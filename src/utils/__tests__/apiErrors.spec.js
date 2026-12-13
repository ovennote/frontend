import { describe, expect, it } from 'vitest'

import { parseApiError } from '../apiErrors'

const fail = (data) => ({ response: { data } })

describe('parseApiError', () => {
  it('DRF 필드 오류는 항목별로', () => {
    const r = parseApiError(fail({ email: ['이미 존재합니다.'], password: ['너무 흔해요.', '너무 짧아요.'] }), [
      'email',
      'password',
    ])
    expect(r.fieldErrors).toEqual({ email: '이미 존재합니다.', password: '너무 흔해요. 너무 짧아요.' })
    expect(r.message).toBe('')
  })

  it('공통 형식 { code, message }는 폼 메시지로', () => {
    expect(parseApiError(fail({ code: 'X', message: '실패' }), ['email']).message).toBe('실패')
  })

  it('응답이 없으면 기본 메시지', () => {
    expect(parseApiError(new Error('Network Error')).message).toBeTruthy()
  })
})
