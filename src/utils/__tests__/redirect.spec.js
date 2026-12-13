import { describe, expect, it } from 'vitest'

import { safeRedirect } from '../redirect'

describe('safeRedirect', () => {
  it('앱 안의 경로는 그대로 쓴다', () => {
    expect(safeRedirect('/lab')).toBe('/lab')
    expect(safeRedirect('/pages/3?tab=versions#v2')).toBe('/pages/3?tab=versions#v2')
  })

  it('값이 없거나 문자열이 아니면 기본 경로', () => {
    expect(safeRedirect(undefined)).toBe('/')
    expect(safeRedirect(['/a', '/b'])).toBe('/')
    expect(safeRedirect('')).toBe('/')
  })

  it('외부 주소로는 보내지 않는다', () => {
    expect(safeRedirect('https://evil.example')).toBe('/')
    expect(safeRedirect('//evil.example')).toBe('/')
    expect(safeRedirect('/\\evil.example')).toBe('/')
    expect(safeRedirect('javascript:alert(1)')).toBe('/')
  })

  it('로그인·회원가입으로는 되돌아가지 않는다', () => {
    expect(safeRedirect('/login?redirect=/lab')).toBe('/')
    expect(safeRedirect('/signup')).toBe('/')
    expect(safeRedirect('/loginhelp')).toBe('/loginhelp')
  })
})
