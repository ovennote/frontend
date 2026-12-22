import { describe, expect, it } from 'vitest'

import { validateWithdraw, withdrawError } from '../withdraw'

const fail = (status, data) => ({ response: { status, data } })

describe('validateWithdraw', () => {
  it('비밀번호와 확인 체크가 모두 있어야 한다', () => {
    expect(validateWithdraw({ password: '', confirmed: false })).toEqual({
      password: '비밀번호를 입력해 주세요.',
      confirmed: '안내를 확인했다고 체크해 주세요.',
    })
    expect(validateWithdraw({ password: 'pw', confirmed: true })).toEqual({ password: '', confirmed: '' })
  })
})

describe('withdrawError', () => {
  it('비밀번호가 틀리면 비밀번호 칸 아래에 보여 준다', () => {
    expect(withdrawError(fail(400, { code: 'WRONG_PASSWORD', message: '비밀번호가 맞지 않아요.' }))).toEqual({
      password: '비밀번호가 맞지 않아요.',
      message: '',
    })
  })

  it('비밀번호 항목 검증 오류도 칸 아래에', () => {
    expect(withdrawError(fail(400, { password: ['이 필드는 필수 항목입니다.'] }))).toEqual({
      password: '이 필드는 필수 항목입니다.',
      message: '',
    })
  })

  it('횟수 제한은 기다리라고 안내한다', () => {
    expect(withdrawError(fail(429, { detail: 'throttled' })).message).toContain('1분 뒤')
  })

  it('응답이 없으면 기본 메시지', () => {
    expect(withdrawError(new Error('network'))).toEqual({ password: '', message: '잠시 후 다시 시도해 주세요.' })
  })
})
