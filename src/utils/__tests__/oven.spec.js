import { describe, expect, it } from 'vitest'

import { fromOven, parseTempOffset, toOvenPayload, validateTempOffset } from '../oven'

describe('oven utils', () => {
  it('온도 차이: 빈칸은 0, 부호 있는 정수만 숫자로', () => {
    expect(parseTempOffset('')).toBe(0)
    expect(parseTempOffset(' 10 ')).toBe(10)
    expect(parseTempOffset('+5')).toBe(5)
    expect(parseTempOffset('-5')).toBe(-5)
    expect(parseTempOffset('1.5')).toBeNaN()
    expect(parseTempOffset('높음')).toBeNaN()
  })

  it('온도 차이 범위는 서버와 같은 ±50', () => {
    expect(validateTempOffset('50')).toBe('')
    expect(validateTempOffset('-50')).toBe('')
    expect(validateTempOffset('51')).not.toBe('')
    expect(validateTempOffset('abc')).not.toBe('')
  })

  it('화면 값 ↔ 서버 값', () => {
    expect(toOvenPayload({ ovenType: ' 컨벡션 오븐 ', tempOffset: '10', memo: ' 뒤쪽이 더 탐 ' })).toEqual({
      ovenType: '컨벡션 오븐',
      tempOffset: 10,
      memo: '뒤쪽이 더 탐',
    })
    expect(fromOven({ ovenType: '가스 오븐', tempOffset: 0, memo: '', updatedAt: null })).toEqual({
      ovenType: '가스 오븐',
      tempOffset: '',
      memo: '',
    })
    expect(fromOven({ ovenType: '내가 쓴 오븐', tempOffset: -5, memo: 'm' }).ovenType).toBe('내가 쓴 오븐')
  })
})
